import { NextRequest, NextResponse } from 'next/server';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { execute, query, queryOne, withTransaction } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { supportTicketCreateSchema } from '@/lib/validations';
import { generateCode } from '@/lib/utils';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  if (hasPermission(user, 'support.manage')) {
    const items = await query<RowDataPacket[]>(
      `SELECT st.*, u.full_name AS requester_name, u.user_type AS requester_type
       FROM support_tickets st
       JOIN users u ON u.id = st.user_id
       ORDER BY st.updated_at DESC LIMIT 150`
    );
    return NextResponse.json({ items });
  }

  const items = await query<RowDataPacket[]>(
    `SELECT * FROM support_tickets WHERE user_id = ? ORDER BY updated_at DESC`,
    [user.id]
  );
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (body.ticketId && body.reply) {
    const ticketId = Number(body.ticketId);
    const ticket = await queryOne<RowDataPacket>('SELECT * FROM support_tickets WHERE id = ? LIMIT 1', [
      ticketId,
    ]);
    if (!ticket) return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
    if (Number(ticket.user_id) !== user.id && !hasPermission(user, 'support.manage')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    await execute(
      'INSERT INTO support_ticket_messages (ticket_id, sender_user_id, message) VALUES (?, ?, ?)',
      [ticketId, user.id, String(body.reply)]
    );
    if (body.status && hasPermission(user, 'support.manage')) {
      await execute('UPDATE support_tickets SET status = ? WHERE id = ?', [
        String(body.status),
        ticketId,
      ]);
    }
    return NextResponse.json({ message: 'Reply added' }, { status: 201 });
  }

  const parsed = supportTicketCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid ticket payload' }, { status: 400 });
  }

  const created = await withTransaction(async (conn) => {
    const [res] = await conn.execute<ResultSetHeader>(
      `INSERT INTO support_tickets (ticket_code, user_id, subject, category, priority, status)
       VALUES (?, ?, ?, ?, ?, 'open')`,
      [`TKT-TMP-${Date.now()}`, user.id, parsed.data.subject, parsed.data.category, parsed.data.priority]
    );
    const code = generateCode('TKT', res.insertId, 6);
    await conn.execute('UPDATE support_tickets SET ticket_code = ? WHERE id = ?', [code, res.insertId]);
    await conn.execute(
      'INSERT INTO support_ticket_messages (ticket_id, sender_user_id, message) VALUES (?, ?, ?)',
      [res.insertId, user.id, parsed.data.message]
    );
    return { id: res.insertId, ticketCode: code };
  });

  return NextResponse.json(created, { status: 201 });
}
