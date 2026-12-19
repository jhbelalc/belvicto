import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Bookmark, ChevronDown, ChevronUp, ExternalLink, ImageOff, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { adminImportImages, adminProducts, adminSaveProduct } from '@/lib/storeApi';
import { STORES, STORE_KEYS, formatPrice } from '@/lib/storeFormat';
import {
    buildBookmarkletHref,
    buildMlOpenUrl,
    extractItemId,
    isTrustedSenderOrigin,
    isValidImportMessage,
    mapListingToProduct,
    missingFields,
    newNonce,
} from '@/lib/mlBookmarklet';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ACCENTS, BTN_GHOST, BTN_PRIMARY, INPUT_CLS, LABEL_CLS, errorMessage, fieldMessage, isAuthError, isMlUrl, parsePrice } from './adminUtils';

const INSTALLED_KEY = 'belvicto.mlBookmarkletInstalled';
const DEV = import.meta.env.DEV;
// Dev only: the local fixture pages stand in for Mercado Libre.
const isDevFixture = (v) => DEV && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/__mlmock\/[\w.-]+$/.test(v);

const FIELD_NAMES = {
    name: 'Nombre',
    price: 'Precio',
    compare_at_price: 'Precio anterior',
    stock: 'Stock',
    brand: 'Marca',
    sku: 'SKU',
    short_description: 'Descripción corta',
    description: 'Descripción',
    ml_url: 'Enlace de Mercado Libre',
    specs: 'Especificaciones',
    slug: 'Enlace',
    store: 'Tienda',
};
const PHOTO_ERRORS = {
    host: 'enlace no permitido',
    download: 'no se pudo descargar',
    too_large: 'pesa más de 10 MB',
    invalid_image: 'no es una imagen válida',
    limit: 'máximo 12 fotos',
    server_error: 'error del servidor',
};

const readInstalled = () => {
    try {
        return localStorage.getItem(INSTALLED_KEY) === '1';
    } catch {
        return false;
    }
};

const validStore = (s) => (STORE_KEYS.includes(s) ? s : null);

