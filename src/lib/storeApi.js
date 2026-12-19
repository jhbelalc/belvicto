// Browser client for the store PHP API. Contract: docs/store-spec.md.

const BASE = '/api/store';

export class StoreApiError extends Error {
    constructor(code, status, fields) {
        super(code);
        this.code = code;
        this.status = status;
        this.fields = fields || null;
    }
}

let csrfToken = null;
export const setCsrfToken = (token) => {
    csrfToken = token || null;
};

const request = async (path, { method = 'GET', json, form, signal } = {}) => {
    const headers = { Accept: 'application/json' };
    let body;
    if (json !== undefined) {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(json);
    } else if (form) {
        body = form; // browser sets the multipart boundary
    }
    if (method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken;

    let res;
    try {
        res = await fetch(`${BASE}/${path}`, {
            method,
            headers,
            body,
            signal,
            credentials: 'same-origin',
            cache: method === 'GET' && path.startsWith('admin/') ? 'no-store' : 'default',
        });
    } catch (err) {
        if (err?.name === 'AbortError') throw err;
        throw new StoreApiError('network', 0);
    }

    let data = null;
    try {
        data = await res.json();
    } catch {
        // non-JSON body (e.g. HTML error page)
    }
    if (!res.ok || !data || data.ok !== true) {
        throw new StoreApiError(data?.error || 'server_error', res.status, data?.fields);
    }
    return data;
};

const q = (params) => new URLSearchParams(params).toString();

// --- public ---------------------------------------------------------------
export const getStore = (store, signal) =>
    request(`products.php?${q({ store })}`, { signal });

export const getProduct = (store, slug, signal) =>
    request(`product.php?${q({ store, slug })}`, { signal }).then((d) => d.product);

// --- admin ----------------------------------------------------------------
export const adminSession = async () => {
    const d = await request('admin/session.php');
    setCsrfToken(d.csrf);
    return d;
};

export const adminLogin = async (password) => {
    const d = await request('admin/login.php', { method: 'POST', json: { password } });
    setCsrfToken(d.csrf);
    return d;
};

export const adminLogout = async () => {
    await request('admin/logout.php', { method: 'POST', json: {} });
    setCsrfToken(null);
};

export const adminProducts = (store) => request(`admin/products.php?${q({ store })}`);

export const adminSaveProduct = (product) =>
    request('admin/product-save.php', { method: 'POST', json: { product } }).then((d) => d.product);

export const adminDeleteProduct = (id) =>
    request('admin/product-delete.php', { method: 'POST', json: { id } });

export const adminUploadProductImage = (productId, file) => {
    const form = new FormData();
    form.append('product_id', String(productId));
    form.append('file', file);
    return request('admin/image-upload.php', { method: 'POST', form }).then((d) => d.image);
};

export const adminUploadHero = (store, file) => {
    const form = new FormData();
    form.append('hero_store', store);
    form.append('file', file);
    return request('admin/image-upload.php', { method: 'POST', form }).then((d) => d.settings);
};

export const adminDeleteImage = (id) =>
    request('admin/image-delete.php', { method: 'POST', json: { id } });

export const adminOrderImages = (productId, ids) =>
    request('admin/image-order.php', { method: 'POST', json: { product_id: productId, ids } })
        .then((d) => d.images);

export const adminSaveSettings = (settings) =>
    request('admin/settings-save.php', { method: 'POST', json: settings }).then((d) => d.settings);

// Server downloads the photos (https://*.mlstatic.com only). Per-URL failures come back in `errors`.
export const adminImportImages = (productId, urls) =>
    request('admin/image-import.php', { method: 'POST', json: { product_id: productId, urls } }).then((d) => ({
        images: d.images || [],
        errors: d.errors || [],
    }));
