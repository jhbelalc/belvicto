<?php
define('STORE_ENTRY', true);
require __DIR__ . '/../_bootstrap.php';

store_run(function () {
    $pdo = store_admin_guard('POST');
    // post_max_size overflow empties $_POST and $_FILES: report it as too large.
    if (!$_POST && empty($_FILES) && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
        throw new StoreError(413, 'too_large');
    }
    @ini_set('memory_limit', '512M');
    $heroStore = $_POST['hero_store'] ?? null;
    $productId = null;
    if ($heroStore !== null) {
        $heroStore = store_valid_store($heroStore);
    } else {
        $productId = store_to_int($_POST['product_id'] ?? null);
        if ($productId === false || $productId < 1) {
            throw new StoreError(400, 'bad_request', ['product_id' => 'required']);
        }
        $st = $pdo->prepare('SELECT (SELECT COUNT(*) FROM product_images WHERE product_id = p.id) FROM products p WHERE p.id = ?');
        $st->execute([$productId]);
        $count = $st->fetchColumn();
        if ($count === false) {
            throw new StoreError(404, 'not_found');
        }
        if ((int) $count >= STORE_MAX_IMAGES) {
            throw new StoreError(400, 'validation', ['file' => 'too_many_images']);
        }
    }

    $img = store_ingest_upload();
    try {
        if ($heroStore !== null) {
            $st = $pdo->prepare('SELECT hero_file FROM store_settings WHERE store = ?');
            $st->execute([$heroStore]);
            $old = $st->fetchColumn();
            $pdo->prepare('UPDATE store_settings SET hero_file = ?, updated_at = ? WHERE store = ?')
                ->execute([$img['file'], store_now(), $heroStore]);
            store_delete_image_files($old ?: null);
            store_respond(['ok' => true, 'settings' => store_settings_json($pdo, $heroStore)]);
        }
        store_respond(['ok' => true, 'image' => store_add_product_image($pdo, $productId, $img)]);
    } catch (StoreError $e) {
        throw $e;
    } catch (Throwable $e) {
        store_delete_image_files($img['file']);
        throw $e;
    }
});
