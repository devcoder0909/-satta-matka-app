<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/audit_helper.php';
$admin = requireAdminAuth();
$_SESSION['owner_csrf'] ??= bin2hex(random_bytes(32));
try {
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if ($method === 'GET') {
        $values = [];
        foreach (ownerSettingsFields() as $key => $field) {
            $value = appConfig($key, $field['default']);
            $secret = in_array($field['type'], ['secret', 'firebase'], true);
            $values[$key] = $field + ['value' => $secret ? '' : ($field['type'] === 'boolean' ? appFeatureEnabled($key, $field['default']) : $value),
                'configured' => $value !== '', 'locked' => getenv($key) !== false];
        }
        require_once __DIR__ . '/native_fcm.php';
        require_once __DIR__ . '/result_notifications.php';
        echo json_encode(['status' => 'success', 'fields' => $values, 'csrf' => $_SESSION['owner_csrf'],
            'revision' => (string)appConfig('_revision', ''), 'integrations' => [
                'otp' => !appFeatureEnabled('OTP_ENABLED') ? 'Disabled' : (appConfig('MSG91_AUTHKEY') && appConfig('MSG91_WIDGET_ID') && appConfig('MSG91_TOKEN_AUTH') ? 'Configured; verify signup on a phone' : 'Needs setup'),
                'firebase' => !appFeatureEnabled('NATIVE_PUSH_ENABLED') ? 'Disabled' : (nativeFcmConfigured() ? 'Credentials valid; delivery not verified' : 'Needs setup'),
                'web_push' => !appFeatureEnabled('WEB_PUSH_ENABLED') ? 'Disabled' : (resultPushConfigured() ? 'Configured; delivery not verified' : 'Needs setup'),
            ]], JSON_THROW_ON_ERROR);
        exit;
    }
    if ($method !== 'POST') { header('Allow: GET, POST'); throw new RuntimeException('Method not allowed.', 405); }
    if (!hash_equals($_SESSION['owner_csrf'], (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? ''))) throw new RuntimeException('Reload this page before saving.', 403);
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    if ($origin !== '' && $origin !== $scheme . '://' . ($_SERVER['HTTP_HOST'] ?? '')) throw new RuntimeException('Request origin rejected.', 403);
    $multipart = str_starts_with(strtolower($_SERVER['CONTENT_TYPE'] ?? ''), 'multipart/form-data');
    if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > ($multipart ? 3 * 1024 * 1024 : 50000)) throw new RuntimeException('Settings payload is too large.', 413);
    $input = $multipart ? $_POST : json_decode(file_get_contents('php://input'), true, 32, JSON_THROW_ON_ERROR);
    if ($multipart && is_string($input['settings'] ?? null)) $input['settings'] = json_decode($input['settings'], true, 32, JSON_THROW_ON_ERROR);
    if (!is_array($input) || !is_array($input['settings'] ?? null) || !is_string($input['password'] ?? null) || !is_string($input['revision'] ?? null)) throw new InvalidArgumentException('Invalid settings request.');
    require_once __DIR__ . '/rate_limit.php';
    consumeAccessAttempt('owner-settings', 10, 900);
    if (!verifyAdminPassword($input['password'], adminCredential())) throw new RuntimeException('Administrator password is incorrect.', 401);
    $action = $input['action'] ?? 'save';
    if (!in_array($action, ['save', 'generate_web_push', 'queue_notification_test'], true)) throw new InvalidArgumentException('Unknown configuration action.');
    if ($action === 'queue_notification_test') {
        if (!hash_equals((string)appConfig('_revision',''), $input['revision'])) throw new RuntimeException('Settings changed. Reload before testing.', 409);
        require_once __DIR__ . '/db.php';
        if (!$pdo) throw new RuntimeException('Database unavailable.',503);
        require_once __DIR__ . '/owner_notification_test.php';
        $result = ownerQueueNotificationTest($pdo,$input);
        logAdminAudit($pdo,$admin,'OWNER_NOTIFICATION_TEST','notification',$result['event_id']);
        echo json_encode(['status'=>'success','message'=>'Test queued for the selected account. Run the scheduled worker and confirm receipt on the device.','test'=>$result]);
        exit;
    }
    if ($action === 'generate_web_push') {
        if (appConfig('VAPID_PUBLIC_KEY', '') !== '' || appConfig('VAPID_PRIVATE_KEY', '') !== '') throw new RuntimeException('Web push keys already exist. Remove the saved pair first if you intend to replace it.', 409);
        require_once dirname(__DIR__) . '/vendor/autoload.php';
        $keys = Minishlink\WebPush\VAPID::createVapidKeys();
        $input['settings'] = ['VAPID_PUBLIC_KEY'=>$keys['publicKey'], 'VAPID_PRIVATE_KEY'=>$keys['privateKey']];
        // The saved website is a valid push contact; owners can override it later.
        $origin = (string)appConfig('APP_URL', '');
        if (getenv('VAPID_SUBJECT') === false && (string)appConfig('VAPID_SUBJECT', '') === '' && ownerValidHttpsUrl($origin)) $input['settings']['VAPID_SUBJECT'] = $origin;
    }
    $logo = null;
    try {
        if ($multipart && isset($_FILES['logo_file']) && ($_FILES['logo_file']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            if ($action !== 'save') throw new InvalidArgumentException('Save logo uploads separately from key generation.');
            if (getenv('BRAND_LOGO_URL') !== false) throw new InvalidArgumentException('The logo is managed by your hosting environment.');
            require_once __DIR__ . '/owner_logo.php';
            $logo = ownerStoreLogo($_FILES['logo_file']);
            $input['settings']['BRAND_LOGO_URL'] = $logo['url'];
        }
        $revision = ownerSaveSettings($input['settings'], $input['revision']);
    } catch (Throwable $e) {
        if ($logo && is_file($logo['path'])) unlink($logo['path']);
        throw $e;
    }
    // Only field names enter the audit trail, never credentials or values.
    if (!defined('ALLOW_DB_UNAVAILABLE_FOR_DIAGNOSTICS')) define('ALLOW_DB_UNAVAILABLE_FOR_DIAGNOSTICS',true);
    require_once __DIR__ . '/db.php';
    logAdminAudit($pdo, $admin, 'OWNER_SETTINGS_UPDATE', 'configuration', implode(', ', array_keys($input['settings'])));
    $response = ['status' => 'success', 'revision' => $revision, 'message' => 'Settings saved.'];
    if ($action === 'generate_web_push') {
        $response['web_push'] = ['public_key'=>$input['settings']['VAPID_PUBLIC_KEY'],'private_key_configured'=>true,'contact'=>$input['settings']['VAPID_SUBJECT']??(string)appConfig('VAPID_SUBJECT','')];
    }
    echo json_encode($response, JSON_THROW_ON_ERROR);
} catch (Throwable $e) {
    $code = $e instanceof InvalidArgumentException || $e instanceof JsonException ? 422 : (in_array($e->getCode(), [401, 403, 405, 409, 413, 429, 503], true) ? $e->getCode() : 503);
    http_response_code($code);
    echo json_encode(['status' => 'error', 'message' => $code === 503 ? 'Configuration is unavailable. Check private storage and database access.' : $e->getMessage()]);
}
