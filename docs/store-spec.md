# Belvicto stores: spec and API contract

Two storefronts on belvicto.com, sharing one backend and one admin panel:

| Store key | Public URL | What it sells |
|---|---|---|
| `motor` | `/motor`, `/motor/:slug` | Engine products: oils, fuel additives, grease… |
| `reloj` | `/reloj`, `/reloj/:slug` | Watches |

Admin panel: `/admin/tienda` (Spanish only, for the owner).

Country: Colombia. Currency: COP, whole pesos (no decimals), formatted with
`new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })`.

Purchase (phase 1): a single **"Comprar en Mercado Libre"** button that opens the
product's Mercado Libre listing (`ml_url`) in a new tab (`target="_blank" rel="noopener noreferrer"`).
No cart, no on-site payment, no WhatsApp button yet.

## Hosting constraints

- Production is Hostinger shared hosting: static files + PHP. No Node, no PocketBase.
- The site is a Vite SPA; `public/.htaccess` rewrites unknown paths to `index.html`.
- Backend = plain PHP 8.2+ (no Composer), PDO SQLite, GD (WebP), fileinfo.
- The SQLite file lives **outside** the web root. Uploaded images live in a web-served folder.
- Everything under `public/` is copied verbatim into the build (`dist/apps/web`). So **no local
  config, database or uploaded image may ever live under `public/`**.

## Files and folders

```
public/api/store/
  _bootstrap.php          config loading, PDO + schema migration, JSON helpers, session, CSRF, origin check
  config.sample.php       committed template; real config.php is git-ignored
  .htaccess               deny direct access to _bootstrap.php, config*.php, *.sqlite
  products.php            public: list
  product.php             public: one product
  admin/login.php, logout.php, session.php
  admin/products.php, product-save.php, product-delete.php
  admin/image-upload.php, image-delete.php, image-order.php
  admin/settings-save.php
public/uploads/store/.htaccess   (committed) disable script execution, allow only image files
tools/php-dev.mjs          starts `php -S 127.0.0.1:8000` for local dev (finds php, enables extensions)
tools/php-router.php       dev router: serves /uploads/store/* from the local data dir, else public/
tools/store-hash-password.php  CLI: prints password_hash() for config
.store-data/               local dev only, git-ignored: config.php, store.sqlite, uploads/
src/lib/storeApi.js        browser client for every endpoint below (shared by shop and admin)
src/lib/storeFormat.js     formatPrice(), store metadata (labels, routes)
```

### Config

`_bootstrap.php` loads config from, in order: `__DIR__ . '/config.php'` (production),
then the path in env var `STORE_CONFIG` (local dev, set by `tools/php-dev.mjs` to
`.store-data/config.php`). Config is a PHP file returning an array:

```php
return [
  'db_path'             => '/home/USER/store_data/store.sqlite', // outside public_html
  'uploads_dir'         => '/home/USER/public_html/uploads/store', // filesystem path
  'uploads_url'         => '/uploads/store',                       // URL prefix
  'admin_password_hash' => '$2y$...',                              // from tools/store-hash-password.php
  'allowed_hosts'       => ['belvicto.com', 'www.belvicto.com'],   // dev adds localhost, 127.0.0.1
];
```

If config is missing → every endpoint returns 503 `{ok:false,error:"not_configured"}`.

## Database (SQLite, created/migrated automatically by `_bootstrap.php` via `PRAGMA user_version`)

