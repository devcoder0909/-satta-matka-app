<?php
// Durable result events and push outbox. Call the publisher inside the result transaction.
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/native_push_store.php';
require_once __DIR__ . '/native_fcm.php';
function ensureResultNotifications(PDO $pdo): void {
    static $verified;
    $verified ??= new WeakMap();
    if (isset($verified[$pdo])) return;
    // Existing installations need no DDL or metadata locks on each request.
    try {
        $pdo->query('SELECT n.id,n.market,n.result_date,n.result,n.kind,n.title,n.message,n.created_at,rd.user_phone,rd.last_id,s.id,s.user_phone,s.endpoint_hash,s.endpoint,s.public_key,s.auth_token,s.created_at,j.id,j.event_id,j.subscription_id,j.status,j.attempts,j.available_at,r.event_id,r.user_phone,d.token_hash,d.token,d.user_phone,d.updated_at,nj.event_id,nj.token_hash,nj.user_phone,nj.status,nj.attempts,nj.available_at FROM result_notifications n,result_notification_reads rd,push_subscriptions s,result_push_jobs j,notification_recipients r,native_push_devices d,native_push_jobs nj WHERE 1=0');
        $verified[$pdo]=true;
        return;
    } catch (PDOException $e) {
        // Only a missing table warrants bootstrap; connection errors must surface.
        $missing = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite'
            ? str_contains($e->getMessage(), 'no such table:')
            : $e->getCode() === '42S02';
        if (!$missing) throw $e;
    }
    if ($pdo->inTransaction()) throw new LogicException('Initialize notification schema before starting a transaction.');
    $sqlite = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite';
    $id = $sqlite ? 'INTEGER PRIMARY KEY AUTOINCREMENT' : 'BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY';
    $tail = $sqlite ? '' : ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4';
    $pdo->exec("CREATE TABLE IF NOT EXISTS result_notifications (id $id, market VARCHAR(120) NOT NULL, result_date VARCHAR(10) NOT NULL, result VARCHAR(40) NOT NULL, kind VARCHAR(20) NOT NULL, title VARCHAR(200) NOT NULL, message VARCHAR(500) NOT NULL, created_at BIGINT NOT NULL)$tail");
    $pdo->exec("CREATE TABLE IF NOT EXISTS result_notification_reads (user_phone VARCHAR(20) PRIMARY KEY, last_id BIGINT NOT NULL DEFAULT 0)$tail");
    $pdo->exec("CREATE TABLE IF NOT EXISTS push_subscriptions (id $id, user_phone VARCHAR(20) NOT NULL, endpoint_hash VARCHAR(64) NOT NULL UNIQUE, endpoint TEXT NOT NULL, public_key VARCHAR(100) NOT NULL, auth_token VARCHAR(100) NOT NULL, created_at BIGINT NOT NULL)$tail");
    $pdo->exec("CREATE TABLE IF NOT EXISTS result_push_jobs (id $id, event_id BIGINT NOT NULL, subscription_id BIGINT NOT NULL, status VARCHAR(12) NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0, available_at BIGINT NOT NULL DEFAULT 0, UNIQUE(event_id,subscription_id))$tail");
    $pdo->exec("CREATE TABLE IF NOT EXISTS notification_recipients (event_id BIGINT PRIMARY KEY, user_phone VARCHAR(20) NOT NULL)$tail");
    nativePushSchema($pdo);
    $verified[$pdo]=true;
}
function publishResultNotification(PDO $pdo, string $market, string $date, string $result, string $kind): ?int {
    if (!$pdo->inTransaction()) throw new LogicException('Result notification must share the settlement transaction.');
    // Market row is already locked by declare_result.php. Compare the last event,
    // so a legitimate correction back to an earlier result still notifies users.
    $q=$pdo->prepare("SELECT result FROM result_notifications WHERE market=? AND result_date=? AND kind<>'win' ORDER BY id DESC LIMIT 1");
    $q->execute([$market,$date]);
    if ($q->fetchColumn() === $result) return null;
    $label = $kind === 'corrected' ? 'Result corrected' : ($kind === 'open' ? 'Open result declared' : 'Result declared');
    $title = $market . ' · ' . $label;
    $message = $result . ' · ' . $date;
    $pdo->prepare('INSERT INTO result_notifications(market,result_date,result,kind,title,message,created_at) VALUES(?,?,?,?,?,?,?)')->execute([$market,$date,$result,$kind,$title,$message,time()]);
    $event=(int)$pdo->lastInsertId();
    if (appFeatureEnabled('WEB_PUSH_ENABLED')) $pdo->prepare("INSERT INTO result_push_jobs(event_id,subscription_id,status,available_at) SELECT ?,id,'pending',0 FROM push_subscriptions")->execute([$event]);
    queueNativePush($pdo,$event);
    return $event;
}
function resultPushConfigured(): bool {
    return appFeatureEnabled('WEB_PUSH_ENABLED') && (bool)(appConfig('VAPID_PUBLIC_KEY') && appConfig('VAPID_PRIVATE_KEY') && appConfig('VAPID_SUBJECT') && is_file(dirname(__DIR__).'/vendor/autoload.php'));
}
function validResultPushEndpoint(string $endpoint): bool {
    $u=parse_url($endpoint);
    if (!$u || ($u['scheme']??'')!=='https' || isset($u['user']) || isset($u['pass']) || isset($u['port']) || isset($u['fragment']) || strlen($endpoint)>2048) return false;
    $host=strtolower($u['host']??'');
    return $host==='fcm.googleapis.com' || $host==='updates.push.services.mozilla.com'
        || str_ends_with($host,'.push.services.mozilla.com') || $host==='web.push.apple.com'
        || str_ends_with($host,'.push.apple.com') || str_ends_with($host,'.notify.windows.com');
}
function resultNotificationFeed(PDO $pdo, string $phone, ?int $knownLatest = null): array {
    $q=$pdo->prepare('SELECT last_id FROM result_notification_reads WHERE user_phone=?');$q->execute([$phone]);$read=(int)$q->fetchColumn();
    $visible=" FROM result_notifications n LEFT JOIN notification_recipients r ON r.event_id=n.id WHERE (r.user_phone=? OR (r.event_id IS NULL AND n.kind<>'win'))";
    $q=$pdo->prepare('SELECT COALESCE(MAX(n.id),0)'.$visible);$q->execute([$phone]);$latest=(int)$q->fetchColumn();
    $q=$pdo->prepare('SELECT COUNT(*)'.$visible.' AND n.id>?');$q->execute([$phone,$read]);$unread=(int)$q->fetchColumn();
    if ($knownLatest !== null && $knownLatest === $latest) return ['unchanged'=>true,'latest_id'=>$latest,'unread'=>$unread];
    $q=$pdo->prepare('SELECT n.*'.$visible.' ORDER BY n.id DESC LIMIT 100');$q->execute([$phone]);
    return ['items'=>$q->fetchAll(PDO::FETCH_ASSOC),'latest_id'=>$latest,'unread'=>$unread];
}
function triggerImmediateResultPush(PDO $pdo, int $limit = 50): void {
    if (!resultPushConfigured() && !nativeFcmConfigured()) return;
    $finish = function_exists('fastcgi_finish_request') ? 'fastcgi_finish_request'
        : (function_exists('litespeed_finish_request') ? 'litespeed_finish_request' : null);
    if (PHP_SAPI !== 'cli' && $finish) {
        register_shutdown_function(static function() use ($pdo, $limit, $finish): void {
            if (session_status() === PHP_SESSION_ACTIVE) session_write_close();
            $finish();
            dispatchImmediateResultPush($pdo, $limit);
        });
        return;
    }
    // Without a response-finishing API, let cron handle native delivery so
    // Firebase latency cannot hold the administrator's result response open.
    dispatchImmediateResultPush($pdo, $limit, PHP_SAPI === 'cli');
}
function dispatchImmediateResultPush(PDO $pdo, int $limit, bool $includeNative = true): void {
    if ($includeNative && nativeFcmConfigured()) {
        try {
            require_once __DIR__.'/native_push_worker.php';
            dispatchNativePush($pdo,$limit);
        } catch (Throwable $e) { error_log('Native push dispatch interrupted; queue retained for cron.'); }
    }
    if (!resultPushConfigured()) return;
    try {
        require_once dirname(__DIR__).'/vendor/autoload.php';
        require_once __DIR__.'/result_push_worker.php';
        $push = new Minishlink\WebPush\WebPush(
            ['VAPID' => ['subject' => appConfig('VAPID_SUBJECT'), 'publicKey' => appConfig('VAPID_PUBLIC_KEY'), 'privateKey' => appConfig('VAPID_PRIVATE_KEY')]],
            ['TTL' => 3600],
            3,
            ['allow_redirects' => false]
        );
        deliverResultPush($pdo, static function(array $sub, array $event) use($push): string {
            $subscription = Minishlink\WebPush\Subscription::create([
                'endpoint' => $sub['endpoint'],
                'contentEncoding' => 'aes128gcm',
                'keys' => ['p256dh' => $sub['public_key'], 'auth' => $sub['auth_token']]
            ]);
            $payload = json_encode([
                'id' => (int)$event['id'],
                'title' => $event['title'],
                'body' => $event['message'],
                'url' => $event['kind'] === 'win' ? '/?page=wallet' : '/dashboard'
            ]);
            $report = $push->sendOneNotification($subscription, $payload);
            return $report->isSuccess() ? 'sent' : ($report->isSubscriptionExpired() ? 'expired' : 'retry');
        }, $limit);
    } catch (\Throwable $e) {
        error_log('Immediate result push dispatch: ' . $e->getMessage());
    }
}

// Called only after wallet credit, inside the same settlement transaction.
function publishWinNotification(PDO $pdo, string $phone, string $market, string $date, string $amount): int {
    if (!$pdo->inTransaction()) throw new LogicException('Win notification requires settlement transaction.');
    $title='You won!';
    $message=$market.': '.$amount.' points credited to your wallet.';
    $pdo->prepare("INSERT INTO result_notifications(market,result_date,result,kind,title,message,created_at) VALUES(?,?,?,'win',?,?,?)")->execute([$market,$date,$amount,$title,$message,time()]);
    $id=(int)$pdo->lastInsertId();
    $pdo->prepare('INSERT INTO notification_recipients(event_id,user_phone) VALUES(?,?)')->execute([$id,$phone]);
    if (appFeatureEnabled('WEB_PUSH_ENABLED')) $pdo->prepare("INSERT INTO result_push_jobs(event_id,subscription_id,status,available_at) SELECT ?,id,'pending',0 FROM push_subscriptions WHERE user_phone=?")->execute([$id,$phone]);
    return $id;
}
