<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private');
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/audit_helper.php';
requireAdminAuth();
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') { header('Allow: GET'); http_response_code(405); echo json_encode(['status'=>'error','message'=>'GET required.']); exit; }
define('ALLOW_DB_UNAVAILABLE_FOR_DIAGNOSTICS', true);
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/native_fcm.php';
require_once __DIR__ . '/result_notifications.php';
try {
$checks = [];
$add = static function(string $label, bool $ready, string $detail) use (&$checks): void { $checks[] = ['label'=>$label,'state'=>$ready ? 'ready' : 'attention','detail'=>$detail]; };
$add('Database connection', $pdo instanceof PDO, $pdo ? 'Connected to the configured application database.' : 'Check private database credentials and hosting access.');
$hasTables = static function(array $tables) use ($pdo): bool {
    if (!$pdo) return false;
    try { $pdo->query('SELECT 1 FROM ' . implode(',', $tables) . ' WHERE 1=0'); return true; }
    catch (Throwable $e) { return false; }
};
$schema = $hasTables(['users','markets','system_settings','transactions','credit_ledger','announcements','result_notifications','result_notification_reads','notification_recipients','native_push_devices','native_push_jobs','push_subscriptions','result_push_jobs']);
$inApp = $schema || $hasTables(['users','announcements','result_notifications','result_notification_reads','notification_recipients']);
$add('Application & notification tables', $schema, $schema ? 'Core tables are available.' : 'Complete installation or initialise notification tables from the Android status page.');
$add('Alerts inside the app', $inApp, $inApp ? 'Included with the application. No SMS, Firebase or push worker is needed to read in-app alerts.' : 'Complete the application and notification table setup first.');
$add('Private configuration storage', is_dir(ownerPrivateDirectory()) && is_writable(ownerPrivateDirectory()), 'Private settings must remain outside the public website and writable by PHP.');
$logoDir = dirname(__DIR__) . '/assets/branding';
$add('Logo uploads', is_writable(is_dir($logoDir) ? $logoDir : dirname($logoDir)), 'PNG, JPG and WebP uploads use assets/branding.');
$add('Website address', ownerValidHttpsUrl((string)appConfig('APP_URL', '')), 'Use this installation’s canonical HTTPS origin.');
$add('Web push dependencies', is_file(dirname(__DIR__) . '/vendor/autoload.php'), 'The release includes the required Composer dependencies.');
$integrations = [];
$otpReady = trim((string)appConfig('MSG91_WIDGET_ID')) !== '' && trim((string)appConfig('MSG91_TOKEN_AUTH')) !== '' && trim((string)appConfig('MSG91_AUTHKEY')) !== '';
foreach (['otp'=>['OTP_ENABLED',$otpReady], 'firebase'=>['NATIVE_PUSH_ENABLED',nativeFcmConfigured()], 'web_push'=>['WEB_PUSH_ENABLED',resultPushConfigured()]] as $name=>[$flag,$ready]) {
    $integrations[$name] = ['state'=>!appFeatureEnabled($flag) ? 'disabled' : ($ready ? 'configured' : 'attention'), 'detail'=>!appFeatureEnabled($flag) ? 'Optional service is switched off.' : ($ready ? 'Local configuration is present; real delivery still needs testing.' : 'Required credentials or dependencies are missing or invalid.')];
}
$queues = ['android'=>[], 'browser'=>[]];
$devices = ['android'=>0,'browser'=>0];
if ($pdo && $schema) {
    $devices['android'] = (int)$pdo->query('SELECT COUNT(*) FROM native_push_devices')->fetchColumn();
    $devices['browser'] = (int)$pdo->query('SELECT COUNT(*) FROM push_subscriptions')->fetchColumn();
    foreach (['android'=>'native_push_jobs','browser'=>'result_push_jobs'] as $channel=>$table) $queues[$channel] = array_map('intval',$pdo->query('SELECT status,COUNT(*) AS total FROM ' . $table . ' GROUP BY status')->fetchAll(PDO::FETCH_KEY_PAIR));
}
$commands = [];
foreach (['android'=>'send-native-push.php','browser'=>'send-result-push.php'] as $channel=>$file) {
    $path = realpath(dirname(__DIR__) . '/scripts/' . $file);
    $commands[$channel] = $path ? '/usr/bin/php ' . escapeshellarg($path) : null;
}
echo json_encode(['status'=>'success','checks'=>$checks,'integrations'=>$integrations,'devices'=>$devices,'queues'=>$queues,'cron_commands'=>$commands,'cron_verified'=>false], JSON_THROW_ON_ERROR);
} catch (Throwable $e) {
    http_response_code(503);
    echo json_encode(['status'=>'error','message'=>'Setup checks are temporarily unavailable. Check database access and private storage permissions.']);
}
