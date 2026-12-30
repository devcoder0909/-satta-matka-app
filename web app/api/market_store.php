<?php
require_once __DIR__ . '/market_validation.php';

function marketResponse($data, $code = 200) {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
function marketError($message, $code = 400) {
    marketResponse(['status' => 'error', 'message' => $message], $code);
}
function marketFileMode() {
    return appConfig('MARKET_STORAGE') !== 'database' || getenv('TEST_MODE') || getenv('SKIP_DB_CONNECT');
}
function readMarketFile() {
    $file = __DIR__ . '/markets_db.json';
    if (!is_file($file)) return require __DIR__ . '/market_defaults.php';
    $data = json_decode(file_get_contents($file), true, 512, JSON_THROW_ON_ERROR);
    if (!is_array($data) || !array_is_list($data)) throw new RuntimeException('Invalid market store');
    return $data;
}
function readMarkets($pdo) {
    if ($pdo) {
        $rows = $pdo->query('SELECT m.market_id, m.market_name, m.category, m.open_time, m.close_time, m.result, m.status, m.panel_chart_url, m.jodi_chart_url, (SELECT MAX(r.result_date) FROM market_results r WHERE r.market_name = m.market_name) AS latest_result_date FROM markets m ORDER BY m.market_id')->fetchAll();
        foreach ($rows as &$row) {
            $row = marketStateForToday($row, $row['latest_result_date'], date('Y-m-d'));
            unset($row['latest_result_date']);
        }
        unset($row);
        return $rows;
    }
    if (!marketFileMode()) throw new RuntimeException('Database unavailable');
    return readMarketFile();
}
function marketStateForToday(array $market, $latestResultDate, string $today): array {
    if ($latestResultDate && $latestResultDate < $today && preg_match('/^[0-9]{3}[-_]/', $market['result'] ?? '')) {
        $market['result'] = '***_**_***';
        $market['status'] = 'running';
    }
    return $market;
}
function normalizeMarketInput($input) {
    foreach (['market_name', 'category', 'open_time', 'close_time', 'status', 'panel_chart_url', 'jodi_chart_url'] as $key) {
        if (isset($input[$key]) && !is_string($input[$key])) marketError('Invalid market field.');
    }
    $name = trim($input['market_name'] ?? '');
    if ($name === '' || mb_strlen($name) > 100 || preg_match('/[<>"\'\\\\\x00-\x1F]/u', $name)) marketError('Enter a valid market name (up to 100 characters).');
    $category = strtolower($input['category'] ?? 'day');
    $status = strtolower($input['status'] ?? 'running');
    if (!in_array($category, ['day', 'night'], true) || !in_array($status, ['running', 'closed'], true)) marketError('Invalid category or status.');
    $data = ['market_name' => $name, 'category' => $category, 'status' => $status];
    foreach (['open_time', 'close_time'] as $key) {
        $time = strtoupper(trim($input[$key] ?? ''));
        if (!preg_match('/^(0?[1-9]|1[0-2]):[0-5][0-9] (AM|PM)$/', $time)) marketError('Use a valid time, for example 09:30 AM.');
        $data[$key] = $time;
    }
    foreach (['panel_chart_url', 'jodi_chart_url'] as $key) {
        if (array_key_exists($key, $input)) {
            $url = validateChartUrl($input[$key]);
            if ($url === false) marketError('Use an approved HTTPS chart URL.');
            $data[$key] = $url;
        }
    }
    return $data;
}
