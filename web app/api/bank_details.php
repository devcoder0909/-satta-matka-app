<?php
header('Content-Type: application/json'); header('Cache-Control: no-store');
require_once __DIR__.'/db.php'; require_once __DIR__.'/finance_helper.php';
function bankPublic(array $row): array {
    unset($row['payment_encrypted']);
    $row['account_number']='****'.($row['account_last_four']??substr($row['account_number'],-4));
    if(!empty($row['upi_id'])) $row['upi_id']=preg_replace('/^(.).*@/','$1***@',$row['upi_id']);
    $row['status']='SAVED'; return $row;
}
try {
    financeDb($pdo);
    if($_SERVER['REQUEST_METHOD']==='GET'&&($_GET['action']??'')==='all') {
        requireAdminAuth(); session_write_close();
        $rows=$pdo->query('SELECT bank_id,user_phone,holder_name,bank_name,account_number,account_last_four,ifsc_code,upi_id,status,created_at FROM user_bank_details ORDER BY bank_id DESC LIMIT 250')->fetchAll();
        echo json_encode(['status'=>'success','data'=>array_map('bankPublic',$rows)]);exit;
    }
    $phone=financeUser();financeAccount($pdo,$phone);
    if($_SERVER['REQUEST_METHOD']==='GET') {
        $s=$pdo->prepare('SELECT bank_id,user_phone,holder_name,bank_name,account_number,account_last_four,ifsc_code,upi_id,status,created_at FROM user_bank_details WHERE user_phone IN (?,?) ORDER BY bank_id DESC LIMIT 1');$s->execute([$phone,'+91'.$phone]);$row=$s->fetch();
        echo json_encode(['status'=>'success','data'=>$row?bankPublic($row):null]);exit;
    }
    if($_SERVER['REQUEST_METHOD']!=='POST')financeFail('Method not allowed.',405);
    financeRate($pdo,'save-bank:'.$phone,10);$input=json_decode(file_get_contents('php://input'),true)??[];
    if(($input['save_consent']??false)!==true)financeFail('Confirm that you want to save these payment details.');
    [$method,$details]=financeDestination(['method'=>'BANK','destination'=>['holder_name'=>$input['holder_name']??'','bank_name'=>$input['bank_name']??'','account_number'=>$input['account_number']??'','confirm_account_number'=>$input['confirm_account_number']??'','ifsc'=>$input['ifsc_code']??'']]);
    $upi=financeText($input['upi_id']??'');if($upi!==''){[, $u]=financeDestination(['method'=>'UPI','destination'=>['upi_id'=>$upi]]);$details['upi_id']=$u['upi_id'];}
    $token='enc:'.substr(hash_hmac('sha256',$details['account_number'],financeKey()),0,40);$last=substr($details['account_number'],-4);$encrypted=financeEncrypt($details);
    $pdo->beginTransaction();financeAccount($pdo,$phone,true);
    $pdo->prepare("INSERT INTO user_bank_details(user_phone,holder_name,bank_name,account_number,account_last_four,ifsc_code,upi_id,payment_encrypted,status) VALUES (?,?,?,?,?,?,?,?,'PENDING') ON DUPLICATE KEY UPDATE holder_name=VALUES(holder_name),bank_name=VALUES(bank_name),ifsc_code=VALUES(ifsc_code),upi_id=VALUES(upi_id),payment_encrypted=VALUES(payment_encrypted),account_last_four=VALUES(account_last_four)")->execute([$phone,$details['holder_name'],$details['bank_name'],$token,$last,$details['ifsc'],$upi?preg_replace('/^(.).*@/','$1***@',$upi):'', $encrypted]);
    $pdo->commit();echo json_encode(['status'=>'success','message'=>'Payment details saved securely. Account ownership has not been verified.']);
} catch(Throwable $e){financeRespondError($e,$pdo);}
