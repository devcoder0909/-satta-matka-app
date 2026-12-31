import { Hono } from 'hono';
import { setCookie, deleteCookie } from 'hono/cookie';
import { z } from 'zod';
import {
  changeMpinSchema,
  loginRequestSchema,
  phoneSchema,
  pointsDecimal,
  signupRequestSchema,
  verifyOtpRequestSchema,
} from '@matka-king/shared';
import { consumeOtpChallenge, issueOtpChallenge } from '../lib/auth-provider.ts';
import { hashSecret, randomId, sha256Hex, signJwt, verifySecret } from '../lib/crypto.ts';
import { ensureDefaultAdmin, getSettingJson, type AuthConfig, type ServiceAvailabilityConfig } from '../lib/settings.ts';
import { checkRateLimit, getRequiredJwtSecret, requireAdminAuth, requireCustomerAuth } from '../middleware/auth.ts';
import type { AppHonoEnv } from '../types.ts';

export const authRoutes = new Hono<AppHonoEnv>();

const ACCESS_TOKEN_TTL_SEC = 60 * 60 * 24; // 24 hours
const REFRESH_TOKEN_TTL_SEC = 60 * 60 * 24 * 30; // 30 days
const ADMIN_TOKEN_TTL_SEC = 60 * 60 * 12; // 12 hours

async function createTokenPair(db: D1Database, secret: string, user: { user_id: number; mobile: string; full_name: string }) {
  const accessToken = await signJwt(
    { sub: String(user.user_id), role: 'customer', mobile: user.mobile, name: user.full_name },
    secret,
    ACCESS_TOKEN_TTL_SEC
  );
  const rawRefresh = randomId('RFT_', 24);
  const refreshHash = await sha256Hex(rawRefresh);
  const expiresAt = Math.floor(Date.now() / 1000) + REFRESH_TOKEN_TTL_SEC;
  await db
    .prepare('INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)')
    .bind(user.user_id, refreshHash, expiresAt)
    .run();
  return { accessToken, refreshToken: rawRefresh, expiresIn: ACCESS_TOKEN_TTL_SEC };
}

authRoutes.post('/signup', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = signupRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid signup details.' }, 422);
  }

  const { fullName, mobile, mpin, referralCode } = parsed.data;
  const okRate = await checkRateLimit(c.env.DB, `signup:${mobile}`, 10);
  if (!okRate) return c.json({ status: 'error', message: 'Too many attempts. Wait a minute.' }, 429);

  const avail = await getSettingJson<ServiceAvailabilityConfig>(c.env.DB, 'service_availability', {
    paused: false,
    message: 'New activity is temporarily paused.',
  });
  if (avail.paused) {
    return c.json({ status: 'error', message: avail.message }, 503);
  }

  const existing = await c.env.DB.prepare('SELECT user_id FROM users WHERE mobile = ? LIMIT 1').bind(mobile).first();
  if (existing) {
    return c.json({ status: 'error', message: 'This mobile number is already registered. Log in with your MPIN.' }, 409);
  }

  const authCfg = await getSettingJson<AuthConfig>(c.env.DB, 'auth_config', {
    mode: (c.env.AUTH_MODE as AuthConfig['mode']) || 'demo',
    otpEnabled: true,
    demoCodeHint: c.env.DEMO_OTP_CODE || '1234',
  });
  const mpinHash = await hashSecret(mpin);

  if (authCfg.mode === 'demo' || !authCfg.otpEnabled) {
    const secret = getRequiredJwtSecret(c.env);
    const res = await c.env.DB.prepare(
      "INSERT INTO users (full_name, mobile, mpin_hash, wallet_balance_minor, is_demo, otp_verified_at) VALUES (?, ?, ?, 0, ?, datetime('now')) RETURNING user_id, full_name, mobile, wallet_balance_minor"
    )
      .bind(fullName, mobile, mpinHash, authCfg.mode === 'demo' ? 1 : 0)
      .first<{ user_id: number; full_name: string; mobile: string; wallet_balance_minor: number }>();

    if (!res) return c.json({ status: 'error', message: 'Unable to create account.' }, 500);
    const refCode = `MK${String(res.user_id).padStart(4, '0')}`;
    await c.env.DB.prepare('INSERT OR IGNORE INTO referral_codes (user_id, code) VALUES (?, ?)').bind(res.user_id, refCode).run();
    const tokens = await createTokenPair(c.env.DB, secret, res);
    return c.json({
      status: 'success',
      requiresOtp: false,
      message: authCfg.mode === 'demo' ? 'Account created (demo mode).' : 'Account created.',
      user: {
        userId: res.user_id,
        fullName: res.full_name,
        mobile: res.mobile,
        walletBalance: pointsDecimal(res.wallet_balance_minor),
        referralCode: refCode,
      },
      ...tokens,
    });
  }

  const otpRes = await issueOtpChallenge(c.env.DB, {
    mobile,
    purpose: 'signup',
    mode: authCfg.mode,
    demoCode: authCfg.demoCodeHint || c.env.DEMO_OTP_CODE || '1234',
    payload: { fullName, mpinHash, referralCode },
  });

  return c.json({
    status: 'success',
    requiresOtp: true,
    message: otpRes.mode === 'demo' ? 'Demo verification code generated.' : 'Verification code sent to your mobile.',
    ...otpRes,
  });
});

