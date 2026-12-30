<?php
header('Content-Type: application/json');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}
if ($_SERVER['REQUEST_METHOD'] !== 'GET') { header('Allow: GET, OPTIONS'); http_response_code(405); echo json_encode(['status'=>'error','message'=>'GET required.']); exit; }
if (!is_string($_GET['action'] ?? '') || !is_string($_GET['filter'] ?? 'ALL')) { http_response_code(422); echo json_encode(['status'=>'error','message'=>'Invalid history filter.']); exit; }

// Initialize session
if (session_status() === PHP_SESSION_NONE) {
    $secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (isset($_SERVER['SERVER_PORT']) && $_SERVER['SERVER_PORT'] == 443);
    ini_set('session.gc_maxlifetime', (string)(86400 * 7));
    session_set_cookie_params([
        'lifetime' => 86400 * 7,
        'path' => '/',
        'domain' => '',
        'secure' => $secure,
        'httponly' => true,
        'samesite' => 'Lax'
    ]);
    session_start();
}

require_once 'db.php';
require_once 'ledger_helper.php';
require_once 'audit_helper.php';
require_once 'finance_helper.php';

$action = isset($_GET['action']) ? strtolower(trim($_GET['action'])) : '';
$sessionPhone = $_SESSION['user_phone'] ?? '';
// Capture verified identity and release the session before database history reads.
$historyAdmin = isAdminAuthenticated();
session_write_close();
$filter = isset($_GET['filter']) ? strtoupper(trim($_GET['filter'])) : 'ALL';

// 1. ACTION: ALL BIDS (FOR ADMIN CONTROL PANEL)
if ($action === 'all_bids' || $filter === 'BIDS') {
    if (!$historyAdmin) {
        http_response_code(403);
        echo json_encode(["status" => "error", "message" => "Unauthorized access to bid records."]);
        exit;
    }

    $bids = [];
    if ($pdo) {
        try {
            $stmt = $pdo->query("SELECT bid_id as id, user_name as user, user_phone as phone, market_name as market, session, game_type as type, digit, amount, status, created_at FROM user_bids ORDER BY created_at DESC LIMIT 100");
            $bids = $stmt->fetchAll();
        } catch (\PDOException $e) { databaseFailure($e); }
    }
    if (!$pdo) {
        $jsonBidsFile = __DIR__ . '/bids_db.json';
        if (file_exists($jsonBidsFile)) {
            $allBids = json_decode(file_get_contents($jsonBidsFile), true);
            if (is_array($allBids)) {
                $bids = array_slice(array_reverse($allBids), 0, 100);
            }
        }
    }
    echo json_encode(["status" => "success", "data" => $bids]);
    exit;
}

// 1.5 ACTION: MY BIDS (FOR AUTHENTICATED USER)
if ($action === 'my_bids') {
    if (empty($sessionPhone)) {
        http_response_code(401);
        echo json_encode(["status" => "error", "message" => "Authentication required to view your bids."]);
        exit;
    }

    $cleanPhone = $sessionPhone;
    $bids = [];
    if ($pdo) {
        try {
            $stmt = $pdo->prepare("SELECT bid_id as id, user_name as user, user_phone as phone, market_name as market, session, game_type as type, digit, amount, status, created_at FROM user_bids WHERE user_phone = ? OR user_phone = ? ORDER BY created_at DESC LIMIT 100");
            $stmt->execute([$cleanPhone, '+91' . $cleanPhone]);
            $bids = $stmt->fetchAll();
        } catch (\PDOException $e) { databaseFailure($e); }
    }
    if (!$pdo) {
        $jsonBidsFile = __DIR__ . '/bids_db.json';
        if (file_exists($jsonBidsFile)) {
            $allBids = json_decode(file_get_contents($jsonBidsFile), true);
            if (is_array($allBids)) {
                $bids = [];
                foreach (array_reverse($allBids) as $b) {
                    $bPhone = preg_replace('/[^0-9]/', '', $b['phone'] ?? $b['user_phone'] ?? '');
                    if (strlen($bPhone) > 10) $bPhone = substr($bPhone, -10);
                    if ($bPhone === $cleanPhone) {
                        $bids[] = $b;
                        if (count($bids) >= 100) break;
                    }
                }
            }
        }
    }
    echo json_encode(["status" => "success", "data" => $bids]);
    exit;
}

