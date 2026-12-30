<?php
function validateChartUrl($url) {
    $url = trim((string)$url);
    if ($url === '') return '';
    if (strlen($url) > 500) return false;

    // Disallow dangerous protocols
    if (preg_match('/^(javascript|data|file|vbscript|ftp):/i', $url)) {
        return false;
    }

    // Require HTTPS
    if (!preg_match('/^https:\/\//i', $url)) {
        return false;
    }

    if (!filter_var($url, FILTER_VALIDATE_URL)) {
        return false;
    }

    $parts = parse_url($url);
    if (empty($parts['host']) || isset($parts['user']) || isset($parts['pass']) || (isset($parts['port']) && $parts['port'] !== 443)) return false;
    $host = strtolower($parts['host']);

    // Disallow localhost and private network destinations
    if ($host === 'localhost' || $host === '127.0.0.1' || $host === '::1') {
        return false;
    }
    if (preg_match('/^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[0-1])\.)/', $host)) {
        return false;
    }

    if (strpos($host, '.') === false || preg_match('/[^a-z0-9\.\-]/', $host)) {
        return false;
    }

    // Explicit Approved Host Allowlist
    $allowedHosts = [
        'dpbossss.net',
        'dpboss.net',
        'dpboss.mobi',
        'dpboss.services',
        'matkabooking.online',
        'spboss.net',
        'kalyanmatka.today',
        'sattamatka.mobi',
        'sattamatka.org',
        'sattamatkamarket.in'
    ];

    $hostAllowed = false;
    foreach ($allowedHosts as $allowed) {
        if ($host === $allowed || substr($host, -strlen('.' . $allowed)) === '.' . $allowed) {
            $hostAllowed = true;
            break;
        }
    }

    if (!$hostAllowed) {
        return false;
    }

    return $url;
}

