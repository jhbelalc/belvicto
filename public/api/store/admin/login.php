<?php
define('STORE_ENTRY', true);
require __DIR__ . '/../_bootstrap.php';

store_run(function () {
    header('Cache-Control: no-store');
    store_check_method('POST');
    store_check_origin();
    $cfg = store_config();
    $pdo = store_db();
    $ip = store_client_ip();
    $since = time() - STORE_LOGIN_WINDOW;

    $pdo->prepare('DELETE FROM login_attempts WHERE at < ?')->execute([$since]);
    $st = $pdo->prepare('SELECT COUNT(*) FROM login_attempts WHERE ip = ? AND at >= ?');
    $st->execute([$ip, $since]);
    $global = (int) $pdo->query('SELECT COUNT(*) FROM login_attempts')->fetchColumn();
    if ((int) $st->fetchColumn() >= STORE_LOGIN_MAX_FAILS || $global >= STORE_LOGIN_GLOBAL_FAILS) {
        throw new StoreError(429, 'rate_limited');
    }

    $body = store_json_body();
    $pw = $body['password'] ?? '';
    if (!is_string($pw) || $pw === '' || strlen($pw) > 200 || !password_verify($pw, $cfg['admin_password_hash'])) {
        $pdo->prepare('INSERT INTO login_attempts (ip, at) VALUES (?, ?)')->execute([$ip, time()]);
        usleep(300000);
        throw new StoreError(401, 'unauthorized');
    }

    $pdo->prepare('DELETE FROM login_attempts WHERE ip = ?')->execute([$ip]);
    store_session_start(true);
    session_regenerate_id(true);
    $_SESSION['auth'] = true;
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
    $_SESSION['last'] = time();
    $csrf = $_SESSION['csrf'];
    session_write_close();
    store_respond(['ok' => true, 'csrf' => $csrf]);
});
