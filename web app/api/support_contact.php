<?php
require_once __DIR__.'/config.php';

function supportWhatsAppNumber($value): ?string {
    if (!is_string($value) || !preg_match('/^\+?[0-9][0-9\s()\-]*$/D',trim($value))) return null;
    $phone=preg_replace('/\D/','',trim($value));
    if (strlen($phone)===10) $phone='91'.$phone;
    return preg_match('/^[1-9][0-9]{9,14}$/D',$phone) ? $phone : null;
}

function readSupportContact(?PDO $pdo): array {
    $settings=[];
    if ($pdo) {
        $q=$pdo->query("SELECT setting_value FROM system_settings WHERE setting_key='admin_payment_qr_config' LIMIT 1");
        $value=$q->fetchColumn();
        if ($value!==false) {
            $settings=json_decode($value,true,512,JSON_THROW_ON_ERROR);
            if (!is_array($settings)) throw new RuntimeException('Support configuration unavailable.');
        }
    }
    $configured=$settings['admin_whatsapp'] ?? (string)appConfig('ADMIN_WHATSAPP',getenv('WHATSAPP_ADMIN_PHONE') ?: '');
    $phone=supportWhatsAppNumber($configured);
    return ['available'=>$phone!==null,'whatsapp_number'=>$phone,
        'whatsapp_url'=>$phone!==null ? 'https://wa.me/'.$phone.'?text='.rawurlencode('Hello ' . (string)appConfig('BRAND_NAME', 'Carlo 567') . ' support, I need help with my account.') : null];
}
