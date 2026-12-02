import { NextResponse } from 'next/server';
import { getCurrentUser, getRequestMeta, revokeCurrentSession } from '@/lib/auth';
import { logAudit } from '@/lib/services/audit';

export async function POST() {
  const user = await getCurrentUser();
  const meta = await getRequestMeta();
  await revokeCurrentSession();
  if (user) {
    await logAudit({
      actorUserId: user.id,
      action: 'auth.logout',
      entityType: 'user',
      entityId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }
  const res = NextResponse.json({ message: 'Logged out cleanly' });
  res.headers.set('Clear-Site-Data', '"cookies", "storage", "cache"');
  return res;
}
