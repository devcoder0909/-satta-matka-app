<?php
header('Content-Type: application/json');
header('Cache-Control: no-store');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once 'db.php';
require_once 'audit_helper.php';
require_once __DIR__.'/support_contact.php';

$jsonQrFile = __DIR__ . '/payment_qr_db.json';

function getQrConfig($jsonFile, $pdo) {
    $default = [
        "qr_url" => '',
        "upi_id" => '',
        "direct_upi_enabled" => false,
        "merchant_code" => '',
        "account_holder" => (string)appConfig('BRAND_NAME', 'Carlo 567'),
        "admin_whatsapp" => (string)appConfig('ADMIN_WHATSAPP', getenv('WHATSAPP_ADMIN_PHONE') ?: ''),
        "updated_at" => date('Y-m-d H:i:s')
    ];

    if ($pdo) {
        try {
            $stmt = $pdo->query("SELECT setting_value FROM system_settings WHERE setting_key = 'admin_payment_qr_config' LIMIT 1");
            $val = $stmt->fetchColumn();
            if ($val) {
                $decoded = json_decode($val, true);
                if (is_array($decoded)) {
                    $merged = array_merge($default, $decoded);
                    if (empty($merged['account_holder'])) $merged['account_holder'] = (string)appConfig('BRAND_NAME', 'Carlo 567');
                    return $merged;
                }
            }
        } catch (\PDOException $e) { databaseFailure($e); }
    }

    if (!$pdo && file_exists($jsonFile)) {
        $content = file_get_contents($jsonFile);
        $decoded = json_decode($content, true);
        if (is_array($decoded)) {
            $merged = array_merge($default, $decoded);
            return $merged;
        }
    }

    return $default;
}

function saveQrConfig($jsonFile, $pdo, $config) {
    if ($pdo) {
        try {
            $sql = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite'
                ? "INSERT INTO system_settings (setting_key, setting_value) VALUES ('admin_payment_qr_config', :val) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value"
                : "INSERT INTO system_settings (setting_key, setting_value) VALUES ('admin_payment_qr_config', :val) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)";
            $stmt = $pdo->prepare($sql);
            $stmt->execute([':val' => json_encode($config)]);
        } catch (\PDOException $e) { databaseFailure($e); }
        return;
    }
    if (file_put_contents($jsonFile, json_encode($config, JSON_PRETTY_PRINT), LOCK_EX) === false) {
        http_response_code(503); echo json_encode(['status'=>'error','message'=>'Payment settings were not saved.']); exit;
    }
}

$method = $_SERVER['REQUEST_METHOD'];

// 1. GET: Publicly accessible so user deposit screen can show active QR code & UPI ID
if ($method === 'GET') {
    $config = getQrConfig($jsonQrFile, $pdo);
    echo json_encode([
        "status" => "success",
        "data" => $config
    ]);
    exit;
}

// 2. POST: Admin only can update QR code and UPI details
if ($method !== 'POST') { http_response_code(405); echo json_encode(['status'=>'error','message'=>'Method not allowed.']); exit; }
$adminUser = requireAdminAuth();
$currentConfig = getQrConfig($jsonQrFile, $pdo);

$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) $input = $_POST;
if (array_key_exists('merchant_code', $input)) {
    if (!is_string($input['merchant_code']) || ($input['merchant_code'] !== '' && (!preg_match('/^[0-9]{4}$/D', $input['merchant_code']) || $input['merchant_code'] === '0000'))) {
        http_response_code(422); echo json_encode(['status'=>'error','message'=>'Enter the four-digit merchant category code assigned by your payment provider, or leave it blank.']); exit;
    }
    $currentConfig['merchant_code'] = $input['merchant_code'];
}
if (array_key_exists('direct_upi_enabled', $input)) {
    if (!in_array($input['direct_upi_enabled'], [true, false, 0, 1, '0', '1'], true)) {
        http_response_code(422); echo json_encode(['status'=>'error','message'=>'Choose whether direct UPI buttons are enabled.']); exit;
    }
    $currentConfig['direct_upi_enabled'] = in_array($input['direct_upi_enabled'], [true, 1, '1'], true);
}

if (isset($_FILES['qr_image']) && !in_array($_FILES['qr_image']['error'], [UPLOAD_ERR_OK, UPLOAD_ERR_NO_FILE], true)) {
    http_response_code(422); echo json_encode(['status'=>'error','message'=>'QR upload failed. Please choose the image again.']); exit;
}

