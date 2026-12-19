// Local dev backend: PHP built-in server for public/ + the store API.
// Usage: node tools/php-dev.mjs [--port 8000]   (Vite proxies /api and /uploads to :8000)
import { spawn, execFileSync, execSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, '.store-data');
const configPath = path.join(dataDir, 'config.php');
const toPosix = (p) => p.replace(/\\/g, '/');

const findPhp = () => {
    if (process.env.PHP_BIN && existsSync(process.env.PHP_BIN)) return process.env.PHP_BIN;
    try {
        const out = execSync(process.platform === 'win32' ? 'where php' : 'command -v php', {
            stdio: ['ignore', 'pipe', 'ignore'],
        })
            .toString()
            .split(/\r?\n/)[0]
            .trim();
        if (out && existsSync(out)) return out;
    } catch {
        // not on PATH
    }
    const local = process.env.LOCALAPPDATA;
    if (local) {
        const wg = path.join(
            local,
            'Microsoft/WinGet/Packages/PHP.PHP.8.3_Microsoft.Winget.Source_8wekyb3d8bbwe/php.exe',
        );
        if (existsSync(wg)) return wg;
    }
    return null;
};

const php = findPhp();
if (!php) {
    console.error('php not found. Install PHP 8.2+ or set PHP_BIN to php.exe.');
    process.exit(1);
}
const phpDir = path.dirname(php);
const extDir = path.join(phpDir, 'ext');
const phpStr = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

const runPhp = (args) => execFileSync(php, args, { stdio: ['ignore', 'pipe', 'inherit'] }).toString();

mkdirSync(path.join(dataDir, 'uploads'), { recursive: true });
if (!existsSync(configPath)) {
    const hash = runPhp(['-r', "echo password_hash('admin', PASSWORD_DEFAULT);"]).trim();
    writeFileSync(
        configPath,
        `<?php
// Local dev config (git-ignored). Admin password: "admin". Never use in production.
return [
    'db_path'             => ${phpStr(toPosix(path.join(dataDir, 'store.sqlite')))},
    'uploads_dir'         => ${phpStr(toPosix(path.join(dataDir, 'uploads')))},
    'uploads_url'         => '/uploads/store',
    'admin_password_hash' => ${phpStr(hash)},
    'allowed_hosts'       => ['localhost', '127.0.0.1'],
    'ml_image_mock_dir'   => ${phpStr(toPosix(path.join(root, 'tools/ml-mock/pictures')))},
];
`,
    );
    console.log(`[php-dev] Created dev config ${configPath}`);
    console.log('[php-dev] Admin password for local dev is: admin');
}

const exts = ['pdo_sqlite', 'gd', 'fileinfo', 'mbstring', 'openssl', 'curl'];
const phpFlags = [
    '-d', `extension_dir=${extDir}`,
    ...exts.flatMap((e) => ['-d', `extension=${e}`]),
    '-d', 'upload_max_filesize=10M',
    '-d', 'post_max_size=12M',
    '-d', 'memory_limit=512M',
];

const portArgIdx = process.argv.indexOf('--port');
const port = portArgIdx > -1 ? Number(process.argv[portArgIdx + 1]) : 8000;
if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error('Invalid --port');
    process.exit(1);
}

const env = { ...process.env, STORE_CONFIG: toPosix(configPath) };
const nodeDir = 'C:\\Program Files\\nodejs';
if (process.platform === 'win32' && !(env.PATH || env.Path || '').includes(nodeDir)) {
    env.PATH = `${nodeDir};${env.PATH || env.Path || ''}`;
}

console.log(`[php-dev] PHP: ${php}`);
console.log(`[php-dev] Listening on http://127.0.0.1:${port} (docroot public/)`);
const child = spawn(
    php,
    [...phpFlags, '-S', `127.0.0.1:${port}`, '-t', path.join(root, 'public'), path.join(root, 'tools/php-router.php')],
    { cwd: root, env, stdio: 'inherit' },
);
console.log(`[php-dev] php pid ${child.pid}, node pid ${process.pid}`);

const stop = () => {
    if (!child.killed) child.kill();
    process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
child.on('exit', (code) => process.exit(code ?? 0));
