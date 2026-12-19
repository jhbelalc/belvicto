<?php
// Shared code for the store API: config, database, JSON/session helpers,
// validation, image pipeline and product serialization. Only endpoints (which
// define STORE_ENTRY) may load it; a direct request gets a plain 404.
if (!defined('STORE_ENTRY')) {
    http_response_code(404);
    header('Content-Type: application/json');
    echo '{"ok":false,"error":"not_found"}';
    exit;
}

const STORE_KEYS = ['motor', 'reloj'];
const STORE_MAX_IMAGES = 12;
const STORE_MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const STORE_MAX_PIXELS = 24000000; // ~100 MB RGBA once decoded
const STORE_SESSION_IDLE = 28800; // 8 h
const STORE_LOGIN_MAX_FAILS = 5;
const STORE_LOGIN_GLOBAL_FAILS = 30;
const STORE_LOGIN_WINDOW = 900; // 15 min

class StoreError extends RuntimeException
{
    public $status;
    public $errCode;
    public $fields;

    public function __construct($status, $errCode, $fields = null)
    {
        parent::__construct($errCode);
        $this->status = $status;
        $this->errCode = $errCode;
        $this->fields = $fields;
    }
}

// --- Responses --------------------------------------------------------------

function store_respond(array $data, int $status = 200, array $headers = []): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    foreach ($headers as $h) {
        header($h);
    }
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

// Runs an endpoint body; StoreError and unexpected failures become JSON errors.
function store_run(callable $fn): void
{
    ini_set('display_errors', '0');
    try {
        $fn();
    } catch (StoreError $e) {
        $out = ['ok' => false, 'error' => $e->errCode];
        if ($e->fields) {
            $out['fields'] = $e->fields;
        }
        $extra = $e->status === 429 ? ['Retry-After: ' . STORE_LOGIN_WINDOW] : [];
        store_respond($out, $e->status, $extra);
    } catch (Throwable $e) {
        error_log('store: ' . get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
        store_respond(['ok' => false, 'error' => 'server_error'], 500);
    }
}

function store_now(): string
{
    return gmdate('Y-m-d\TH:i:s\Z');
}

// --- Config and database ----------------------------------------------------

function store_config(): array
{
    static $cfg = null;
    if ($cfg !== null) {
        return $cfg;
    }
    $paths = [__DIR__ . '/config.php'];
    $env = getenv('STORE_CONFIG');
    if ($env) {
        $paths[] = $env;
    }
    foreach ($paths as $p) {
        if (is_file($p)) {
            // Swallow stray output (a UTF-8 BOM from a Windows editor would corrupt the JSON).
            ob_start();
            $c = include $p;
            ob_end_clean();
            $need = ['db_path', 'uploads_dir', 'uploads_url', 'admin_password_hash', 'allowed_hosts'];
            if (is_array($c) && count(array_diff($need, array_keys($c))) === 0) {
                return $cfg = $c;
            }
        }
    }
    throw new StoreError(503, 'not_configured');
}

function store_db(): PDO
{
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }
    $path = store_config()['db_path'];
    $dir = dirname($path);
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    $pdo = new PDO('sqlite:' . $path, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec('PRAGMA busy_timeout = 5000');
    $pdo->exec('PRAGMA foreign_keys = ON');
    $pdo->exec('PRAGMA journal_mode = WAL');
    store_migrate($pdo);
    return $pdo;
}

function store_migrate(PDO $pdo): void
{
    $v = (int) $pdo->query('PRAGMA user_version')->fetchColumn();
    if ($v >= 1) {
        return;
    }
    $pdo->exec('BEGIN IMMEDIATE');
    try {
        $v = (int) $pdo->query('PRAGMA user_version')->fetchColumn();
        if ($v < 1) {
            $pdo->exec("
CREATE TABLE products (
  id INTEGER PRIMARY KEY,
  store TEXT NOT NULL CHECK (store IN ('motor','reloj')),
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  short_description TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL CHECK (price >= 0),
  compare_at_price INTEGER NULL,
  stock INTEGER NULL,
  sku TEXT NOT NULL DEFAULT '',
  ml_url TEXT NOT NULL DEFAULT '',
  specs TEXT NOT NULL DEFAULT '[]',
  featured INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (store, slug)
);
CREATE TABLE product_images (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  file TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  alt TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_product_images_product ON product_images (product_id, sort_order);
CREATE TABLE store_settings (
  store TEXT PRIMARY KEY CHECK (store IN ('motor','reloj')),
  title TEXT NOT NULL DEFAULT '',
  tagline TEXT NOT NULL DEFAULT '',
  hero_file TEXT NULL,
  ml_store_url TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);
CREATE TABLE login_attempts (ip TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX idx_login_attempts_ip ON login_attempts (ip, at);
");
            $ins = $pdo->prepare('INSERT INTO store_settings (store, updated_at) VALUES (?, ?)');
            foreach (STORE_KEYS as $k) {
                $ins->execute([$k, store_now()]);
            }
            $pdo->exec('PRAGMA user_version = 1');
        }
        $pdo->exec('COMMIT');
    } catch (Throwable $e) {
        $pdo->exec('ROLLBACK');
        throw $e;
    }
}

// --- Request guards ---------------------------------------------------------

function store_is_https(): bool
{
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || strtolower($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
}

function store_check_method(string $method): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== $method) {
        store_respond(['ok' => false, 'error' => 'method_not_allowed'], 405, ['Allow: ' . $method]);
    }
}

// Same idea as contact.php: if the browser says where the request came from,
// it must be one of our hosts.
function store_check_origin(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? '');
    if ($origin === '') {
        return;
    }
    $host = parse_url($origin, PHP_URL_HOST);
    if (!is_string($host) || !in_array(strtolower($host), store_config()['allowed_hosts'], true)) {
        throw new StoreError(403, 'forbidden');
    }
}

// REMOTE_ADDR only: forwarding headers are set by the client and would let an
// attacker dodge the per-IP login limit. Hostinger without a CDN gives the real IP here.
function store_client_ip(): string
{
    return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
}

function store_session_start(bool $create): bool
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return true;
    }
    if (!$create && empty($_COOKIE['BVSTORE'])) {
        return false;
    }
    ini_set('session.use_strict_mode', '1');
    ini_set('session.gc_maxlifetime', (string) STORE_SESSION_IDLE);
    session_name('BVSTORE');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => store_is_https(),
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    session_start();
    if (isset($_SESSION['last']) && time() - $_SESSION['last'] > STORE_SESSION_IDLE) {
        $_SESSION = [];
        session_regenerate_id(true);
    }
    $_SESSION['last'] = time();
    return true;
}

