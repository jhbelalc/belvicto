<?php
define('STORE_ENTRY', true);
require __DIR__ . '/../_bootstrap.php';

store_run(function () {
    $pdo = store_admin_guard('POST');
    $b = store_json_body();
    $store = store_valid_store($b['store'] ?? null);

    $errors = [];
    $vals = [];
    foreach (['title' => 80, 'tagline' => 200, 'ml_store_url' => 500] as $k => $max) {
        $v = store_clean_text($b[$k] ?? '', false);
        if ($v === null || mb_strlen($v) > $max) {
            $errors[$k] = $v === null ? 'invalid' : 'too_long';
        }
        $vals[$k] = $v;
    }
    if (!isset($errors['ml_store_url']) && !store_valid_ml_url($vals['ml_store_url'])) {
        $errors['ml_store_url'] = 'invalid';
    }
    if ($errors) {
        throw new StoreError(400, 'validation', $errors);
    }

    $oldHero = null;
    $removeHero = store_to_bool($b['remove_hero'] ?? false);
    if ($removeHero) {
        $st = $pdo->prepare('SELECT hero_file FROM store_settings WHERE store = ?');
        $st->execute([$store]);
        $oldHero = $st->fetchColumn() ?: null;
    }
    // One statement, so a failure can't drop the hero but keep the old texts.
    $pdo->prepare('UPDATE store_settings SET title = ?, tagline = ?, ml_store_url = ?, updated_at = ?'
        . ($removeHero ? ', hero_file = NULL' : '') . ' WHERE store = ?')
        ->execute([$vals['title'], $vals['tagline'], $vals['ml_store_url'], store_now(), $store]);
    store_delete_image_files($oldHero);
    store_respond(['ok' => true, 'settings' => store_settings_json($pdo, $store)]);
});
