<?php
header('Content-Type: application/json');
header('X-Content-Type-Options: nosniff');
require_once 'db.php';

$results = [];

// 1. Try MySQL database first
if ($pdo) {
    try {
        $stmt = $pdo->query("SELECT id, market_name as market, result_date as date, open_panna as openPanna, jodi, close_panna as closePanna, result, 'SAVED IN DATABASE' as status, created_at as declaredAt FROM market_results ORDER BY result_date DESC, id DESC LIMIT 150");
        $results = $stmt->fetchAll();
    } catch (\PDOException $e) { databaseFailure($e); }
}

// 2. Fallback to JSON database file if MySQL has no rows or is unavailable
if (!$pdo) {
    $jsonDbFile = __DIR__ . '/results_db.json';
    if (file_exists($jsonDbFile)) {
        $fileData = json_decode(file_get_contents($jsonDbFile), true);
        if (is_array($fileData)) {
            $results = array_slice($fileData, 0, 150);
        }
    }
}

echo json_encode([
    "status" => "success",
    "total" => count($results),
    "data" => $results
]);
?>
