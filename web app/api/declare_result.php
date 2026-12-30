<?php
header('Content-Type: application/json');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST, OPTIONS');
    http_response_code(405);
    echo json_encode(['status' => 'error', 'message' => 'POST required.']);
    exit;
}

require_once 'db.php';
require_once 'audit_helper.php';
require_once 'ledger_helper.php';
require_once 'notification_helper.php';
require_once __DIR__ . '/game_rates.php';

// Strictly enforce administrator authentication
$adminUser = requireAdminAuth();
session_write_close();
require_once __DIR__ . '/result_notifications.php';
if ($pdo) ensureResultNotifications($pdo);

$input = json_decode(file_get_contents('php://input'), true);
if (!$input) {
    $input = $_POST;
}

if (!$input || !isset($input['market'])) {
    echo json_encode(["status" => "error", "message" => "Market name is required."]);
    exit;
}

foreach (['market','date','action','openPanna','jodi','closePanna','reason'] as $field) {
    if (isset($input[$field]) && !is_string($input[$field])) {
        http_response_code(400); echo json_encode(['status'=>'error','message'=>'Invalid result field.']); exit;
    }
}
$market = trim($input['market']);
$date = $input['date'] ?? date('Y-m-d');
$action = $input['action'] ?? 'publish'; // 'publish', 'live_open', 'reset', 'preview', 'correct_result'
if (!in_array($action, ['publish','live_open','reset','preview','correct_result'], true)) {
    http_response_code(400); echo json_encode(['status'=>'error','message'=>'Invalid result action.']); exit;
}
if (!is_string($date) || !preg_match('/^\d{4}-\d{2}-\d{2}$/D', $date) || !checkdate((int)substr($date,5,2), (int)substr($date,8,2), (int)substr($date,0,4))) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Use a valid result date.']);
    exit;
}
$dayStart = $date . ' 00:00:00';
$dayEnd = (new DateTimeImmutable($date))->modify('+1 day')->format('Y-m-d H:i:s');

require_once __DIR__ . '/game_rules.php';

// =========================================================================
// ACTION: RESET RESULT
// =========================================================================
if ($action === 'reset') {
    $defaultRes = '***_**_***';
    if ($pdo) {
        try {
            $pdo->beginTransaction();
            $marketCheck = $pdo->prepare('SELECT market_name FROM markets WHERE market_name = ? FOR UPDATE');
            $marketCheck->execute([$market]);
            if (!$marketCheck->fetchColumn()) {
                $pdo->rollBack();
                http_response_code(404);
                echo json_encode(['status' => 'error', 'message' => 'Market not found.']);
                exit;
            }
            $settled = $pdo->prepare("SELECT bid_id FROM user_bids WHERE market_name = :market AND status IN ('Won', 'Lost') AND created_at >= :start AND created_at < :end LIMIT 1 FOR UPDATE");
            $settled->execute([':market' => $market, ':start' => $dayStart, ':end' => $dayEnd]);
            if ($settled->fetchColumn()) {
                $pdo->rollBack();
                http_response_code(409);
                echo json_encode(['status' => 'error', 'message' => 'Settled bids cannot be reset. Use result correction.']);
                exit;
            }
            $stmt = $pdo->prepare("UPDATE markets SET result = :res, status = 'running' WHERE market_name = :market AND NOT EXISTS (SELECT 1 FROM market_results r WHERE r.market_name = markets.market_name AND r.result_date > :result_date)");
            $stmt->execute([':res' => $defaultRes, ':market' => $market, ':result_date' => $date]);

            $stmt2 = $pdo->prepare("DELETE FROM market_results WHERE market_name = :market AND result_date = :rdate");
            $stmt2->execute([':market' => $market, ':rdate' => $date]);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            databaseFailure($e);
        }
    }

    // Offline JSON storage
    $jsonMarkets = __DIR__ . '/markets_db.json';
    if (!$pdo && file_exists($jsonMarkets)) {
        $mList = json_decode(file_get_contents($jsonMarkets), true) ?: [];
        foreach ($mList as &$m) {
            if ($m['market_name'] === $market) {
                $m['result'] = $defaultRes;
                $m['status'] = 'running';
                break;
            }
        }
        @file_put_contents($jsonMarkets, json_encode($mList, JSON_PRETTY_PRINT));
    }

    logAdminAudit($pdo, $adminUser, 'RESET_RESULT', $market, "Reset result to Pending [***-**-***] for $date");

    echo json_encode([
        "status" => "success",
        "message" => "Result for $market reset to Pending [***-**-***]",
        "market" => $market,
        "result" => $defaultRes
    ]);
    exit;
}

