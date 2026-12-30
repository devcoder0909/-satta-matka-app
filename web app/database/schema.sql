-- ============================================================================
-- CARLO 567 - Fresh application database schema
-- Compatible with MySQL 5.7+, MySQL 8.0+, MariaDB 10.3+
-- Character Set: utf8mb4 / utf8mb4_unicode_ci
-- Import into a newly created empty database. CREATE TABLE and default inserts
-- also allow a repeated import without deleting users, balances, or results.
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
SET time_zone = "+00:00";

-- ----------------------------------------------------------------------------
-- Table: admin_audit_logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `admin_audit_logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `admin_user` VARCHAR(100) NOT NULL,
  `action` VARCHAR(60) NOT NULL,
  `target` VARCHAR(120) DEFAULT '',
  `details` TEXT DEFAULT '',
  `ip_address` VARCHAR(45) DEFAULT '',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_audit_action` (`action`),
  KEY `idx_audit_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: announcements
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `announcements` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `title` VARCHAR(200) NOT NULL,
  `message` TEXT NOT NULL,
  `created_by` VARCHAR(100) NOT NULL DEFAULT 'Admin',
  `status` ENUM('ACTIVE','ARCHIVED') DEFAULT 'ACTIVE',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_status` (`status`),
  KEY `idx_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: credit_ledger
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `credit_ledger` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_phone` VARCHAR(20) NOT NULL,
  `type` ENUM('CREDIT','DEBIT') NOT NULL,
  `amount` DECIMAL(10,2) NOT NULL,
  `balance_before` DECIMAL(10,2) NOT NULL,
  `balance_after` DECIMAL(10,2) NOT NULL,
  `reason` VARCHAR(60) NOT NULL,
  `reference_id` VARCHAR(100) DEFAULT NULL,
  `description` TEXT DEFAULT NULL,
  `operation_key` VARCHAR(120) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `ledger_operation_unique` (`operation_key`),
  KEY `idx_ledger_phone` (`user_phone`),
  KEY `idx_ledger_reason` (`reason`),
  KEY `idx_ledger_created` (`created_at`),
  KEY `idx_ledger_reference` (`reference_id`, `reason`, `type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: market_results
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `market_results` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `market_name` VARCHAR(100) NOT NULL,
  `result_date` DATE NOT NULL,
  `open_panna` VARCHAR(10) DEFAULT '',
  `jodi` VARCHAR(10) DEFAULT '',
  `close_panna` VARCHAR(10) DEFAULT '',
  `result` VARCHAR(30) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `market_date_idx` (`market_name`, `result_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: markets
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `markets` (
  `market_id` INT AUTO_INCREMENT PRIMARY KEY,
  `market_name` VARCHAR(100) NOT NULL,
  `category` ENUM('day','night') NOT NULL DEFAULT 'day',
  `open_time` VARCHAR(20) NOT NULL,
  `close_time` VARCHAR(20) NOT NULL,
  `result` VARCHAR(20) DEFAULT '***_**_***',
  `status` ENUM('running','closed') DEFAULT 'running',
  `panel_chart_url` TEXT DEFAULT NULL,
  `jodi_chart_url` TEXT DEFAULT NULL,
  UNIQUE KEY `idx_market_name` (`market_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: system_settings
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `system_settings` (
  `setting_key` VARCHAR(100) NOT NULL PRIMARY KEY,
  `setting_value` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: transactions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `transactions` (
  `txn_id` INT AUTO_INCREMENT PRIMARY KEY,
  `req_code` VARCHAR(50) NOT NULL,
  `user_phone` VARCHAR(20) NOT NULL,
  `user_name` VARCHAR(100) NOT NULL,
  `type` ENUM('DEPOSIT','WITHDRAW') NOT NULL,
  `method` VARCHAR(50) DEFAULT 'Auto UPI',
  `amount` DECIMAL(10,2) NOT NULL,
  `fee` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `net_amount` DECIMAL(10,2) NULL,
  `idempotency_key` VARCHAR(80) NULL,
  `payload_hash` CHAR(64) NULL,
  `destination_encrypted` TEXT NULL,
  `destination_masked` VARCHAR(160) NULL,
  `payout_reference` VARCHAR(100) NULL,
  `utr_number` VARCHAR(100) DEFAULT NULL,
  `screenshot_url` VARCHAR(255) DEFAULT NULL,
  `admin_note` TEXT DEFAULT NULL,
  `bank_details` TEXT DEFAULT NULL,
  `status` ENUM('PENDING','SUCCESS','REJECTED','APPROVED','PROCESSING','PAID','FAILED') NOT NULL DEFAULT 'PENDING',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NULL,
  UNIQUE KEY `req_code` (`req_code`),
  UNIQUE KEY `idx_unique_utr` (`utr_number`),
  UNIQUE KEY `withdraw_idempotency` (`user_phone`, `type`, `idempotency_key`),
  UNIQUE KEY `payout_reference_unique` (`payout_reference`),
  KEY `finance_queue` (`type`, `status`, `created_at`, `txn_id`),
  KEY `wallet_totals` (`user_phone`, `type`, `status`, `created_at`),
  KEY `idx_user_phone` (`user_phone`),
  KEY `idx_status` (`status`),
  KEY `idx_txn_user_status` (`user_phone`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: user_bank_details
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `user_bank_details` (
  `bank_id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_phone` VARCHAR(20) NOT NULL,
  `holder_name` VARCHAR(100) NOT NULL,
  `bank_name` VARCHAR(100) NOT NULL,
  `account_number` VARCHAR(50) NOT NULL,
  `ifsc_code` VARCHAR(20) NOT NULL,
  `upi_id` VARCHAR(100) DEFAULT NULL,
  `payment_encrypted` TEXT NULL,
  `account_last_four` CHAR(4) NULL,
  `status` ENUM('VERIFIED','PENDING','REJECTED') DEFAULT 'VERIFIED',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `phone_acc_idx` (`user_phone`, `account_number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: financial_events
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `financial_events` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `req_code` VARCHAR(50) NOT NULL,
  `previous_status` VARCHAR(20) NULL,
  `new_status` VARCHAR(20) NOT NULL,
  `actor` VARCHAR(100) NOT NULL,
  `reason` VARCHAR(500) NULL,
  `payout_reference` VARCHAR(100) NULL,
  `ledger_id` INT NULL,
  `created_at` DATETIME NOT NULL,
  UNIQUE KEY `event_once` (`req_code`, `new_status`),
  KEY `request_events` (`req_code`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: wallet_notifications
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `wallet_notifications` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_phone` VARCHAR(20) NOT NULL,
  `req_code` VARCHAR(50) NOT NULL,
  `status` VARCHAR(20) NOT NULL,
  `message` VARCHAR(500) NOT NULL,
  `created_at` DATETIME NOT NULL,
  UNIQUE KEY `notification_once` (`req_code`, `status`),
  KEY `user_notifications` (`user_phone`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: finance_rate_limits
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `finance_rate_limits` (
  `bucket` CHAR(64) PRIMARY KEY,
  `attempts` INT NOT NULL,
  `expires_at` BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: user_bids
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `user_bids` (
  `bid_id` VARCHAR(50) NOT NULL PRIMARY KEY,
  `user_name` VARCHAR(100) NOT NULL,
  `user_phone` VARCHAR(20) NOT NULL,
  `market_name` VARCHAR(100) NOT NULL,
  `session` VARCHAR(20) DEFAULT 'OPEN',
  `game_type` VARCHAR(50) NOT NULL,
  `digit` VARCHAR(20) NOT NULL,
  `amount` DECIMAL(10,2) NOT NULL,
  `status` VARCHAR(20) DEFAULT 'Pending',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_user_phone` (`user_phone`),
  KEY `idx_market` (`market_name`),
  KEY `idx_bids_user_market` (`user_phone`, `market_name`),
  KEY `idx_bids_market_date_status` (`market_name`, `created_at`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: users
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `user_id` INT AUTO_INCREMENT PRIMARY KEY,
  `full_name` VARCHAR(100) NOT NULL,
  `mobile` VARCHAR(20) UNIQUE NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL DEFAULT '',
  `mpin` VARCHAR(10) DEFAULT '',
  `wallet_balance` DECIMAL(10,2) DEFAULT 0.00,
  `status` VARCHAR(20) DEFAULT 'active',
  `failed_login_attempts` INT DEFAULT 0,
  `last_failed_login` DATETIME NULL DEFAULT NULL,
  `reset_token_hash` VARCHAR(64) DEFAULT NULL,
  `reset_token_expires` DATETIME NULL DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_reset_token` (`reset_token_hash`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Default Seed Data: Core Markets (keeps existing admin settings)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `markets` (`market_id`, `market_name`, `category`, `open_time`, `close_time`, `result`, `status`, `panel_chart_url`, `jodi_chart_url`) VALUES
(1, 'TIME BAZAR', 'day', '01:00 PM', '02:00 PM', '***_**_***', 'running', 'https://dpbossss.net/panel-chart-record/time-bazar.php', 'https://dpbossss.net/jodi-chart-record/time-bazar.php'),
(2, 'MILAN DAY', 'day', '03:05 PM', '05:05 PM', '***_**_***', 'running', 'https://dpbossss.net/panel-chart-record/milan-day.php', 'https://dpbossss.net/jodi-chart-record/milan-day.php'),
(3, 'KALYAN', 'day', '04:15 PM', '06:15 PM', '***_**_***', 'running', 'https://dpbossss.net/panel-chart-record/kalyan-morning.php', 'https://dpbossss.net/jodi-chart-record/kalyan-morning.php'),
(4, 'MILAN NIGHT', 'night', '09:05 PM', '11:05 PM', '***_**_***', 'running', 'https://dpbossss.net/panel-chart-record/milan-night.php', 'https://dpbossss.net/jodi-chart-record/milan-night.php'),
(5, 'MAIN BAZAR', 'night', '09:45 PM', '12:00 AM', '***_**_***', 'running', 'https://dpbossss.net/panel-chart-record/main-bazar.php', 'https://dpbossss.net/jodi-chart-record/main-bazar.php');

-- ----------------------------------------------------------------------------
-- Default Seed Data: System Settings (keeps existing admin settings)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `system_settings` (`setting_key`, `setting_value`) VALUES
('game_win_rates', '{"sd":"10 ka 95","jd":"10 ka 950","rb":"10 ka 950","sp":"10 ka 1450","dp":"10 ka 2900","tp":"10 ka 7000","hs":"10 ka 10000","fs":"10 ka 100000"}'),
('bonus_promotions', '{"referral_bonus":"10","referral_enabled":false}'),
('terms_rules', '{"autoDep":"100","manualDep":"500","minWth":"500","maxWth":"99999","noticeText":"","customTerms":"Minimum bid is \u20b910\nMaximum bid is \u20b910,000\nFast deposit approval via 12-digit UTR verification\nWithdraw directly to your UPI ID or Bank Account (Min \u20b9500)"}'),
('homepage_apk_banner', '{"enabled":false,"banner_html":"<div class=\"apk-download-banner\">\n    <div class=\"apk-banner-left\">\n        <div class=\"apk-banner-icon\"><i class=\"fa-brands fa-android\"></i></div>\n        <div class=\"apk-banner-info\">\n            <strong>MatkaBooking for Android</strong>\n        </div>\n    </div>\n    <div class=\"apk-banner-right\">\n        <a href=\"https://matkabooking.online/downloads/MatkaBooking.apk\" class=\"btn-apk-download\" target=\"_blank\" rel=\"noopener noreferrer\">\n            <i class=\"fa-solid fa-cloud-arrow-down\"></i> <span>Download APK</span>\n        </a>\n    </div>\n</div>"}');

-- Durable, global OTP replay protection. No provider tokens or phone numbers stored.
CREATE TABLE IF NOT EXISTS `used_otp_tokens` (
  `token_hash` CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Stable referral links and one attribution/reward per registered account.
CREATE TABLE IF NOT EXISTS referral_codes (
  user_id INT NOT NULL PRIMARY KEY,
  code VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  CONSTRAINT fk_referral_code_user FOREIGN KEY (user_id) REFERENCES users(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS referral_attributions (
  new_user_id INT NOT NULL PRIMARY KEY,
  referrer_id INT NOT NULL,
  reward_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_referrer (referrer_id),
  CONSTRAINT fk_referral_new_user FOREIGN KEY (new_user_id) REFERENCES users(user_id),
  CONSTRAINT fk_referral_owner FOREIGN KEY (referrer_id) REFERENCES users(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Legacy PIN migration happens only after a successful login. A schema import
-- must never erase credentials from an existing database.

-- ----------------------------------------------------------------------------
-- Result notifications & Web Push outbox
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `result_notifications` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `market` VARCHAR(120) NOT NULL,
  `result_date` VARCHAR(10) NOT NULL,
  `result` VARCHAR(40) NOT NULL,
  `kind` VARCHAR(20) NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `message` VARCHAR(500) NOT NULL,
  `created_at` BIGINT NOT NULL,
  KEY `idx_res_market_date` (`market`, `result_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `result_notification_reads` (
  `user_phone` VARCHAR(20) PRIMARY KEY,
  `last_id` BIGINT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `push_subscriptions` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_phone` VARCHAR(20) NOT NULL,
  `endpoint_hash` VARCHAR(64) NOT NULL UNIQUE,
  `endpoint` TEXT NOT NULL,
  `public_key` VARCHAR(100) NOT NULL,
  `auth_token` VARCHAR(100) NOT NULL,
  `created_at` BIGINT NOT NULL,
  KEY `idx_push_user` (`user_phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `result_push_jobs` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `event_id` BIGINT NOT NULL,
  `subscription_id` BIGINT NOT NULL,
  `status` VARCHAR(12) NOT NULL DEFAULT 'pending',
  `attempts` INT NOT NULL DEFAULT 0,
  `available_at` BIGINT NOT NULL DEFAULT 0,
  UNIQUE KEY `idx_push_job_unique` (`event_id`, `subscription_id`),
  KEY `idx_push_job_queue` (`status`, `available_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET FOREIGN_KEY_CHECKS = 1;
