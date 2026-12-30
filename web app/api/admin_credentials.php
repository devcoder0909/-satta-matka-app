<?php
require_once __DIR__ . '/config.php';

function adminCredentialPath(): string {
    $path = (string)appConfig('ADMIN_CREDENTIAL_FILE', dirname(__DIR__, 2) . '/matkabooking-admin.json');
    $dir = realpath(dirname($path));
    $root = str_replace('\\', '/', realpath(dirname(__DIR__)));
    $normalized = $dir === false ? '' : str_replace('\\', '/', $dir);
    if ($dir === false || strcasecmp($normalized, $root) === 0 || str_starts_with(strtolower($normalized), strtolower($root) . '/')) {
        throw new RuntimeException('Private admin storage is unavailable.', 503);
    }
    return $dir . DIRECTORY_SEPARATOR . basename($path);
}

function adminCredential(): array {
    $path = adminCredentialPath();
    if (!is_file($path)) return ['hash' => '', 'version' => 'initial'];
    $value = json_decode(file_get_contents($path), true);
    if (!is_array($value) || !is_string($value['hash'] ?? null) || !password_get_info($value['hash'])['algo'] || !is_string($value['version'] ?? null)) {
        throw new RuntimeException('Private admin storage is unavailable.', 503);
    }
    return $value;
}

function verifyAdminPassword(string $password, array $credential): bool {
    if ($credential['hash'] !== '') return password_verify($password, $credential['hash']);
    $initial = (string)appConfig('ADMIN_PASS', '');
    return $initial !== '' && hash_equals($initial, $password);
}

function changeAdminPassword(string $current, string $password): string {
    $path = adminCredentialPath();
    $lock = fopen($path . '.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX)) throw new RuntimeException('Password update is unavailable.', 503);
    $temp = null;
    try {
        if (!verifyAdminPassword($current, adminCredential())) throw new RuntimeException('Current password is incorrect.', 401);
        if ($current === $password) throw new RuntimeException('Choose a different password.', 400);
        $version = bin2hex(random_bytes(16));
        $json = json_encode(['hash' => password_hash($password, PASSWORD_BCRYPT), 'version' => $version], JSON_THROW_ON_ERROR);
        $temp = tempnam(dirname($path), '.admin-');
        if ($temp === false || file_put_contents($temp, $json) !== strlen($json) || !rename($temp, $path)) {
            throw new RuntimeException('Password update is unavailable.', 503);
        }
        @chmod($path, 0600);
        return $version;
    } finally {
        if ($temp && is_file($temp)) unlink($temp);
        flock($lock, LOCK_UN);
        fclose($lock);
    }
}