authRoutes.post('/verify-otp', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = verifyOtpRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid verification request.' }, 422);
  }

  const { mobile, code, purpose, newMpin } = parsed.data;
  const okRate = await checkRateLimit(c.env.DB, `verify-otp:${mobile}`, 15);
  if (!okRate) return c.json({ status: 'error', message: 'Too many attempts. Wait a minute.' }, 429);

  if (purpose === 'reset_mpin' && !newMpin) {
    return c.json({ status: 'error', message: 'Enter your new 4-digit MPIN.' }, 422);
  }

  const check = await consumeOtpChallenge(c.env.DB, { mobile, purpose, code });
  if (!check.ok) {
    return c.json({ status: 'error', message: check.message }, check.status);
  }

  const secret = getRequiredJwtSecret(c.env);

  if (purpose === 'signup') {
    if (!check.payload) {
      return c.json({ status: 'error', message: 'Signup details expired. Please submit signup again.' }, 400);
    }
    const existing = await c.env.DB.prepare('SELECT user_id FROM users WHERE mobile = ? LIMIT 1').bind(mobile).first();
    if (existing) {
      return c.json({ status: 'error', message: 'Account already exists. Log in with your MPIN.' }, 409);
    }

    const authCfg = await getSettingJson<AuthConfig>(c.env.DB, 'auth_config', {
      mode: 'demo',
      otpEnabled: true,
      demoCodeHint: '1234',
    });

    const user = await c.env.DB.prepare(
      "INSERT INTO users (full_name, mobile, mpin_hash, wallet_balance_minor, is_demo, otp_verified_at) VALUES (?, ?, ?, 0, ?, datetime('now')) RETURNING user_id, full_name, mobile, wallet_balance_minor"
    )
      .bind(check.payload.fullName, mobile, check.payload.mpinHash, authCfg.mode === 'demo' ? 1 : 0)
      .first<{ user_id: number; full_name: string; mobile: string; wallet_balance_minor: number }>();

    if (!user) return c.json({ status: 'error', message: 'Could not finalize account.' }, 500);

    // Create personal referral code
    const refCode = `MK${String(user.user_id).padStart(4, '0')}`;
    await c.env.DB.prepare('INSERT OR IGNORE INTO referral_codes (user_id, code) VALUES (?, ?)').bind(user.user_id, refCode).run();

    const tokens = await createTokenPair(c.env.DB, secret, user);
    return c.json({
      status: 'success',
      message: 'Account verified and created.',
      user: {
        userId: user.user_id,
        fullName: user.full_name,
        mobile: user.mobile,
        walletBalance: pointsDecimal(user.wallet_balance_minor),
        referralCode: refCode,
      },
      ...tokens,
    });
  }

  // reset_mpin
  const user = await c.env.DB.prepare('SELECT user_id, full_name, mobile, wallet_balance_minor, status FROM users WHERE mobile = ? LIMIT 1')
    .bind(mobile)
    .first<{ user_id: number; full_name: string; mobile: string; wallet_balance_minor: number; status: string }>();

  if (!user || user.status !== 'active') {
    return c.json({ status: 'error', message: 'Account not found or inactive.' }, 404);
  }

  const newHash = await hashSecret(newMpin!);
  await c.env.DB.prepare(
    "UPDATE users SET mpin_hash = ?, failed_login_attempts = 0, last_failed_login = NULL, otp_verified_at = COALESCE(otp_verified_at, datetime('now')) WHERE user_id = ?"
  )
    .bind(newHash, user.user_id)
    .run();

  // Revoke prior refresh tokens on MPIN reset
  await c.env.DB.prepare("UPDATE refresh_tokens SET revoked_at = datetime('now') WHERE user_id = ? AND revoked_at IS NULL")
    .bind(user.user_id)
    .run();

  const tokens = await createTokenPair(c.env.DB, secret, user);
  return c.json({
    status: 'success',
    message: 'MPIN updated successfully.',
    user: {
      userId: user.user_id,
      fullName: user.full_name,
      mobile: user.mobile,
      walletBalance: pointsDecimal(user.wallet_balance_minor),
    },
    ...tokens,
  });
});

