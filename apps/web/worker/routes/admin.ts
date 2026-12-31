import { Hono } from 'hono';
import { z } from 'zod';
import {
  DEFAULT_GAME_RATES,
  bidReadyForSettlement,
  calculateAnkDigit,
  checkBidWin,
  declareResultSchema,
  gamePayoutMinor,
  parseGameRate,
  pointsDecimal,
  pointsMinor,
} from '@matka-king/shared';
import { decryptJson, hashSecret, randomId, verifySecret } from '../lib/crypto.ts';
import { processPendingPushJobs } from '../lib/fcm.ts';
import { nowIstDateStr } from '../lib/ist-time.ts';
import { deleteStoredAsset, getStoredAsset, putStoredAsset } from '../lib/storage.ts';
import {
  getSettingJson,
  loadGameRates,
  loadWithdrawalConfig,
  putSettingJson,
  type AuthConfig,
  type BrandConfig,
  type PaymentConfig,
  type ServiceAvailabilityConfig,
  type TermsRulesConfig,
} from '../lib/settings.ts';
import { getEncryptionKey, requireAdminAuth } from '../middleware/auth.ts';
import type { AppHonoEnv } from '../types.ts';

export const adminRoutes = new Hono<AppHonoEnv>();
adminRoutes.use('*', requireAdminAuth);

async function logAudit(db: D1Database, adminUser: string, action: string, target: string, details: string, ip = '') {
  await db
    .prepare('INSERT INTO admin_audit_logs (admin_user, action, target, details, ip_address) VALUES (?, ?, ?, ?, ?)')
    .bind(adminUser, action, target, details, ip)
    .run();
}

