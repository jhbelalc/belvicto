import React, { useMemo, useState } from 'react';
import { Download, Loader2, PackagePlus, Plus, Search } from 'lucide-react';
import { isSoldOut, normalizeText } from '@/lib/storeFormat';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import ProductRow from './ProductRow';
import { BTN_DANGER, BTN_GHOST, BTN_PRIMARY, INPUT_CLS } from './adminUtils';

const FILTERS = [
    { key: 'all', label: 'Todos', test: () => true },
    { key: 'active', label: 'Activos', test: (p) => p.active },
    { key: 'inactive', label: 'Inactivos', test: (p) => !p.active },
    { key: 'soldout', label: 'Agotados', test: (p) => isSoldOut(p) },
    { key: 'featured', label: 'Destacados', test: (p) => p.featured },
];

const ProductList = ({
    products,
    storeLabel,
    loading,
    error,
    busyIds,
    onRetry,
    onNew,
    onImport,
    onEdit,
    onToggle,
    onDuplicate,
    onDelete,
    accent,
}) => {
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState('all');
    const [category, setCategory] = useState('');
    const [toDelete, setToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const categories = useMemo(
        () => [...new Set(products.map((p) => p.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')),
        [products]
    );

    const counts = useMemo(
        () => Object.fromEntries(FILTERS.map((f) => [f.key, products.filter(f.test).length])),
        [products]
    );

    const visible = useMemo(() => {
        const test = FILTERS.find((f) => f.key === filter).test;
        const q = normalizeText(query.trim());
        return products.filter((p) => {
            if (!test(p)) return false;
            if (category && p.category !== category) return false;
            if (!q) return true;
            return normalizeText(`${p.name} ${p.brand} ${p.category} ${p.sku}`).includes(q);
        });
    }, [products, filter, category, query]);

    const confirmDelete = async () => {
        setDeleting(true);
        const ok = await onDelete(toDelete);
        setDeleting(false);
        if (ok) setToDelete(null);
    };

    return (
        <section aria-label={`Productos de ${storeLabel}`} className="mx-auto max-w-6xl px-4 py-5">
            <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-xl font-bold text-neutral-100">
                    {storeLabel}
                    <span className="ml-2 text-sm font-normal text-neutral-400">
                        {products.length} {products.length === 1 ? 'producto' : 'productos'}
                    </span>
                </h2>
                <div className="ml-auto flex flex-wrap items-center gap-2">
                    <button type="button" onClick={onImport} className={BTN_GHOST}>
                        <Download className="h-4 w-4" aria-hidden="true" />
                        Importar de Mercado Libre
                    </button>
                    <button type="button" onClick={onNew} className={BTN_PRIMARY}>
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Nuevo producto
                    </button>
                </div>
            </div>

            {products.length > 0 && (
                <div className="mt-4 space-y-3">
                    <div className="flex flex-col gap-3 sm:flex-row">
                        <div className="relative flex-1">
                            <Search
                                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500"
                                aria-hidden="true"
                            />
                            <input
                                type="search"
                                aria-label="Buscar productos"
                                placeholder="Buscar por nombre, marca, categoría o SKU"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                className={`${INPUT_CLS} pl-9`}
                            />
                        </div>
                        {categories.length > 0 && (
                            <select
                                aria-label="Filtrar por categoría"
                                value={category}
                                onChange={(e) => setCategory(e.target.value)}
                                className={`${INPUT_CLS} sm:w-56`}
                            >
                                <option value="">Todas las categorías</option>
                                {categories.map((c) => (
                                    <option key={c} value={c}>
                                        {c}
                                    </option>
                                ))}
                            </select>
                        )}
                    </div>
                    <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filtros">
                        {FILTERS.map((f) => {
                            const on = filter === f.key;
                            return (
                                <button
                                    key={f.key}
                                    type="button"
                                    aria-pressed={on}
                                    onClick={() => setFilter(f.key)}
                                    className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ac)] ${
                                        on
                                            ? 'border-transparent text-neutral-950'
                                            : 'border-neutral-700 bg-neutral-900 text-neutral-300 hover:bg-neutral-800'
                                    }`}
                                    style={on ? { backgroundColor: accent } : undefined}
                                >
                                    {f.label} <span className="opacity-70">{counts[f.key]}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            <div className="mt-4" aria-live="polite">
                {loading && products.length === 0 ? (
                    <div className="flex items-center justify-center gap-2 py-20 text-neutral-400">
                        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                        Cargando productos…
                    </div>
                ) : error ? (
                    <div className="rounded-xl border border-red-900 bg-red-950/40 p-6 text-center">
                        <p className="text-red-300">{error}</p>
                        <button type="button" onClick={onRetry} className={`${BTN_GHOST} mt-4`}>
                            Reintentar
                        </button>
                    </div>
                ) : products.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-neutral-700 p-10 text-center">
                        <PackagePlus className="mx-auto h-10 w-10 text-[var(--ac)]" aria-hidden="true" />
                        <h3 className="mt-3 text-lg font-semibold text-neutral-100">
                            Aún no hay productos en {storeLabel}
                        </h3>
                        <p className="mx-auto mt-1 max-w-sm text-sm text-neutral-400">
                            Crea tu primer producto, agrégale fotos y el enlace de Mercado Libre.
                        </p>
                        <button type="button" onClick={onNew} className={`${BTN_PRIMARY} mt-5`}>
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            Crear primer producto
                        </button>
                    </div>
                ) : visible.length === 0 ? (
                    <p className="py-12 text-center text-neutral-400">
                        Ningún producto coincide con la búsqueda o los filtros.
                    </p>
                ) : (
                    <ul className="grid gap-3 lg:grid-cols-2">
                        {visible.map((p) => (
                            <ProductRow
                                key={p.id}
                                product={p}
                                busy={busyIds.has(p.id)}
                                onEdit={onEdit}
                                onToggle={onToggle}
                                onDuplicate={onDuplicate}
                                onDelete={setToDelete}
                            />
                        ))}
                    </ul>
                )}
            </div>

            <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && !deleting && setToDelete(null)}>
                <AlertDialogContent
                    className="border-neutral-800 bg-neutral-900 text-neutral-100"
                    style={{ '--ac': accent }}
                >
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Eliminar este producto?</AlertDialogTitle>
                        <AlertDialogDescription className="text-neutral-400">
                            Se eliminará «{toDelete?.name}» junto con todas sus fotos. Esta acción no se puede
                            deshacer. Si solo quieres ocultarlo, desactívalo en su lugar.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={deleting} className={`${BTN_GHOST} mt-0`}>
                            Cancelar
                        </AlertDialogCancel>
                        <AlertDialogAction
                            disabled={deleting}
                            className={BTN_DANGER}
                            onClick={(e) => {
                                e.preventDefault();
                                confirmDelete();
                            }}
                        >
                            {deleting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                            Eliminar
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </section>
    );
};

export default ProductList;
