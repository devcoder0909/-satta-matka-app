<?php
// ==========================================================================
// Production Wallet Ledger Helper - Authoritative Balance & Audit Ledger
// MatkaBooking - https://matkabooking.online
// ==========================================================================

function getCreditLedgerJsonFile() {
    return __DIR__ . '/credit_ledger_db.json';
}

/**
 * Record a credit/debit transaction in the persistent ledger (MySQL + JSON fallback)
 *
 * @param PDO|null $pdo
 * @param string $userPhone
 * @param string $type 'CREDIT' or 'DEBIT'
 * @param float $amount
 * @param float $balanceBefore
 * @param float $balanceAfter
 * @param string $reason e.g. 'INITIAL_BONUS', 'BET_PLACED', 'BET_WON', 'RELOAD_PRACTICE_CREDITS', 'RESULT_CORRECTION_REVERSAL', 'RESULT_CORRECTION_WIN'
 * @param string|null $referenceId e.g. bid_id or market name
 * @param string|null $description
 * @return bool
 */
function recordCreditLedgerEntry($pdo, $userPhone, $type, $amount, $balanceBefore, $balanceAfter, $reason, $referenceId = null, $description = null) {
    $cleanPhone = preg_replace('/[^0-9]/', '', (string)$userPhone);
    if (strlen($cleanPhone) > 10) $cleanPhone = substr($cleanPhone, -10);

    $type = strtoupper(trim($type));
    $amount = (float)$amount;
    $balanceBefore = (float)$balanceBefore;
    $balanceAfter = (float)$balanceAfter;
    $reason = trim($reason);
    $createdAt = date('Y-m-d H:i:s');

    // 1. MySQL Execution
    if ($pdo) {
        try {
            $stmt = $pdo->prepare("INSERT INTO credit_ledger (user_phone, type, amount, balance_before, balance_after, reason, reference_id, description, created_at) 
                                   VALUES (:phone, :type, :amt, :b_before, :b_after, :reason, :ref_id, :descr, :created_at)");
            $stmt->execute([
                ':phone' => $cleanPhone,
                ':type' => $type,
                ':amt' => $amount,
                ':b_before' => $balanceBefore,
                ':b_after' => $balanceAfter,
                ':reason' => $reason,
                ':ref_id' => $referenceId,
                ':descr' => $description,
                ':created_at' => $createdAt
            ]);
        } catch (\PDOException $e) {
            throw $e;
        }
    }

    if ($pdo) return true;

    // 2. Persistent JSON Storage Fallback / Mirror
    $jsonFile = getCreditLedgerJsonFile();
    $records = file_exists($jsonFile) ? (json_decode(file_get_contents($jsonFile), true) ?: []) : [];
    if (!is_array($records)) $records = [];

    $newRecord = [
        "id" => count($records) + 1,
        "user_phone" => $cleanPhone,
        "type" => $type,
        "amount" => $amount,
        "balance_before" => $balanceBefore,
        "balance_after" => $balanceAfter,
        "reason" => $reason,
        "reference_id" => $referenceId,
        "description" => $description,
        "created_at" => $createdAt
    ];

    $records[] = $newRecord;
    @file_put_contents($jsonFile, json_encode($records, JSON_PRETTY_PRINT));
    return true;
}

/**
 * Fetch ledger activity for a specific user
 */
function getUserCreditLedger($pdo, $userPhone, $limit = 50) {
    $cleanPhone = preg_replace('/[^0-9]/', '', (string)$userPhone);
    if (strlen($cleanPhone) > 10) $cleanPhone = substr($cleanPhone, -10);

    $limit = max(1, min(100, (int)$limit));
    $results = [];

    if ($pdo) {
        try {
            $stmt = $pdo->prepare("SELECT * FROM credit_ledger WHERE user_phone = :p1 OR user_phone = :p2 ORDER BY id DESC LIMIT " . (int)$limit);
            $stmt->execute([':p1' => $cleanPhone, ':p2' => '+91' . $cleanPhone]);
            $results = $stmt->fetchAll();
        } catch (\PDOException $e) { throw $e; }
    }

    if (!$pdo) {
        $jsonFile = getCreditLedgerJsonFile();
        if (file_exists($jsonFile)) {
            $all = json_decode(file_get_contents($jsonFile), true) ?: [];
            if (is_array($all)) {
                $filtered = [];
                foreach (array_reverse($all) as $r) {
                    $rPhone = preg_replace('/[^0-9]/', '', $r['user_phone'] ?? '');
                    if (strlen($rPhone) > 10) $rPhone = substr($rPhone, -10);
                    if ($rPhone === $cleanPhone) {
                        $filtered[] = $r;
                        if (count($filtered) >= $limit) break;
                    }
                }
                $results = $filtered;
            }
        }
    }

    return $results;
}

/**
 * Reconcile user wallet balance against all committed ledger transactions
 */
function reconcileUserBalance($pdo, $userPhone) {
    $cleanPhone = preg_replace('/[^0-9]/', '', (string)$userPhone);
    if (strlen($cleanPhone) > 10) $cleanPhone = substr($cleanPhone, -10);

    $currentBalance = 0.0;
    $ledgerBalance = 0.0;
    $creditsTotal = 0.0;
    $debitsTotal = 0.0;

    // 1. Get current stored balance
    if ($pdo) {
        try {
            $stmt = $pdo->prepare("SELECT wallet_balance FROM users WHERE mobile = :p1 OR mobile = :p2");
            $stmt->execute([':p1' => $cleanPhone, ':p2' => '+91' . $cleanPhone]);
            $row = $stmt->fetch();
            if ($row) $currentBalance = (float)$row['wallet_balance'];
        } catch (\PDOException $e) { throw $e; }
    }

    if (!$pdo) {
        $usersFile = __DIR__ . '/users_db.json';
        if (file_exists($usersFile)) {
            $uList = json_decode(file_get_contents($usersFile), true) ?: [];
            foreach ($uList as $u) {
                $uMob = preg_replace('/[^0-9]/', '', $u['mobile'] ?? '');
                if (strlen($uMob) > 10) $uMob = substr($uMob, -10);
                if ($uMob === $cleanPhone) {
                    $currentBalance = (float)($u['wallet_balance'] ?? 0);
                    break;
                }
            }
        }
    }

    // 2. Sum up ledger credits and debits
    $records = [];
    if ($pdo) {
        try {
            $stmt = $pdo->prepare("SELECT type, amount FROM credit_ledger WHERE user_phone = :p1 OR user_phone = :p2");
            $stmt->execute([':p1' => $cleanPhone, ':p2' => '+91' . $cleanPhone]);
            $records = $stmt->fetchAll();
        } catch (\PDOException $e) { throw $e; }
    }

    if (!$pdo) {
        $jsonFile = getCreditLedgerJsonFile();
        if (file_exists($jsonFile)) {
            $all = json_decode(file_get_contents($jsonFile), true) ?: [];
            foreach ($all as $r) {
                $rPhone = preg_replace('/[^0-9]/', '', $r['user_phone'] ?? '');
                if (strlen($rPhone) > 10) $rPhone = substr($rPhone, -10);
                if ($rPhone === $cleanPhone) {
                    $records[] = $r;
                }
            }
        }
    }

    foreach ($records as $r) {
        $amt = (float)$r['amount'];
        if (strtoupper($r['type']) === 'CREDIT') {
            $creditsTotal += $amt;
        } else {
            $debitsTotal += $amt;
        }
    }

    $ledgerBalance = max(0.0, $creditsTotal - $debitsTotal);
    $diff = round(abs($currentBalance - $ledgerBalance), 2);
    $isReconciled = ($diff < 0.01);

    return [
        "user_phone" => $cleanPhone,
        "current_balance" => $currentBalance,
        "ledger_credits" => $creditsTotal,
        "ledger_debits" => $debitsTotal,
        "ledger_net" => $ledgerBalance,
        "difference" => $diff,
        "is_reconciled" => $isReconciled
    ];
}
?>