adminRoutes.get('/dashboard', async (c) => {
  const db = c.env.DB;
  const istToday = nowIstDateStr();
  // Batched into 4 queries total (down from 7) + includes brandLogoUrl to eliminate extra /bootstrap call
  const [usersAgg, marketsAgg, txAgg, todayBids, settingsRows] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS cnt, COALESCE(SUM(wallet_balance_minor), 0) AS bal_minor FROM users WHERE status != 'anonymized'")
      .first<{ cnt: number; bal_minor: number }>(),
    db.prepare('SELECT COUNT(*) AS cnt FROM markets').first<{ cnt: number }>(),
    db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN type = 'DEPOSIT' AND status = 'PENDING' THEN 1 ELSE 0 END), 0) AS pending_dep,
           COALESCE(SUM(CASE WHEN type = 'WITHDRAW' AND status = 'PENDING' THEN 1 ELSE 0 END), 0) AS pending_wth,
           COALESCE(SUM(CASE WHEN type = 'WITHDRAW' AND status IN ('APPROVED','PROCESSING') THEN 1 ELSE 0 END), 0) AS in_progress_wth
         FROM transactions`
      )
      .first<{ pending_dep: number; pending_wth: number; in_progress_wth: number }>(),
    db.prepare('SELECT COUNT(*) AS cnt, COALESCE(SUM(amount_minor), 0) AS vol_minor FROM user_bids WHERE bid_date = ?')
      .bind(istToday)
      .first<{ cnt: number; vol_minor: number }>(),
    db
      .prepare("SELECT setting_key, setting_value FROM system_settings WHERE setting_key IN ('service_availability', 'brand_config')")
      .all<{ setting_key: string; setting_value: string }>(),
  ]);

  let availability: ServiceAvailabilityConfig = { paused: false, message: '' };
  let brandLogoUrl: string | null = null;
  for (const row of settingsRows.results) {
    try {
      if (row.setting_key === 'service_availability') {
        availability = { ...availability, ...(JSON.parse(row.setting_value) as Partial<ServiceAvailabilityConfig>) };
      } else if (row.setting_key === 'brand_config') {
        const b = JSON.parse(row.setting_value) as Partial<BrandConfig>;
        if (b.logoKey) {
          brandLogoUrl = `/api/v1/public/assets/${b.logoKey.split('/').map(encodeURIComponent).join('/')}`;
        }
      }
    } catch {
      // Ignore malformed setting row
    }
  }

  return c.json({
    status: 'success',
    data: {
      istDate: istToday,
      totalUsers: usersAgg?.cnt ?? 0,
      totalWallet: pointsDecimal(usersAgg?.bal_minor ?? 0),
      totalMarkets: marketsAgg?.cnt ?? 0,
      pendingDeposits: txAgg?.pending_dep ?? 0,
      pendingWithdrawals: txAgg?.pending_wth ?? 0,
      inProgressWithdrawals: txAgg?.in_progress_wth ?? 0,
      todayBidsCount: todayBids?.cnt ?? 0,
      todayBidsVolume: pointsDecimal(todayBids?.vol_minor ?? 0),
      serviceAvailability: availability,
      brandLogoUrl,
    },
  });
});

// ================= MARKETS CRUD =================
adminRoutes.get('/markets', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT market_id, market_name, category, open_time, close_time, result, status, sort_order FROM markets ORDER BY sort_order ASC, market_id ASC'
  ).all();
  return c.json({ status: 'success', data: results });
});

adminRoutes.post('/markets', async (c) => {
  const admin = c.get('admin')!;
  const body = await c.req.json().catch(() => null);
  const parsed = z
    .object({
      marketName: z.string().trim().min(2).max(80).transform((s) => s.toUpperCase()),
      category: z.enum(['day', 'night']),
      openTime: z.string().trim().regex(/^\d{1,2}:\d{2}\s*(AM|PM)$/i, 'Use HH:MM AM/PM'),
      closeTime: z.string().trim().regex(/^\d{1,2}:\d{2}\s*(AM|PM)$/i, 'Use HH:MM AM/PM'),
      status: z.enum(['running', 'closed']).default('running'),
    })
    .safeParse(body);

  if (!parsed.success) {
    return c.json({ status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid market.' }, 422);
  }

  const d = parsed.data;
  try {
    await c.env.DB.prepare(
      "INSERT INTO markets (market_name, category, open_time, close_time, result, status) VALUES (?, ?, ?, ?, '***_**_***', ?)"
    )
      .bind(d.marketName, d.category, d.openTime.toUpperCase(), d.closeTime.toUpperCase(), d.status)
      .run();
  } catch {
    return c.json({ status: 'error', message: 'Market name already exists.' }, 409);
  }

  await logAudit(c.env.DB, admin.username, 'CREATE_MARKET', d.marketName, `${d.openTime} - ${d.closeTime}`);
  return c.json({ status: 'success', message: `Market ${d.marketName} created.` });
});

adminRoutes.put('/markets/:id', async (c) => {
  const admin = c.get('admin')!;
  const id = Number(c.req.param('id'));
  const body = await c.req.json().catch(() => null);
  const parsed = z
    .object({
      marketName: z.string().trim().min(2).max(80).transform((s) => s.toUpperCase()).optional(),
      category: z.enum(['day', 'night']).optional(),
      openTime: z.string().trim().regex(/^\d{1,2}:\d{2}\s*(AM|PM)$/i, 'Use HH:MM AM/PM').optional(),
      closeTime: z.string().trim().regex(/^\d{1,2}:\d{2}\s*(AM|PM)$/i, 'Use HH:MM AM/PM').optional(),
      status: z.enum(['running', 'closed']).optional(),
    })
    .safeParse(body);

  if (!parsed.success || !Number.isInteger(id)) {
    return c.json({ status: 'error', message: parsed.success ? 'Invalid market ID.' : (parsed.error.issues[0]?.message ?? 'Invalid market update.') }, 422);
  }

  const current = await c.env.DB.prepare('SELECT * FROM markets WHERE market_id = ? LIMIT 1')
    .bind(id)
    .first<{ market_name: string; category: string; open_time: string; close_time: string; status: string }>();
  if (!current) return c.json({ status: 'error', message: 'Market not found.' }, 404);

  const d = parsed.data;
  const nextName = d.marketName ?? current.market_name;
  try {
    await c.env.DB.prepare('UPDATE markets SET market_name = ?, category = ?, open_time = ?, close_time = ?, status = ? WHERE market_id = ?')
      .bind(
        nextName,
        d.category ?? current.category,
        (d.openTime ?? current.open_time).toUpperCase(),
        (d.closeTime ?? current.close_time).toUpperCase(),
        d.status ?? current.status,
        id
      )
      .run();
  } catch {
    return c.json({ status: 'error', message: 'Market name already exists.' }, 409);
  }

  if (nextName !== current.market_name) {
    await c.env.DB.batch([
      c.env.DB.prepare('UPDATE user_bids SET market_name = ? WHERE UPPER(market_name) = ?').bind(nextName, current.market_name.toUpperCase()),
      c.env.DB.prepare('UPDATE market_results SET market_name = ? WHERE UPPER(market_name) = ?').bind(nextName, current.market_name.toUpperCase()),
    ]).catch(() => {
      // Non-fatal if history tables differ
    });
  }

  await logAudit(c.env.DB, admin.username, 'UPDATE_MARKET', nextName, JSON.stringify(d));
  return c.json({ status: 'success', message: `${nextName} updated.` });
});

adminRoutes.delete('/markets/:id', async (c) => {
  const admin = c.get('admin')!;
  const id = Number(c.req.param('id'));
  const current = await c.env.DB.prepare('SELECT market_name FROM markets WHERE market_id = ?')
    .bind(id)
    .first<{ market_name: string }>();
  if (!current) return c.json({ status: 'error', message: 'Market not found.' }, 404);

  await c.env.DB.prepare('DELETE FROM markets WHERE market_id = ?').bind(id).run();
  await logAudit(c.env.DB, admin.username, 'DELETE_MARKET', current.market_name, 'Deleted market');
  return c.json({ status: 'success', message: `${current.market_name} deleted.` });
});

// ================= LIVE BID LIABILITY EXPOSURE =================
adminRoutes.get('/markets/:name/exposure', async (c) => {
  const marketName = decodeURIComponent(c.req.param('name')).trim().toUpperCase();
  const date = c.req.query('date') || nowIstDateStr();
  const rates = await loadGameRates(c.env.DB).catch(() => DEFAULT_GAME_RATES);

  const { results } = await c.env.DB.prepare(
    "SELECT game_type, session, digit, amount_minor FROM user_bids WHERE UPPER(market_name) = ? AND bid_date = ? AND status = 'Pending'"
  )
    .bind(marketName, date)
    .all<{ game_type: string; session: string; digit: string; amount_minor: number }>();

  let totalCollectionMinor = 0;
  const byBucket = new Map<string, { gameType: string; session: string; digit: string; stakeMinor: number; payoutMinor: number; count: number }>();

  for (const row of results) {
    totalCollectionMinor += row.amount_minor;
    const payoutMinor = gamePayoutMinor(row.amount_minor, row.game_type, rates);
    const key = `${row.session}:${row.game_type}:${row.digit}`;
    const existing = byBucket.get(key) ?? {
      gameType: row.game_type,
      session: row.session,
      digit: row.digit,
      stakeMinor: 0,
      payoutMinor: 0,
      count: 0,
    };
    existing.stakeMinor += row.amount_minor;
    existing.payoutMinor += payoutMinor;
    existing.count += 1;
    byBucket.set(key, existing);
  }

  // Single Digit 0-9 quick exposure summary (Open & Close)
  const digitExposure = Array.from({ length: 10 }, (_, i) => {
    const d = String(i);
    let openPayout = 0;
    let closePayout = 0;
    for (const item of byBucket.values()) {
      if (item.gameType.toLowerCase().includes('single digit') && item.digit === d) {
        if (item.session === 'OPEN') openPayout += item.payoutMinor;
        else closePayout += item.payoutMinor;
      }
    }
    return {
      digit: d,
      openPayout: pointsDecimal(openPayout),
      closePayout: pointsDecimal(closePayout),
    };
  });

  const topLiabilities = Array.from(byBucket.values())
    .sort((a, b) => b.payoutMinor - a.payoutMinor)
    .slice(0, 15)
    .map((item) => ({
      ...item,
      stake: pointsDecimal(item.stakeMinor),
      potentialPayout: pointsDecimal(item.payoutMinor),
    }));

  return c.json({
    status: 'success',
    data: {
      marketName,
      date,
      pendingBidsCount: results.length,
      totalCollection: pointsDecimal(totalCollectionMinor),
      digitExposure,
      topLiabilities,
    },
  });
});

// ================= RESULT DECLARATION & SETTLEMENT =================
adminRoutes.post('/results', async (c) => {
  const admin = c.get('admin')!;
  const body = await c.req.json().catch(() => null);
  const parsed = declareResultSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid result payload.' }, 422);
  }

  const { marketName, date, action, reason } = parsed.data;
  const openPanna = parsed.data.openPanna || '';
  const closePanna = parsed.data.closePanna || '';
  let jodi = parsed.data.jodi || '';

  const market = await c.env.DB.prepare('SELECT market_id, market_name FROM markets WHERE UPPER(market_name) = UPPER(?) LIMIT 1')
    .bind(marketName)
    .first<{ market_id: number; market_name: string }>();
  if (!market) return c.json({ status: 'error', message: 'Market not found.' }, 404);

  if (action === 'reset') {
    const settled = await c.env.DB.prepare(
      "SELECT bid_id FROM user_bids WHERE market_name = ? AND bid_date = ? AND status IN ('Won','Lost') LIMIT 1"
    )
      .bind(market.market_name, date)
      .first();
    if (settled) {
      return c.json({ status: 'error', message: 'Settled bids cannot be reset. Use Result Correction.' }, 409);
    }
    await c.env.DB.batch([
      c.env.DB.prepare("UPDATE markets SET result = '***_**_***', status = 'running' WHERE market_id = ?").bind(market.market_id),
      c.env.DB.prepare('DELETE FROM market_results WHERE market_name = ? AND result_date = ?').bind(market.market_name, date),
    ]);
    await logAudit(c.env.DB, admin.username, 'RESET_RESULT', market.market_name, `Reset for ${date}`);
    return c.json({ status: 'success', message: `Result reset for ${market.market_name}.` });
  }

  const openAnk = calculateAnkDigit(openPanna);
  const closeAnk = calculateAnkDigit(closePanna);
  if (openAnk === null) {
    return c.json({ status: 'error', message: 'Provide a valid 3-digit Open Pana.' }, 422);
  }
  if (openAnk !== null && closeAnk !== null) {
    const computedJodi = `${openAnk}${closeAnk}`;
    if (jodi && jodi !== computedJodi) {
      return c.json({ status: 'error', message: `Jodi must equal ${computedJodi}.` }, 422);
    }
    jodi = computedJodi;
  } else {
    if (jodi && jodi !== `${openAnk}*`) {
      return c.json({ status: 'error', message: `Open Jodi must equal ${openAnk}*.` }, 422);
    }
    jodi = `${openAnk}*`;
  }

  if (action === 'correct_result' && closeAnk === null) {
    return c.json({ status: 'error', message: 'Result correction requires both Open and Close Panas.' }, 422);
  }
  if (action === 'correct_result' && (!reason || reason.trim().length < 5)) {
    return c.json({ status: 'error', message: 'Correction requires a reason (min 5 characters).' }, 422);
  }

  const isLiveOpenOnly = action === 'live_open' || closePanna === '';
  const finalOpen = openPanna || '***';
  const finalClose = closePanna || '***';
  const fullResult = `${finalOpen}-${jodi}-${finalClose}`;
  const marketStatus = isLiveOpenOnly ? 'running' : 'closed';
  const rates = await loadGameRates(c.env.DB);

  if (action === 'preview') {
    const { results: pending } = await c.env.DB.prepare(
      "SELECT game_type, session, digit, amount_minor FROM user_bids WHERE market_name = ? AND bid_date = ? AND status = 'Pending'"
    )
      .bind(market.market_name, date)
      .all<{ game_type: string; session: string; digit: string; amount_minor: number }>();

    let winners = 0;
    let payoutMinor = 0;
    for (const b of pending) {
      if (bidReadyForSettlement(b.game_type, b.session, isLiveOpenOnly) && checkBidWin(b.game_type, b.session, b.digit, openAnk, finalOpen, closeAnk, finalClose, jodi)) {
        winners++;
        payoutMinor += gamePayoutMinor(b.amount_minor, b.game_type, rates);
      }
    }
    return c.json({
      status: 'success',
      preview: {
        marketName: market.market_name,
        date,
        result: fullResult,
        totalPendingBids: pending.length,
        estimatedWinners: winners,
        estimatedPayout: pointsDecimal(payoutMinor),
      },
    });
  }

  // Handle controlled correction reversal first
  const stmts: D1PreparedStatement[] = [];
  let reversalsCount = 0;

  if (action === 'correct_result') {
    const correctionNonce = randomId('COR_', 6);
    const { results: wonBids } = await c.env.DB.prepare(
      "SELECT bid_id, user_id, user_phone, game_type, amount_minor FROM user_bids WHERE market_name = ? AND bid_date = ? AND status = 'Won'"
    )
      .bind(market.market_name, date)
      .all<{ bid_id: string; user_id: number; user_phone: string; game_type: string; amount_minor: number }>();

    for (const wb of wonBids) {
      const prior = await c.env.DB.prepare(
        "SELECT amount_minor FROM credit_ledger WHERE reference_id = ? AND reason IN ('BET_WON','RESULT_CORRECTION_WIN') AND type = 'CREDIT' ORDER BY id DESC LIMIT 1"
      )
        .bind(wb.bid_id)
        .first<{ amount_minor: number }>();
      const revMinor = prior?.amount_minor ?? gamePayoutMinor(wb.amount_minor, wb.game_type, rates);

      stmts.push(
        c.env.DB.prepare("UPDATE users SET wallet_balance_minor = wallet_balance_minor - ? WHERE user_id = ? AND status = 'active'").bind(
          revMinor,
          wb.user_id
        ),
        c.env.DB.prepare(
          `INSERT INTO credit_ledger (user_phone, type, amount_minor, balance_before_minor, balance_after_minor, reason, reference_id, description, operation_key)
           SELECT mobile, 'DEBIT', ?, wallet_balance_minor + ?, wallet_balance_minor, 'RESULT_CORRECTION_REVERSAL', ?, ?, ?
           FROM users WHERE user_id = ?`
        ).bind(revMinor, revMinor, wb.bid_id, `Correction reversal (${market.market_name}): ${reason}`, `${correctionNonce}:${wb.bid_id}`, wb.user_id)
      );
      reversalsCount++;
    }

    stmts.push(
      c.env.DB.prepare("UPDATE user_bids SET status = 'Pending' WHERE market_name = ? AND bid_date = ? AND status IN ('Won','Lost')").bind(
        market.market_name,
        date
      )
    );
  }

  // Gather bids to settle
  const bidsQueryStatus = action === 'correct_result' ? "status IN ('Pending','Won','Lost')" : "status = 'Pending'";
  const { results: targetBids } = await c.env.DB.prepare(
    `SELECT bid_id, user_id, user_phone, game_type, session, digit, amount_minor FROM user_bids WHERE market_name = ? AND bid_date = ? AND ${bidsQueryStatus}`
  )
    .bind(market.market_name, date)
    .all<{ bid_id: string; user_id: number; user_phone: string; game_type: string; session: string; digit: string; amount_minor: number }>();

  stmts.push(
    c.env.DB.prepare('UPDATE markets SET result = ?, status = ? WHERE market_id = ?').bind(fullResult, marketStatus, market.market_id),
    c.env.DB.prepare(
      `INSERT INTO market_results (market_name, result_date, open_panna, jodi, close_panna, result)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(market_name, result_date) DO UPDATE SET open_panna = excluded.open_panna, jodi = excluded.jodi, close_panna = excluded.close_panna, result = excluded.result`
    ).bind(market.market_name, date, finalOpen, jodi, finalClose, fullResult)
  );

  let winnersCount = 0;
  let totalPayoutMinor = 0;
  const winOpPrefix = action === 'correct_result' ? randomId('CWIN_', 5) : 'WIN';

  for (const b of targetBids) {
    if (!bidReadyForSettlement(b.game_type, b.session, isLiveOpenOnly)) continue;
    const isWin = checkBidWin(b.game_type, b.session, b.digit, openAnk, finalOpen, closeAnk, finalClose, jodi);
    if (isWin) {
      const winMinor = gamePayoutMinor(b.amount_minor, b.game_type, rates);
      winnersCount++;
      totalPayoutMinor += winMinor;
      stmts.push(
        c.env.DB.prepare("UPDATE user_bids SET status = 'Won' WHERE bid_id = ?").bind(b.bid_id),
        c.env.DB.prepare('UPDATE users SET wallet_balance_minor = wallet_balance_minor + ? WHERE user_id = ?').bind(winMinor, b.user_id),
        c.env.DB.prepare(
          `INSERT INTO credit_ledger (user_phone, type, amount_minor, balance_before_minor, balance_after_minor, reason, reference_id, description, operation_key)
           SELECT mobile, 'CREDIT', ?, wallet_balance_minor - ?, wallet_balance_minor, ?, ?, ?, ?
           FROM users WHERE user_id = ?`
        ).bind(
          winMinor,
          winMinor,
          action === 'correct_result' ? 'RESULT_CORRECTION_WIN' : 'BET_WON',
          b.bid_id,
          `Win on ${market.market_name} (${b.game_type} [${b.digit}])`,
          `${winOpPrefix}:${b.bid_id}`,
          b.user_id
        )
      );
    } else if (!isLiveOpenOnly) {
      stmts.push(c.env.DB.prepare("UPDATE user_bids SET status = 'Lost' WHERE bid_id = ?").bind(b.bid_id));
    }
  }

  const nowTs = Math.floor(Date.now() / 1000);
  const notifKind = action === 'correct_result' ? 'corrected' : isLiveOpenOnly ? 'open' : 'final';
  const notifTitle = `${market.market_name} Result ${notifKind === 'open' ? 'Open' : notifKind === 'corrected' ? 'Corrected' : 'Declared'}`;
  const notifMsg = `${market.market_name} (${date}): ${fullResult}`;

  stmts.push(
    c.env.DB.prepare(
      'INSERT INTO result_notifications (market, result_date, result, kind, title, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).bind(market.market_name, date, fullResult, notifKind, notifTitle, notifMsg, nowTs)
  );

  try {
    await c.env.DB.batch(stmts);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('CHECK constraint failed')) {
      return c.json({ status: 'error', message: 'Correction failed: a winner has insufficient balance to reverse prior win.' }, 409);
    }
    return c.json({ status: 'error', message: 'Database error during result settlement.' }, 500);
  }

  // Enqueue push jobs for opted-in devices and dispatch immediately in background
  const lastEvent = await c.env.DB.prepare('SELECT id FROM result_notifications ORDER BY id DESC LIMIT 1').first<{ id: number }>();
  if (lastEvent?.id) {
    await c.env.DB.prepare(
      "INSERT OR IGNORE INTO result_push_jobs (event_id, device_id, status, attempts, available_at) SELECT ?, id, 'pending', 0, ? FROM native_devices WHERE enabled = 1"
    )
      .bind(lastEvent.id, nowTs)
      .run();

    const fcmJson = (c.env as unknown as Record<string, string | undefined>).FCM_SERVICE_ACCOUNT_JSON;
    if (fcmJson) {
      c.executionCtx.waitUntil(processPendingPushJobs(c.env.DB, fcmJson));
    }
  }

  await logAudit(
    c.env.DB,
    admin.username,
    action === 'correct_result' ? 'CORRECT_RESULT' : 'DECLARE_RESULT',
    market.market_name,
    `${fullResult} | Winners: ${winnersCount} | Payout: ₹${pointsDecimal(totalPayoutMinor)}${reversalsCount ? ` | Reversals: ${reversalsCount}` : ''}`
  );

  return c.json({
    status: 'success',
    message: `${market.market_name} updated to ${fullResult}. Winners settled: ${winnersCount}.`,
    data: {
      result: fullResult,
      winners: winnersCount,
      payout: pointsDecimal(totalPayoutMinor),
      reversals: reversalsCount,
    },
  });
});

// ================= TRANSACTIONS (DEPOSITS & WITHDRAWALS) =================
adminRoutes.get('/transactions', async (c) => {
  const type = (c.req.query('type') || 'ALL').toUpperCase();
  const status = (c.req.query('status') || 'ALL').toUpperCase();
  const search = (c.req.query('search') || '').trim();
  const page = Math.max(1, Number(c.req.query('page') || 1));
  const limit = 25;
  const offset = (page - 1) * limit;

  const where: string[] = [];
  const args: unknown[] = [];

  if (type === 'DEPOSIT' || type === 'WITHDRAW') {
    where.push('type = ?');
    args.push(type);
  }
  if (status === 'IN_PROGRESS') {
    where.push("status IN ('APPROVED','PROCESSING')");
  } else if (['PENDING', 'SUCCESS', 'REJECTED', 'APPROVED', 'PROCESSING', 'PAID', 'FAILED'].includes(status)) {
    where.push('status = ?');
    args.push(status);
  }
  if (search) {
    where.push('(req_code LIKE ? OR user_name LIKE ? OR user_phone LIKE ? OR utr_number LIKE ? OR payout_reference LIKE ?)');
    const like = `%${search}%`;
    args.push(like, like, like, like, like);
  }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const totalRow = await c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM transactions ${clause}`)
    .bind(...args)
    .first<{ cnt: number }>();

  const { results } = await c.env.DB.prepare(
    `SELECT txn_id, req_code, user_phone, user_name, type, method, amount_minor, fee_minor, net_amount_minor, utr_number, screenshot_key, destination_masked, payout_reference, admin_note, status, created_at, updated_at
     FROM transactions ${clause} ORDER BY txn_id DESC LIMIT ? OFFSET ?`
  )
    .bind(...args, limit, offset)
    .all<{
      txn_id: number;
      req_code: string;
      user_phone: string;
      user_name: string;
      type: string;
      method: string;
      amount_minor: number;
      fee_minor: number;
      net_amount_minor: number;
      utr_number: string | null;
      screenshot_key: string | null;
      destination_masked: string | null;
      payout_reference: string | null;
      admin_note: string | null;
      status: string;
      created_at: string;
      updated_at: string | null;
    }>();

  return c.json({
    status: 'success',
    total: totalRow?.cnt ?? 0,
    page,
    pages: Math.max(1, Math.ceil((totalRow?.cnt ?? 0) / limit)),
    data: results.map((t) => ({
      ...t,
      amount: pointsDecimal(t.amount_minor),
      fee: pointsDecimal(t.fee_minor),
      netAmount: pointsDecimal(t.net_amount_minor),
      screenshotUrl: t.screenshot_key ? `/api/v1/admin/uploads/${t.screenshot_key.split('/').map(encodeURIComponent).join('/')}` : null,
    })),
  });
});