// Entry guard for admin endpoints. Returns the PDO handle.
function store_admin_guard(string $method, bool $csrf = true, bool $keepSession = false): PDO
{
    header('Cache-Control: no-store');
    store_check_method($method);
    store_check_origin();
    if (!store_session_start(false) || empty($_SESSION['auth'])) {
        throw new StoreError(401, 'unauthorized');
    }
    if ($csrf) {
        $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if (!is_string($sent) || $sent === '' || !hash_equals((string) $_SESSION['csrf'], $sent)) {
            throw new StoreError(403, 'csrf');
        }
    }
    if (!$keepSession) {
        session_write_close();
    }
    return store_db();
}

function store_json_body(): array
{
    $raw = file_get_contents('php://input', false, null, 0, 262145);
    if ($raw === false || strlen($raw) > 262144) {
        throw new StoreError(413, 'too_large');
    }
    if (trim($raw) === '') {
        return [];
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        throw new StoreError(400, 'bad_request');
    }
    return $data;
}

function store_valid_store($v): string
{
    if (!is_string($v) || !in_array($v, STORE_KEYS, true)) {
        throw new StoreError(400, 'bad_request', ['store' => 'invalid']);
    }
    return $v;
}

// --- Text, slug, URL helpers -------------------------------------------------

function store_slugify(string $s): string
{
    $s = mb_strtolower($s, 'UTF-8');
    $s = strtr($s, [
        'á' => 'a', 'à' => 'a', 'ä' => 'a', 'â' => 'a', 'ã' => 'a', 'å' => 'a',
        'é' => 'e', 'è' => 'e', 'ë' => 'e', 'ê' => 'e',
        'í' => 'i', 'ì' => 'i', 'ï' => 'i', 'î' => 'i',
        'ó' => 'o', 'ò' => 'o', 'ö' => 'o', 'ô' => 'o', 'õ' => 'o',
        'ú' => 'u', 'ù' => 'u', 'ü' => 'u', 'û' => 'u',
        'ñ' => 'n', 'ç' => 'c', 'ß' => 'ss',
    ]);
    $s = trim(preg_replace('/[^a-z0-9]+/', '-', $s), '-');
    return trim(substr($s, 0, 80), '-');
}

