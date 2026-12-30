<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private');
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/audit_helper.php';
requireAdminAuth();
session_write_close();
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') { header('Allow: GET'); http_response_code(405); echo json_encode(['status'=>'error','message'=>'GET required.']); exit; }
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/service_status.php';
try {
    if (!$pdo) throw new RuntimeException('Database unavailable');
    $members = $pdo->query("SELECT COUNT(*) AS members,COALESCE(SUM(wallet_balance),0) AS balance FROM users")->fetch(PDO::FETCH_ASSOC);
    $markets = $pdo->query('SELECT COUNT(*) AS total FROM markets')->fetch(PDO::FETCH_ASSOC);
    $pending = $pdo->query("SELECT COALESCE(SUM(CASE WHEN type='DEPOSIT' AND status='PENDING' THEN 1 ELSE 0 END),0) AS deposits,COALESCE(SUM(CASE WHEN type='WITHDRAW' AND status='PENDING' THEN 1 ELSE 0 END),0) AS withdrawals,COALESCE(SUM(CASE WHEN type='WITHDRAW' AND status IN ('APPROVED','PROCESSING') THEN 1 ELSE 0 END),0) AS processing FROM transactions WHERE status IN ('PENDING','APPROVED','PROCESSING')")->fetch(PDO::FETCH_ASSOC);
    echo json_encode(['status'=>'success','summary'=>['members'=>(int)$members['members'],'balance'=>$members['balance'],'markets'=>(int)$markets['total']], 'pending'=>array_map('intval',$pending),'availability'=>customerServiceStatus(),'generated_at'=>time()],JSON_THROW_ON_ERROR);
} catch (Throwable $e) { http_response_code(503); echo json_encode(['status'=>'error','message'=>'Dashboard totals are unavailable. Retry the refresh.']); }
