import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { execute, queryOne } from '@/lib/db';
import { getCurrentUser, getRequestMeta } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { readPrivateDocument, verifyDocumentAccessToken } from '@/lib/services/storage';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const docId = Number(id);
  const { searchParams } = new URL(req.url);
  const token = searchParams.get('token');

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  if (token) {
    const verified = verifyDocumentAccessToken(token);
    if (!verified || verified.docId !== docId || verified.uid !== user.id) {
      return NextResponse.json({ error: 'Invalid or expired signed access token' }, { status: 403 });
    }
  }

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

  const buffer = await readPrivateDocument({
    storageProvider: doc.storage_provider,
    storageKey: String(doc.storage_key),
  });

  const meta = await getRequestMeta();
  await execute(
    `INSERT INTO document_access_logs (document_id, accessed_by, action, ip_address, user_agent)
     VALUES (?, ?, 'download', ?, ?)`,
    [docId, user.id, meta.ipAddress, meta.userAgent]
  );

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': String(doc.mime_type),
      'Content-Disposition': `inline; filename="${String(doc.original_filename).replace(/"/g, '')}"`,
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
