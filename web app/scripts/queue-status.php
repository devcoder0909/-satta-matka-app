<?php
// Read-only operational probe; never expose queue details over HTTP.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once dirname(__DIR__) . '/api/db.php';
try {
    if (!$pdo) throw new RuntimeException('Database unavailable');
    $q = $pdo->prepare("SELECT status, COUNT(*) AS total, SUM(CASE WHEN available_at<=? THEN 1 ELSE 0 END) AS due FROM result_push_jobs GROUP BY status");
    $q->execute([time()]);
    $queues = [];
    $attention = false;
    foreach ($q as $row) {
        $queues[$row['status']] = ['total' => (int)$row['total'], 'due' => (int)$row['due']];
        if ($row['status'] === 'failed' || ($row['status'] === 'sending' && $row['due'] > 0)) $attention = true;
    }
    echo json_encode(['status' => $attention ? 'attention' : 'ok', 'queues' => $queues], JSON_THROW_ON_ERROR) . PHP_EOL;
    exit($attention ? 2 : 0);
} catch (Throwable $e) {
    fwrite(STDERR, "Queue status unavailable. Check database connectivity and run notification setup.\n");
    exit(1);
}