adminRoutes.post('/transactions/action', async (c) => {
  const admin = c.get('admin')!;
  const body = await c.req.json().catch(() => null);
  const parsed = z
    .object({
      reqCode: z.string().trim().min(3).max(50),
      action: z.enum(['REVEAL', 'APPROVE', 'REJECT', 'PROCESS', 'PAID', 'FAIL']),
      reason: z.string().trim().max(500).optional().default(''),
      payoutReference: z.string().trim().toUpperCase().max(100).optional().default(''),
      transferConfirmed: z.boolean().optional(),
      expectedStatus: z.string().optional(),
    })
    .safeParse(body);

  if (!parsed.success) {
    return c.json({ status: 'error', message: 'Invalid transaction action.' }, 422);
  }

  const { reqCode, action, reason, payoutReference, transferConfirmed, expectedStatus } = parsed.data;
  const txn = await c.env.DB.prepare('SELECT * FROM transactions WHERE req_code = ? LIMIT 1')
    .bind(reqCode)
    .first<{
      txn_id: number;
      req_code: string;
      user_phone: string;
      type: 'DEPOSIT' | 'WITHDRAW';
      amount_minor: number;
      destination_encrypted: string | null;
      payout_reference: string | null;
      status: string;
    }>();

  if (!txn) return c.json({ status: 'error', message: 'Transaction not found.' }, 404);

  if (action === 'REVEAL') {
    if (txn.type !== 'WITHDRAW' || !txn.destination_encrypted) {
      return c.json({ status: 'error', message: 'No encrypted payout details available.' }, 400);
    }
    const details = await decryptJson(txn.destination_encrypted, getEncryptionKey(c.env));
    await logAudit(c.env.DB, admin.username, 'REVEAL_PAYOUT_DESTINATION', reqCode, 'Viewed destination');
    return c.json({ status: 'success', data: details });
  }

  const map: Record<string, string> =
    txn.type === 'DEPOSIT'
      ? { APPROVE: 'SUCCESS', REJECT: 'REJECTED' }
      : { APPROVE: 'APPROVED', PROCESS: 'PROCESSING', PAID: 'PAID', REJECT: 'REJECTED', FAIL: 'FAILED' };

  const nextStatus = map[action];
  if (!nextStatus) return c.json({ status: 'error', message: 'Unsupported action for this transaction type.' }, 400);
  if (txn.status === nextStatus) return c.json({ status: 'success', newStatus: nextStatus });

  const allowed: Record<string, string[]> = {
    PENDING: ['APPROVED', 'SUCCESS', 'REJECTED'],
    APPROVED: ['PROCESSING', 'PAID', 'FAILED'],
    PROCESSING: ['PAID', 'FAILED'],
  };
  if (!(allowed[txn.status] ?? []).includes(nextStatus) || (expectedStatus && expectedStatus !== txn.status)) {
    return c.json({ status: 'error', message: 'Transaction status already changed. Refresh queue.' }, 409);
  }
  if ((nextStatus === 'REJECTED' || nextStatus === 'FAILED') && reason.length < 3) {
    return c.json({ status: 'error', message: 'Provide a clear reason (min 3 characters).' }, 422);
  }
  if (nextStatus === 'PAID' && !transferConfirmed) {
    return c.json({ status: 'error', message: 'Confirm bank/UPI transfer before marking PAID.' }, 422);
  }

  const user = await c.env.DB.prepare('SELECT user_id, mobile FROM users WHERE mobile = ? LIMIT 1')
    .bind(txn.user_phone)
    .first<{ user_id: number; mobile: string }>();
  if (!user) return c.json({ status: 'error', message: 'User account missing.' }, 409);

  const stmts: D1PreparedStatement[] = [];
  if (txn.type === 'DEPOSIT' && nextStatus === 'SUCCESS') {
    stmts.push(
      c.env.DB.prepare('UPDATE users SET wallet_balance_minor = wallet_balance_minor + ? WHERE user_id = ?').bind(
        txn.amount_minor,
        user.user_id
      ),
      c.env.DB.prepare(
        `INSERT INTO credit_ledger (user_phone, type, amount_minor, balance_before_minor, balance_after_minor, reason, reference_id, description, operation_key)
         SELECT mobile, 'CREDIT', ?, wallet_balance_minor - ?, wallet_balance_minor, 'DEPOSIT', ?, 'Deposit verified', ?
         FROM users WHERE user_id = ?`
      ).bind(txn.amount_minor, txn.amount_minor, reqCode, `${reqCode}:DEPOSIT`, user.user_id)
    );
  } else if (txn.type === 'WITHDRAW' && (nextStatus === 'REJECTED' || nextStatus === 'FAILED')) {
    stmts.push(
      c.env.DB.prepare('UPDATE users SET wallet_balance_minor = wallet_balance_minor + ? WHERE user_id = ?').bind(
        txn.amount_minor,
        user.user_id
      ),
      c.env.DB.prepare(
        `INSERT INTO credit_ledger (user_phone, type, amount_minor, balance_before_minor, balance_after_minor, reason, reference_id, description, operation_key)
         SELECT mobile, 'CREDIT', ?, wallet_balance_minor - ?, wallet_balance_minor, 'WITHDRAWAL_REFUND', ?, ?, ?
         FROM users WHERE user_id = ?`
      ).bind(txn.amount_minor, txn.amount_minor, reqCode, `Withdrawal ${nextStatus.toLowerCase()}: ${reason}`, `${reqCode}:WITHDRAWAL_REFUND`, user.user_id)
    );
  }

  const finalRef = payoutReference || txn.payout_reference || null;
  stmts.push(
    c.env.DB.prepare(
      "UPDATE transactions SET status = ?, admin_note = ?, payout_reference = ?, updated_at = datetime('now') WHERE req_code = ? AND status = ?"
    ).bind(nextStatus, reason, finalRef, reqCode, txn.status),
    c.env.DB.prepare(
      'INSERT INTO financial_events (req_code, previous_status, new_status, actor, reason, payout_reference) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(reqCode, txn.status, nextStatus, admin.username, reason, finalRef),
    c.env.DB.prepare(
      'INSERT OR IGNORE INTO wallet_notifications (user_phone, req_code, status, message) VALUES (?, ?, ?, ?)'
    ).bind(
      txn.user_phone,
      reqCode,
      nextStatus,
      `${txn.type === 'DEPOSIT' ? 'Deposit' : 'Withdrawal'} ₹${pointsDecimal(txn.amount_minor)} is now ${nextStatus}${reason ? `: ${reason}` : ''}.`
    )
  );

  try {
    await c.env.DB.batch(stmts);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('UNIQUE constraint failed')) {
      return c.json({ status: 'error', message: 'Conflict: transaction already processed or duplicate payout reference.' }, 409);
    }
    return c.json({ status: 'error', message: 'Unable to update transaction.' }, 500);
  }

  await logAudit(c.env.DB, admin.username, `TXN_${action}`, reqCode, `${txn.status} -> ${nextStatus}`);
  return c.json({ status: 'success', newStatus: nextStatus });
});

