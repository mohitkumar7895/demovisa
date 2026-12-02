import { NextRequest, NextResponse } from 'next/server';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { execute, query, queryOne, withTransaction } from '@/lib/db';
import { getCurrentUser, getRequestMeta } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { messageSendSchema } from '@/lib/validations';
import { dispatchNotification } from '@/lib/services/notifications';
import { logAudit } from '@/lib/services/audit';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { id } = await context.params;
  const conversationId = Number(id);

  const member = await queryOne<RowDataPacket>(
    'SELECT * FROM conversation_members WHERE conversation_id = ? AND user_id = ?',
    [conversationId, user.id]
  );

  const isModerator = !member && hasPermission(user, 'conversations.moderate');
  if (!member && !isModerator) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (isModerator) {
    const meta = await getRequestMeta();
    await logAudit({
      actorUserId: user.id,
      action: 'conversations.admin_transcript_accessed',
      entityType: 'conversation',
      entityId: conversationId,
      ipAddress: meta.ipAddress,
    });
  } else {
    await execute(
      'UPDATE conversation_members SET last_read_at = NOW() WHERE conversation_id = ? AND user_id = ?',
      [conversationId, user.id]
    );
  }

  const messages = await query<RowDataPacket[]>(
    `SELECT m.*, u.full_name AS sender_name, u.user_type AS sender_type
     FROM messages m
     JOIN users u ON u.id = m.sender_user_id
     WHERE m.conversation_id = ?
     ORDER BY m.created_at ASC`,
    [conversationId]
  );

  return NextResponse.json({ items: messages });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { id } = await context.params;
  const conversationId = Number(id);

  const member = await queryOne<RowDataPacket>(
    'SELECT * FROM conversation_members WHERE conversation_id = ? AND user_id = ?',
    [conversationId, user.id]
  );
  if (!member) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const parsed = messageSendSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Message text is required' }, { status: 400 });
  }

  const msgId = await withTransaction(async (conn) => {
    const [res] = await conn.execute<ResultSetHeader>(
      'INSERT INTO messages (conversation_id, sender_user_id, body) VALUES (?, ?, ?)',
      [conversationId, user.id, parsed.data.body]
    );
    if (parsed.data.attachmentDocumentIds?.length) {
      for (const docId of parsed.data.attachmentDocumentIds) {
        await conn.execute(
          'INSERT INTO message_attachments (message_id, document_id) VALUES (?, ?)',
          [res.insertId, docId]
        );
      }
    }
    await conn.execute('UPDATE conversations SET last_message_at = NOW() WHERE id = ?', [
      conversationId,
    ]);
    await conn.execute(
      'UPDATE conversation_members SET last_read_at = NOW() WHERE conversation_id = ? AND user_id = ?',
      [conversationId, user.id]
    );
    return res.insertId;
  });

  const peers = await query<RowDataPacket[]>(
    'SELECT user_id FROM conversation_members WHERE conversation_id = ? AND user_id <> ?',
    [conversationId, user.id]
  );
  for (const p of peers) {
    await dispatchNotification({
      userId: Number(p.user_id),
      eventKey: 'new_message',
      vars: { sender: user.fullName },
      sendEmail: false,
    });
  }

  return NextResponse.json({ id: msgId, message: 'Sent' }, { status: 201 });
}
