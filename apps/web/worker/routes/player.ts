import { Hono } from 'hono';
import { z } from 'zod';
import {
  depositRequestSchema,
  placeBidRequestSchema,
  pointsDecimal,
  pointsMinor,
  validateSingleBidSelection,
  withdrawRequestSchema,
} from '@matka-king/shared';
import { decryptJson, encryptJson, randomId, sha256Hex } from '../lib/crypto.ts';
import { marketBidError, nowIstDateStr } from '../lib/ist-time.ts';
import { putStoredAsset } from '../lib/storage.ts';
import {
  getSettingJson,
  loadWithdrawalConfig,
  type PaymentConfig,
  type ServiceAvailabilityConfig,
  type TermsRulesConfig,
} from '../lib/settings.ts';
import { checkRateLimit, getEncryptionKey, requireCustomerAuth } from '../middleware/auth.ts';
import type { AppHonoEnv } from '../types.ts';

export const playerRoutes = new Hono<AppHonoEnv>();
playerRoutes.use('*', requireCustomerAuth);

function detectImageExtension(bytes: Uint8Array): 'jpg' | 'png' | 'webp' | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png';
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return 'webp';
  }
  return null;
}

playerRoutes.post('/bids', async (c) => {
  const customer = c.get('customer')!;
  const body = await c.req.json().catch(() => null);
  const parsed = placeBidRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid bid request.' }, 422);
  }

  const avail = await getSettingJson<ServiceAvailabilityConfig>(c.env.DB, 'service_availability', {
    paused: false,
    message: 'New activity is temporarily paused.',
  });
  if (avail.paused) return c.json({ status: 'error', message: avail.message }, 503);

  const okRate = await checkRateLimit(c.env.DB, `bid:${customer.mobile}`, 45);
  if (!okRate) return c.json({ status: 'error', message: 'Too many bid requests. Wait a moment.' }, 429);

  const { marketName, session, gameType, bids } = parsed.data;
  let totalMinor = 0;
  const normalizedBids: Array<{ bidId: string; digit: string; amountMinor: number; session: 'OPEN' | 'CLOSE'; gameType: string }> = [];
  const seenClientIds = new Set<string>();

  for (const item of bids) {
    const bidSession = item.session ?? session;
    const itemGameType = item.gameType ?? gameType;
    const err = validateSingleBidSelection(itemGameType, item.digit);
    if (err) return c.json({ status: 'error', message: err }, 422);

    let amtMinor: number;
    try {
      amtMinor = pointsMinor(item.amount);
    } catch (e) {
      return c.json({ status: 'error', message: e instanceof Error ? e.message : 'Invalid amount.' }, 422);
    }
    if (amtMinor < 500 || amtMinor > 5_000_000) {
      return c.json({ status: 'error', message: 'Each bid must be between ₹5 and ₹50,000.' }, 422);
    }
    if (item.id) {
      if (seenClientIds.has(item.id)) {
        return c.json({ status: 'error', message: 'Repeated bid reference.' }, 400);
      }
      seenClientIds.add(item.id);
    }
    totalMinor += amtMinor;
    normalizedBids.push({
      bidId: item.id ?? randomId('BID_', 8),
      digit: item.digit.trim(),
      amountMinor: amtMinor,
      session: bidSession,
      gameType: itemGameType,
    });
  }

  const market = await c.env.DB.prepare(
    'SELECT market_name, status, open_time, close_time, result FROM markets WHERE UPPER(market_name) = UPPER(?) LIMIT 1'
  )
    .bind(marketName)
    .first<{ market_name: string; status: string; open_time: string; close_time: string; result: string }>();

  if (!market) return c.json({ status: 'error', message: 'Market not found.' }, 404);

  for (const b of normalizedBids) {
    const scheduleErr = marketBidError(market, b.session, b.gameType);
    if (scheduleErr) return c.json({ status: 'error', message: scheduleErr }, 409);
  }

  // Idempotent replay check when client sends deterministic bid IDs
  if (seenClientIds.size === normalizedBids.length) {
    const placeholders = normalizedBids.map(() => '?').join(',');
    const existing = await c.env.DB.prepare(
      `SELECT bid_id FROM user_bids WHERE user_phone = ? AND bid_id IN (${placeholders})`
    )
      .bind(customer.mobile, ...normalizedBids.map((b) => b.bidId))
      .all<{ bid_id: string }>();

    if (existing.results.length === normalizedBids.length) {
      const u = await c.env.DB.prepare('SELECT wallet_balance_minor FROM users WHERE user_id = ?')
        .bind(customer.userId)
        .first<{ wallet_balance_minor: number }>();
      return c.json({
        status: 'success',
        message: 'Bids already recorded.',
        newBalance: pointsDecimal(u?.wallet_balance_minor ?? 0),
        alreadyProcessed: true,
      });
    }
  }

  const userRow = await c.env.DB.prepare('SELECT wallet_balance_minor FROM users WHERE user_id = ? LIMIT 1')
    .bind(customer.userId)
    .first<{ wallet_balance_minor: number }>();
  if (!userRow || userRow.wallet_balance_minor < totalMinor) {
    return c.json(
      {
        status: 'error',
        message: `Insufficient wallet balance (Available: ₹${pointsDecimal(userRow?.wallet_balance_minor ?? 0)}, Required: ₹${pointsDecimal(totalMinor)}).`,
      },
      422
    );
  }

  const istDate = nowIstDateStr();
  const batchId = randomId('BET_', 8);

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      "UPDATE users SET wallet_balance_minor = wallet_balance_minor - ? WHERE user_id = ? AND status = 'active'"
    ).bind(totalMinor, customer.userId),
    c.env.DB.prepare(
      `INSERT INTO credit_ledger (user_phone, type, amount_minor, balance_before_minor, balance_after_minor, reason, reference_id, description, operation_key)
       SELECT mobile, 'DEBIT', ?, wallet_balance_minor + ?, wallet_balance_minor, 'BET_PLACED', ?, ?, ?
       FROM users WHERE user_id = ? AND status = 'active'`
    ).bind(
      totalMinor,
      totalMinor,
      market.market_name,
      `Placed ${normalizedBids.length} bid(s) on ${market.market_name} (${gameType})`,
      `${batchId}:BET_PLACED`,
      customer.userId
    ),
  ];

  for (const b of normalizedBids) {
    stmts.push(
      c.env.DB.prepare(
        "INSERT INTO user_bids (bid_id, user_id, user_name, user_phone, market_name, session, game_type, digit, amount_minor, status, bid_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?)"
      ).bind(
        b.bidId,
        customer.userId,
        customer.fullName,
        customer.mobile,
        market.market_name,
        b.session,
        b.gameType,
        b.digit,
        b.amountMinor,
        istDate
      )
    );
  }

  try {
    await c.env.DB.batch(stmts);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('CHECK constraint failed')) {
      return c.json({ status: 'error', message: 'Insufficient wallet balance.' }, 422);
    }
    if (msg.includes('UNIQUE constraint failed')) {
      return c.json({ status: 'error', message: 'Duplicate bid reference detected. Refresh and try again.' }, 409);
    }
    return c.json({ status: 'error', message: 'Unable to place bids right now.' }, 500);
  }

  const updated = await c.env.DB.prepare('SELECT wallet_balance_minor FROM users WHERE user_id = ?')
    .bind(customer.userId)
    .first<{ wallet_balance_minor: number }>();

  return c.json({
    status: 'success',
    message: `${normalizedBids.length} bid(s) placed totaling ₹${pointsDecimal(totalMinor)}.`,
    newBalance: pointsDecimal(updated?.wallet_balance_minor ?? 0),
    data: {
      marketName: market.market_name,
      totalBids: normalizedBids.length,
      totalAmount: pointsDecimal(totalMinor),
    },
  });
});

