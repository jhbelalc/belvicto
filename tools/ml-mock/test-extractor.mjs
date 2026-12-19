// Node test for the Mercado Libre bookmarklet (no browser, no jsdom): a tiny DOM built from the
// mock fixtures. Run: node tools/ml-mock/test-extractor.mjs
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lib = await import(pathToFileURL(path.join(here, '../../src/lib/mlBookmarklet.js')).href);
const { extractAndSend, buildBookmarkletHref, mapListingToProduct, extractItemId, decodeImportHash, isTrustedSenderOrigin, buildMlOpenUrl } = lib;

// --- mini DOM ------------------------------------------------------------------------
const VOID = new Set(['meta', 'link', 'img', 'br', 'input', 'hr']);
const BLOCK = new Set(['p', 'div', 'li', 'tr', 'h1', 'h2', 'section']);
const decodeEnt = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');

class El {
    constructor(tag, attrs, parent) {
        this.tag = tag;
        this.attrs = attrs;
        this.parent = parent;
        this.children = [];
    }
    getAttribute(n) {
        return n in this.attrs ? this.attrs[n] : null;
    }
    get textContent() {
        return this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join('');
    }
    get innerText() {
        const walk = (n) =>
            typeof n === 'string' ? n : n.tag === 'br' ? '\n' : n.children.map(walk).join('') + (BLOCK.has(n.tag) ? '\n' : '');
        return walk(this).replace(/\n{2,}/g, '\n').trim();
    }
    get naturalWidth() {
        return 0;
    }
    querySelectorAll(sel) {
        const out = [];
        const all = (n) => n.children.forEach((c) => typeof c !== 'string' && (out.push(c), all(c)));
        all(this);
        const groups = sel.split(',').map((g) => g.trim().split(/\s+/).map(parseCompound));
        return out.filter((el) => groups.some((chain) => matchChain(el, chain, this)));
    }
    querySelector(sel) {
        return this.querySelectorAll(sel)[0] || null;
    }
}
const parseCompound = (s) => {
    const c = { tag: null, classes: [], attrs: [] };
    const re = /^([a-z0-9]+)|\.([\w-]+)|\[([\w:-]+)(?:="([^"]*)")?\]/gi;
    let m;
    let used = 0;
    while ((m = re.exec(s))) {
        used += m[0].length;
        if (m[1]) c.tag = m[1].toLowerCase();
        else if (m[2]) c.classes.push(m[2]);
        else c.attrs.push([m[3], m[4]]);
    }
    if (used !== s.length) throw new Error('unsupported selector: ' + s);
    return c;
};
const matchOne = (el, c) =>
    (!c.tag || el.tag === c.tag) &&
    c.classes.every((k) => (el.attrs.class || '').split(/\s+/).includes(k)) &&
    c.attrs.every(([a, v]) => (v === undefined ? a in el.attrs : el.attrs[a] === v));
const matchChain = (el, chain, root) => {
    if (!matchOne(el, chain[chain.length - 1])) return false;
    let i = chain.length - 2;
    for (let p = el.parent; i >= 0 && p && p !== root.parent; p = p.parent) if (matchOne(p, chain[i])) i--;
    return i < 0;
};
const parseHtml = (html) => {
    const root = new El('#root', {}, null);
    let cur = root;
    const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<(\/?)([a-zA-Z0-9]+)((?:"[^"]*"|'[^']*'|[^>"'])*)>|([^<]+)/gi;
    let m;
    while ((m = re.exec(html))) {
        if (m[4] !== undefined) cur.children.push(decodeEnt(m[4]));
        else if (m[2]) {
            const tag = m[2].toLowerCase();
            if (m[1]) {
                for (let n = cur; n; n = n.parent) if (n.tag === tag) { cur = n.parent || root; break; }
                continue;
            }
            const attrs = {};
            m[3].replace(/([\w:-]+)(?:="([^"]*)")?/g, (_, k, v) => { attrs[k] = decodeEnt(v ?? ''); return ''; });
            const el = new El(tag, attrs, cur);
            cur.children.push(el);
            if (tag === 'script') {
                const end = html.indexOf('</script>', re.lastIndex);
                el.children.push(html.slice(re.lastIndex, end));
                re.lastIndex = end + 9;
            } else if (!VOID.has(tag)) cur = el;
        }
    }
    const doc = root;
    doc.body = root.querySelector('body') || root;
    return doc;
};

// --- harness -------------------------------------------------------------------------
let pass = 0;
let fail = 0;
const ok = (cond, name, extra) => {
    if (cond) pass++;
    else {
        fail++;
        console.log('FAIL', name, extra ?? '');
    }
};
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, `\n  got ${JSON.stringify(a)}\n  exp ${JSON.stringify(b)}`);

