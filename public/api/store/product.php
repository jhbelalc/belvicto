<?php
define('STORE_ENTRY', true);
require __DIR__ . '/_bootstrap.php';

store_run(function () {
    store_check_method('GET');
    $store = store_valid_store($_GET['store'] ?? null);
    $slug = $_GET['slug'] ?? '';
    if (!is_string($slug) || !preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/', $slug) || strlen($slug) > 100) {
        throw new StoreError(404, 'not_found');
    }
    $rows = store_fetch_products(store_db(), 'store = ? AND slug = ? AND active = 1', [$store, $slug]);
    if (!$rows) {
        throw new StoreError(404, 'not_found');
    }
    store_respond(['ok' => true, 'product' => $rows[0]], 200, ['Cache-Control: public, max-age=60']);
});
