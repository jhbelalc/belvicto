import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { Toaster, toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import {
    adminDeleteProduct,
    adminLogout,
    adminProducts,
    adminSaveProduct,
    adminSession,
} from '@/lib/storeApi';
import { STORES } from '@/lib/storeFormat';
import AdminHeader from '@/components/admin/AdminHeader';
import LoginCard from '@/components/admin/LoginCard';
import ProductList from '@/components/admin/ProductList';
import ProductEditor from '@/components/admin/ProductEditor';
import SettingsDialog from '@/components/admin/SettingsDialog';
import MlImportDialog from '@/components/admin/MlImportDialog';
import { decodeImportHash } from '@/lib/mlBookmarklet';
import { ACCENTS, errorMessage, isAuthError, sortProducts } from '@/components/admin/adminUtils';

const StoreAdminPage = () => {
    const [params, setParams] = useSearchParams();
    const store = STORES[params.get('store')] ? params.get('store') : 'motor';
    const accent = ACCENTS[store];

    const [auth, setAuth] = useState('loading'); // loading | out | in
    const [sessionError, setSessionError] = useState('');
    const [products, setProducts] = useState([]);
    const [settings, setSettings] = useState(null);
    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState('');
    const [busyIds, setBusyIds] = useState(() => new Set());
    const [editor, setEditor] = useState(null); // { key, product|null }
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [importer, setImporter] = useState(null); // { key, message|null }
    const [pendingImport, setPendingImport] = useState(null); // from #mlimport= (new-tab hand-off)
    const [loggingOut, setLoggingOut] = useState(false);
    const editorKey = useRef(0);
    const hashRead = useRef(false);
    const loadSeq = useRef(0);

    const expire = useCallback(() => {
        setEditor(null);
        setSettingsOpen(false);
        setImporter(null);
        setAuth('out');
        setSessionError('');
        toast.error('Sesión expirada');
    }, []);

    // Returns true when the error was an expired session (already handled).
    const handleAuth = useCallback(
        (err) => {
            if (isAuthError(err)) {
                expire();
                return true;
            }
            return false;
        },
        [expire]
    );

    const checkSession = useCallback(async () => {
        try {
            const d = await adminSession();
            setAuth(d.authenticated ? 'in' : 'out');
        } catch (err) {
            setSessionError(
                err.code === 'not_configured' || err.status === 503
                    ? 'La tienda aún no está configurada en el servidor.'
                    : errorMessage(err, 'No se pudo conectar con el servidor.')
            );
            setAuth('out');
        }
    }, []);

    useEffect(() => {
        checkSession();
    }, [checkSession]);

    // Data handed over by the bookmarklet in a new tab: read it once and drop the hash from the URL.
    useEffect(() => {
        if (hashRead.current) return;
        hashRead.current = true;
        const hash = window.location.hash;
        if (!hash.startsWith('#mlimport=')) return;
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
        const msg = decodeImportHash(hash);
        if (msg) setPendingImport(msg);
        else toast.error('No se pudieron leer los datos de Mercado Libre. Vuelve a tocar «Enviar a Belvicto».');
    }, []);

    useEffect(() => {
        if (auth !== 'in' || !pendingImport) return;
        if (pendingImport.store && STORES[pendingImport.store] && pendingImport.store !== store) {
            setParams({ store: pendingImport.store }, { replace: true });
        }
        setImporter({ key: Date.now(), message: pendingImport });
        setPendingImport(null);
    }, [auth, pendingImport]); // eslint-disable-line react-hooks/exhaustive-deps

    const load = useCallback(async () => {
        const seq = ++loadSeq.current;
        setLoading(true);
        setLoadError('');
        setProducts([]);
        try {
            const d = await adminProducts(store);
            if (seq !== loadSeq.current) return;
            setProducts(sortProducts(d.products || []));
            setSettings(d.settings || null);
        } catch (err) {
            if (seq !== loadSeq.current) return;
            if (!handleAuth(err)) setLoadError(errorMessage(err, 'No se pudieron cargar los productos.'));
        } finally {
            if (seq === loadSeq.current) setLoading(false);
        }
    }, [store, handleAuth]);

    useEffect(() => {
        if (auth === 'in') load();
    }, [auth, load]);

    const changeStore = (key) => {
        if (key === store) return;
        setParams({ store: key }, { replace: true });
    };

    const upsert = useCallback((saved) => {
        setProducts((list) =>
            sortProducts(
                list.some((p) => p.id === saved.id)
                    ? list.map((p) => (p.id === saved.id ? { ...p, ...saved } : p))
                    : [...list, saved]
            )
        );
    }, []);

    const setImages = useCallback((id, images) => {
        setProducts((list) => list.map((p) => (p.id === id ? { ...p, images } : p)));
    }, []);

    const withBusy = async (id, fn) => {
        setBusyIds((s) => new Set(s).add(id));
        try {
            return await fn();
        } finally {
            setBusyIds((s) => {
                const n = new Set(s);
                n.delete(id);
                return n;
            });
        }
    };

    const toggle = (product, field) =>
        withBusy(product.id, async () => {
            try {
                const saved = await adminSaveProduct({ id: product.id, [field]: !product[field] });
                upsert(saved);
                const on = saved[field];
                toast.success(
                    field === 'active'
                        ? on
                            ? 'Producto activado: ya es visible.'
                            : 'Producto desactivado: oculto en la tienda.'
                        : on
                          ? 'Marcado como destacado.'
                          : 'Ya no es destacado.'
                );
            } catch (err) {
                if (!handleAuth(err)) toast.error(errorMessage(err, 'No se pudo actualizar el producto.'));
            }
        });

    const duplicate = (p) =>
        withBusy(p.id, async () => {
            try {
                const copy = await adminSaveProduct({
                    store: p.store,
                    name: `${p.name} (copia)`.slice(0, 120),
                    slug: '',
                    brand: p.brand,
                    category: p.category,
                    short_description: p.short_description,
                    description: p.description,
                    price: p.price,
                    compare_at_price: p.compare_at_price,
                    stock: p.stock,
                    sku: p.sku,
                    ml_url: p.ml_url,
                    specs: p.specs,
                    featured: false,
                    active: false,
                    sort_order: p.sort_order,
                });
                upsert(copy);
                toast.success('Copia creada como inactiva. Las fotos no se copian: agrégalas en la copia.');
                editorKey.current += 1;
                setEditor({ key: editorKey.current, product: copy });
            } catch (err) {
                if (!handleAuth(err)) toast.error(errorMessage(err, 'No se pudo duplicar el producto.'));
            }
        });

    const remove = (p) =>
        withBusy(p.id, async () => {
            try {
                await adminDeleteProduct(p.id);
                setProducts((list) => list.filter((x) => x.id !== p.id));
                toast.success('Producto eliminado.');
                return true;
            } catch (err) {
                if (!handleAuth(err)) toast.error(errorMessage(err, 'No se pudo eliminar el producto.'));
                return false;
            }
        });

    const openEditor = (product) => {
        editorKey.current += 1;
        setEditor({ key: editorKey.current, product: product || null });
    };

    // A product created by the importer: show it in its store and open the normal editor.
    const importCreated = (product) => {
        setImporter(null);
        if (product.store !== store) setParams({ store: product.store }, { replace: true });
        else upsert(product);
        openEditor(product);
    };

    const viewExisting = (product) => {
        setImporter(null);
        if (product.store !== store) setParams({ store: product.store }, { replace: true });
        openEditor(product);
    };

    const logout = async () => {
        setLoggingOut(true);
        try {
            await adminLogout();
        } catch {
            // session may already be gone; go to login anyway
        }
        setLoggingOut(false);
        setEditor(null);
        setSettingsOpen(false);
        setProducts([]);
        setAuth('out');
        setSessionError('');
    };

    const categories = [...new Set(products.map((p) => p.category).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, 'es')
    );

    return (
        <div className="min-h-screen bg-neutral-950 text-neutral-100" style={{ '--ac': accent }}>
            <Helmet>
                <title>Administración de tienda · Belvicto</title>
                <meta name="robots" content="noindex,nofollow" />
            </Helmet>

            {auth === 'loading' && (
                <div className="flex min-h-screen items-center justify-center text-neutral-400">
                    <Loader2 className="h-6 w-6 animate-spin" aria-label="Cargando" />
                </div>
            )}

            {auth === 'out' && (
                <LoginCard
                    initialError={sessionError}
                    onLoggedIn={() => {
                        setSessionError('');
                        setAuth('in');
                    }}
                />
            )}

            {auth === 'in' && (
                <>
                    <AdminHeader
                        store={store}
                        onStoreChange={changeStore}
                        onSettings={() => setSettingsOpen(true)}
                        onLogout={logout}
                        loggingOut={loggingOut}
                    />
                    <main>
                        <ProductList
                            products={products}
                            storeLabel={STORES[store].label}
                            accent={accent}
                            loading={loading}
                            error={loadError}
                            busyIds={busyIds}
                            onRetry={load}
                            onNew={() => openEditor(null)}
                            onImport={() => setImporter({ key: Date.now(), message: null })}
                            onEdit={openEditor}
                            onToggle={toggle}
                            onDuplicate={duplicate}
                            onDelete={remove}
                        />
                    </main>

                    {editor && (
                        <ProductEditor
                            key={editor.key}
                            product={editor.product}
                            store={store}
                            storeLabel={STORES[store].label}
                            categories={categories}
                            accent={accent}
                            onClose={() => setEditor(null)}
                            onSaved={upsert}
                            onImages={setImages}
                            onAuthError={expire}
                        />
                    )}
                    {importer && (
                        <MlImportDialog
                            key={importer.key}
                            currentStore={store}
                            accent={accent}
                            products={products}
                            initialMessage={importer.message}
                            onClose={() => setImporter(null)}
                            onCreated={importCreated}
                            onViewExisting={viewExisting}
                            onAuthError={expire}
                        />
                    )}
                    {settingsOpen && (
                        <SettingsDialog
                            key={store}
                            store={store}
                            storeLabel={STORES[store].label}
                            settings={settings}
                            accent={accent}
                            onClose={() => setSettingsOpen(false)}
                            onSaved={setSettings}
                            onAuthError={expire}
                        />
                    )}
                </>
            )}

            <Toaster theme="dark" position="top-center" richColors closeButton />
        </div>
    );
};

export default StoreAdminPage;
