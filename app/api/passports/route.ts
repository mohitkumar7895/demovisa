import { NextRequest, NextResponse } from 'next/server';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { execute, query, queryOne, withTransaction } from '@/lib/db';
import { getCurrentUser, getRequestMeta } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { encryptString, sha256Hex } from '@/lib/crypto';
import { passportSubmitSchema } from '@/lib/validations';
import {
  evaluatePassportConsistency,
  runAuthorizedPassportVerificationAdapter,
} from '@/lib/services/passport-verifier';
import { dispatchNotification } from '@/lib/services/notifications';
import { logAudit } from '@/lib/services/audit';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  if (user.userType === 'customer' && user.customerId) {
    const rows = await query<RowDataPacket[]>(
      `SELECT p.id, p.customer_id, p.holder_name, p.passport_number_last4, p.nationality,
              p.date_of_birth, p.gender, p.country_of_issue, p.place_of_issue, p.issue_date, p.expiry_date,
              p.identity_page_key, p.ocr_extracted_json, p.ocr_consistency_passed,
              p.verification_status, p.rejection_reason, p.verified_at, p.created_at, p.updated_at
       FROM passports p
       WHERE p.customer_id = ? AND p.deleted_at IS NULL
       ORDER BY p.id DESC`,
      [user.customerId]
    );
    return NextResponse.json({ items: rows });
  }

  if (hasPermission(user, 'passports.read')) {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const rows = await query<RowDataPacket[]>(
      `SELECT p.id, p.customer_id, c.customer_code, u.full_name AS customer_name, u.email AS customer_email,
              p.holder_name, p.passport_number_last4, p.nationality,
              p.date_of_birth, p.country_of_issue, p.issue_date, p.expiry_date,
              p.identity_page_key, p.ocr_extracted_json, p.ocr_consistency_passed,
              p.verification_status, p.rejection_reason, p.verified_at, p.created_at
       FROM passports p
       JOIN customers c ON c.id = p.customer_id
       JOIN users u ON u.id = c.user_id
       WHERE p.deleted_at IS NULL
         ${status ? 'AND p.verification_status = ?' : ''}
       ORDER BY p.created_at DESC LIMIT 150`,
      status ? [status] : []
    );
    return NextResponse.json({ items: rows });
  }

  return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.userType !== 'customer' || !user.customerId) {
    return NextResponse.json({ error: 'Customer access required' }, { status: 403 });
  }

  const parsed = passportSubmitSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid passport fields', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const cleanNumber = d.passportNumber.replace(/\s+/g, '').toUpperCase();
  const ocrResult = evaluatePassportConsistency({
    holderName: d.holderName,
    passportNumber: cleanNumber,
    nationality: d.nationality,
    dateOfBirth: d.dateOfBirth,
    issueDate: d.issueDate,
    expiryDate: d.expiryDate,
  });

  const encryptedNumber = encryptString(cleanNumber);
  const numberHash = sha256Hex(cleanNumber);
  const initialStatus = ocrResult.isExpired ? 'expired' : 'pending_review';

  let identityDocKey: string | null = null;
  if (d.identityDocumentId) {
    const doc = await queryOne<RowDataPacket>(
      'SELECT id, storage_key FROM documents WHERE id = ? AND owner_user_id = ? LIMIT 1',
      [d.identityDocumentId, user.id]
    );
    if (doc) identityDocKey = String(doc.id);
  }

  const meta = await getRequestMeta();
  const createdId = await withTransaction(async (conn) => {
    const [res] = await conn.execute<ResultSetHeader>(
      `INSERT INTO passports (
        customer_id, holder_name, passport_number_encrypted, passport_number_last4, passport_number_hash,
        nationality, date_of_birth, gender, country_of_issue, place_of_issue, issue_date, expiry_date,
        identity_page_key, additional_pages_keys, ocr_extracted_json, ocr_consistency_passed, verification_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user.customerId,
        d.holderName,
        encryptedNumber,
        cleanNumber.slice(-4),
        numberHash,
        d.nationality,
        d.dateOfBirth,
        d.gender || null,
        d.countryOfIssue,
        d.placeOfIssue || null,
        d.issueDate,
        d.expiryDate,
        identityDocKey,
        d.additionalDocumentIds ? JSON.stringify(d.additionalDocumentIds) : null,
        JSON.stringify(ocrResult),
        ocrResult.datesConsistent && !ocrResult.isExpired ? 1 : 0,
        initialStatus,
      ]
    );

    await conn.execute(
      `INSERT INTO passport_verifications (passport_id, verification_method, provider_name, result_status, remarks, performed_by)
       VALUES (?, 'ocr_check', 'internal_consistency_ocr', ?, ?, ?)`,
      [
        res.insertId,
        ocrResult.datesConsistent && !ocrResult.isExpired ? 'matched' : 'mismatch',
        ocrResult.warnings.length > 0
          ? ocrResult.warnings.join(' ')
          : 'OCR field and date consistency checks passed (not official government verification).',
        user.id,
      ]
    );

    return res.insertId;
  });

  await logAudit({
    actorUserId: user.id,
    action: 'passport.submitted',
    entityType: 'passport',
    entityId: createdId,
    ipAddress: meta.ipAddress,
  });

  return NextResponse.json(
    {
      id: createdId,
      verificationStatus: initialStatus,
      ocrCheck: ocrResult,
      message: 'Passport submitted securely for verification review.',
    },
    { status: 201 }
  );
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, 'passports.verify')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const passportId = Number(body.passportId);
  const action = String(body.action || '');
  const remarks = String(body.remarks || '').trim();

  if (!passportId || !action) {
    return NextResponse.json({ error: 'passportId and action are required' }, { status: 400 });
  }

  const passport = await queryOne<RowDataPacket>(
    `SELECT p.*, c.user_id AS customer_user_id
     FROM passports p JOIN customers c ON c.id = p.customer_id
     WHERE p.id = ? LIMIT 1`,
    [passportId]
  );
  if (!passport) return NextResponse.json({ error: 'Passport not found' }, { status: 404 });

  if (action === 'run_authorized_api') {
    const adapterResult = await runAuthorizedPassportVerificationAdapter({
      passportNumber: `****${passport.passport_number_last4}`,
      holderName: String(passport.holder_name),
      dateOfBirth: String(passport.date_of_birth),
      countryOfIssue: String(passport.country_of_issue),
    });

    await execute(
      `INSERT INTO passport_verifications (passport_id, verification_method, provider_name, provider_reference, result_status, remarks, performed_by)
       VALUES (?, 'authorized_api', 'external_adapter', ?, ?, ?, ?)`,
      [
        passportId,
        adapterResult.providerReference,
        adapterResult.status,
        adapterResult.remarks,
        user.id,
      ]
    );

    if (adapterResult.status === 'matched') {
      await execute(
        `UPDATE passports SET verification_status = 'officially_verified', verified_by = ?, verified_at = NOW() WHERE id = ?`,
        [user.id, passportId]
      );
    }

    return NextResponse.json({ adapterResult });
  }

  if ((action === 'rejected' || action === 'resubmission_required') && !remarks) {
    return NextResponse.json(
      { error: 'A clear reason is required when rejecting or requesting resubmission.' },
      { status: 400 }
    );
  }

  // Note: manual review sets 'document_reviewed' (not 'officially_verified' — only authorized API sets officially_verified unless explicitly recorded)
  const allowedStatuses = new Set([
    'under_verification',
    'document_reviewed',
    'officially_verified',
    'rejected',
    'resubmission_required',
    'expired',
  ]);
  if (!allowedStatuses.has(action)) {
    return NextResponse.json({ error: 'Invalid verification status' }, { status: 400 });
  }

  await execute(
    `UPDATE passports
     SET verification_status = ?,
         rejection_reason = ?,
         verified_by = ?,
         verified_at = CASE WHEN ? IN ('document_reviewed', 'officially_verified') THEN NOW() ELSE verified_at END
     WHERE id = ?`,
    [
      action,
      action === 'rejected' || action === 'resubmission_required' ? remarks : null,
      user.id,
      action,
      passportId,
    ]
  );

  await execute(
    `INSERT INTO passport_verifications (passport_id, verification_method, result_status, remarks, performed_by)
     VALUES (?, 'manual_document_review', ?, ?, ?)`,
    [
      passportId,
      action === 'officially_verified'
        ? 'officially_verified'
        : action === 'rejected'
        ? 'rejected'
        : 'reviewed',
      remarks || `Updated to ${action}`,
      user.id,
    ]
  );

  await dispatchNotification({
    userId: Number(passport.customer_user_id),
    eventKey: 'passport_reviewed',
    vars: { status: action.replace(/_/g, ' '), remarks: remarks || '' },
    actionUrl: '/customer/passport',
  });

  await logAudit({
    actorUserId: user.id,
    action: `passport.${action}`,
    entityType: 'passport',
    entityId: passportId,
    details: { remarks },
  });

  return NextResponse.json({ message: `Passport status updated to ${action}` });
}
