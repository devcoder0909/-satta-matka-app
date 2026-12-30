<?php
require_once __DIR__ . '/owner_config.php';
// Environment variables take priority over the optional private local config.
function appConfig($key, $default = '') {
    static $local = null;
    if ($local === null) {
        $candidates = [
            dirname(__DIR__) . '/config.local.php',
            __DIR__ . '/config.local.php',
        ];
        $local = [];
        foreach ($candidates as $file) {
            if (is_file($file)) {
                $loaded = require $file;
                if (is_array($loaded)) {
                    $local = array_merge($local, $loaded);
                }
            }
        }
        $bootstrap = ownerPrivateDirectory() . '/bootstrap.php';
        if (is_file($bootstrap)) {
            $loaded = require $bootstrap;
            if (is_array($loaded)) $local = array_merge($local, $loaded);
        }
        $privateFile = getenv('APP_PRIVATE_CONFIG') ?: dirname(__DIR__, 2) . '/matkabooking-secrets.php';
        $privatePath = realpath($privateFile);
        $publicRoot = realpath(dirname(__DIR__));
        if ($privatePath !== false && $publicRoot !== false
            && !str_starts_with(strtolower(str_replace('\\', '/', $privatePath)), strtolower(str_replace('\\', '/', $publicRoot)) . '/')) {
            $private = require $privatePath;
            if (is_array($private)) $local = array_merge($local, $private);
        }
        $local = array_merge($local, ownerReadSettings());
    }
    $value = getenv($key);
    return $value !== false ? $value : ($local[$key] ?? $default);
}
