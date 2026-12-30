import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import worker from '../worker/index.ts';

function createMockD1(sqlInitPath: string): D1Database {
  const sqlite = new DatabaseSync(':memory:');
  const initSql = fs.readFileSync(sqlInitPath, 'utf8');
  sqlite.exec(initSql);

  const makeStmt = (sql: string, params: unknown[] = []) => {
    const execRun = () => {
      const stmt = sqlite.prepare(sql);
      const info = stmt.run(...(params as never[]));
      return {
        success: true,
        meta: {
          changes: Number(info.changes ?? 0),
          last_row_id: Number(info.lastInsertRowid ?? 0),
          duration: 0,
          size_after: 0,
          rows_read: 0,
          rows_written: Number(info.changes ?? 0),
          changed_db: Number(info.changes ?? 0) > 0,
        },
        results: [],
      };
    };

    return {
      bind(...args: unknown[]) {
        return makeStmt(sql, args);
      },
      async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
        const stmt = sqlite.prepare(sql);
        const row = stmt.get(...(params as never[])) as Record<string, unknown> | undefined;
        if (!row) return null;
        if (colName) return (row[colName] ?? null) as T;
        return row as T;
      },
      async all<T = Record<string, unknown>>() {
        const stmt = sqlite.prepare(sql);
        const rows = stmt.all(...(params as never[])) as T[];
        return {
          success: true,
          meta: {
            changes: 0,
            last_row_id: 0,
            duration: 0,
            size_after: 0,
            rows_read: rows.length,
            rows_written: 0,
            changed_db: false,
          },
          results: rows,
        };
      },
      async run() {
        return execRun();
      },
      async raw() {
        const stmt = sqlite.prepare(sql);
        const rows = stmt.all(...(params as never[])) as Record<string, unknown>[];
        return rows.map((r) => Object.values(r));
      },
      _execSync() {
        return execRun();
      },
    };
  };

  return {
    prepare(sql: string) {
      return makeStmt(sql) as unknown as D1PreparedStatement;
    },
    async batch(statements: D1PreparedStatement[]) {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const out = [];
        for (const s of statements) {
          out.push((s as unknown as { _execSync: () => unknown })._execSync());
        }
        sqlite.exec('COMMIT');
        return out as D1Result[];
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
    async exec(sql: string) {
      sqlite.exec(sql);
      return { count: 1, duration: 0 };
    },
    withSession() {
      return this;
    },
    async dump() {
      return new ArrayBuffer(0);
    },
  } as unknown as D1Database;
}

function createMockR2(): R2Bucket {
  const store = new Map<string, { body: Uint8Array; httpMetadata?: R2HTTPMetadata }>();
  return {
    async put(key: string, value: ArrayBuffer | Uint8Array | string, opts?: { httpMetadata?: R2HTTPMetadata }) {
      const bytes =
        typeof value === 'string'
          ? new TextEncoder().encode(value)
          : value instanceof Uint8Array
          ? value
          : new Uint8Array(value);
      store.set(key, { body: bytes, httpMetadata: opts?.httpMetadata });
      return null as unknown as R2Object;
    },
    async get(key: string) {
      const item = store.get(key);
      if (!item) return null;
      return {
        body: new ReadableStream({
          start(ctrl) {
            ctrl.enqueue(item.body);
            ctrl.close();
          },
        }),
        writeHttpMetadata(headers: Headers) {
          if (item.httpMetadata?.contentType) {
            headers.set('Content-Type', item.httpMetadata.contentType);
          }
        },
      } as unknown as R2ObjectBody;
    },
  } as unknown as R2Bucket;
}

function createTestEnv(): Env {
  const initPath = path.resolve(import.meta.dirname, '../migrations/0001_init.sql');
  return {
    DB: createMockD1(initPath),
    ASSETS_BUCKET: createMockR2(),
    APP_NAME: 'MATKA KING',
    AUTH_MODE: 'demo',
    DEMO_OTP_CODE: '1234',
    DEMO_ADMIN_USER: 'admin',
    JWT_SECRET: 'test-jwt-secret-key-minimum-32-chars!!',
    DATA_ENCRYPTION_KEY: 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=',
    DEMO_ADMIN_PASSWORD: 'MatkaAdmin@2026',
  } as unknown as Env;
}

const dummyCtx = {
  waitUntil() {},
  passThroughOnException() {},
} as unknown as ExecutionContext;

async function callApi(env: Env, urlPath: string, init: RequestInit = {}) {
  const req = new Request(`https://matkaking.test${urlPath}`, init);
  const res = await worker.fetch(req, env, dummyCtx);
  const json = await res.json().catch(() => ({}));
  return { res, json: json as Record<string, unknown> };
}

