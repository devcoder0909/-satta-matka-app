<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('Expires: 0');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

define('ALLOW_DB_UNAVAILABLE_FOR_PROMOTIONS', true);
require_once 'db.php';
require_once 'audit_helper.php';

$jsonPromotionsFile = __DIR__ . '/promotions_db.json';

// GET: Return current promotions settings
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (!$pdo) {
        http_response_code(503);
        echo json_encode(['status'=>'error','message'=>'Referral settings are unavailable.']);
        exit;
    }
    $promotions = null;

    if ($pdo) {
        try {
            $stmt = $pdo->query("SELECT setting_value FROM system_settings WHERE setting_key = 'bonus_promotions' LIMIT 1");
            $val = $stmt ? $stmt->fetchColumn() : null;
            if ($val) $promotions = json_decode($val, true);
        } catch (\Throwable $e) {
            error_log("Promotions DB get error: " . $e->getMessage());
            http_response_code(503);
            echo json_encode(['status'=>'error','message'=>'Referral settings are unavailable.']);
            exit;
        }
    }

    if (!$promotions || !is_array($promotions)) {
        $promotions = [
            "referral_bonus" => "10",
            "referral_enabled" => false,
            "banner_enabled" => false
        ];
    } else {
        if (!isset($promotions['referral_bonus'])) $promotions['referral_bonus'] = "10";
        if (!isset($promotions['referral_enabled'])) {
            $promotions['referral_enabled'] = false;
        } else {
            $promotions['referral_enabled'] = filter_var($promotions['referral_enabled'], FILTER_VALIDATE_BOOLEAN);
        }
        if (!isset($promotions['banner_enabled'])) {
            $promotions['banner_enabled'] = false;
        } else {
            $promotions['banner_enabled'] = filter_var($promotions['banner_enabled'], FILTER_VALIDATE_BOOLEAN);
        }
    }

    echo json_encode([
        "status" => "success",
        "promotions" => $promotions
    ]);
    exit;
}

// POST: Save promotions settings (Admin only)
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { header('Allow: GET, POST, OPTIONS'); http_response_code(405); echo json_encode(['status'=>'error','message'=>'Method not allowed.']); exit; }
$adminUser = requireAdminAuth();

$raw = file_get_contents('php://input');
$input = json_decode($raw, true);
if (!$input) {
    $input = $_POST;
}

if (!$input) {
    http_response_code(400);
    echo json_encode(["status" => "error", "message" => "No promotion settings data provided."]);
    exit;
}

$rawBonus=$input['referral_bonus']??'10';
if ((!is_string($rawBonus)&&!is_int($rawBonus)&&!is_float($rawBonus)) || (isset($input['referral_enabled'])&&!is_scalar($input['referral_enabled'])) || (isset($input['banner_enabled'])&&!is_scalar($input['banner_enabled']))) { http_response_code(422); echo json_encode(['status'=>'error','message'=>'Invalid referral settings.']); exit; }
$refBonus = trim((string)$rawBonus);
if (!preg_match('/^[0-9]{1,6}(?:\.[0-9]{1,2})?$/D', $refBonus) || (float)$refBonus > 100000) {
    http_response_code(400);
    echo json_encode(["status" => "error", "message" => "Referral bonus must be a number between 0 and 100,000."]);
    exit;
}

$refEnabled = false;
if (isset($input['referral_enabled'])) {
    $refEnabled = filter_var($input['referral_enabled'], FILTER_VALIDATE_BOOLEAN);
}

$bannerEnabled = false;
if (isset($input['banner_enabled'])) {
    $bannerEnabled = filter_var($input['banner_enabled'], FILTER_VALIDATE_BOOLEAN);
}

$cleanData = [
    "referral_bonus" => (string)(float)$refBonus,
    "referral_enabled" => $refEnabled,
    "banner_enabled" => $bannerEnabled
];

if ($pdo) {
    try {
        $driver = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
        if ($driver === 'sqlite') {
            $stmt = $pdo->prepare("INSERT OR REPLACE INTO system_settings (setting_key, setting_value) VALUES ('bonus_promotions', :val)");
        } else {
            $stmt = $pdo->prepare("INSERT INTO system_settings (setting_key, setting_value) 
                                   VALUES ('bonus_promotions', :val) 
                                   ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)");
        }
        $stmt->execute([':val' => json_encode($cleanData)]);
    } catch (\Throwable $e) {
        error_log("Promotions DB save error: " . $e->getMessage());
        http_response_code(503);
        echo json_encode(['status'=>'error','message'=>'Referral settings were not saved. Please retry.']);
        exit;
    }
} else {
    http_response_code(503);
    echo json_encode(['status'=>'error','message'=>'Referral settings were not saved. Please retry.']);
    exit;
}

@file_put_contents($jsonPromotionsFile, json_encode($cleanData, JSON_PRETTY_PRINT), LOCK_EX);

logAdminAudit($pdo, $adminUser, 'UPDATE_PROMOTIONS', 'system_settings', json_encode($cleanData));

echo json_encode([
    "status" => "success",
    "message" => "Referral bonus settings updated successfully.",
    "promotions" => $cleanData
]);
