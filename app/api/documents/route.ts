import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query, queryOne } from '@/lib/db';
import { getCurrentUser, getRequestMeta } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { savePrivateDocument } from '@/lib/services/storage';
import { dispatchNotification } from '@/lib/services/notifications';
import { logAudit } from '@/lib/services/audit';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const applicationId = searchParams.get('applicationId');

  if (user.userType === 'customer' && user.customerId) {
    const rows = await query<RowDataPacket[]>(
      `SELECT d.id, d.title, d.original_filename, d.mime_type, d.file_size_bytes, d.malware_scan_status,
              d.version_number, d.expiry_date, d.review_status, d.rejection_reason, d.created_at,
              dt.name AS document_type_name
       FROM documents d
       LEFT JOIN document_types dt ON dt.id = d.document_type_id
       WHERE d.customer_id = ? AND d.deleted_at IS NULL
       ORDER BY d.created_at DESC`,
      [user.customerId]
    );
    return NextResponse.json({ items: rows });
  }

  if (user.userType === 'agent' && user.agentId) {
    // Agent can ONLY view documents attached to applications assigned to them
    const rows = await query<RowDataPacket[]>(
      `SELECT DISTINCT d.id, d.title, d.original_filename, d.mime_type, d.file_size_bytes,
              d.review_status, d.rejection_reason, d.created_at, a.application_code,
              dt.name AS document_type_name, u.full_name AS customer_name
       FROM documents d
       JOIN application_documents ad ON ad.document_id = d.id
       JOIN applications a ON a.id = ad.application_id
       JOIN customers c ON c.id = a.customer_id
       JOIN users u ON u.id = c.user_id
       LEFT JOIN document_types dt ON dt.id = d.document_type_id
       WHERE a.agent_id = ? AND d.deleted_at IS NULL
         ${applicationId ? 'AND a.id = ?' : ''}
       ORDER BY d.created_at DESC`,
      applicationId ? [user.agentId, Number(applicationId)] : [user.agentId]
    );
    return NextResponse.json({ items: rows });
  }

  if (hasPermission(user, 'documents.read')) {
    const rows = await query<RowDataPacket[]>(
      `SELECT d.id, d.title, d.original_filename, d.mime_type, d.file_size_bytes,
              d.malware_scan_status, d.review_status, d.rejection_reason, d.created_at,
              u.full_name AS owner_name, u.user_type AS owner_type, dt.name AS document_type_name
       FROM documents d
       JOIN users u ON u.id = d.owner_user_id
       LEFT JOIN document_types dt ON dt.id = d.document_type_id
       WHERE d.deleted_at IS NULL
       ORDER BY d.created_at DESC LIMIT 200`
    );
    return NextResponse.json({ items: rows });
  }

  return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: 'Multipart form data required' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'File is required' }, { status: 400 });
  }

  const folderRaw = String(formData.get('folder') || 'documents');
  const folder =
    folderRaw === 'passports' || folderRaw === 'kyc' || folderRaw === 'messages'
      ? folderRaw
      : 'documents';
  const title = String(formData.get('title') || file.name).trim().slice(0, 200);
  const documentTypeId = formData.get('documentTypeId')
    ? Number(formData.get('documentTypeId'))
    : null;
  const applicationId = formData.get('applicationId')
    ? Number(formData.get('applicationId'))
    : null;
  const expiryDate = formData.get('expiryDate') ? String(formData.get('expiryDate')) : null;

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  let saved;
  try {
    saved = await savePrivateDocument({
      buffer,
      originalFilename: file.name,
      mimeType: file.type,
      folder,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'File validation failed' },
      { status: 400 }
    );
  }

  // Check version history if replacing previous document of same type for user
  let versionNumber = 1;
  let previousDocumentId: number | null = null;
  if (documentTypeId) {
    const prev = await queryOne<RowDataPacket>(
      `SELECT id, version_number FROM documents
       WHERE owner_user_id = ? AND document_type_id = ? AND deleted_at IS NULL
       ORDER BY version_number DESC LIMIT 1`,
      [user.id, documentTypeId]
    );
    if (prev) {
      versionNumber = Number(prev.version_number) + 1;
      previousDocumentId = Number(prev.id);
    }
  }

  const docRes = await execute(
    `INSERT INTO documents (
      owner_user_id, customer_id, agent_id, document_type_id, title,
      storage_provider, storage_key, original_filename, mime_type, file_size_bytes,
      checksum_sha256, is_encrypted, malware_scan_status, version_number, previous_document_id,
      expiry_date, retention_until, review_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, DATE_ADD(CURDATE(), INTERVAL 7 YEAR), 'pending')`,
    [
      user.id,
      user.customerId,
      user.agentId,
      documentTypeId,
      title,
      saved.storageProvider,
      saved.storageKey,
      file.name.slice(0, 250),
      file.type,
      buffer.byteLength,
      saved.checksumSha256,
      saved.malwareStatus,
      versionNumber,
      previousDocumentId,
      expiryDate,
    ]
  );

  const documentId = docRes.insertId;
  const meta = await getRequestMeta();

  await execute(
    `INSERT INTO document_access_logs (document_id, accessed_by, action, ip_address, user_agent)
     VALUES (?, ?, 'upload', ?, ?)`,
    [documentId, user.id, meta.ipAddress, meta.userAgent]
  );

  if (applicationId && user.customerId) {
    const app = await queryOne<RowDataPacket>(
      'SELECT id FROM applications WHERE id = ? AND customer_id = ? LIMIT 1',
      [applicationId, user.customerId]
    );
    if (app) {
      await execute(
        `INSERT INTO application_documents (application_id, document_id, document_type_id, status)
         VALUES (?, ?, ?, 'pending')`,
        [applicationId, documentId, documentTypeId]
      );
    }
  }

  // If agent KYC upload, link to agent_kyc column if specified
  const kycField = String(formData.get('kycField') || '');
  if (user.agentId && (kycField === 'identity' || kycField === 'business' || kycField === 'address')) {
    const col =
      kycField === 'identity'
        ? 'identity_doc_key'
        : kycField === 'business'
        ? 'business_doc_key'
        : 'address_doc_key';
    await execute(
      `UPDATE agent_kyc SET ${col} = ?, status = 'under_review', submitted_at = NOW() WHERE agent_id = ?`,
      [String(documentId), user.agentId]
    );
    await execute(
      `UPDATE agents SET approval_status = 'under_review' WHERE id = ? AND approval_status IN ('registered', 'kyc_pending', 'rejected')`,
      [user.agentId]
    );
  }

  return NextResponse.json(
    {
      id: documentId,
      title,
      versionNumber,
      malwareStatus: saved.malwareStatus,
      message: 'Document encrypted and stored privately.',
    },
    { status: 201 }
  );
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const documentId = Number(body.documentId);
  const reviewStatus = String(body.reviewStatus || '');
  const rejectionReason = String(body.rejectionReason || '').trim();

  if (!documentId || !['approved', 'rejected', 'resubmission_required', 'under_review'].includes(reviewStatus)) {
    return NextResponse.json({ error: 'Valid documentId and reviewStatus required' }, { status: 400 });
  }

  if ((reviewStatus === 'rejected' || reviewStatus === 'resubmission_required') && !rejectionReason) {
    return NextResponse.json({ error: 'Rejection reason is required' }, { status: 400 });
  }

  const doc = await queryOne<RowDataPacket>('SELECT * FROM documents WHERE id = ? LIMIT 1', [
    documentId,
  ]);
  if (!doc) return NextResponse.json({ error: 'Document not found' }, { status: 404 });

  let authorized = hasPermission(user, 'documents.review');
  if (!authorized && user.userType === 'agent' && user.agentId) {
    const linked = await queryOne<RowDataPacket>(
      `SELECT 1 FROM application_documents ad
       JOIN applications a ON a.id = ad.application_id
       WHERE ad.document_id = ? AND a.agent_id = ? LIMIT 1`,
      [documentId, user.agentId]
    );
    authorized = Boolean(linked);
  }

  if (!authorized) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  await execute(
    `UPDATE documents SET review_status = ?, rejection_reason = ?, reviewed_by = ?, reviewed_at = NOW() WHERE id = ?`,
    [reviewStatus, rejectionReason || null, user.id, documentId]
  );
  await execute(
    `UPDATE application_documents SET status = ?, rejection_reason = ? WHERE document_id = ?`,
    [reviewStatus, rejectionReason || null, documentId]
  );

  const meta = await getRequestMeta();
  await execute(
    `INSERT INTO document_access_logs (document_id, accessed_by, action, ip_address, user_agent)
     VALUES (?, ?, 'review', ?, ?)`,
    [documentId, user.id, meta.ipAddress, meta.userAgent]
  );

  if (reviewStatus === 'rejected' || reviewStatus === 'resubmission_required') {
    await dispatchNotification({
      userId: Number(doc.owner_user_id),
      eventKey: 'document_rejected',
      vars: { title: String(doc.title), reason: rejectionReason },
      actionUrl: '/customer/documents',
    });
  }

  await logAudit({
    actorUserId: user.id,
    action: `document.${reviewStatus}`,
    entityType: 'document',
    entityId: documentId,
    details: { rejectionReason },
  });

  return NextResponse.json({ message: `Document marked as ${reviewStatus}` });
}
