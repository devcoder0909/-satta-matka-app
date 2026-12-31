import { Hono } from 'hono';
import { DEFAULT_GAME_RATES, MARKET_GAME_TYPES, type GameRatesMap } from '@matka-king/shared';
import { getMarketAvailability, nowIstDateStr } from '../lib/ist-time.ts';
import {
  type AuthConfig,
  type BonusPromotionsConfig,
  type BrandConfig,
  type PaymentConfig,
  type ServiceAvailabilityConfig,
  type TermsRulesConfig,
} from '../lib/settings.ts';
import { getStoredAsset } from '../lib/storage.ts';
import type { AppHonoEnv } from '../types.ts';

function encodeAssetPath(key: string): string {
  return key.split('/').map(encodeURIComponent).join('/');
}

export const publicRoutes = new Hono<AppHonoEnv>();

function parseJsonSafe<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return fallback;
  }
}

publicRoutes.get('/bootstrap', async (c) => {
  const db = c.env.DB;
  // Single query for all system_settings (replaces 8 separate D1 round-trips) + announcements in parallel
  const [settingsRows, announcements] = await Promise.all([
    db
      .prepare('SELECT setting_key, setting_value FROM system_settings')
      .all<{ setting_key: string; setting_value: string }>(),
    db
      .prepare("SELECT id, title, message, created_at FROM announcements WHERE status = 'ACTIVE' ORDER BY id DESC LIMIT 10")
      .all<{ id: number; title: string; message: string; created_at: string }>(),
  ]);

  const map = new Map<string, string>();
  for (const row of settingsRows.results) {
    map.set(row.setting_key, row.setting_value);
  }

  const brand = parseJsonSafe<BrandConfig>(map.get('brand_config'), {
    brandName: 'MATKA KING',
    tagline: 'play. verify. win.',
    brandColor: '#A8C7FA',
    logoKey: '',
    apkUrl: '',
  });
  const authConfig = parseJsonSafe<AuthConfig>(map.get('auth_config'), {
    mode: (c.env.AUTH_MODE as AuthConfig['mode']) || 'demo',
    otpEnabled: true,
    demoCodeHint: c.env.DEMO_OTP_CODE || '1234',
  });
  const rates = parseJsonSafe<GameRatesMap>(map.get('game_win_rates'), DEFAULT_GAME_RATES);
  const terms = parseJsonSafe<TermsRulesConfig>(map.get('terms_rules'), {
    autoDep: '100',
    manualDep: '500',
    minWth: '500',
    maxWth: '99999',
    noticeText: '',
    customTerms: '',
  });
  const payment = parseJsonSafe<PaymentConfig>(map.get('payment_config'), {
    upiId: '',
    payeeName: 'Matka King',
    whatsapp: '',
    directUpiEnabled: true,
    qrKey: '',
  });
  const withdrawal = parseJsonSafe<{ min_withdraw?: string; max_withdraw?: string; fee_percent?: string; processing_hours?: string }>(
    map.get('withdrawal_config'),
    { min_withdraw: '500', max_withdraw: '99999', fee_percent: '0', processing_hours: '24' }
  );
  const promos = parseJsonSafe<BonusPromotionsConfig>(map.get('bonus_promotions'), {
    referral_bonus: '10',
    referral_enabled: false,
  });
  const availability = parseJsonSafe<ServiceAvailabilityConfig>(map.get('service_availability'), {
    paused: false,
    message: '',
  });

  c.header('Cache-Control', 'public, max-age=15, s-maxage=30, stale-while-revalidate=60');
  return c.json({
    status: 'success',
    data: {
      brand: {
        ...brand,
        logoUrl: brand.logoKey ? `/api/v1/public/assets/${encodeAssetPath(brand.logoKey)}` : null,
      },
      auth: {
        mode: authConfig.mode,
        otpEnabled: authConfig.otpEnabled,
        demoMode: authConfig.mode === 'demo',
      },
      rates,
      games: MARKET_GAME_TYPES,
      terms,
      paymentPublic: {
        minDeposit: terms.autoDep,
        whatsappAvailable: Boolean(payment.whatsapp),
      },
      withdrawalLimits: withdrawal,
      promotions: promos,
      availability,
      announcements: announcements.results,
      istDate: nowIstDateStr(),
    },
  });
});

publicRoutes.get('/markets', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT market_id, market_name, category, open_time, close_time, result, status, sort_order FROM markets ORDER BY sort_order ASC, market_id ASC'
  ).all<{
    market_id: number;
    market_name: string;
    category: 'day' | 'night';
    open_time: string;
    close_time: string;
    result: string;
    status: 'running' | 'closed';
    sort_order: number;
  }>();

  const nowMs = Date.now();
  const istDate = nowIstDateStr(nowMs);
  const enriched = results.map((m) => ({
    ...m,
    availability: getMarketAvailability(m, nowMs),
  }));

  c.header('Cache-Control', 'public, max-age=10, s-maxage=15, stale-while-revalidate=30');
  return c.json({ status: 'success', istDate, data: enriched });
});

publicRoutes.get('/charts/:marketName', async (c) => {
  const marketName = decodeURIComponent(c.req.param('marketName')).trim().toUpperCase();
  const page = Math.max(1, Number(c.req.query('page') || 1));
  const limit = Math.min(52, Math.max(5, Number(c.req.query('limit') || 16)));
  const offset = (page - 1) * limit;

  const totalRow = await c.env.DB.prepare('SELECT COUNT(*) AS cnt FROM market_charts WHERE UPPER(market_name) = ?')
    .bind(marketName)
    .first<{ cnt: number }>();

  const { results } = await c.env.DB.prepare(
    'SELECT week_start, week_end, entries_json FROM market_charts WHERE UPPER(market_name) = ? ORDER BY week_start DESC LIMIT ? OFFSET ?'
  )
    .bind(marketName, limit, offset)
    .all<{ week_start: string; week_end: string; entries_json: string }>();

  const recentDeclared = await c.env.DB.prepare(
    'SELECT result_date, open_panna, jodi, close_panna, result FROM market_results WHERE UPPER(market_name) = ? ORDER BY result_date DESC LIMIT 14'
  )
    .bind(marketName)
    .all();

  const total = totalRow?.cnt ?? 0;
  return c.json({
    status: 'success',
    marketName,
    page,
    limit,
    total,
    pages: Math.max(1, Math.ceil(total / limit)),
    recentResults: recentDeclared.results,
    weeks: results.map((r) => ({
      weekStart: r.week_start,
      weekEnd: r.week_end,
      days: JSON.parse(r.entries_json),
    })),
  });
});

publicRoutes.get('/assets/:key{.+}', async (c) => {
  const raw = c.req.param('key');
  const key = decodeURIComponent(raw);
  if (key.includes('..') || (!key.startsWith('brand-assets/') && !key.startsWith('payment-qr/'))) {
    return c.json({ status: 'error', message: 'Forbidden asset path.' }, 403);
  }
  const res = await getStoredAsset(c.env, key, 'public, max-age=3600');
  if (!res) return c.json({ status: 'error', message: 'Asset not found.' }, 404);
  return res;
});
