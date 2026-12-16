import React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { ArrowLeft } from 'lucide-react';
import SiteControls from '@/components/SiteControls';
import { useI18n } from '@/i18n/LanguageContext';
import { STORES } from '@/lib/storeFormat';
import { STORE_THEMES } from './storeTheme';
import './store.css';

// Decorative watch dial (reloj) or tachometer (motor): hairline SVG, hidden in high contrast.
const Decor = ({ store }) => (
    <div className="theme-decor pointer-events-none absolute inset-x-0 top-0 h-[100vh] overflow-hidden" aria-hidden="true">
        <div className={`absolute inset-0 ${STORE_THEMES[store].backdropClass}`} />
        <svg
            viewBox="0 0 200 200"
            className="absolute -right-24 -top-24 h-[28rem] w-[28rem] opacity-[0.14] sm:-right-16 sm:-top-16 sm:h-[36rem] sm:w-[36rem]"
            fill="none"
            stroke="rgb(var(--s-accent))"
        >
            {store === 'motor' ? (
                <>
                    <path d="M20 150 A80 80 0 1 1 180 150" strokeWidth="6" strokeLinecap="round" strokeDasharray="2 7" />
                    <path d="M40 140 A62 62 0 1 1 160 140" strokeWidth="1" />
                    <path d="M100 100 L148 62" strokeWidth="3" strokeLinecap="round" />
                    <circle cx="100" cy="100" r="7" strokeWidth="2" />
                </>
            ) : (
                <>
                    <circle cx="100" cy="100" r="92" strokeWidth="0.5" />
                    <circle cx="100" cy="100" r="78" strokeWidth="0.5" />
                    <circle cx="100" cy="100" r="86" strokeWidth="4" strokeDasharray="0.6 6.8" />
                    <path d="M100 100 V40 M100 100 L136 120" strokeWidth="1.2" strokeLinecap="round" />
                    <circle cx="100" cy="100" r="3" strokeWidth="1" />
                </>
            )}
        </svg>
    </div>
);

// Page frame shared by every store page: backdrop, store font, header, controls, footer.
const StoreShell = ({ store, children }) => {
    const { t } = useI18n();
    const theme = STORE_THEMES[store];
    const otherKey = store === 'motor' ? 'reloj' : 'motor';
    const other = STORES[otherKey];

    return (
        <div className="shop" data-store={store}>
            <Helmet>
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
                <link rel="stylesheet" href={theme.fontHref} />
            </Helmet>
            <Decor store={store} />
            <header className="relative z-10 mx-auto flex max-w-7xl items-center gap-4 py-4 pl-4 pr-16 sm:pl-6 sm:pr-20">
                <Link to="/" className="shop-link inline-flex items-center gap-1.5 text-sm">
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    {t('shop.homeLink')}
                </Link>
                <Link
                    to={STORES[store].path}
                    className="shop-display shop-accent ml-auto text-lg font-bold"
                >
                    {STORES[store].label}
                </Link>
                <Link to={other.path} className="shop-link hidden text-sm sm:inline">
                    {t('shop.otherStore', { store: other.label })}
                </Link>
            </header>
            {/* Scrolls away with the header instead of floating over the catalog. */}
            <SiteControls className="absolute right-[2vw] top-2 z-30 flex flex-col items-center gap-1" />
            <div className="relative z-10">{children}</div>
            <footer className="shop-hairline relative z-10 mt-16 border-t px-4 py-8 text-center text-xs shop-muted">
                {t('shop.footer')}
            </footer>
        </div>
    );
};

export default StoreShell;
