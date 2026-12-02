import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { execute, queryOne } from '@/lib/db';
import { getCurrentUser, getRequestMeta } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { createSignedDocumentAccessUrl } from '@/lib/services/storage';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { id } = await context.params;
  const docId = Number(id);
  const doc = await queryOne<RowDataPacket>(
    'SELECT * FROM documents WHERE id = ? AND deleted_at IS NULL LIMIT 1',
    [docId]
  );
  if (!doc) return NextResponse.json({ error: 'Document not found' }, { status: 404 });

  let authorized =
    Number(doc.owner_user_id) === user.id || hasPermission(user, 'documents.read', 'passports.read', 'kyc.review');

  if (!authorized && user.userType === 'agent' && user.agentId) {
    const linked = await queryOne<RowDataPacket>(
      `SELECT 1 FROM application_documents ad
       JOIN applications a ON a.id = ad.application_id
       WHERE ad.document_id = ? AND a.agent_id = ? LIMIT 1`,
      [docId, user.agentId]
    );
    authorized = Boolean(linked);
  }

  if (!authorized) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const url = await createSignedDocumentAccessUrl({
    documentId: docId,
    userId: user.id,
    storageProvider: doc.storage_provider,
    storageKey: String(doc.storage_key),
    ttlSeconds: 120,
  });

  const meta = await getRequestMeta();
  await execute(
    `INSERT INTO document_access_logs (document_id, accessed_by, action, ip_address, user_agent)
     VALUES (?, ?, 'signed_url_issued', ?, ?)`,
    [docId, user.id, meta.ipAddress, meta.userAgent]
  );

  return NextResponse.json({ signedUrl: url, expiresInSeconds: 120 });
}
