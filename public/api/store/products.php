<?php
define('STORE_ENTRY', true);
require __DIR__ . '/_bootstrap.php';

store_run(function () {
    store_check_method('GET');
    $store = store_valid_store($_GET['store'] ?? null);
    $pdo = store_db();
    $products = store_fetch_products($pdo, 'store = ? AND active = 1', [$store]);
    $cats = array_unique(array_filter(array_column($products, 'category'), fn($c) => $c !== ''));
    sort($cats, SORT_NATURAL | SORT_FLAG_CASE);
    store_respond([
        'ok' => true,
        'settings' => store_settings_json($pdo, $store),
        'categories' => array_values($cats),
        'products' => $products,
    ], 200, ['Cache-Control: public, max-age=60']);
});
