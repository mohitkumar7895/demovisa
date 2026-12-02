import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { execute, query, queryOne, withTransaction } from '@/lib/db';
import { getCurrentUser, getRequestMeta } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { logAudit } from '@/lib/services/audit';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const search = searchParams.get('search')?.trim();

  if (searchParams.get('scope') === 'admin' && hasPermission(user, 'conversations.moderate')) {
    const meta = await getRequestMeta();
    await logAudit({
      actorUserId: user.id,
      action: 'conversations.admin_list_viewed',
      entityType: 'conversation',
      ipAddress: meta.ipAddress,
    });
    const rows = await query<RowDataPacket[]>(
      `SELECT c.*, a.application_code,
              (SELECT m.body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message
       FROM conversations c
       LEFT JOIN applications a ON a.id = c.application_id
       ORDER BY c.last_message_at DESC, c.id DESC LIMIT 100`
    );
    return NextResponse.json({ items: rows });
  }

  const rows = await query<RowDataPacket[]>(
    `SELECT c.*, a.application_code,
            (SELECT m.body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message,
            (SELECT COUNT(*) FROM messages m
             WHERE m.conversation_id = c.id
               AND m.sender_user_id <> ?
               AND m.created_at > COALESCE(cm.last_read_at, '1970-01-01')) AS unread_count,
            (SELECT GROUP_CONCAT(u2.full_name SEPARATOR ', ')
             FROM conversation_members cm2 JOIN users u2 ON u2.id = cm2.user_id
             WHERE cm2.conversation_id = c.id AND cm2.user_id <> ?) AS peer_names
     FROM conversations c
     JOIN conversation_members cm ON cm.conversation_id = c.id AND cm.user_id = ?
     LEFT JOIN applications a ON a.id = c.application_id
     ${search ? 'WHERE (c.subject LIKE ? OR a.application_code LIKE ?)' : ''}
     ORDER BY COALESCE(c.last_message_at, c.created_at) DESC`,
    search ? [user.id, user.id, user.id, `%${search}%`, `%${search}%`] : [user.id, user.id, user.id]
  );

  return NextResponse.json({ items: rows });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const targetUserId = body.targetUserId ? Number(body.targetUserId) : null;
  const agentId = body.agentId ? Number(body.agentId) : null;
  const applicationId = body.applicationId ? Number(body.applicationId) : null;
  const subject = String(body.subject || 'Immigration Consultation').slice(0, 200);

  let peerUserId = targetUserId;
  let peerRole: 'customer' | 'agent' | 'admin_support' = 'agent';

  if (!peerUserId && agentId) {
    const ag = await queryOne<RowDataPacket>('SELECT user_id FROM agents WHERE id = ? LIMIT 1', [
      agentId,
    ]);
    if (!ag) return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    peerUserId = Number(ag.user_id);
    peerRole = 'agent';
  }

  if (!peerUserId) {
    return NextResponse.json({ error: 'Target participant required' }, { status: 400 });
  }

  // Verify existing 1-to-1 conversation
  const existing = await queryOne<RowDataPacket>(
    `SELECT c.id, c.conversation_code
     FROM conversations c
     JOIN conversation_members m1 ON m1.conversation_id = c.id AND m1.user_id = ?
     JOIN conversation_members m2 ON m2.conversation_id = c.id AND m2.user_id = ?
     ${applicationId ? 'WHERE c.application_id = ?' : ''}
     LIMIT 1`,
    applicationId ? [user.id, peerUserId, applicationId] : [user.id, peerUserId]
  );

  if (existing) {
    return NextResponse.json({ id: existing.id, conversationCode: existing.conversation_code });
  }

  const myRole: 'customer' | 'agent' | 'admin_support' =
    user.userType === 'customer' ? 'customer' : user.userType === 'agent' ? 'agent' : 'admin_support';

  const created = await withTransaction(async (conn) => {
    const code = `CONV-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const [res] = await conn.execute<ResultSetHeader>(
      `INSERT INTO conversations (conversation_code, application_id, subject, last_message_at)
       VALUES (?, ?, ?, NOW())`,
      [code, applicationId, subject]
    );
    await conn.execute(
      `INSERT INTO conversation_members (conversation_id, user_id, member_role, last_read_at)
       VALUES (?, ?, ?, NOW()), (?, ?, ?, NULL)`,
      [res.insertId, user.id, myRole, res.insertId, peerUserId, peerRole]
    );
    return { id: res.insertId, conversationCode: code };
  });

  return NextResponse.json(created, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const conversationId = Number(body.conversationId);
  const reason = String(body.abuseReason || '').trim();
  if (!conversationId || !reason) {
    return NextResponse.json({ error: 'conversationId and abuseReason required' }, { status: 400 });
  }

  const member = await queryOne<RowDataPacket>(
    'SELECT 1 FROM conversation_members WHERE conversation_id = ? AND user_id = ?',
    [conversationId, user.id]
  );
  if (!member) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  await execute(
    'UPDATE conversations SET is_flagged_abuse = 1, abuse_report_reason = ? WHERE id = ?',
    [reason, conversationId]
  );
  return NextResponse.json({ message: 'Abuse report submitted for compliance review' });
}
