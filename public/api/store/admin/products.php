<?php
define('STORE_ENTRY', true);
require __DIR__ . '/../_bootstrap.php';

store_run(function () {
    $pdo = store_admin_guard('GET', false);
    $store = store_valid_store($_GET['store'] ?? null);
    store_respond([
        'ok' => true,
        'settings' => store_settings_json($pdo, $store),
        'products' => store_fetch_products($pdo, 'store = ?', [$store]),
    ]);
});