adminRoutes.get('/uploads/:key{.+}', async (c) => {
  const key = decodeURIComponent(c.req.param('key'));
  if (key.includes('..')) return c.json({ status: 'error', message: 'Forbidden path.' }, 403);
  const res = await getStoredAsset(c.env, key, 'private, max-age=300');
  if (!res) return c.json({ status: 'error', message: 'File not found.' }, 404);
  return res;
});

// ================= MEMBERS, BIDS, SETTINGS, ANNOUNCEMENTS, AUDIT =================
adminRoutes.get('/members', async (c) => {
  const search = (c.req.query('search') || '').trim();
  const clause = search ? "WHERE status != 'anonymized' AND (full_name LIKE ? OR mobile LIKE ?)" : "WHERE status != 'anonymized'";
  const args = search ? [`%${search}%`, `%${search}%`] : [];
  const { results } = await c.env.DB.prepare(
    `SELECT user_id, full_name, mobile, wallet_balance_minor, status, is_demo, created_at FROM users ${clause} ORDER BY user_id DESC LIMIT 100`
  )
    .bind(...args)
    .all<{
      user_id: number;
      full_name: string;
      mobile: string;
      wallet_balance_minor: number;
      status: string;
      is_demo: number;
      created_at: string;
    }>();

  return c.json({
    status: 'success',
    data: results.map((u) => ({ ...u, walletBalance: pointsDecimal(u.wallet_balance_minor) })),
  });
});

