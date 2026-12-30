<?php
header('Content-Type: application/json'); header('Cache-Control: no-store');
require_once __DIR__.'/db.php';require_once __DIR__.'/finance_helper.php';
$admin=requireAdminAuth();session_write_close();
try{
    financeDb($pdo);
    if($_SERVER['REQUEST_METHOD']==='GET'){
        $rows=$pdo->query('SELECT bank_id,user_phone,holder_name,bank_name,account_number,account_last_four,ifsc_code,upi_id,status FROM user_bank_details ORDER BY bank_id DESC LIMIT 250')->fetchAll();
        foreach($rows as &$row){$row['account_number']='****'.($row['account_last_four']??substr($row['account_number'],-4));$row['upi_id']=preg_replace('/^(.).*@/','$1***@',$row['upi_id']??'');$row['status']='SAVED';}unset($row);
        echo json_encode(['status'=>'success','data'=>$rows]);exit;
    }
    if(!in_array($_SERVER['REQUEST_METHOD'],['POST','DELETE'],true))financeFail('Method not allowed.',405);
    $input=json_decode(file_get_contents('php://input'),true)??[];
    if(($input['action']??($_GET['action']??''))!=='delete'&&$_SERVER['REQUEST_METHOD']!=='DELETE')financeFail('Invalid action.');
    $id=filter_var($input['bank_id']??0,FILTER_VALIDATE_INT);if(!$id)financeFail('Bank record ID required.');
    $pdo->beginTransaction();$s=$pdo->prepare('DELETE FROM user_bank_details WHERE bank_id=?');$s->execute([$id]);if(!$s->rowCount())financeFail('Bank record not found.',404);
    $pdo->prepare('INSERT INTO admin_audit_logs(admin_user,action,target,details,ip_address,created_at) VALUES (?,?,?,?,?,NOW())')->execute([$admin,'DELETE_BANK_DETAILS',(string)$id,'Saved payment destination removed',$_SERVER['REMOTE_ADDR']??'']);
    $pdo->commit();echo json_encode(['status'=>'success']);
}catch(Throwable $e){financeRespondError($e,$pdo);}
