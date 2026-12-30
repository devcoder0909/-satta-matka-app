<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET') {
    define('ALLOW_DB_UNAVAILABLE_FOR_TERMS', true);
}
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/audit_helper.php';
require_once __DIR__ . '/terms_store.php';
require_once __DIR__ . '/finance_helper.php';
try {
    if ($_SERVER['REQUEST_METHOD'] === 'GET') { echo json_encode(['status' => 'success', 'rules' => readTermsRules($pdo)]); exit; }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') { header('Allow: GET, POST'); http_response_code(405); echo json_encode(['status' => 'error', 'message' => 'Method not allowed.']); exit; }
    $admin = requireAdminAuth();
    $input = json_decode(file_get_contents('php://input'), true) ?? $_POST;
    $rules = [];
    foreach (['autoDep','manualDep','minWth','maxWth'] as $key) {
        $value = $input[$key] ?? null;
        $amount=financeMoney($value);
        if ($amount < 100 || $amount > 9999999900) throw new InvalidArgumentException('Enter valid limits with up to two decimal places.');
        $rules[$key] = financeDecimal($amount);
    }
    if ((float)$rules['maxWth'] < (float)$rules['minWth']) throw new InvalidArgumentException('Daily limit must be at least the minimum withdrawal.');
    foreach (['noticeText','customTerms'] as $key) {
        $value = $input[$key] ?? '';
        if (!is_string($value) || mb_strlen($value) > 5000) throw new InvalidArgumentException('Rules text is too long.');
        $rules[$key] = trim($value);
    }
    if ($pdo) {
        $pdo->beginTransaction();
        // Serialize the two settings editors before checking the current fee.
        $saved=$pdo->query("SELECT setting_key,setting_value FROM system_settings WHERE setting_key IN ('terms_rules','withdrawal_config') ORDER BY setting_key FOR UPDATE")->fetchAll(PDO::FETCH_KEY_PAIR);
        $withdrawal=json_decode($saved['withdrawal_config']??'{}',true);
        if (!is_array($withdrawal)) throw new RuntimeException('Invalid saved withdrawal settings.');
        if (financeMoney($withdrawal['fee']??'0') >= financeMoney($rules['minWth'])) throw new InvalidArgumentException('Minimum withdrawal must be greater than the withdrawal fee. Update the fee first.');
        $pdo->prepare("INSERT INTO system_settings (setting_key,setting_value) VALUES ('terms_rules',?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)")->execute([json_encode($rules, JSON_THROW_ON_ERROR)]);
        $pdo->commit();
    } else {
        if (file_put_contents(__DIR__.'/terms_rules_db.json', json_encode($rules), LOCK_EX) === false) throw new RuntimeException('Storage failed');
    }
    logAdminAudit($pdo, $admin, 'UPDATE_TERMS', 'system_settings', 'Rules updated');
    echo json_encode(['status' => 'success', 'rules' => $rules]);
} catch (InvalidArgumentException | FinanceError $e) { if ($pdo && $pdo->inTransaction()) $pdo->rollBack(); http_response_code(400); echo json_encode(['status' => 'error', 'message' => $e->getMessage()]); }
catch (Throwable $e) { if ($pdo && $pdo->inTransaction()) $pdo->rollBack(); databaseFailure($e); }
