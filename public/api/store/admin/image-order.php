<?php
define('STORE_ENTRY', true);
require __DIR__ . '/../_bootstrap.php';

store_run(function () {
    $pdo = store_admin_guard('POST');
    $body = store_json_body();
    $pid = store_to_int($body['product_id'] ?? null);
    $ids = $body['ids'] ?? null;
    if ($pid === false || $pid < 1 || !is_array($ids)) {
        throw new StoreError(400, 'bad_request');
    }
    $st = $pdo->prepare('SELECT id FROM product_images WHERE product_id = ? ORDER BY sort_order ASC, id ASC');
    $st->execute([$pid]);
    $current = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
    if (!$current && !$pdo->query('SELECT 1 FROM products WHERE id = ' . (int) $pid)->fetchColumn()) {
        throw new StoreError(404, 'not_found');
    }
    $order = [];
    foreach ($ids as $v) {
        $n = store_to_int($v);
        if ($n === false || !in_array($n, $current, true)) {
            throw new StoreError(400, 'bad_request', ['ids' => 'invalid']);
        }
        if (!in_array($n, $order, true)) {
            $order[] = $n;
        }
    }
    // Images not listed keep their relative order after the listed ones.
    $order = array_merge($order, array_values(array_diff($current, $order)));
    $pdo->beginTransaction();
    $up = $pdo->prepare('UPDATE product_images SET sort_order = ? WHERE id = ? AND product_id = ?');
    foreach ($order as $i => $imgId) {
        $up->execute([$i, $imgId, $pid]);
    }
    $pdo->commit();
    $images = store_images_for($pdo, [$pid]);
    store_respond(['ok' => true, 'images' => $images[$pid] ?? []]);
});
