<?php
// Read-only hosting preflight. Never creates configuration or connects to a database.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once dirname(__DIR__) . '/api/owner_config.php';
$root = dirname(__DIR__);
$checks = [];
$check = static function(string $name, bool $passed, string $detail) use (&$checks): void {
    $checks[] = ['name'=>$name, 'passed'=>$passed, 'detail'=>$detail];
};
$check('PHP version', PHP_VERSION_ID >= 80200, PHP_VERSION . ' (8.2+ required)');
foreach (['pdo_mysql','mbstring','curl','openssl','json'] as $extension) {
    $check('Extension ' . $extension, extension_loaded($extension), 'Required in both CLI and web PHP.');
}
foreach (['vendor/autoload.php','vendor/composer/platform_check.php','database/schema.sql','setup/index.php','.htaccess'] as $file) {
    $check('File ' . $file, is_readable($root . '/' . $file), 'Must be included and readable.');
}
try {
    $private = ownerPrivateDirectory();
    $target = is_dir($private) ? $private : dirname($private);
    $check('Private storage', is_writable($target), 'Outside this app: ' . $private . '. Also verify it is outside every other public document root.');
} catch (Throwable $error) {
    $check('Private storage', false, $error->getMessage());
}
foreach (['api','assets'] as $directory) {
    $check('Writable ' . $directory, is_writable($root . '/' . $directory), 'Web PHP must also have permission; do not use world-writable permissions.');
}
$passed = !in_array(false, array_column($checks, 'passed'), true);
$notes = [
    'This checks CLI only. Verify the website PHP version, extensions and web-server user permissions separately.',
    'Database credentials, empty schema, HTTPS, routing and external provider delivery are checked during setup or acceptance testing.',
    'No database or filesystem changes were made. Run php scripts/prepare-install.php only when ready for a fresh installation.'
];
if (in_array('--json', $argv, true)) {
    echo json_encode(['passed'=>$passed,'checks'=>$checks,'notes'=>$notes], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . PHP_EOL;
} else {
    foreach ($checks as $item) echo ($item['passed'] ? '[PASS] ' : '[FAIL] ') . $item['name'] . ': ' . $item['detail'] . PHP_EOL;
    echo PHP_EOL . implode(PHP_EOL, $notes) . PHP_EOL;
}
exit($passed ? 0 : 1);
