<?php
// Router for `php -S` (dev only). Serves uploaded images from the local data
// dir at /uploads/store/*.webp; returning false lets PHP serve public/ as usual.
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

// Dev-only fixtures imitating Mercado Libre pages (never part of public/).
if ($path === '/__mlmock/pdp.html' || $path === '/__mlmock/login.html') {
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    readfile(__DIR__ . '/ml-mock/' . basename($path));
    return true;
}

if (strpos($path, '/uploads/store/') === 0) {
    $name = substr($path, strlen('/uploads/store/'));
    $cfgFile = getenv('STORE_CONFIG');
    $cfg = ($cfgFile && is_file($cfgFile)) ? include $cfgFile : null;
    $file = (is_array($cfg) && preg_match('/^[a-z0-9-]+\.webp$/', $name))
        ? rtrim($cfg['uploads_dir'], '/\\') . '/' . $name
        : null;
    if ($file && is_file($file)) {
        header('Content-Type: image/webp');
        header('Content-Length: ' . filesize($file));
        header('Cache-Control: public, max-age=3600');
        header('X-Content-Type-Options: nosniff');
        readfile($file);
    } else {
        http_response_code(404);
    }
    return true;
}
return false;