playerRoutes.get('/bids', async (c) => {
  const customer = c.get('customer')!;
  const status = (c.req.query('status') || 'ALL').toUpperCase();
  const market = (c.req.query('market') || 'ALL').trim();
  const page = Math.max(1, Number(c.req.query('page') || 1));
  const limit = Math.min(50, Math.max(10, Number(c.req.query('limit') || 25)));
  const offset = (page - 1) * limit;

  const where = ['user_phone = ?'];
  const args: unknown[] = [customer.mobile];

  if (status === 'PENDING' || status === 'WON' || status === 'LOST') {
    where.push('UPPER(status) = ?');
    args.push(status);
  }
  if (market && market !== 'ALL') {
    where.push('UPPER(market_name) = UPPER(?)');
    args.push(market);
  }

  const clause = where.join(' AND ');
  const countRow = await c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM user_bids WHERE ${clause}`)
    .bind(...args)
    .first<{ cnt: number }>();

  const { results } = await c.env.DB.prepare(
    `SELECT bid_id, market_name, session, game_type, digit, amount_minor, status, bid_date, created_at
     FROM user_bids WHERE ${clause} ORDER BY created_at DESC LIMIT ? OFFSET ?`
  )
    .bind(...args, limit, offset)
    .all<{
      bid_id: string;
      market_name: string;
      session: string;
      game_type: string;
      digit: string;
      amount_minor: number;
      status: string;
      bid_date: string;
      created_at: string;
    }>();

  return c.json({
    status: 'success',
    total: countRow?.cnt ?? 0,
    page,
    data: results.map((r) => ({
      ...r,
      amount: pointsDecimal(r.amount_minor),
    })),
  });
});

playerRoutes.get('/wallet', async (c) => {
  const customer = c.get('customer')!;
  const [user, paymentCfg, terms, withdrawalCfg, bankRow, recentLedger, pendingWithdrawals, walletNotifs, resultNotifs] =
    await Promise.all([
      c.env.DB.prepare('SELECT wallet_balance_minor FROM users WHERE user_id = ?').bind(customer.userId).first<{ wallet_balance_minor: number }>(),
      getSettingJson<PaymentConfig>(c.env.DB, 'payment_config', {
        upiId: 'matkaking@upi',
        payeeName: 'Matka King Desk',
        whatsapp: '',
        directUpiEnabled: true,
        qrKey: '',
      }),
      getSettingJson<TermsRulesConfig>(c.env.DB, 'terms_rules', {
        autoDep: '100',
        manualDep: '500',
        minWth: '500',
        maxWth: '99999',
        noticeText: '',
        customTerms: '',
      }),
      loadWithdrawalConfig(c.env.DB),
      c.env.DB.prepare(
        'SELECT bank_id, holder_name, bank_name, account_number_masked, ifsc_code, upi_id, account_last_four, payment_encrypted FROM user_bank_details WHERE user_phone = ? ORDER BY bank_id DESC LIMIT 1'
      )
        .bind(customer.mobile)
        .first<{
          bank_id: number;
          holder_name: string;
          bank_name: string;
          account_number_masked: string;
          ifsc_code: string;
          upi_id: string | null;
          account_last_four: string;
          payment_encrypted: string;
        }>(),
      c.env.DB.prepare(
        'SELECT id, type, amount_minor, balance_before_minor, balance_after_minor, reason, reference_id, description, created_at FROM credit_ledger WHERE user_phone = ? ORDER BY id DESC LIMIT 20'
      )
        .bind(customer.mobile)
        .all<{
          id: number;
          type: string;
          amount_minor: number;
          balance_before_minor: number;
          balance_after_minor: number;
          reason: string;
          reference_id: string | null;
          description: string | null;
          created_at: string;
        }>(),
      c.env.DB.prepare(
        "SELECT COALESCE(SUM(amount_minor), 0) AS total_minor, COUNT(*) AS cnt FROM transactions WHERE user_phone = ? AND type = 'WITHDRAW' AND status IN ('PENDING','APPROVED','PROCESSING')"
      )
        .bind(customer.mobile)
        .first<{ total_minor: number; cnt: number }>(),
      c.env.DB.prepare(
        'SELECT id, req_code, status, message, created_at FROM wallet_notifications WHERE user_phone = ? ORDER BY id DESC LIMIT 15'
      )
        .bind(customer.mobile)
        .all(),
      c.env.DB.prepare(
        'SELECT id, market, result_date, result, kind, title, message, created_at FROM result_notifications ORDER BY id DESC LIMIT 20'
      ).all(),
    ]);

  let savedBankAccount: string | null = null;
  if (bankRow?.payment_encrypted) {
    try {
      const dec = await decryptJson<{ accountNumber?: string }>(bankRow.payment_encrypted, getEncryptionKey(c.env));
      savedBankAccount = dec.accountNumber ?? null;
    } catch {
      savedBankAccount = null;
    }
  }

  return c.json({
    status: 'success',
    data: {
      balance: pointsDecimal(user?.wallet_balance_minor ?? 0),
      pendingWithdrawalAmount: pointsDecimal(pendingWithdrawals?.total_minor ?? 0),
      pendingWithdrawalCount: pendingWithdrawals?.cnt ?? 0,
      payment: {
        upiId: paymentCfg.upiId,
        payeeName: paymentCfg.payeeName,
        whatsapp: paymentCfg.whatsapp,
        directUpiEnabled: paymentCfg.directUpiEnabled,
        qrUrl: paymentCfg.qrKey ? `/api/v1/public/assets/${paymentCfg.qrKey.split('/').map(encodeURIComponent).join('/')}` : null,
        minDeposit: terms.autoDep,
      },
      withdrawalConfig: withdrawalCfg,
      savedBank: bankRow
        ? {
            bankId: bankRow.bank_id,
            holderName: bankRow.holder_name,
            bankName: bankRow.bank_name,
            accountNumberMasked: bankRow.account_number_masked,
            accountNumber: savedBankAccount,
            ifscCode: bankRow.ifsc_code,
            upiId: bankRow.upi_id ?? '',
          }
        : null,
      ledger: recentLedger.results.map((l) => ({
        ...l,
        amount: pointsDecimal(l.amount_minor),
        balanceBefore: pointsDecimal(l.balance_before_minor),
        balanceAfter: pointsDecimal(l.balance_after_minor),
      })),
      notifications: {
        wallet: walletNotifs.results,
        results: resultNotifs.results,
      },
    },
  });
});

playerRoutes.get('/transactions', async (c) => {
  const customer = c.get('customer')!;
  const typeFilter = (c.req.query('type') || 'ALL').toUpperCase();
  const page = Math.max(1, Number(c.req.query('page') || 1));
  const limit = 25;
  const offset = (page - 1) * limit;

  const where = ['user_phone = ?'];
  const args: unknown[] = [customer.mobile];
  if (typeFilter === 'DEPOSIT' || typeFilter === 'WITHDRAW') {
    where.push('type = ?');
    args.push(typeFilter);
  }

  const { results } = await c.env.DB.prepare(
    `SELECT txn_id, req_code, type, method, amount_minor, fee_minor, net_amount_minor, utr_number, destination_masked, payout_reference, admin_note, status, created_at, updated_at
     FROM transactions WHERE ${where.join(' AND ')} ORDER BY txn_id DESC LIMIT ? OFFSET ?`
  )
    .bind(...args, limit, offset)
    .all<{
      txn_id: number;
      req_code: string;
      type: string;
      method: string;
      amount_minor: number;
      fee_minor: number;
      net_amount_minor: number;
      utr_number: string | null;
      destination_masked: string | null;
      payout_reference: string | null;
      admin_note: string | null;
      status: string;
      created_at: string;
      updated_at: string | null;
    }>();

  return c.json({
    status: 'success',
    data: results.map((t) => ({
      ...t,
      amount: pointsDecimal(t.amount_minor),
      fee: pointsDecimal(t.fee_minor),
      netAmount: pointsDecimal(t.net_amount_minor),
    })),
  });
});

playerRoutes.post('/deposits/upload', async (c) => {
  const customer = c.get('customer')!;
  const okRate = await checkRateLimit(c.env.DB, `dep-upload:${customer.mobile}`, 10);
  if (!okRate) return c.json({ status: 'error', message: 'Too many uploads. Wait a minute.' }, 429);

  const formData = await c.req.formData().catch(() => null);
  const file = formData?.get('screenshot');
  if (!(file instanceof File)) {
    return c.json({ status: 'error', message: 'Select a valid PNG, JPEG, or WebP screenshot.' }, 400);
  }
  if (file.size === 0 || file.size > 5 * 1024 * 1024) {
    return c.json({ status: 'error', message: 'Screenshot must be under 5 MB.' }, 422);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = detectImageExtension(bytes);
  if (!ext) {
    return c.json({ status: 'error', message: 'Unsupported image format. Upload PNG, JPEG, or WebP.' }, 422);
  }

  const key = `deposit-proofs/${customer.mobile}/${randomId('IMG_', 12)}.${ext}`;
  try {
    await putStoredAsset(c.env, key, bytes, ext === 'jpg' ? 'image/jpeg' : `image/${ext}`);
  } catch (err) {
    return c.json({ status: 'error', message: err instanceof Error ? err.message : 'Upload failed.' }, 422);
  }

  return c.json({ status: 'success', screenshotKey: key });
});

playerRoutes.post('/deposits', async (c) => {
  const customer = c.get('customer')!;
  const avail = await getSettingJson<ServiceAvailabilityConfig>(c.env.DB, 'service_availability', { paused: false, message: 'Paused' });
  if (avail.paused) return c.json({ status: 'error', message: avail.message }, 503);

  const okRate = await checkRateLimit(c.env.DB, `deposit:${customer.mobile}`, 15);
  if (!okRate) return c.json({ status: 'error', message: 'Too many deposit requests. Wait a minute.' }, 429);

  const body = await c.req.json().catch(() => null);
  const parsed = depositRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid deposit details.' }, 422);
  }

  let amtMinor: number;
  try {
    amtMinor = pointsMinor(parsed.data.amount);
  } catch (e) {
    return c.json({ status: 'error', message: e instanceof Error ? e.message : 'Invalid amount.' }, 422);
  }

  const terms = await getSettingJson<TermsRulesConfig>(c.env.DB, 'terms_rules', {
    autoDep: '100',
    manualDep: '500',
    minWth: '500',
    maxWth: '99999',
    noticeText: '',
    customTerms: '',
  });
  const minMinor = pointsMinor(terms.autoDep || '100');
  if (amtMinor < minMinor || amtMinor > 50_000_000) {
    return c.json({ status: 'error', message: `Deposit amount must be between ₹${terms.autoDep} and ₹5,00,000.` }, 422);
  }

  const screenshotKey = parsed.data.screenshotKey && parsed.data.screenshotKey.startsWith(`deposit-proofs/${customer.mobile}/`)
    ? parsed.data.screenshotKey
    : null;

  const reqCode = randomId('REQ', 8);
  try {
    await c.env.DB.batch([
      c.env.DB.prepare(
        "INSERT INTO transactions (req_code, user_phone, user_name, type, method, amount_minor, fee_minor, net_amount_minor, utr_number, screenshot_key, status, updated_at) VALUES (?, ?, ?, 'DEPOSIT', 'UPI Deposit', ?, 0, ?, ?, ?, 'PENDING', datetime('now'))"
      ).bind(reqCode, customer.mobile, customer.fullName, amtMinor, amtMinor, parsed.data.utr, screenshotKey),
      c.env.DB.prepare(
        "INSERT INTO financial_events (req_code, previous_status, new_status, actor) VALUES (?, NULL, 'PENDING', ?)"
      ).bind(reqCode, `user:${customer.userId}`),
    ]);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('UNIQUE constraint failed')) {
      return c.json({ status: 'error', message: 'This UTR / receipt reference has already been submitted.' }, 409);
    }
    return c.json({ status: 'error', message: 'Unable to submit deposit right now.' }, 500);
  }

  const paymentCfg = await getSettingJson<PaymentConfig>(c.env.DB, 'payment_config', {
    upiId: '',
    payeeName: 'Matka King',
    whatsapp: '',
    directUpiEnabled: true,
    qrKey: '',
  });
  const waNum = paymentCfg.whatsapp.replace(/\D/g, '');
  const formattedWa = waNum.length === 10 ? `91${waNum}` : waNum;
  const whatsappUrl =
    formattedWa.length >= 10
      ? `https://wa.me/${formattedWa}?text=${encodeURIComponent(
          `New Deposit Request\nRequest ID: ${reqCode}\nUser: ${customer.fullName} (${customer.mobile})\nAmount: ₹${pointsDecimal(amtMinor)}\nUTR: ${parsed.data.utr}`
        )}`
      : null;

  return c.json({
    status: 'success',
    message: 'Deposit submitted. Balance updates after admin verification.',
    data: {
      reqCode,
      amount: pointsDecimal(amtMinor),
      utr: parsed.data.utr,
      status: 'PENDING',
      whatsappUrl,
    },
  });
});

playerRoutes.post('/withdrawals', async (c) => {
  const customer = c.get('customer')!;
  const avail = await getSettingJson<ServiceAvailabilityConfig>(c.env.DB, 'service_availability', { paused: false, message: 'Paused' });
  if (avail.paused) return c.json({ status: 'error', message: avail.message }, 503);

  const okRate = await checkRateLimit(c.env.DB, `withdraw:${customer.mobile}`, 10);
  if (!okRate) return c.json({ status: 'error', message: 'Too many withdrawal attempts. Wait a minute.' }, 429);

  const body = await c.req.json().catch(() => null);
  const parsed = withdrawRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid withdrawal details.' }, 422);
  }

  const { method, idempotencyKey, configVersion, destination } = parsed.data;
  if (method === 'UPI' && !('upiId' in destination)) {
    return c.json({ status: 'error', message: 'Provide a valid UPI ID.' }, 422);
  }
  if (method === 'BANK') {
    if (!('accountNumber' in destination) || destination.accountNumber !== destination.confirmAccountNumber) {
      return c.json({ status: 'error', message: 'Bank account numbers do not match.' }, 422);
    }
  }

  const amtMinor = pointsMinor(parsed.data.amount);
  const payloadHash = await sha256Hex(JSON.stringify([amtMinor, method, destination]));

  const existing = await c.env.DB.prepare(
    "SELECT req_code, amount_minor, fee_minor, net_amount_minor, payload_hash, destination_masked, status FROM transactions WHERE user_phone = ? AND type = 'WITHDRAW' AND idempotency_key = ? LIMIT 1"
  )
    .bind(customer.mobile, idempotencyKey)
    .first<{
      req_code: string;
      amount_minor: number;
      fee_minor: number;
      net_amount_minor: number;
      payload_hash: string;
      destination_masked: string;
      status: string;
    }>();

  if (existing) {
    if (existing.payload_hash !== payloadHash) {
      return c.json({ status: 'error', message: 'Request key already used for different details.' }, 409);
    }
    return c.json({
      status: 'success',
      data: {
        reqCode: existing.req_code,
        amount: pointsDecimal(existing.amount_minor),
        fee: pointsDecimal(existing.fee_minor),
        netAmount: pointsDecimal(existing.net_amount_minor),
        destinationMasked: existing.destination_masked,
        status: existing.status,
      },
    });
  }

  const cfg = await loadWithdrawalConfig(c.env.DB);
  if (!cfg.enabled) return c.json({ status: 'error', message: 'Withdrawals are temporarily disabled.' }, 503);
  if (configVersion !== cfg.version) {
    return c.json({ status: 'error', message: 'Withdrawal limits changed. Refresh and review again.' }, 409);
  }

  const minMinor = pointsMinor(cfg.minimum);
  const maxMinor = pointsMinor(cfg.maximum);
  const dailyMinor = pointsMinor(cfg.daily_limit);
  const feeMinor = pointsMinor(cfg.fee);

  if (amtMinor < minMinor || amtMinor > maxMinor || feeMinor >= amtMinor) {
    return c.json({ status: 'error', message: `Withdrawal must be between ₹${cfg.minimum} and ₹${cfg.maximum}.` }, 422);
  }

  const istToday = nowIstDateStr();
  const dailyRow = await c.env.DB.prepare(
    "SELECT COALESCE(SUM(amount_minor), 0) AS total_minor FROM transactions WHERE user_phone = ? AND type = 'WITHDRAW' AND status NOT IN ('REJECTED','FAILED') AND date(created_at, '+330 minutes') = ?"
  )
    .bind(customer.mobile, istToday)
    .first<{ total_minor: number }>();

  if ((dailyRow?.total_minor ?? 0) + amtMinor > dailyMinor) {
    return c.json({ status: 'error', message: 'Daily withdrawal limit exceeded.' }, 422);
  }

  const user = await c.env.DB.prepare('SELECT wallet_balance_minor FROM users WHERE user_id = ? LIMIT 1')
    .bind(customer.userId)
    .first<{ wallet_balance_minor: number }>();

  if (!user || user.wallet_balance_minor < amtMinor) {
    return c.json({ status: 'error', message: 'Insufficient available balance.' }, 422);
  }

  const masked =
    'upiId' in destination
      ? `${destination.upiId.slice(0, 1)}***@${destination.upiId.split('@')[1]}`
      : `Account ****${destination.accountNumber.slice(-4)} / ${destination.ifsc}`;

  const encrypted = await encryptJson(destination, getEncryptionKey(c.env));
  const reqCode = randomId('WDR', 8);

  try {
    await c.env.DB.batch([
      c.env.DB.prepare(
        "UPDATE users SET wallet_balance_minor = wallet_balance_minor - ? WHERE user_id = ? AND status = 'active'"
      ).bind(amtMinor, customer.userId),
      c.env.DB.prepare(
        "INSERT INTO transactions (req_code, user_phone, user_name, type, method, amount_minor, fee_minor, net_amount_minor, idempotency_key, payload_hash, destination_encrypted, destination_masked, status, updated_at) VALUES (?, ?, ?, 'WITHDRAW', ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', datetime('now'))"
      ).bind(
        reqCode,
        customer.mobile,
        customer.fullName,
        method,
        amtMinor,
        feeMinor,
        amtMinor - feeMinor,
        idempotencyKey,
        payloadHash,
        encrypted,
        masked
      ),
      c.env.DB.prepare(
        `INSERT INTO credit_ledger (user_phone, type, amount_minor, balance_before_minor, balance_after_minor, reason, reference_id, description, operation_key)
         SELECT mobile, 'DEBIT', ?, wallet_balance_minor + ?, wallet_balance_minor, 'WITHDRAW', ?, 'Withdrawal request', ?
         FROM users WHERE user_id = ?`
      ).bind(amtMinor, amtMinor, reqCode, `${reqCode}:WITHDRAW`, customer.userId),
      c.env.DB.prepare(
        "INSERT INTO financial_events (req_code, previous_status, new_status, actor) VALUES (?, NULL, 'PENDING', ?)"
      ).bind(reqCode, `user:${customer.userId}`),
    ]);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('CHECK constraint failed')) {
      return c.json({ status: 'error', message: 'Insufficient available balance.' }, 422);
    }
    return c.json({ status: 'error', message: 'Unable to submit withdrawal.' }, 500);
  }

  return c.json({
    status: 'success',
    message: 'Withdrawal submitted and balance reserved.',
    data: {
      reqCode,
      amount: pointsDecimal(amtMinor),
      fee: pointsDecimal(feeMinor),
      netAmount: pointsDecimal(amtMinor - feeMinor),
      destinationMasked: masked,
      status: 'PENDING',
    },
  });
});

playerRoutes.post('/bank-details', async (c) => {
  const customer = c.get('customer')!;
  const body = await c.req.json().catch(() => null);
  const parsed = z
    .object({
      holderName: z.string().trim().min(2).max(100),
      bankName: z.string().trim().min(2).max(80),
      accountNumber: z.string().trim().regex(/^[0-9]{9,18}$/, 'Account number must be 9-18 digits.'),
      confirmAccountNumber: z.string().trim(),
      ifscCode: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Enter a valid 11-character IFSC.'),
      upiId: z.string().trim().toLowerCase().max(100).optional().or(z.literal('')),
    })
    .refine((d) => d.accountNumber === d.confirmAccountNumber, {
      message: 'Account numbers do not match.',
      path: ['confirmAccountNumber'],
    })
    .safeParse(body);

  if (!parsed.success) {
    return c.json({ status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid bank details.' }, 422);
  }

  const d = parsed.data;
  const lastFour = d.accountNumber.slice(-4);
  const masked = `****${lastFour}`;
  const encrypted = await encryptJson(
    {
      holderName: d.holderName,
      bankName: d.bankName,
      accountNumber: d.accountNumber,
      ifscCode: d.ifscCode,
      upiId: d.upiId || '',
    },
    getEncryptionKey(c.env)
  );

  await c.env.DB.prepare(
    `INSERT INTO user_bank_details (user_phone, holder_name, bank_name, account_number_masked, ifsc_code, upi_id, payment_encrypted, account_last_four, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_phone, account_last_four, ifsc_code)
     DO UPDATE SET holder_name = excluded.holder_name, bank_name = excluded.bank_name, upi_id = excluded.upi_id, payment_encrypted = excluded.payment_encrypted, updated_at = datetime('now')`
  )
    .bind(customer.mobile, d.holderName, d.bankName, masked, d.ifscCode, d.upiId || null, encrypted, lastFour)
    .run();

  return c.json({ status: 'success', message: 'Bank & UPI details saved.' });
});

playerRoutes.post('/devices/register', async (c) => {
  const customer = c.get('customer')!;
  const body = await c.req.json().catch(() => null);
  const token = typeof body?.token === 'string' ? body.token.trim() : '';
  const enabled = body?.enabled === false ? 0 : 1;
  if (!token || token.length > 512) {
    return c.json({ status: 'error', message: 'Valid push token required.' }, 422);
  }

  await c.env.DB.prepare(
    `INSERT INTO native_devices (user_phone, token, platform, enabled, updated_at)
     VALUES (?, ?, 'android', ?, datetime('now'))
     ON CONFLICT(token) DO UPDATE SET user_phone = excluded.user_phone, enabled = excluded.enabled, updated_at = datetime('now')`
  )
    .bind(customer.mobile, token, enabled)
    .run();

  return c.json({ status: 'success' });
});
