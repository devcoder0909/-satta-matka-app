<?php
// Reference only: the fresh-install wizard creates private bootstrap/settings.
// Never put actual credentials in the distributed example. Hosting environment
// variables take precedence; see Documentation/index.html.
return [
    'DB_HOST' => 'localhost',
    'DB_PORT' => '3306',
    'DB_NAME' => '',
    'DB_USER' => '',
    'DB_PASS' => '',
    'ADMIN_USER' => 'admin',
    'ADMIN_PASS' => '',
    // Set only for explicit single-host file storage, not a database outage.
    'AUTH_STORAGE' => 'database',
    'MARKET_STORAGE' => 'database',
];
