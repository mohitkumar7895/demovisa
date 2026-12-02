import { NextResponse } from 'next/server';
import { getCurrentUser, SessionUser } from './auth';

export function hasRole(user: SessionUser | null, ...roles: string[]): boolean {
  if (!user) return false;
  return roles.some((role) => user.roles.includes(role));
}

export function hasPermission(user: SessionUser | null, ...permissions: string[]): boolean {
  if (!user) return false;
  if (user.roles.includes('super_admin')) return true;
  return permissions.some((perm) => user.permissions.includes(perm));
}

export function isStaffUser(user: SessionUser | null): boolean {
  return Boolean(user && user.userType === 'staff');
}

export async function requireAuth(): Promise<
  { user: SessionUser; errorResponse?: never } | { user?: never; errorResponse: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      errorResponse: NextResponse.json({ error: 'Authentication required' }, { status: 401 }),
    };
  }
  return { user };
}

export async function requirePermission(permission: string | string[]): Promise<
  { user: SessionUser; errorResponse?: never } | { user?: never; errorResponse: NextResponse }
> {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth;

  const perms = Array.isArray(permission) ? permission : [permission];
  if (!hasPermission(auth.user, ...perms)) {
    return {
      errorResponse: NextResponse.json({ error: 'Forbidden: insufficient permissions' }, { status: 403 }),
    };
  }
  return { user: auth.user };
}

export async function requireCustomer(): Promise<
  { user: SessionUser; customerId: number; errorResponse?: never } | { user?: never; customerId?: never; errorResponse: NextResponse }
> {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth;
  if (auth.user.userType !== 'customer' || !auth.user.customerId) {
    return {
      errorResponse: NextResponse.json({ error: 'Customer account required' }, { status: 403 }),
    };
  }
  return { user: auth.user, customerId: auth.user.customerId };
}

export async function requireAgent(): Promise<
  { user: SessionUser; agentId: number; errorResponse?: never } | { user?: never; agentId?: never; errorResponse: NextResponse }
> {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth;
  if (auth.user.userType !== 'agent' || !auth.user.agentId) {
    return {
      errorResponse: NextResponse.json({ error: 'Agent account required' }, { status: 403 }),
    };
  }
  return { user: auth.user, agentId: auth.user.agentId };
}
