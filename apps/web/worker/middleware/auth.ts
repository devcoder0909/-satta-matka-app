import type { Context, Next } from 'hono';
import { getCookie } from 'hono/cookie';
import { verifyJwt } from '../lib/crypto.ts';
import { sha256Hex } from '../lib/crypto.ts';
import type { AppHonoEnv } from '../types.ts';

export function getRequiredJwtSecret(env: Env): string {
  const secret = (env as unknown as Record<string, string | undefined>).JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('Server JWT_SECRET secret is not configured.');
  }
  return secret;
}

export function getEncryptionKey(env: Env): string {
  const key = (env as unknown as Record<string, string | undefined>).DATA_ENCRYPTION_KEY;
  if (!key || key.length < 16) {
    throw new Error('Server DATA_ENCRYPTION_KEY secret is not configured.');
  }
  return key;
}

export async function checkRateLimit(db: D1Database, scope: string, maxAttempts: number): Promise<boolean> {
  const now = Math.floor(Date.now() / 1000);
  const minuteBucket = Math.floor(now / 60);
  const bucket = await sha256Hex(`${scope}:${minuteBucket}`);
  await db
    .prepare(
      'INSERT INTO rate_limits (bucket, attempts, expires_at) VALUES (?, 1, ?) ON CONFLICT(bucket) DO UPDATE SET attempts = attempts + 1'
    )
    .bind(bucket, now + 120)
    .run();

  const row = await db.prepare('SELECT attempts FROM rate_limits WHERE bucket = ?').bind(bucket).first<{ attempts: number }>();
  if (Math.random() < 0.05) {
    await db.prepare('DELETE FROM rate_limits WHERE expires_at < ?').bind(now).run();
  }
  return (row?.attempts ?? 0) <= maxAttempts;
}

export async function requireCustomerAuth(c: Context<AppHonoEnv>, next: Next) {
  const authHeader = c.req.header('Authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (!match) {
    return c.json({ status: 'error', message: 'Authentication required. Please log in.' }, 401);
  }

  let secret: string;
  try {
    secret = getRequiredJwtSecret(c.env);
  } catch (err) {
    return c.json({ status: 'error', message: err instanceof Error ? err.message : 'Auth unavailable' }, 503);
  }

  const claims = await verifyJwt(match[1], secret);
  if (!claims || claims.role !== 'customer') {
    return c.json({ status: 'error', message: 'Session expired or invalid. Please log in again.' }, 401);
  }

  const user = await c.env.DB.prepare(
    'SELECT user_id, mobile, full_name, status FROM users WHERE user_id = ? LIMIT 1'
  )
    .bind(Number(claims.sub))
    .first<{ user_id: number; mobile: string; full_name: string; status: string }>();

  if (!user || user.status !== 'active') {
    return c.json({ status: 'error', message: 'Account unavailable or suspended.' }, 403);
  }

  c.set('customer', {
    userId: user.user_id,
    mobile: user.mobile,
    fullName: user.full_name,
  });
  await next();
}

export async function requireAdminAuth(c: Context<AppHonoEnv>, next: Next) {
  const cookieToken = getCookie(c, 'mk_admin_session');
  const headerMatch = /^Bearer\s+(.+)$/i.exec(c.req.header('Authorization') ?? '');
  const token = cookieToken || headerMatch?.[1];
  if (!token) {
    return c.json({ status: 'error', message: 'Admin authentication required.' }, 401);
  }

  let secret: string;
  try {
    secret = getRequiredJwtSecret(c.env);
  } catch (err) {
    return c.json({ status: 'error', message: err instanceof Error ? err.message : 'Auth unavailable' }, 503);
  }

  const claims = await verifyJwt(token, secret);
  if (!claims || claims.role !== 'admin') {
    return c.json({ status: 'error', message: 'Admin session expired.' }, 401);
  }

  const admin = await c.env.DB.prepare(
    'SELECT admin_id, username, display_name, role, token_version FROM admin_users WHERE admin_id = ? LIMIT 1'
  )
    .bind(Number(claims.sub))
    .first<{ admin_id: number; username: string; display_name: string; role: 'OWNER' | 'STAFF'; token_version: number }>();

  if (!admin || admin.token_version !== (claims.ver ?? 1)) {
    return c.json({ status: 'error', message: 'Admin credentials changed. Please log in again.' }, 401);
  }

  c.set('admin', {
    adminId: admin.admin_id,
    username: admin.username,
    displayName: admin.display_name,
    role: admin.role,
  });
  await next();
}