test('Demo Phone + MPIN auth, deposit, bid placement, result settlement & correction flow', async () => {
  const env = createTestEnv();

  // 1. Bootstrap check
  const boot = await callApi(env, '/api/v1/public/bootstrap');
  assert.equal(boot.res.status, 200);
  assert.equal((boot.json.data as { brand: { brandName: string } }).brand.brandName, 'MATKA KING');
  assert.equal((boot.json.data as { auth: { demoMode: boolean } }).auth.demoMode, true);

  // 2. Customer signup (Demo OTP mode)
  const signup = await callApi(env, '/api/v1/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: 'Rohan Sharma', mobile: '9876543210', mpin: '2580' }),
  });
  assert.equal(signup.res.status, 200);
  assert.equal(signup.json.requiresOtp, true);
  assert.equal(signup.json.demoCodeHint, '1234');

  // 3. Verify Demo OTP -> returns tokens
  const verify = await callApi(env, '/api/v1/auth/verify-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobile: '9876543210', code: '1234', purpose: 'signup' }),
  });
  assert.equal(verify.res.status, 200);
  assert.ok(typeof verify.json.accessToken === 'string');

  // 4. Phone + MPIN Login
  const login = await callApi(env, '/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobile: '9876543210', mpin: '2580' }),
  });
  assert.equal(login.res.status, 200);
  const token = login.json.accessToken as string;

  // 5. Submit deposit request
  const dep = await callApi(env, '/api/v1/player/deposits', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ amount: '500', utr: 'UTR429001122334' }),
  });
  assert.equal(dep.res.status, 200);
  const reqCode = (dep.json.data as { reqCode: string }).reqCode;

  // 6. Admin login & approve deposit
  const adminLogin = await callApi(env, '/api/v1/auth/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'MatkaAdmin@2026' }),
  });
  assert.equal(adminLogin.res.status, 200);
  const setCookie = adminLogin.res.headers.get('set-cookie')!;
  const adminCookie = setCookie.split(';')[0];

  const approve = await callApi(env, '/api/v1/admin/transactions/action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ reqCode, action: 'APPROVE', expectedStatus: 'PENDING' }),
  });
  assert.equal(approve.res.status, 200);
  assert.equal(approve.json.newStatus, 'SUCCESS');

  // 7. Create a market dynamically scheduled 1-2 hours ahead in IST so test is never time-flaky
  const istNow = new Date(Date.now() + 330 * 60 * 1000);
  const fmt12 = (d: Date) => {
    let h = d.getUTCHours();
    const m = String(d.getUTCMinutes()).padStart(2, '0');
    const ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${String(h).padStart(2, '0')}:${m} ${ap}`;
  };
  const openTime = fmt12(new Date(istNow.getTime() + 60 * 60 * 1000));
  const closeTime = fmt12(new Date(istNow.getTime() + 120 * 60 * 1000));

  const mkRes = await callApi(env, '/api/v1/admin/markets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      marketName: 'TEST NIGHT',
      category: 'night',
      openTime,
      closeTime,
      status: 'running',
    }),
  });
  assert.equal(mkRes.res.status, 200);

  // Check insufficient balance rollback (trying to bet Rs 600 with Rs 500 balance)
  const overBid = await callApi(env, '/api/v1/player/bids', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      marketName: 'TEST NIGHT',
      session: 'OPEN',
      gameType: 'Single Digit',
      bids: [{ digit: '5', amount: '600' }],
    }),
  });
  assert.equal(overBid.res.status, 422);

  // Place valid bid Rs 100 on digit 5
  const bid = await callApi(env, '/api/v1/player/bids', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      marketName: 'TEST NIGHT',
      session: 'OPEN',
      gameType: 'Single Digit',
      bids: [{ id: 'BID_TEST_001', digit: '5', amount: '100' }],
    }),
  });
  assert.equal(bid.res.status, 200);
  assert.equal(bid.json.newBalance, '400.00');

  // 8. Admin declares result 267-55-456 (Open Ank = 5 -> Win! 100 * 9.5 = 950 -> New Bal = 1350.00)
  const istDate = (boot.json.data as { istDate: string }).istDate;
  const declareRes = await callApi(env, '/api/v1/admin/results', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      marketName: 'TEST NIGHT',
      date: istDate,
      action: 'publish',
      openPanna: '267',
      closePanna: '456',
    }),
  });
  assert.equal(declareRes.res.status, 200);
  assert.equal((declareRes.json.data as { winners: number }).winners, 1);
  assert.equal((declareRes.json.data as { payout: string }).payout, '950.00');

  const meAfterWin = await callApi(env, '/api/v1/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal((meAfterWin.json.user as { walletBalance: string }).walletBalance, '1350.00');

  // 9. Admin corrects result to 123-68-440 (Open Ank = 6 -> reverses 950.00 win back to 400.00)
  const correctRes = await callApi(env, '/api/v1/admin/results', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      marketName: 'TEST NIGHT',
      date: istDate,
      action: 'correct_result',
      openPanna: '123',
      closePanna: '440',
      reason: 'Typo in initial result entry',
    }),
  });
  assert.equal(correctRes.res.status, 200);
  assert.equal((correctRes.json.data as { reversals: number }).reversals, 1);

  const meAfterCorrection = await callApi(env, '/api/v1/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal((meAfterCorrection.json.user as { walletBalance: string }).walletBalance, '400.00');

  // 10. Forgot MPIN + Reset via Demo OTP -> Login with new MPIN
  const forgot = await callApi(env, '/api/v1/auth/forgot-mpin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobile: '9876543210' }),
  });
  assert.equal(forgot.res.status, 200);
  assert.equal(forgot.json.demoCodeHint, '1234');

  const reset = await callApi(env, '/api/v1/auth/verify-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobile: '9876543210', code: '1234', purpose: 'reset_mpin', newMpin: '4321' }),
  });
  assert.equal(reset.res.status, 200);

  const oldLogin = await callApi(env, '/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobile: '9876543210', mpin: '2580' }),
  });
  assert.equal(oldLogin.res.status, 401);

  const newLogin = await callApi(env, '/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobile: '9876543210', mpin: '4321' }),
  });
  assert.equal(newLogin.res.status, 200);
});

test('Withdrawal idempotency, encrypted REVEAL, and rejection refund', async () => {
  const env = createTestEnv();

  await callApi(env, '/api/v1/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: 'Asha Patel', mobile: '9988776655', mpin: '1122' }),
  });
  const verify = await callApi(env, '/api/v1/auth/verify-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobile: '9988776655', code: '1234', purpose: 'signup' }),
  });
  const token = verify.json.accessToken as string;

  const adminLogin = await callApi(env, '/api/v1/auth/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'MatkaAdmin@2026' }),
  });
  const adminCookie = adminLogin.res.headers.get('set-cookie')!.split(';')[0];

  // Credit 1000 via audited admin adjustment
  const adj = await callApi(env, '/api/v1/admin/members/1/adjust-balance', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ type: 'CREDIT', amount: '1000', reason: 'Demo starter test balance' }),
  });
  assert.equal(adj.res.status, 200);

  const walletRes = await callApi(env, '/api/v1/player/wallet', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const cfgVer = (walletRes.json.data as { withdrawalConfig: { version: string } }).withdrawalConfig.version;

  const wdrPayload = {
    amount: '600',
    method: 'UPI',
    idempotencyKey: 'WDR_IDEMPOTENT_TEST_0001',
    confirmed: true,
    configVersion: cfgVer,
    destination: { upiId: 'asha@okaxis' },
  };
  const wdr1 = await callApi(env, '/api/v1/player/withdrawals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(wdrPayload),
  });
  assert.equal(wdr1.res.status, 200);
  const reqCode = (wdr1.json.data as { reqCode: string }).reqCode;

  // Replay with same idempotency key returns identical request without double-debit
  const wdr2 = await callApi(env, '/api/v1/player/withdrawals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(wdrPayload),
  });
  assert.equal(wdr2.res.status, 200);
  assert.equal((wdr2.json.data as { reqCode: string }).reqCode, reqCode);

  // Admin reveals encrypted destination
  const reveal = await callApi(env, '/api/v1/admin/transactions/action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ reqCode, action: 'REVEAL' }),
  });
  assert.equal(reveal.res.status, 200);
  assert.equal((reveal.json.data as { upiId: string }).upiId, 'asha@okaxis');

  // Admin rejects withdrawal -> refunds 600 back to 1000.00
  const rej = await callApi(env, '/api/v1/admin/transactions/action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ reqCode, action: 'REJECT', reason: 'Invalid UPI handle', expectedStatus: 'PENDING' }),
  });
  assert.equal(rej.res.status, 200);

  const meAfterRefund = await callApi(env, '/api/v1/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal((meAfterRefund.json.user as { walletBalance: string }).walletBalance, '1000.00');
});
