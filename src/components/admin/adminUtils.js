// Shared helpers and constants for the store admin panel (Spanish only).

export const ACCENTS = { motor: '#ff7a00', reloj: '#d4af37' };

export const MAX_IMAGES = 12;

// Shared control styles (solid dark palette, independent from the site theme).
export const INPUT_CLS =
    'w-full rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2.5 text-base sm:text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus-visible:border-[var(--ac)] focus-visible:ring-2 focus-visible:ring-[var(--ac)]/40 disabled:opacity-50 aria-[invalid=true]:border-red-500';
export const LABEL_CLS = 'mb-1.5 block text-sm font-medium text-neutral-200';
export const BTN_BASE =
    'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ac)] focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-950 disabled:cursor-not-allowed disabled:opacity-50';
export const BTN_PRIMARY = `${BTN_BASE} bg-[var(--ac)] text-neutral-950 hover:brightness-110`;
export const BTN_GHOST = `${BTN_BASE} border border-neutral-700 bg-neutral-900 text-neutral-100 hover:bg-neutral-800`;
export const BTN_DANGER = `${BTN_BASE} bg-red-600 text-white hover:bg-red-500`;
export const ICON_BTN =
    'inline-flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-700 bg-neutral-900 text-neutral-200 transition-colors hover:bg-neutral-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ac)] disabled:cursor-not-allowed disabled:opacity-40';

export const SPEC_TEMPLATES = {
    motor: ['Viscosidad', 'Volumen', 'Norma API', 'Tipo de motor', 'Presentación'],
    reloj: [
        'Movimiento',
        'Material de la caja',
        'Diámetro',
        'Correa',
        'Resistencia al agua',
        'Garantía',
    ],
};

const ERROR_TEXT = {
    network: 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.',
    rate_limited: 'Demasiados intentos, espera unos minutos.',
    not_configured: 'La tienda aún no está configurada en el servidor.',
    unauthorized: 'Sesión expirada.',
    slug_taken: 'Ya existe otro producto con ese enlace.',
    too_large: 'La imagen es demasiado grande (máximo 10 MB).',
    unsupported_media_type: 'El archivo no es una imagen válida (usa JPG, PNG o WebP).',
    not_found: 'No se encontró el elemento. Puede que ya haya sido eliminado.',
    forbidden: 'Acción no permitida. Recarga la página e inténtalo de nuevo.',
    csrf: 'La sesión de seguridad venció. Recarga la página e inténtalo de nuevo.',
    server_error: 'Error del servidor. Inténtalo de nuevo en un momento.',
    validation: 'Revisa los datos marcados.',
    bad_request: 'La solicitud no es válida. Recarga la página e inténtalo de nuevo.',
    method_not_allowed: 'La solicitud no es válida. Recarga la página e inténtalo de nuevo.',
};

export const isAuthError = (err) => err?.status === 401;

export const errorMessage = (err, fallback = 'No se pudo completar la acción.') => {
    if (!err) return fallback;
    if (err.status === 415) return ERROR_TEXT.unsupported_media_type;
    if (err.status === 413) return ERROR_TEXT.too_large;
    // Field-level reasons that make sense on their own (e.g. photo limit).
    const fieldCode = err.fields && Object.values(err.fields)[0];
    if (fieldCode && FIELD_TEXT[fieldCode] && err.fields.file) return FIELD_TEXT[fieldCode];
    return ERROR_TEXT[err.code] || (err.code ? `${fallback} (${err.code})` : fallback);
};

const FIELD_TEXT = {
    required: 'Este campo es obligatorio.',
    too_long: 'Es demasiado largo.',
    invalid: 'El valor no es válido.',
    too_many: 'Hay demasiadas filas.',
    too_many_images: 'Máximo 12 fotos por producto.',
    empty: 'El archivo está vacío.',
    upload_failed: 'No se pudo recibir el archivo. Inténtalo de nuevo.',
};
export const fieldMessage = (code) => FIELD_TEXT[code] || `Valor no válido (${code}).`;

export const slugify = (text) =>
    String(text || '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80)
        .replace(/-+$/g, '');

// "45.900", "45,900", "$ 45900" -> 45900. Empty -> null. Invalid -> NaN.
export const parsePrice = (value) => {
    const raw = String(value ?? '').replace(/[\s$]/g, '');
    if (raw === '') return null;
    if (/^\d+$/.test(raw)) return Number(raw);
    if (/^\d{1,3}([.,]\d{3})+$/.test(raw)) return Number(raw.replace(/[.,]/g, ''));
    return Number.NaN;
};

export const parseIntOrNull = (value) => {
    const raw = String(value ?? '').trim();
    if (raw === '') return null;
    return /^-?\d+$/.test(raw) ? Number(raw) : Number.NaN;
};

export const isMlUrl = (value) => {
    if (!value) return true;
    try {
        const u = new URL(value);
        const host = u.hostname.toLowerCase();
        return (
            u.protocol === 'https:' &&
            (host === 'mercadolibre.com.co' ||
                host.endsWith('.mercadolibre.com.co') ||
                host === 'mercadolibre.com' ||
                host.endsWith('.mercadolibre.com'))
        );
    } catch {
        return false;
    }
};

// Same order as the server: featured first, then sort_order, then newest.
export const sortProducts = (list) =>
    [...list].sort(
        (a, b) =>
            Number(b.featured) - Number(a.featured) ||
            a.sort_order - b.sort_order ||
            b.id - a.id
    );
