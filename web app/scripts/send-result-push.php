<?php
if (PHP_SAPI!=='cli') {http_response_code(404);exit;}
require_once dirname(__DIR__).'/api/db.php';
require_once dirname(__DIR__).'/api/result_push_worker.php';
if (!$pdo || !resultPushConfigured()) {fwrite(STDERR,"Database or Web Push configuration is missing. See Documentation/index.html (Browser notifications).\n");exit(1);}
require_once dirname(__DIR__).'/vendor/autoload.php';
ensureResultNotifications($pdo);
$push=new Minishlink\WebPush\WebPush(['VAPID'=>['subject'=>appConfig('VAPID_SUBJECT'),'publicKey'=>appConfig('VAPID_PUBLIC_KEY'),'privateKey'=>appConfig('VAPID_PRIVATE_KEY')]],['TTL'=>3600],5,['allow_redirects'=>false]);
$result=deliverResultPush($pdo,static function(array $sub,array $event) use($push):string {
    $subscription=Minishlink\WebPush\Subscription::create(['endpoint'=>$sub['endpoint'],'contentEncoding'=>'aes128gcm','keys'=>['p256dh'=>$sub['public_key'],'auth'=>$sub['auth_token']]]);
    $payload=json_encode(['id'=>(int)$event['id'],'title'=>$event['title'],'body'=>$event['message'],'url'=>$event['kind']==='win'?'/?page=wallet':'/dashboard']);
    $report=$push->sendOneNotification($subscription,$payload);
    return $report->isSuccess()?'sent':($report->isSubscriptionExpired()?'expired':'retry');
},500);
echo json_encode($result).PHP_EOL;
