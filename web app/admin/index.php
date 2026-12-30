<?php
header('Cache-Control: no-store, private');
// ==========================================================================
// MATKA BOOKING - Admin Gateway
// Website: https://matkabooking.online/admin/
// ==========================================================================

// Serve the Admin Dashboard HTML directly
if (file_exists(__DIR__ . '/index.html')) {
    require_once __DIR__ . '/../api/owner_brand.php';
    echo ownerBrandHtml(file_get_contents(__DIR__ . '/index.html'));
    exit;
}
?>
<!DOCTYPE html>
<html lang="en" class="notranslate" translate="no">
<head>
    <meta charset="UTF-8">
    <meta name="google" content="notranslate">
    <meta name="googlebot" content="notranslate">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Matka Booking Admin Panel</title>
</head>
<body class="notranslate" translate="no">
    <script>window.location.href = '/admin/';</script>
</body>
</html>
