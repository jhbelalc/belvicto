import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet';
import { useSearchParams } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { AlertTriangle, ExternalLink, PackageOpen, Search, X } from 'lucide-react';
import { useI18n } from '@/i18n/LanguageContext';
import { normalizeText, productGender } from '@/lib/storeFormat';
import StoreShell from '@/components/store/StoreShell';
import ProductCard from '@/components/store/ProductCard';
import GenderFilter from '@/components/store/GenderFilter';
import { GridSkeleton } from '@/components/store/Skeletons';
import { STORE_THEMES } from '@/components/store/storeTheme';
import { useStoreData } from '@/components/store/useStoreData';

const SORTS = ['featured', 'priceAsc', 'priceDesc', 'name'];
const GENDERS = ['hombre', 'mujer'];

const sortProducts = (list, sort) => {
    const out = [...list];
    if (sort === 'priceAsc') out.sort((a, b) => a.price - b.price);
    else if (sort === 'priceDesc') out.sort((a, b) => b.price - a.price);
    else if (sort === 'name') out.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    return out; // "featured" keeps the order sent by the server
};

const Hero = ({ store, settings }) => {
    const { t } = useI18n();
    const theme = STORE_THEMES[store];
    const title = settings?.title || t(theme.titleKey);
    const tagline = settings?.tagline || t(theme.taglineKey);
    const hero = settings?.hero;
    return (
        <section className="relative isolate overflow-hidden">
            {hero?.url && (
                <>
                    <img
                        src={hero.url}
                        alt=""
                        width={hero.width}
                        height={hero.height}
                        className="absolute inset-0 -z-20 h-full w-full object-cover"
                    />
                    <div
                        aria-hidden="true"
                        className="absolute inset-0 -z-10"
                        style={{
                            background:
                                'linear-gradient(180deg, rgb(0 0 0 / 0.55), rgb(0 0 0 / 0.78) 70%, rgb(var(--s-bg)))',
                        }}
                    />
                </>
            )}
            <div
                className={`mx-auto max-w-7xl px-4 sm:px-6 ${
                    hero?.url ? 'py-20 sm:py-28' : 'py-10 sm:py-16'
                }`}
            >
                <div className="max-w-2xl">
                    <span
                        aria-hidden="true"
                        className="mb-4 block h-1 w-16 bg-[rgb(var(--s-accent))]"
                        style={{ boxShadow: 'var(--s-glow)' }}
                    />
                    <h1
                        className={`shop-display text-5xl leading-[1.02] sm:text-7xl ${
                            hero?.url ? 'text-white' : ''
                        }`}
                    >
                        {title}
                    </h1>
                    {tagline && (
                        <p
                            className={`mt-4 max-w-xl text-lg ${
                                hero?.url ? 'text-white/90' : 'shop-muted'
                            }`}
                        >
                            {tagline}
                        </p>
                    )}
                    {settings?.ml_store_url && (
                        <a
                            href={settings.ml_store_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`shop-btn mt-6 ${hero?.url ? 'bg-black/40' : ''}`}
                        >
                            {t('shop.mlStore')}
                            <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        </a>
                    )}
                </div>
            </div>
        </section>
    );
};

const Notice = ({ Icon, text, action }) => (
    <div className="shop-panel mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-12 text-center">
        <Icon className="shop-accent h-12 w-12" strokeWidth={1.25} aria-hidden="true" />
        <p role="status">{text}</p>
        {action}
    </div>
);

