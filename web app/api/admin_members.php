<?php
if (in_array($action,['list_users','all_users'],true)) {
    requireAdminAuth();
    if (!$pdo) databaseFailure();
    try {
        $page=max(1,min(100000,(int)($_GET['page']??1))); $limit=50; $offset=($page-1)*$limit;
        $search=$_GET['q']??''; $status=$_GET['status']??'';
        if (!is_string($search)||mb_strlen($search)>100||!is_string($status)||!in_array($status,['','active','blocked','anonymized'],true)) {
            http_response_code(400);echo json_encode(['success'=>false,'message'=>'Invalid member filter.']);exit;
        }
        $where=[];$values=[];
        if ($search!=='') {$where[]='(full_name LIKE ? OR mobile LIKE ?)';$values[]='%'.$search.'%';$values[]='%'.$search.'%';}
        if ($status!=='') {$where[]='status=?';$values[]=$status;}
        $filter=$where?' WHERE '.implode(' AND ',$where):'';
        $stmt=$pdo->prepare('SELECT COUNT(*) FROM users'.$filter);$stmt->execute($values);$total=(int)$stmt->fetchColumn();
        $stmt=$pdo->prepare("SELECT user_id,full_name,mobile,wallet_balance,status,created_at,
            (SELECT code FROM referral_codes WHERE user_id=users.user_id) AS referral_code,
            (SELECT COALESCE(SUM(reward_amount),0) FROM referral_attributions WHERE referrer_id=users.user_id) AS referral_income
            FROM users $filter ORDER BY user_id DESC LIMIT $limit OFFSET $offset");$stmt->execute($values);
        $data=[];
        foreach($stmt->fetchAll() as $user) {
            $mobile=$user['status']==='anonymized'?'':'+91'.accountPhone($user['mobile']);
            $data[]=['id'=>(int)$user['user_id'],'name'=>$user['full_name'],'mobile'=>$mobile,'phone'=>$mobile,
                'joined'=>date('M d, Y',strtotime($user['created_at'])),'refCode'=>$user['referral_code']??'MB'.(1000+(int)$user['user_id']),
                'refIncome'=>(float)$user['referral_income'],'balance'=>(float)$user['wallet_balance'],'status'=>ucfirst($user['status'])];
        }
        $summary=$pdo->query('SELECT COUNT(*) AS members,COALESCE(SUM(wallet_balance),0) AS balance FROM users')->fetch();
        echo json_encode(['success'=>true,'data'=>$data,'page'=>$page,'total'=>$total,'pages'=>max(1,(int)ceil($total/$limit)),'summary'=>$summary]);
    }catch(PDOException $e){databaseFailure($e);}
    exit;
}
