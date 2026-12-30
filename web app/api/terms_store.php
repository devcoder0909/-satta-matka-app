<?php
function readTermsRules($pdo) {
    $defaults = ['autoDep' => '100', 'manualDep' => '500', 'minWth' => '500', 'maxWth' => '99999', 'noticeText' => '', 'customTerms' => ''];
    if ($pdo) {
        try {
            $stmt = $pdo->query("SELECT setting_value FROM system_settings WHERE setting_key = 'terms_rules'");
            $value = $stmt ? $stmt->fetchColumn() : false;
            if ($value) {
                $decoded = json_decode($value, true);
                if (is_array($decoded)) {
                    return array_merge($defaults, $decoded);
                }
            }
        } catch (\Throwable $e) {
            error_log('Failed to read terms_rules from DB: ' . $e->getMessage());
        }
    }
    $file = __DIR__ . '/terms_rules_db.json';
    if (is_file($file)) {
        try {
            $raw = file_get_contents($file);
            $data = $raw ? json_decode($raw, true) : null;
            if (is_array($data)) {
                return array_merge($defaults, $data);
            }
        } catch (\Throwable $e) {}
    }
    return $defaults;
}
