<?php
require_once __DIR__ . '/game_rates.php';
require_once __DIR__ . '/service_status.php';

function publicSettingsSnapshot(PDO $pdo): array {
    $rows = $pdo->query("SELECT setting_key,setting_value FROM system_settings WHERE setting_key IN ('bonus_promotions','game_win_rates','terms_rules','homepage_apk_banner')")->fetchAll(PDO::FETCH_KEY_PAIR);
    $read = static function(string $key) use ($rows): array { $value=json_decode($rows[$key]??'{}',true); return is_array($value) ? $value : []; };
    $promotions = array_replace(['referral_bonus'=>'10','referral_enabled'=>false,'banner_enabled'=>false],array_intersect_key($read('bonus_promotions'),array_flip(['referral_bonus','referral_enabled','banner_enabled'])));
    foreach (['referral_enabled','banner_enabled'] as $flag) $promotions[$flag]=filter_var($promotions[$flag],FILTER_VALIDATE_BOOLEAN);
    $terms = ['autoDep'=>'100','manualDep'=>'500','minWth'=>'500','maxWth'=>'99999','noticeText'=>'','customTerms'=>''];
    $banner = array_replace(['enabled'=>false,'banner_html'=>''],array_intersect_key($read('homepage_apk_banner'),array_flip(['enabled','banner_html'])));
    $banner['enabled'] = filter_var($banner['enabled'],FILTER_VALIDATE_BOOLEAN);
    return ['status'=>'success','promotions'=>$promotions,'rates'=>array_replace(defaultGameRates(),array_intersect_key($read('game_win_rates'),defaultGameRates())),
        'rules'=>array_replace($terms,array_intersect_key($read('terms_rules'),$terms)),'banner'=>$banner,'availability'=>customerServiceStatus()];
}
