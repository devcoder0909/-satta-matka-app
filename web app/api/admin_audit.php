<?php
// ==========================================================================
// Admin Audit Trail API
// MatkaBooking - Hostinger Production / Local Development
// ==========================================================================

header('Content-Type: application/json');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once 'db.php';
require_once 'audit_helper.php';

// Strictly enforce administrator authentication
$adminUser = requireAdminAuth();
session_write_close();
if ($_SERVER['REQUEST_METHOD'] !== 'GET') { header('Allow: GET'); http_response_code(405); echo json_encode(['status'=>'error','message'=>'GET required.']); exit; }

$limit = isset($_GET['limit']) ? max(1, min(200, intval($_GET['limit']))) : 100;
$actionFilter = $_GET['action'] ?? '';
if (!is_string($actionFilter) || strlen($actionFilter)>100) { http_response_code(422); echo json_encode(['status'=>'error','message'=>'Invalid action filter.']); exit; }
$actionFilter = trim($actionFilter);

$logs = [];

if ($pdo) {
    try {
        if (!empty($actionFilter)) {
            $stmt = $pdo->prepare("SELECT * FROM admin_audit_logs WHERE action = :act ORDER BY id DESC LIMIT :lim");
            $stmt->bindValue(':act', $actionFilter, PDO::PARAM_STR);
            $stmt->bindValue(':lim', $limit, PDO::PARAM_INT);
            $stmt->execute();
        } else {
            $stmt = $pdo->prepare("SELECT * FROM admin_audit_logs ORDER BY id DESC LIMIT :lim");
            $stmt->bindValue(':lim', $limit, PDO::PARAM_INT);
            $stmt->execute();
        }
        $logs = $stmt->fetchAll();
    } catch (\PDOException $e) { databaseFailure($e); }
}

if (!$pdo) {
    $jsonAuditFile = __DIR__ . '/admin_audit_db.json';
    if (file_exists($jsonAuditFile)) {
        $all = json_decode(file_get_contents($jsonAuditFile), true);
        if (is_array($all)) {
            if (!empty($actionFilter)) {
                $logs = array_values(array_filter($all, function($l) use ($actionFilter) {
                    return ($l['action'] ?? '') === $actionFilter;
                }));
            } else {
                $logs = $all;
            }
            $logs = array_slice($logs, 0, $limit);
        }
    }
}

echo json_encode([
    "status" => "success",
    "total" => count($logs),
    "admin_user" => $adminUser,
    "data" => $logs
]);
