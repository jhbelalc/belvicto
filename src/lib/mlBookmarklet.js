// Import a product from a Mercado Libre listing. Contract: docs/store-spec.md (last section).
//
// extractAndSend() runs INSIDE the Mercado Libre tab as a bookmarklet. It must stay one
// self-contained function (no imports, no module-scope variables, no network calls): only its
// source text travels. The optional (D, L, W) arguments exist for tests (fake document,
// location and window); as a bookmarklet it is called without arguments.
/* eslint-disable no-var, prefer-const */
export function extractAndSend(D, L, W) {
    D = D || document;
    L = L || location;
    W = W || window;
    try {
        var host = L.hostname.toLowerCase();
        if (!/(^|\.)mercadolibre\.com(\.co)?$/.test(host) && host !== 'localhost' && host !== '127.0.0.1') {
            W.alert('Abre una publicación de Mercado Libre y vuelve a tocar "Enviar a Belvicto".');
            return;
        }

        // --- Hand-off info from the admin tab: #belvicto={"o":origin,"s":store,"n":nonce} ---
        var origin = 'https://belvicto.com';
        var store = '';
        var nonce = '';
        var hasHash = false;
        try {
            var h = JSON.parse(decodeURIComponent(L.hash.replace(/^#belvicto=/, '')));
            if (/^(https:\/\/(www\.)?belvicto\.com|http:\/\/(localhost|127\.0\.0\.1):\d+)$/.test(h.o)) {
                origin = h.o;
                hasHash = true;
            }
            if (h.s === 'motor' || h.s === 'reloj') store = h.s;
            if (typeof h.n === 'string' && /^[\w-]{1,64}$/.test(h.n)) nonce = h.n;
        } catch (e) {
            // no hash: opened by hand
        }

        var q = function (s, r) {
            return (r || D).querySelector(s);
        };
        var qa = function (s, r) {
            return Array.prototype.slice.call((r || D).querySelectorAll(s));
        };
        var txt = function (el) {
            return el ? String(el.innerText || el.textContent || '').trim() : '';
        };
        var attr = function (el, a) {
            return el ? String(el.getAttribute(a) || '').trim() : '';
        };
        var num = function (v) {
            if (v === null || v === undefined) return null;
            var s = String(v).trim();
            if (/^\d+(\.\d{1,2})?$/.test(s)) return Math.round(parseFloat(s));
            s = s.replace(/[^\d]/g, '');
            return s ? parseInt(s, 10) : null;
        };

        // --- Login / verification wall -----------------------------------------------------
        var wall =
            /\/login|\/jms\/|\/gz\/account-verification/.test(L.pathname) ||
            !!q('input[type="password"]') ||
            /ingresa tu|ingresa a tu|verifica tu|iniciar sesi[oó]n/i.test(txt(D.body).slice(0, 4000));

        // --- Source 1: JSON-LD Product -----------------------------------------------------
        var ld = null;
        var seek = function (n) {
            if (!n || ld) return;
            if (Array.isArray(n)) {
                n.forEach(seek);
                return;
            }
            var t = n['@type'];
            if (t === 'Product' || (Array.isArray(t) && t.indexOf('Product') > -1)) ld = n;
            else seek(n['@graph']);
        };
        qa('script[type="application/ld+json"]').forEach(function (s) {
            try {
                seek(JSON.parse(s.textContent));
            } catch (e) {
                // ignore malformed block
            }
        });
        ld = ld || {};
        var offer = Array.isArray(ld.offers) ? ld.offers[0] : ld.offers;
        offer = offer || {};
        var ldImgs = [].concat(ld.image || []).map(function (i) {
            return i && typeof i === 'object' ? i.url : i;
        });

        // --- Source 2: DOM -----------------------------------------------------------------
        var strongTitle = String(ld.name || '').trim() || txt(q('h1.ui-pdp-title'));
        var weakTitle = txt(q('h1')) || attr(q('meta[property="og:title"]'), 'content');
        // A bare h1 / og:title also exists on login pages, so it only counts when there is no wall.
        var title = strongTitle || (wall ? '' : weakTitle);
        if (!title) {
            W.alert(
                wall
                    ? 'Primero debes iniciar sesión en Mercado Libre para poder importar un producto.'
                    : 'No encontré los datos de la publicación en esta página.'
            );
            return;
        }

        var price = num(offer.price != null ? offer.price : offer.lowPrice);
        if (price === null) price = num(attr(q('meta[itemprop="price"]'), 'content'));
        if (price === null) price = num(txt(q('.ui-pdp-price__second-line .andes-money-amount__fraction')));

        var orig = null;
        ['.ui-pdp-price__original-value .andes-money-amount__fraction', '.ui-pdp-price s .andes-money-amount__fraction', 's .andes-money-amount__fraction'].some(function (s) {
            orig = num(txt(q(s)));
            return orig !== null;
        });

        var stock = null;
        var st = txt(q('.ui-pdp-buybox__quantity__available'));
        var sm = /\((\d+)\s+disponibles?\)/i.exec(st);
        if (sm) stock = parseInt(sm[1], 10);
        else if (/[uú]ltim[oa]s? (unidad|disponible)/i.test(st)) stock = 1;
        else if (/OutOfStock/.test(String(offer.availability || ''))) stock = 0;

        var description = String(ld.description || '').trim() || txt(q('.ui-pdp-description__content'));

        var specs = [];
        var seen = {};
        var addSpec = function (l, v) {
            l = String(l).replace(/\s+/g, ' ').trim();
            v = String(v).replace(/\s+/g, ' ').trim();
            if (l && v && !seen[l.toLowerCase()]) {
                seen[l.toLowerCase()] = 1;
                specs.push({ label: l.slice(0, 200), value: v.slice(0, 500) });
            }
        };
        qa('.andes-table tr').forEach(function (tr) {
            addSpec(txt(q('th', tr)), txt(q('td', tr)));
        });
        qa('.ui-vpp-highlighted-specs__key-value').forEach(function (el) {
            var t = txt(el);
            var i = t.indexOf(':');
            if (i > 0) addSpec(t.slice(0, i), t.slice(i + 1));
        });

        var brand = '';
        var b = ld.brand;
        brand = String((b && typeof b === 'object' ? b.name : b) || '').trim();
        if (!brand) {
            specs.some(function (s) {
                if (/^marca$/i.test(s.label)) {
                    brand = s.value;
                    return true;
                }
                return false;
            });
        }

        // --- Images (gallery first, then JSON-LD, then og:image) -----------------------------
        var imgs = [];
        var ids = {};
        var addImg = function (u, w) {
            u = String(u || '').trim().split(/\s+/)[0];
            if (!u || u.indexOf('data:') === 0 || (w > 0 && w < 80)) return;
            if (u.slice(0, 2) === '//') u = 'https:' + u;
            var m = /^(https:\/\/[a-z0-9.-]+\.mlstatic\.com\/)(D_(?:NQ|Q)_NP_)(?:2X_)?([\w-]+?)-[A-Z]\.(webp|jpe?g|png)(?:\?.*)?$/i.exec(u);
            var key;
            if (m) {
                key = m[3];
                u = m[1] + 'D_NQ_NP_' + m[3] + '-O.' + m[4];
            } else if (/^https:\/\/[a-z0-9.-]+\.mlstatic\.com\//i.test(u)) {
                key = u.split('?')[0];
            } else return;
            if (ids[key] || imgs.length >= 12) return;
            ids[key] = 1;
            imgs.push(u);
        };
        var gal = qa('.ui-pdp-gallery img');
        if (!gal.length) gal = qa('figure img');
        gal.forEach(function (im) {
            var srcset = attr(im, 'srcset');
            var big = srcset ? srcset.split(',').pop() : '';
            addImg(attr(im, 'data-zoom') || big || attr(im, 'data-src') || attr(im, 'src'), +attr(im, 'width') || im.naturalWidth || 0);
        });
        ldImgs.forEach(function (u) {
            addImg(u, 0);
        });
        addImg(attr(q('meta[property="og:image"]'), 'content'), 0);

        // --- Item id, permalink -------------------------------------------------------------
        var href = String(L.href).split('#')[0];
        var canon = attr(q('link[rel="canonical"]'), 'href');
        var itemId = '';
        [href, canon].some(function (u) {
            var d = u;
            try {
                d = decodeURIComponent(u);
            } catch (e) {
                // keep raw
            }
            var m = /(?:item_id:|wid=)MCO-?(\d+)/i.exec(d) || /MCO-?(\d+)/i.exec(d);
            itemId = m ? 'MCO' + m[1] : '';
            return !!itemId;
        });

        var data = {
            item_id: itemId,
            permalink: canon || href,
            title: title.slice(0, 300),
            price: price,
            original_price: orig,
            stock: stock,
            brand: brand.slice(0, 200),
            sku: String(ld.sku || '').trim().slice(0, 200),
            description: description.slice(0, 5000),
            specs: specs.slice(0, 30),
            images: imgs,
            source: strongTitle ? (ld.name ? 'ld+json' : 'dom') : 'og',
        };
        data.found = ['title', 'price', 'original_price', 'stock', 'brand', 'sku', 'description', 'specs', 'images'].filter(function (k) {
            var v = data[k];
            return Array.isArray(v) ? v.length > 0 : v !== null && v !== '';
        });

        // --- Hand back to the admin ---------------------------------------------------------
        var msg = { type: 'belvicto-ml-import', v: 1, nonce: nonce, store: store, data: data };
        // Only talk to the opener when the admin told us who it is (the #belvicto hash).
        if (hasHash && W.opener && !W.opener.closed) {
            try {
                W.opener.postMessage(msg, origin);
                W.close();
                return;
            } catch (e) {
                // fall through to the new-tab hand-off
            }
        }
        var b64 = W.btoa(unescape(encodeURIComponent(JSON.stringify(msg)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        var w2 = W.open(origin + '/admin/tienda' + (store ? '?store=' + store : '') + '#mlimport=' + b64, '_blank');
        if (!w2) W.alert('Tu navegador bloqueó la ventana nueva. Permite ventanas emergentes para Mercado Libre e inténtalo de nuevo.');
    } catch (err) {
        W.alert('No pude leer esta publicación (' + (err && err.message ? err.message : 'error') + '). Inténtalo de nuevo.');
    }
}
/* eslint-enable no-var, prefer-const */

export const buildBookmarkletHref = () =>
    'javascript:' + encodeURIComponent('(' + extractAndSend.toString() + ')()');

// --- Admin side ------------------------------------------------------------------------

export const ML_MSG_TYPE = 'belvicto-ml-import';

// Listing id: item_id:/wid= params win (catalog pages /p/MCO999?...item_id:MCO123), then MCO-123 / MCO123.
export const extractItemId = (url) => {
    let s = String(url || '');
    try {
        s = decodeURIComponent(s);
    } catch {
        // keep raw
    }
    const m = /(?:item_id:|wid=)MCO-?(\d+)/i.exec(s) || /MCO-?(\d+)/i.exec(s);
    return m ? `MCO${m[1]}` : '';
};

const MAX_ML_URL = 500;

const cutWords = (text, max) => {
    if (text.length <= max) return text;
    const slice = text.slice(0, max);
    const sp = slice.lastIndexOf(' ');
    const out = sp > max * 0.5 ? slice.slice(0, sp) : slice;
    return out.replace(/[\s,;:.\-–—]+$/, '');
};

const toInt = (v) => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
};

// Same host rule as adminUtils isMlUrl (kept local so this file stays dependency-free for tests).
const isMlLink = (value) => {
    if (!value || value.length > MAX_ML_URL || /\s/.test(value)) return false;
    try {
        const u = new URL(value);
        const h = u.hostname.toLowerCase();
        return (
            u.protocol === 'https:' &&
            (h === 'mercadolibre.com.co' || h.endsWith('.mercadolibre.com.co') || h === 'mercadolibre.com' || h.endsWith('.mercadolibre.com'))
        );
    } catch {
        return false;
    }
};

export const mapListingToProduct = (data, store, pastedLink = '') => {
    const d = data || {};
    const price = toInt(d.price);
    const original = toInt(d.original_price);
    const description = String(d.description || '').replace(/\r\n?/g, '\n').trim().slice(0, 5000);
    const firstLine =
        description
            .split('\n')
            .map((l) => l.trim())
            .find(Boolean) || '';
    const permalink = String(d.permalink || '').split('#')[0];
    const pasted = String(pastedLink || '').split('#')[0];
    const specs = (Array.isArray(d.specs) ? d.specs : [])
        .map((s) => ({
            label: String(s?.label || '').trim().slice(0, 40),
            value: String(s?.value || '').trim().slice(0, 120),
        }))
        .filter((s) => s.label && s.value && !/^marca$/i.test(s.label))
        .slice(0, 30);
    return {
        store,
        slug: '',
        name: String(d.title || '').trim().slice(0, 120),
        brand: String(d.brand || '').trim().slice(0, 60),
        category: '',
        short_description: cutWords(firstLine, 200),
        description,
        price,
        compare_at_price: price !== null && original !== null && original > price ? original : null,
        stock: toInt(d.stock),
        sku: String(d.sku || '').trim().slice(0, 60),
        ml_url: isMlLink(permalink) ? permalink : isMlLink(pasted) ? pasted : '',
        specs,
        featured: false,
        active: false,
    };
};

// What the admin could not read, in Spanish, for the preview.
export const missingFields = (data) => {
    const f = new Set(data?.found || []);
    const labels = {
        title: 'nombre',
        price: 'precio',
        original_price: 'precio anterior',
        stock: 'stock',
        brand: 'marca',
        sku: 'SKU',
        description: 'descripción',
        specs: 'especificaciones',
        images: 'fotos',
    };
    return Object.entries(labels)
        .filter(([k]) => !f.has(k))
        .map(([, v]) => v);
};

// Hosts that may send us data: https Mercado Libre in production, local fixture in dev.
export const isTrustedSenderOrigin = (origin, dev = false) => {
    try {
        const u = new URL(origin);
        const h = u.hostname.toLowerCase();
        if (u.protocol === 'https:') {
            return h === 'mercadolibre.com.co' || h.endsWith('.mercadolibre.com.co') || h === 'mercadolibre.com' || h.endsWith('.mercadolibre.com');
        }
        return dev && u.protocol === 'http:' && (h === 'localhost' || h === '127.0.0.1');
    } catch {
        return false;
    }
};

const MLSTATIC_URL = /^https:\/\/[a-z0-9.-]+\.mlstatic\.com\//i;
const isStr = (v) => typeof v === 'string';
const isNumOrNull = (v) => v === null || v === undefined || (typeof v === 'number' && Number.isFinite(v));

// Anyone can craft a /admin/tienda#mlimport= link, so check every field the dialog uses:
// strings are strings, photos only point at Mercado Libre's image CDN.
export const isValidImportMessage = (msg) => {
    const d = msg && msg.data;
    return (
        !!msg &&
        msg.type === ML_MSG_TYPE &&
        msg.v === 1 &&
        !!d &&
        typeof d === 'object' &&
        isStr(d.title) &&
        ['description', 'brand', 'sku', 'permalink', 'item_id'].every((k) => d[k] === undefined || isStr(d[k])) &&
        ['price', 'original_price', 'stock'].every((k) => isNumOrNull(d[k])) &&
        Array.isArray(d.images) &&
        d.images.length <= 12 &&
        d.images.every((u) => isStr(u) && u.length < 1000 && MLSTATIC_URL.test(u)) &&
        Array.isArray(d.specs) &&
        d.specs.every((sp) => sp && isStr(sp.label) && isStr(sp.value))
    );
};

export const newNonce = () => {
    const a = new Uint8Array(12);
    crypto.getRandomValues(a);
    return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
};

// URL for window.open: the listing link with the hand-off hash (an existing hash is dropped).
export const buildMlOpenUrl = (link, store, nonce, origin) => {
    const u = new URL(link);
    u.hash = '';
    return `${u.toString()}#belvicto=${encodeURIComponent(JSON.stringify({ o: origin, s: store, n: nonce }))}`;
};

// "#mlimport=<base64url(utf8 json)>" -> message object, or null.
export const decodeImportHash = (hash) => {
    const m = /^#mlimport=([A-Za-z0-9_-]+)$/.exec(hash || '');
    if (!m) return null;
    try {
        const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
        const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
        const msg = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
        return isValidImportMessage(msg) ? msg : null;
    } catch {
        return null;
    }
};
