<?php
define('STORE_ENTRY', true);
require __DIR__ . '/../_bootstrap.php';

store_run(function () {
    $pdo = store_admin_guard('POST');
    $id = store_to_int(store_json_body()['id'] ?? null);
    if ($id === false || $id < 1) {
        throw new StoreError(400, 'bad_request', ['id' => 'invalid']);
    }
    $st = $pdo->prepare('SELECT file FROM product_images WHERE id = ?');
    $st->execute([$id]);
    $file = $st->fetchColumn();
    if ($file === false) {
        throw new StoreError(404, 'not_found');
    }
    $pdo->prepare('DELETE FROM product_images WHERE id = ?')->execute([$id]);
    store_delete_image_files($file);
    store_respond(['ok' => true]);
});
