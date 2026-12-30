<?php
header('Content-Type: application/json'); header('Cache-Control: no-store');
require_once __DIR__.'/db.php'; require_once __DIR__.'/finance_helper.php';
$admin=requireAdminAuth(); session_write_close();
try {
    financeDb($pdo);
    if($_SERVER['REQUEST_METHOD']==='GET') {
        if(isset($_GET['req_code'])) {
            $s=$pdo->prepare('SELECT '.financeTransactionColumns().' FROM transactions WHERE req_code=?'); $s->execute([financeText($_GET['req_code'],50)]); $txn=$s->fetch();
            if(!$txn) financeFail('Request not found.',404);
            $data=financePublic($txn);
            $s=$pdo->prepare('SELECT * FROM financial_events WHERE req_code=? ORDER BY id'); $s->execute([$txn['req_code']]); $data['events']=$s->fetchAll();
            $s=$pdo->prepare('SELECT id,type,amount,balance_before,balance_after,reason,reference_id,created_at FROM credit_ledger WHERE reference_id=? ORDER BY id'); $s->execute([$txn['req_code']]); $data['ledger']=$s->fetchAll();
            echo json_encode(['status'=>'success','data'=>$data]); exit;
        }
        foreach (['type','status','search','sort'] as $key) if (isset($_GET[$key]) && !is_string($_GET[$key])) financeFail('Invalid transaction filter.');
        $where=[]; $args=[];
        if(in_array($_GET['type']??'', ['DEPOSIT','WITHDRAW'],true)) { $where[]='type=?'; $args[]=$_GET['type']; }
        if(in_array($_GET['status']??'', ['PENDING','APPROVED','PROCESSING','PAID','REJECTED','FAILED','SUCCESS'],true)) { $where[]='status=?'; $args[]=$_GET['status']; }
        if (($_GET['status']??'')==='IN_PROGRESS') $where[]="status IN ('APPROVED','PROCESSING')";
        $search=financeText($_GET['search']??'',100);
        if($search!=='') { $where[]='(req_code LIKE ? OR user_name LIKE ? OR user_phone LIKE ? OR payout_reference LIKE ? OR utr_number LIKE ? OR admin_note LIKE ?)'; array_push($args,...array_fill(0,6,'%'.$search.'%')); }
        $clause=$where?' WHERE '.implode(' AND ',$where):'';
        $page=financePage($_GET['page']??1); $limit=isset($_GET['page'])?25:200;
        $sort=['date'=>'created_at DESC,txn_id DESC','amount'=>'amount DESC,txn_id DESC','oldest'=>'created_at ASC,txn_id ASC'][$_GET['sort']??'date']??'created_at DESC,txn_id DESC';
        $s=$pdo->prepare('SELECT COUNT(*) FROM transactions'.$clause); $s->execute($args); $total=(int)$s->fetchColumn();
        $pages=max(1,(int)ceil($total/$limit)); $page=min($page,$pages);
        $s=$pdo->prepare('SELECT '.financeTransactionColumns().' FROM transactions'.$clause.' ORDER BY '.$sort.' LIMIT '.$limit.' OFFSET '.(($page-1)*$limit)); $s->execute($args);
        $counts=($_GET['type']??'')==='DEPOSIT' ? null : $pdo->query("SELECT status,COUNT(*) AS count FROM transactions WHERE type='WITHDRAW' GROUP BY status")->fetchAll(PDO::FETCH_KEY_PAIR);
        echo json_encode(['status'=>'success','data'=>array_map('financePublic',$s->fetchAll()),'total'=>$total,'page'=>$page,'pages'=>$pages,'limit'=>$limit,'counts'=>$counts]); exit;
    }
    if($_SERVER['REQUEST_METHOD']!=='POST') financeFail('Method not allowed.',405);
    financeRate($pdo,'admin-finance:'.$admin,60);
    $input=json_decode(file_get_contents('php://input'),true)??[];
    $req=financeText($input['req_code']??'',50); $action=financeText($input['action']??'',20);
    // The account is always locked before its request, matching withdrawal submission.
    $s=$pdo->prepare('SELECT user_phone FROM transactions WHERE req_code=?'); $s->execute([$req]); $phone=$s->fetchColumn();
    if(!$phone) financeFail('Request not found.',404);
    $pdo->beginTransaction();
    // Suspended users still need refunds and settlement of existing requests.
    $s=$pdo->prepare('SELECT user_id,mobile,wallet_balance FROM users WHERE mobile IN (?,?) ORDER BY user_id FOR UPDATE'); $s->execute([financePhone($phone),'+91'.financePhone($phone)]); $users=$s->fetchAll();
    if(count($users)!==1) financeFail('Account requires manual investigation.',409); $user=$users[0];
    $s=$pdo->prepare('SELECT * FROM transactions WHERE req_code=? FOR UPDATE'); $s->execute([$req]); $txn=$s->fetch();
    if($action==='REVEAL') {
        if($txn['type']!=='WITHDRAW') financeFail('Not a withdrawal.');
        $details=$txn['destination_encrypted']?financeDecrypt($txn['destination_encrypted']):['legacy_details'=>$txn['bank_details']??''];
        $pdo->prepare('INSERT INTO admin_audit_logs(admin_user,action,target,details,ip_address,created_at) VALUES (?,?,?,?,?,NOW())')->execute([$admin,'REVEAL_PAYOUT_DESTINATION',$req,'Destination viewed',$_SERVER['REMOTE_ADDR']??'']);
        $pdo->commit(); echo json_encode(['status'=>'success','data'=>$details]); exit;
    }
    $map=$txn['type']==='DEPOSIT'?['APPROVE'=>'SUCCESS','REJECT'=>'REJECTED']:['APPROVE'=>'APPROVED','PROCESS'=>'PROCESSING','PAID'=>'PAID','REJECT'=>'REJECTED','FAIL'=>'FAILED'];
    if(!isset($map[$action])) financeFail('Invalid action.'); $next=$map[$action];
    if($txn['status']===$next) { $pdo->commit(); echo json_encode(['status'=>'success','new_status'=>$next,'data'=>financePublic($txn)]); exit; }
    $allowed=['PENDING'=>['APPROVED','SUCCESS','REJECTED'],'APPROVED'=>['PROCESSING','PAID','FAILED'],'PROCESSING'=>['PAID','FAILED']];
    if(!in_array($next,$allowed[$txn['status']]??[],true)) financeFail('Request status changed. Refresh before continuing.',409);
    if(isset($input['expected_status'])&&$input['expected_status']!==$txn['status']) financeFail('Request status changed. Refresh before continuing.',409);
    $s=$pdo->prepare("SELECT reason,type,amount FROM credit_ledger WHERE reference_id=? AND reason IN ('WITHDRAW','WITHDRAWAL_REFUND','DEPOSIT')");
    $s->execute([$req]); $existingLedger=$s->fetchAll();
    if($txn['type']==='WITHDRAW') {
        $debits=array_values(array_filter($existingLedger,fn($l)=>$l['reason']==='WITHDRAW'&&$l['type']==='DEBIT'));
        $refunds=array_filter($existingLedger,fn($l)=>$l['reason']==='WITHDRAWAL_REFUND');
        if(count($debits)!==1 || financeMoney($debits[0]['amount'])!==financeMoney($txn['amount']) || count($refunds)>0) financeFail('Ledger requires investigation before this request can be processed.',409);
    } elseif(count($existingLedger)>0) financeFail('Deposit ledger requires investigation before processing.',409);
    $reason=financeText($input['reason']??'',500); $ref=strtoupper(financeText($input['payout_reference']??'',100));
    if(in_array($next,['REJECTED','FAILED'],true)&&mb_strlen($reason)<3) financeFail('Enter a clear rejection or failure reason.');
    if($next==='PAID'&&($input['transfer_confirmed']??false)!==true) financeFail('Confirm the actual transfer before marking paid.');
    if($ref!==''&&!preg_match('/^[A-Z0-9._\/-]{3,100}$/D',$ref)) financeFail('Enter a valid payout reference.');
    $ref=$ref!==''?$ref:($txn['payout_reference']??null);
    if($ref) { $s=$pdo->prepare('SELECT req_code FROM transactions WHERE payout_reference=? AND req_code<>?'); $s->execute([$ref,$req]); if($s->fetch()) financeFail('Payout reference already belongs to another request.',409); }
    $ledger=null;
    if($txn['type']==='DEPOSIT'&&$next==='SUCCESS') $ledger=financeLedger($pdo,$user,'CREDIT',financeMoney($txn['amount']),'DEPOSIT',$req);
    if($txn['type']==='WITHDRAW'&&in_array($next,['REJECTED','FAILED'],true)) $ledger=financeLedger($pdo,$user,'CREDIT',financeMoney($txn['amount']),'WITHDRAWAL_REFUND',$req);
    $pdo->prepare('UPDATE transactions SET status=?,admin_note=?,payout_reference=?,updated_at=NOW() WHERE req_code=?')->execute([$next,$reason,$ref,$req]);
    financeEvent($pdo,$txn,$txn['status'],$next,$admin,$reason,$ledger,$ref);
    $pdo->commit(); echo json_encode(['status'=>'success','message'=>'Request updated.','new_status'=>$next,'admin_note'=>$reason]);
} catch(Throwable $e) { financeRespondError($e,$pdo); }
