<?php
// Bootstrap helpers deliberately have no database or session dependency.
function ownerPrivateDirectory(): string {
    $root = realpath(dirname(__DIR__));
    $candidate = getenv('APP_OWNER_PRIVATE_DIR') ?: dirname($root) . DIRECTORY_SEPARATOR . basename($root) . '-private';
    $parent = realpath(dirname($candidate));
    $resolved = realpath($candidate);
    $path = $resolved ?: ($parent ? $parent . DIRECTORY_SEPARATOR . basename($candidate) : '');
    $normalize = static fn(string $value): string => strtolower(str_replace('\\', '/', $value));
    if ($path === '' || $normalize($path) === $normalize($root)
        || str_starts_with($normalize($path), $normalize($root) . '/')) {
        throw new RuntimeException('Owner storage must be outside the website directory.', 503);
    }
    return $path;
}

function ownerReadSettings(): array {
    $path = ownerPrivateDirectory() . '/settings.json';
    if (!is_file($path)) return [];
    $settings = json_decode(file_get_contents($path), true, 32, JSON_THROW_ON_ERROR);
    if (!is_array($settings) || array_is_list($settings)) throw new RuntimeException('Owner settings are invalid.', 503);
    return $settings;
}

function ownerAtomicWrite(string $path, string $content): void {
    $temp = tempnam(dirname($path), '.owner-');
    if ($temp === false) throw new RuntimeException('Private storage is not writable.', 503);
    try {
        chmod($temp, 0600);
        if (file_put_contents($temp, $content, LOCK_EX) !== strlen($content) || !rename($temp, $path)) {
            throw new RuntimeException('Unable to save private settings.', 503);
        }
        chmod($path, 0600);
    } finally {
        if (is_file($temp)) unlink($temp);
    }
}

function appFeatureEnabled(string $key, bool $default = true): bool {
    return filter_var(appConfig($key, $default), FILTER_VALIDATE_BOOLEAN);
}

function ownerSettingsFields(): array {
    return [
        'BRAND_NAME' => ['label' => 'Business name', 'type' => 'text', 'default' => 'CARLO 567'],
        'BRAND_LOGO_URL' => ['label' => 'Logo URL', 'type' => 'asset', 'default' => '/assets/logo.jpg'],
        'BRAND_COLOR' => ['label' => 'Brand colour', 'type' => 'color', 'default' => '#B91C1C'],
        'APP_URL' => ['label' => 'Website address', 'type' => 'url', 'default' => ''],
        'ACTIVITY_PAUSED' => ['label' => 'Pause new customer activity', 'type' => 'boolean', 'default' => false],
        'ACTIVITY_PAUSE_MESSAGE' => ['label' => 'Customer pause message', 'type' => 'text', 'default' => 'New activity is temporarily paused. Your account and history remain available.'],
        'OTP_ENABLED' => ['label' => 'Require OTP for signup', 'type' => 'boolean', 'default' => true],
        'MSG91_WIDGET_ID' => ['label' => 'MSG91 widget ID', 'type' => 'text', 'default' => ''],
        'MSG91_TOKEN_AUTH' => ['label' => 'MSG91 widget token (browser credential)', 'type' => 'secret', 'default' => ''],
        'MSG91_AUTHKEY' => ['label' => 'MSG91 server auth key', 'type' => 'secret', 'default' => ''],
        'NATIVE_PUSH_ENABLED' => ['label' => 'Enable Android Firebase push', 'type' => 'boolean', 'default' => true],
        'FCM_SERVICE_ACCOUNT_JSON' => ['label' => 'Firebase service-account JSON', 'type' => 'firebase', 'default' => ''],
        'ANDROID_PACKAGE_NAME' => ['label' => 'Android package name', 'type' => 'package', 'default' => 'com.aistudio.matkabooking.uxkpq'],
        'ANDROID_RESULT_CHANNEL' => ['label' => 'Result notification channel ID', 'type' => 'channel', 'default' => 'channel_market_results'],
        'ANDROID_WIN_CHANNEL' => ['label' => 'Win notification channel ID', 'type' => 'channel', 'default' => 'channel_winnings'],
        'ANDROID_NOTIFICATION_ICON' => ['label' => 'Android small icon resource', 'type' => 'channel', 'default' => 'ic_notification'],
        'WEB_PUSH_ENABLED' => ['label' => 'Enable browser push', 'type' => 'boolean', 'default' => true],
        'VAPID_PUBLIC_KEY' => ['label' => 'Web push public key', 'type' => 'text', 'default' => ''],
        'VAPID_PRIVATE_KEY' => ['label' => 'Web push private key', 'type' => 'secret', 'default' => ''],
        'VAPID_SUBJECT' => ['label' => 'Web push contact (https:// or mailto:)', 'type' => 'contact', 'default' => ''],
    ];
}

