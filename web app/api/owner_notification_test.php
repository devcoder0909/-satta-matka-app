<?php
require_once __DIR__ . '/result_notifications.php';

function ownerQueueNotificationTest(PDO $pdo, array $input): array {
    $phone = $input['recipient'] ?? '';
    $channels = $input['channels'] ?? [];
    if (!is_string($phone) || !preg_match('/^[0-9]{10}$/D', $phone) || !is_array($channels) || !$channels
        || count($channels) > 2 || count(array_unique($channels, SORT_REGULAR)) !== count($channels)) throw new InvalidArgumentException('Enter a test account’s 10-digit mobile number and select a notification channel.');
    foreach ($channels as $channel) if (!in_array($channel, ['android','browser'], true)) throw new InvalidArgumentException('Choose a supported notification channel.');
    if (in_array('android',$channels,true) && !nativeFcmConfigured()) throw new InvalidArgumentException('Configure and enable Android push before testing.');
    if (in_array('browser',$channels,true) && !resultPushConfigured()) throw new InvalidArgumentException('Configure and enable browser push before testing.');
    ensureResultNotifications($pdo);
    $user = $pdo->prepare("SELECT status FROM users WHERE mobile IN (?, ?) LIMIT 1");
    $user->execute([$phone,'+91'.$phone]);
    if (strtolower((string)$user->fetchColumn()) !== 'active') throw new InvalidArgumentException('Choose an active test customer account you control.');
    $counts = [];
    foreach ($channels as $channel) {
        $table = $channel === 'android' ? 'native_push_devices' : 'push_subscriptions';
        $query = $pdo->prepare('SELECT COUNT(*) FROM ' . $table . ' WHERE user_phone=?');
        $query->execute([$phone]);
        $counts[$channel] = (int)$query->fetchColumn();
        if (!$counts[$channel]) throw new InvalidArgumentException('No opted-in ' . $channel . ' device is registered for that test account.');
    }
    $pdo->beginTransaction();
    try {
        $pdo->prepare("INSERT INTO result_notifications(market,result_date,result,kind,title,message,created_at) VALUES(?,?,?,'test',?,?,?)")
            ->execute(['System',date('Y-m-d'),'','Notification test','Your notification setup test from the owner console.',time()]);
        $event = (int)$pdo->lastInsertId();
        $pdo->prepare('INSERT INTO notification_recipients(event_id,user_phone) VALUES(?,?)')->execute([$event,$phone]);
        if (in_array('android',$channels,true)) queueNativePush($pdo,$event,$phone);
        if (in_array('browser',$channels,true)) $pdo->prepare("INSERT INTO result_push_jobs(event_id,subscription_id,status,available_at) SELECT ?,id,'pending',0 FROM push_subscriptions WHERE user_phone=?")->execute([$event,$phone]);
        $pdo->commit();
        return ['event_id'=>$event,'devices'=>$counts];
    } catch (Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
}
