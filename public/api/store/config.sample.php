<?php
// Copy to config.php (git-ignored) in this same folder on the server and set the password hash.
// Hash: php tools/store-hash-password.php
// Paths are relative to this file (public_html/api/store/), so the hosting account path
// (/home/uXXXX/domains/belvicto.com/...) never has to be typed. Both folders are created
// automatically on first use.
if (!defined('STORE_ENTRY')) {
    http_response_code(404);
    exit;
}
return [
    // Next to public_html, NOT inside it: domains/belvicto.com/store_data/store.sqlite
    'db_path'             => dirname(__DIR__, 3) . '/store_data/store.sqlite',
    // Inside public_html so the photos can be served: public_html/uploads/store
    'uploads_dir'         => dirname(__DIR__, 2) . '/uploads/store',
    'uploads_url'         => '/uploads/store',
    'admin_password_hash' => '$2y$10$replace.with.output.of.store-hash-password.php',
    'allowed_hosts'       => ['belvicto.com', 'www.belvicto.com'],
    // 'ml_image_mock_dir' => '...',  // dev-only: maps host mock.mlstatic.com to a local folder; leave unset in production
];
