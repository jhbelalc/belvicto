<?php
// Usage: php tools/store-hash-password.php [password]
// Prints a password hash for 'admin_password_hash' in the store config.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
$pw = $argv[1] ?? null;
if ($pw === null) {
    fwrite(STDERR, "Password: ");
    $pw = trim((string) fgets(STDIN));
}
if (strlen($pw) < 8) {
    fwrite(STDERR, "Use at least 8 characters.\n");
    exit(1);
}
echo password_hash($pw, PASSWORD_DEFAULT), "\n";
