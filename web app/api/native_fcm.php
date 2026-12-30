<?php
require_once __DIR__.'/config.php';

function nativeFcmCredentials(): array {
    $json = (string)appConfig('FCM_SERVICE_ACCOUNT_JSON', '');
    if ($json !== '') return ownerValidateFirebase($json);
    $configured = trim((string)appConfig('FCM_SERVICE_ACCOUNT_FILE', ''));
    $path = realpath($configured !== '' ? $configured : dirname(__DIR__,2).'/firebase-service-account.json');
    $root = realpath(dirname(__DIR__));
    $normalize = static fn($p) => strtolower(str_replace('\\', '/', $p));
    if (!$path || !$root || !is_file($path) || !is_readable($path)
        || str_starts_with($normalize($path), $normalize($root).'/')) {
        throw new RuntimeException('FCM credentials must be readable outside the public website directory.');
    }
    $value = json_decode(file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
    if (($value['type'] ?? '') !== 'service_account'
        || !preg_match('/^[a-z][a-z0-9-]{4,62}$/D', $value['project_id'] ?? '')
        || !filter_var($value['client_email'] ?? '', FILTER_VALIDATE_EMAIL)
        || empty($value['private_key'])) {
        throw new RuntimeException('Invalid FCM service account configuration.');
    }
    return ownerValidateFirebase(json_encode($value,JSON_THROW_ON_ERROR));
}

function nativeFcmConfigured(): bool {
    if (!appFeatureEnabled('NATIVE_PUSH_ENABLED')) return false;
    if (trim((string)appConfig('ANDROID_PACKAGE_NAME','com.aistudio.matkabooking.uxkpq')) === '') return false;
    try { nativeFcmCredentials(); return function_exists('curl_init') && function_exists('openssl_sign'); }
    catch (Throwable $e) { return false; }
}

// HTTP is injectable for tests; credentials and device tokens never enter logs.
function nativeFcmHttp(string $url, array $headers, string $body): array {
    $curl = curl_init($url);
    curl_setopt_array($curl, [CURLOPT_POST=>true, CURLOPT_POSTFIELDS=>$body,
        CURLOPT_HTTPHEADER=>$headers, CURLOPT_RETURNTRANSFER=>true,
        CURLOPT_CONNECTTIMEOUT=>3, CURLOPT_TIMEOUT=>8, CURLOPT_FOLLOWLOCATION=>false,
        CURLOPT_SSL_VERIFYPEER=>true, CURLOPT_SSL_VERIFYHOST=>2]);
    try {
        $raw = curl_exec($curl);
        if ($raw === false) throw new RuntimeException('FCM transport unavailable.');
        return ['status'=>(int)curl_getinfo($curl,CURLINFO_HTTP_CODE),
            'body'=>json_decode($raw,true) ?: []];
    } finally { curl_close($curl); }
}

function nativeFcmPayload(array $event, string $token): array {
    $win = $event['kind'] === 'win';
    $origin = rtrim((string)appConfig('APP_URL', 'https://matkabooking.online'), '/');
    $url = $origin . ($win ? '/?page=wallet' : '/dashboard');
    return ['message'=>[
        'token'=>$token,
        'notification'=>['title'=>$event['title'], 'body'=>$event['message']],
        'data'=>['event_id'=>(string)$event['id'], 'id'=>(string)$event['id'],
            'type'=>$win ? 'winnings' : 'results', 'url'=>$url, 'target_url'=>$url],
        'android'=>['priority'=>'HIGH', 'ttl'=>'3600s',
            'restricted_package_name'=>(string)appConfig('ANDROID_PACKAGE_NAME','com.aistudio.matkabooking.uxkpq'),
            'notification'=>['channel_id'=>(string)appConfig($win ? 'ANDROID_WIN_CHANNEL' : 'ANDROID_RESULT_CHANNEL',$win ? 'channel_winnings' : 'channel_market_results'),
                'tag'=>'event-'.$event['id'], 'icon'=>(string)appConfig('ANDROID_NOTIFICATION_ICON','ic_notification'),
                'color'=>(string)appConfig('BRAND_COLOR','#D4AF37'), 'sound'=>'default', 'visibility'=>'PRIVATE']]
    ]];
}

function nativeFcmOutcome(array $response): string {
    if ($response['status'] >= 200 && $response['status'] < 300 && !empty($response['body']['name'])) return 'sent';
    foreach ($response['body']['error']['details'] ?? [] as $detail) {
        if (($detail['@type'] ?? '') === 'type.googleapis.com/google.firebase.fcm.v1.FcmError'
            && ($detail['errorCode'] ?? '') === 'UNREGISTERED') return 'expired';
    }
    // A malformed payload or wrong Firebase project is not proof the token expired.
    return in_array($response['status'], [400,403,404], true) ? 'failed' : 'retry';
}

function nativeFcmSender(?callable $http = null, ?array $credentials = null): callable {
    $credentials ??= nativeFcmCredentials();
    $http ??= 'nativeFcmHttp';
    $access = null; $expires = 0;
    return static function(array $device, array $event) use ($credentials,$http,&$access,&$expires): string {
        if (!$access || time() >= $expires) {
            $encode = static fn($v) => rtrim(strtr(base64_encode(json_encode($v,JSON_THROW_ON_ERROR)),'+/','-_'),'=');
            $jwt = $encode(['alg'=>'RS256','typ'=>'JWT']).'.'.$encode([
                'iss'=>$credentials['client_email'], 'scope'=>'https://www.googleapis.com/auth/firebase.messaging',
                'aud'=>'https://oauth2.googleapis.com/token','iat'=>time(),'exp'=>time()+3600]);
            if (!openssl_sign($jwt,$signature,$credentials['private_key'],OPENSSL_ALGO_SHA256)) throw new RuntimeException('FCM signing unavailable.');
            $jwt .= '.'.rtrim(strtr(base64_encode($signature),'+/','-_'),'=');
            $reply = $http('https://oauth2.googleapis.com/token', ['Content-Type: application/x-www-form-urlencoded'],
                http_build_query(['grant_type'=>'urn:ietf:params:oauth:grant-type:jwt-bearer','assertion'=>$jwt]));
            if ($reply['status'] !== 200 || empty($reply['body']['access_token'])) throw new RuntimeException('FCM authentication unavailable.');
            $access = $reply['body']['access_token'];
            $expires = time()+max(1,min(3600,(int)($reply['body']['expires_in'] ?? 3600))-60);
        }
        $reply = $http('https://fcm.googleapis.com/v1/projects/'.$credentials['project_id'].'/messages:send',
            ['Authorization: Bearer '.$access, 'Content-Type: application/json'],
            json_encode(nativeFcmPayload($event,$device['token']),JSON_THROW_ON_ERROR));
        if ($reply['status'] === 401) { $access = null; $expires = 0; }
        return nativeFcmOutcome($reply);
    };
}
