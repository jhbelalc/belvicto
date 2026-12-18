import React from 'react';
import { motion } from 'framer-motion';
import { ExternalLink } from 'lucide-react';
import NeonBackground from '@/components/NeonBackground';
import SiteControls from '@/components/SiteControls';
import { useI18n } from '@/i18n/LanguageContext';
import { HIGHLIGHTS } from '@/data/highlights';

const NEON_LINK =
    'font-mono text-[0.7rem] font-semibold uppercase tracking-[0.35em] text-cyan-200/80 transition hover:text-cyan-100';
const NEON_GLOW = { textShadow: '0 0 10px rgb(var(--glow)/0.5)' };

const watchUrl = (v) =>
    v.type === 'short'
        ? `https://www.youtube.com/shorts/${v.id}`
        : `https://www.youtube.com/watch?v=${v.id}`;

const VideoFrame = ({ video }) => {
    const { t, pick } = useI18n();
    const isShort = video.type === 'short';
    return (
        <figure
            className={
                isShort ? 'w-[15rem] max-w-full' : 'w-full max-w-[34rem]'
            }
        >
            <div
                className={`overflow-hidden rounded-xl border border-cyan-400/30 bg-black shadow-[0_0_30px_rgb(var(--glow)/0.15)] ${
                    isShort ? 'aspect-[9/16]' : 'aspect-video'
                }`}
            >
                <iframe
                    src={`https://www.youtube-nocookie.com/embed/${video.id}?rel=0`}
                    title={pick(video.title)}
                    loading="lazy"
                    allow="accelerometer; encrypted-media; picture-in-picture; fullscreen"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    className="h-full w-full"
                />
            </div>
            <a
                href={watchUrl(video)}
                target="_blank"
                rel="noopener noreferrer"
                className={`${NEON_LINK} mt-3 inline-flex items-center gap-2`}
                style={NEON_GLOW}
            >
                {t('highlights.youtube')}{' '}
                <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
            </a>
        </figure>
    );
};

const HighlightCard = ({ item }) => {
    const { t, pick, lang } = useI18n();
    const videos = (item.videos ?? []).filter((v) => !v.lang || v.lang === lang);
    return (
    <motion.article
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="rounded-2xl border border-cyan-400/25 bg-panel/70 p-6 text-left shadow-[0_0_40px_rgb(var(--glow)/0.1)] sm:p-8"
    >
        <div className="flex items-center gap-5">
            <img
                src={item.logo}
                alt={t('highlights.logoAlt', { name: item.name })}
                className="h-20 w-20 rounded-[22%] shadow-[0_0_25px_rgb(var(--glow)/0.35)] sm:h-24 sm:w-24"
            />
            <div>
                <h2 className="neon-text font-mono text-3xl font-semibold tracking-wide sm:text-4xl">
                    {item.name}
                </h2>
                <p className="mt-1 font-mono text-[0.65rem] uppercase tracking-[0.3em] text-cyan-300/70">
                    {pick(item.tagline)}
                </p>
                {(item.storeUrl || item.playUrl) && (
                    <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
                        {item.storeUrl && (
                            <a
                                href={item.storeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`${NEON_LINK} inline-flex items-center gap-2`}
                                style={NEON_GLOW}
                            >
                                {t('store.appStore')}{' '}
                                <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                            </a>
                        )}
                        {item.playUrl && (
                            <a
                                href={item.playUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`${NEON_LINK} inline-flex items-center gap-2`}
                                style={NEON_GLOW}
                            >
                                {t('store.googlePlay')}{' '}
                                <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                            </a>
                        )}
                    </div>
                )}
            </div>
        </div>

        <p className="mt-6 text-base font-light leading-relaxed text-cyan-50/90">
            {pick(item.intro)}
        </p>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
            {item.sections.map((section, si) => (
                <div key={si}>
                    <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.3em] text-cyan-300">
                        {pick(section.title)}
                    </h3>
                    <ul className="mt-3 space-y-2 text-sm font-light leading-relaxed text-cyan-50/80">
                        {pick(section.items).map((text, i) => (
                            <li key={i} className="flex gap-2">
                                <span className="text-cyan-400/70">•</span>
                                <span>{text}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </div>

        {item.demo && (
            <div className="mt-8 rounded-xl border border-cyan-400/25 bg-field/60 p-5">
                <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.3em] text-cyan-300">
                    {t('highlights.demo')}
                </h3>
                <a
                    href={item.demo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${NEON_LINK} mt-3 inline-flex items-center gap-2 normal-case tracking-[0.15em]`}
                    style={NEON_GLOW}
                >
                    {item.demo.url.replace(/^https?:\/\//, '').replace(/\/$/, '')}{' '}
                    <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                </a>
                <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                    <dt className="font-mono text-[0.65rem] uppercase tracking-[0.3em] text-cyan-300/70 self-center">
                        {t('highlights.user')}
                    </dt>
                    <dd className="break-all font-mono text-cyan-50/90 select-all">
                        {item.demo.user}
                    </dd>
                    <dt className="font-mono text-[0.65rem] uppercase tracking-[0.3em] text-cyan-300/70 self-center">
                        {t('highlights.password')}
                    </dt>
                    <dd className="break-all font-mono text-cyan-50/90 select-all">
                        {item.demo.password}
                    </dd>
                </dl>
            </div>
        )}

        {item.outro && (
            <p className="mt-6 text-sm font-light leading-relaxed text-cyan-50/70">
                {pick(item.outro)}
            </p>
        )}

        {videos.length > 0 && (
            <div className="mt-8">
                <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.3em] text-cyan-300">
                    {t('highlights.videos')}
                </h3>
                <div className="mt-4 flex flex-wrap items-start justify-center gap-8">
                    {videos.map((video) => (
                        <VideoFrame key={video.id} video={video} />
                    ))}
                </div>
            </div>
        )}
    </motion.article>
    );
};

const HighlightsPage = () => {
    const { t } = useI18n();
    return (
    <main className="relative min-h-[100dvh] overflow-hidden bg-ink text-fg">
        <NeonBackground />
        <SiteControls />

        <div className="relative z-10 mx-auto max-w-4xl px-6 pb-16 pt-24 sm:pt-16">
            <header className="text-center">
                <h1 className="font-mono text-3xl font-semibold tracking-[0.35em] text-fg sm:text-4xl">
                    <span className="neon-text">{t('highlights.title')}</span>
                </h1>
                <p className="mt-3 font-mono text-[0.7rem] uppercase tracking-[0.45em] text-cyan-300/70">
                    {t('highlights.subtitle')}
                </p>
                <div className="mt-6 flex justify-center gap-8">
                    <a href="/" className={NEON_LINK} style={NEON_GLOW}>
                        {t('nav.home')}
                    </a>
                    <a href="/projects" className={NEON_LINK} style={NEON_GLOW}>
                        {t('nav.projects')}
                    </a>
                </div>
            </header>

            <div className="mt-12 space-y-10">
                {HIGHLIGHTS.map((item) => (
                    <HighlightCard key={item.id} item={item} />
                ))}
            </div>
        </div>
    </main>
    );
};

export default HighlightsPage;