$openPanna = trim($input['openPanna'] ?? '');
$jodi = trim($input['jodi'] ?? '');
$closePanna = trim($input['closePanna'] ?? '');

// Format Validation
if (!empty($openPanna) && !preg_match('/^[0-9]{3}$/', $openPanna)) {
    echo json_encode(["status" => "error", "message" => "Open Pana must be exactly 3 numeric digits (e.g. 123)."]);
    exit;
}
if (!empty($closePanna) && !preg_match('/^[0-9]{3}$/', $closePanna)) {
    echo json_encode(["status" => "error", "message" => "Close Pana must be exactly 3 numeric digits (e.g. 456)."]);
    exit;
}
if (!empty($jodi) && !preg_match('/^[0-9*]{2}$/', $jodi)) {
    echo json_encode(["status" => "error", "message" => "Jodi must be exactly 2 digits (e.g. 59)."]);
    exit;
}

// Auto calculate Anks if missing
$openAnk = calculateAnkDigit($openPanna);
$closeAnk = calculateAnkDigit($closePanna);

if ($openAnk !== null && $closeAnk !== null && $jodi !== '' && $jodi !== "{$openAnk}{$closeAnk}") {
    http_response_code(422);
    echo json_encode(['status' => 'error', 'message' => 'Jodi must match the open and close panel digits.']);
    exit;
}

if ($openAnk !== null && $closeAnk !== null && empty($jodi)) {
    $jodi = "{$openAnk}{$closeAnk}";
} elseif ($openAnk !== null && empty($jodi)) {
    $jodi = "{$openAnk}*";
}

if ($openAnk === null || ($action === 'live_open' && $closePanna !== '') || ($action === 'correct_result' && $closeAnk === null)) {
    http_response_code(422); echo json_encode(['status'=>'error','message'=>'Provide an open panel; corrections require both panels.']); exit;
}
if ($closeAnk === null && $jodi !== '' && $jodi !== $openAnk . '*') {
    http_response_code(422); echo json_encode(['status'=>'error','message'=>'Open result must match the open panel digit.']); exit;
}
try { $settlementRates = loadGameRates($pdo); }
catch (Throwable $e) { databaseFailure($e); }

$isLiveOpenOnly = ($action === 'live_open' || (empty($closePanna) && !empty($openPanna)));

$finalOpen = !empty($openPanna) ? $openPanna : '***';
$finalJodi = !empty($jodi) ? $jodi : '**';
$finalClose = !empty($closePanna) ? $closePanna : '***';

$fullResult = "{$finalOpen}-{$finalJodi}-{$finalClose}";
$marketStatus = $isLiveOpenOnly ? 'running' : 'closed';

// =========================================================================
// ACTION: PREVIEW RESULT (No State Mutations)
// =========================================================================
if ($action === 'preview') {
    $previewBids = [];
    if ($pdo) {
        try {
            $stmt = $pdo->prepare("SELECT game_type, session, digit, amount FROM user_bids WHERE market_name = :m AND status = 'Pending' AND created_at >= :start AND created_at < :end");
            $stmt->execute([':m' => $market, ':start' => $dayStart, ':end' => $dayEnd]);
            $previewBids = $stmt->fetchAll();
        } catch (\Throwable $e) { databaseFailure($e); }
    }
    if (!$pdo && empty($previewBids)) {
        $jsonBidsFile = __DIR__ . '/bids_db.json';
        if (!$pdo && file_exists($jsonBidsFile)) {
            $all = json_decode(file_get_contents($jsonBidsFile), true) ?: [];
            foreach ($all as $b) {
                if (($b['market'] ?? $b['market_name'] ?? '') === $market && ($b['status'] ?? '') === 'Pending') {
                    $previewBids[] = $b;
                }
            }
        }
    }

    $simWinners = 0;
    $simPayout = 0;
    try { foreach ($previewBids as $pb) {
        $gType = $pb['game_type'] ?? $pb['type'] ?? '';
        $sess = $pb['session'] ?? 'OPEN';
        $d = $pb['digit'] ?? '';
        $amt = (float)($pb['amount'] ?? 0);
        if (bidReadyForSettlement($gType, $sess, $isLiveOpenOnly) && checkBidWin($gType, $sess, $d, $openAnk, $finalOpen, $closeAnk, $finalClose, $finalJodi)) {
            $simWinners++;
            $simPayout += pointsMinor(gamePayout($pb['amount'], $gType, $settlementRates));
        }
    } } catch (Throwable $e) { databaseFailure($e); }

    echo json_encode([
        "status" => "success",
        "preview" => [
            "market" => $market,
            "date" => $date,
            "openPanna" => $finalOpen,
            "jodi" => $finalJodi,
            "closePanna" => $finalClose,
            "result" => $fullResult,
            "total_bids" => count($previewBids),
            "estimated_winners" => $simWinners,
            "estimated_payout" => $simPayout / 100
        ]
    ]);
    exit;
}