function store_clean_text($v, bool $multiline): ?string
{
    if ($v === null) {
        return '';
    }
    if (!is_string($v) && !is_int($v) && !is_float($v)) {
        return null;
    }
    $v = str_replace("\r\n", "\n", (string) $v);
    $v = str_replace("\r", "\n", $v);
    if (!mb_check_encoding($v, 'UTF-8')) {
        return null;
    }
    $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', '', $v);
    if (!$multiline) {
        $v = preg_replace('/\s*\n\s*/', ' ', $v);
    }
    return trim($v);
}

function store_to_int($v)
{
    if (is_int($v)) {
        return $v >= 0 ? $v : false;
    }
    if (is_float($v)) {
        return ($v >= 0 && $v < 1e12 && floor($v) == $v) ? (int) $v : false;
    }
    if (is_string($v) && preg_match('/^\d{1,12}$/', trim($v))) {
        return (int) trim($v);
    }
    return false;
}

function store_to_bool($v): bool
{
    return $v === true || $v === 1 || $v === '1' || $v === 'true';
}

// Empty string is valid (no link). Otherwise https on a Mercado Libre host.
function store_valid_ml_url(string $u): bool
{
    if ($u === '') {
        return true;
    }
    if (strlen($u) > 500 || preg_match('/\s/', $u)) {
        return false;
    }
    $p = parse_url($u);
    if (!is_array($p) || strtolower($p['scheme'] ?? '') !== 'https' || empty($p['host']) || isset($p['user'])) {
        return false;
    }
    $h = strtolower($p['host']);
    // parse_url keeps oddities such as backslashes in the host; browsers don't.
    if (strpbrk($u, '\\') !== false || !preg_match('/^[a-z0-9.-]+$/', $h)) {
        return false;
    }
    foreach (['mercadolibre.com.co', 'mercadolibre.com'] as $d) {
        if ($h === $d || substr($h, -strlen($d) - 1) === '.' . $d) {
            return true;
        }
    }
    return false;
}

// --- Image pipeline ---------------------------------------------------------

function store_uploads_dir(): string
{
    $dir = rtrim(store_config()['uploads_dir'], '/\\');
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    return $dir;
}

function store_jpeg_orientation(string $data): int
{
    if (substr($data, 0, 2) !== "\xFF\xD8") {
        return 1;
    }
    $pos = 2;
    $len = strlen($data);
    while ($pos + 4 <= $len) {
        if ($data[$pos] !== "\xFF") {
            return 1;
        }
        $marker = ord($data[$pos + 1]);
        if ($marker === 0xDA || $marker === 0xD9) {
            return 1;
        }
        $size = unpack('n', substr($data, $pos + 2, 2))[1];
        if ($marker === 0xE1 && substr($data, $pos + 4, 6) === "Exif\0\0") {
            $t = $pos + 10; // TIFF header start
            $le = substr($data, $t, 2) === 'II';
            $u16 = function ($o) use ($data, $t, $le) {
                $b = substr($data, $t + $o, 2);
                return strlen($b) === 2 ? unpack($le ? 'v' : 'n', $b)[1] : 0;
            };
            $u32 = function ($o) use ($data, $t, $le) {
                $b = substr($data, $t + $o, 4);
                return strlen($b) === 4 ? unpack($le ? 'V' : 'N', $b)[1] : 0;
            };
            $ifd = $u32(4);
            $n = min($u16($ifd), 64);
            for ($i = 0; $i < $n; $i++) {
                $e = $ifd + 2 + $i * 12;
                if ($u16($e) === 0x0112) {
                    $o = $u16($e + 8);
                    return ($o >= 1 && $o <= 8) ? $o : 1;
                }
            }
            return 1;
        }
        $pos += 2 + $size;
    }
    return 1;
}

function store_apply_orientation($im, int $o)
{
    switch ($o) {
        case 2: imageflip($im, IMG_FLIP_HORIZONTAL); return $im;
        case 3: return imagerotate($im, 180, 0) ?: $im;
        case 4: imageflip($im, IMG_FLIP_VERTICAL); return $im;
        case 5: imageflip($im, IMG_FLIP_HORIZONTAL); return imagerotate($im, 90, 0) ?: $im;
        case 6: return imagerotate($im, -90, 0) ?: $im;
        case 7: imageflip($im, IMG_FLIP_HORIZONTAL); return imagerotate($im, -90, 0) ?: $im;
        case 8: return imagerotate($im, 90, 0) ?: $im;
    }
    return $im;
}

