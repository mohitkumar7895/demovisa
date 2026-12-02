import { execute } from '@/lib/db';

export async function logAudit(params: {
  actorUserId?: number | null;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  details?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<void> {
  try {
    await execute(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, details_json, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        params.actorUserId ?? null,
        params.action,
        params.entityType,
        params.entityId !== undefined && params.entityId !== null ? String(params.entityId) : null,
        params.details ? JSON.stringify(params.details) : null,
        params.ipAddress ?? null,
        params.userAgent?.slice(0, 490) ?? null,
      ]
    );
  } catch (err) {
    // Audit failure should never crash non-critical reads, log safely without secrets
    console.error('Audit log insert failed:', err instanceof Error ? err.message : 'unknown');
  }
}