function ownerValidateValue(string $key, mixed $value, array $field): mixed {
    if ($field['type'] === 'boolean') {
        if (!is_bool($value)) throw new InvalidArgumentException($field['label'] . ' must be on or off.');
        return $value;
    }
    if (!is_string($value) || strlen($value) > ($field['type'] === 'firebase' ? 20000 : 2048)) {
        throw new InvalidArgumentException('Invalid ' . $field['label'] . '.');
    }
    $value = trim($value);
    if (preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', $value)) throw new InvalidArgumentException('Invalid characters in ' . $field['label'] . '.');
    if ($key === 'BRAND_NAME' && ($value === '' || mb_strlen($value) > 80)) throw new InvalidArgumentException('Business name must contain 1 to 80 characters.');
    if ($key === 'ACTIVITY_PAUSE_MESSAGE' && ($value === '' || mb_strlen($value)>180)) throw new InvalidArgumentException('Use a customer pause message of 1 to 180 characters.');
    if ($field['type'] === 'color' && !preg_match('/^#[0-9a-f]{6}$/iD', $value)) throw new InvalidArgumentException('Choose a valid brand colour.');
    if ($field['type'] === 'url' && !ownerValidHttpsUrl($value)) throw new InvalidArgumentException('Website address must use HTTPS without a path, query or credentials.');
    if ($field['type'] === 'asset' && (!preg_match('#^/(?!/)[a-z0-9/_\-.]+\.(png|jpg|jpeg|webp|svg)$#iD', $value) || str_contains($value, '..'))) throw new InvalidArgumentException('Use a local image path, such as /assets/owner-logo.svg.');
    if ($field['type'] === 'contact' && $value !== '' && !filter_var($value, FILTER_VALIDATE_URL)
        && !(str_starts_with($value, 'mailto:') && filter_var(substr($value, 7), FILTER_VALIDATE_EMAIL))) throw new InvalidArgumentException('Enter a valid push contact.');
    if ($field['type'] === 'contact' && $value !== '' && !str_starts_with($value, 'https://') && !str_starts_with($value, 'mailto:')) throw new InvalidArgumentException('Push contact must use HTTPS or mailto.');
    if ($field['type'] === 'firebase' && $value !== '') ownerValidateFirebase($value);
    if ($field['type'] === 'package' && $value !== '' && !preg_match('/^[a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z][a-zA-Z0-9_]*)+$/D',$value)) throw new InvalidArgumentException('Enter the Android application package from your app build.');
    if ($field['type'] === 'channel' && !preg_match('/^[a-zA-Z0-9_.-]{1,100}$/D',$value)) throw new InvalidArgumentException('Enter a valid Android channel or icon resource identifier.');
    if (in_array($key, ['VAPID_PUBLIC_KEY','VAPID_PRIVATE_KEY'], true) && $value !== '') {
        $decoded = preg_match('/^[a-z0-9_-]+={0,2}$/iD', $value) ? base64_decode(strtr($value, '-_', '+/'), true) : false;
        if ($decoded === false || strlen($decoded) !== ($key === 'VAPID_PUBLIC_KEY' ? 65 : 32)) throw new InvalidArgumentException('Invalid web push key. Use a matching VAPID key pair.');
    }
    return $value;
}

function ownerValidHttpsUrl(string $value): bool {
    $url = parse_url($value);
    return filter_var($value, FILTER_VALIDATE_URL) && $url && ($url['scheme'] ?? '') === 'https'
        && !isset($url['user']) && !isset($url['pass'])
        && !isset($url['query']) && !isset($url['fragment']) && in_array($url['path'] ?? '', ['', '/'], true);
}

function ownerValidateFirebase(string $json): array {
    try { $data = json_decode($json, true, 16, JSON_THROW_ON_ERROR); }
    catch (JsonException $e) { throw new InvalidArgumentException('Firebase service account must be valid JSON.'); }
    if (!is_array($data) || ($data['type'] ?? '') !== 'service_account'
        || !is_string($data['project_id'] ?? null) || !preg_match('/^[a-z][a-z0-9-]{4,62}$/D', $data['project_id'])
        || !is_string($data['client_email'] ?? null) || !filter_var($data['client_email'], FILTER_VALIDATE_EMAIL)
        || !is_string($data['private_key'] ?? null) || !openssl_pkey_get_private($data['private_key'])) {
        throw new InvalidArgumentException('Use a Firebase service-account JSON with a valid private key, project ID and email.');
    }
    $key = openssl_pkey_get_details(openssl_pkey_get_private($data['private_key']));
    if (!$key || $key['type'] !== OPENSSL_KEYTYPE_RSA || $key['bits'] < 2048) throw new InvalidArgumentException('Firebase service accounts require an RSA private key of at least 2048 bits.');
    return $data;
}

function ownerSaveSettings(array $changes, string $revision): string {
    $dir = ownerPrivateDirectory();
    if (!is_dir($dir) && !mkdir($dir, 0700)) throw new RuntimeException('Private storage is not writable.', 503);
    $lock = fopen($dir . '/settings.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX)) throw new RuntimeException('Settings are busy. Retry.', 503);
    try {
        $settings = ownerReadSettings();
        if (!hash_equals((string)($settings['_revision'] ?? ''), $revision)) throw new RuntimeException('Settings changed in another window. Reload before saving.', 409);
        $fields = ownerSettingsFields();
        foreach ($changes as $key => $value) {
            if (!isset($fields[$key])) throw new InvalidArgumentException('Unknown setting.');
            if (getenv($key) !== false) throw new InvalidArgumentException($fields[$key]['label'] . ' is managed by the hosting environment.');
            // Empty secret fields preserve saved values. Null explicitly clears a secret.
            $secret = in_array($fields[$key]['type'], ['secret', 'firebase'], true);
            if ($secret && $value === '') continue;
            $settings[$key] = ownerValidateValue($key, $secret && $value === null ? '' : $value, $fields[$key]);
        }
        ownerValidateIntegrations($settings,$changes);
        $settings['_revision'] = bin2hex(random_bytes(16));
        ownerAtomicWrite($dir . '/settings.json', json_encode($settings, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
        return $settings['_revision'];
    } finally { flock($lock, LOCK_UN); fclose($lock); }
}

function ownerValidateIntegrations(array $settings, array $changes): void {
    $value = static fn(string $key, mixed $default=''): mixed => getenv($key) !== false ? getenv($key) : ($settings[$key] ?? appConfig($key,$default));
    $groups = [
        'OTP_ENABLED'=>['MSG91_WIDGET_ID','MSG91_TOKEN_AUTH','MSG91_AUTHKEY'],
        'NATIVE_PUSH_ENABLED'=>['FCM_SERVICE_ACCOUNT_JSON','ANDROID_PACKAGE_NAME','ANDROID_RESULT_CHANNEL','ANDROID_WIN_CHANNEL','ANDROID_NOTIFICATION_ICON'],
        'WEB_PUSH_ENABLED'=>['VAPID_PUBLIC_KEY','VAPID_PRIVATE_KEY','VAPID_SUBJECT'],
    ];
    foreach ($groups as $flag=>$credentials) {
        if (!array_intersect(array_keys($changes),array_merge([$flag],$credentials)) || !filter_var($value($flag,true),FILTER_VALIDATE_BOOLEAN)) continue;
        if ($flag === 'NATIVE_PUSH_ENABLED') {
            if (trim((string)$value('ANDROID_PACKAGE_NAME','com.aistudio.matkabooking.uxkpq')) === '') throw new InvalidArgumentException('Set the Android package name from your APK before enabling Android push.');
            if ((string)$value('FCM_SERVICE_ACCOUNT_JSON') !== '') ownerValidateFirebase((string)$value('FCM_SERVICE_ACCOUNT_JSON'));
            else {
                require_once __DIR__ . '/native_fcm.php';
                try { nativeFcmCredentials(); } catch (Throwable $e) { throw new InvalidArgumentException('Import a valid Firebase service account before enabling Android push.'); }
            }
            continue;
        }
        foreach ($credentials as $key) if (trim((string)$value($key)) === '') throw new InvalidArgumentException('Complete the ' . ($flag === 'OTP_ENABLED' ? 'MSG91' : 'browser push') . ' credentials before enabling this service.');
        if ($flag === 'WEB_PUSH_ENABLED') ownerValidateWebPushPair((string)$value('VAPID_PUBLIC_KEY'),(string)$value('VAPID_PRIVATE_KEY'));
    }
}

function ownerValidateWebPushPair(string $public, string $private): void {
    $publicBytes = base64_decode(strtr($public,'-_','+/'),true);
    $privateBytes = base64_decode(strtr($private,'-_','+/'),true);
    if ($publicBytes === false || strlen($publicBytes) !== 65 || $privateBytes === false || strlen($privateBytes) !== 32) throw new InvalidArgumentException('Use a valid matching web push key pair.');
    // A SEC1 P-256 key without a public point lets OpenSSL derive it from the scalar.
    $der = hex2bin('30310201010420') . $privateBytes . hex2bin('a00a06082a8648ce3d030107');
    $pem = "-----BEGIN EC PRIVATE KEY-----\n" . chunk_split(base64_encode($der),64,"\n") . "-----END EC PRIVATE KEY-----\n";
    $key = openssl_pkey_get_private($pem);
    $details = $key ? openssl_pkey_get_details($key) : false;
    $ec = $details['ec'] ?? [];
    if (!isset($ec['x'],$ec['y']) || !hash_equals($publicBytes,"\x04" . str_pad($ec['x'],32,"\0",STR_PAD_LEFT) . str_pad($ec['y'],32,"\0",STR_PAD_LEFT))) throw new InvalidArgumentException('The web push public and private keys do not match.');
}
