<?php
header('Content-Type: application/json'); header('Cache-Control: no-store');
require_once __DIR__.'/db.php'; require_once __DIR__.'/finance_helper.php';
try {
    financeDb($pdo); $phone=financeUser();
    if($_SERVER['REQUEST_METHOD']!=='GET') financeFail('Method not allowed.',405);
    $pdo->beginTransaction(); $user=financeAccount($pdo,$phone);
    if (isset($_GET['req_code'])) {
        $s=$pdo->prepare('SELECT '.financeTransactionColumns().' FROM transactions WHERE req_code=? AND user_phone IN (?,?)');
        $s->execute([financeText($_GET['req_code'],50),$phone,'+91'.$phone]); $request=$s->fetch();
        if(!$request)financeFail('Request not found.',404);
        $out=financePublic($request);
        $s=$pdo->prepare('SELECT previous_status,new_status,reason,payout_reference,ledger_id,created_at FROM financial_events WHERE req_code=? ORDER BY id');
        $s->execute([$request['req_code']]);$out['events']=$s->fetchAll();
        $s=$pdo->prepare('SELECT id,type,amount,balance_before,balance_after,reason,created_at FROM credit_ledger WHERE reference_id=? ORDER BY id');
        $s->execute([$request['req_code']]);$out['ledger']=$s->fetchAll();
        $pdo->commit();echo json_encode(['status'=>'success','data'=>$out]);exit;
    }
    if (isset($_GET['request_key'])) {
        $s=$pdo->prepare("SELECT ".financeTransactionColumns()." FROM transactions WHERE user_phone=? AND type='WITHDRAW' AND idempotency_key=?");
        $s->execute([$phone,financeText($_GET['request_key'],80)]); $request=$s->fetch(); $pdo->commit();
        echo json_encode(['status'=>'success','data'=>$request?financePublic($request):null]); exit;
    }
    $s=$pdo->prepare("SELECT COALESCE(SUM(amount),0) FROM transactions WHERE user_phone IN (?,?) AND type='WITHDRAW' AND status IN ('PENDING','APPROVED','PROCESSING')"); $s->execute([$phone,'+91'.$phone]); $pending=$s->fetchColumn();
    if (isset($_GET['summary'])) {
        $pdo->commit(); echo json_encode(['status'=>'success','user_id'=>$user['user_id'],'balance'=>$user['wallet_balance'],'pending'=>$pending]); exit;
    }
    if (isset($_GET['config'])) {
        $config=financeConfig($pdo); $pdo->commit();
        echo json_encode(['status'=>'success','user_id'=>$user['user_id'],'balance'=>$user['wallet_balance'],'pending'=>$pending,'config'=>$config]); exit;
    }
    $filter=financeText($_GET['filter']??'ALL',10); $page=financePage($_GET['page']??1);
    if(!in_array($filter,['ALL','CREDIT','DEBIT','DEPOSIT','WITHDRAW'],true)) financeFail('Invalid wallet filter.');
    $args=[$phone,'+91'.$phone]; $where='user_phone IN (?,?)';
    if(in_array($filter,['CREDIT','DEBIT'],true)) {
        $where.=' AND type=?'; $args[]=$filter;
        $s=$pdo->prepare('SELECT COUNT(*) FROM credit_ledger WHERE '.$where); $s->execute($args); $total=(int)$s->fetchColumn();
        $pages=max(1,(int)ceil($total/25)); $page=min($page,$pages); $offset=($page-1)*25;
        $s=$pdo->prepare('SELECT id,type,amount,balance_before,balance_after,reason,reference_id,created_at FROM credit_ledger WHERE '.$where.' ORDER BY id DESC LIMIT 25 OFFSET '.$offset);
    } else {
        if(in_array($filter,['DEPOSIT','WITHDRAW'],true)) { $where.=' AND type=?'; $args[]=$filter; }
        $s=$pdo->prepare('SELECT COUNT(*) FROM transactions WHERE '.$where); $s->execute($args); $total=(int)$s->fetchColumn();
        $pages=max(1,(int)ceil($total/25)); $page=min($page,$pages); $offset=($page-1)*25;
        $s=$pdo->prepare('SELECT '.financeTransactionColumns().' FROM transactions WHERE '.$where.' ORDER BY txn_id DESC LIMIT 25 OFFSET '.$offset);
    }
    $s->execute($args); $rows=$s->fetchAll();
    if(!in_array($filter,['CREDIT','DEBIT'],true)) $rows=array_map('financePublic',$rows);
    $s=$pdo->prepare("SELECT e.id,e.req_code,e.new_status AS status,CONCAT(t.type,' ',e.req_code,': ',LOWER(e.new_status)) AS message,e.created_at FROM financial_events e JOIN transactions t ON t.req_code=e.req_code WHERE t.user_phone IN (?,?) ORDER BY e.id DESC LIMIT 10"); $s->execute([$phone,'+91'.$phone]); $notifications=$s->fetchAll();
    $config=financeConfig($pdo); $pdo->commit();
    echo json_encode(['status'=>'success','balance'=>$user['wallet_balance'],'pending'=>$pending,'config'=>$config,'data'=>$rows,'total'=>$total,'page'=>$page,'pages'=>$pages,'notifications'=>$notifications]);
} catch(Throwable $e) { financeRespondError($e,$pdo); }