function store_resize_to_webp($src, int $max, int $quality, string $dest): array
{
    $w = imagesx($src);
    $h = imagesy($src);
    $scale = min(1, $max / max($w, $h));
    $nw = max(1, (int) round($w * $scale));
    $nh = max(1, (int) round($h * $scale));
    $dst = imagecreatetruecolor($nw, $nh);
    imagealphablending($dst, false);
    imagesavealpha($dst, true);
    imagefill($dst, 0, 0, imagecolorallocatealpha($dst, 0, 0, 0, 127));
    imagecopyresampled($dst, $src, 0, 0, 0, 0, $nw, $nh, $w, $h);
    $ok = imagewebp($dst, $dest, $quality);
    imagedestroy($dst);
    if (!$ok) {
        throw new RuntimeException('imagewebp failed');
    }
    return [$nw, $nh];
}

// The one image pipeline (uploads and seed): validates the file, fixes EXIF
// orientation, writes {file}-lg.webp and {file}-sm.webp. The original is not kept.
function store_ingest_image(string $path): array
{
    if (!function_exists('imagewebp')) {
        throw new RuntimeException('GD without WebP support');
    }
    $size = @filesize($path);
    if ($size === false || $size === 0) {
        throw new StoreError(400, 'bad_request', ['file' => 'empty']);
    }
    if ($size > STORE_MAX_UPLOAD_BYTES) {
        throw new StoreError(413, 'too_large');
    }
    $fi = new finfo(FILEINFO_MIME_TYPE);
    $mime = $fi->file($path);
    if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
        throw new StoreError(415, 'unsupported_media_type');
    }
    $info = @getimagesize($path);
    if (!$info || $info[0] < 1 || $info[1] < 1) {
        throw new StoreError(415, 'unsupported_media_type');
    }
    if ($info[0] * $info[1] > STORE_MAX_PIXELS) {
        throw new StoreError(413, 'too_large');
    }
    $limit = ini_get('memory_limit');
    if ($limit !== '-1' && (int) $limit < 512 && substr($limit, -1) !== 'G') {
        @ini_set('memory_limit', '512M');
    }
    $data = file_get_contents($path);
    $im = @imagecreatefromstring($data);
    if (!$im) {
        throw new StoreError(415, 'unsupported_media_type');
    }
    if ($mime === 'image/jpeg') {
        $im = store_apply_orientation($im, store_jpeg_orientation($data));
    }
    unset($data);

    $dir = store_uploads_dir();
    $base = bin2hex(random_bytes(8));
    $lg = $dir . '/' . $base . '-lg.webp';
    $sm = $dir . '/' . $base . '-sm.webp';
    try {
        [$w, $h] = store_resize_to_webp($im, 1600, 82, $lg);
        store_resize_to_webp($im, 600, 78, $sm);
    } catch (Throwable $e) {
        @unlink($lg);
        @unlink($sm);
        throw $e;
    } finally {
        imagedestroy($im);
    }
    return ['file' => $base, 'width' => $w, 'height' => $h];
}

function store_delete_image_files(?string $base): void
{
    if ($base === null || !preg_match('/^[a-f0-9]{16}$/', $base)) {
        return;
    }
    $dir = store_uploads_dir();
    @unlink($dir . '/' . $base . '-lg.webp');
    @unlink($dir . '/' . $base . '-sm.webp');
}

// Handles one multipart `file` field and returns the ingest result.
function store_ingest_upload(): array
{
    if (empty($_FILES['file'])) {
        // post_max_size exceeded leaves $_FILES and $_POST empty.
        if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0 && !$_POST) {
            throw new StoreError(413, 'too_large');
        }
        throw new StoreError(400, 'bad_request', ['file' => 'required']);
    }
    $f = $_FILES['file'];
    if (!is_array($f['error']) && $f['error'] !== UPLOAD_ERR_OK) {
        if ($f['error'] === UPLOAD_ERR_INI_SIZE || $f['error'] === UPLOAD_ERR_FORM_SIZE) {
            throw new StoreError(413, 'too_large');
        }
        throw new StoreError(400, 'bad_request', ['file' => 'upload_failed']);
    }
    if (is_array($f['tmp_name']) || !is_uploaded_file($f['tmp_name'])) {
        throw new StoreError(400, 'bad_request', ['file' => 'invalid']);
    }
    return store_ingest_image($f['tmp_name']);
}

