<?php
define('STORE_ENTRY', true);
require __DIR__ . '/../_bootstrap.php';

store_run(function () {
    header('Cache-Control: no-store');
    store_check_method('GET');
    store_check_origin();
    $authed = store_session_start(false) && !empty($_SESSION['auth']);
    $csrf = $authed ? $_SESSION['csrf'] : null;
    if ($authed) {
        session_write_close();
    }
    store_respond(['ok' => true, 'authenticated' => $authed, 'csrf' => $csrf]);
});
