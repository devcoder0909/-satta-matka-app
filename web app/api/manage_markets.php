<?php
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/audit_helper.php';
require_once __DIR__ . '/market_store.php';
header('Cache-Control: no-store');
$adminUser = requireAdminAuth();
$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'GET') {
    try { marketResponse(['status' => 'success', 'data' => readMarkets($pdo)]); }
    catch (Throwable $e) { marketError('Markets are temporarily unavailable.', 503); }
}
if ($method !== 'POST') {
    header('Allow: GET, POST');
    marketError('Method not allowed.', 405);
}
// JSON-only writes plus same-origin checks prevent cross-site form submissions.
if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site') marketError('Request origin rejected.', 403);
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
if ($origin !== '' && $origin !== $scheme . '://' . ($_SERVER['HTTP_HOST'] ?? '')) marketError('Request origin rejected.', 403);
if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') marketError('JSON body required.', 415);
$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) marketError('Invalid JSON.');
$action = $input['action'] ?? '';
if (!is_string($action) || !in_array($action, ['add', 'create', 'update', 'edit', 'delete', 'toggle_status'], true)) marketError('Unsupported action.');
$create = in_array($action, ['add', 'create'], true);
$edit = in_array($action, ['update', 'edit'], true);
$fields = ($create || $edit) ? normalizeMarketInput($input) : [];
if ($action === 'toggle_status') {
    $status = $input['status'] ?? '';
    if ($status === 'open') $status = 'running';
    if (!in_array($status, ['running', 'closed'], true)) marketError('Invalid market status.');
    $fields = ['status' => $status];
}
$id = $input['market_id'] ?? null;
if ($id !== null && $id !== '' && filter_var($id, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) === false) marketError('Invalid market ID.');
$name = $input['market_name'] ?? '';
if (!is_string($name)) marketError('Invalid market name.');
if (!$create && !$id && $name === '') marketError('Market ID is required.');
$lock = null;
try {
    if ($pdo) {
        $pdo->beginTransaction();
        if ($create) {
            $fields += ['result' => '***_**_***', 'panel_chart_url' => '', 'jodi_chart_url' => ''];
            $columns = array_keys($fields);
            $stmt = $pdo->prepare('INSERT INTO markets (' . implode(', ', $columns) . ') VALUES (' . implode(', ', array_fill(0, count($columns), '?')) . ')');
            $stmt->execute(array_values($fields));
            $record = ['market_id' => (int)$pdo->lastInsertId()] + $fields;
        } else {
            $where = $id ? 'market_id = ?' : 'market_name = ?';
            $value = $id ?: $name;
            $suffix = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : '';
            $stmt = $pdo->prepare('SELECT market_id FROM markets WHERE ' . $where . $suffix);
            $stmt->execute([$value]);
            $ids = $stmt->fetchAll(PDO::FETCH_COLUMN);
            if (count($ids) !== 1) { $pdo->rollBack(); marketError(count($ids) ? 'Use the market ID.' : 'Market not found.', count($ids) ? 409 : 404); }
            $id = $ids[0];
            if ($action === 'delete') {
                $pdo->prepare('DELETE FROM markets WHERE market_id = ?')->execute([$id]);
            } else {
                $set = implode(', ', array_map(fn($key) => "$key = ?", array_keys($fields)));
                $pdo->prepare("UPDATE markets SET $set WHERE market_id = ?")->execute([...array_values($fields), $id]);
            }
            $record = ['market_id' => (int)$id] + $fields;
        }
        $pdo->commit();
    } else {
        if (!marketFileMode()) throw new RuntimeException('Database unavailable');
        $lock = fopen(__DIR__ . '/markets_db.json.lock', 'c');
        if (!$lock || !flock($lock, LOCK_EX)) throw new RuntimeException('Store busy');
        $markets = readMarketFile();
        if ($create) {
            $id = $markets ? max(array_column($markets, 'market_id')) + 1 : 1;
            $record = ['market_id' => $id] + $fields + ['result' => '***_**_***', 'panel_chart_url' => '', 'jodi_chart_url' => ''];
            $markets[] = $record;
        } else {
            $matches = array_keys(array_filter($markets, fn($m) => $id ? (string)$m['market_id'] === (string)$id : $m['market_name'] === $name));
            if (count($matches) !== 1) { flock($lock, LOCK_UN); fclose($lock); marketError(count($matches) ? 'Use the market ID.' : 'Market not found.', count($matches) ? 409 : 404); }
            $key = $matches[0];
            $record = array_replace($markets[$key], $fields);
            if ($action === 'delete') unset($markets[$key]); else $markets[$key] = $record;
        }
        $temporary = tempnam(__DIR__, 'market_');
        try {
            $json = json_encode(array_values($markets), JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
            if (file_put_contents($temporary, $json) !== strlen($json) || !rename($temporary, __DIR__ . '/markets_db.json')) throw new RuntimeException('Store write failed');
        } finally { if (is_file($temporary)) unlink($temporary); }
        flock($lock, LOCK_UN); fclose($lock); $lock = null;
    }
    logAdminAudit($pdo, $adminUser, strtoupper($action) . '_MARKET', (string)$record['market_id'], 'Market configuration updated');
    marketResponse(['status' => 'success', 'message' => 'Market saved.', 'data' => $record], $create ? 201 : 200);
} catch (Throwable $e) {
    if ($pdo && $pdo->inTransaction()) $pdo->rollBack();
    if (is_resource($lock)) { flock($lock, LOCK_UN); fclose($lock); }
    error_log('Market write failed: ' . $e->getMessage());
    marketError('Unable to save market. Please retry.', 503);
}