authRoutes.post('/login', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = loginRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid phone or MPIN.' }, 422);
  }

  const { mobile, mpin } = parsed.data;
  const okRate = await checkRateLimit(c.env.DB, `login:${mobile}`, 20);
  if (!okRate) return c.json({ status: 'error', message: 'Too many login attempts. Wait a minute.' }, 429);

  const user = await c.env.DB.prepare(
    'SELECT user_id, full_name, mobile, mpin_hash, wallet_balance_minor, status, failed_login_attempts, last_failed_login FROM users WHERE mobile = ? LIMIT 1'
  )
    .bind(mobile)
    .first<{
      user_id: number;
      full_name: string;
      mobile: string;
      mpin_hash: string;
      wallet_balance_minor: number;
      status: string;
      failed_login_attempts: number;
      last_failed_login: string | null;
    }>();

  if (!user) {
    return c.json({ status: 'error', message: 'Mobile number not registered. Sign up first.' }, 401);
  }
  if (user.status !== 'active') {
    return c.json({ status: 'error', message: 'Your account is suspended. Contact support.' }, 403);
  }

  if (user.failed_login_attempts >= 5 && user.last_failed_login) {
    const lastMs = Date.parse(`${user.last_failed_login}Z`);
    if (!Number.isNaN(lastMs) && Date.now() - lastMs < 15 * 60 * 1000) {
      return c.json({ status: 'error', message: 'Too many invalid MPIN attempts. Wait 15 minutes or reset MPIN.' }, 429);
    }
  }

  const okMpin = await verifySecret(mpin, user.mpin_hash);
  if (!okMpin) {
    await c.env.DB.prepare(
      "UPDATE users SET failed_login_attempts = failed_login_attempts + 1, last_failed_login = datetime('now') WHERE user_id = ?"
    )
      .bind(user.user_id)
      .run();
    return c.json({ status: 'error', message: 'Incorrect 4-digit MPIN.' }, 401);
  }

  await c.env.DB.prepare('UPDATE users SET failed_login_attempts = 0, last_failed_login = NULL WHERE user_id = ?')
    .bind(user.user_id)
    .run();

  const refRow = await c.env.DB.prepare('SELECT code FROM referral_codes WHERE user_id = ? LIMIT 1')
    .bind(user.user_id)
    .first<{ code: string }>();

  const secret = getRequiredJwtSecret(c.env);
  const tokens = await createTokenPair(c.env.DB, secret, user);

  return c.json({
    status: 'success',
    user: {
      userId: user.user_id,
      fullName: user.full_name,
      mobile: user.mobile,
      walletBalance: pointsDecimal(user.wallet_balance_minor),
      referralCode: refRow?.code ?? `MK${String(user.user_id).padStart(4, '0')}`,
    },
    ...tokens,
  });
});

