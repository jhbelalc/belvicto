<?php
// Imports product photos from https://*.mlstatic.com URLs (Mercado Libre listings).
define('STORE_ENTRY', true);
require __DIR__ . '/../_bootstrap.php';

store_run(function () {
    $pdo = store_admin_guard('POST');
    @ini_set('memory_limit', '512M');
    @set_time_limit(240);
    $in = store_json_body();

    $productId = store_to_int($in['product_id'] ?? null);
    if ($productId === false || $productId < 1) {
        throw new StoreError(400, 'bad_request', ['product_id' => 'required']);
    }
    $urls = $in['urls'] ?? null;
    if (!is_array($urls) || !$urls || count($urls) > STORE_MAX_IMAGES) {
        throw new StoreError(400, 'validation', ['urls' => is_array($urls) && $urls ? 'too_many' : 'required']);
    }
    $urls = array_values(array_unique(array_filter($urls, 'is_string')));

    $st = $pdo->prepare('SELECT (SELECT COUNT(*) FROM product_images WHERE product_id = p.id) FROM products p WHERE p.id = ?');
    $st->execute([$productId]);
    $count = $st->fetchColumn();
    if ($count === false) {
        throw new StoreError(404, 'not_found');
    }
    $remaining = STORE_MAX_IMAGES - (int) $count;
    if ($remaining <= 0) {
        throw new StoreError(400, 'validation', ['urls' => 'too_many_images']);
    }

    $images = [];
    $errors = [];
    foreach ($urls as $url) {
        if (count($images) >= $remaining) {
            $errors[] = ['url' => $url, 'error' => 'limit'];
            continue;
        }
        $tmp = null;
        $img = null;
        try {
            $tmp = store_fetch_remote_image($url);
            $img = store_ingest_image($tmp);
            $images[] = store_add_product_image($pdo, $productId, $img);
        } catch (StoreError $e) {
            if ($img) {
                store_delete_image_files($img['file']);
            }
            $code = $e->errCode;
            if ($code === 'unsupported_media_type' || $code === 'bad_request') {
                $code = 'invalid_image';
            }
            $errors[] = ['url' => $url, 'error' => $code];
        } catch (Throwable $e) {
            if ($img) {
                store_delete_image_files($img['file']);
            }
            error_log('store image-import: ' . $e->getMessage());
            $errors[] = ['url' => $url, 'error' => 'server_error'];
        } finally {
            if ($tmp) {
                @unlink($tmp);
            }
        }
    }
    store_respond(['ok' => true, 'images' => $images, 'errors' => $errors]);
});
