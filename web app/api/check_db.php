<?php
// Diagnostic endpoint to identify Database Connection & Table issues
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate');

require_once __DIR__ . '/config.php';

$localConfigCandidates = [
    dirname(__DIR__) . '/config.local.php',
    __DIR__ . '/config.local.php',
];

$configLoadedFrom = null;
foreach ($localConfigCandidates as $c) {
    if (is_file($c)) {
        $configLoadedFrom = $c;
        break;
    }
}

$host = appConfig('DB_HOST', 'localhost');
$port = (int)appConfig('DB_PORT', 3306);
$db   = appConfig('DB_NAME', '');
$user = appConfig('DB_USER', '');
$pass = appConfig('DB_PASS', '');

$result = [
    'timestamp' => date('Y-m-d H:i:s'),
    'php_version' => PHP_VERSION,
    'config_file_found' => $configLoadedFrom !== null,
    'config_file_path' => $configLoadedFrom,
    'database_settings' => [
        'host' => $host,
        'port' => $port,
        'database_name' => $db,
        'username' => $user,
        'password_is_set' => !empty($pass),
        'password_length' => strlen($pass),
    ],
    'connection_status' => 'pending',
    'connection_error' => null,
    'error_guidance' => null,
    'tables_found' => [],
];

$options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_TIMEOUT            => 5,
];

$pdo = null;
$connectError = null;

// Test 1: Connect via specified host
try {
    $dsn = "mysql:host=$host;port=$port;dbname=$db;charset=utf8mb4";
    $pdo = new PDO($dsn, $user, $pass, $options);
    $result['connection_status'] = 'CONNECTED';
    $result['connected_via'] = "mysql:host=$host";
} catch (\Throwable $e1) {
    $connectError = $e1->getMessage();
    
    // Test 2: If localhost failed, try 127.0.0.1
    if ($host === 'localhost') {
        try {
            $tcpDsn = "mysql:host=127.0.0.1;port=$port;dbname=$db;charset=utf8mb4";
            $pdo = new PDO($tcpDsn, $user, $pass, $options);
            $result['connection_status'] = 'CONNECTED';
            $result['connected_via'] = "mysql:host=127.0.0.1";
            $connectError = null;
        } catch (\Throwable $e2) {
            $connectError = "localhost error: " . $e1->getMessage() . " | 127.0.0.1 error: " . $e2->getMessage();
        }
    }
}

if (!$pdo) {
    $result['connection_status'] = 'FAILED';
    $result['connection_error'] = $connectError;

    // Provide human-friendly guidance based on exact error
    if (str_contains($connectError, '1045') || stripos($connectError, 'Access denied') !== false) {
        $result['error_guidance'] = "ACCESS DENIED: The MySQL username or password does not match Hostinger hPanel. Check your Database User and Password in config.local.php.";
    } elseif (str_contains($connectError, '1049') || stripos($connectError, 'Unknown database') !== false) {
        $result['error_guidance'] = "UNKNOWN DATABASE: The database name '$db' does not exist in Hostinger. Check the exact database name in Hostinger Databases Management.";
    } elseif (str_contains($connectError, '2002') || stripos($connectError, 'Connection refused') !== false || stripos($connectError, 'No such file') !== false) {
        $result['error_guidance'] = "HOST UNREACHABLE: MySQL server is not reachable on $host:$port. Try setting 'DB_HOST' => '127.0.0.1' or verify MySQL is active in Hostinger.";
    } else {
        $result['error_guidance'] = "DATABASE ERROR: " . $connectError;
    }

    echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    exit;
}

// Connected successfully - check tables
try {
    $tables = $pdo->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN);
    $result['tables_found'] = $tables;
    
    if (in_array('users', $tables)) {
        $userCount = $pdo->query("SELECT COUNT(*) FROM users")->fetchColumn();
        $result['users_table'] = [
            'status' => 'EXISTS',
            'total_registered_users' => (int)$userCount,
        ];
    } else {
        $result['users_table'] = [
            'status' => 'MISSING',
            'guidance' => "The 'users' table is missing! Please import database/schema.sql into phpMyAdmin."
        ];
    }
} catch (\Throwable $e) {
    $result['query_error'] = $e->getMessage();
}

echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);