authRoutes.post('/forgot-mpin', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = z.object({ mobile: phoneSchema }).safeParse(body);
  if (!parsed.success) {
    return c.json({ status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid mobile number.' }, 422);
  }

  const { mobile } = parsed.data;
  const okRate = await checkRateLimit(c.env.DB, `forgot:${mobile}`, 8);
  if (!okRate) return c.json({ status: 'error', message: 'Too many requests. Wait a minute.' }, 429);

  const user = await c.env.DB.prepare('SELECT user_id, status FROM users WHERE mobile = ? LIMIT 1')
    .bind(mobile)
    .first<{ user_id: number; status: string }>();
  if (!user || user.status !== 'active') {
    return c.json({ status: 'error', message: 'No active account found for this mobile number.' }, 404);
  }

  const authCfg = await getSettingJson<AuthConfig>(c.env.DB, 'auth_config', {
    mode: (c.env.AUTH_MODE as AuthConfig['mode']) || 'demo',
    otpEnabled: true,
    demoCodeHint: c.env.DEMO_OTP_CODE || '1234',
  });

  const otpRes = await issueOtpChallenge(c.env.DB, {
    mobile,
    purpose: 'reset_mpin',
    mode: authCfg.mode,
    demoCode: authCfg.demoCodeHint || c.env.DEMO_OTP_CODE || '1234',
  });

  return c.json({
    status: 'success',
    message: otpRes.mode === 'demo' ? 'Demo verification code ready.' : 'Verification code sent.',
    ...otpRes,
  });
});

authRoutes.post('/refresh', async (c) => {
  const body = await c.req.json().catch(() => null);
  const token = typeof body?.refreshToken === 'string' ? body.refreshToken.trim() : '';
  if (!token) return c.json({ status: 'error', message: 'Refresh token required.' }, 400);

  const tokenHash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  const row = await c.env.DB.prepare(
    'SELECT rt.id, rt.user_id, rt.expires_at, rt.revoked_at, u.full_name, u.mobile, u.status FROM refresh_tokens rt INNER JOIN users u ON u.user_id = rt.user_id WHERE rt.token_hash = ? LIMIT 1'
  )
    .bind(tokenHash)
    .first<{
      id: number;
      user_id: number;
      expires_at: number;
      revoked_at: string | null;
      full_name: string;
      mobile: string;
      status: string;
    }>();

  if (!row || row.revoked_at || row.expires_at < now || row.status !== 'active') {
    return c.json({ status: 'error', message: 'Session expired. Log in with your MPIN.' }, 401);
  }

  await c.env.DB.prepare("UPDATE refresh_tokens SET revoked_at = datetime('now') WHERE id = ?").bind(row.id).run();
  const secret = getRequiredJwtSecret(c.env);
  const tokens = await createTokenPair(c.env.DB, secret, row);
  return c.json({ status: 'success', ...tokens });
});

authRoutes.post('/change-mpin', requireCustomerAuth, async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = changeMpinSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid MPIN.' }, 422);
  }

  const customer = c.get('customer')!;
  const user = await c.env.DB.prepare('SELECT mpin_hash FROM users WHERE user_id = ? LIMIT 1')
    .bind(customer.userId)
    .first<{ mpin_hash: string }>();
  if (!user || !(await verifySecret(parsed.data.currentMpin, user.mpin_hash))) {
    return c.json({ status: 'error', message: 'Current MPIN is incorrect.' }, 401);
  }

  const nextHash = await hashSecret(parsed.data.newMpin);
  await c.env.DB.prepare('UPDATE users SET mpin_hash = ? WHERE user_id = ?').bind(nextHash, customer.userId).run();
  return c.json({ status: 'success', message: 'MPIN updated successfully.' });
});

authRoutes.get('/me', requireCustomerAuth, async (c) => {
  const customer = c.get('customer')!;
  const user = await c.env.DB.prepare(
    'SELECT user_id, full_name, mobile, wallet_balance_minor, status, created_at FROM users WHERE user_id = ? LIMIT 1'
  )
    .bind(customer.userId)
    .first<{
      user_id: number;
      full_name: string;
      mobile: string;
      wallet_balance_minor: number;
      status: string;
      created_at: string;
    }>();

  if (!user) return c.json({ status: 'error', message: 'Account not found.' }, 404);
  const refRow = await c.env.DB.prepare('SELECT code FROM referral_codes WHERE user_id = ? LIMIT 1')
    .bind(user.user_id)
    .first<{ code: string }>();

  return c.json({
    status: 'success',
    user: {
      userId: user.user_id,
      fullName: user.full_name,
      mobile: user.mobile,
      walletBalance: pointsDecimal(user.wallet_balance_minor),
      accountStatus: user.status,
      referralCode: refRow?.code ?? `MK${String(user.user_id).padStart(4, '0')}`,
      createdAt: user.created_at,
    },
  });
});