const MlImportDialog = ({ currentStore, accent, products, initialMessage, onClose, onCreated, onViewExisting, onAuthError }) => {
    const [target, setTarget] = useState(validStore(initialMessage?.store) || currentStore);
    const [link, setLink] = useState('');
    const [message, setMessage] = useState(initialMessage || null);
    const [waiting, setWaiting] = useState(false);
    const [installed, setInstalled] = useState(readInstalled);
    const [showInstall, setShowInstall] = useState(() => !readInstalled());
    const [creating, setCreating] = useState(false);
    const [errors, setErrors] = useState([]);
    const [manualPrice, setManualPrice] = useState('');
    const [allowDuplicate, setAllowDuplicate] = useState(false);
    const [lists, setLists] = useState(null); // { motor: [...], reloj: [...] } for the duplicate check
    const attempt = useRef(null);

    const href = useMemo(() => buildBookmarkletHref(), []);
    // React warns about javascript: URLs in href props, so the attribute is set on the node itself.
    const bookmarkRef = useCallback((el) => el && el.setAttribute('href', href), [href]);

    // Data coming back from the Mercado Libre tab.
    useEffect(() => {
        const onMessage = (e) => {
            if (!isTrustedSenderOrigin(e.origin, DEV)) return;
            const msg = e.data;
            if (!isValidImportMessage(msg) || !attempt.current || msg.nonce !== attempt.current) return;
            attempt.current = null;
            setWaiting(false);
            setErrors([]);
            setManualPrice('');
            setAllowDuplicate(false);
            setMessage(msg);
            toast.success('Datos recibidos de Mercado Libre.');
        };
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, []);

    // Both stores' lists, to warn about a listing that is already imported.
    useEffect(() => {
        if (!message) return undefined;
        let live = true;
        Promise.all(STORE_KEYS.map((k) => adminProducts(k).then((d) => [k, d.products || []])))
            .then((pairs) => live && setLists(Object.fromEntries(pairs)))
            .catch(() => live && setLists(Object.fromEntries(STORE_KEYS.map((k) => [k, k === currentStore ? products : []]))));
        return () => {
            live = false;
        };
    }, [message]); // eslint-disable-line react-hooks/exhaustive-deps

    const data = message?.data;
    const mapped = useMemo(() => (data ? mapListingToProduct(data, target, link.trim()) : null), [data, target, link]);
    const itemId = data ? data.item_id || extractItemId(data.permalink) || extractItemId(link) : '';
    const duplicate = useMemo(() => {
        if (!itemId || !lists) return null;
        for (const k of STORE_KEYS) {
            const found = (lists[k] || []).find((p) => extractItemId(p.ml_url) === itemId);
            if (found) return found;
        }
        return null;
    }, [itemId, lists]);

    const linkText = link.trim();
    const linkOk = (isMlUrl(linkText) && /^https:/i.test(linkText)) || isDevFixture(linkText);
    const busy = creating;

    const openMl = () => {
        if (!linkOk || waiting) return;
        const nonce = newNonce();
        attempt.current = nonce;
        const w = window.open(buildMlOpenUrl(linkText, target, nonce, window.location.origin), '_blank');
        if (!w) {
            attempt.current = null;
            toast.error('El navegador bloqueó la pestaña nueva. Permite ventanas emergentes e inténtalo de nuevo.');
            return;
        }
        setWaiting(true);
    };

    const cancelWaiting = () => {
        attempt.current = null;
        setWaiting(false);
    };

    const markInstalled = () => {
        try {
            localStorage.setItem(INSTALLED_KEY, '1');
        } catch {
            // private mode: just keep it in memory
        }
        setInstalled(true);
        setShowInstall(false);
    };

    const create = async () => {
        if (busy || !mapped) return;
        const payload = { ...mapped };
        if (payload.price === null) {
            const p = parsePrice(manualPrice);
            if (p === null || Number.isNaN(p)) {
                setErrors(['Precio: escribe el precio del producto (solo números).']);
                return;
            }
            payload.price = p;
        }
        setCreating(true);
        setErrors([]);
        let product;
        try {
            product = await adminSaveProduct(payload);
        } catch (err) {
            setCreating(false);
            if (isAuthError(err)) {
                onAuthError();
                return;
            }
            if (err.fields) {
                setErrors(Object.entries(err.fields).map(([k, c]) => `${FIELD_NAMES[k] || k}: ${fieldMessage(c)}`));
            } else {
                setErrors([errorMessage(err, 'No se pudo crear el producto.')]);
            }
            return;
        }
        let images = [];
        let failed = [];
        if (data.images.length) {
            try {
                const res = await adminImportImages(product.id, data.images);
                images = res.images;
                failed = res.errors;
            } catch (err) {
                if (isAuthError(err)) {
                    onAuthError();
                    return;
                }
                failed = data.images.map((url) => ({ url, error: 'download' }));
                toast.error(errorMessage(err, 'No se pudieron importar las fotos.'));
            }
        }
        setCreating(false);
        onCreated({ ...product, images });
        toast.success('Importado como inactivo: revisa y actívalo.');
        if (failed.length) {
            const reasons = [...new Set(failed.map((f) => PHOTO_ERRORS[f.error] || f.error))].join(', ');
            toast.warning(`${failed.length} ${failed.length === 1 ? 'foto no se pudo importar' : 'fotos no se pudieron importar'} (${reasons}). Súbelas a mano en el editor.`, { duration: 9000 });
        }
    };

    const missing = data ? missingFields(data) : [];
    const lines = data ? (data.description || '').split('\n').map((l) => l.trim()).filter(Boolean) : [];

    return (
        <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
            <DialogContent
                closeLabel="Cerrar"
                style={{ '--ac': accent }}
                onInteractOutside={(e) => {
                    if (e.target?.closest?.('[data-sonner-toast]')) e.preventDefault();
                }}
                className="max-h-[92vh] max-w-2xl overflow-y-auto border-neutral-800 bg-neutral-950 text-neutral-100"
            >
                <div>
                    <DialogTitle className="text-lg font-bold">Importar de Mercado Libre</DialogTitle>
                    <DialogDescription className="mt-1 text-sm text-neutral-400">
                        Lee una de tus publicaciones desde tu propio navegador y crea el producto (inactivo) con sus fotos.
                    </DialogDescription>
                </div>

                {!message && (
                    <div className="space-y-5">
                        <section className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
                            <button
                                type="button"
                                onClick={() => setShowInstall((v) => !v)}
                                aria-expanded={showInstall}
                                className="flex w-full items-center gap-2 text-left text-sm font-semibold text-neutral-100"
                            >
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--ac)] text-xs text-neutral-950">
                                    1
                                </span>
                                {installed ? 'Favorito «Enviar a Belvicto» instalado' : 'Instala el favorito «Enviar a Belvicto» (una sola vez)'}
                                {showInstall ? <ChevronUp className="ml-auto h-4 w-4" aria-hidden="true" /> : <ChevronDown className="ml-auto h-4 w-4" aria-hidden="true" />}
                            </button>
                            {showInstall && (
                                <div className="mt-3 space-y-3 text-sm text-neutral-300">
                                    <p>
                                        Arrástralo a tu barra de favoritos (Ctrl+Shift+B si no la ves). Hacer clic aquí no hace nada.
                                    </p>
                                    <a
                                        ref={bookmarkRef}
                                        draggable="true"
                                        onClick={(e) => {
                                            e.preventDefault();
                                            toast.info('No se usa con clic aquí: arrástralo a tu barra de favoritos.');
                                        }}
                                        className="inline-flex cursor-grab items-center gap-2 rounded-full bg-[var(--ac)] px-4 py-2 text-sm font-semibold text-neutral-950 shadow active:cursor-grabbing"
                                    >
                                        <Bookmark className="h-4 w-4" aria-hidden="true" />
                                        Enviar a Belvicto
                                    </a>
                                    {!installed && (
                                        <div>
                                            <button type="button" onClick={markInstalled} className={BTN_GHOST}>
                                                Ya lo instalé
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </section>

                        <section className="space-y-3">
                            <p className="flex items-center gap-2 text-sm font-semibold text-neutral-100">
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--ac)] text-xs text-neutral-950">
                                    2
                                </span>
                                Pega el enlace de tu publicación
                            </p>
                            <div className="flex gap-1 rounded-xl bg-neutral-900 p-1" role="group" aria-label="Tienda de destino">
                                {STORE_KEYS.map((k) => (
                                    <button
                                        key={k}
                                        type="button"
                                        aria-pressed={k === target}
                                        disabled={waiting}
                                        onClick={() => setTarget(k)}
                                        className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ac)] disabled:opacity-50 ${
                                            k === target ? 'text-neutral-950' : 'text-neutral-300 hover:bg-neutral-800'
                                        }`}
                                        style={k === target ? { backgroundColor: ACCENTS[k] } : undefined}
                                    >
                                        {STORES[k].label}
                                    </button>
                                ))}
                            </div>
                            <div>
                                <label htmlFor="ml-link" className={LABEL_CLS}>
                                    Enlace de Mercado Libre
                                </label>
                                <input
                                    id="ml-link"
                                    type="url"
                                    inputMode="url"
                                    value={link}
                                    disabled={waiting}
                                    onChange={(e) => setLink(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), openMl())}
                                    placeholder="https://articulo.mercadolibre.com.co/MCO-..."
                                    aria-invalid={linkText && !linkOk ? 'true' : undefined}
                                    className={INPUT_CLS}
                                />
                                {linkText && !linkOk && (
                                    <p role="alert" className="mt-1.5 text-sm text-red-400">
                                        Debe ser un enlace https de mercadolibre.com.co o mercadolibre.com.
                                    </p>
                                )}
                            </div>

                            {waiting ? (
                                <div className="rounded-xl border border-neutral-700 bg-neutral-900 p-4" aria-live="polite">
                                    <p className="flex items-center gap-2 text-sm font-medium text-neutral-100">
                                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                        Esperando datos de Mercado Libre…
                                    </p>
                                    <p className="mt-2 text-sm text-neutral-400">
                                        En la pestaña de Mercado Libre toca el favorito «Enviar a Belvicto». Si te pide iniciar sesión, hazlo primero.
                                    </p>
                                    <button type="button" onClick={cancelWaiting} className={`${BTN_GHOST} mt-3`}>
                                        Cancelar
                                    </button>
                                </div>
                            ) : (
                                <button type="button" onClick={openMl} disabled={!linkOk} className={`${BTN_PRIMARY} w-full sm:w-auto`}>
                                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                                    Abrir en Mercado Libre
                                </button>
                            )}
                        </section>
                    </div>
                )}

                {message && data && mapped && (
                    <div className="space-y-4">
                        {data.images.length > 0 ? (
                            <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6" aria-label="Fotos encontradas">
                                {data.images.map((u) => (
                                    <li key={u} className="aspect-square overflow-hidden rounded-lg border border-neutral-800 bg-neutral-900">
                                        <PreviewImage src={u} />
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-sm text-neutral-400">No se encontraron fotos.</p>
                        )}

                        <div>
                            <h3 className="text-base font-semibold text-neutral-100">{data.title}</h3>
                            <p className="mt-1 flex flex-wrap items-baseline gap-x-3 text-sm text-neutral-300">
                                {mapped.price !== null && <span className="text-lg font-bold text-[var(--ac)]">{formatPrice(mapped.price)}</span>}
                                {mapped.compare_at_price !== null && (
                                    <span className="text-neutral-500 line-through">{formatPrice(mapped.compare_at_price)}</span>
                                )}
                                {mapped.stock !== null && <span>Stock: {mapped.stock}</span>}
                                {mapped.brand && <span>Marca: {mapped.brand}</span>}
                            </p>
                            <p className="mt-1 text-sm text-neutral-400">
                                {mapped.specs.length} {mapped.specs.length === 1 ? 'especificación' : 'especificaciones'} ·{' '}
                                {data.images.length} {data.images.length === 1 ? 'foto' : 'fotos'}
                            </p>
                            {lines.length > 0 && (
                                <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm text-neutral-300">{lines.slice(0, 3).join('\n')}</p>
                            )}
                        </div>

                        {mapped.price === null && (
                            <div>
                                <label htmlFor="ml-price" className={LABEL_CLS}>
                                    Precio (COP): no se pudo leer, escríbelo
                                </label>
                                <input
                                    id="ml-price"
                                    inputMode="numeric"
                                    value={manualPrice}
                                    onChange={(e) => setManualPrice(e.target.value)}
                                    className={INPUT_CLS}
                                />
                            </div>
                        )}

                        {missing.length > 0 && (
                            <p className="text-sm text-amber-300">No encontrado: {missing.join(', ')}.</p>
                        )}

                        {duplicate && (
                            <div role="alert" className="rounded-xl border border-amber-700 bg-amber-950/40 p-4 text-sm text-amber-100">
                                <p className="flex items-start gap-2">
                                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                                    Esta publicación ya parece estar importada: «{duplicate.name}» en {STORES[duplicate.store]?.label || duplicate.store}.
                                </p>
                                <div className="mt-3 flex flex-wrap gap-2">
                                    <button type="button" onClick={() => onViewExisting(duplicate)} className={BTN_GHOST}>
                                        Ver existente
                                    </button>
                                    {!allowDuplicate && (
                                        <button type="button" onClick={() => setAllowDuplicate(true)} className={BTN_GHOST}>
                                            Crear de todos modos
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}

                        {errors.length > 0 && (
                            <ul role="alert" className="list-disc space-y-1 rounded-xl border border-red-900 bg-red-950/40 p-4 pl-8 text-sm text-red-300">
                                {errors.map((m) => (
                                    <li key={m}>{m}</li>
                                ))}
                            </ul>
                        )}

                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={create}
                                disabled={busy || (!!duplicate && !allowDuplicate)}
                                className={BTN_PRIMARY}
                            >
                                {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                                {busy ? 'Creando…' : `Crear producto en ${STORES[target].label}`}
                            </button>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                    setMessage(null);
                                    setErrors([]);
                                }}
                                className={BTN_GHOST}
                            >
                                Volver
                            </button>
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
};

const PreviewImage = ({ src }) => {
    const [bad, setBad] = useState(false);
    return bad ? (
        <div className="flex h-full w-full items-center justify-center text-neutral-600">
            <ImageOff className="h-5 w-5" aria-hidden="true" />
        </div>
    ) : (
        <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} className="h-full w-full object-cover" />
    );
};

export default MlImportDialog;
