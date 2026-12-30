<?php
require_once __DIR__ . '/config.php';

function ownerBrandHtml(string $html): string {
    $brand = (string)appConfig('BRAND_NAME', '');
    if ($brand === '') return $html;
    $safeBrand = htmlspecialchars($brand, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $logo = htmlspecialchars((string)appConfig('BRAND_LOGO_URL', '/assets/owner-logo.svg'), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $url = (string)appConfig('APP_URL', '');
    // Never substitute raw owner input into executable script or structured JSON.
    $parts = preg_split('#(<script\b[^>]*>.*?</script>)#is', $html, -1, PREG_SPLIT_DELIM_CAPTURE);
    foreach ($parts as &$part) {
        if (preg_match('#^<script\b#i', $part)) {
            if (preg_match('#^<script\b[^>]*type="application/ld\+json"[^>]*>(.*?)</script>$#is', $part, $match)) {
                $data = json_decode($match[1], true);
                if (is_array($data)) {
                    $data['name'] = $brand;
                    if (ownerValidHttpsUrl($url)) $data['url'] = rtrim($url, '/') . '/';
                    $part = '<script type="application/ld+json">' . json_encode($data, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES) . '</script>';
                }
            }
            continue;
        }
        $part = preg_replace_callback('#CARLO\s*<span[^>]*>567</span>#i', static fn() => $safeBrand, $part);
        $part = preg_replace_callback('#(?<![a-z0-9:/._-])(?:carlo\s+567|MatkaBooking|Your Business)(?![a-z0-9._-])#i', static fn() => $safeBrand, $part);
        $part = preg_replace_callback('#(?<=src=")(?:\.\./|/)?assets/(?:logo\.jpg|owner-logo\.svg)(?=")#', static fn() => $logo, $part);
        $part = preg_replace_callback('#(<link\b[^>]*rel="apple-touch-icon"[^>]*href=")[^"]*(")#i', static fn($match) => $match[1] . $logo . $match[2], $part);
        if (ownerValidHttpsUrl($url)) {
            $socialLogo = htmlspecialchars(rtrim($url,'/') . '/' . ltrim((string)appConfig('BRAND_LOGO_URL','/assets/owner-logo.svg'),'/'),ENT_QUOTES,'UTF-8');
            $part = preg_replace_callback('#(<meta\b[^>]*property="og:image"[^>]*content=")[^"]*(")#i',static fn($match)=>$match[1] . $socialLogo . $match[2],$part);
        }
        if (ownerValidHttpsUrl($url)) $part = str_replace('https://matkabooking.online', htmlspecialchars(rtrim($url, '/'), ENT_QUOTES, 'UTF-8'), $part);
    }
    return implode('', $parts);
}
