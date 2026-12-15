import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from 'react';
import { STRINGS } from '@/i18n/strings';

const STORAGE_KEY = 'belvicto.lang';
const LANGS = ['en', 'es'];
const TITLES = {
    en: 'Belvicto - Software Advisory',
    es: 'Belvicto - Asesoría de Software',
};

// Saved choice first, then the visitor's browser language.
const detectLang = () => {
    try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (LANGS.includes(saved)) return saved;
    } catch {
        // storage unavailable: fall through to the browser language
    }
    const first =
        (navigator.languages && navigator.languages[0]) ||
        navigator.language ||
        '';
    return String(first).toLowerCase().startsWith('es') ? 'es' : 'en';
};

const LanguageContext = createContext(null);

export const LanguageProvider = ({ children }) => {
    const [lang, setLangState] = useState(detectLang);

    useEffect(() => {
        document.documentElement.lang = lang;
        document.title = TITLES[lang];
    }, [lang]);

    const setLang = useCallback((next) => {
        if (!LANGS.includes(next)) return;
        setLangState(next);
        try {
            window.localStorage.setItem(STORAGE_KEY, next);
        } catch {
            // ignore: the choice just won't persist
        }
    }, []);

    const value = useMemo(() => {
        const t = (key, vars) => {
            const text = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
            if (!vars) return text;
            return text.replace(/\{(\w+)\}/g, (match, name) =>
                vars[name] !== undefined ? String(vars[name]) : match
            );
        };
        // Resolves { en, es } data fields; anything else is returned as is.
        const pick = (v) =>
            v && typeof v === 'object' && !Array.isArray(v) && 'en' in v
                ? v[lang] ?? v.en
                : v;
        return { lang, setLang, t, pick };
    }, [lang, setLang]);

    return (
        <LanguageContext.Provider value={value}>
            {children}
        </LanguageContext.Provider>
    );
};

export const useI18n = () => {
    const ctx = useContext(LanguageContext);
    if (!ctx) throw new Error('useI18n must be used inside LanguageProvider');
    return ctx;
};