// --- Remote image import (Mercado Libre photos) ------------------------------

// https://*.mlstatic.com only, no credentials, default port. Returns the lowercase host or null.
function store_mlstatic_host(string $url): ?string
{
    if (strlen($url) > 500 || preg_match('/[\s\\\\]/', $url)) {
        return null;
    }
    $p = parse_url($url);
    if (!is_array($p) || strtolower($p['scheme'] ?? '') !== 'https' || empty($p['host']) || isset($p['user'])
        || (isset($p['port']) && (int) $p['port'] !== 443)) {
        return null;
    }
    $h = strtolower($p['host']);
    if (!preg_match('/^[a-z0-9.-]+$/', $h) || substr($h, -strlen('.mlstatic.com')) !== '.mlstatic.com') {
        return null;
    }
    return $h;
}

// One download attempt without following redirects. Returns [status, location, error].
function store_http_get_to_file(string $url, string $dest): array
{
    $ua = 'BelvictoStore/1.0 (+https://belvicto.com)';
    $max = STORE_MAX_UPLOAD_BYTES;
    $fh = fopen($dest, 'wb');
    if (!$fh) {
        throw new RuntimeException('cannot write temp file');
    }
    $written = 0;
    $status = 0;
    $location = '';
    $err = '';
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_TIMEOUT => 15,
            CURLOPT_CONNECTTIMEOUT => 8,
            CURLOPT_USERAGENT => $ua,
            CURLOPT_HTTPHEADER => ['Accept: image/*'],
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_HEADERFUNCTION => function ($c, $line) use (&$location) {
                if (stripos($line, 'location:') === 0) {
                    $location = trim(substr($line, 9));
                }
                return strlen($line);
            },
            CURLOPT_WRITEFUNCTION => function ($c, $chunk) use ($fh, &$written, $max) {
                if (curl_getinfo($c, CURLINFO_RESPONSE_CODE) >= 300) {
                    return strlen($chunk); // redirect/error bodies are discarded
                }
                $written += strlen($chunk);
                if ($written > $max) {
                    return 0; // abort
                }
                return fwrite($fh, $chunk);
            },
        ]);
        if (defined('CURLOPT_PROTOCOLS_STR')) {
            curl_setopt($ch, CURLOPT_PROTOCOLS_STR, 'https');
        }
        $ok = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        if ($ok === false) {
            $err = $written > $max ? 'too_large' : 'download';
        }
        curl_close($ch);
    } else {
        $ctx = stream_context_create([
            'http' => [
                'method' => 'GET',
                'header' => "User-Agent: $ua\r\nAccept: image/*\r\n",
                'follow_location' => 0,
                'ignore_errors' => true,
                'timeout' => 15,
            ],
            'ssl' => ['verify_peer' => true, 'verify_peer_name' => true],
        ]);
        $in = @fopen($url, 'rb', false, $ctx);
        if (!$in) {
            $err = 'download';
        } else {
            stream_set_timeout($in, 15);
            $meta = stream_get_meta_data($in);
            foreach ($meta['wrapper_data'] ?? [] as $line) {
                if (preg_match('#^HTTP/\S+\s+(\d{3})#', $line, $m)) {
                    $status = (int) $m[1];
                } elseif (stripos($line, 'location:') === 0) {
                    $location = trim(substr($line, 9));
                }
            }
            $deadline = time() + 15;
            while (!feof($in) && $status < 300) {
                $chunk = fread($in, 65536);
                if ($chunk === false || time() > $deadline) {
                    $err = 'download';
                    break;
                }
                $written += strlen($chunk);
                if ($written > $max) {
                    $err = 'too_large';
                    break;
                }
                fwrite($fh, $chunk);
            }
            fclose($in);
        }
    }
    fclose($fh);
    return [$status, $location, $err];
}