// =========================================================================
// ACTION: CONTROLLED RESULT CORRECTION (Safely Reverses Settled Credits)
// =========================================================================
if ($action === 'correct_result') {
    if (!$pdo) { databaseFailure(); }
    $reason = trim($input['reason'] ?? '');
    if (strlen($reason) < 5) {
        echo json_encode(["status" => "error", "message" => "A specific reason (minimum 5 characters) is required to correct a settled result."]);
        exit;
    }

    $reversalsCount = 0;
    $newWinnersCount = 0;
    $newPayout = 0;

    if ($pdo) {
        try {
            $pdo->beginTransaction();

            // Serialize correction with publication and bid placement using the same first lock.
            $marketLock = $pdo->prepare('SELECT market_id FROM markets WHERE market_name = ? FOR UPDATE');
            $marketLock->execute([$market]);
            if (!$marketLock->fetchColumn()) {
                $pdo->rollBack(); http_response_code(404); echo json_encode(['status'=>'error','message'=>'Market not found.']); exit;
            }
            $priorCredit = $pdo->prepare("SELECT l.reference_id, l.amount FROM credit_ledger l INNER JOIN user_bids b ON b.bid_id = l.reference_id WHERE b.market_name = ? AND b.status = 'Won' AND b.created_at >= ? AND b.created_at < ? AND l.reason IN ('BET_WON','RESULT_CORRECTION_WIN') AND l.type = 'CREDIT' ORDER BY l.id");
            $priorCredit->execute([$market, $dayStart, $dayEnd]);
            $priorAmounts = [];
            foreach ($priorCredit as $entry) $priorAmounts[$entry['reference_id']] = $entry['amount'];
            // Reverse previously Won bids for this market
            $bStmt = $pdo->prepare("SELECT * FROM user_bids WHERE market_name = :m AND status = 'Won' AND created_at >= :start AND created_at < :end FOR UPDATE");
            $bStmt->execute([':m' => $market, ':start' => $dayStart, ':end' => $dayEnd]);
            $wonBids = $bStmt->fetchAll();

            $debitUserStmt = $pdo->prepare("UPDATE users SET wallet_balance = wallet_balance - :amt WHERE mobile = :m1 OR mobile = :m2");
            $resetBidStmt = $pdo->prepare("UPDATE user_bids SET status = 'Pending' WHERE bid_id = :id");

            $stmtFetchBal = $pdo->prepare("SELECT wallet_balance FROM users WHERE mobile = :m1 OR mobile = :m2 FOR UPDATE");
            foreach ($wonBids as $wb) {
                if (str_starts_with($wb['user_phone'], 'removed_')) throw new RuntimeException('Anonymized account history requires review before correction.');
                $prevWin = $priorAmounts[$wb['bid_id']] ?? null;
                if ($prevWin === null) throw new RuntimeException('Missing original win ledger entry; correction requires review.');
                $cleanPhone = preg_replace('/[^0-9]/', '', $wb['user_phone']);
                if (strlen($cleanPhone) > 10) $cleanPhone = substr($cleanPhone, -10);

                $stmtFetchBal->execute([':m1' => $cleanPhone, ':m2' => '+91' . $cleanPhone]);
                $owners = $stmtFetchBal->fetchAll();
                if (count($owners) !== 1) throw new RuntimeException('Bid owner missing or ambiguous.');
                $oldBal = $owners[0]['wallet_balance'];
                if ($oldBal < $prevWin) {
                    $pdo->rollBack();
                    http_response_code(409);
                    echo json_encode(['status' => 'error', 'message' => 'Correction requires a wallet balance review before reversing prior credits.']);
                    exit;
                }
                $newBal = pointsDecimal(pointsMinor($oldBal) - pointsMinor($prevWin));

                $debitUserStmt->execute([':amt' => $prevWin, ':m1' => $cleanPhone, ':m2' => '+91' . $cleanPhone]);
                recordCreditLedgerEntry($pdo, $cleanPhone, 'DEBIT', $prevWin, $oldBal, $newBal, 'RESULT_CORRECTION_REVERSAL', $wb['bid_id'], "Correction reversal for $market: $reason");
                $resetBidStmt->execute([':id' => $wb['bid_id']]);
                $reversalsCount++;
            }

            // Also reset Lost bids to Pending
            $resetLostStmt = $pdo->prepare("UPDATE user_bids SET status = 'Pending' WHERE market_name = :m AND status = 'Lost' AND created_at >= :start AND created_at < :end");
            $resetLostStmt->execute([':m' => $market, ':start' => $dayStart, ':end' => $dayEnd]);

            // Update market & results tables
            $stmtM = $pdo->prepare("UPDATE markets SET result = :result, status = :status WHERE market_name = :market AND NOT EXISTS (SELECT 1 FROM market_results r WHERE r.market_name = markets.market_name AND r.result_date > :result_date)");
            $stmtM->execute([':result' => $fullResult, ':status' => $marketStatus, ':market' => $market, ':result_date' => $date]);

            $stmtR = $pdo->prepare("INSERT INTO market_results (market_name, result_date, open_panna, jodi, close_panna, result) 
                                   VALUES (:market, :rdate, :open, :jodi, :close, :result) 
                                   ON DUPLICATE KEY UPDATE open_panna = VALUES(open_panna), jodi = VALUES(jodi), close_panna = VALUES(close_panna), result = VALUES(result)");
            $stmtR->execute([
                ':market' => $market,
                ':rdate' => $date,
                ':open' => $finalOpen,
                ':jodi' => $finalJodi,
                ':close' => $finalClose,
                ':result' => $fullResult
            ]);

            // Re-settle all pending bids with new result
            $pendingStmt = $pdo->prepare("SELECT * FROM user_bids WHERE market_name = :m AND status = 'Pending' AND created_at >= :start AND created_at < :end FOR UPDATE");
            $pendingStmt->execute([':m' => $market, ':start' => $dayStart, ':end' => $dayEnd]);
            $allPending = $pendingStmt->fetchAll();

            $updateBidStmt = $pdo->prepare("UPDATE user_bids SET status = :status WHERE bid_id = :id");
            $creditUserStmt = $pdo->prepare("UPDATE users SET wallet_balance = wallet_balance + :win WHERE mobile = :m1 OR mobile = :m2");

            foreach ($allPending as $pb) {
                if (str_starts_with($pb['user_phone'], 'removed_')) throw new RuntimeException('Anonymized account history requires review before correction.');
                $isWin = checkBidWin($pb['game_type'], $pb['session'], $pb['digit'], $openAnk, $finalOpen, $closeAnk, $finalClose, $finalJodi);
                if ($isWin) {
                    $winAmount = gamePayout($pb['amount'], $pb['game_type'], $settlementRates);
                    $updateBidStmt->execute([':status' => 'Won', ':id' => $pb['bid_id']]);
                    $cleanPhone = preg_replace('/[^0-9]/', '', $pb['user_phone']);
                    if (strlen($cleanPhone) > 10) $cleanPhone = substr($cleanPhone, -10);

                    $stmtFetchBal->execute([':m1' => $cleanPhone, ':m2' => '+91' . $cleanPhone]);
                    $owners = $stmtFetchBal->fetchAll();
                if (count($owners) !== 1) throw new RuntimeException('Bid owner missing or ambiguous.');
                $oldBal = $owners[0]['wallet_balance'];
                    $newBal = pointsDecimal(pointsMinor($oldBal) + pointsMinor($winAmount));

                    $creditUserStmt->execute([':win' => $winAmount, ':m1' => $cleanPhone, ':m2' => '+91' . $cleanPhone]);
                    recordCreditLedgerEntry($pdo, $cleanPhone, 'CREDIT', $winAmount, $oldBal, $newBal, 'RESULT_CORRECTION_WIN', $pb['bid_id'], "Corrected win for $market");
                    $newWinnersCount++;
                    $newPayout += pointsMinor($winAmount);
                } else {
                    $updateBidStmt->execute([':status' => 'Lost', ':id' => $pb['bid_id']]);
                }
            }

            publishResultNotification($pdo, $market, $date, $fullResult, 'corrected');
            $pdo->commit();
            triggerImmediateResultPush($pdo);
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            sendOperationalAlert('SETTLEMENT_FAILED', "Result Correction Failed for $market", $e->getMessage());
            http_response_code(500);
            echo json_encode(["status" => "error", "message" => "Database error during result correction."]);
            exit;
        }
    }

    // Offline JSON reversal and re-settle
    $jsonBidsFile = __DIR__ . '/bids_db.json';
    if (!$pdo && file_exists($jsonBidsFile)) {
        $allBids = json_decode(file_get_contents($jsonBidsFile), true) ?: [];
        $jsonUsersFile = __DIR__ . '/users_db.json';
        $uList = file_exists($jsonUsersFile) ? (json_decode(file_get_contents($jsonUsersFile), true) ?: []) : [];

        foreach ($allBids as &$b) {
            if (($b['market'] ?? $b['market_name'] ?? '') === $market) {
                if (($b['status'] ?? '') === 'Won') {
                    $prevWin = gamePayout($b['amount'] ?? 0, $b['type'] ?? $b['game_type'] ?? '', $settlementRates);
                    $bPhone = preg_replace('/[^0-9]/', '', $b['phone'] ?? $b['user_phone'] ?? '');
                    if (strlen($bPhone) > 10) $bPhone = substr($bPhone, -10);
                    foreach ($uList as &$u) {
                        $uMob = preg_replace('/[^0-9]/', '', $u['mobile'] ?? '');
                        if (strlen($uMob) > 10) $uMob = substr($uMob, -10);
                        if ($uMob === $bPhone) {
                            $u['wallet_balance'] = max(0, (float)($u['wallet_balance'] ?? 0) - $prevWin);
                            break;
                        }
                    }
                    recordCreditLedgerEntry(null, $bPhone, 'DEBIT', $prevWin, 0, 0, 'RESULT_CORRECTION_REVERSAL', $b['id'] ?? '', "Correction reversal for $market: $reason");
                    if (!$pdo) $reversalsCount++;
                }
                $b['status'] = 'Pending';
            }
        }

        foreach ($allBids as &$b) {
            if (($b['market'] ?? $b['market_name'] ?? '') === $market && ($b['status'] ?? '') === 'Pending') {
                $bGameType = $b['type'] ?? $b['game_type'] ?? '';
                $bSession = $b['session'] ?? 'OPEN';
                $bDigit = $b['digit'] ?? '';
                $isWin = checkBidWin($bGameType, $bSession, $bDigit, $openAnk, $finalOpen, $closeAnk, $finalClose, $finalJodi);
                if ($isWin) {
                    $winAmount = gamePayout($b['amount'] ?? 0, $bGameType, $settlementRates);
                    $b['status'] = 'Won';
                    if (!$pdo) {
                        $newWinnersCount++;
                        $newPayout += pointsMinor($winAmount);
                    }
                    $bPhone = preg_replace('/[^0-9]/', '', $b['phone'] ?? $b['user_phone'] ?? '');
                    if (strlen($bPhone) > 10) $bPhone = substr($bPhone, -10);
                    foreach ($uList as &$u) {
                        $uMob = preg_replace('/[^0-9]/', '', $u['mobile'] ?? '');
                        if (strlen($uMob) > 10) $uMob = substr($uMob, -10);
                        if ($uMob === $bPhone) {
                            $u['wallet_balance'] = (float)($u['wallet_balance'] ?? 0) + $winAmount;
                            break;
                        }
                    }
                    recordCreditLedgerEntry(null, $bPhone, 'CREDIT', $winAmount, 0, 0, 'RESULT_CORRECTION_WIN', $b['id'] ?? '', "Corrected win for $market");
                } else {
                    $b['status'] = 'Lost';
                }
            }
        }
        @file_put_contents($jsonBidsFile, json_encode($allBids, JSON_PRETTY_PRINT));
        @file_put_contents($jsonUsersFile, json_encode($uList, JSON_PRETTY_PRINT));
    }

    $newPayout /= 100;
    logAdminAudit($pdo, $adminUser, 'CORRECT_RESULT', $market, "Corrected to $fullResult. Reason: $reason. Reversals: $reversalsCount, New winners: $newWinnersCount");
    sendOperationalAlert('RESULT_CORRECTED', "Result Corrected for $market", "New Result: $fullResult\nReason: $reason\nReversals: $reversalsCount\nNew Winners: $newWinnersCount");

    echo json_encode([
        "status" => "success",
        "message" => "Result for $market corrected to [$fullResult]. Reversals processed: $reversalsCount, New winners settled: $newWinnersCount.",
        "data" => [
            "market" => $market,
            "date" => $date,
            "result" => $fullResult,
            "reason" => $reason,
            "reversals" => $reversalsCount,
            "winners" => $newWinnersCount,
            "payout" => $newPayout,
            "settlement_status" => "SETTLED"
        ]
    ]);
    exit;
}

// =========================================================================
// ACTION: PUBLISH WINNER RESULT & LIVE OPEN RESULT
// =========================================================================
$recordId = "RES" . substr(time(), -6);
$totalProcessed = 0;
$winnersCount = 0;
$lostCount = 0;
$totalPayout = 0;

// 1. MySQL Database Operation (Atomic Transaction)
if ($pdo) {
    try {
        $pdo->beginTransaction();

        $marketCheck = $pdo->prepare('SELECT market_id FROM markets WHERE market_name = :market FOR UPDATE');
        $marketCheck->execute([':market' => $market]);
        if (!$marketCheck->fetchColumn()) {
            $pdo->rollBack();
            http_response_code(404);
            echo json_encode(['status' => 'error', 'message' => 'Market not found.']);
            exit;
        }
        $previous = $pdo->prepare('SELECT result FROM market_results WHERE market_name = :market AND result_date = :date FOR UPDATE');
        $previous->execute([':market' => $market, ':date' => $date]);
        $previousResult = $previous->fetchColumn();
        if ($previousResult && ((explode('-', $previousResult)[0] !== $finalOpen) || (!str_ends_with($previousResult, '-***') && $previousResult !== $fullResult))) {
            $pdo->rollBack();
            http_response_code(409);
            echo json_encode(['status' => 'error', 'message' => 'Published result differs. Use result correction.']);
            exit;
        }

        // Update markets table latest result & status
        $stmt = $pdo->prepare("UPDATE markets SET result = :result, status = :status WHERE market_name = :market AND NOT EXISTS (SELECT 1 FROM market_results r WHERE r.market_name = markets.market_name AND r.result_date > :result_date)");
        $stmt->execute([':result' => $fullResult, ':status' => $marketStatus, ':market' => $market, ':result_date' => $date]);

        // Insert or update historical results table
        $stmt2 = $pdo->prepare("INSERT INTO market_results (market_name, result_date, open_panna, jodi, close_panna, result) 
                               VALUES (:market, :rdate, :open, :jodi, :close, :result) 
                               ON DUPLICATE KEY UPDATE open_panna = VALUES(open_panna), jodi = VALUES(jodi), close_panna = VALUES(close_panna), result = VALUES(result)");
        $stmt2->execute([
            ':market' => $market,
            ':rdate' => $date,
            ':open' => $finalOpen,
            ':jodi' => $finalJodi,
            ':close' => $finalClose,
            ':result' => $fullResult
        ]);

        // Settle Pending Bids for this market atomically
        $bidsStmt = $pdo->prepare("SELECT * FROM user_bids WHERE market_name = :market AND status = 'Pending' AND created_at >= :start AND created_at < :end FOR UPDATE");
        $bidsStmt->execute([':market' => $market, ':start' => $dayStart, ':end' => $dayEnd]);
        $pendingBids = $bidsStmt->fetchAll();
        $totalProcessed = 0;

        $updateBidStmt = $pdo->prepare("UPDATE user_bids SET status = :status WHERE bid_id = :id");
        $creditUserStmt = $pdo->prepare("UPDATE users SET wallet_balance = wallet_balance + :win WHERE mobile = :m1 OR mobile = :m2");
        $stmtFetchBal = $pdo->prepare("SELECT wallet_balance FROM users WHERE mobile = :m1 OR mobile = :m2 FOR UPDATE");

        foreach ($pendingBids as $pb) {
            if (str_starts_with($pb['user_phone'], 'removed_')) throw new RuntimeException('Anonymized account history requires review before settlement.');
            if (!bidReadyForSettlement($pb['game_type'], $pb['session'], $isLiveOpenOnly)) continue;
            $totalProcessed++;
            $isWin = checkBidWin($pb['game_type'], $pb['session'], $pb['digit'], $openAnk, $finalOpen, $closeAnk, $finalClose, $finalJodi);
            if ($isWin) {
                $winAmount = gamePayout($pb['amount'], $pb['game_type'], $settlementRates);
                $updateBidStmt->execute([':status' => 'Won', ':id' => $pb['bid_id']]);
                $cleanPhone = preg_replace('/[^0-9]/', '', $pb['user_phone']);
                if (strlen($cleanPhone) > 10) $cleanPhone = substr($cleanPhone, -10);

                $stmtFetchBal->execute([':m1' => $cleanPhone, ':m2' => '+91' . $cleanPhone]);
                $owners = $stmtFetchBal->fetchAll();
                if (count($owners) !== 1) throw new RuntimeException('Bid owner missing or ambiguous.');
                $oldBal = $owners[0]['wallet_balance'];
                $newBal = pointsDecimal(pointsMinor($oldBal) + pointsMinor($winAmount));

                $creditUserStmt->execute([':win' => $winAmount, ':m1' => $cleanPhone, ':m2' => '+91' . $cleanPhone]);
                recordCreditLedgerEntry($pdo, $cleanPhone, 'CREDIT', $winAmount, $oldBal, $newBal, 'BET_WON', $pb['bid_id'], "Win on $market ({$pb['game_type']} [{$pb['digit']}])");
                publishWinNotification($pdo, $cleanPhone, $market, $date, (string)$winAmount);
                $winnersCount++;
                $totalPayout += pointsMinor($winAmount);
            } elseif (!$isLiveOpenOnly) {
                $updateBidStmt->execute([':status' => 'Lost', ':id' => $pb['bid_id']]);
                $lostCount++;
            } elseif ($isLiveOpenOnly && strtoupper($pb['session']) === 'OPEN') {
                $updateBidStmt->execute([':status' => 'Lost', ':id' => $pb['bid_id']]);
                $lostCount++;
            }
        }

        publishResultNotification($pdo, $market, $date, $fullResult, $isLiveOpenOnly ? 'open' : 'declared');
        $pdo->commit();
        triggerImmediateResultPush($pdo);
    } catch (\Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log("Declare result DB error: " . $e->getMessage());
        sendOperationalAlert('SETTLEMENT_FAILED', "Settlement Failed for $market", $e->getMessage());
        http_response_code(500);
        echo json_encode(["status" => "error", "message" => "Database settlement failed."]);
        exit;
    }
}

// Settle Pending Bids in JSON fallback
$jsonBidsFile = __DIR__ . '/bids_db.json';
if (!$pdo && file_exists($jsonBidsFile)) {
    $allBids = json_decode(file_get_contents($jsonBidsFile), true);
    if (is_array($allBids)) {
        $jsonUsersFile = __DIR__ . '/users_db.json';
        $uList = file_exists($jsonUsersFile) ? (json_decode(file_get_contents($jsonUsersFile), true) ?: []) : [];
        $bidsModified = false;
        $usersModified = false;

        foreach ($allBids as &$b) {
            $bMarket = $b['market'] ?? $b['market_name'] ?? '';
            $bStatus = $b['status'] ?? 'Pending';
            if ($bMarket === $market && $bStatus === 'Pending') {
                if (!$pdo) $totalProcessed++;
                $bGameType = $b['type'] ?? $b['game_type'] ?? '';
                $bSession = $b['session'] ?? 'OPEN';
                $bDigit = $b['digit'] ?? '';
                $isWin = checkBidWin($bGameType, $bSession, $bDigit, $openAnk, $finalOpen, $closeAnk, $finalClose, $finalJodi);

                if ($isWin) {
                    $winAmount = gamePayout($b['amount'] ?? 0, $bGameType, $settlementRates);
                    $b['status'] = 'Won';
                    $bidsModified = true;
                    if (!$pdo) {
                        $winnersCount++;
                        $totalPayout += pointsMinor($winAmount);
                    }

                    $bPhone = preg_replace('/[^0-9]/', '', $b['phone'] ?? $b['user_phone'] ?? '');
                    if (strlen($bPhone) > 10) $bPhone = substr($bPhone, -10);

                    foreach ($uList as &$u) {
                        $uMob = preg_replace('/[^0-9]/', '', $u['mobile'] ?? '');
                        if (strlen($uMob) > 10) $uMob = substr($uMob, -10);
                        if ($uMob === $bPhone) {
                            $u['wallet_balance'] = (float)($u['wallet_balance'] ?? 0) + $winAmount;
                            $usersModified = true;
                            break;
                        }
                    }
                    recordCreditLedgerEntry(null, $bPhone, 'CREDIT', $winAmount, 0, 0, 'BET_WON', $b['id'] ?? '', "Win on $market ({$bGameType} [{$bDigit}])");
                } elseif (!$isLiveOpenOnly) {
                    $b['status'] = 'Lost';
                    $bidsModified = true;
                    if (!$pdo) $lostCount++;
                } elseif ($isLiveOpenOnly && strtoupper($bSession) === 'OPEN') {
                    $b['status'] = 'Lost';
                    $bidsModified = true;
                    if (!$pdo) $lostCount++;
                }
            }
        }

        if ($bidsModified) {
            @file_put_contents($jsonBidsFile, json_encode($allBids, JSON_PRETTY_PRINT));
        }
        if ($usersModified) {
            @file_put_contents($jsonUsersFile, json_encode($uList, JSON_PRETTY_PRINT));
        }
    }
}

// 2. Persistent JSON Storage File
$totalPayout /= 100;
$jsonDbFile = __DIR__ . '/results_db.json';
$currentDb = !$pdo && file_exists($jsonDbFile) ? json_decode(file_get_contents($jsonDbFile), true) : [];
if (!is_array($currentDb)) $currentDb = [];

$record = [
    "id" => $recordId,
    "market" => $market,
    "date" => $date,
    "openPanna" => $finalOpen,
    "jodi" => $finalJodi,
    "closePanna" => $finalClose,
    "result" => $fullResult,
    "status" => $isLiveOpenOnly ? "LIVE RESULT (OPEN)" : "SAVED IN DATABASE",
    "market_status" => $marketStatus,
    "declaredAt" => date('d-m-Y H:i:s'),
    "entries_processed" => $totalProcessed,
    "winners" => $winnersCount,
    "lost" => $lostCount,
    "payout" => $totalPayout,
    "settlement_status" => "SETTLED"
];

$existingIndex = -1;
foreach ($currentDb as $idx => $r) {
    if (isset($r['market']) && isset($r['date']) && $r['market'] === $market && $r['date'] === $date) {
        $existingIndex = $idx;
        break;
    }
}

if ($existingIndex >= 0) {
    $currentDb[$existingIndex] = $record;
} else {
    array_unshift($currentDb, $record);
}

if (!$pdo) @file_put_contents($jsonDbFile, json_encode($currentDb, JSON_PRETTY_PRINT));

// Update markets_db.json as well
$jsonMarkets = __DIR__ . '/markets_db.json';
if (!$pdo && file_exists($jsonMarkets)) {
    $mList = json_decode(file_get_contents($jsonMarkets), true) ?: [];
    foreach ($mList as &$m) {
        if ($m['market_name'] === $market) {
            $m['result'] = $fullResult;
            $m['status'] = $marketStatus;
            break;
        }
    }
    @file_put_contents($jsonMarkets, json_encode($mList, JSON_PRETTY_PRINT));
}

logAdminAudit($pdo, $adminUser, 'DECLARE_RESULT', $market, "Declared $fullResult. Winners: $winnersCount, Total Credits Awarded: " . number_format($totalPayout, 2) . " pts");
sendOperationalAlert('RESULT_DECLARED', "Winner Result Declared: $market", "Result: $fullResult\nWinners: $winnersCount\nPayout: " . number_format($totalPayout, 2) . " pts\nProcessed: $totalProcessed");

echo json_encode([
    "status" => "success",
    "message" => $isLiveOpenOnly ? "Live Open Result [$fullResult] published! Close betting remains running." : "Winner Result [$fullResult] declared, bets settled ($winnersCount winners, " . number_format($totalPayout, 2) . " pts paid), and market closed!",
    "data" => $record
]);
?>
