import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const items = await query<RowDataPacket[]>(
    `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60`,
    [user.id]
  );
  const unreadCount = items.filter((i) => !i.is_read).length;
  return NextResponse.json({ items, unreadCount });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { notificationId?: number; markAll?: boolean };
  if (body.markAll) {
    await execute(
      'UPDATE notifications SET is_read = 1, read_at = NOW() WHERE user_id = ? AND is_read = 0',
      [user.id]
    );
  } else if (body.notificationId) {
    await execute(
      'UPDATE notifications SET is_read = 1, read_at = NOW() WHERE id = ? AND user_id = ?',
      [body.notificationId, user.id]
    );
  }
  return NextResponse.json({ message: 'Notifications updated' });
}