// Check if file is uploaded
if (isset($_FILES['qr_image']) && $_FILES['qr_image']['error'] === UPLOAD_ERR_OK) {
    $file = $_FILES['qr_image'];
    $allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    $image = @getimagesize($file['tmp_name']);
    $mime = class_exists('finfo') ? (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']) : ($image['mime'] ?? null);

    if (!$image || !in_array($mime, $allowedMimes) || $image[0] * $image[1] > 40000000) {
        http_response_code(400);
        echo json_encode([
            "status" => "error",
            "message" => "Invalid image format. Allowed formats: PNG, JPG, JPEG, WEBP."
        ]);
        exit;
    }

    if ($file['size'] > 5 * 1024 * 1024) {
        http_response_code(400);
        echo json_encode([
            "status" => "error",
            "message" => "Image file size exceeds maximum limit of 5MB."
        ]);
        exit;
    }

    $ext = pathinfo($file['name'], PATHINFO_EXTENSION);
    if (empty($ext) || !in_array(strtolower($ext), ['jpg', 'jpeg', 'png', 'webp'])) {
        $ext = ($mime === 'image/png') ? 'png' : 'jpg';
    }

    $targetFileName = 'payment_qr_' . bin2hex(random_bytes(12)) . '.' . strtolower($ext);
    $targetDir = dirname(__DIR__) . '/assets/';
    if (!is_dir($targetDir)) {
        @mkdir($targetDir, 0755, true);
    }
    $targetPath = $targetDir . $targetFileName;

    if (move_uploaded_file($file['tmp_name'], $targetPath)) {
        $currentConfig['qr_url'] = 'assets/' . $targetFileName;
    } else {
        http_response_code(500);
        echo json_encode([
            "status" => "error",
            "message" => "Failed to save uploaded QR code image to server."
        ]);
        exit;
    }
}

// Check for JSON or form inputs for UPI and Account Holder
foreach (['upi_id','account_holder','admin_whatsapp','qr_url'] as $field) {
    if (isset($input[$field]) && (!is_string($input[$field]) || strlen($input[$field]) > ($field === 'qr_url' ? 255 : 100))) {
        http_response_code(422); echo json_encode(['status'=>'error','message'=>'Invalid payment configuration.']); exit;
    }
}
if (!empty($input['upi_id']) && !preg_match('/^[a-z0-9][a-z0-9._-]{1,63}@[a-z][a-z0-9.-]{1,31}$/iD', trim($input['upi_id']))) {
    http_response_code(422); echo json_encode(['status'=>'error','message'=>'Enter a valid UPI ID.']); exit;
}

if (isset($input['upi_id'])) {
    $currentConfig['upi_id'] = strip_tags(trim((string)$input['upi_id']));
}
if (!empty($input['account_holder'])) {
    $currentConfig['account_holder'] = strip_tags(trim((string)$input['account_holder']));
}
if (isset($input['admin_whatsapp'])) {
    $rawWa = supportWhatsAppNumber($input['admin_whatsapp']);
    if ($rawWa===null && $input['admin_whatsapp']!=='') {
        http_response_code(422);
        echo json_encode(['status'=>'error','message'=>'Enter a valid WhatsApp number with country code, or a 10-digit Indian number.']); exit;
    }
    $currentConfig['admin_whatsapp'] = $rawWa ?? '';
}
if (isset($input['qr_url']) && (!isset($_FILES['qr_image']) || $_FILES['qr_image']['error'] === UPLOAD_ERR_NO_FILE)) {
    // If admin pasted a direct image URL or relative path
    $url = trim($input['qr_url']);
    if ($url === '' || preg_match('/^(https:\/\/|\/?assets\/)/i', $url)) {
        $currentConfig['qr_url'] = $url;
    } else {
        http_response_code(422); echo json_encode(['status'=>'error','message'=>'Use an HTTPS image URL or upload a QR image.']); exit;
    }
}

$currentConfig['updated_at'] = date('Y-m-d H:i:s');
$currentConfig['revision'] = bin2hex(random_bytes(8));
saveQrConfig($jsonQrFile, $pdo, $currentConfig);

logAdminAudit($pdo, $adminUser, 'UPDATE_PAYMENT_QR', 'system_settings', 'Admin updated payment QR code, UPI (' . $currentConfig['upi_id'] . '), and WhatsApp (' . ($currentConfig['admin_whatsapp'] ?? '') . ')');

echo json_encode([
    "status" => "success",
    "message" => "Payment QR Code & UPI details updated successfully!",
    "data" => $currentConfig
]);



