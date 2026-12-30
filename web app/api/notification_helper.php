<?php
// ==========================================================================
// Operational Event Notifications Helper (WhatsApp Business Integration)
// MatkaBooking - https://matkabooking.online
// ==========================================================================

/**
 * Send an operational alert for critical system events
 *
 * @param string $eventType e.g. 'RESULT_DECLARED', 'SETTLEMENT_COMPLETED', 'SETTLEMENT_FAILED', 'SYSTEM_ERROR'
 * @param string $title
 * @param string $details
 * @return array
 */
function sendOperationalAlert($eventType, $title, $details) {
    $apiUrl = getenv('WHATSAPP_API_URL');
    $token = getenv('WHATSAPP_TOKEN');
    $adminPhone = getenv('WHATSAPP_ADMIN_PHONE');
    $enabled = getenv('WHATSAPP_NOTIFICATIONS_ENABLED');

    // Safe fallback if notifications are not configured in environment
    if (!$apiUrl || !$token || !$adminPhone || ($enabled !== false && $enabled === '0')) {
        return [
            "success" => true,
            "status" => "skipped",
            "message" => "WhatsApp notification service not configured in environment."
        ];
    }

    $timestamp = date('d-M-Y H:i:s T');
    $safeTitle = strip_tags(trim($title));
    $safeDetails = strip_tags(trim($details));

    // Never expose private credentials or tokens
    $safeDetails = preg_replace('/(password|token|hash|secret|mpin)=[\w\d]+/i', '$1=***', $safeDetails);

    $messageBody = "📢 *MatkaBooking Operational Alert*\n" .
                   "📌 *Event:* [{$eventType}]\n" .
                   "⚡ *Status:* {$safeTitle}\n" .
                   "📝 *Details:* {$safeDetails}\n" .
                   "🕒 *Time:* {$timestamp}";

    $payload = [
        "messaging_product" => "whatsapp",
        "to" => preg_replace('/[^0-9]/', '', $adminPhone),
        "type" => "text",
        "text" => [
            "preview_url" => false,
            "body" => $messageBody
        ]
    ];

    $ch = curl_init($apiUrl);
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode($payload),
        CURLOPT_HTTPHEADER => [
            'Content-Type: application/json',
            'Authorization: Bearer ' . $token
        ],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 3, // Fast timeout to avoid blocking main thread
        CURLOPT_CONNECTTIMEOUT => 2,
        CURLOPT_SSL_VERIFYPEER => true
    ]);

    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr = curl_error($ch);
    curl_close($ch);

    if ($curlErr || $httpCode >= 400) {
        error_log("WhatsApp alert notification failed ($httpCode): $curlErr");
        return [
            "success" => false,
            "status" => "error",
            "http_code" => $httpCode,
            "error" => $curlErr
        ];
    }

    return [
        "success" => true,
        "status" => "sent",
        "http_code" => $httpCode
    ];
}
?>
