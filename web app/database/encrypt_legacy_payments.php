<?php
// Back up the database and encryption key before running. This preserves financial amounts and references.
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require_once __DIR__.'/../api/db.php';require_once __DIR__.'/../api/finance_helper.php';financeDb($pdo);financeKey();
$count=0;
while(true){
    $pdo->beginTransaction();$s=$pdo->query('SELECT * FROM user_bank_details WHERE payment_encrypted IS NULL ORDER BY bank_id LIMIT 1 FOR UPDATE');$row=$s->fetch();
    if(!$row){$pdo->commit();break;}
    $details=['holder_name'=>$row['holder_name'],'bank_name'=>$row['bank_name'],'account_number'=>$row['account_number'],'ifsc'=>$row['ifsc_code'],'upi_id'=>$row['upi_id']];
    $token='enc:'.substr(hash_hmac('sha256',$row['account_number'],financeKey()),0,40);
    $pdo->prepare('UPDATE user_bank_details SET payment_encrypted=?,account_number=?,account_last_four=?,upi_id=? WHERE bank_id=?')->execute([financeEncrypt($details),$token,substr($row['account_number'],-4),preg_replace('/^(.).*@/','$1***@',$row['upi_id']??''),$row['bank_id']]);$pdo->commit();$count++;
}
while(true){
    $pdo->beginTransaction();$s=$pdo->query("SELECT txn_id,bank_details FROM transactions WHERE type='WITHDRAW' AND destination_encrypted IS NULL AND bank_details IS NOT NULL ORDER BY txn_id LIMIT 1 FOR UPDATE");$row=$s->fetch();
    if(!$row){$pdo->commit();break;}
    $pdo->prepare('UPDATE transactions SET destination_encrypted=?,destination_masked=?,bank_details=NULL WHERE txn_id=?')->execute([financeEncrypt(['legacy_details'=>$row['bank_details']]),'Legacy destination - administrator review required',$row['txn_id']]);$pdo->commit();$count++;
}
$pdo->exec("UPDATE credit_ledger SET description=REPLACE(reason,'_',' ') WHERE reason IN ('WITHDRAW','WITHDRAWAL_REFUND')");
echo "Encrypted $count legacy payment records. Financial balances and amounts unchanged.\n";
