<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once __DIR__.'/../api/db.php';
if (!$pdo || $pdo->getAttribute(PDO::ATTR_DRIVER_NAME)!=='mysql') throw new RuntimeException('MySQL required');
foreach (['transactions'=>['fee'=>'DECIMAL(10,2) NOT NULL DEFAULT 0','net_amount'=>'DECIMAL(10,2) NULL','idempotency_key'=>'VARCHAR(80) NULL','payload_hash'=>'CHAR(64) NULL','destination_encrypted'=>'TEXT NULL','destination_masked'=>'VARCHAR(160) NULL','payout_reference'=>'VARCHAR(100) NULL','updated_at'=>'DATETIME NULL','screenshot_url'=>'VARCHAR(255) NULL','admin_note'=>'TEXT NULL'], 'credit_ledger'=>['operation_key'=>'VARCHAR(120) NULL']] as $table=>$fields) {
    $present=$pdo->query("SHOW COLUMNS FROM `$table`")->fetchAll(PDO::FETCH_COLUMN);
    foreach($fields as $name=>$definition) if(!in_array($name,$present,true)) $pdo->exec("ALTER TABLE `$table` ADD `$name` $definition");
}
$pdo->exec("ALTER TABLE transactions MODIFY status ENUM('PENDING','SUCCESS','REJECTED','APPROVED','PROCESSING','PAID','FAILED') NOT NULL DEFAULT 'PENDING'");
foreach([['transactions','withdraw_idempotency','UNIQUE','user_phone,type,idempotency_key'],['transactions','payout_reference_unique','UNIQUE','payout_reference'],['transactions','finance_queue','','type,status,created_at,txn_id'],['transactions','wallet_totals','','user_phone,type,status,created_at'],['credit_ledger','ledger_operation_unique','UNIQUE','operation_key']] as [$table,$name,$unique,$fields]) {
    $indexes=$pdo->query("SHOW INDEX FROM `$table`")->fetchAll(PDO::FETCH_ASSOC);
    if(!in_array($name,array_column($indexes,'Key_name'),true)) $pdo->exec("CREATE $unique INDEX `$name` ON `$table` ($fields)");
}
$pdo->exec("CREATE TABLE IF NOT EXISTS financial_events (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,req_code VARCHAR(50) NOT NULL,previous_status VARCHAR(20) NULL,new_status VARCHAR(20) NOT NULL,actor VARCHAR(100) NOT NULL,reason VARCHAR(500) NULL,payout_reference VARCHAR(100) NULL,ledger_id INT NULL,created_at DATETIME NOT NULL,UNIQUE KEY event_once(req_code,new_status),KEY request_events(req_code,id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
$pdo->exec("CREATE TABLE IF NOT EXISTS wallet_notifications (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,user_phone VARCHAR(20) NOT NULL,req_code VARCHAR(50) NOT NULL,status VARCHAR(20) NOT NULL,message VARCHAR(500) NOT NULL,created_at DATETIME NOT NULL,UNIQUE KEY notification_once(req_code,status),KEY user_notifications(user_phone,id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
$pdo->exec("CREATE TABLE IF NOT EXISTS finance_rate_limits (bucket CHAR(64) PRIMARY KEY,attempts INT NOT NULL,expires_at BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
$present=$pdo->query('SHOW COLUMNS FROM user_bank_details')->fetchAll(PDO::FETCH_COLUMN);
foreach(['payment_encrypted'=>'TEXT NULL','account_last_four'=>'CHAR(4) NULL'] as $name=>$definition) {
    if(!in_array($name,$present,true)) $pdo->exec("ALTER TABLE user_bank_details ADD `$name` $definition");
}
echo "Phase 8 migration complete. Existing balances and history preserved.\n";
