<?php
require_once __DIR__ . '/finance_helper.php';

function nativePushSchema(PDO $pdo): void {
    $tail = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4' : '';
    $pdo->exec("CREATE TABLE IF NOT EXISTS native_push_devices (
        token_hash CHAR(64) PRIMARY KEY, token TEXT NOT NULL,
        user_phone VARCHAR(20) NOT NULL, updated_at BIGINT NOT NULL
    )$tail");
    $index = $tail !== '' ? ', KEY native_push_due(status,available_at)' : '';
    $pdo->exec("CREATE TABLE IF NOT EXISTS native_push_jobs (
        event_id BIGINT NOT NULL, token_hash CHAR(64) NOT NULL,
        user_phone VARCHAR(20) NOT NULL, status VARCHAR(12) NOT NULL DEFAULT 'pending',
        attempts INTEGER NOT NULL DEFAULT 0, available_at BIGINT NOT NULL DEFAULT 0,
        PRIMARY KEY(event_id,token_hash)$index
    )$tail");
    if ($tail === '') $pdo->exec('CREATE INDEX IF NOT EXISTS native_push_due ON native_push_jobs(status,available_at)');
}

function queueNativePush(PDO $pdo, int $event, ?string $recipient = null): void {
    if (!appFeatureEnabled('NATIVE_PUSH_ENABLED')) return;
    if (!$pdo->inTransaction()) throw new LogicException('Queue notifications inside settlement transaction.');
    $sql = "INSERT INTO native_push_jobs(event_id,token_hash,user_phone,status,available_at)
        SELECT ?,token_hash,user_phone,'pending',0 FROM native_push_devices";
    $args = [$event];
    if ($recipient !== null) { $sql .= ' WHERE user_phone=?'; $args[] = $recipient; }
    $pdo->prepare($sql)->execute($args);
}

function nativePushUpdate(PDO $pdo, string $phone, array $input): void {
    $action = $input['action'] ?? '';
    $token = $input['token'] ?? null;
    if (!in_array($action, ['register', 'unregister'], true) || !is_string($token)
        || !preg_match('/^[A-Za-z0-9_:\-]{20,4096}$/D', $token)) {
        financeFail('Invalid device registration.', 422);
    }
    $hash = hash('sha256', $token);
    if ($action === 'unregister') {
        $q = $pdo->prepare('DELETE FROM native_push_devices WHERE token_hash=? AND user_phone=?');
        $q->execute([$hash, $phone]);
        return;
    }
    $sqlite = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite';
    try {
        $pdo->beginTransaction();
        // Serialize device-limit checks for a given account.
        $q = $pdo->prepare('SELECT status FROM users WHERE mobile IN (?,?,?) ORDER BY user_id' . ($sqlite ? '' : ' FOR UPDATE'));
        $q->execute([$phone, '+91'.$phone, '91'.$phone]);
        $owners = $q->fetchAll(PDO::FETCH_COLUMN);
        if (count($owners) !== 1 || strtolower($owners[0]) !== 'active') financeFail('Account unavailable.', 403);
        $q = $pdo->prepare('SELECT COUNT(*) FROM native_push_devices WHERE user_phone=? AND token_hash<>?');
        $q->execute([$phone, $hash]);
        if ((int)$q->fetchColumn() >= 10) financeFail('Device limit reached. Remove an old device first.', 429);
        $sql = $sqlite
            ? 'INSERT INTO native_push_devices(token_hash,token,user_phone,updated_at) VALUES(?,?,?,?) ON CONFLICT(token_hash) DO UPDATE SET token=excluded.token,user_phone=excluded.user_phone,updated_at=excluded.updated_at'
            : 'INSERT INTO native_push_devices(token_hash,token,user_phone,updated_at) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE token=VALUES(token),user_phone=VALUES(user_phone),updated_at=VALUES(updated_at)';
        $pdo->prepare($sql)->execute([$hash, $token, $phone, time()]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }
}
