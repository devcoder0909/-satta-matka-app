<?php
// Included by auth.php after request-origin and database checks.
if (in_array($action, ['capture_referral', 'referral_info', 'change_pin'], true)) {
    try {
        if (!$pdo) throw new RuntimeException('Account service unavailable.', 503);
        require_once __DIR__ . '/referral_helper.php';
        if ($action === 'capture_referral') {
            require_once __DIR__ . '/rate_limit.php';
            consumeAccessAttempt('referral_capture', 30, 900);
            $code = accountText($input, 'code');
            if (empty($_SESSION['user_id']) && empty($_SESSION['referral_user_id'])) {
                $id = resolveReferral($pdo, $code);
                if ($id) $_SESSION['referral_user_id'] = $id;
            }
            echo json_encode(['success' => true]);
            exit;
        }
        $phone = (string)($_SESSION['user_phone'] ?? '');
        $stmt = $pdo->prepare("SELECT user_id, mobile, password_hash, status FROM users WHERE mobile IN (?, ?) AND status='active' LIMIT 1");
        $stmt->execute([$phone, '+91'.$phone]);
        $user = $stmt->fetch();
        if ($phone === '' || !$user) throw new RuntimeException('Please log in.', 401);
        if ($action === 'referral_info') {
            $code = 'MB'.(1000+(int)$user['user_id']);
            $pdo->prepare('INSERT IGNORE INTO referral_codes (user_id,code) VALUES (?,?)')->execute([$user['user_id'],$code]);
            $stmt=$pdo->prepare('SELECT code FROM referral_codes WHERE user_id=?'); $stmt->execute([$user['user_id']]);
            $code=$stmt->fetchColumn();
            if (!$code) throw new RuntimeException('Referral sharing unavailable.',503);
            $settings=referralSettings($pdo);
            $bannerEnabled = in_array($settings['banner_enabled'] ?? false, [true, 1, '1', 'true'], true);
            echo json_encode(['success'=>true,'url'=>canonicalAppUrl().'/?ref='.rawurlencode($code),'code'=>$code,'enabled'=>referralEnabled($settings),'banner_enabled'=>$bannerEnabled,'reward'=>$settings['referral_bonus']??'0']);
            exit;
        }
        require_once __DIR__.'/rate_limit.php';
        consumeAccessAttempt('change_pin:'.$user['user_id'],5,900);
        $current=accountText($input,'current_password');
        $pin=accountText($input,'pin');
        if (!preg_match('/^[0-9]{4}$/D',$pin) || $pin!==accountText($input,'confirm_pin')) throw new RuntimeException('Enter matching 4-digit PINs.',400);
        if (!password_verify($current,$user['password_hash'])) throw new RuntimeException('Current PIN or password is incorrect.',401);
        $hash=password_hash($pin,PASSWORD_BCRYPT);
        $stmt=$pdo->prepare("UPDATE users SET password_hash=?,mpin='',failed_login_attempts=0,last_failed_login=NULL WHERE user_id=? AND password_hash=? AND status='active'");
        $stmt->execute([$hash,$user['user_id'],$user['password_hash']]);
        if ($stmt->rowCount()!==1) throw new RuntimeException('Account changed. Please log in again.',409);
        session_regenerate_id(true);
        echo json_encode(['success'=>true,'message'=>'PIN updated.']);
    } catch (Throwable $e) {
        $code=in_array($e->getCode(),[400,401,409,429,503],true)?$e->getCode():503;
        http_response_code($code);
        echo json_encode(['success'=>false,'message'=>$code===503?'Account service unavailable. Please retry.':$e->getMessage()]);
    }
    exit;
}