// Downloads one https://*.mlstatic.com image to a temp file and returns its path.
// Throws StoreError('host' | 'download' | 'too_large'). The caller deletes the file.
function store_fetch_remote_image(string $url): string
{
    $host = store_mlstatic_host($url);
    if ($host === null) {
        throw new StoreError(400, 'host');
    }
    $tmp = tempnam(sys_get_temp_dir(), 'bvml');
    if ($tmp === false) {
        throw new RuntimeException('tempnam failed');
    }
    try {
        // Dev only: serve the mock host from a local folder.
        $mockDir = store_config()['ml_image_mock_dir'] ?? '';
        if ($mockDir !== '' && $host === 'mock.mlstatic.com') {
            $name = basename((string) parse_url($url, PHP_URL_PATH));
            $file = rtrim($mockDir, '/\\') . '/' . $name;
            if (!preg_match('/^[A-Za-z0-9._-]+$/', $name) || !is_file($file) || !copy($file, $tmp)) {
                throw new StoreError(400, 'download');
            }
            return $tmp;
        }
        $cur = $url;
        for ($hop = 0; $hop <= 3; $hop++) {
            [$status, $loc, $err] = store_http_get_to_file($cur, $tmp);
            if ($err !== '') {
                throw new StoreError(400, $err);
            }
            if ($status >= 300 && $status < 400 && $loc !== '') {
                // Follow only to another https *.mlstatic.com URL.
                if (store_mlstatic_host($loc) === null) {
                    throw new StoreError(400, 'host');
                }
                $cur = $loc;
                continue;
            }
            if ($status !== 200) {
                throw new StoreError(400, 'download');
            }
            return $tmp;
        }
        throw new StoreError(400, 'download');
    } catch (Throwable $e) {
        @unlink($tmp);
        throw $e;
    }
}

// --- Serialization ----------------------------------------------------------

function store_image_json(array $r): array
{
    $url = rtrim(store_config()['uploads_url'], '/');
    return [
        'id' => (int) $r['id'],
        'url' => $url . '/' . $r['file'] . '-lg.webp',
        'thumb' => $url . '/' . $r['file'] . '-sm.webp',
        'width' => (int) $r['width'],
        'height' => (int) $r['height'],
        'alt' => $r['alt'],
    ];
}

function store_images_for(PDO $pdo, array $ids): array
{
    if (!$ids) {
        return [];
    }
    $in = implode(',', array_fill(0, count($ids), '?'));
    $st = $pdo->prepare("SELECT * FROM product_images WHERE product_id IN ($in) ORDER BY sort_order ASC, id ASC");
    $st->execute(array_values($ids));
    $out = [];
    foreach ($st as $r) {
        $out[(int) $r['product_id']][] = store_image_json($r);
    }
    return $out;
}

function store_product_json(array $r, array $images): array
{
    $specs = json_decode($r['specs'], true);
    return [
        'id' => (int) $r['id'],
        'store' => $r['store'],
        'slug' => $r['slug'],
        'name' => $r['name'],
        'brand' => $r['brand'],
        'category' => $r['category'],
        'short_description' => $r['short_description'],
        'description' => $r['description'],
        'price' => (int) $r['price'],
        'compare_at_price' => $r['compare_at_price'] === null ? null : (int) $r['compare_at_price'],
        'stock' => $r['stock'] === null ? null : (int) $r['stock'],
        'sku' => $r['sku'],
        'ml_url' => $r['ml_url'],
        'specs' => is_array($specs) ? $specs : [],
        'featured' => (bool) $r['featured'],
        'active' => (bool) $r['active'],
        'sort_order' => (int) $r['sort_order'],
        'images' => $images,
        'created_at' => $r['created_at'],
        'updated_at' => $r['updated_at'],
    ];
}

// $where is a fixed SQL fragment built by callers; values go through $args.
function store_fetch_products(PDO $pdo, string $where, array $args): array
{
    $st = $pdo->prepare("SELECT * FROM products WHERE $where ORDER BY featured DESC, sort_order ASC, id DESC");
    $st->execute($args);
    $rows = $st->fetchAll();
    $imgs = store_images_for($pdo, array_map(fn($r) => (int) $r['id'], $rows));
    return array_map(fn($r) => store_product_json($r, $imgs[(int) $r['id']] ?? []), $rows);
}

function store_product_by_id(PDO $pdo, int $id): ?array
{
    return store_fetch_products($pdo, 'id = ?', [$id])[0] ?? null;
}

