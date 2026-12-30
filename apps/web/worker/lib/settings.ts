import { DEFAULT_GAME_RATES, type GameRatesMap, parseGameRate } from '@matka-king/shared';
import { hashSecret, sha256Hex } from './crypto.ts';
import type { AuthMode } from './auth-provider.ts';

export interface BrandConfig {
  brandName: string;
  tagline: string;
  brandColor: string;
  logoKey: string;
  apkUrl?: string;
}

export interface AuthConfig {
  mode: AuthMode;
  otpEnabled: boolean;
  demoCodeHint: string;
}

export interface PaymentConfig {
  upiId: string;
  payeeName: string;
  whatsapp: string;
  directUpiEnabled: boolean;
  qrKey: string;
}

export interface WithdrawalConfig {
  minimum: string;
  maximum: string;
  daily_limit: string;
  fee: string;
  quick_amounts: number[];
  processing_time: string;
  enabled: boolean;
  version: string;
}

export interface TermsRulesConfig {
  autoDep: string;
  manualDep: string;
  minWth: string;
  maxWth: string;
  noticeText: string;
  customTerms: string;
}

export interface ServiceAvailabilityConfig {
  paused: boolean;
  message: string;
}

export interface BonusPromotionsConfig {
  referral_bonus: string;
  referral_enabled: boolean;
}

export async function getSettingJson<T>(db: D1Database, key: string, fallback: T): Promise<T> {
  const row = await db
    .prepare('SELECT setting_value FROM system_settings WHERE setting_key = ? LIMIT 1')
    .bind(key)
    .first<{ setting_value: string }>();
  if (!row) return fallback;
  try {
    return { ...fallback, ...(JSON.parse(row.setting_value) as Partial<T>) };
  } catch {
    return fallback;
  }
}

export async function putSettingJson(db: D1Database, key: string, value: unknown): Promise<void> {
  await db
    .prepare(
      "INSERT INTO system_settings (setting_key, setting_value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = datetime('now')"
    )
    .bind(key, JSON.stringify(value))
    .run();
}

export async function loadGameRates(db: D1Database): Promise<GameRatesMap> {
  const rates = await getSettingJson<GameRatesMap>(db, 'game_win_rates', DEFAULT_GAME_RATES);
  for (const v of Object.values(rates)) {
    parseGameRate(v);
  }
  return rates;
}

export async function loadWithdrawalConfig(db: D1Database): Promise<WithdrawalConfig> {
  const terms = await getSettingJson<TermsRulesConfig>(db, 'terms_rules', {
    autoDep: '100',
    manualDep: '500',
    minWth: '500',
    maxWth: '99999',
    noticeText: '',
    customTerms: '',
  });
  const saved = await getSettingJson<Omit<WithdrawalConfig, 'version'>>(db, 'withdrawal_config', {
    minimum: '500.00',
    maximum: '99999.00',
    daily_limit: '99999.00',
    fee: '0.00',
    quick_amounts: [500, 1000, 2000, 5000],
    processing_time: '15-30 mins',
    enabled: true,
  });

  const minVal = Math.max(100, Number(terms.minWth || saved.minimum || 500));
  const dailyVal = Math.max(minVal, Number(terms.maxWth || saved.daily_limit || 99999));
  const maxVal = Math.max(minVal, Math.min(Number(saved.maximum || dailyVal), dailyVal));

  const payload = {
    ...saved,
    minimum: minVal.toFixed(2),
    maximum: maxVal.toFixed(2),
    daily_limit: dailyVal.toFixed(2),
    fee: Number(saved.fee || 0).toFixed(2),
    quick_amounts: saved.quick_amounts.filter((q) => q >= minVal && q <= maxVal),
  };
  const version = await sha256Hex(JSON.stringify(payload));
  return { ...payload, version };
}

export async function ensureDefaultAdmin(db: D1Database, env: { DEMO_ADMIN_USER?: string; DEMO_ADMIN_PASSWORD?: string }): Promise<void> {
  const existing = await db.prepare('SELECT admin_id FROM admin_users LIMIT 1').first<{ admin_id: number }>();
  if (existing) return;
  const username = (env.DEMO_ADMIN_USER || 'admin').trim();
  const password = env.DEMO_ADMIN_PASSWORD || 'MatkaAdmin@2026';
  const passwordHash = await hashSecret(password);
  await db
    .prepare("INSERT OR IGNORE INTO admin_users (username, display_name, password_hash, role) VALUES (?, 'Matka King Owner', ?, 'OWNER')")
    .bind(username, passwordHash)
    .run();
}
