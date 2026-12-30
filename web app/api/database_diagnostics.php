<?php
function databaseDiagnostics($pdo, $error): array {
    $result = [
        'pdo_mysql' => extension_loaded('pdo_mysql'),
        'local_config_present' => is_file(dirname(__DIR__) . '/config.local.php') || is_file(__DIR__ . '/config.local.php'),
        'environment_overrides' => getenv('DB_NAME') !== false || getenv('DB_USER') !== false || getenv('DB_PASS') !== false,
        'database_name_configured' => appConfig('DB_NAME', '') !== '',
        'database_user_configured' => appConfig('DB_USER', '') !== '',
        'connected' => (bool)$pdo,
        'required_account_columns' => false,
    ];
    if ($pdo) {
        try {
            $pdo->query('SELECT user_id, full_name, mobile, password_hash, wallet_balance, status, failed_login_attempts, last_failed_login FROM users LIMIT 0');
            $result['required_account_columns'] = true;
        } catch (PDOException $e) {
            $result['failure'] = 'account_schema_mismatch';
            $result['next_step'] = 'Check that the current SQL was imported into the selected database.';
        }
        return $result;
    }
    $code = $error instanceof PDOException ? (int)($error->errorInfo[1] ?? 0) : 0;
    if (!$code && $error instanceof PDOException && preg_match('/\[(1044|1045|1049|2002|2003|2005)\]/', $error->getMessage(), $m)) $code = (int)$m[1];
    if (!$result['pdo_mysql']) {
        $result['failure'] = 'pdo_mysql_extension_missing';
        $result['next_step'] = 'Enable pdo_mysql in hosting PHP configuration.';
    } elseif (!$result['database_name_configured'] || !$result['database_user_configured']) {
        $result['failure'] = 'database_configuration_missing';
        $result['next_step'] = 'Upload the private config.local.php beside index.php and check environment overrides.';
    } elseif (in_array($code, [1044,1045], true)) {
        $result['failure'] = 'database_authentication_failed';
        $result['next_step'] = 'Match the database user, password and permissions to hosting settings.';
    } elseif ($code === 1049) {
        $result['failure'] = 'database_name_not_found';
        $result['next_step'] = 'Match DB_NAME to the full database name shown in hosting.';
    } elseif (in_array($code, [2002,2003,2005], true)) {
        $result['failure'] = 'database_host_unreachable';
        $result['next_step'] = 'Check DB_HOST, DB_PORT and the hosting MySQL service.';
    } else {
        $result['failure'] = 'database_connection_failed';
        $result['next_step'] = 'Check the hosting PHP error log and MySQL service.';
    }
    return $result;
}
