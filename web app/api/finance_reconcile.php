<?php
header('Content-Type: application/json'); header('Cache-Control: no-store');
require_once __DIR__.'/db.php'; require_once __DIR__.'/finance_helper.php';
requireAdminAuth(); session_write_close();
try {
    financeDb($pdo); if($_SERVER['REQUEST_METHOD']!=='GET') financeFail('Method not allowed.',405);
    $after=max(0,(int)($_GET['after']??0)); $pdo->beginTransaction();
    $users=$pdo->query('SELECT user_id,mobile,wallet_balance FROM users WHERE user_id>'.$after.' ORDER BY user_id LIMIT 100')->fetchAll(); $issues=[];
    foreach($users as $u){
        $phone=financePhone($u['mobile']); $s=$pdo->prepare('SELECT id,type,amount,balance_before,balance_after FROM credit_ledger WHERE user_phone IN (?,?) ORDER BY id');$s->execute([$phone,'+91'.$phone]);
        $last=null;$count=0;
        while($l=$s->fetch()){
            $before=financeMoney($l['balance_before']);$end=financeMoney($l['balance_after']);$delta=financeMoney($l['amount'])*($l['type']==='CREDIT'?1:-1);
            if(($last!==null&&$last!==$before)||$before+$delta!==$end)$issues[]=['user_id'=>$u['user_id'],'ledger_id'=>$l['id'],'issue'=>'Ledger chain mismatch'];
            if($count===0&&$before!==0)$issues[]=['user_id'=>$u['user_id'],'issue'=>'Opening balance requires historical verification','opening_balance'=>$l['balance_before']];
            $last=$end;$count++;
        }
        if(($last??0)!==financeMoney($u['wallet_balance']))$issues[]=['user_id'=>$u['user_id'],'issue'=>'Wallet does not match final ledger balance','wallet'=>$u['wallet_balance'],'ledger_balance'=>$last===null?null:financeDecimal($last)];
    }
    $duplicates=$pdo->query("SELECT reference_id,reason,type,COUNT(*) count FROM credit_ledger WHERE reason IN ('DEPOSIT','WITHDRAW','WITHDRAWAL_REFUND') GROUP BY reference_id,reason,type HAVING COUNT(*)>1 LIMIT 100")->fetchAll();
    $mismatches=$pdo->query("SELECT t.req_code,t.type,t.status,t.amount,COALESCE(SUM(CASE WHEN l.reason='DEPOSIT' AND l.type='CREDIT' THEN l.amount ELSE 0 END),0) deposit_credit,COALESCE(SUM(CASE WHEN l.reason='WITHDRAW' AND l.type='DEBIT' THEN l.amount ELSE 0 END),0) withdrawal_debit,COALESCE(SUM(CASE WHEN l.reason='WITHDRAWAL_REFUND' AND l.type='CREDIT' THEN l.amount ELSE 0 END),0) refund_credit FROM transactions t LEFT JOIN credit_ledger l ON l.reference_id=t.req_code GROUP BY t.txn_id,t.req_code,t.type,t.status,t.amount HAVING (t.type='DEPOSIT' AND deposit_credit<>IF(t.status='SUCCESS',t.amount,0)) OR (t.type='WITHDRAW' AND (withdrawal_debit<>t.amount OR refund_credit<>IF(t.status IN ('REJECTED','FAILED'),t.amount,0))) LIMIT 100")->fetchAll();
    $pdo->commit(); echo json_encode(['status'=>'success','report'=>['read_only'=>true,'users_checked'=>count($users),'next_after'=>count($users)===100?end($users)['user_id']:null,'issues'=>$issues,'duplicate_operations'=>$duplicates,'request_ledger_mismatches'=>$mismatches,'financial_issue_limit'=>100]]);
} catch(Throwable $e){financeRespondError($e,$pdo);}
