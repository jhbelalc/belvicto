import React from 'react';
import { Copy, ExternalLink, ImageOff, Pencil, Trash2 } from 'lucide-react';
import { formatPrice, hasDiscount, isSoldOut, productPath } from '@/lib/storeFormat';
import { ICON_BTN } from './adminUtils';

const Badge = ({ tone = 'neutral', children }) => {
    const tones = {
        neutral: 'bg-neutral-800 text-neutral-300',
        amber: 'bg-amber-500/15 text-amber-300',
        red: 'bg-red-500/15 text-red-300',
        accent: 'bg-[var(--ac)]/15 text-[var(--ac)]',
    };
    return (
        <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>
    );
};

const Toggle = ({ checked, onChange, disabled, label }) => (
    <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={onChange}
        className="flex items-center gap-2 rounded-lg px-1 py-1.5 text-sm text-neutral-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ac)] disabled:opacity-50"
    >
        <span
            className={`relative h-6 w-11 rounded-full transition-colors ${
                checked ? 'bg-[var(--ac)]' : 'bg-neutral-700'
            }`}
        >
            <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                    checked ? 'left-[22px]' : 'left-0.5'
                }`}
            />
        </span>
        {label}
    </button>
);

const ProductRow = ({ product, busy, onEdit, onToggle, onDuplicate, onDelete }) => {
    const thumb = product.images?.[0]?.thumb;
    const soldOut = isSoldOut(product);
    return (
        <li
            className={`rounded-xl border border-neutral-800 bg-neutral-900 p-3 sm:p-4 ${
                product.active ? '' : 'opacity-80'
            }`}
        >
            <div className="flex gap-3 sm:gap-4">
                <button
                    type="button"
                    onClick={() => onEdit(product)}
                    aria-label={`Editar ${product.name}`}
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-neutral-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ac)] sm:h-24 sm:w-24"
                >
                    {thumb ? (
                        <img
                            src={thumb}
                            alt=""
                            loading="lazy"
                            className="h-full w-full object-cover"
                        />
                    ) : (
                        <span className="flex h-full w-full items-center justify-center text-neutral-600">
                            <ImageOff className="h-6 w-6" aria-hidden="true" />
                        </span>
                    )}
                </button>

                <div className="min-w-0 flex-1">
                    <h3 className="truncate text-base font-semibold text-neutral-100">{product.name}</h3>
                    <p className="truncate text-sm text-neutral-400">
                        {[product.brand, product.category].filter(Boolean).join(' · ') || 'Sin marca ni categoría'}
                    </p>
                    <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-sm">
                        <span className="font-bold text-[var(--ac)]">{formatPrice(product.price)}</span>
                        {product.compare_at_price ? (
                            <span
                                className={`text-xs ${
                                    hasDiscount(product)
                                        ? 'text-neutral-500 line-through'
                                        : 'text-amber-400'
                                }`}
                                title={hasDiscount(product) ? undefined : 'No se muestra como oferta: debe ser mayor que el precio'}
                            >
                                {formatPrice(product.compare_at_price)}
                            </span>
                        ) : null}
                        <span className="text-xs text-neutral-400">
                            {product.stock === null || product.stock === undefined
                                ? 'Stock sin control'
                                : `Stock: ${product.stock}`}
                        </span>
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                        {!product.active && <Badge>Inactivo</Badge>}
                        {product.featured && <Badge tone="accent">Destacado</Badge>}
                        {soldOut && <Badge tone="red">Agotado</Badge>}
                        {!product.ml_url && <Badge tone="amber">Sin enlace ML</Badge>}
                    </div>
                </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-neutral-800 pt-3">
                <Toggle
                    label="Activo"
                    checked={product.active}
                    disabled={busy}
                    onChange={() => onToggle(product, 'active')}
                />
                <Toggle
                    label="Destacado"
                    checked={product.featured}
                    disabled={busy}
                    onChange={() => onToggle(product, 'featured')}
                />
                <div className="ml-auto flex gap-1.5">
                    <button
                        type="button"
                        onClick={() => onEdit(product)}
                        className={`${ICON_BTN} !w-auto gap-2 px-3 text-sm font-semibold`}
                    >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                        Editar
                    </button>
                    <button
                        type="button"
                        onClick={() => onDuplicate(product)}
                        disabled={busy}
                        className={ICON_BTN}
                        aria-label={`Duplicar ${product.name}`}
                        title="Duplicar"
                    >
                        <Copy className="h-4 w-4" />
                    </button>
                    {product.active && product.slug && (
                        <a
                            href={productPath(product.store, product.slug)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={ICON_BTN}
                            aria-label={`Ver ${product.name} en la tienda`}
                            title="Ver en tienda"
                        >
                            <ExternalLink className="h-4 w-4" />
                        </a>
                    )}
                    <button
                        type="button"
                        onClick={() => onDelete(product)}
                        disabled={busy}
                        className={`${ICON_BTN} hover:!bg-red-950 hover:!text-red-300`}
                        aria-label={`Eliminar ${product.name}`}
                        title="Eliminar"
                    >
                        <Trash2 className="h-4 w-4" />
                    </button>
                </div>
            </div>
        </li>
    );
};

export default ProductRow;