authRoutes.post('/logout', async (c) => {
  const body = await c.req.json().catch(() => null);
  const token = typeof body?.refreshToken === 'string' ? body.refreshToken.trim() : '';
  if (token) {
    const hash = await sha256Hex(token);
    await c.env.DB.prepare("UPDATE refresh_tokens SET revoked_at = datetime('now') WHERE token_hash = ?").bind(hash).run();
  }
  return c.json({ status: 'success' });
});

// ================= ADMIN SAAS AUTH =================
authRoutes.post('/admin/login', async (c) => {
  await ensureDefaultAdmin(c.env.DB, {
    DEMO_ADMIN_USER: c.env.DEMO_ADMIN_USER,
    DEMO_ADMIN_PASSWORD: (c.env as unknown as Record<string, string | undefined>).DEMO_ADMIN_PASSWORD,
  });

  const body = await c.req.json().catch(() => null);
  const parsed = z
    .object({
      username: z.string().trim().min(2).max(60),
      password: z.string().min(4).max(100),
    })
    .safeParse(body);
  if (!parsed.success) {
    return c.json({ status: 'error', message: 'Enter username and password.' }, 422);
  }

  const okRate = await checkRateLimit(c.env.DB, `admin-login:${parsed.data.username}`, 15);
  if (!okRate) return c.json({ status: 'error', message: 'Too many attempts. Wait a minute.' }, 429);

  const admin = await c.env.DB.prepare(
    'SELECT admin_id, username, display_name, password_hash, role, token_version FROM admin_users WHERE username = ? LIMIT 1'
  )
    .bind(parsed.data.username)
    .first<{
      admin_id: number;
      username: string;
      display_name: string;
      password_hash: string;
      role: 'OWNER' | 'STAFF';
      token_version: number;
    }>();

  if (!admin || !(await verifySecret(parsed.data.password, admin.password_hash))) {
    return c.json({ status: 'error', message: 'Invalid admin username or password.' }, 401);
  }

  const secret = getRequiredJwtSecret(c.env);
  const token = await signJwt(
    { sub: String(admin.admin_id), role: 'admin', name: admin.display_name, ver: admin.token_version },
    secret,
    ADMIN_TOKEN_TTL_SEC
  );

  const isHttps = new URL(c.req.url).protocol === 'https:';
  setCookie(c, 'mk_admin_session', token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'Lax',
    path: '/',
    maxAge: ADMIN_TOKEN_TTL_SEC,
  });

  return c.json({
    status: 'success',
    admin: {
      adminId: admin.admin_id,
      username: admin.username,
      displayName: admin.display_name,
      role: admin.role,
    },
  });
});

authRoutes.get('/admin/me', requireAdminAuth, (c) => {
  return c.json({ status: 'success', admin: c.get('admin') });
});

authRoutes.post('/admin/logout', (c) => {
  deleteCookie(c, 'mk_admin_session', { path: '/' });
  return c.json({ status: 'success' });
});

authRoutes.post('/admin/password', requireAdminAuth, async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = z
    .object({
      currentPassword: z.string().min(4).max(100),
      newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(100),
    })
    .safeParse(body);
  if (!parsed.success) {
    return c.json({ status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid password input.' }, 422);
  }

  const principal = c.get('admin')!;
  const row = await c.env.DB.prepare('SELECT password_hash FROM admin_users WHERE admin_id = ? LIMIT 1')
    .bind(principal.adminId)
    .first<{ password_hash: string }>();

  if (!row || !(await verifySecret(parsed.data.currentPassword, row.password_hash))) {
    return c.json({ status: 'error', message: 'Current password is incorrect.' }, 401);
  }

  const nextHash = await hashSecret(parsed.data.newPassword);
  await c.env.DB.prepare('UPDATE admin_users SET password_hash = ?, token_version = token_version + 1 WHERE admin_id = ?')
    .bind(nextHash, principal.adminId)
    .run();

  deleteCookie(c, 'mk_admin_session', { path: '/' });
  return c.json({ status: 'success', message: 'Password updated. Please log in again.' });
});
