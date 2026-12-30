<?php
header('Content-Type: application/json');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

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
require_once 'ledger_helper.php';
require_once __DIR__ . '/game_rates.php';
require_once __DIR__ . '/market_store.php';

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

$sessionPhone = $_SESSION['user_phone'] ?? '';

// Restrict gameplay: Only authenticated users may play
if (empty($sessionPhone)) {
    http_response_code(401);
    echo json_encode(["status" => "error", "message" => "Authentication required. Please login to place bids."]);
    exit;
}

$rawInput = file_get_contents('php://input');
$input = json_decode($rawInput, true);
if (!empty($rawInput) && $input === null && json_last_error() !== JSON_ERROR_NONE) {
    http_response_code(400);
    echo json_encode(["status" => "error", "message" => "Malformed JSON payload."]);
    exit;
}
if (!$input) {
    $input = $_POST;
}

if (!$input || empty($input['market']) || empty($input['bids'])) {
    http_response_code(400);
    echo json_encode(["status" => "error", "message" => "Invalid bid parameters"]);
    exit;
}

$userPhone = $sessionPhone;
$userName = $_SESSION['user_name'] ?? 'Player';
// Database row locks protect bids; release the unrelated browser session lock.
session_write_close();

foreach (['market', 'session', 'game_type'] as $field) {
    if (isset($input[$field]) && !is_string($input[$field])) {
        http_response_code(400); echo json_encode(['status'=>'error','message'=>'Invalid bid field.']); exit;
    }
}
$market = trim($input['market']);
$session = strtoupper(trim($input['session'] ?? 'OPEN'));
$gameType = trim($input['game_type'] ?? 'Single Digit');
$validSessions = ['OPEN', 'CLOSE'];
if ($market === '' || strlen($market) > 100 || !in_array($session, $validSessions, true)) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Invalid market or session.']);
    exit;
}
$bids = is_array($input['bids'] ?? null) ? $input['bids'] : [];
if (count($bids) === 0 || count($bids) > 100) {
    echo json_encode(["status" => "error", "message" => "Please submit between 1 and 100 valid bids per request."]);
    exit;
}
$clientIds = [];
foreach ($bids as $b) {
    if (!is_array($b)) { http_response_code(400); echo json_encode(['status' => 'error', 'message' => 'Invalid bid.']); exit; }
    if (isset($b['id'])) {
        if (!is_string($b['id']) || !preg_match('/^[A-Za-z0-9_-]{6,50}$/D', $b['id']) || isset($clientIds[$b['id']])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Invalid or repeated bid reference.']);
            exit;
        }
        $clientIds[$b['id']] = true;
    }
}

$totalMinor = 0;
foreach ($bids as $b) {
    $amountInput = $b['amount'] ?? null;
    try { $amountMinor = pointsMinor($amountInput); }
    catch (InvalidArgumentException $e) { http_response_code(422); echo json_encode(['status'=>'error','message'=>$e->getMessage()]); exit; }
    if ((!is_string($b['digit'] ?? null) && !is_int($b['digit'] ?? null)) || (isset($b['session']) && !is_string($b['session']))) {
        http_response_code(400); echo json_encode(['status'=>'error','message'=>'Invalid bid selection.']); exit;
    }
    $amt = is_numeric($amountInput) ? (float)$amountInput : NAN;
    $bidSession = strtoupper(trim((string)($b['session'] ?? $session)));
    if ($amountMinor < 500 || !is_finite($amt) || $amt > 50000 || round($amt, 2) !== $amt || !in_array($bidSession, $validSessions, true)) {
        http_response_code(422);
        echo json_encode(["status" => "error", "message" => "Each bid must be between Rs 5 and Rs 50,000."]);
        exit;
    }
    $totalMinor += $amountMinor;
}
$totalAmount = pointsDecimal($totalMinor);

$createdAt = date('Y-m-d H:i:s');

