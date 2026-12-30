<?php
require_once __DIR__.'/result_notifications.php';
// Transport is injectable so tests never contact real push services.
function deliverResultPush(PDO $pdo, callable $send, int $limit=100): array {
    if ($pdo->inTransaction()) throw new LogicException('Push delivery requires an independent connection transaction.');
    $counts=['sent'=>0,'retry'=>0,'expired'=>0,'failed'=>0];
    $deadline=time()+45;
    for ($i=0;$i<$limit && time()<$deadline;$i++) {
        try {
        $pdo->beginTransaction();
        $lock=$pdo->getAttribute(PDO::ATTR_DRIVER_NAME)==='sqlite'?'':' FOR UPDATE';
        $q=$pdo->prepare("SELECT * FROM result_push_jobs WHERE status IN ('pending','sending') AND available_at<=? ORDER BY id LIMIT 1".$lock);$q->execute([time()]);$job=$q->fetch(PDO::FETCH_ASSOC);
        if (!$job) {$pdo->commit();break;}
        $pdo->prepare("UPDATE result_push_jobs SET status='sending',attempts=attempts+1,available_at=? WHERE id=?")->execute([time()+120,$job['id']]);$pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
        $q=$pdo->prepare('SELECT * FROM push_subscriptions WHERE id=?');$q->execute([$job['subscription_id']]);$sub=$q->fetch(PDO::FETCH_ASSOC);
        $q=$pdo->prepare('SELECT * FROM result_notifications WHERE id=?');$q->execute([$job['event_id']]);$event=$q->fetch(PDO::FETCH_ASSOC);
        if ($event && in_array($event['kind'],['win','test'],true)) {
            $recipient=$pdo->prepare('SELECT user_phone FROM notification_recipients WHERE event_id=?');
            $recipient->execute([$event['id']]);
            if (!$sub || $recipient->fetchColumn() !== $sub['user_phone']) {
                // A device reassigned to another account must not receive private history.
                $pdo->prepare("UPDATE result_push_jobs SET status='failed' WHERE id=? AND status='sending' AND attempts=?")->execute([$job['id'],(int)$job['attempts']+1]);
                $counts['failed']++;
                continue;
            }
        }
        $status='expired';
        if ($sub && $event && validResultPushEndpoint($sub['endpoint'])) {
            try { $status=$send($sub,$event); } catch(Throwable $e) { $status='retry'; error_log('Result push transport failed; delivery will retry.'); }
        }
        if(!in_array($status,['sent','expired','retry'],true)) $status='retry';
        $attempt=(int)$job['attempts']+1;
        if($status==='retry' && $attempt>=8) $status='failed';
        // The attempt number fences off workers whose lease was reclaimed.
        try {
            $pdo->beginTransaction();
            $update=$pdo->prepare("UPDATE result_push_jobs SET status=?,available_at=? WHERE id=? AND status='sending' AND attempts=?");
            $update->execute([$status==='retry'?'pending':$status,time()+min(3600,30*(2**$attempt)),$job['id'],$attempt]);
            if ($update->rowCount()===1) {
                if($status==='expired' && $sub) $pdo->prepare('DELETE FROM push_subscriptions WHERE id=?')->execute([$sub['id']]);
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
