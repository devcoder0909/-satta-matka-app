<?php
header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
require_once __DIR__.'/db.php'; require_once __DIR__.'/finance_helper.php';
try {
    financeDb($pdo); initSessionIfNeeded(); $admin=isAdminAuthenticated(); $phone=financePhone($_SESSION['user_phone']??''); session_write_close();
    if(!$admin&&strlen($phone)!==10) financeFail('Authentication required.',401);
    if($_SERVER['REQUEST_METHOD']!=='GET') financeFail('Method not allowed.',405);
    $s=$pdo->prepare('SELECT user_phone,screenshot_url FROM transactions WHERE req_code=?'); $s->execute([financeText($_GET['req_code']??'',50)]); $txn=$s->fetch();
    if(!$txn||(!$admin&&financePhone($txn['user_phone'])!==$phone)) financeFail('Screenshot not found.',404);
    $value=$txn['screenshot_url']??'';
    if(preg_match('/^private:([a-f0-9]{48}\.(?:jpg|png|webp))$/D',$value,$m)) $path=rtrim(appConfig('PAYMENT_UPLOAD_DIR',dirname(__DIR__).'/private/payments'),'/\\').DIRECTORY_SEPARATOR.$m[1];
    elseif(preg_match('~^assets/uploads/deposits/(dep_[a-f0-9]+_\d+\.(?:jpg|png|webp))$~D',$value,$m)) $path=dirname(__DIR__).'/assets/uploads/deposits/'.$m[1];
    else financeFail('Screenshot not found.',404);
    if(!is_file($path)) financeFail('Screenshot not found.',404);
    $mime=class_exists('finfo')?(new finfo(FILEINFO_MIME_TYPE))->file($path):(@getimagesize($path)['mime']??null);
    if(!in_array($mime,['image/jpeg','image/png','image/webp'],true)) financeFail('Screenshot unavailable.',404);
    header('Content-Type: '.$mime); header('Content-Disposition: inline; filename="payment-image"'); readfile($path);
} catch(Throwable $e) { financeRespondError($e,$pdo); }