// 1. Server-Side Market Status & Schedule Validation
$jsonMarketsFile = __DIR__ . '/markets_db.json';
$allMarkets = [];
if (!$pdo && empty($allMarkets) && file_exists($jsonMarketsFile)) {
    $mList = json_decode(file_get_contents($jsonMarketsFile), true) ?: [];
    foreach ($mList as $m) {
        if (strcasecmp($m['market_name'] ?? '', $market) === 0) {
            $allMarkets[] = $m;
            break;
        }
    }
}

if (!$pdo && empty($allMarkets)) {
    http_response_code(404);
    echo json_encode(["status" => "error", "message" => "Market not found."]);
    exit;
}

function marketBidError($mInfo, $bidSession, $gameType) {
    $mStatus = strtolower(trim($mInfo['status'] ?? 'running'));
    if ($mStatus === 'closed' || $mStatus === 'settled') {
        return 'Market is closed for bidding.';
    }
    $needsBoth = stripos($gameType, 'jodi') !== false || stripos($gameType, 'sangam') !== false || stripos($gameType, 'bracket') !== false;
    if (preg_match('/^[0-9]{3}[-_]/', $mInfo['result'] ?? '') && ($bidSession === 'OPEN' || $needsBoth)) {
        return 'Open result is already declared.';
    }

    // Time window validation
    $isTestBypass = (!empty($_SERVER['HTTP_X_TEST_BYPASS_TIME']) && (getenv('TEST_MODE') || getenv('DB_TEST_SQLITE') || getenv('APP_ENV') === 'testing' || appConfig('APP_ENV') === 'testing'));
    if (!empty($mInfo['open_time']) && !empty($mInfo['close_time']) && !$isTestBypass) {
        $nowTs = time();
        $openTs = strtotime(date('Y-m-d ') . $mInfo['open_time']);
        $closeTs = strtotime(date('Y-m-d ') . $mInfo['close_time']);
        $overnight = $closeTs <= $openTs;
        if ($overnight) {
            $closeTs += 86400;
        }

        $needsBoth = stripos($gameType, 'jodi') !== false || stripos($gameType, 'sangam') !== false || stripos($gameType, 'bracket') !== false;
        if ($bidSession === 'OPEN' || $needsBoth) {
            if ($nowTs >= $openTs) return 'Open session bidding has closed.';
        } elseif ($bidSession === 'CLOSE') {
            if ($nowTs >= $closeTs || ($overnight && $nowTs < $openTs)) return 'Close session bidding has closed.';
        }
    }
    return null;
}
if (!$pdo) {
    foreach ($bids as $b) {
        $error = marketBidError($allMarkets[0], strtoupper(trim((string)($b['session'] ?? $session))), $gameType);
        if ($error) { http_response_code(409); echo json_encode(['status' => 'error', 'message' => $error]); exit; }
    }
}