adminRoutes.post('/members/:id/status', async (c) => {
  const admin = c.get('admin')!;
  const id = Number(c.req.param('id'));
  const body = await c.req.json().catch(() => null);
  const status = body?.status === 'suspended' ? 'suspended' : body?.status === 'active' ? 'active' : null;
  if (!status) return c.json({ status: 'error', message: 'Invalid status.' }, 422);
  await c.env.DB.prepare('UPDATE users SET status = ? WHERE user_id = ?').bind(status, id).run();
  await logAudit(c.env.DB, admin.username, 'MEMBER_STATUS', String(id), `Set status to ${status}`);
  return c.json({ status: 'success' });
});

adminRoutes.put('/members/:id', async (c) => {
  const admin = c.get('admin')!;
  const id = Number(c.req.param('id'));
  const body = await c.req.json().catch(() => null);
  const parsed = z
    .object({
      fullName: z.string().trim().min(2).max(80).optional(),
      mobile: z.string().trim().regex(/^[0-9]{10}$/, 'Enter a valid 10-digit mobile number.').optional(),
      status: z.enum(['active', 'suspended']).optional(),
      newMpin: z.string().trim().regex(/^[0-9]{4}$/, 'MPIN must be 4 digits.').optional().or(z.literal('')),
    })
    .safeParse(body);

  if (!parsed.success || !Number.isInteger(id)) {
    return c.json(
      { status: 'error', message: parsed.success ? 'Invalid member ID.' : (parsed.error.issues[0]?.message ?? 'Invalid member update.') },
      422
    );
  }

  const current = await c.env.DB.prepare('SELECT user_id, full_name, mobile, status FROM users WHERE user_id = ? LIMIT 1')
    .bind(id)
    .first<{ user_id: number; full_name: string; mobile: string; status: string }>();
  if (!current) return c.json({ status: 'error', message: 'Member not found.' }, 404);

  const d = parsed.data;
  const nextName = d.fullName ?? current.full_name;
  const nextMobile = d.mobile ?? current.mobile;
  const nextStatus = d.status ?? current.status;

  try {
    if (d.newMpin && /^[0-9]{4}$/.test(d.newMpin)) {
      const mpinHash = await hashSecret(d.newMpin);
      await c.env.DB.prepare(
        'UPDATE users SET full_name = ?, mobile = ?, status = ?, mpin_hash = ?, failed_login_attempts = 0 WHERE user_id = ?'
      )
        .bind(nextName, nextMobile, nextStatus, mpinHash, id)
        .run();
    } else {
      await c.env.DB.prepare('UPDATE users SET full_name = ?, mobile = ?, status = ? WHERE user_id = ?')
        .bind(nextName, nextMobile, nextStatus, id)
        .run();
    }
  } catch {
    return c.json({ status: 'error', message: 'That mobile number is already used by another member.' }, 409);
  }

  await logAudit(c.env.DB, admin.username, 'UPDATE_MEMBER', String(id), `${nextName} (+91 ${nextMobile}) [${nextStatus}]`);
  return c.json({ status: 'success', message: `${nextName} updated.` });
});

