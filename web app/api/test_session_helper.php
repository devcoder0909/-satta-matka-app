<?php
session_start();
$_SESSION['user_phone'] = '9876543210';
$_SESSION['user_name'] = 'Test Dep User';
echo json_encode(["status" => "success", "session_id" => session_id()]);
