import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { AlertTriangle, ChevronLeft, PackageX, ShieldCheck } from 'lucide-react';
import { useI18n } from '@/i18n/LanguageContext';
import { getProduct, getStore } from '@/lib/storeApi';
import { STORES, isLowStock, isSoldOut } from '@/lib/storeFormat';
import StoreShell from '@/components/store/StoreShell';
import ProductGallery from '@/components/store/ProductGallery';
import ProductCard from '@/components/store/ProductCard';
import PriceTag from '@/components/store/PriceTag';
import Badges from '@/components/store/Badges';
import BuyButton from '@/components/store/BuyButton';
import { ProductSkeleton } from '@/components/store/Skeletons';

const Message = ({ Icon, title, text, children }) => (
    <div className="shop-panel mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-12 text-center">
        <Icon className="shop-accent h-12 w-12" strokeWidth={1.25} aria-hidden="true" />
        <h1 className="shop-display text-2xl">{title}</h1>
        {text && <p className="shop-muted">{text}</p>}
        {children}
    </div>
);

const ProductPage = ({ store }) => {
    const { slug } = useParams();
    const { t } = useI18n();
    const location = useLocation();
    const reduce = useReducedMotion();
    const [state, setState] = useState({ status: 'loading', product: null });
    const [related, setRelated] = useState([]);
    const [attempt, setAttempt] = useState(0);

    const storeInfo = STORES[store];
    const backTo = { pathname: storeInfo.path, search: location.state?.search || '' };

    useEffect(() => {
        const controller = new AbortController();
        setState({ status: 'loading', product: null });
        setRelated([]);
        getProduct(store, slug, controller.signal)
            .then((product) => setState({ status: 'ready', product }))
            .catch((err) => {
                if (err?.name === 'AbortError') return;
                setState({ status: err?.status === 404 ? 'notfound' : 'error', product: null });
            });
        return () => controller.abort();
    }, [store, slug, attempt]);

    const product = state.product;
    const productId = product?.id;
    const productCategory = product?.category;

    // "También te puede interesar": same store, prefer same category.
    useEffect(() => {
        if (!productId) return undefined;
        const controller = new AbortController();
        getStore(store, controller.signal)
            .then((data) => {
                const others = data.products.filter((p) => p.id !== productId);
                const same = others.filter((p) => p.category && p.category === productCategory);
                const rest = others.filter((p) => !same.includes(p));
                setRelated([...same, ...rest].slice(0, 4));
            })
            .catch(() => {});
        return () => controller.abort();
    }, [store, productId, productCategory]);

    const description =
        product?.short_description || (product?.description || '').slice(0, 160);
    const image = product?.images?.[0];

    return (
        <StoreShell store={store}>
            {product && (
                <Helmet>
                    <title>{`${product.name} | ${storeInfo.label} | Belvicto`}</title>
                    <meta name="description" content={description} />
                    <meta property="og:title" content={product.name} />
                    <meta property="og:description" content={description} />
                    {image && (
                        <meta
                            property="og:image"
                            content={new URL(image.url, window.location.origin).href}
                        />
                    )}
                </Helmet>
            )}
            <main className="mx-auto max-w-7xl px-4 pb-8 pt-2 sm:px-6">
                <nav aria-label={t('shop.breadcrumb')} className="mb-5">
                    <Link
                        to={backTo}
                        className="shop-link inline-flex items-center gap-1 text-sm"
                    >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                        {t('shop.back', { store: storeInfo.label })}
                    </Link>
                </nav>

                {state.status === 'loading' && <ProductSkeleton />}

                {state.status === 'notfound' && (
                    <Message
                        Icon={PackageX}
                        title={t('shop.notFound')}
                        text={t('shop.notFoundText')}
                    >
                        <Link to={backTo} className="shop-btn">
                            {t('shop.back', { store: storeInfo.label })}
                        </Link>
                    </Message>
                )}

                {state.status === 'error' && (
                    <Message Icon={AlertTriangle} title={t('shop.loadError')}>
                        <button
                            type="button"
                            className="shop-btn"
                            onClick={() => setAttempt((n) => n + 1)}
                        >
                            {t('shop.retry')}
                        </button>
                    </Message>
                )}

                {product && (
                    <article className="grid gap-8 lg:grid-cols-2 lg:gap-14">
                        <ProductGallery key={product.id} product={product} store={store} />

                        <div className="space-y-6">
                            <header className="space-y-3">
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                                    {product.brand && (
                                        <span className="shop-accent font-semibold uppercase tracking-[0.2em]">
                                            {product.brand}
                                        </span>
                                    )}
                                    {product.category && (
                                        <span className="shop-muted">{product.category}</span>
                                    )}
                                </div>
                                <h1 className="shop-display text-4xl leading-tight sm:text-5xl">
                                    {product.name}
                                </h1>
                                <Badges product={product} />
                                {product.short_description && (
                                    <p className="shop-muted text-lg">{product.short_description}</p>
                                )}
                            </header>

                            <div className="shop-hairline space-y-3 border-y py-5">
                                <PriceTag product={product} size="lg" />
                                {isSoldOut(product) ? (
                                    <p className="font-semibold">{t('shop.soldOut')}</p>
                                ) : (
                                    isLowStock(product) && (
                                        <p className="shop-accent font-semibold">
                                            {product.stock === 1
                                                ? t('shop.lastUnit')
                                                : t('shop.lastUnits', { n: product.stock })}
                                        </p>
                                    )
                                )}
                            </div>

                            <div className="space-y-3">
                                <BuyButton product={product} />
                                <p className="shop-muted flex items-start gap-2 text-sm">
                                    <ShieldCheck
                                        className="shop-accent mt-0.5 h-4 w-4 shrink-0"
                                        aria-hidden="true"
                                    />
                                    {t('shop.buyNote')}
                                </p>
                            </div>

                            {product.description && (
                                <section>
                                    <h2 className="shop-display mb-2 text-2xl">
                                        {t('shop.description')}
                                    </h2>
                                    <p className="shop-muted whitespace-pre-line leading-relaxed">
                                        {product.description}
                                    </p>
                                </section>
                            )}

                            {product.specs?.length > 0 && (
                                <section>
                                    <h2 className="shop-display mb-2 text-2xl">{t('shop.specs')}</h2>
                                    <table className="shop-panel w-full border-separate border-spacing-0 overflow-hidden text-sm">
                                        <tbody>
                                            {product.specs.map((spec, i) => (
                                                <tr key={`${spec.label}-${i}`}>
                                                    <th
                                                        scope="row"
                                                        className="shop-hairline w-2/5 border-t px-3 py-2.5 text-left font-medium first:border-t-0 sm:w-1/3"
                                                        style={i === 0 ? { borderTopWidth: 0 } : undefined}
                                                    >
                                                        {spec.label}
                                                    </th>
                                                    <td
                                                        className="shop-hairline shop-muted border-t px-3 py-2.5"
                                                        style={i === 0 ? { borderTopWidth: 0 } : undefined}
                                                    >
                                                        {spec.value}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </section>
                            )}
                        </div>
                    </article>
                )}

                {product && related.length > 0 && (
                    <section className="mt-16" aria-labelledby="related-heading">
                        <h2 id="related-heading" className="shop-display mb-5 text-3xl">
                            {t('shop.related')}
                        </h2>
                        <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-4">
                            {related.map((p, i) => (
                                <ProductCard
                                    key={p.id}
                                    product={p}
                                    store={store}
                                    index={i}
                                    reduce={Boolean(reduce)}
                                />
                            ))}
                        </div>
                    </section>
                )}
            </main>
        </StoreShell>
    );
};

export default ProductPage;
