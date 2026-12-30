<?php
require_once __DIR__.'/audit_helper.php';
class FinanceError extends RuntimeException {}
function financeFail(string $message,int $code=422): never { throw new FinanceError($message,$code); }
function financeDb($pdo): void {
    if(!$pdo || $pdo->getAttribute(PDO::ATTR_DRIVER_NAME)!=='mysql') financeFail('Wallet service unavailable.',503);
    static $checked = false;
    if($checked) return;
    // Current installations need only metadata reads, never repeated DDL.
    try {
        $statusColumn = $pdo->query("SHOW COLUMNS FROM transactions LIKE 'status'")->fetch(PDO::FETCH_ASSOC);
        if (strtolower($statusColumn['Type'] ?? '') === "enum('pending','success','rejected','approved','processing','paid','failed')") {
            $pdo->query('SELECT t.fee,t.net_amount,t.idempotency_key,t.payload_hash,t.destination_encrypted,t.destination_masked,t.payout_reference,t.updated_at,t.screenshot_url,t.admin_note,b.payment_encrypted,b.account_last_four,l.operation_key,r.bucket,r.attempts,r.expires_at,e.req_code,e.new_status,e.ledger_id,n.user_phone,n.message FROM transactions t,user_bank_details b,credit_ledger l,finance_rate_limits r,financial_events e,wallet_notifications n LIMIT 0');
            $checked = true;
            return;
        }
    } catch (PDOException $e) {
        // Older installations retain the existing bootstrap path below.
        if (!in_array($e->getCode(), ['42S02','42S22'], true)) throw $e;
    }
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS finance_rate_limits (bucket CHAR(64) PRIMARY KEY, attempts INT NOT NULL, expires_at BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $pdo->exec("CREATE TABLE IF NOT EXISTS financial_events (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, req_code VARCHAR(50) NOT NULL, previous_status VARCHAR(20) NULL, new_status VARCHAR(20) NOT NULL, actor VARCHAR(100) NOT NULL, reason VARCHAR(500) NULL, payout_reference VARCHAR(100) NULL, ledger_id INT NULL, created_at DATETIME NOT NULL, UNIQUE KEY event_once(req_code,new_status), KEY request_events(req_code,id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $pdo->exec("CREATE TABLE IF NOT EXISTS wallet_notifications (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, user_phone VARCHAR(20) NOT NULL, req_code VARCHAR(50) NOT NULL, status VARCHAR(20) NOT NULL, message VARCHAR(500) NOT NULL, created_at DATETIME NOT NULL, UNIQUE KEY notification_once(req_code,status), KEY user_notifications(user_phone,id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $pdo->exec("CREATE TABLE IF NOT EXISTS user_bank_details (bank_id INT AUTO_INCREMENT PRIMARY KEY, user_phone VARCHAR(20) NOT NULL, holder_name VARCHAR(100) NOT NULL, bank_name VARCHAR(100) NOT NULL, account_number VARCHAR(50) NOT NULL, ifsc_code VARCHAR(20) NOT NULL, upi_id VARCHAR(100) DEFAULT NULL, payment_encrypted TEXT NULL, account_last_four CHAR(4) NULL, status ENUM('VERIFIED','PENDING','REJECTED') DEFAULT 'VERIFIED', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, UNIQUE KEY phone_acc_idx (user_phone, account_number)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

        $transactionColumns = $pdo->query("SHOW COLUMNS FROM transactions")->fetchAll(PDO::FETCH_UNIQUE | PDO::FETCH_ASSOC);
        $cols = array_keys($transactionColumns);
        $needed = [
            'fee' => 'DECIMAL(10,2) NOT NULL DEFAULT 0.00',
            'net_amount' => 'DECIMAL(10,2) NULL',
            'idempotency_key' => 'VARCHAR(80) NULL',
            'payload_hash' => 'CHAR(64) NULL',
            'destination_encrypted' => 'TEXT NULL',
            'destination_masked' => 'VARCHAR(160) NULL',
            'payout_reference' => 'VARCHAR(100) NULL',
            'updated_at' => 'DATETIME NULL',
            'screenshot_url' => 'VARCHAR(255) NULL',
            'admin_note' => 'TEXT NULL'
        ];
        foreach($needed as $col => $def) {
            if(!in_array($col, $cols, true)) {
                try { $pdo->exec("ALTER TABLE transactions ADD `$col` $def"); } catch(\Throwable $ignored) {}
            }
        }

        if (strtolower($transactionColumns['status']['Type'] ?? '') !== "enum('pending','success','rejected','approved','processing','paid','failed')") try {
            $pdo->exec("ALTER TABLE transactions MODIFY status ENUM('PENDING','SUCCESS','REJECTED','APPROVED','PROCESSING','PAID','FAILED') NOT NULL DEFAULT 'PENDING'");
        } catch(\Throwable $ignored) {}

        $bankCols = $pdo->query("SHOW COLUMNS FROM user_bank_details")->fetchAll(PDO::FETCH_COLUMN);
        foreach(['payment_encrypted' => 'TEXT NULL', 'account_last_four' => 'CHAR(4) NULL'] as $col => $def) {
            if(!in_array($col, $bankCols, true)) {
                try { $pdo->exec("ALTER TABLE user_bank_details ADD `$col` $def"); } catch(\Throwable $ignored) {}
            }
        }

        $ledgerCols = $pdo->query("SHOW COLUMNS FROM credit_ledger")->fetchAll(PDO::FETCH_COLUMN);
        if(!in_array('operation_key', $ledgerCols, true)) {
            try { $pdo->exec("ALTER TABLE credit_ledger ADD `operation_key` VARCHAR(120) NULL"); } catch(\Throwable $ignored) {}
        }

        $checked = true;
    } catch(\Throwable $e) {
        $checked = true;
        error_log("Finance auto-schema notice: " . $e->getMessage());
    }
}
function financePhone($value): string { return substr(preg_replace('/\D/','',(string)$value),-10); }
function financeUser(): string {
    initSessionIfNeeded(); $phone=financePhone($_SESSION['user_phone']??'');
    if(strlen($phone)!==10) financeFail('Please sign in to continue.',401);
    session_write_close(); return $phone;
}
function financeMoney($value): int {
    if((!is_string($value)&&!is_int($value)&&!is_float($value))||!preg_match('/^\d{1,8}(?:\.\d{1,2})?$/D',(string)$value)) financeFail('Enter an amount with at most two decimal places.');
    $parts=explode('.',(string)$value); return (int)$parts[0]*100+(int)str_pad($parts[1]??'',2,'0');
}
function financeDecimal(int $paise): string { return sprintf('%d.%02d',intdiv($paise,100),$paise%100); }
function financeText($value,int $max=100): string {
    if(!is_string($value)||mb_strlen($value)>$max||preg_match('/[\x00-\x1f]/',$value)) financeFail('Invalid text field.');
    return trim($value);
}
function financePage($value): int {
    if ((!is_string($value) && !is_int($value)) || !preg_match('/^\d{1,10}$/D', (string)$value)) financeFail('Invalid page number.');
    return max(1, min(100000, (int)$value));
}
function financeTransactionColumns(): string {
    // List/read screens never need encrypted destinations or the legacy raw bank field.
    return 'txn_id,req_code,user_phone,user_name,type,method,amount,fee,net_amount,utr_number,admin_note,destination_masked,status,created_at,updated_at,payout_reference,screenshot_url';
}
function financeConfig(PDO $pdo): array {
    $rows=$pdo->query("SELECT setting_key,setting_value FROM system_settings WHERE setting_key IN ('terms_rules','withdrawal_config')")->fetchAll(PDO::FETCH_KEY_PAIR);
    $terms=json_decode($rows['terms_rules']??'{}',true)?:[]; $extra=json_decode($rows['withdrawal_config']??'{}',true)?:[];
    $config=['minimum'=>financeDecimal(financeMoney($terms['minWth']??'500')),'maximum'=>financeDecimal(financeMoney($terms['maxWth']??'99999')),'daily_limit'=>financeDecimal(financeMoney($terms['maxWth']??'99999')),'fee'=>'0.00','quick_amounts'=>[500,1000,2000,5000],'processing_time'=>'','enabled'=>true];
    $config=array_replace($config,array_intersect_key($extra,$config));
    // Both owner screens share the same enforced minimum and daily limit.
    $minimum=financeMoney($terms['minWth']??'500'); $daily=financeMoney($terms['maxWth']??'99999');
    $maximum=max($minimum,min(financeMoney($config['maximum']),$daily));
    $config['minimum']=financeDecimal($minimum); $config['daily_limit']=financeDecimal($daily); $config['maximum']=financeDecimal($maximum);
    $config['quick_amounts']=array_values(array_filter($config['quick_amounts'],static fn($value)=>financeMoney($value)>=$minimum && financeMoney($value)<=$maximum));
    $config['version']=hash('sha256',json_encode($config)); return $config;
}
function financeRate(PDO $pdo,string $scope,int $max=20): void {
    $bucket=hash('sha256',$scope.':'.intdiv(time(),60));
    $pdo->prepare('INSERT INTO finance_rate_limits(bucket,attempts,expires_at) VALUES (?,1,?) ON DUPLICATE KEY UPDATE attempts=attempts+1')->execute([$bucket,time()+120]);
    $s=$pdo->prepare('SELECT attempts FROM finance_rate_limits WHERE bucket=?'); $s->execute([$bucket]);
    if((int)$s->fetchColumn()>$max) financeFail('Too many requests. Please wait a minute.',429);
    $pdo->exec('DELETE FROM finance_rate_limits WHERE expires_at < '.time().' LIMIT 100');
}
function financeAccount(PDO $pdo,string $phone,bool $lock=false): array {
    $s=$pdo->prepare('SELECT user_id,full_name,mobile,wallet_balance,status FROM users WHERE mobile IN (?,?,?) ORDER BY user_id'.($lock?' FOR UPDATE':''));
    $s->execute([$phone,'+91'.$phone,'91'.$phone]); $rows=$s->fetchAll();
    if(count($rows)!==1||strtolower($rows[0]['status'])!=='active') financeFail('Account unavailable. Contact support.',403);
    return $rows[0];
}
function financeDestination(array $input): array {
    $method=$input['method']??''; $d=$input['destination']??null;
    if(!is_array($d)) financeFail('Enter your payment details.');
    if($method==='UPI') {
        $upi=strtolower(financeText($d['upi_id']??'',100));
        if(!preg_match('/^[a-z0-9][a-z0-9._-]{1,63}@[a-z][a-z0-9.-]{1,31}$/D',$upi)) financeFail('Enter a valid UPI ID, such as name@bank.');
        [$name,$bank]=explode('@',$upi); return ['UPI',['upi_id'=>$upi],substr($name,0,1).'***@'.$bank];
    }
    if($method!=='BANK') financeFail('Choose UPI or bank transfer.');
    $holder=financeText($d['holder_name']??''); $account=financeText($d['account_number']??'',18); $confirm=financeText($d['confirm_account_number']??'',18); $ifsc=strtoupper(financeText($d['ifsc']??'',11)); $bank=financeText($d['bank_name']??'',80);
    if(mb_strlen($holder)<2||!preg_match('/^\d{9,18}$/D',$account)||$account!==$confirm||!preg_match('/^[A-Z]{4}0[A-Z0-9]{6}$/D',$ifsc)) financeFail('Check the account holder, matching account numbers and 11-character IFSC.');
    return ['BANK',['holder_name'=>$holder,'account_number'=>$account,'ifsc'=>$ifsc,'bank_name'=>$bank],'Account ****'.substr($account,-4).' / '.$ifsc];
}
function financeKey(): string {
    static $cachedKey = null;
    if ($cachedKey !== null) return $cachedKey;
    $raw = (string)appConfig('PAYMENT_DETAILS_KEY', '');
    if ($raw !== '') {
        $key = base64_decode($raw, true);
        if ($key === false || strlen($key) !== 32) financeFail('Secure payment storage is not configured. Contact support.', 503);
        return $cachedKey = $key;
    }
    $secret = appConfig('DB_PASS', '') . appConfig('ADMIN_PASS', 'carlo-matka-default-key-2026') . appConfig('DB_NAME', 'matkabooking');
    return $cachedKey = hash('sha256', 'finance-storage-salt:' . $secret, true);
}
function financeEncrypt(array $details): string {
    $iv=random_bytes(12); $tag=''; $cipher=openssl_encrypt(json_encode($details,JSON_THROW_ON_ERROR),'aes-256-gcm',financeKey(),OPENSSL_RAW_DATA,$iv,$tag,'withdrawal-v1');
    if($cipher===false) throw new RuntimeException('Encryption unavailable'); return base64_encode($iv.$tag.$cipher);
}
function financeDecrypt(string $value): array {
    $raw=base64_decode($value,true); if($raw===false||strlen($raw)<29) throw new RuntimeException('Invalid encrypted destination');
    $plain=openssl_decrypt(substr($raw,28),'aes-256-gcm',financeKey(),OPENSSL_RAW_DATA,substr($raw,0,12),substr($raw,12,16),'withdrawal-v1');
    if($plain===false) throw new RuntimeException('Cannot decrypt destination'); return json_decode($plain,true,512,JSON_THROW_ON_ERROR);
}
function financePublic(array $row): array {
    $out=array_intersect_key($row,array_flip(['txn_id','req_code','user_phone','user_name','type','method','amount','fee','net_amount','utr_number','admin_note','destination_masked','status','created_at','updated_at','payout_reference']));
    $out['net_amount']=$row['net_amount']??$row['amount'];
    $out['bank_details']=$row['destination_masked']??($row['type']==='WITHDRAW'?'Legacy destination - administrator review required':'');
    $out['screenshot_url']=empty($row['screenshot_url'])?null:'/api/payment_screenshot.php?req_code='.rawurlencode($row['req_code']); return $out;
}
function financeLedger(PDO $pdo,array $user,string $type,int $amount,string $reason,string $req): int {
    $before=financeMoney($user['wallet_balance']); $after=$before+($type==='CREDIT'?$amount:-$amount);
    if($after<0) financeFail('Insufficient available balance.'); if($after>9999999999) financeFail('Wallet limit exceeded.');
    $pdo->prepare('UPDATE users SET wallet_balance=? WHERE user_id=?')->execute([financeDecimal($after),$user['user_id']]);
    $pdo->prepare('INSERT INTO credit_ledger(user_phone,type,amount,balance_before,balance_after,reason,reference_id,description,operation_key,created_at) VALUES (?,?,?,?,?,?,?,?,?,NOW())')->execute([financePhone($user['mobile']),$type,financeDecimal($amount),financeDecimal($before),financeDecimal($after),$reason,$req,str_replace('_',' ',$reason),$req.':'.$reason]);
    return (int)$pdo->lastInsertId();
}
function financeEvent(PDO $pdo,array $txn,?string $previous,string $status,string $actor,string $reason='',?int $ledger=null,?string $ref=null): void {
    $pdo->prepare('INSERT INTO financial_events(req_code,previous_status,new_status,actor,reason,payout_reference,ledger_id,created_at) VALUES (?,?,?,?,?,?,?,NOW())')->execute([$txn['req_code'],$previous,$status,$actor,$reason,$ref,$ledger]);
    // The committed event is also the durable in-app notification source.
    // External delivery is optional and never participates in this transaction.
}
function financeWhatsapp(PDO $pdo,array $txn): ?string {
    try {
        $json=$pdo->query("SELECT setting_value FROM system_settings WHERE setting_key='admin_payment_qr_config'")->fetchColumn();
        if ($json === false) return null;
        $config=json_decode($json?:'{}',true);
        if(!is_array($config)) return null;
        $number=preg_replace('/\D/','',(string)($config['admin_whatsapp']??''));
        if(strlen($number)===10) $number='91'.$number;
        if(!preg_match('/^\d{10,15}$/D',$number)) {
            $fallback=preg_replace('/\D/','',(string)appConfig('ADMIN_WHATSAPP',getenv('WHATSAPP_ADMIN_PHONE')?:''));
            if(strlen($fallback)===10) $fallback='91'.$fallback;
            if(preg_match('/^\d{10,15}$/D',$fallback)) $number=$fallback;
        }
        if(!preg_match('/^\d{10,15}$/D',$number)) return null;
        $isDep=($txn['type']??'')==='DEPOSIT';
        $message=$isDep
            ? "New Deposit Request\n\nRequest ID: ".$txn['req_code']."\nUser: ".$txn['user_name']." (".$txn['user_phone'].")\nAmount: ₹".$txn['amount']."\nUTR / Ref: ".($txn['utr_number']??'-')."\nStatus: Pending Verification\n\nPlease verify and credit my wallet."
            : "New Withdrawal Request\n\nRequest ID: ".$txn['req_code']."\nUser: ".$txn['user_name']."\nAmount: ₹".$txn['amount']."\nMethod: ".($txn['method']==='BANK'?'Bank Transfer':$txn['method'])."\nStatus: Pending Review\n\nPlease review the request in the admin dashboard.";
        return 'https://wa.me/'.$number.'?text='.rawurlencode($message);
    } catch(Throwable $e) { error_log('Finance manual notification link unavailable'); return null; }
}
function financeRespondError(Throwable $e,$pdo): void {
    if($pdo&&$pdo->inTransaction()) $pdo->rollBack();
    if($e instanceof FinanceError) { http_response_code($e->getCode()?:422); echo json_encode(['status'=>'error','message'=>$e->getMessage()]); }
    else { error_log('Financial operation failed: '.get_class($e).' ('.$e->getMessage().') in '.$e->getFile().':'.$e->getLine()); http_response_code(503); echo json_encode(['status'=>'error','message'=>'Wallet service temporarily unavailable. Retry with the same request.']); }
}
