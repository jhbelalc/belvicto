import React from 'react';
import { Contrast, Languages, Moon, Sun } from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
} from '@/components/ui/dropdown-menu';
import { useI18n } from '@/i18n/LanguageContext';
import { useTheme } from '@/theme/ThemeContext';

// Shared by every control menu (and the sound menu on the home page).
export const CONTROL_BUTTON_CLASS =
    'flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-transparent text-cyan-200/80 outline-none transition hover:text-cyan-100 focus-visible:text-cyan-100 focus-visible:ring-2 focus-visible:ring-cyan-300/70';
export const CONTROL_BUTTON_STYLE = {
    filter: 'drop-shadow(0 0 6px rgb(var(--glow)/0.5))',
};
export const MENU_CONTENT_CLASS =
    'z-40 min-w-[11rem] rounded-lg border-cyan-300/30 bg-ink/90 p-1.5 text-cyan-200 shadow-[0_0_18px_rgb(var(--glow)/0.25)] backdrop-blur';
export const MENU_ITEM_CLASS =
    'gap-2 rounded-md py-2 text-cyan-200 focus:bg-cyan-400/10 focus:text-cyan-100 data-[state=checked]:text-cyan-100';

const LANGUAGES = [
    { id: 'en', label: 'English', tag: 'EN' },
    { id: 'es', label: 'Español', tag: 'ES' },
];

const LanguageMenu = () => {
    const { lang, setLang, t } = useI18n();
    return (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label={t('lang.label')}
                    title={t('lang.label')}
                    className={CONTROL_BUTTON_CLASS}
                    style={CONTROL_BUTTON_STYLE}
                >
                    <Languages className="h-5 w-5" strokeWidth={1.75} />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className={MENU_CONTENT_CLASS}>
                <DropdownMenuRadioGroup value={lang} onValueChange={setLang}>
                    {LANGUAGES.map(({ id, label, tag }) => (
                        <DropdownMenuRadioItem
                            key={id}
                            value={id}
                            lang={id}
                            className={MENU_ITEM_CLASS}
                        >
                            <span className="w-6 font-mono text-[0.65rem] opacity-70">
                                {tag}
                            </span>
                            {label}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

const THEMES = [
    { id: 'dark', key: 'theme.dark', Icon: Moon },
    { id: 'light', key: 'theme.light', Icon: Sun },
    { id: 'contrast', key: 'theme.contrast', Icon: Contrast },
];

const ThemeMenu = () => {
    const { theme, setTheme } = useTheme();
    const { t } = useI18n();
    const Current = (THEMES.find((x) => x.id === theme) ?? THEMES[0]).Icon;
    return (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label={t('theme.label')}
                    title={t('theme.label')}
                    className={CONTROL_BUTTON_CLASS}
                    style={CONTROL_BUTTON_STYLE}
                >
                    <Current className="h-5 w-5" strokeWidth={1.75} />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className={MENU_CONTENT_CLASS}>
                <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
                    {THEMES.map(({ id, key, Icon }) => (
                        <DropdownMenuRadioItem
                            key={id}
                            value={id}
                            className={MENU_ITEM_CLASS}
                        >
                            <Icon className="h-4 w-4" />
                            {t(key)}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

// Top-right stack: language, theme, then any page-specific controls.
// Pages can pass className to position it differently (default: fixed).
const SiteControls = ({
    children,
    className = 'fixed right-[2vw] top-2 z-30 flex flex-col items-center gap-1',
}) => (
    <div className={className}>
        <LanguageMenu />
        <ThemeMenu />
        {children}
    </div>
);

export default SiteControls;