```sql
products (
  id INTEGER PRIMARY KEY,
  store TEXT NOT NULL CHECK (store IN ('motor','reloj')),
  slug TEXT NOT NULL,                 -- lowercase a-z0-9 and '-', unique per store; auto from name if empty
  name TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',  -- free text, e.g. "Aceites", "Aditivos", "Grasas", "Automáticos"
  short_description TEXT NOT NULL DEFAULT '',  -- one line for cards
  description TEXT NOT NULL DEFAULT '',        -- plain text, newlines allowed, NEVER rendered as HTML
  price INTEGER NOT NULL CHECK (price >= 0),   -- COP
  compare_at_price INTEGER NULL,               -- "antes" price; shown struck through when > price
  stock INTEGER NULL,                          -- NULL = not tracked; 0 = agotado
  sku TEXT NOT NULL DEFAULT '',
  ml_url TEXT NOT NULL DEFAULT '',             -- must be https and host ending in mercadolibre.com.co or mercadolibre.com, or empty
  specs TEXT NOT NULL DEFAULT '[]',            -- JSON array of {label, value}
  featured INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,   -- ISO 8601 UTC
  UNIQUE (store, slug)
)
product_images (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  file TEXT NOT NULL,          -- random base name; files are {file}-lg.webp and {file}-sm.webp
  width INTEGER NOT NULL, height INTEGER NOT NULL,   -- of the -lg file
  alt TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
)
store_settings (
  store TEXT PRIMARY KEY CHECK (store IN ('motor','reloj')),
  title TEXT NOT NULL DEFAULT '', tagline TEXT NOT NULL DEFAULT '',
  hero_file TEXT NULL,          -- same naming as product images
  ml_store_url TEXT NOT NULL DEFAULT '',   -- link to the seller's whole ML store (optional)
  updated_at TEXT NOT NULL
)
login_attempts ( ip TEXT NOT NULL, at INTEGER NOT NULL )   -- unix seconds
```

Enable `PRAGMA foreign_keys = ON` and `journal_mode = WAL` on connect.

Images: uploads (JPEG/PNG/WebP, ≤ 10 MB, ≤ 40 MP) are decoded with GD, EXIF-orientation
fixed for JPEG, and re-encoded to WebP: `-lg` max 1600 px longest side (q 82), `-sm` max
600 px (q 78). The original is never stored. Max 12 images per product. Deleting a
product or image removes its files.

## JSON shapes

All responses are JSON `{ ok: true, ... }` or `{ ok: false, error: "<code>" }` with a matching
HTTP status (400 bad_request/validation, 401 unauthorized, 403 forbidden/csrf, 404 not_found,
405, 409 slug_taken, 413 too_large, 415, 429 rate_limited, 500 server_error, 503 not_configured).
Validation errors may add `fields: { name: "required", ... }`.

```js
Image   = { id, url, thumb, width, height, alt }          // url/thumb are absolute paths (uploads_url + file)
Product = { id, store, slug, name, brand, category, short_description, description,
            price, compare_at_price, stock, sku, ml_url, specs: [{label, value}],
            featured: bool, active: bool, sort_order, images: [Image], created_at, updated_at }
Settings = { store, title, tagline, hero: { url, thumb, width, height } | null, ml_store_url }
```

Ordering everywhere: `featured DESC, sort_order ASC, id DESC`; images by `sort_order ASC, id ASC`.

## Endpoints

Public (GET, cacheable for 60 s):

- `GET /api/store/products.php?store=motor` →
  `{ ok, settings: Settings, categories: [string], products: [Product] }` — active products only,
  `categories` = distinct non-empty categories of those products, sorted.
- `GET /api/store/product.php?store=reloj&slug=xyz` → `{ ok, product: Product }` (active only, else 404).

Admin (session cookie; every POST needs header `X-CSRF-Token` and passes the origin check;
GETs send `Cache-Control: no-store`):

- `GET  admin/session.php` → `{ ok, authenticated: bool, csrf: string|null }`
- `POST admin/login.php` `{ password }` → `{ ok, csrf }`. Rate limit: 5 failed tries per IP per
  15 min → 429. Uses `password_verify`. Regenerates session id. (CSRF header not required here,
  origin check is.)
- `POST admin/logout.php` → `{ ok }`
- `GET  admin/products.php?store=motor` → `{ ok, settings, products: [Product] }` (includes inactive)
- `POST admin/product-save.php` `{ product: Partial<Product> }` — no `id` → create; with `id` → update.
  Ignores `images`, `created_at`, `updated_at`. → `{ ok, product }`
