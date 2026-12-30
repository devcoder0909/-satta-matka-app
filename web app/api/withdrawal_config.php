<?php
header('Content-Type: application/json'); header('Cache-Control: no-store');
require_once __DIR__.'/db.php'; require_once __DIR__.'/finance_helper.php';
$admin=requireAdminAuth(); session_write_close();
try {
    financeDb($pdo);
    if($_SERVER['REQUEST_METHOD']==='GET') { echo json_encode(['status'=>'success','config'=>financeConfig($pdo)]); exit; }
    if($_SERVER['REQUEST_METHOD']!=='POST') financeFail('Method not allowed.',405);
    $input=json_decode(file_get_contents('php://input'),true)??[]; $config=[];
    foreach(['minimum','maximum','daily_limit','fee'] as $key) $config[$key]=financeDecimal(financeMoney($input[$key]??''));
    if(financeMoney($config['minimum'])<100||financeMoney($config['maximum'])<financeMoney($config['minimum'])||financeMoney($config['daily_limit'])<financeMoney($config['maximum'])||financeMoney($config['fee'])>=financeMoney($config['minimum'])) financeFail('Check limits and fee.');
    if(!is_array($input['quick_amounts']??null)||count($input['quick_amounts'])>6) financeFail('Choose at most six quick amounts.');
    $config['quick_amounts']=array_map(function($v) use($config) { $p=financeMoney($v); if($p<financeMoney($config['minimum'])||$p>financeMoney($config['maximum'])) financeFail('Quick amounts must be within limits.'); return financeDecimal($p); },$input['quick_amounts']);
    $config['processing_time']=financeText($input['processing_time']??'',120); $config['enabled']=($input['enabled']??true)===true;
    $pdo->beginTransaction();
    $pdo->query("SELECT setting_key FROM system_settings WHERE setting_key IN ('terms_rules','withdrawal_config') ORDER BY setting_key FOR UPDATE")->fetchAll();
    $pdo->prepare("INSERT INTO system_settings(setting_key,setting_value) VALUES ('withdrawal_config',?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)")->execute([json_encode($config)]);
    $terms=json_decode($pdo->query("SELECT setting_value FROM system_settings WHERE setting_key='terms_rules'")->fetchColumn()?:'{}',true)?:[];
    $terms['minWth']=$config['minimum'];$terms['maxWth']=$config['daily_limit'];
    $pdo->prepare("INSERT INTO system_settings(setting_key,setting_value) VALUES ('terms_rules',?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)")->execute([json_encode($terms)]);
    $pdo->prepare('INSERT INTO admin_audit_logs(admin_user,action,target,details,ip_address,created_at) VALUES (?,?,?,?,?,NOW())')->execute([$admin,'WITHDRAWAL_CONFIG','system_settings',json_encode($config),$_SERVER['REMOTE_ADDR']??'']);
    $pdo->commit(); echo json_encode(['status'=>'success','config'=>financeConfig($pdo)]);
} catch(Throwable $e) { financeRespondError($e,$pdo); }
