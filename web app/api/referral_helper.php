<?php
require_once __DIR__ . '/config.php';

function canonicalAppUrl(): string {
    $url = rtrim((string)appConfig('APP_URL', ''), '/');
    $parts = parse_url($url);
    if (!is_array($parts) || !in_array($parts['scheme'] ?? '', ['http', 'https'], true) || empty($parts['host'])
        || isset($parts['user']) || isset($parts['pass']) || isset($parts['query']) || isset($parts['fragment'])) {
        throw new RuntimeException('Referral sharing is unavailable.', 503);
    }
    if ($parts['scheme'] !== 'https' && !in_array($parts['host'], ['localhost', '127.0.0.1', '[::1]'], true)) {
        throw new RuntimeException('Referral sharing requires HTTPS.', 503);
    }
    return $url;
}

function referralSettings(PDO $pdo): array {
    $stmt = $pdo->query("SELECT setting_value FROM system_settings WHERE setting_key = 'bonus_promotions'");
    $settings = json_decode($stmt->fetchColumn() ?: '{}', true);
    return is_array($settings) ? $settings : [];
}

function referralEnabled(array $settings): bool {
    return in_array($settings['referral_enabled'] ?? false, [true, 1, '1', 'true'], true);
}

function resolveReferral(PDO $pdo, string $code): ?int {
    if (!preg_match('/^[A-Za-z0-9_-]{3,32}$/D', $code)) return null;
    $stmt = $pdo->prepare("SELECT c.user_id FROM referral_codes c JOIN users u ON u.user_id=c.user_id WHERE c.code=? AND u.status='active'");
    $stmt->execute([$code]);
    $id = $stmt->fetchColumn();
    if ($id) return (int)$id;
    // Honor the previously displayed MB(1000 + user_id) links.
    if (preg_match('/^MB([1-9][0-9]{3,10})$/D', $code, $m)) {
        $stmt = $pdo->prepare("SELECT user_id FROM users WHERE user_id=? AND status='active'");
        $stmt->execute([(int)$m[1] - 1000]);
        $id = $stmt->fetchColumn();
        if ($id) return (int)$id;
    }
    return null;
}

function attributeReferral(PDO $pdo, array $newUser): void {
    if (!$pdo->inTransaction()) throw new LogicException('Referral attribution requires the signup transaction.');
    $referrer = (int)($_SESSION['referral_user_id'] ?? 0);
    if (!$referrer || $referrer === (int)$newUser['user_id']) return;
    $lock = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : '';
    $stmt = $pdo->prepare("SELECT user_id, mobile, wallet_balance, status FROM users WHERE user_id=?" . $lock);
    $stmt->execute([$referrer]);
    $owner = $stmt->fetch();
    if (!$owner || $owner['status'] !== 'active' || $owner['mobile'] === $newUser['mobile']) return;
    $settings = referralSettings($pdo);
    $raw = (string)($settings['referral_bonus'] ?? '0');
    if (!preg_match('/^[0-9]{1,6}(?:\.[0-9]{1,2})?$/D', $raw)) throw new RuntimeException('Invalid referral configuration.', 503);
    $amount = referralEnabled($settings) ? $raw : '0';
    $pdo->prepare('INSERT INTO referral_attributions (new_user_id, referrer_id, reward_amount) VALUES (?, ?, ?)')->execute([$newUser['user_id'], $referrer, $amount]);
    if ((float)$amount > 0) {
        // DECIMAL arithmetic stays in MySQL; attribution's primary key gates the credit.
        $pdo->prepare('UPDATE users SET wallet_balance=wallet_balance+? WHERE user_id=?')->execute([$amount, $referrer]);
        $pdo->prepare("INSERT INTO credit_ledger (user_phone,type,amount,balance_before,balance_after,reason,reference_id,description) SELECT mobile,'CREDIT',?,wallet_balance-?,wallet_balance,'REFERRAL_SIGNUP',?,'Verified referral registration' FROM users WHERE user_id=?")
            ->execute([$amount,$amount,'referral:'.$newUser['user_id'],$referrer]);
    }
}
