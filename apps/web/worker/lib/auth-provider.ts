import { hashSecret, verifySecret } from './crypto.ts';

export type AuthMode = 'demo' | 'msg91' | 'firebase';

export interface OtpDispatchResult {
  sent: boolean;
  mode: AuthMode;
  expiresInSec: number;
  demoCodeHint?: string;
}

export interface PendingSignupPayload {
  fullName: string;
  mpinHash: string;
  referralCode?: string;
}

const OTP_TTL_SEC = 600;
const MAX_OTP_ATTEMPTS = 5;

/**
 * Pluggable OTP verification manager.
 * - `demo`: uses deterministic/configurable code (default `1234`) stored hashed in D1.
 * - `msg91` / `firebase`: ready drop-in hook without changing mobile or admin UI contracts.
 */
export async function issueOtpChallenge(
  db: D1Database,
  opts: {
    mobile: string;
    purpose: 'signup' | 'reset_mpin';
    mode: AuthMode;
    demoCode: string;
    payload?: PendingSignupPayload;
  }
): Promise<OtpDispatchResult> {
  const code = opts.mode === 'demo' ? opts.demoCode || '1234' : generateRandom4DigitCode();
  const codeHash = await hashSecret(code);
  const expiresAt = Math.floor(Date.now() / 1000) + OTP_TTL_SEC;

  // Invalidate prior active OTPs for the same phone + purpose
  await db
    .prepare("UPDATE demo_otps SET consumed_at = datetime('now') WHERE mobile = ? AND purpose = ? AND consumed_at IS NULL")
    .bind(opts.mobile, opts.purpose)
    .run();

  await db
    .prepare(
      'INSERT INTO demo_otps (mobile, purpose, code_hash, payload_json, attempts, expires_at) VALUES (?, ?, ?, ?, 0, ?)'
    )
    .bind(
      opts.mobile,
      opts.purpose,
      codeHash,
      opts.payload ? JSON.stringify(opts.payload) : null,
      expiresAt
    )
    .run();

  return {
    sent: true,
    mode: opts.mode,
    expiresInSec: OTP_TTL_SEC,
    ...(opts.mode === 'demo' ? { demoCodeHint: code } : {}),
  };
}

export async function consumeOtpChallenge(
  db: D1Database,
  opts: {
    mobile: string;
    purpose: 'signup' | 'reset_mpin';
    code: string;
  }
): Promise<{ ok: true; payload: PendingSignupPayload | null } | { ok: false; message: string; status: 400 | 401 | 429 }> {
  const now = Math.floor(Date.now() / 1000);
  const row = await db
    .prepare(
      'SELECT id, code_hash, payload_json, attempts, expires_at FROM demo_otps WHERE mobile = ? AND purpose = ? AND consumed_at IS NULL ORDER BY id DESC LIMIT 1'
    )
    .bind(opts.mobile, opts.purpose)
    .first<{
      id: number;
      code_hash: string;
      payload_json: string | null;
      attempts: number;
      expires_at: number;
    }>();

  if (!row) {
    return { ok: false, message: 'No active verification code found. Request a new code.', status: 400 };
  }
  if (row.expires_at < now) {
    return { ok: false, message: 'Verification code expired. Request a new code.', status: 400 };
  }
  if (row.attempts >= MAX_OTP_ATTEMPTS) {
    return { ok: false, message: 'Too many invalid attempts. Request a new code.', status: 429 };
  }

  const matches = await verifySecret(opts.code, row.code_hash);
  if (!matches) {
    await db.prepare('UPDATE demo_otps SET attempts = attempts + 1 WHERE id = ?').bind(row.id).run();
    return { ok: false, message: 'Invalid verification code.', status: 401 };
  }

  const res = await db
    .prepare("UPDATE demo_otps SET consumed_at = datetime('now') WHERE id = ? AND consumed_at IS NULL")
    .bind(row.id)
    .run();

  if (!res.meta.changes) {
    return { ok: false, message: 'Verification code already used.', status: 400 };
  }

  return {
    ok: true,
    payload: row.payload_json ? (JSON.parse(row.payload_json) as PendingSignupPayload) : null,
  };
}

function generateRandom4DigitCode(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(1000 + (arr[0] % 9000));
}
