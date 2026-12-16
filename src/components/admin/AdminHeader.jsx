import React from 'react';
import { ExternalLink, LogOut, Settings } from 'lucide-react';
import { STORES, STORE_KEYS } from '@/lib/storeFormat';
import { ACCENTS, BTN_GHOST } from './adminUtils';

const AdminHeader = ({ store, onStoreChange, onSettings, onLogout, loggingOut }) => (
    <header className="sticky top-0 z-30 border-b border-neutral-800 bg-neutral-950/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <h1 className="text-base font-bold text-neutral-100 sm:text-lg">Tienda · Admin</h1>

            <nav aria-label="Tienda" className="order-last flex w-full gap-1 rounded-xl bg-neutral-900 p-1 sm:order-none sm:w-auto">
                {STORE_KEYS.map((key) => {
                    const active = key === store;
                    return (
                        <button
                            key={key}
                            type="button"
                            aria-current={active ? 'page' : undefined}
                            onClick={() => onStoreChange(key)}
                            className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ac)] sm:flex-none ${
                                active ? 'text-neutral-950' : 'text-neutral-300 hover:bg-neutral-800'
                            }`}
                            style={active ? { backgroundColor: ACCENTS[key] } : undefined}
                        >
                            {STORES[key].label}
                        </button>
                    );
                })}
            </nav>

            <div className="ml-auto flex items-center gap-2">
                <a
                    href={STORES[store].path}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${BTN_GHOST} !px-3`}
                >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">Ver tienda</span>
                    <span className="sr-only sm:hidden">Ver tienda</span>
                </a>
                <button type="button" onClick={onSettings} className={`${BTN_GHOST} !px-3`}>
                    <Settings className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">Configuración de la tienda</span>
                    <span className="sr-only sm:hidden">Configuración de la tienda</span>
                </button>
                <button
                    type="button"
                    onClick={onLogout}
                    disabled={loggingOut}
                    className={`${BTN_GHOST} !px-3`}
                >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">Salir</span>
                    <span className="sr-only sm:hidden">Cerrar sesión</span>
                </button>
            </div>
        </div>
    </header>
);

export default AdminHeader;
