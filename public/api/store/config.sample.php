<?php
// Copy to config.php (git-ignored) on the server and fill in the values.
// Keep db_path OUTSIDE public_html. Hash: php tools/store-hash-password.php
if (!defined('STORE_ENTRY')) {
    http_response_code(404);
    exit;
}
return [
    'db_path'             => '/home/USER/store_data/store.sqlite',
    'uploads_dir'         => '/home/USER/public_html/uploads/store',
    'uploads_url'         => '/uploads/store',
    'admin_password_hash' => '$2y$10$replace.with.output.of.store-hash-password.php',
    'allowed_hosts'       => ['belvicto.com', 'www.belvicto.com'],
];
