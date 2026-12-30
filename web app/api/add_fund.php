<?php
header('Content-Type: application/json'); header('Cache-Control: no-store');
require_once __DIR__.'/db.php'; require_once __DIR__.'/finance_helper.php';
$storedPath=null;
try {
    financeDb($pdo); $phone=financeUser();
    if($_SERVER['REQUEST_METHOD']!=='POST') financeFail('Method not allowed.',405);
    financeRate($pdo,'deposit:'.$phone);
    $input=json_decode(file_get_contents('php://input'),true); if(!is_array($input)) $input=$_POST;
    $amount=financeMoney($input['amount']??''); $utr=strtoupper(financeText($input['utr']??'',35));
    if(($input['mode']??'QR')!=='QR') financeFail('Unsupported deposit method.');
    $terms=$pdo->query("SELECT setting_value FROM system_settings WHERE setting_key='terms_rules'")->fetchColumn(); $terms=json_decode($terms?:'{}',true)?:[];
    if($amount<financeMoney($terms['autoDep']??'100')||$amount>50000000) financeFail('Amount is outside deposit limits.');
    if(!preg_match('/^[A-Z0-9]{6,35}$/D',$utr)) financeFail('Enter a valid alphanumeric UTR / reference (6-35 characters).');
    $screenshot=null;
    if(isset($_FILES['screenshot'])&&$_FILES['screenshot']['error']!==UPLOAD_ERR_NO_FILE) {
        $file=$_FILES['screenshot'];
        if($file['error']!==UPLOAD_ERR_OK||$file['size']>5*1024*1024||!is_uploaded_file($file['tmp_name'])) financeFail('Screenshot upload failed or exceeds 5 MB.');
        $image=@getimagesize($file['tmp_name']);
        $mime=class_exists('finfo')?(new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']):($image['mime']??null);
        $ext=['image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp'][$mime]??null;
        if(!$ext||!$image||($image['mime']??'')!==$mime||$image[0]*$image[1]>40000000) financeFail('Upload a valid PNG, JPEG or WebP image.');
        $dir=appConfig('PAYMENT_UPLOAD_DIR',dirname(__DIR__).'/private/payments');
        if(!is_dir($dir)&&!mkdir($dir,0700,true)) throw new RuntimeException('Upload storage unavailable');
        $name=bin2hex(random_bytes(24)).'.'.$ext; $storedPath=rtrim($dir,'/\\').DIRECTORY_SEPARATOR.$name;
        if(!move_uploaded_file($file['tmp_name'],$storedPath)) throw new RuntimeException('Upload storage failed');
        $screenshot='private:'.$name;
    }
    $pdo->beginTransaction(); $user=financeAccount($pdo,$phone,true);
    $s=$pdo->prepare('SELECT * FROM transactions WHERE utr_number=?'); $s->execute([$utr]); $existing=$s->fetch();
    if($existing) financeFail('This UTR / reference has already been submitted.',409);
    $req='REQ'.strtoupper(bin2hex(random_bytes(12)));
    $pdo->prepare("INSERT INTO transactions(req_code,user_phone,user_name,type,method,amount,net_amount,utr_number,screenshot_url,status,created_at,updated_at) VALUES (?,?,?,'DEPOSIT','QR Code Deposit (UPI)',?,?,?,?,'PENDING',NOW(),NOW())")->execute([$req,$phone,$user['full_name'],financeDecimal($amount),financeDecimal($amount),$utr,$screenshot]);
    $s=$pdo->prepare('SELECT * FROM transactions WHERE req_code=?'); $s->execute([$req]); $txn=$s->fetch();
    financeEvent($pdo,$txn,null,'PENDING','user:'.$user['user_id']); $pdo->commit(); $storedPath=null;
    $out=financePublic($txn); $out['mode']='QR'; $out['utr']=$utr; $out['whatsapp_url']=financeWhatsapp($pdo,$txn);
    echo json_encode(['status'=>'success','message'=>'Deposit submitted. Balance updates after administrator verification.','data'=>$out]);
} catch(Throwable $e) {
    if($storedPath&&is_file($storedPath)) unlink($storedPath);
    if($e instanceof PDOException&&$e->getCode()==='23000') $e=new FinanceError('This reference has already been submitted.',409);
    financeRespondError($e,$pdo);
}
