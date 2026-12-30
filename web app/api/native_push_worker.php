<?php
require_once __DIR__.'/native_fcm.php';

function deliverNativePush(PDO $pdo, callable $send, int $limit = 100, int $seconds = 20): array {
    if ($pdo->inTransaction()) throw new LogicException('Dispatch only after settlement commit.');
    $counts = ['sent'=>0,'retry'=>0,'expired'=>0,'failed'=>0,'skipped'=>0];
    $deadline = time()+max(1,min(45,$seconds));
    $lock = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite' ? '' : ' FOR UPDATE';
    for ($i=0;$i<max(0,min(1000,$limit)) && time()<$deadline;$i++) {
        try {
            $pdo->beginTransaction();
            $q=$pdo->prepare("SELECT * FROM native_push_jobs WHERE status IN ('pending','sending') AND available_at<=? ORDER BY available_at,event_id LIMIT 1".$lock);
            $q->execute([time()]); $job=$q->fetch(PDO::FETCH_ASSOC);
            if (!$job) { $pdo->commit(); break; }
            $attempt=(int)$job['attempts']+1;
            $pdo->prepare("UPDATE native_push_jobs SET status='sending',attempts=?,available_at=? WHERE event_id=? AND token_hash=?")
                ->execute([$attempt,time()+120,$job['event_id'],$job['token_hash']]);
            $pdo->commit();
            $q=$pdo->prepare('SELECT * FROM native_push_devices WHERE token_hash=?'); $q->execute([$job['token_hash']]); $device=$q->fetch(PDO::FETCH_ASSOC);
            $q=$pdo->prepare('SELECT * FROM result_notifications WHERE id=?'); $q->execute([$job['event_id']]); $event=$q->fetch(PDO::FETCH_ASSOC);
            $status='skipped';
            if ($device && $event && $device['user_phone'] === $job['user_phone']
                && (int)$event['created_at'] >= time()-3600) {
                $allowed = true;
                if (in_array($event['kind'],['win','test'],true)) {
                    $q=$pdo->prepare('SELECT user_phone FROM notification_recipients WHERE event_id=?'); $q->execute([$event['id']]);
                    $allowed = $q->fetchColumn() === $device['user_phone'];
                }
                if ($allowed) {
                    try { $status=$send($device,$event); }
                    catch (Throwable $e) { $status='retry'; error_log('Native push transport unavailable; job retained.'); }
                }
            }
            if (!array_key_exists($status,$counts)) $status='retry';
            if ($status==='retry' && $attempt>=8) $status='failed';
            $pdo->beginTransaction();
            $q=$pdo->prepare("UPDATE native_push_jobs SET status=?,available_at=? WHERE event_id=? AND token_hash=? AND status='sending' AND attempts=?");
            $q->execute([$status==='retry'?'pending':$status,time()+min(3600,30*(2**$attempt))+random_int(0,15),$job['event_id'],$job['token_hash'],$attempt]);
            if ($q->rowCount()===1) {
                if ($status==='expired' && $device) {
                    $pdo->prepare('DELETE FROM native_push_devices WHERE token_hash=? AND user_phone=? AND updated_at=?')
                        ->execute([$job['token_hash'],$device['user_phone'],$device['updated_at']]);
                }
                $counts[$status]++;
            }
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }
    return $counts;
}

function dispatchNativePush(PDO $pdo, int $limit = 50): array {
    if (!appFeatureEnabled('NATIVE_PUSH_ENABLED')) return ['sent'=>0,'retry'=>0,'expired'=>0,'failed'=>0,'skipped'=>0];
    return deliverNativePush($pdo,nativeFcmSender(),$limit);
}
