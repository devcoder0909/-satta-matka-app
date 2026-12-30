-- Matka King Cloudflare D1 Schema
-- All financial balances and amounts are stored in integer minor units (paise = INR * 100).

CREATE TABLE IF NOT EXISTS users (
  user_id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  mobile TEXT NOT NULL UNIQUE,
  mpin_hash TEXT NOT NULL,
  wallet_balance_minor INTEGER NOT NULL DEFAULT 0 CHECK (wallet_balance_minor >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'anonymized')),
  is_demo INTEGER NOT NULL DEFAULT 0,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  last_failed_login TEXT,
  otp_verified_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS admin_users (
  admin_id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'OWNER' CHECK (role IN ('OWNER', 'STAFF')),
  token_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS demo_otps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mobile TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('signup', 'reset_mpin')),
  code_hash TEXT NOT NULL,
  payload_json TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_demo_otps_lookup ON demo_otps (mobile, purpose, created_at);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(user_id)
);
CREATE INDEX IF NOT EXISTS idx_refresh_user ON refresh_tokens (user_id);

CREATE TABLE IF NOT EXISTS markets (
  market_id INTEGER PRIMARY KEY AUTOINCREMENT,
  market_name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL DEFAULT 'day' CHECK (category IN ('day', 'night')),
  open_time TEXT NOT NULL,
  close_time TEXT NOT NULL,
  result TEXT NOT NULL DEFAULT '***_**_***',
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'closed')),
  sort_order INTEGER NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS market_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  market_name TEXT NOT NULL,
  result_date TEXT NOT NULL,
  open_panna TEXT NOT NULL DEFAULT '',
  jodi TEXT NOT NULL DEFAULT '',
  close_panna TEXT NOT NULL DEFAULT '',
  result TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (market_name, result_date)
);

CREATE TABLE IF NOT EXISTS market_charts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  market_name TEXT NOT NULL,
  week_start TEXT NOT NULL,
  week_end TEXT NOT NULL,
  entries_json TEXT NOT NULL,
  UNIQUE (market_name, week_start)
);
CREATE INDEX IF NOT EXISTS idx_market_charts_lookup ON market_charts (market_name, week_start);

CREATE TABLE IF NOT EXISTS user_bids (
  bid_id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  user_name TEXT NOT NULL,
  user_phone TEXT NOT NULL,
  market_name TEXT NOT NULL,
  session TEXT NOT NULL CHECK (session IN ('OPEN', 'CLOSE')),
  game_type TEXT NOT NULL,
  digit TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Won', 'Lost')),
  bid_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_bids_phone ON user_bids (user_phone, created_at);
CREATE INDEX IF NOT EXISTS idx_bids_market_date ON user_bids (market_name, bid_date, status);

CREATE TABLE IF NOT EXISTS credit_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_phone TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('CREDIT', 'DEBIT')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
  balance_before_minor INTEGER NOT NULL CHECK (balance_before_minor >= 0),
  balance_after_minor INTEGER NOT NULL CHECK (balance_after_minor >= 0),
  reason TEXT NOT NULL,
  reference_id TEXT,
  description TEXT,
  operation_key TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ledger_phone ON credit_ledger (user_phone, created_at);
CREATE INDEX IF NOT EXISTS idx_ledger_ref ON credit_ledger (reference_id, reason, type);

CREATE TABLE IF NOT EXISTS transactions (
  txn_id INTEGER PRIMARY KEY AUTOINCREMENT,
  req_code TEXT NOT NULL UNIQUE,
  user_phone TEXT NOT NULL,
  user_name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('DEPOSIT', 'WITHDRAW')),
  method TEXT NOT NULL DEFAULT 'UPI',
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  fee_minor INTEGER NOT NULL DEFAULT 0,
  net_amount_minor INTEGER NOT NULL,
  idempotency_key TEXT,
  payload_hash TEXT,
  destination_encrypted TEXT,
  destination_masked TEXT,
  payout_reference TEXT UNIQUE,
  utr_number TEXT UNIQUE,
  screenshot_key TEXT,
  admin_note TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SUCCESS', 'REJECTED', 'APPROVED', 'PROCESSING', 'PAID', 'FAILED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT,
  UNIQUE (user_phone, type, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_txn_queue ON transactions (type, status, created_at, txn_id);
CREATE INDEX IF NOT EXISTS idx_txn_user ON transactions (user_phone, type, status, created_at);

CREATE TABLE IF NOT EXISTS financial_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  req_code TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  actor TEXT NOT NULL,
  reason TEXT,
  payout_reference TEXT,
  ledger_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (req_code, new_status)
);

CREATE TABLE IF NOT EXISTS wallet_notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_phone TEXT NOT NULL,
  req_code TEXT NOT NULL,
  status TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (req_code, status)
);
CREATE INDEX IF NOT EXISTS idx_wallet_notif_user ON wallet_notifications (user_phone, id);