// 1.8 ACTION: MY LEDGER (WALLET TRANSACTION ACTIVITY)
if ($action === 'my_ledger') {
    if (empty($sessionPhone)) {
        http_response_code(401);
        echo json_encode(["status" => "error", "message" => "Authentication required to view wallet ledger."]);
        exit;
    }
    $ledger = getUserCreditLedger($pdo, $sessionPhone, 50);
    foreach ($ledger as &$entry) {
        if (in_array($entry['reason'] ?? '', ['WITHDRAW','WITHDRAWAL_REFUND'], true)) $entry['description'] = str_replace('_',' ', $entry['reason']);
    }
    unset($entry);
    echo json_encode(["status" => "success", "data" => $ledger]);
    exit;
}

// 2. USER TRANSACTIONS HISTORY (Requires authenticated session)
if (empty($sessionPhone)) {
    http_response_code(401);
    echo json_encode(["status" => "error", "message" => "Authentication required to view transaction history."]);
    exit;
}

$cleanPhone = preg_replace('/[^0-9]/', '', $sessionPhone);
if (strlen($cleanPhone) > 10) $cleanPhone = substr($cleanPhone, -10);

$list = [];
if ($pdo && !empty($cleanPhone)) {
    try {
        if ($filter === 'DEPOSIT') {
            $stmt = $pdo->prepare("SELECT * FROM transactions WHERE (user_phone = ? OR user_phone = ?) AND type = 'DEPOSIT' ORDER BY txn_id DESC LIMIT 100");
            $stmt->execute([$cleanPhone, '+91' . $cleanPhone]);
        } else if ($filter === 'WITHDRAW') {
            $stmt = $pdo->prepare("SELECT * FROM transactions WHERE (user_phone = ? OR user_phone = ?) AND type = 'WITHDRAW' ORDER BY txn_id DESC LIMIT 100");
            $stmt->execute([$cleanPhone, '+91' . $cleanPhone]);
        } else {
            $stmt = $pdo->prepare("SELECT * FROM transactions WHERE user_phone = ? OR user_phone = ? ORDER BY txn_id DESC LIMIT 100");
            $stmt->execute([$cleanPhone, '+91' . $cleanPhone]);
        }

        $list = $stmt->fetchAll();
    } catch (\PDOException $e) { databaseFailure($e); }
}

if (!$pdo) {
    $jsonTxnFile = __DIR__ . '/transactions_db.json';
    if (file_exists($jsonTxnFile)) {
        $data = json_decode(file_get_contents($jsonTxnFile), true);
        if (is_array($data)) {
            foreach ($data as $t) {
                $tPhone = preg_replace('/[^0-9]/', '', $t['user_phone'] ?? $t['phone'] ?? '');
                if (strlen($tPhone) > 10) $tPhone = substr($tPhone, -10);
                if (!empty($cleanPhone) && $tPhone === $cleanPhone) {
                    if ($filter === 'ALL' || ($t['type'] ?? '') === $filter) {
                        $list[] = $t;
                    }
                }
            }
        }
    }
}

foreach ($list as &$item) {
    if (empty($item['screenshot_url']) && !empty($item['bank_details'])) {
        $meta = json_decode($item['bank_details'], true);
        if (is_array($meta) && !empty($meta['screenshot_url'])) {
            $item['screenshot_url'] = $meta['screenshot_url'];
        }
    }
    if (empty($item['admin_note']) && !empty($item['bank_details'])) {
        $meta = json_decode($item['bank_details'], true);
        if (is_array($meta) && !empty($meta['admin_note'])) {
            $item['admin_note'] = $meta['admin_note'];
        }
    }
}
unset($item);
$list = array_map('financePublic', $list);

echo json_encode([
    "status" => "success",
    "data" => $list
]);
?>
