import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Clock, ExternalLink, Play } from 'lucide-react';
import NeonBackground from '@/components/NeonBackground';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import SiteControls from '@/components/SiteControls';
import { useI18n } from '@/i18n/LanguageContext';
import { GAMES } from '@/data/games';

const NEON_LINK =
    'font-mono text-[0.7rem] font-semibold uppercase tracking-[0.35em] text-cyan-200/80 transition hover:text-cyan-100';
const NEON_GLOW = { textShadow: '0 0 10px rgb(var(--glow)/0.5)' };

// Types the quote out one character at a time, as on the film's typewriter.
const TypedQuote = () => {
    const reduce = useReducedMotion();
    const { t } = useI18n();
    const QUOTE = t('play.quote');
    const [count, setCount] = useState(0);

    // Type one letter at a time; once the line is complete, hold it,
    // then start over on top of the faint gray copy.
    useEffect(() => {
        if (reduce) return undefined;
        const done = count >= QUOTE.length;
        const id = setTimeout(
            () => setCount(done ? 0 : count + 1),
            done ? 2600 : 90
        );
        return () => clearTimeout(id);
    }, [count, reduce, QUOTE.length]);

    const typed = reduce ? QUOTE.length : count;

    return (
        <p
            aria-label={QUOTE}
            className="mx-auto max-w-xl font-mono text-base leading-relaxed sm:text-lg"
        >
            {/* The full line is always laid out, so retyping never shifts it. */}
            <span aria-hidden="true" className="text-cyan-50/90">
                {QUOTE.slice(0, typed)}
            </span>
            {!reduce && (
                <span aria-hidden="true" className="relative">
                    <span className="absolute left-0 top-[0.15em] h-[1.1em] w-[0.55em] animate-pulse bg-cyan-300/70" />
                </span>
            )}
            <span aria-hidden="true" className="text-gray-300/25">
                {QUOTE.slice(typed)}
            </span>
        </p>
    );
};

const STORE_LINK = `${NEON_LINK} inline-flex items-center gap-2`;

// Stands in for the Google Play link while the game is in closed testing.
const EarlyTesterDialog = ({ game }) => {
    const { t } = useI18n();
    return (
    <Dialog>
        <DialogTrigger type="button" className={STORE_LINK} style={NEON_GLOW}>
            {t('store.googlePlay')}
        </DialogTrigger>
        <DialogContent closeLabel={t('contact.close')} className="w-[calc(100%-2rem)] rounded-2xl border-cyan-400/30 bg-panel p-6 text-fg shadow-[0_0_40px_rgb(var(--glow)/0.2)] sm:rounded-2xl sm:p-8">
            <DialogTitle className="neon-text pr-6 font-mono text-xl font-semibold leading-snug tracking-wide">
                {t('play.testerTitle', { name: game.name })}
            </DialogTitle>
            <DialogDescription className="text-base font-light leading-relaxed text-cyan-50/90">
                {t('play.testerBefore')}{' '}
                <a
                    href={`mailto:${game.playTesterEmail}?subject=${encodeURIComponent(t('play.testerSubject', { name: game.name }))}`}
                    className="break-words text-cyan-200 underline underline-offset-4 transition hover:text-cyan-100"
                >
                    {game.playTesterEmail}
                </a>{' '}
                {t('play.testerAfter')}
            </DialogDescription>
        </DialogContent>
    </Dialog>
    );
};