CREATE TABLE IF NOT EXISTS user_bank_details (
  bank_id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_phone TEXT NOT NULL,
  holder_name TEXT NOT NULL,
  bank_name TEXT NOT NULL,
  account_number_masked TEXT NOT NULL,
  ifsc_code TEXT NOT NULL,
  upi_id TEXT,
  payment_encrypted TEXT NOT NULL,
  account_last_four TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'VERIFIED',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_phone, account_last_four, ifsc_code)
);

CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  created_by TEXT NOT NULL DEFAULT 'Admin',
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_user TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT DEFAULT '',
  details TEXT DEFAULT '',
  ip_address TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON admin_audit_logs (created_at);

CREATE TABLE IF NOT EXISTS system_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS native_devices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_phone TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL DEFAULT 'android',
  enabled INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_native_devices_phone ON native_devices (user_phone, enabled);

CREATE TABLE IF NOT EXISTS result_notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  market TEXT NOT NULL,
  result_date TEXT NOT NULL,
  result TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS result_notification_reads (
  user_phone TEXT PRIMARY KEY,
  last_id INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS result_push_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  device_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  available_at INTEGER NOT NULL DEFAULT 0,
  UNIQUE (event_id, device_id)
);
CREATE INDEX IF NOT EXISTS idx_push_queue ON result_push_jobs (status, available_at);

CREATE TABLE IF NOT EXISTS referral_codes (
  user_id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  FOREIGN KEY (user_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS referral_attributions (
  new_user_id INTEGER PRIMARY KEY,
  referrer_id INTEGER NOT NULL,
  reward_minor INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (new_user_id) REFERENCES users(user_id),
  FOREIGN KEY (referrer_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

-- Default Seed Markets (14 matching chart markets + top 5 active defaults)
INSERT OR IGNORE INTO markets (market_name, category, open_time, close_time, result, status, sort_order) VALUES
('SRIDEVI', 'day', '11:35 AM', '12:35 PM', '***_**_***', 'running', 10),
('TIME BAZAR', 'day', '01:00 PM', '02:00 PM', '***_**_***', 'running', 20),
('MADHUR DAY', 'day', '01:30 PM', '02:30 PM', '***_**_***', 'running', 30),
('MILAN DAY', 'day', '03:05 PM', '05:05 PM', '***_**_***', 'running', 40),
('RAJDHANI DAY', 'day', '03:15 PM', '05:15 PM', '***_**_***', 'running', 50),
('SUPREME DAY', 'day', '03:35 PM', '05:35 PM', '***_**_***', 'running', 60),
('KALYAN', 'day', '04:15 PM', '06:15 PM', '***_**_***', 'running', 70),
('SRIDEVI NIGHT', 'night', '07:00 PM', '08:00 PM', '***_**_***', 'running', 80),
('MADHUR NIGHT', 'night', '08:30 PM', '10:30 PM', '***_**_***', 'running', 90),
('SUPREME NIGHT', 'night', '08:45 PM', '10:45 PM', '***_**_***', 'running', 100),
('MILAN NIGHT', 'night', '09:05 PM', '11:05 PM', '***_**_***', 'running', 110),
('KALYAN NIGHT', 'night', '09:20 PM', '11:20 PM', '***_**_***', 'running', 120),
('RAJDHANI NIGHT', 'night', '09:30 PM', '11:45 PM', '***_**_***', 'running', 130),
('MAIN BAZAR', 'night', '09:45 PM', '12:00 AM', '***_**_***', 'running', 140);

INSERT OR IGNORE INTO system_settings (setting_key, setting_value) VALUES
('brand_config', '{"brandName":"MATKA KING","tagline":"play. verify. win.","brandColor":"#C31E26","logoKey":""}'),
('auth_config', '{"mode":"demo","otpEnabled":true,"demoCodeHint":"1234"}'),
('game_win_rates', '{"sd":"10 ka 95","jd":"10 ka 950","rb":"10 ka 950","sp":"10 ka 1450","dp":"10 ka 2900","tp":"10 ka 7000","hs":"10 ka 10000","fs":"10 ka 100000"}'),
('terms_rules', '{"autoDep":"100","manualDep":"500","minWth":"500","maxWth":"99999","noticeText":"Verified markets, transparent rates, and fast payouts.","customTerms":"Minimum bid is ₹10\nMaximum bid is ₹10,000\nFast deposit approval via 12-digit UTR verification\nWithdraw directly to your UPI ID or Bank Account (Min ₹500)"}'),
('payment_config', '{"upiId":"matkaking@upi","payeeName":"Matka King Desk","whatsapp":"","directUpiEnabled":true,"qrKey":""}'),
('withdrawal_config', '{"minimum":"500.00","maximum":"99999.00","daily_limit":"99999.00","fee":"0.00","quick_amounts":[500,1000,2000,5000],"processing_time":"15-30 mins","enabled":true}'),
('bonus_promotions', '{"referral_bonus":"10","referral_enabled":false}'),
('service_availability', '{"paused":false,"message":"New activity is temporarily paused. Your account and history remain available."}');
