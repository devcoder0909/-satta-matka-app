<?php
header('Content-Type: application/json'); header('Cache-Control: no-store');
require_once __DIR__.'/db.php';
require_once __DIR__.'/finance_helper.php';
require_once __DIR__.'/result_notifications.php';
try {
    if (!$pdo) financeFail('Notifications require a database connection.',503);
    $phone=financeUser(); financeAccount($pdo,$phone);
    ensureResultNotifications($pdo);
    if ($_SERVER['REQUEST_METHOD']==='GET') {
        $after = $_GET['after'] ?? null;
        if ($after !== null && (!is_string($after) || !ctype_digit($after) || strlen($after)>18)) financeFail('Invalid notification cursor.',422);
        echo json_encode(['status'=>'success']+resultNotificationFeed($pdo,$phone,$after===null?null:(int)$after)+['push_enabled'=>resultPushConfigured(),'public_key'=>resultPushConfigured()?appConfig('VAPID_PUBLIC_KEY'):null]); exit;
    }
    if ($_SERVER['REQUEST_METHOD']!=='POST') financeFail('Method not allowed.',405);
    $input=json_decode(file_get_contents('php://input'),true) ?: [];
    $action=$input['action']??'';
    if ($action==='read') {
        $latest=(int)$pdo->query('SELECT COALESCE(MAX(id),0) FROM result_notifications')->fetchColumn();
        $id=min($latest,max(0,(int)($input['last_id']??0)));
        $sql=$pdo->getAttribute(PDO::ATTR_DRIVER_NAME)==='sqlite'
            ? 'INSERT INTO result_notification_reads(user_phone,last_id) VALUES(?,?) ON CONFLICT(user_phone) DO UPDATE SET last_id=MAX(last_id,excluded.last_id)'
            : 'INSERT INTO result_notification_reads(user_phone,last_id) VALUES(?,?) ON DUPLICATE KEY UPDATE last_id=GREATEST(last_id,VALUES(last_id))';
        $pdo->prepare($sql)->execute([$phone,$id]);
    } elseif ($action==='subscribe' || $action==='unsubscribe') {
        $sub=$input['subscription']??[];$endpoint=$sub['endpoint']??'';
        if (!is_string($endpoint) || !validResultPushEndpoint($endpoint)) financeFail('Unsupported push subscription.',422);
        $hash=hash('sha256',$endpoint);
        if ($action==='unsubscribe') {
            $pdo->prepare('DELETE FROM push_subscriptions WHERE endpoint_hash=? AND user_phone=?')->execute([$hash,$phone]);
        } else {
            if (!resultPushConfigured()) financeFail('Device notifications are not configured yet.',503);
            $key=$sub['keys']['p256dh']??'';$auth=$sub['keys']['auth']??'';
            foreach ([[$key,65],[$auth,16]] as [$value,$length]) {
                if (!is_string($value) || !preg_match('/^[A-Za-z0-9_-]+={0,2}$/D',$value) || strlen(base64_decode(strtr($value,'-_','+/'),true) ?: '')!==$length) financeFail('Invalid push subscription keys.',422);
            }
            $q=$pdo->prepare('SELECT COUNT(*) FROM push_subscriptions WHERE user_phone=?');$q->execute([$phone]);
            $existing=$pdo->prepare('SELECT id FROM push_subscriptions WHERE endpoint_hash=?');$existing->execute([$hash]);
            if ((int)$q->fetchColumn()>=10 && !$existing->fetchColumn()) financeFail('Device limit reached. Disable notifications on an old device first.',429);
            $sql=$pdo->getAttribute(PDO::ATTR_DRIVER_NAME)==='sqlite'
                ? 'INSERT INTO push_subscriptions(user_phone,endpoint_hash,endpoint,public_key,auth_token,created_at) VALUES(?,?,?,?,?,?) ON CONFLICT(endpoint_hash) DO UPDATE SET user_phone=excluded.user_phone,public_key=excluded.public_key,auth_token=excluded.auth_token'
                : 'INSERT INTO push_subscriptions(user_phone,endpoint_hash,endpoint,public_key,auth_token,created_at) VALUES(?,?,?,?,?,?) ON DUPLICATE KEY UPDATE user_phone=VALUES(user_phone),public_key=VALUES(public_key),auth_token=VALUES(auth_token)';
            $pdo->prepare($sql)->execute([$phone,$hash,$endpoint,$key,$auth,time()]);
        }
    } else financeFail('Unknown notification action.',422);
    echo json_encode(['status'=>'success']);
} catch (FinanceError $e) { http_response_code($e->getCode() ?: 422); echo json_encode(['status'=>'error','message'=>$e->getMessage()]);
} catch (Throwable $e) { error_log('Notification API: '.$e->getMessage()); http_response_code(500); echo json_encode(['status'=>'error','message'=>'Notifications are temporarily unavailable.']); }
