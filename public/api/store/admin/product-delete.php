<?php
define('STORE_ENTRY', true);
require __DIR__ . '/../_bootstrap.php';

store_run(function () {
    $pdo = store_admin_guard('POST');
    $id = store_to_int(store_json_body()['id'] ?? null);
    if ($id === false || $id < 1) {
        throw new StoreError(400, 'bad_request', ['id' => 'invalid']);
    }
    store_delete_product($pdo, $id);
    store_respond(['ok' => true]);
});
