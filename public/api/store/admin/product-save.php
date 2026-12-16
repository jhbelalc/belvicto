<?php
define('STORE_ENTRY', true);
require __DIR__ . '/../_bootstrap.php';

store_run(function () {
    $pdo = store_admin_guard('POST');
    $body = store_json_body();
    $in = $body['product'] ?? null;
    if (!is_array($in)) {
        throw new StoreError(400, 'bad_request');
    }
    $id = null;
    if (isset($in['id']) && $in['id'] !== null && $in['id'] !== '') {
        $id = store_to_int($in['id']);
        if ($id === false || $id < 1) {
            throw new StoreError(400, 'bad_request', ['id' => 'invalid']);
        }
    }
    store_respond(['ok' => true, 'product' => store_save_product($pdo, $in, $id)]);
});