// 2. Server-Side Game Rules & Selection Validation
$supportedGame = preg_match('/^(single digit(?: bulk)?|jodi digit(?: bulk)?|single pan(?:a|na)(?: bulk)?|double pan(?:a|na)(?: bulk)?|triple pan(?:a|na)|group jodi|digit based jodi|odd even|red bracket|panel group|half sangam|full sangam)$/iD', $gameType);
if (!$supportedGame) {
    http_response_code(422);
    echo json_encode(['status' => 'error', 'message' => 'This game is unavailable until its rules are configured.']);
    exit;
}
foreach ($bids as $b) {
    $digit = trim((string)($b['digit'] ?? ''));
    $amt = (float)($b['amount'] ?? 0);

    if ($amt < 5) {
        http_response_code(422);
        echo json_encode(["status" => "error", "message" => "Minimum bid amount is Rs 5."]);
        exit;
    }

    $gt = strtolower($gameType);
    if (strpos($gt, 'single digit') !== false) {
        if (!preg_match('/^[0-9]$/', $digit)) {
            http_response_code(422);
            echo json_encode(["status" => "error", "message" => "Single Digit must be a digit from 0 to 9."]);
            exit;
        }
    } elseif (strpos($gt, 'odd even') !== false || strpos($gt, 'odd_even') !== false) {
        // A parity choice is five separate digit bids at the single-digit rate.
        if (!preg_match('/^[0-9]$/', $digit)) {
            http_response_code(422);
            echo json_encode(["status" => "error", "message" => "Odd Even must contain a single digit from 0 to 9."]);
            exit;
        }
    } elseif (strpos($gt, 'jodi') !== false || strpos($gt, 'red bracket') !== false) {
        if (!preg_match('/^[0-9]{2}$/', $digit)) {
            http_response_code(422);
            echo json_encode(["status" => "error", "message" => "Jodi must contain exactly two digits."]);
            exit;
        }
    } elseif (strpos($gt, 'half sangam') !== false) {
        if (!preg_match('/^([0-9]{3}\s*[\*x×]\s*[0-9]|[0-9]\s*[\*x×]\s*[0-9]{3})$/iu', $digit)) {
            http_response_code(422);
            echo json_encode(["status" => "error", "message" => "Half Sangam must be pana x ank or ank x pana."]);
            exit;
        }
    } elseif (strpos($gt, 'full sangam') !== false) {
        if (!preg_match('/^[0-9]{3}\s*[\*x×]\s*[0-9]{3}$/iu', $digit)) {
            http_response_code(422);
            echo json_encode(["status" => "error", "message" => "Full Sangam must be open pana x close pana."]);
            exit;
        }
    } elseif (strpos($gt, 'panna') !== false || strpos($gt, 'pana') !== false || strpos($gt, 'motor') !== false || strpos($gt, 'panel') !== false) {
        if (!preg_match('/^[0-9]{3}$/', $digit)) {
            http_response_code(422);
            echo json_encode(["status" => "error", "message" => "Pana must contain exactly three digits."]);
            exit;
        }
        $uniqueDigits = count(array_unique(str_split($digit)));
        $expected = str_starts_with($gt, 'single pan') ? 3 : (str_starts_with($gt, 'double pan') ? 2 : (str_starts_with($gt, 'triple pan') ? 1 : null));
        if ($expected !== null && $uniqueDigits !== $expected) {
            http_response_code(422); echo json_encode(['status'=>'error','message'=>'Panel digits do not match the selected game.']); exit;
        }
    }
}

$newBalance = null;

