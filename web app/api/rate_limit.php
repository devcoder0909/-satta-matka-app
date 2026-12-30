<?php
// Shared across PHP workers and sessions. Only hashed identifiers are stored.
function consumeAdminLoginAttempt() { consumeAccessAttempt('admin', 10, 900); }
function consumeAccessAttempt($scope, $limit, $window) {
    $handle = fopen(__DIR__ . '/admin_rate_limits_db.json', 'c+');
    if (!$handle || !flock($handle, LOCK_EX)) {
        http_response_code(503);
        echo json_encode(['success' => false, 'message' => 'Login temporarily unavailable.']);
        exit;
    }
    try {
        $now = time();
        $raw = stream_get_contents($handle);
        $buckets = $raw === '' ? [] : json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
        foreach ($buckets as $key => $bucket) {
            if ($bucket['expires'] <= $now) unset($buckets[$key]);
        }
        $key = hash('sha256', $scope . ':' . ($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
        $bucket = $buckets[$key] ?? ['count' => 0, 'expires' => $now + $window];
        $allowed = $bucket['count'] < $limit;
        if ($allowed) $bucket['count']++;
        $buckets[$key] = $bucket;
        $json = json_encode($buckets, JSON_THROW_ON_ERROR);
        rewind($handle);
        if (fwrite($handle, $json) !== strlen($json) || !ftruncate($handle, strlen($json))) throw new RuntimeException('Rate limit write failed');
        fflush($handle);
    } catch (Throwable $e) {
        http_response_code(503);
        echo json_encode(['success' => false, 'message' => 'Login temporarily unavailable.']);
        exit;
    } finally {
        flock($handle, LOCK_UN);
        fclose($handle);
    }
    if (!$allowed) {
        header('Retry-After: ' . max(1, $bucket['expires'] - $now));
        http_response_code(429);
        echo json_encode(['success' => false, 'message' => 'Too many login attempts. Try again later.']);
        exit;
    }
}
