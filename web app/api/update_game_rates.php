<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('Expires: 0');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once 'db.php';
require_once 'audit_helper.php';
require_once __DIR__ . '/game_rates.php';

$jsonRatesFile = __DIR__ . '/game_rates.json';

// GET: Return saved rates
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $rates = null;
    if ($pdo) {
        try {
            $stmt = $pdo->query("SELECT setting_value FROM system_settings WHERE setting_key = 'game_win_rates' LIMIT 1");
            $val = $stmt->fetchColumn();
            if ($val) $rates = json_decode($val, true);
        } catch (\PDOException $e) { databaseFailure($e); }
    }

    if (!$pdo && !$rates && file_exists($jsonRatesFile)) {
        $rates = json_decode(file_get_contents($jsonRatesFile), true);
    }

    if (!$rates) {
        $rates = [
            "sd" => "10 ka 95",
            "jd" => "10 ka 950",
            "rb" => "10 ka 950",
            "sp" => "10 ka 1450",
            "dp" => "10 ka 2900",
            "tp" => "10 ka 7000",
            "hs" => "10 ka 10000",
            "fs" => "10 ka 100000"
        ];
    }

    echo json_encode(["status" => "success", "rates" => $rates]);
    exit;
}

// POST: Save rates (ROLE PROTECTED)
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { header('Allow: GET, POST, OPTIONS'); http_response_code(405); echo json_encode(['status'=>'error','message'=>'Method not allowed.']); exit; }
$adminUser = requireAdminAuth();

$input = json_decode(file_get_contents('php://input'), true);
if (!$input) {
    $input = $_POST;
}

if (!$input || !is_array($input)) {
    echo json_encode(["status" => "error", "message" => "No rate data provided"]);
    exit;
}

$allowedKeys = ['sd', 'jd', 'rb', 'sp', 'dp', 'tp', 'hs', 'fs'];
$cleanRates = [];
foreach ($allowedKeys as $k) {
    if (isset($input[$k])) {
        try { parseGameRate($input[$k]); }
        catch (InvalidArgumentException $e) {
            http_response_code(422);
            echo json_encode(['status'=>'error', 'message'=>$e->getMessage()]); exit;
        }
        $cleanRates[$k] = trim($input[$k]);
    }
}

if (empty($cleanRates)) {
    echo json_encode(["status" => "error", "message" => "No valid rate data provided"]);
    exit;
}

if ($pdo) {
    try {
        $pdo->beginTransaction();
        $pdo->exec("INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES ('game_win_rates', '{}')");
        $current = $pdo->query("SELECT setting_value FROM system_settings WHERE setting_key = 'game_win_rates' FOR UPDATE")->fetchColumn();
        $saved = json_decode($current, true, 512, JSON_THROW_ON_ERROR);
        if (!is_array($saved)) throw new RuntimeException('Invalid saved rates.');
        $cleanRates = array_replace(defaultGameRates(), array_intersect_key($saved, defaultGameRates()), $cleanRates);
        foreach ($cleanRates as $rate) parseGameRate($rate);
        $stmt = $pdo->prepare("INSERT INTO system_settings (setting_key, setting_value) 
                               VALUES ('game_win_rates', :rates) 
                               ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)");
        $stmt->execute([':rates' => json_encode($cleanRates)]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        databaseFailure($e);
    }
}

if (!$pdo && file_put_contents($jsonRatesFile, json_encode($cleanRates), LOCK_EX) === false) databaseFailure();

logAdminAudit($pdo, $adminUser, 'UPDATE_WIN_RATES', 'system_settings', json_encode($cleanRates));

echo json_encode([
    "status" => "success",
    "message" => "Game win rates updated successfully",
    "rates" => $cleanRates
]);