- `POST admin/product-delete.php` `{ id }` → `{ ok }`
- `POST admin/image-upload.php` multipart: `file` + either `product_id` (append image) or
  `hero_store` (replace that store's hero) → `{ ok, image }` or `{ ok, settings }`
- `POST admin/image-delete.php` `{ id }` → `{ ok }`
- `POST admin/image-order.php` `{ product_id, ids: [imageId...] }` → `{ ok, images }`
- `POST admin/settings-save.php` `{ store, title, tagline, ml_store_url, remove_hero?: bool }` → `{ ok, settings }`

## Security requirements

- Session: name `BVSTORE`, cookie HttpOnly, SameSite=Strict, Secure when HTTPS, idle timeout 8 h.
- CSRF token: random 32 bytes hex, stored in session, compared with `hash_equals`.
- Origin check like `public/contact.php`: if `Origin`/`Referer` present, host must be in `allowed_hosts`.
- All SQL through prepared statements. Validate `store` against the two keys everywhere.
- Text limits: name 120, brand/category/sku 60, short_description 200, description 5000,
  specs ≤ 30 rows of label 40 / value 120, title 80, tagline 200, urls 500.
- `public/uploads/store/.htaccess` turns off PHP/script handling; files are only `*.webp` with random names.
- Never echo exception messages to the client; log with `error_log`.

## Local development

- `node tools/php-dev.mjs` → PHP built-in server on `127.0.0.1:8000`, docroot `public/`, router
  `tools/php-router.php`, env `STORE_CONFIG=<abs>/.store-data/config.php`. On first run, if
  `.store-data/config.php` is missing, it creates one with local paths and the password hash of
  `admin` (dev only), and prints that fact.
- Vite (`server.proxy` and `preview.proxy`) forwards `/api` and `/uploads` to `http://127.0.0.1:8000`.

## Frontend

Routes (already wired in `src/App.jsx`, lazily loaded):

- `/motor`, `/reloj` → `src/pages/store/StorePage.jsx` (prop `store`)
- `/motor/:slug`, `/reloj/:slug` → `src/pages/store/ProductPage.jsx` (prop `store`)
- `/admin/tienda` → `src/pages/admin/StoreAdminPage.jsx`

Storefront UI strings are bilingual through `useI18n()` with keys prefixed `shop.` in
`src/i18n/strings.js`; product content is shown as entered (Spanish). Admin UI is Spanish only,
hard-coded, no i18n keys.

## Import from a Mercado Libre listing (bookmarklet)

No Mercado Libre account integration. Mercado Libre answers server requests and automated
browsers with 403 / an account-verification wall, and a page on belvicto.com cannot read
mercadolibre.com.co (same-origin policy). So the listing is read **in the owner's own Chrome tab**
by a bookmarklet, and the data is handed back to the admin tab.

### Flow

1. Admin → "Importar de Mercado Libre" dialog (current store preselected, Motor/Relojes switch).
   First time: the dialog shows the bookmarklet as a draggable link **"Enviar a Belvicto"** with
   install instructions (drag to the bookmarks bar; Ctrl+Shift+B shows the bar).
2. Owner pastes the listing link → "Abrir en Mercado Libre" → admin calls
   `window.open(url + '#belvicto=' + encodeURIComponent(JSON.stringify({o: location.origin, s: store, n: nonce})))`
   (no `noopener`, so `window.opener` may survive) and waits ("Esperando datos de Mercado Libre…",
   with Cancel). The nonce is random per attempt.
3. In the ML tab the owner clicks the bookmarklet. It extracts the data (below) and sends
   `{type: 'belvicto-ml-import', v: 1, nonce, store, data}`:
   - via `window.opener.postMessage(msg, origin)` when `window.opener` is available, then `window.close()`;
   - otherwise (opener severed by COOP, or the bookmarklet was used on a listing opened by hand)
     it opens `origin + '/admin/tienda?store=' + store + '#mlimport=' + base64url(utf8(JSON))` in a new tab.
   `origin` comes from the `#belvicto=` hash; without it the default is `https://belvicto.com`.
   Only `https://belvicto.com`, `https://www.belvicto.com`, `http://localhost:<port>` and
   `http://127.0.0.1:<port>` are accepted as targets.
4. Admin receives it (message listener: `event.origin` must be an `https://` Mercado Libre host, nonce must
   match an open attempt; or the `#mlimport=` hash on load, which is removed from the URL immediately),
   shows a **preview** (photo thumbnails, name, price, compare price, stock, brand, specs count,
   description length, list of fields NOT found), and "Crear producto":
   - `adminSaveProduct` with the mapped fields, `active: false`, category '' → then
   - `POST admin/image-import.php {product_id, urls}` → server downloads the photos
   - opens the normal ProductEditor on the new product; toast "Importado como inactivo: revisa y actívalo"
     plus any photo errors.
   - Duplicate check before creating: if a product (any store, from the admin list data already loaded
     for both stores via adminProducts) has an ml_url containing the same item id (`MCO\d+`), warn with
     "Ver existente" / "Crear de todos modos".

### Bookmarklet extraction (runs on the ML page, no network calls, no external scripts)

- Must be on a Mercado Libre host (`*.mercadolibre.com.co`, `*.mercadolibre.com`); dev fixture hosts
  `localhost`/`127.0.0.1` are also accepted. Otherwise `alert('Abre una publicación de Mercado Libre y vuelve a tocar "Enviar a Belvicto".')`.
- **Login / verification:** if no product title can be found AND (the URL path contains `/login`,
  `/jms/`, `/gz/account-verification`, or the page has a password input, or a "Ingresa"/"verifica" style
  wall), `alert('Primero debes iniciar sesión en Mercado Libre para poder importar un producto.')`.
  If no title is found otherwise: `alert('No encontré los datos de la publicación en esta página.')`.
- Sources, in order, merging the first non-empty value per field:
  1. `script[type="application/ld+json"]` objects (also inside `@graph`) with `@type` Product:
     name, image (string | array), description, brand(.name), sku, offers(.price / .lowPrice), offers.availability.
  2. DOM: title `h1.ui-pdp-title` (fallback first `h1`); price `meta[itemprop="price"]`, else
     `.ui-pdp-price__second-line .andes-money-amount__fraction`; original price
     `.ui-pdp-price__original-value .andes-money-amount__fraction` or `s .andes-money-amount__fraction`;
     stock from `.ui-pdp-buybox__quantity__available` text "(N disponibles)" (or "Último disponible" → 1);
     description `.ui-pdp-description__content` innerText; specs from `.andes-table` rows (`th` / `td`)
     and `.ui-vpp-highlighted-specs__key-value` ("Label: value"); brand from a spec labelled Marca.
  3. og meta: `og:title`, `og:image`.
- Images: gallery `figure img` / `.ui-pdp-gallery img` (`data-zoom`, `srcset` largest, `src`), plus
  JSON-LD images; keep only `https://*.mlstatic.com/` URLs; normalise picture URLs of the form
  `.../D_NQ_NP_<id>-<suffix>.<ext>` to the original-size `-O` variant; dedupe by `<id>`; max 12; skip
  data: URLs and tiny thumbnails.
- Prices: digits only (COP has no decimals; "189.900" → 189900).
- Item id: from the URL (`MCO-?\d+`, or `item_id:`/`wid=` params); `permalink` = canonical link
  (`link[rel=canonical]`) else `location.href` without hash.
- Payload `data`: `{ item_id, permalink, title, price, original_price, stock, brand, sku, description,
  specs: [{label, value}], images: [url], found: [field names], source: 'ld+json'|'dom'|... }`.
  Cap strings (description 5000, specs 30 rows) before sending.

### Mapping to Product (done in the admin, then the normal save validation applies)

name=title(≤120), price, compare_at_price=original_price if > price, stock, brand, sku,
description, short_description = first non-empty line of description (≤200, cut on a word),
specs (excluding Marca since it is in brand), ml_url = permalink (must pass the ml_url rule, else the
pasted link), active=false, featured=false, category=''.

### Endpoint

`POST admin/image-import.php` `{ product_id, urls: [string] }` (admin guard, CSRF, origin) →
`{ ok, images: [Image], errors: [{url, error}] }`. Rules: ≤12 URLs and never more than the product's
remaining photo slots; each URL must be `https://` on a host ending in `.mlstatic.com` (else error
`host`); download with curl (fallback streams), User-Agent `BelvictoStore/1.0 (+https://belvicto.com)`,
15 s timeout, no redirects to other hosts, ≤10 MB, then the normal WebP pipeline. Per-URL failures
are reported, not fatal. Dev only: config `ml_image_mock_dir` maps host `mock.mlstatic.com` to local files.