// 1. MySQL Operations: Deduct Balance & Insert Bids
if ($pdo) {
    try {
        $pdo->beginTransaction();

        $isSqlite = ($pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite');
        $forUpdate = $isSqlite ? '' : ' FOR UPDATE';

        $mStmt = $pdo->prepare('SELECT market_name, status, open_time, close_time, result FROM markets WHERE market_name = ? LIMIT 1' . $forUpdate);
        $mStmt->execute([$market]);
        $marketRow = $mStmt->fetch();
        if (!$marketRow) {
            $pdo->rollBack();
            http_response_code(404);
            echo json_encode(['status' => 'error', 'message' => 'Market not found.']);
            exit;
        }
        if (preg_match('/^[0-9]{3}[-_]/', $marketRow['result'] ?? '')) {
            $latestResult = $pdo->prepare('SELECT MAX(result_date) FROM market_results WHERE market_name = ?');
            $latestResult->execute([$market]);
            $marketRow = marketStateForToday($marketRow, $latestResult->fetchColumn(), date('Y-m-d'));
        }
        // Fetch current user balance with FOR UPDATE lock to prevent race conditions
        $stmtUser = $pdo->prepare("SELECT wallet_balance, status FROM users WHERE mobile = :m1 OR mobile = :m2" . $forUpdate);
        $stmtUser->execute([':m1' => $userPhone, ':m2' => '+91' . $userPhone]);
        $owners = $stmtUser->fetchAll();
        if (count($owners) > 1) throw new RuntimeException('Ambiguous account; balance review required.');
        $userData = $owners[0] ?? null;

        if (!$userData) {
            $pdo->rollBack();
            http_response_code(401);
            echo json_encode(["status" => "error", "message" => "Account unavailable. Please log in again."]);
            exit;
        }
        if ($userData) {
            if (strtolower($userData['status'] ?? '') !== 'active') {
                $pdo->rollBack();
                echo json_encode(["status" => "error", "message" => "Account suspended. Cannot place bets."]);
                exit;
            }

            $currentBal = $userData['wallet_balance'];
            if (count($clientIds) === count($bids)) {
                $ids = array_keys($clientIds);
                $existingStmt = $pdo->prepare('SELECT bid_id, user_phone, market_name, session, game_type, digit, amount FROM user_bids WHERE bid_id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')');
                $existingStmt->execute($ids);
                $existingRows = $existingStmt->fetchAll(PDO::FETCH_ASSOC);
                if ($existingRows) {
                    $submitted = array_column($bids, null, 'id');
                    $same = count($existingRows) === count($bids);
                    foreach ($existingRows as $existing) {
                        $bid = $submitted[$existing['bid_id']] ?? null;
                        if (!$bid || $existing['user_phone'] !== $userPhone || $existing['market_name'] !== $market || $existing['session'] !== strtoupper(trim((string)($bid['session'] ?? $session))) || $existing['game_type'] !== $gameType || $existing['digit'] !== trim((string)$bid['digit']) || (float)$existing['amount'] !== (float)$bid['amount']) { $same = false; break; }
                    }
                    $pdo->rollBack();
                    if (!$same) {
                        http_response_code(409);
                        echo json_encode(['status' => 'error', 'message' => 'Bid reference already used. Refresh and retry.']);
                    } else {
                        echo json_encode(['status' => 'success', 'message' => 'Bids already recorded.', 'new_balance' => $currentBal, 'data' => ['market' => $market, 'total_bids' => count($bids), 'total_amount' => $totalAmount, 'new_balance' => $currentBal, 'already_processed' => true]]);
                    }
                    exit;
                }
            }
            foreach ($bids as $b) {
                $error = marketBidError($marketRow, strtoupper(trim((string)($b['session'] ?? $session))), $gameType);
                if ($error) { $pdo->rollBack(); http_response_code(409); echo json_encode(['status' => 'error', 'message' => $error]); exit; }
            }
            if ($currentBal < $totalAmount) {
                $pdo->rollBack();
                echo json_encode([
                    "status" => "error", 
                    "message" => "Insufficient wallet balance (Available: " . number_format($currentBal, 2) . " pts, Required: " . number_format($totalAmount, 2) . " pts)."
                ]);
                exit;
            }

            // Deduct balance atomically
            $stmtDeduct = $pdo->prepare("UPDATE users SET wallet_balance = wallet_balance - :amount WHERE mobile = :m1 OR mobile = :m2");
            $stmtDeduct->execute([':amount' => $totalAmount, ':m1' => $userPhone, ':m2' => '+91' . $userPhone]);
            $newBalance = pointsDecimal(pointsMinor($currentBal) - $totalMinor);
            recordCreditLedgerEntry($pdo, $userPhone, 'DEBIT', $totalAmount, $currentBal, $newBalance, 'BET_PLACED', $market, "Placed " . count($bids) . " bet(s) on $market ($gameType)");
        }

        // Insert Bids atomically
        $stmtBid = $pdo->prepare("INSERT INTO user_bids (bid_id, user_name, user_phone, market_name, session, game_type, digit, amount, status, created_at) 
                                  VALUES (:bid_id, :user_name, :user_phone, :market_name, :session, :game_type, :digit, :amount, 'Pending', :created_at)");
        foreach ($bids as $b) {
            $bidId = !empty($b['id']) ? trim($b['id']) : ('BID' . date('YmdHis') . '_' . bin2hex(random_bytes(4)));
            $stmtBid->execute([
                ':bid_id' => $bidId,
                ':user_name' => $userName,
                ':user_phone' => $userPhone,
                ':market_name' => $market,
                ':session' => strtoupper(trim((string)($b['session'] ?? $session))),
                ':game_type' => $gameType,
                ':digit' => trim((string)$b['digit']),
                ':amount' => pointsDecimal(pointsMinor($b['amount'])),
                ':created_at' => $createdAt
            ]);
        }

        $pdo->commit();
    } catch (\Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log("Bid placement error: " . $e->getMessage());
        http_response_code(500);
        echo json_encode(["status" => "error", "message" => "Database error occurred while processing bets. Please retry."]);
        exit;
    }
}

// Fallback JSON update (Only when running without active database connection)
$jsonUsersFile = __DIR__ . '/users_db.json';
if (!$pdo && $newBalance === null) {
    if (file_exists($jsonUsersFile)) {
        $fp = fopen($jsonUsersFile, 'c+');
        if ($fp && flock($fp, LOCK_EX)) {
            $content = stream_get_contents($fp);
            $uList = json_decode($content, true) ?: [];
            foreach ($uList as &$u) {
                $uMob = preg_replace('/[^0-9]/', '', $u['mobile'] ?? '');
                if (strlen($uMob) > 10) $uMob = substr($uMob, -10);
                if ($uMob === $userPhone) {
                    $currentBal = (float)($u['wallet_balance'] ?? 0);
                    if ($currentBal < $totalAmount) {
                        flock($fp, LOCK_UN);
                        fclose($fp);
                        echo json_encode([
                            "status" => "error", 
                            "message" => "Insufficient wallet balance (Available: " . number_format($currentBal, 2) . " pts, Required: " . number_format($totalAmount, 2) . " pts)."
                        ]);
                        exit;
                    }
                    $u['wallet_balance'] = max(0, $currentBal - $totalAmount);
                    $newBalance = $u['wallet_balance'];
                    recordCreditLedgerEntry(null, $userPhone, 'DEBIT', $totalAmount, $currentBal, $newBalance, 'BET_PLACED', $market, "Placed " . count($bids) . " bet(s) on $market ($gameType)");
                    break;
                }
            }
            ftruncate($fp, 0);
            rewind($fp);
            fwrite($fp, json_encode($uList, JSON_PRETTY_PRINT));
            fflush($fp);
            flock($fp, LOCK_UN);
            fclose($fp);
        }
    }
}

// Persist bids to JSON storage only for offline/fallback mode
if (!$pdo) {
    $jsonBidsFile = __DIR__ . '/bids_db.json';
    $fpBids = fopen($jsonBidsFile, 'c+');
    if ($fpBids && flock($fpBids, LOCK_EX)) {
        $content = stream_get_contents($fpBids);
        $allBids = json_decode($content, true) ?: [];
        foreach ($bids as $b) {
            $bidId = !empty($b['id']) ? trim($b['id']) : ('BID' . date('YmdHis') . '_' . bin2hex(random_bytes(4)));
            $allBids[] = [
                "id" => $bidId,
                "bid_id" => $bidId,
                "user" => $userName,
                "user_name" => $userName,
                "phone" => $userPhone,
                "user_phone" => $userPhone,
                "market" => $market,
                "market_name" => $market,
                "session" => $session,
                "type" => $gameType,
                "game_type" => $gameType,
                "digit" => (string)($b['digit'] ?? ''),
                "amount" => (float)($b['amount'] ?? 0),
                "status" => "Pending",
                "created_at" => $createdAt
            ];
        }
        ftruncate($fpBids, 0);
        rewind($fpBids);
        fwrite($fpBids, json_encode($allBids, JSON_PRETTY_PRINT));
        fflush($fpBids);
        flock($fpBids, LOCK_UN);
        fclose($fpBids);
    }
}

echo json_encode([
    "status" => "success",
    "message" => "🎉 " . count($bids) . " Bets totaling " . number_format($totalAmount, 2) . " pts placed successfully!",
    "new_balance" => $newBalance,
    "data" => [
        "market" => $market,
        "game_type" => $gameType,
        "session" => $session,
        "total_bids" => count($bids),
        "total_amount" => $totalAmount,
        "new_balance" => $newBalance,
        "status" => "Confirmed",
        "digits" => array_column($bids, 'digit')
    ]
]);
?>
