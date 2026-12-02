import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { withTransaction } from '@/lib/db';
import { hashPassword, revokeAllUserSessions } from '@/lib/auth';
import { sha256Hex } from '@/lib/crypto';
import { passwordResetConfirmSchema } from '@/lib/validations';

export async function POST(req: NextRequest) {
  const parsed = passwordResetConfirmSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid input', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const tokenHash = sha256Hex(parsed.data.token);
  const newHash = await hashPassword(parsed.data.password);

  const userId = await withTransaction(async (conn) => {
    const [rows] = await conn.execute<RowDataPacket[]>(
      `SELECT id, user_id, expires_at, used_at FROM password_reset_tokens WHERE token_hash = ? LIMIT 1 FOR UPDATE`,
      [tokenHash]
    );
    if (rows.length === 0) return null;
    const row = rows[0];
    if (row.used_at || new Date(row.expires_at).getTime() < Date.now()) {
      return null;
    }

    await conn.execute('UPDATE users SET password_hash = ?, failed_login_attempts = 0, locked_until = NULL WHERE id = ?', [
      newHash,
      row.user_id,
    ]);
    await conn.execute('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = ?', [row.id]);
    return Number(row.user_id);
  });

  if (!userId) {
    return NextResponse.json({ error: 'Reset token is invalid or expired.' }, { status: 400 });
  }

  await revokeAllUserSessions(userId);
  return NextResponse.json({ message: 'Password updated successfully. Please sign in.' });
}