function store_settings_json(PDO $pdo, string $store): array
{
    $st = $pdo->prepare('SELECT * FROM store_settings WHERE store = ?');
    $st->execute([$store]);
    $r = $st->fetch() ?: ['title' => '', 'tagline' => '', 'hero_file' => null, 'ml_store_url' => ''];
    $hero = null;
    if ($r['hero_file']) {
        $dir = store_uploads_dir();
        $info = @getimagesize($dir . '/' . $r['hero_file'] . '-lg.webp');
        if ($info) {
            $url = rtrim(store_config()['uploads_url'], '/');
            $hero = [
                'url' => $url . '/' . $r['hero_file'] . '-lg.webp',
                'thumb' => $url . '/' . $r['hero_file'] . '-sm.webp',
                'width' => (int) $info[0],
                'height' => (int) $info[1],
            ];
        }
    }
    return [
        'store' => $store,
        'title' => $r['title'],
        'tagline' => $r['tagline'],
        'hero' => $hero,
        'ml_store_url' => $r['ml_store_url'],
    ];
}

// --- Product validation and persistence --------------------------------------

function store_validate_product(array $in, ?array $existing): array
{
    $base = $existing ?? [
        'store' => '', 'slug' => '', 'name' => '', 'brand' => '', 'category' => '',
        'short_description' => '', 'description' => '', 'price' => null,
        'compare_at_price' => null, 'stock' => null, 'sku' => '', 'ml_url' => '',
        'specs' => [], 'featured' => false, 'active' => true, 'sort_order' => 0,
    ];
    $m = array_merge($base, array_intersect_key($in, $base));
    $errors = [];
    $c = [];

    $limits = [
        'name' => [120, false], 'brand' => [60, false], 'category' => [60, false],
        'sku' => [60, false], 'short_description' => [200, false],
        'description' => [5000, true], 'ml_url' => [500, false],
    ];
    foreach ($limits as $k => [$max, $multi]) {
        $v = store_clean_text($m[$k], $multi);
        if ($v === null) {
            $errors[$k] = 'invalid';
            continue;
        }
        if (mb_strlen($v) > $max) {
            $errors[$k] = 'too_long';
        }
        $c[$k] = $v;
    }
    if (($c['name'] ?? '') === '' && !isset($errors['name'])) {
        $errors['name'] = 'required';
    }
    if (!isset($errors['ml_url']) && !store_valid_ml_url($c['ml_url'])) {
        $errors['ml_url'] = 'invalid';
    }

    $slug = $m['slug'];
    $c['slug'] = is_string($slug) ? store_slugify($slug) : '';
    if (is_string($slug) && trim($slug) !== '' && $c['slug'] === '') {
        $errors['slug'] = 'invalid';
    }

    if ($m['price'] === null || $m['price'] === '') {
        $errors['price'] = 'required';
    } elseif (($p = store_to_int($m['price'])) === false) {
        $errors['price'] = 'invalid';
    } else {
        $c['price'] = $p;
    }
    foreach (['compare_at_price', 'stock'] as $k) {
        if ($m[$k] === null || $m[$k] === '') {
            $c[$k] = null;
        } elseif (($n = store_to_int($m[$k])) === false) {
            $errors[$k] = 'invalid';
        } else {
            $c[$k] = $n;
        }
    }
    $so = store_to_int($m['sort_order'] === '' || $m['sort_order'] === null ? 0 : $m['sort_order']);
    if ($so === false || $so > 1000000) {
        $errors['sort_order'] = 'invalid';
    } else {
        $c['sort_order'] = $so;
    }
    $c['featured'] = store_to_bool($m['featured']) ? 1 : 0;
    $c['active'] = store_to_bool($m['active']) ? 1 : 0;

    $specs = [];
    if (!is_array($m['specs']) || count($m['specs']) > 30) {
        $errors['specs'] = is_array($m['specs']) ? 'too_many' : 'invalid';
    } else {
        foreach ($m['specs'] as $row) {
            $l = is_array($row) ? store_clean_text($row['label'] ?? '', false) : null;
            $v = is_array($row) ? store_clean_text($row['value'] ?? '', false) : null;
            if ($l === null || $v === null || mb_strlen($l) > 40 || mb_strlen($v) > 120 || ($l === '' && $v !== '')) {
                $errors['specs'] = 'invalid';
                break;
            }
            if ($l !== '') {
                $specs[] = ['label' => $l, 'value' => $v];
            }
        }
    }
    $c['specs'] = json_encode($specs, JSON_UNESCAPED_UNICODE);

    if ($errors) {
        throw new StoreError(400, 'validation', $errors);
    }
    return $c;
}

