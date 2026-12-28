// Shared store helpers: price formatting and per-store metadata.

const COP = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
});

export const formatPrice = (value) =>
    value === null || value === undefined || Number.isNaN(Number(value))
        ? ''
        : COP.format(Number(value));

export const STORES = {
    motor: { key: 'motor', path: '/motor', label: 'Motor' },
    reloj: { key: 'reloj', path: '/reloj', label: 'Relojes' },
};

export const STORE_KEYS = Object.keys(STORES);

export const productPath = (store, slug) => `${STORES[store].path}/${slug}`;

// Stock: null = not tracked (available), 0 or less = sold out.
export const isSoldOut = (product) =>
    product?.stock !== null && product?.stock !== undefined && Number(product.stock) <= 0;

export const hasDiscount = (product) =>
    product?.compare_at_price && Number(product.compare_at_price) > Number(product.price);

// Percent off when compare_at_price is above price (whole number), else 0.
export const discountPercent = (product) =>
    hasDiscount(product)
        ? Math.round(
              (1 - Number(product.price) / Number(product.compare_at_price)) * 100
          )
        : 0;

// Lowercase and strip accents so searches match "aceite" with "Áceite".
export const normalizeText = (value) =>
    String(value ?? '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase();

// "Last units" warning shown when stock is between 1 and 3.
export const isLowStock = (product) =>
    product?.stock !== null &&
    product?.stock !== undefined &&
    Number(product.stock) >= 1 &&
    Number(product.stock) <= 3;

const MEN = /\b(hombres?|caballeros?|unisex|sin genero)\b/;
const WOMEN = /\b(mujer|mujeres|damas?|unisex|sin genero)\b/;

// Who a watch is for, read from its own text: { hombre, mujer }. Both are true for unisex,
// both false when nothing says. The "Género" spec wins, then the name and short texts; the
// long description comes last because it may mention the other gender in passing.
export const productGender = (product) => {
    const spec = (product?.specs || []).find((s) => normalizeText(s.label).trim() === 'genero');
    const sources = [
        spec?.value,
        [product?.name, product?.category, product?.short_description].join(' '),
        product?.description,
    ];
    for (const source of sources) {
        const text = normalizeText(source);
        const hombre = MEN.test(text);
        const mujer = WOMEN.test(text);
        if (hombre || mujer) return { hombre, mujer };
    }
    return { hombre: false, mujer: false };
};
