<?php
header('Content-Type: application/json'); header('Cache-Control: no-store');
require_once __DIR__.'/db.php'; require_once __DIR__.'/finance_helper.php';
try {
    financeDb($pdo); $phone=financeUser();
    if($_SERVER['REQUEST_METHOD']!=='POST') financeFail('Use POST to submit a withdrawal.',405);
    financeRate($pdo,'withdraw:'.$phone);
    $input=json_decode(file_get_contents('php://input'),true)??[];
    $key=financeText($input['idempotency_key']??'',80);
    if(!preg_match('/^[A-Za-z0-9_-]{16,80}$/D',$key)) financeFail('A valid request key is required.');
    if(($input['confirmed']??false)!==true) financeFail('Review and confirm your withdrawal first.');
    $amount=financeMoney($input['amount']??''); [$method,$details,$masked]=financeDestination($input);
    $hash=hash('sha256',json_encode([$amount,$method,$details]));
    $pdo->beginTransaction(); $user=financeAccount($pdo,$phone,true);
    $find=$pdo->prepare("SELECT * FROM transactions WHERE user_phone=? AND type='WITHDRAW' AND idempotency_key=?"); $find->execute([$phone,$key]); $txn=$find->fetch();
    if($txn) {
        if(!hash_equals($txn['payload_hash'],$hash)) financeFail('This request key was already used for different details.',409);
    } else {
        $config=financeConfig($pdo);
        if(!$config['enabled']) financeFail('Withdrawals are temporarily unavailable.');
        if(($input['config_version']??'')!==$config['version']) financeFail('Withdrawal settings changed. Refresh and review the latest fee and limits.',409);
        $fee=financeMoney($config['fee']);
        if($amount<financeMoney($config['minimum'])||$amount>financeMoney($config['maximum'])||$fee>=$amount) financeFail('Amount is outside the configured withdrawal limits.');
        $daily=$pdo->prepare("SELECT COALESCE(SUM(amount),0) FROM transactions WHERE user_phone IN (?,?) AND type='WITHDRAW' AND status NOT IN ('REJECTED','FAILED') AND created_at >= CURRENT_DATE()"); $daily->execute([$phone,'+91'.$phone]);
        if(financeMoney($daily->fetchColumn())+$amount>financeMoney($config['daily_limit'])) financeFail('Daily withdrawal limit exceeded.');
        if($amount>financeMoney($user['wallet_balance'])) financeFail('Insufficient available balance.');
        $req='WDR'.strtoupper(bin2hex(random_bytes(12)));
        $pdo->prepare("INSERT INTO transactions(req_code,user_phone,user_name,type,method,amount,fee,net_amount,idempotency_key,payload_hash,destination_encrypted,destination_masked,status,created_at,updated_at) VALUES (?,?,?,'WITHDRAW',?,?,?,?,?,?,?,?,'PENDING',NOW(),NOW())")->execute([$req,$phone,$user['full_name'],$method,financeDecimal($amount),financeDecimal($fee),financeDecimal($amount-$fee),$key,$hash,financeEncrypt($details),$masked]);
        $ledger=financeLedger($pdo,$user,'DEBIT',$amount,'WITHDRAW',$req);
        $find=$pdo->prepare('SELECT * FROM transactions WHERE req_code=?'); $find->execute([$req]); $txn=$find->fetch();
        financeEvent($pdo,$txn,null,'PENDING','user:'.$user['user_id'],'',$ledger);
    }
    $pdo->commit(); $out=financePublic($txn); $out['whatsapp_url']=financeWhatsapp($pdo,$txn);
    echo json_encode(['status'=>'success','data'=>$out]);
} catch(Throwable $e) { financeRespondError($e,$pdo); }