function store_slug_exists(PDO $pdo, string $store, string $slug, int $exceptId = 0): bool
{
    $st = $pdo->prepare('SELECT 1 FROM products WHERE store = ? AND slug = ? AND id != ?');
    $st->execute([$store, $slug, $exceptId]);
    return (bool) $st->fetchColumn();
}

// Creates (no $id) or updates a product from untrusted input and returns it.
function store_save_product(PDO $pdo, array $in, ?int $id): array
{
    $existing = null;
    if ($id !== null) {
        $st = $pdo->prepare('SELECT * FROM products WHERE id = ?');
        $st->execute([$id]);
        $existing = $st->fetch();
        if (!$existing) {
            throw new StoreError(404, 'not_found');
        }
        $existing['specs'] = json_decode($existing['specs'], true) ?: [];
        $store = $existing['store'];
    } else {
        $store = $in['store'] ?? '';
        if (!is_string($store) || !in_array($store, STORE_KEYS, true)) {
            throw new StoreError(400, 'validation', ['store' => 'invalid']);
        }
    }
    // Updating with an empty slug keeps the current one.
    if (isset($in['slug']) && !is_string($in['slug'])) {
        throw new StoreError(400, 'validation', ['slug' => 'invalid']);
    }
    if ($existing && (!isset($in['slug']) || trim($in['slug']) === '')) {
        unset($in['slug']);
    }
    $c = store_validate_product($in, $existing);

    if ($c['slug'] === '') {
        $slug = $existing ? $existing['slug'] : (store_slugify($c['name']) ?: 'producto');
        if (!$existing) {
            $root = $slug;
            for ($i = 2; store_slug_exists($pdo, $store, $slug); $i++) {
                $slug = substr($root, 0, 70) . '-' . $i;
            }
        }
        $c['slug'] = $slug;
    } elseif (store_slug_exists($pdo, $store, $c['slug'], $id ?? 0)) {
        throw new StoreError(409, 'slug_taken');
    }

    $cols = ['slug', 'name', 'brand', 'category', 'short_description', 'description', 'price',
        'compare_at_price', 'stock', 'sku', 'ml_url', 'specs', 'featured', 'active', 'sort_order'];
    $vals = array_map(fn($k) => $c[$k], $cols);
    try {
        if ($id === null) {
            $sql = 'INSERT INTO products (store, ' . implode(', ', $cols) . ', created_at, updated_at) VALUES (?, '
                . implode(', ', array_fill(0, count($cols), '?')) . ', ?, ?)';
            $now = store_now();
            $pdo->prepare($sql)->execute(array_merge([$store], $vals, [$now, $now]));
            $id = (int) $pdo->lastInsertId();
        } else {
            $sql = 'UPDATE products SET ' . implode(' = ?, ', $cols) . ' = ?, updated_at = ? WHERE id = ?';
            $pdo->prepare($sql)->execute(array_merge($vals, [store_now(), $id]));
        }
    } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? 0) === 19) {
            throw new StoreError(409, 'slug_taken');
        }
        throw $e;
    }
    return store_product_by_id($pdo, $id);
}

function store_delete_product(PDO $pdo, int $id): void
{
    $st = $pdo->prepare('SELECT file FROM product_images WHERE product_id = ?');
    $st->execute([$id]);
    $files = $st->fetchAll(PDO::FETCH_COLUMN);
    $del = $pdo->prepare('DELETE FROM products WHERE id = ?');
    $del->execute([$id]);
    if ($del->rowCount() === 0) {
        throw new StoreError(404, 'not_found');
    }
    foreach ($files as $f) {
        store_delete_image_files($f);
    }
}

function store_add_product_image(PDO $pdo, int $productId, array $img): array
{
    $pdo->prepare('INSERT INTO product_images (product_id, file, width, height, alt, sort_order) VALUES (?, ?, ?, ?, ?, '
        . '(SELECT COALESCE(MAX(sort_order), -1) + 1 FROM product_images WHERE product_id = ?))')
        ->execute([$productId, $img['file'], $img['width'], $img['height'], $img['alt'] ?? '', $productId]);
    $st = $pdo->prepare('SELECT * FROM product_images WHERE id = ?');
    $st->execute([(int) $pdo->lastInsertId()]);
    return store_image_json($st->fetch());
}
