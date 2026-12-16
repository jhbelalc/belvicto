import React, { useState } from 'react';
import { Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import { adminLogin } from '@/lib/storeApi';
import { BTN_PRIMARY, INPUT_CLS, LABEL_CLS } from './adminUtils';

const loginError = (err) => {
    if (err.status === 429 || err.code === 'rate_limited')
        return 'Demasiados intentos, espera unos minutos.';
    if (err.status === 503 || err.code === 'not_configured')
        return 'La tienda aún no está configurada en el servidor.';
    if (err.status === 401 || err.status === 403) return 'Contraseña incorrecta.';
    if (err.code === 'network') return 'No hay conexión con el servidor.';
    return 'No se pudo iniciar sesión. Inténtalo de nuevo.';
};

const LoginCard = ({ onLoggedIn, initialError = '' }) => {
    const [password, setPassword] = useState('');
    const [show, setShow] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(initialError);

    const submit = async (e) => {
        e.preventDefault();
        if (!password || busy) return;
        setBusy(true);
        setError('');
        try {
            await adminLogin(password);
            setPassword('');
            onLoggedIn();
        } catch (err) {
            setError(loginError(err));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center p-4">
            <form
                onSubmit={submit}
                className="w-full max-w-sm space-y-5 rounded-2xl border border-neutral-800 bg-neutral-900 p-6 shadow-xl"
            >
                <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--ac)]/15 text-[var(--ac)]">
                        <Lock className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                        <h1 className="text-lg font-bold text-neutral-100">Administración de tienda</h1>
                        <p className="text-sm text-neutral-400">Ingresa tu contraseña</p>
                    </div>
                </div>

                <div>
                    <label htmlFor="admin-password" className={LABEL_CLS}>
                        Contraseña
                    </label>
                    <div className="relative">
                        <input
                            id="admin-password"
                            type={show ? 'text' : 'password'}
                            autoComplete="current-password"
                            autoFocus
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className={`${INPUT_CLS} pr-12`}
                            aria-invalid={error ? 'true' : undefined}
                            aria-describedby={error ? 'admin-login-error' : undefined}
                        />
                        <button
                            type="button"
                            onClick={() => setShow((s) => !s)}
                            aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                            aria-pressed={show}
                            className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-neutral-400 hover:text-neutral-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ac)]"
                        >
                            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                    </div>
                    {error && (
                        <p id="admin-login-error" role="alert" className="mt-2 text-sm text-red-400">
                            {error}
                        </p>
                    )}
                </div>

                <button type="submit" disabled={busy || !password} className={`${BTN_PRIMARY} w-full`}>
                    {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    Entrar
                </button>
            </form>
        </div>
    );
};

export default LoginCard;
