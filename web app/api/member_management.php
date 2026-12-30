<?php
if (in_array($action, ['delete_user','anonymize_user'],true)) {
    $adminUser=requireAdminAuth();
    try {
        if (!$pdo) throw new RuntimeException('Database connection required.',503);
        $uid=filter_var($input['user_id']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);
        if (!$uid) throw new RuntimeException('Select a member.',400);
        $pdo->beginTransaction();
        $stmt=$pdo->prepare('SELECT user_id,mobile,status,wallet_balance FROM users WHERE user_id=? FOR UPDATE');
        $stmt->execute([$uid]); $user=$stmt->fetch();
        if (!$user) throw new RuntimeException('Member not found.',404);
        if ($user['status']==='anonymized') throw new RuntimeException('This account is already anonymized.',409);
        $phone=accountPhone($user['mobile']); $phones=[$phone,'+91'.$phone];
        if ((float)$user['wallet_balance']!==0.0) throw new RuntimeException('Resolve the remaining balance before removing this account. You can block access now.',409);
        foreach (['transactions'=>"status IN ('PENDING','APPROVED','PROCESSING')",'user_bids'=>"LOWER(status)='pending'"] as $table=>$condition) {
            $stmt=$pdo->prepare("SELECT 1 FROM $table WHERE user_phone IN (?,?) AND $condition LIMIT 1");
            $stmt->execute($phones);
            if ($stmt->fetchColumn()) throw new RuntimeException('Resolve pending requests and entries first. You can block access now.',409);
        }
        $history=false;
        foreach (['transactions','user_bids','credit_ledger'] as $table) {
            $stmt=$pdo->prepare("SELECT 1 FROM $table WHERE user_phone IN (?,?) LIMIT 1"); $stmt->execute($phones);
            $history=$history || (bool)$stmt->fetchColumn();
        }
        $stmt=$pdo->prepare('SELECT 1 FROM referral_attributions WHERE new_user_id=? OR referrer_id=? LIMIT 1');$stmt->execute([$uid,$uid]);
        $history=$history || (bool)$stmt->fetchColumn();
        if ($history && $action==='delete_user') {
            $pdo->rollBack();http_response_code(409);
            echo json_encode(['success'=>false,'can_anonymize'=>true,'message'=>'History must be retained. Anonymize to remove profile and bank details while keeping transaction and referral records.']);exit;
        }
        $pdo->prepare('DELETE FROM user_bank_details WHERE user_phone IN (?,?)')->execute($phones);
        if ($action==='delete_user') {
            $pdo->prepare('DELETE FROM referral_codes WHERE user_id=?')->execute([$uid]);
            $pdo->prepare('DELETE FROM users WHERE user_id=?')->execute([$uid]);
        } else {
            $anonymous='removed_'.$uid;
            $pdo->prepare("UPDATE users SET full_name='Removed account',mobile=?,password_hash='',mpin='',status='anonymized',reset_token_hash=NULL,reset_token_expires=NULL,last_failed_login=NULL,failed_login_attempts=0 WHERE user_id=?")->execute([$anonymous,$uid]);
            foreach (['transactions','user_bids','credit_ledger'] as $table) {
                $extra=$table==='transactions'?", user_name='Removed account',bank_details=NULL":($table==='user_bids'?",user_name='Removed account'":",description='Retained account activity'");
                $pdo->prepare("UPDATE $table SET user_phone=? $extra WHERE user_phone IN (?,?)")->execute([$anonymous,...$phones]);
            }
            // Old codes remain reserved; resolution rejects this inactive account.
        }
        logAdminAudit($pdo,$adminUser,strtoupper($action),'User#'.$uid,'Profile removed; operational history retained when present.');
        $pdo->commit();
        echo json_encode(['success'=>true,'message'=>$action==='delete_user'?'Member deleted.':'Member anonymized.']);
    } catch (Throwable $e) {
        if ($pdo && $pdo->inTransaction()) $pdo->rollBack();
        $code=in_array($e->getCode(),[400,404,409,503],true)?$e->getCode():503;
        http_response_code($code);echo json_encode(['success'=>false,'message'=>$code===503?'Member update unavailable. Please retry.':$e->getMessage()]);
    }
    exit;
}