const fixture = (f) => readFileSync(path.join(here, f), 'utf8');
const run = (html, url, { opener = false, openerClosed = false, stripLd = false } = {}) => {
    const doc = parseHtml(stripLd ? html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, '') : html);
    const u = new URL(url);
    const log = { alerts: [], posts: [], opened: [], closed: 0 };
    const W = {
        alert: (t) => log.alerts.push(t),
        btoa,
        close: () => log.closed++,
        open: (href) => (log.opened.push(href), {}),
        opener: opener ? { closed: openerClosed, postMessage: (m, o) => log.posts.push([m, o]) } : null,
    };
    extractAndSend(doc, u, W);
    return log;
};
const hash = (o) => '#belvicto=' + encodeURIComponent(JSON.stringify(o));
const PDP = fixture('pdp.html');
const LOGIN = fixture('login.html');
const PDP_URL = 'http://127.0.0.1:8010/__mlmock/pdp.html';

// 1. Product page, opener + valid hash -> postMessage, window closed
{
    const log = run(PDP, PDP_URL + hash({ o: 'http://127.0.0.1:8010', s: 'reloj', n: 'abc123' }), { opener: true });
    eq(log.alerts, [], 'no alerts');
    eq(log.opened, [], 'no tab opened');
    ok(log.closed === 1, 'window closed');
    const [msg, origin] = log.posts[0];
    eq(origin, 'http://127.0.0.1:8010', 'target origin');
    eq([msg.type, msg.v, msg.nonce, msg.store], ['belvicto-ml-import', 1, 'abc123', 'reloj'], 'envelope');
    const d = msg.data;
    eq(d.title, 'Reloj Armitron Para Hombre Plateado Y Acero Inoxidable', 'title');
    eq([d.price, d.original_price, d.stock, d.brand, d.sku], [189900, 229900, 3, 'Armitron', 'MCO2467727223'], 'price/orig/stock/brand/sku');
    eq(d.item_id, 'MCO2467727223', 'item id (from canonical)');
    eq(d.permalink, 'https://articulo.mercadolibre.com.co/MCO-2467727223-reloj-armitron-para-hombre-plateado-y-acero-inoxidable-plateado-negro-_JM', 'permalink');
    eq(d.images, [
        'https://mock.mlstatic.com/D_NQ_NP_mock1-MCO000-O.jpg',
        'https://mock.mlstatic.com/D_NQ_NP_mock2-MCO000-O.jpg',
        'https://mock.mlstatic.com/D_NQ_NP_mock3-MCO000-O.jpg',
    ], 'images normalised + deduped (4 sources, 3 ids)');
    eq(d.specs.length, 8, '8 specs');
    eq(d.specs[2], { label: 'Material de la caja', value: 'Acero inoxidable' }, 'spec row');
    ok(d.description.split('\n').length === 4 && d.description.startsWith('Reloj Armitron para hombre'), 'description lines');
    ok(d.source === 'ld+json', 'source');
    eq(d.found, ['title', 'price', 'original_price', 'stock', 'brand', 'sku', 'description', 'specs', 'images'], 'found');
}
// 2. DOM only (no JSON-LD): same data, source dom, brand from the Marca spec, image order from the gallery
{
    const log = run(PDP, PDP_URL + hash({ o: 'http://127.0.0.1:8010', s: 'motor', n: 'n1' }), { opener: true, stripLd: true });
    const d = log.posts[0][0].data;
    eq([d.title, d.price, d.original_price, d.stock, d.brand, d.source], ['Reloj Armitron Para Hombre Plateado Y Acero Inoxidable', 189900, 229900, 3, 'Armitron', 'dom'], 'DOM-only fields');
    eq(d.images.length, 3, 'DOM-only images');
    ok(d.description.startsWith('Reloj Armitron') && d.description.includes('\n'), 'DOM-only description keeps lines');
}
// 3. No opener -> opens the new-tab hand-off with #mlimport, decodable with accents
{
    const log = run(PDP, PDP_URL + hash({ o: 'https://www.belvicto.com', s: 'reloj', n: 'zz' }));
    eq(log.posts.length, 0, 'no post');
    ok(log.closed === 0, 'not closed');
    const url = log.opened[0];
    ok(url.startsWith('https://www.belvicto.com/admin/tienda?store=reloj#mlimport='), 'fallback url', url);
    const msg = decodeImportHash(url.slice(url.indexOf('#')));
    ok(msg && msg.data.specs.some((s) => s.label === 'Género' && s.value === 'Hombre'), 'accents survive base64url round trip');
    ok(msg && msg.nonce === 'zz' && msg.store === 'reloj', 'nonce/store carried');
}
// 4. Opened by hand (no hash): never uses the opener, default origin, no store
{
    const log = run(PDP, PDP_URL, { opener: true });
    eq(log.posts.length, 0, 'opener ignored without hash');
    ok(log.opened[0].startsWith('https://belvicto.com/admin/tienda#mlimport='), 'default origin', log.opened[0]);
}
// 5. Hash with a hostile origin -> ignored, falls back to the default origin
{
    const log = run(PDP, PDP_URL + hash({ o: 'https://evil.example', s: 'reloj', n: 'q' }), { opener: true });
    eq(log.posts.length, 0, 'evil origin: no post');
    ok(log.opened[0].startsWith('https://belvicto.com/admin/tienda?store=reloj#mlimport='), 'evil origin: default', log.opened[0]);
    for (const bad of ['http://belvicto.com', 'https://belvicto.com.evil.com', 'http://localhost', 'https://localhost:3000', 'http://127.0.0.1:80x'])
        ok(!run(PDP, PDP_URL + hash({ o: bad, s: 'reloj', n: 'q' }), { opener: true }).posts.length, 'rejects origin ' + bad);
    for (const good of ['https://belvicto.com', 'https://www.belvicto.com', 'http://localhost:3000', 'http://127.0.0.1:8010'])
        ok(run(PDP, PDP_URL + hash({ o: good, s: 'reloj', n: 'q' }), { opener: true }).posts.length === 1, 'accepts origin ' + good);
}
// 6. Opener closed -> fallback
{
    const log = run(PDP, PDP_URL + hash({ o: 'http://127.0.0.1:8010', s: 'reloj', n: 'q' }), { opener: true, openerClosed: true });
    ok(log.opened.length === 1 && !log.posts.length, 'closed opener -> hand-off tab');
}
// 7. Login wall (password input, h1 and og:title present) and by URL
const LOGIN_TXT = 'Primero debes iniciar sesión en Mercado Libre para poder importar un producto.';
eq(run(LOGIN, 'http://127.0.0.1:8010/__mlmock/login.html').alerts, [LOGIN_TXT], 'login wall (password input)');
eq(run('<html><body><h1>Hola</h1></body></html>', 'https://www.mercadolibre.com/jms/mco/lgz/login').alerts, [LOGIN_TXT], 'login wall (/jms/ path)');
eq(run('<html><body><h1>Verificación</h1></body></html>', 'https://www.mercadolibre.com.co/gz/account-verification?x=1').alerts, [LOGIN_TXT], 'verification wall');
eq(run('<html><body><p>Ingresa tu cuenta</p></body></html>', 'https://www.mercadolibre.com.co/algo').alerts, [LOGIN_TXT], 'login wall (text)');
// 8. No data, not a wall; not ML host
eq(run('<html><body><p>Nada</p></body></html>', 'https://articulo.mercadolibre.com.co/MCO-1-x').alerts, ['No encontré los datos de la publicación en esta página.'], 'no data');
eq(run(PDP, 'https://example.com/x').alerts, ['Abre una publicación de Mercado Libre y vuelve a tocar "Enviar a Belvicto".'], 'wrong host');
eq(run(PDP, 'https://evilmercadolibre.com.co/x').alerts.length, 1, 'lookalike host rejected');
// 9. Weak title only (plain h1) is accepted when there is no wall
{
    const log = run('<html><body><h1>Cosa</h1></body></html>', 'https://www.mercadolibre.com.co/p/MCO999?pdp_filters=item_id:MCO123#x', { opener: false });
    const msg = decodeImportHash(log.opened[0].slice(log.opened[0].indexOf('#')));
    ok(msg && msg.data.title === 'Cosa' && msg.data.item_id === 'MCO123' && msg.data.price === null, 'h1 fallback + item_id param');
}
// 10. Exceptions are reported in Spanish
{
    const log = { alerts: [] };
    extractAndSend({ querySelector: () => { throw new Error('boom'); }, querySelectorAll: () => [], body: null }, new URL('http://localhost:1/'), { alert: (t) => log.alerts.push(t) });
    ok(/^No pude leer esta publicación \(boom\)/.test(log.alerts[0] || ''), 'catch alert', log.alerts);
}
// 11. Bookmarklet href: self-contained (evaluates with nothing from module scope) and ES2017-safe syntax
{
    const href = buildBookmarkletHref();
    ok(href.startsWith('javascript:(function'), 'href prefix');
    const code = decodeURIComponent(href.slice('javascript:'.length));
    ok(!/\b(import|export|require)\b\s*[({'"a-z]/.test(code.replace(/'[^']*'|"[^"]*"/g, '')) , 'no import/export in source');
    ok(!/[\w)\]]\?\.[\w[(]|\?\?|\.\.\.|\basync\b|\bawait\b/.test(code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/'[^']*'/g, "''")), 'no ES2018+/async syntax');
    const alerts = [];
    // Run the stringified source in a fresh function scope with only fake globals (proves no closure over the module).
    new Function('document', 'location', 'window', 'unescape', 'return ' + code)(
        parseHtml('<html><body></body></html>'), new URL('https://www.mercadolibre.com.co/x'), { alert: (t) => alerts.push(t) }, unescape,
    );
    eq(alerts, ['No encontré los datos de la publicación en esta página.'], 'stringified function runs standalone');
    console.log('bookmarklet href length:', href.length);
}

// --- extractItemId ---------------------------------------------------------------------
for (const [u, id] of [
    ['https://articulo.mercadolibre.com.co/MCO-2467727223-reloj-armitron-_JM', 'MCO2467727223'],
    ['https://www.mercadolibre.com.co/reloj-armitron-hombre/up/MCO123456', 'MCO123456'],
    ['https://www.mercadolibre.com.co/reloj-armitron-MCO123456', 'MCO123456'],
    ['https://www.mercadolibre.com.co/reloj/p/MCO999?pdp_filters=item_id:MCO123', 'MCO123'],
    ['https://www.mercadolibre.com.co/reloj/p/MCO999?pdp_filters=item_id%3AMCO123', 'MCO123'],
    ['https://www.mercadolibre.com.co/reloj/p/MCO999#polycard_client=x&wid=MCO777&sid=y', 'MCO777'],
    ['https://www.mercadolibre.com.co/reloj/p/MCO999', 'MCO999'],
    ['https://www.mercadolibre.com.co/tienda/algo', ''],
    ['', ''],
]) eq(extractItemId(u), id, 'extractItemId ' + u);

// --- mapListingToProduct ---------------------------------------------------------------
{
    const d = {
        title: 'T'.repeat(130), price: 189900, original_price: 229900, stock: 3, brand: 'Armitron', sku: 'S1',
        description: '\n  Primera línea importante del reloj, con muchas palabras ' + 'palabra '.repeat(40) + '\nSegunda',
        permalink: 'https://articulo.mercadolibre.com.co/MCO-1-x#frag', specs: [{ label: 'Marca', value: 'Armitron' }, { label: ' Modelo ', value: '20/5063' }, { label: 'x'.repeat(60), value: 'v'.repeat(200) }, { label: '', value: 'huérfano' }],
    };
    const p = mapListingToProduct(d, 'reloj', 'https://www.mercadolibre.com.co/pegado');
    eq([p.store, p.name.length, p.price, p.compare_at_price, p.stock, p.brand, p.sku, p.active, p.featured, p.category], ['reloj', 120, 189900, 229900, 3, 'Armitron', 'S1', false, false, ''], 'map basics');
    ok(p.short_description.length <= 200 && p.short_description.startsWith('Primera línea importante') && /palabra$/.test(p.short_description), 'short_description cut on a word', p.short_description);
    ok(!p.short_description.includes('\n'), 'short_description single line');
    eq(p.specs.length, 2, 'Marca and empty label removed');
    eq([p.specs[0], p.specs[1].label.length, p.specs[1].value.length], [{ label: 'Modelo', value: '20/5063' }, 40, 120], 'spec truncation');
    eq(p.ml_url, 'https://articulo.mercadolibre.com.co/MCO-1-x', 'permalink without hash');
    eq(mapListingToProduct({ ...d, permalink: 'https://evil.com/MCO-1' }, 'motor', 'https://www.mercadolibre.com.co/pegado').ml_url, 'https://www.mercadolibre.com.co/pegado', 'bad permalink -> pasted link');
    eq(mapListingToProduct({ ...d, permalink: 'http://articulo.mercadolibre.com.co/x' }, 'motor', '').ml_url, '', 'http permalink, no pasted -> empty');
    eq(mapListingToProduct({ ...d, original_price: 100 }, 'motor').compare_at_price, null, 'compare only if > price');
    eq(mapListingToProduct({ ...d, original_price: 189900 }, 'motor').compare_at_price, null, 'compare equal -> null');
    eq(mapListingToProduct({ title: 'x' }, 'motor').price, null, 'missing price -> null');
    eq(mapListingToProduct({ title: 'x', description: 'Corta' }, 'motor').short_description, 'Corta', 'short description short');
    eq(mapListingToProduct({ title: 'x', description: 'a'.repeat(250) }, 'motor').short_description.length, 200, 'no spaces: hard cut');
}
// --- admin helpers ---------------------------------------------------------------------
ok(isTrustedSenderOrigin('https://articulo.mercadolibre.com.co') && isTrustedSenderOrigin('https://www.mercadolibre.com'), 'trusted ML origins');
ok(!isTrustedSenderOrigin('https://mercadolibre.com.co.evil.com') && !isTrustedSenderOrigin('http://articulo.mercadolibre.com.co') && !isTrustedSenderOrigin('http://localhost:5173') && !isTrustedSenderOrigin('null'), 'untrusted origins (prod)');
ok(isTrustedSenderOrigin('http://localhost:5173', true) && isTrustedSenderOrigin('http://127.0.0.1:8010', true) && !isTrustedSenderOrigin('http://evil.com', true), 'dev origins');
eq(
    decodeURIComponent(buildMlOpenUrl('https://a.mercadolibre.com.co/MCO-1-x?y=1#old', 'reloj', 'nn', 'http://localhost:5173').split('#belvicto=')[1]),
    '{"o":"http://localhost:5173","s":"reloj","n":"nn"}',
    'open url hash',
);
ok(!buildMlOpenUrl('https://a.mercadolibre.com.co/MCO-1-x?y=1#old', 'reloj', 'nn', 'http://localhost:5173').includes('#old'), 'existing hash dropped');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