adminRoutes.delete('/members/:id', async (c) => {
  const admin = c.get('admin')!;
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id)) return c.json({ status: 'error', message: 'Invalid member ID.' }, 422);

  const current = await c.env.DB.prepare('SELECT full_name, mobile FROM users WHERE user_id = ? LIMIT 1')
    .bind(id)
    .first<{ full_name: string; mobile: string }>();
  if (!current) return c.json({ status: 'error', message: 'Member not found.' }, 404);

  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM refresh_tokens WHERE user_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM referral_codes WHERE user_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM users WHERE user_id = ?').bind(id),
  ]);
  await logAudit(c.env.DB, admin.username, 'DELETE_MEMBER', String(id), `${current.full_name} (+91 ${current.mobile})`);
  return c.json({ status: 'success', message: `${current.full_name} deleted.` });
});

adminRoutes.post('/members/:id/adjust-balance', async (c) => {
  const admin = c.get('admin')!;
  const id = Number(c.req.param('id'));
  const body = await c.req.json().catch(() => null);
  const parsed = z
    .object({
      type: z.enum(['CREDIT', 'DEBIT']),
      amount: z.union([z.string(), z.number()]),
      reason: z.string().trim().min(3).max(200),
    })
    .safeParse(body);
  if (!parsed.success) return c.json({ status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid adjustment.' }, 422);

  const amtMinor = pointsMinor(parsed.data.amount);
  const opKey = randomId('ADJ_', 8);
  try {
    await c.env.DB.batch([
      c.env.DB.prepare(
        `UPDATE users SET wallet_balance_minor = wallet_balance_minor ${parsed.data.type === 'CREDIT' ? '+' : '-'} ? WHERE user_id = ?`
      ).bind(amtMinor, id),
      c.env.DB.prepare(
        `INSERT INTO credit_ledger (user_phone, type, amount_minor, balance_before_minor, balance_after_minor, reason, reference_id, description, operation_key)
         SELECT mobile, ?, ?, wallet_balance_minor ${parsed.data.type === 'CREDIT' ? '-' : '+'} ?, wallet_balance_minor, 'ADMIN_ADJUSTMENT', ?, ?, ?
         FROM users WHERE user_id = ?`
      ).bind(parsed.data.type, amtMinor, amtMinor, opKey, parsed.data.reason, `${opKey}:ADJ`, id),
    ]);
  } catch {
    return c.json({ status: 'error', message: 'Insufficient balance or invalid user.' }, 409);
  }
  await logAudit(c.env.DB, admin.username, `ADMIN_${parsed.data.type}`, String(id), `₹${pointsDecimal(amtMinor)}: ${parsed.data.reason}`);
  return c.json({ status: 'success' });
});

adminRoutes.get('/bids', async (c) => {
  const market = (c.req.query('market') || '').trim();
  const status = (c.req.query('status') || '').trim();
  const where: string[] = [];
  const args: unknown[] = [];
  if (market) {
    where.push('UPPER(market_name) = UPPER(?)');
    args.push(market);
  }
  if (status) {
    where.push('UPPER(status) = UPPER(?)');
    args.push(status);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const { results } = await c.env.DB.prepare(
    `SELECT bid_id, user_name, user_phone, market_name, session, game_type, digit, amount_minor, status, bid_date, created_at FROM user_bids ${clause} ORDER BY created_at DESC LIMIT 150`
  )
    .bind(...args)
    .all<{ amount_minor: number } & Record<string, unknown>>();

  return c.json({
    status: 'success',
    data: results.map((r) => ({ ...r, amount: pointsDecimal(r.amount_minor) })),
  });
});

function parseSetting<T>(map: Map<string, string>, key: string, fallback: T): T {
  const raw = map.get(key);
  if (!raw) return fallback;
  try {
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return fallback;
  }
}

adminRoutes.get('/settings', async (c) => {
  const db = c.env.DB;
  // Single query replaces 9 separate system_settings round-trips
  const settingsRows = await db
    .prepare('SELECT setting_key, setting_value FROM system_settings')
    .all<{ setting_key: string; setting_value: string }>();
  const map = new Map<string, string>();
  for (const row of settingsRows.results) map.set(row.setting_key, row.setting_value);

  const brand = parseSetting<BrandConfig>(map, 'brand_config', {
    brandName: 'MATKA KING',
    tagline: 'play. verify. win.',
    brandColor: '#A8C7FA',
    logoKey: '',
    apkUrl: '',
  });
  const authConfig = parseSetting<AuthConfig>(map, 'auth_config', {
    mode: 'demo',
    otpEnabled: true,
    demoCodeHint: '1234',
  });
  const rates = parseSetting(map, 'game_win_rates', DEFAULT_GAME_RATES);
  const terms = parseSetting<TermsRulesConfig>(map, 'terms_rules', {
    autoDep: '100',
    manualDep: '500',
    minWth: '500',
    maxWth: '99999',
    noticeText: '',
    customTerms: '',
  });
  const payment = parseSetting<PaymentConfig>(map, 'payment_config', {
    upiId: '',
    payeeName: 'Matka King',
    whatsapp: '',
    directUpiEnabled: true,
    qrKey: '',
  });
  const withdrawal = parseSetting(map, 'withdrawal_config', {
    minimum: '500.00',
    maximum: '99999.00',
    daily_limit: '99999.00',
    fee: '0.00',
    quick_amounts: [500, 1000, 2000, 5000],
    processing_time: '24',
    enabled: true,
    version: '1',
  });
  const availability = parseSetting<ServiceAvailabilityConfig>(map, 'service_availability', {
    paused: false,
    message: '',
  });
  const otpSecrets = parseSetting(map, 'otp_provider_secrets', {
    msg91AuthKey: '',
    msg91TemplateId: '',
    msg91SenderId: '',
    firebaseApiKey: '',
    firebaseProjectId: '',
  });
  const pushConfig = parseSetting(map, 'push_config', {
    enabled: false,
    projectId: '',
    senderId: '',
    clientEmail: '',
    privateKey: '',
    defaultChannel: 'default',
  });

  return c.json({
    status: 'success',
    data: {
      brand,
      authConfig,
      rates,
      terms,
      payment,
      withdrawal,
      availability,
      otpSecrets,
      pushConfig,
      storageMode: (c.env as { ASSETS_BUCKET?: unknown }).ASSETS_BUCKET ? 'r2' : 'd1',
    },
  });
});

adminRoutes.put('/settings', async (c) => {
  const admin = c.get('admin')!;
  const body = await c.req.json().catch(() => null);
  const key = typeof body?.key === 'string' ? body.key : '';
  const value = body?.value;
  const allowedKeys = [
    'brand_config',
    'auth_config',
    'game_win_rates',
    'terms_rules',
    'payment_config',
    'withdrawal_config',
    'service_availability',
    'bonus_promotions',
    'otp_provider_secrets',
    'push_config',
  ];
  if (!allowedKeys.includes(key) || !value || typeof value !== 'object') {
    return c.json({ status: 'error', message: 'Invalid settings payload.' }, 422);
  }
  if (key === 'game_win_rates') {
    for (const rate of Object.values(value as Record<string, string>)) {
      parseGameRate(rate);
    }
  }
  if (key === 'brand_config') {
    const prev = await getSettingJson<BrandConfig>(c.env.DB, 'brand_config', {
      brandName: '',
      tagline: '',
      brandColor: '#A8C7FA',
      logoKey: '',
    });
    const nextLogo = typeof (value as Partial<BrandConfig>)?.logoKey === 'string'
      ? (value as Partial<BrandConfig>).logoKey!.trim()
      : '';
    if (prev.logoKey && prev.logoKey !== nextLogo && prev.logoKey.startsWith('brand-assets/')) {
      await deleteStoredAsset(c.env, prev.logoKey).catch(() => undefined);
    }
  }
  if (key === 'payment_config') {
    const prev = await getSettingJson<PaymentConfig>(c.env.DB, 'payment_config', {
      upiId: '',
      payeeName: '',
      whatsapp: '',
      directUpiEnabled: true,
      qrKey: '',
    });
    const nextQr = typeof (value as Partial<PaymentConfig>)?.qrKey === 'string'
      ? (value as Partial<PaymentConfig>).qrKey!.trim()
      : '';
    if (prev.qrKey && prev.qrKey !== nextQr && prev.qrKey.startsWith('payment-qr/')) {
      await deleteStoredAsset(c.env, prev.qrKey).catch(() => undefined);
    }
  }
  await putSettingJson(c.env.DB, key, value);
  await logAudit(c.env.DB, admin.username, 'UPDATE_SETTINGS', key, 'Updated configuration');
  return c.json({ status: 'success', message: 'Settings saved.' });
});

adminRoutes.post('/settings/upload', async (c) => {
  const admin = c.get('admin')!;
  const form = await c.req.formData().catch(() => null);
  const isLogo = form?.get('kind') === 'logo';
  const kind = isLogo ? 'brand-assets' : 'payment-qr';
  const file = form?.get('file');
  if (!(file instanceof File) || file.size === 0 || file.size > 3 * 1024 * 1024) {
    return c.json({ status: 'error', message: 'Upload a PNG, JPEG, or WebP image under 3 MB.' }, 422);
  }
  const previousKey = isLogo
    ? (await getSettingJson<BrandConfig>(c.env.DB, 'brand_config', { brandName: '', tagline: '', brandColor: '#A8C7FA', logoKey: '' })).logoKey
    : (await getSettingJson<PaymentConfig>(c.env.DB, 'payment_config', { upiId: '', payeeName: '', whatsapp: '', directUpiEnabled: true, qrKey: '' })).qrKey;

  const ext = file.type === 'image/webp' ? 'webp' : file.type === 'image/jpeg' ? 'jpg' : 'png';
  const key = `${kind}/${randomId('ASSET_', 8)}.${ext}`;
  try {
    await putStoredAsset(c.env, key, await file.arrayBuffer(), file.type || 'image/png');
  } catch (err) {
    return c.json({ status: 'error', message: err instanceof Error ? err.message : 'Upload failed.' }, 422);
  }

  // Delete overridden previous asset to keep storage lean
  if (previousKey && previousKey !== key && previousKey.startsWith(`${kind}/`)) {
    await deleteStoredAsset(c.env, previousKey).catch(() => undefined);
  }

  await logAudit(c.env.DB, admin.username, 'UPLOAD_ASSET', kind, previousKey ? `${key} (replaced ${previousKey})` : key);
  return c.json({ status: 'success', key, url: `/api/v1/public/assets/${key.split('/').map(encodeURIComponent).join('/')}` });
});

adminRoutes.post('/account/change-password', async (c) => {
  const admin = c.get('admin')!;
  const body = await c.req.json().catch(() => null);
  const parsed = z
    .object({
      currentPassword: z.string().min(4).max(100),
      newPassword: z.string().min(6).max(100),
    })
    .safeParse(body);
  if (!parsed.success) {
    return c.json({ status: 'error', message: 'Enter current password and a new password (min 6 chars).' }, 422);
  }

  const row = await c.env.DB.prepare('SELECT admin_id, password_hash FROM admin_users WHERE admin_id = ? LIMIT 1')
    .bind(admin.adminId)
    .first<{ admin_id: number; password_hash: string }>();
  if (!row || !(await verifySecret(parsed.data.currentPassword, row.password_hash))) {
    return c.json({ status: 'error', message: 'Current password is incorrect.' }, 401);
  }

  const nextHash = await hashSecret(parsed.data.newPassword);
  await c.env.DB.prepare('UPDATE admin_users SET password_hash = ? WHERE admin_id = ?')
    .bind(nextHash, admin.adminId)
    .run();
  await logAudit(c.env.DB, admin.username, 'CHANGE_PASSWORD', admin.username, 'Updated admin password');
  return c.json({ status: 'success', message: 'Admin password updated successfully.' });
});

adminRoutes.get('/export-config', async (c) => {
  const db = c.env.DB;
  const [brand, authConfig, rates, terms, payment, availability, marketsRes] = await Promise.all([
    getSettingJson<BrandConfig>(db, 'brand_config', { brandName: 'MATKA KING', tagline: 'play. verify. win.', brandColor: '#A8C7FA', logoKey: '', apkUrl: '' }),
    getSettingJson<AuthConfig>(db, 'auth_config', { mode: 'demo', otpEnabled: true, demoCodeHint: '1234' }),
    loadGameRates(db).catch(() => DEFAULT_GAME_RATES),
    getSettingJson<TermsRulesConfig>(db, 'terms_rules', { autoDep: '100', manualDep: '500', minWth: '500', maxWth: '99999', noticeText: '', customTerms: '' }),
    getSettingJson<PaymentConfig>(db, 'payment_config', { upiId: '', payeeName: 'Matka King', whatsapp: '', directUpiEnabled: true, qrKey: '' }),
    getSettingJson<ServiceAvailabilityConfig>(db, 'service_availability', { paused: false, message: '' }),
    db.prepare('SELECT market_name, category, open_time, close_time, status, sort_order FROM markets ORDER BY sort_order ASC, market_id ASC').all(),
  ]);
  return c.json({
    exportedAt: new Date().toISOString(),
    brand: { brandName: brand.brandName, tagline: brand.tagline, brandColor: brand.brandColor, apkUrl: brand.apkUrl || '' },
    authConfig,
    rates,
    terms,
    payment: { upiId: payment.upiId, payeeName: payment.payeeName, whatsapp: payment.whatsapp, directUpiEnabled: payment.directUpiEnabled },
    availability,
    markets: marketsRes.results,
  });
});

adminRoutes.post('/demo-reset', async (c) => {
  const admin = c.get('admin')!;
  const body = await c.req.json().catch(() => null);
  if (body?.confirmText !== 'RESET') {
    return c.json({ status: 'error', message: 'Type RESET to confirm clearing demo activity.' }, 422);
  }
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM user_bids'),
    c.env.DB.prepare('DELETE FROM transactions'),
    c.env.DB.prepare('DELETE FROM announcements'),
    c.env.DB.prepare('DELETE FROM market_results'),
  ]);
  await logAudit(c.env.DB, admin.username, 'DEMO_RESET', 'system', 'Cleared demo bids, transactions, results & notices');
  return c.json({ status: 'success', message: 'Demo activity cleared. Markets, settings & admin account kept intact.' });
});

adminRoutes.get('/announcements', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT id, title, message, created_by, status, created_at FROM announcements ORDER BY id DESC LIMIT 50').all();
  return c.json({ status: 'success', data: results });
});

adminRoutes.post('/announcements', async (c) => {
  const admin = c.get('admin')!;
  const body = await c.req.json().catch(() => null);
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  if (title.length < 2 || message.length < 2) {
    return c.json({ status: 'error', message: 'Enter title and message.' }, 422);
  }
  await c.env.DB.prepare("INSERT INTO announcements (title, message, created_by, status) VALUES (?, ?, ?, 'ACTIVE')")
    .bind(title, message, admin.username)
    .run();
  await logAudit(c.env.DB, admin.username, 'CREATE_ANNOUNCEMENT', title, message.slice(0, 100));
  return c.json({ status: 'success' });
});

adminRoutes.patch('/announcements/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const body = await c.req.json().catch(() => null);
  const status = body?.status === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE';
  await c.env.DB.prepare('UPDATE announcements SET status = ? WHERE id = ?').bind(status, id).run();
  return c.json({ status: 'success' });
});

adminRoutes.get('/audit-logs', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT id, admin_user, action, target, details, created_at FROM admin_audit_logs ORDER BY id DESC LIMIT 100').all();
  return c.json({ status: 'success', data: results });
});
