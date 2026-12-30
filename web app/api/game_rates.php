<?php
// Rates are gross credits: the stake was already deducted when placing the bid.
function defaultGameRates(): array {
    return ['sd'=>'10 ka 95','jd'=>'10 ka 950','rb'=>'10 ka 950','sp'=>'10 ka 1450',
        'dp'=>'10 ka 2900','tp'=>'10 ka 7000','hs'=>'10 ka 10000','fs'=>'10 ka 100000'];
}

function pointsMinor($value): int {
    if (!is_string($value) && !is_int($value) && !is_float($value)) throw new InvalidArgumentException('Invalid points.');
    if (!preg_match('/^(0|[1-9][0-9]{0,7})(?:\.([0-9]{1,2}))?$/D', (string)$value, $m)) throw new InvalidArgumentException('Use points with at most two decimal places.');
    return (int)$m[1] * 100 + (int)str_pad($m[2] ?? '', 2, '0');
}

function pointsDecimal(int $minor): string {
    if ($minor < 0 || $minor > 9999999999) throw new OverflowException('Points exceed the supported balance.');
    return intdiv($minor, 100) . '.' . str_pad((string)($minor % 100), 2, '0', STR_PAD_LEFT);
}

function parseGameRate($value): array {
    if (!is_string($value) || !preg_match('/^\s*([0-9]+(?:\.[0-9]{1,2})?)\s+ka\s+([0-9]+(?:\.[0-9]{1,2})?)\s*$/iD', $value, $m)) throw new InvalidArgumentException('Use a rate such as 10 ka 95.');
    $base = pointsMinor($m[1]); $credit = pointsMinor($m[2]);
    if ($base <= 0 || $credit <= 0 || $credit > 1000000000) throw new InvalidArgumentException('Rate values must be positive and within the supported limit.');
    return [$base, $credit];
}

function loadGameRates($pdo): array {
    $rates = defaultGameRates();
    if ($pdo) {
        $raw = $pdo->query("SELECT setting_value FROM system_settings WHERE setting_key = 'game_win_rates' LIMIT 1")->fetchColumn();
        if ($raw !== false) {
            $saved = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
            if (!is_array($saved)) throw new RuntimeException('Invalid saved rates.');
            $rates = array_replace($rates, array_intersect_key($saved, $rates));
        }
    }
    foreach ($rates as $rate) parseGameRate($rate);
    return $rates;
}

function gameRateKey(string $game): string {
    $game = strtolower(trim($game));
    if (str_contains($game, 'single digit') || $game === 'odd even') return 'sd';
    if ($game === 'red bracket') return 'rb';
    if (str_contains($game, 'jodi')) return 'jd';
    if (preg_match('/^single pan(?:a|na)(?: bulk)?$/D', $game) || $game === 'panel group') return 'sp';
    if (preg_match('/^double pan(?:a|na)(?: bulk)?$/D', $game)) return 'dp';
    if (preg_match('/^triple pan(?:a|na)$/D', $game)) return 'tp';
    if ($game === 'half sangam') return 'hs';
    if ($game === 'full sangam') return 'fs';
    throw new InvalidArgumentException('Settlement rules are unavailable for this game.');
}

function gamePayout($amount, string $game, array $rates): string {
    [$base, $credit] = parseGameRate($rates[gameRateKey($game)]);
    $product = pointsMinor($amount) * $credit;
    if (!is_int($product)) throw new OverflowException('Payout exceeds the supported limit.');
    // Round each bid once to the nearest hundredth, with halves rounded up.
    return pointsDecimal(intdiv($product, $base) + (($product % $base) * 2 >= $base ? 1 : 0));
}

function bidReadyForSettlement(string $game, string $session, bool $openOnly): bool {
    $key = gameRateKey($game);
    return !$openOnly || (strtoupper($session) === 'OPEN' && !in_array($key, ['jd','rb','hs','fs'], true));
}
