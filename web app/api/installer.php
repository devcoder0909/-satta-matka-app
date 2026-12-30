<?php
require_once __DIR__ . '/config.php';

function ownerInstallationExists(): bool {
    return is_file(ownerPrivateDirectory() . '/bootstrap.php')
        || (string)appConfig('DB_NAME', '') !== '' || (string)appConfig('ADMIN_PASS', '') !== '';
}

function ownerInstallRequirements(): array {
    $checks = ['PHP 8.2 or newer' => version_compare(PHP_VERSION, '8.2', '>=')];
    foreach (['pdo_mysql', 'mbstring', 'curl', 'openssl', 'json'] as $extension) $checks['PHP ' . $extension] = extension_loaded($extension);
    $checks['Application dependencies installed'] = is_file(dirname(__DIR__) . '/vendor/autoload.php');
    $dir = ownerPrivateDirectory();
    $checks['Private storage writable'] = is_dir($dir) && is_writable($dir);
    return $checks;
}

function ownerVerifyInstallToken(string $token): void {
    $path = ownerPrivateDirectory() . '/setup-token.json';
    $data = is_file($path) ? json_decode(file_get_contents($path), true) : null;
    if (!is_array($data) || ($data['expires_at'] ?? 0) < time() || !is_string($data['hash'] ?? null)
        || strlen($token) !== 64 || !hash_equals($data['hash'], hash('sha256', $token))) {
        throw new RuntimeException('Setup token is invalid or expired. Run the preparation command again.', 403);
    }
}

function ownerPerformInstall(array $input): void {
    if (ownerInstallationExists()) throw new RuntimeException('This installation is already configured. Use the owner console.', 409);
    ownerVerifyInstallToken(is_string($input['setup_token'] ?? null) ? $input['setup_token'] : '');
    if (in_array(false, ownerInstallRequirements(), true)) throw new RuntimeException('Resolve the hosting requirements before installing.', 422);
    foreach (['db_host','db_port','db_name','db_user','db_password','admin_user','admin_password','brand_name','app_url'] as $key) {
        if (!is_string($input[$key] ?? null) || strlen($input[$key]) > 256 || str_contains($input[$key], "\0")) throw new InvalidArgumentException('Check the installation fields.');
    }
    if (!preg_match('/^[a-z0-9._-]{1,200}$/iD', $input['db_host']) || !ctype_digit($input['db_port'])
        || (int)$input['db_port'] < 1 || (int)$input['db_port'] > 65535
        || !preg_match('/^[a-z0-9_$-]{1,64}$/iD', $input['db_name'])) throw new InvalidArgumentException('Check database host, port and name.');
    if (!preg_match('/^[a-z0-9_.-]{3,60}$/iD', $input['admin_user']) || strlen($input['admin_password']) < 12 || strlen($input['admin_password']) > 72) throw new InvalidArgumentException('Use an administrator name of 3 to 60 characters and a password of 12 to 72 characters.');
    $fields = ownerSettingsFields();
    $brand = ownerValidateValue('BRAND_NAME', $input['brand_name'], $fields['BRAND_NAME']);
    $url = ownerValidateValue('APP_URL', rtrim($input['app_url'], '/'), $fields['APP_URL']);
    $dir = ownerPrivateDirectory();
    $lock = fopen($dir . '/install.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX)) throw new RuntimeException('Installer is busy. Retry.', 503);
    try {
        if (ownerInstallationExists()) throw new RuntimeException('This installation is already configured.', 409);
        ownerVerifyInstallToken($input['setup_token']);
        try {
            $pdo = new PDO('mysql:host=' . $input['db_host'] . ';port=' . $input['db_port'] . ';dbname=' . $input['db_name'] . ';charset=utf8mb4', $input['db_user'], $input['db_password'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_TIMEOUT => 5]);
        } catch (PDOException $e) { throw new RuntimeException('Cannot connect to MySQL. Check the database details and privileges.', 422); }
        if ($pdo->query('SHOW TABLES')->fetch()) throw new RuntimeException('Use an empty database. The installer will not overwrite existing tables.', 409);
        try {
            $pdo->exec(file_get_contents(dirname(__DIR__) . '/database/schema.sql'));
            require_once __DIR__ . '/result_notifications.php';
            ensureResultNotifications($pdo);
            // Buyer installations start with no seller markets or external chart links.
            $pdo->exec('DELETE FROM markets');
            $pdo->exec("DELETE FROM system_settings WHERE setting_key = 'homepage_apk_banner'");
            $pdo->prepare('INSERT INTO system_settings(setting_key,setting_value) VALUES(?,?)')->execute(['homepage_apk_banner', json_encode(['enabled'=>false,'banner_html'=>''])]);
        } catch (Throwable $e) { throw new RuntimeException('Database setup failed. Check CREATE/ALTER privileges, then retry with a new empty database; partial tables may remain.', 422); }
        $config = ['DB_HOST'=>$input['db_host'], 'DB_PORT'=>$input['db_port'], 'DB_NAME'=>$input['db_name'], 'DB_USER'=>$input['db_user'], 'DB_PASS'=>$input['db_password'],
            'ADMIN_USER'=>$input['admin_user'], 'ADMIN_CREDENTIAL_FILE'=>$dir . '/admin.json', 'AUTH_STORAGE'=>'database', 'MARKET_STORAGE'=>'database',
            'PAYMENT_DETAILS_KEY'=>base64_encode(random_bytes(32)), 'PAYMENT_UPLOAD_DIR'=>$dir . '/payments'];
        if (!is_dir($dir . '/payments') && !mkdir($dir . '/payments', 0700)) throw new RuntimeException('Cannot create private payment upload storage.', 503);
        ownerAtomicWrite($dir . '/admin.json', json_encode(['hash'=>password_hash($input['admin_password'], PASSWORD_BCRYPT), 'version'=>bin2hex(random_bytes(16))], JSON_THROW_ON_ERROR));
        ownerAtomicWrite($dir . '/settings.json', json_encode(['BRAND_NAME'=>$brand,'BRAND_LOGO_URL'=>'/assets/owner-logo.svg','BRAND_COLOR'=>'#B91C1C','APP_URL'=>$url,'ANDROID_PACKAGE_NAME'=>'','OTP_ENABLED'=>false,'NATIVE_PUSH_ENABLED'=>false,'WEB_PUSH_ENABLED'=>false,'_revision'=>bin2hex(random_bytes(16))], JSON_THROW_ON_ERROR));
        // Bootstrap is the commit marker. Once present, no browser can install again.
        ownerAtomicWrite($dir . '/bootstrap.php', "<?php\nreturn " . var_export($config, true) . ";\n");
        unlink($dir . '/setup-token.json');
    } finally { flock($lock, LOCK_UN); fclose($lock); }
}
