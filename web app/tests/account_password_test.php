<?php
require_once __DIR__ . '/../api/account_access.php';
function check($condition, $message) {
    if (!$condition) throw new RuntimeException($message);
    echo "PASS $message\n";
}
foreach (['1234', password_hash('1234', PASSWORD_BCRYPT)] as $pin) {
    $user = ['password_hash'=>password_hash('old-password', PASSWORD_BCRYPT), 'mpin'=>$pin, 'status'=>'active'];
    $failure = verifyAccountPassword($user, '9999');
    check($failure[0] === 401 && $user['mpin'] === $pin, 'Failed login preserves legacy credential');
    $user['last_failed_login'] = '2000-01-01';
    check(verifyAccountPassword($user, '1234') === null, 'Legacy PIN accepted');
    check($user['mpin'] === '' && password_verify('1234', $user['password_hash']), 'Successful PIN migrated to hash');
    check(verifyAccountPassword($user, '1234') === null, 'Subsequent login succeeds');
}
$user = ['password_hash'=>password_hash('1234', PASSWORD_BCRYPT), 'mpin'=>'1234', 'status'=>'blocked'];
check(verifyAccountPassword($user, '1234')[0] === 403 && $user['mpin'] === '1234', 'Blocked account rejected without credential mutation');