const StorePage = ({ store }) => {
    const { t } = useI18n();
    const reduce = useReducedMotion();
    const theme = STORE_THEMES[store];
    const [params, setParams] = useSearchParams();
    const { status, data, retry } = useStoreData(store);

    const cat = params.get('cat') || '';
    const qParam = params.get('q') || '';
    // Only the watch store is split by gender.
    const hasGender = store === 'reloj';
    const genderRaw = params.get('genero');
    const gender = hasGender && GENDERS.includes(genderRaw) ? genderRaw : '';
    const sortRaw = params.get('sort') || 'featured';
    const sort = SORTS.includes(sortRaw) ? sortRaw : 'featured';

    // The search box keeps its own text; the URL is updated shortly after typing stops.
    const [qInput, setQInput] = useState(qParam);
    const lastSent = useRef(qParam);
    useEffect(() => {
        if (qParam !== lastSent.current) {
            lastSent.current = qParam;
            setQInput(qParam);
        }
    }, [qParam]);
    useEffect(() => {
        if (qInput === lastSent.current) return undefined;
        const id = setTimeout(() => {
            lastSent.current = qInput;
            setParams(
                (prev) => {
                    const next = new URLSearchParams(prev);
                    if (qInput.trim()) next.set('q', qInput);
                    else next.delete('q');
                    return next;
                },
                { replace: true }
            );
        }, 250);
        return () => clearTimeout(id);
    }, [qInput, setParams]);

    const setParam = (key, value, fallback = '') => {
        setParams(
            (prev) => {
                const next = new URLSearchParams(prev);
                if (value && value !== fallback) next.set(key, value);
                else next.delete(key);
                return next;
            },
            { replace: true }
        );
    };

    const resetFilters = () => {
        lastSent.current = '';
        setQInput('');
        setParams({}, { replace: true });
    };

    const products = data?.products;
    const categories = data?.categories ?? [];
    const settings = data?.settings;

    // Everything except the gender filter, so its counts follow the search and category.
    const matched = useMemo(() => {
        if (!products) return [];
        const needle = normalizeText(qParam.trim());
        return products.filter((p) => {
            if (cat && p.category !== cat) return false;
            if (!needle) return true;
            const hay = normalizeText(
                [p.name, p.brand, p.category, p.short_description].join(' ')
            );
            return hay.includes(needle);
        });
    }, [products, cat, qParam]);

    const genderCounts = useMemo(() => {
        const counts = { all: matched.length, hombre: 0, mujer: 0 };
        matched.forEach((p) => {
            const g = productGender(p);
            if (g.hombre) counts.hombre += 1;
            if (g.mujer) counts.mujer += 1;
        });
        return counts;
    }, [matched]);

    const visible = useMemo(
        () => sortProducts(gender ? matched.filter((p) => productGender(p)[gender]) : matched, sort),
        [matched, gender, sort]
    );

    const title = settings?.title || t(theme.titleKey);
    const filtersActive = Boolean(cat || gender || qParam || sort !== 'featured');
    const gridKey = `${cat}|${gender}|${qParam}|${sort}`;

    return (
        <StoreShell store={store}>
            <Helmet>
                <title>{`${title} | Belvicto`}</title>
                <meta name="description" content={settings?.tagline || t(theme.descriptionKey)} />
                <meta property="og:title" content={`${title} | Belvicto`} />
                {settings?.hero?.url && <meta property="og:image" content={settings.hero.url} />}
            </Helmet>

            <Hero store={store} settings={settings} />

            <main className="mx-auto max-w-7xl px-4 pb-8 sm:px-6">
                {status === 'ready' && products.length > 0 && (
                    <div className="mb-6 space-y-4">
                        <div className="flex flex-col gap-3 sm:flex-row">
                            <div className="relative flex-1">
                                <Search
                                    className="shop-muted pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                                    aria-hidden="true"
                                />
                                <input
                                    type="search"
                                    value={qInput}
                                    onChange={(e) => setQInput(e.target.value)}
                                    placeholder={t('shop.searchPlaceholder')}
                                    aria-label={t('shop.search')}
                                    className="shop-input !pl-9 !pr-9"
                                    maxLength={80}
                                />
                                {qInput && (
                                    <button
                                        type="button"
                                        aria-label={t('shop.clearSearch')}
                                        onClick={() => setQInput('')}
                                        className="shop-muted absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full hover:text-[rgb(var(--s-accent))]"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                )}
                            </div>
                            <div className="sm:w-60 sm:shrink-0">
                                <select
                                    value={sort}
                                    onChange={(e) => setParam('sort', e.target.value, 'featured')}
                                    aria-label={t('shop.sort')}
                                    className="shop-input"
                                >
                                    {SORTS.map((s) => (
                                        <option key={s} value={s}>
                                            {t(`shop.sort.${s}`)}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                        {hasGender && (
                            <GenderFilter
                                value={gender}
                                counts={genderCounts}
                                onChange={(g) => setParam('genero', g)}
                                reduce={Boolean(reduce)}
                            />
                        )}
                        {categories.length > 0 && (
                            <div
                                role="group"
                                aria-label={t('shop.categories')}
                                className="shop-strip -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0"
                            >
                                <button
                                    type="button"
                                    className="shop-chip"
                                    aria-pressed={!cat}
                                    onClick={() => setParam('cat', '')}
                                >
                                    {t('shop.all')}
                                </button>
                                {categories.map((c) => (
                                    <button
                                        key={c}
                                        type="button"
                                        className="shop-chip"
                                        aria-pressed={cat === c}
                                        onClick={() => setParam('cat', c)}
                                    >
                                        {c}
                                    </button>
                                ))}
                            </div>
                        )}
                        <p className="shop-muted text-sm" aria-live="polite">
                            {visible.length === 1
                                ? t('shop.count.one')
                                : t('shop.count', { n: visible.length })}
                        </p>
                    </div>
                )}

                {status === 'loading' && <GridSkeleton />}

                {status === 'error' && (
                    <Notice
                        Icon={AlertTriangle}
                        text={t('shop.error')}
                        action={
                            <button type="button" className="shop-btn" onClick={retry}>
                                {t('shop.retry')}
                            </button>
                        }
                    />
                )}

                {status === 'ready' && products.length === 0 && (
                    <Notice Icon={PackageOpen} text={t('shop.empty')} />
                )}

                {status === 'ready' && products.length > 0 && visible.length === 0 && (
                    <Notice
                        Icon={Search}
                        text={t('shop.noMatches')}
                        action={
                            filtersActive && (
                                <button type="button" className="shop-btn" onClick={resetFilters}>
                                    {t('shop.reset')}
                                </button>
                            )
                        }
                    />
                )}

                {status === 'ready' && visible.length > 0 && (
                    <div
                        key={gridKey}
                        className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4"
                    >
                        {visible.map((p, i) => (
                            <ProductCard
                                key={p.id}
                                product={p}
                                store={store}
                                index={i}
                                reduce={Boolean(reduce)}
                            />
                        ))}
                    </div>
                )}
            </main>
        </StoreShell>
    );
};

export default StorePage;