const StoreLinks = ({ game }) => {
    const { t } = useI18n();
    const hasPlay = game.playUrl || game.playTesterEmail;
    if (!game.storeUrl && !hasPlay) return null;

    return (
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
            {game.storeUrl && (
                <a
                    href={game.storeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={STORE_LINK}
                    style={NEON_GLOW}
                >
                    {t('store.appStore')}{' '}
                    <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                </a>
            )}
            {game.playUrl ? (
                <a
                    href={game.playUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={STORE_LINK}
                    style={NEON_GLOW}
                >
                    {t('store.googlePlay')}{' '}
                    <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                </a>
            ) : (
                game.playTesterEmail && <EarlyTesterDialog game={game} />
            )}
        </div>
    );
};

const GameCard = ({ game }) => {
    const { t, pick } = useI18n();
    return (
    <motion.article
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="rounded-2xl border border-cyan-400/25 bg-panel/70 p-6 text-left shadow-[0_0_40px_rgb(var(--glow)/0.1)] sm:p-8"
    >
        <div className="flex items-center gap-5">
            <img
                src={game.icon}
                alt={t('play.iconAlt', { name: game.name })}
                className="h-20 w-20 rounded-[22%] shadow-[0_0_25px_rgb(var(--glow)/0.35)] sm:h-24 sm:w-24"
            />
            <div>
                <h2 className="neon-text font-mono text-3xl font-semibold tracking-wide sm:text-4xl">
                    {game.name}
                </h2>
                {game.comingSoon && (
                    <span className="mt-2 inline-block rounded-full border border-amber-300/50 bg-amber-300/10 px-3 py-1 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.3em] text-amber-200">
                        {t('comingSoon')}
                    </span>
                )}
                <p className="mt-1 font-mono text-[0.65rem] uppercase tracking-[0.3em] text-cyan-300/70">
                    {pick(game.tagline)}
                </p>
                <StoreLinks game={game} />
            </div>
        </div>

        <p className="mt-6 text-base font-light leading-relaxed text-cyan-50/90">
            {pick(game.intro)}
        </p>

        <ul className="mt-4 space-y-2 text-sm font-light leading-relaxed text-cyan-50/80">
            {pick(game.facts).map((text, i) => (
                <li key={i} className="flex gap-2">
                    <span className="text-cyan-400/70">•</span>
                    <span>{text}</span>
                </li>
            ))}
        </ul>

        {game.comingSoon ? (
            <span className="mt-7 inline-flex items-center gap-2 rounded-lg border border-cyan-400/20 px-6 py-3 font-mono text-xs uppercase tracking-[0.3em] text-cyan-200/50">
                <Clock className="h-4 w-4" strokeWidth={1.75} />
                {t('comingSoon')}
            </span>
        ) : (
            <a
                href={game.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-7 inline-flex items-center gap-2 rounded-lg border border-cyan-400/50 bg-cyan-400/10 px-6 py-3 font-mono text-xs uppercase tracking-[0.3em] text-cyan-100 transition hover:bg-cyan-400/20 hover:shadow-[0_0_24px_rgb(var(--glow)/0.45)]"
            >
                <Play className="h-4 w-4" strokeWidth={1.75} />
                {t('play.play', { name: game.name })}
            </a>
        )}
    </motion.article>
    );
};

const GamesPage = () => {
    const { t } = useI18n();
    return (
    <main className="relative min-h-[100dvh] overflow-hidden bg-ink text-fg">
        <NeonBackground />
        <SiteControls />

        <div className="relative z-10 mx-auto max-w-4xl px-6 pb-16 pt-24 sm:pt-16">
            <header className="text-center">
                <h1 className="font-mono text-3xl font-semibold tracking-[0.35em] text-fg sm:text-4xl">
                    <span className="neon-text">{t('play.title')}</span>
                </h1>
                <div className="mt-5">
                    <TypedQuote />
                </div>
                <p className="mt-3 font-mono text-[0.7rem] uppercase tracking-[0.45em] text-cyan-300/70">
                    {t('play.subtitle')}
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-x-8 gap-y-2">
                    <a href="/" className={NEON_LINK} style={NEON_GLOW}>
                        {t('nav.home')}
                    </a>
                    <a href="/projects" className={NEON_LINK} style={NEON_GLOW}>
                        {t('nav.projects')}
                    </a>
                    <a href="/highlights" className={NEON_LINK} style={NEON_GLOW}>
                        {t('nav.highlights')}
                    </a>
                </div>
            </header>

            <div className="mt-12 space-y-10">
                {GAMES.map((game) => (
                    <GameCard key={game.id} game={game} />
                ))}
            </div>
        </div>
    </main>
    );
};

export default GamesPage;
