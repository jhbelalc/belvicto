import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ExternalLink, Loader2 } from 'lucide-react';
import NeonBackground from '@/components/NeonBackground';
import SiteControls from '@/components/SiteControls';
import { useI18n } from '@/i18n/LanguageContext';

const GITHUB_USER = 'jhbelalc';
const PROFILE_URL = `https://github.com/${GITHUB_USER}`;
const REPOS_URL = `https://api.github.com/users/${GITHUB_USER}/repos?per_page=100&sort=pushed`;

const NEON_LINK =
    'font-mono text-[0.7rem] font-semibold uppercase tracking-[0.35em] text-cyan-200/80 transition hover:text-cyan-100';
const NEON_GLOW = { textShadow: '0 0 10px rgb(var(--glow)/0.5)' };

const formatDate = (iso, lang) =>
    iso
        ? new Date(iso).toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-US', {
              year: 'numeric',
              month: 'short',
          })
        : '';

const ProjectCard = ({ repo, index }) => {
    const { t, lang } = useI18n();
    return (
    <motion.li
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: Math.min(index * 0.05, 0.6) }}
        className="rounded-xl border border-cyan-400/25 bg-panel/70 p-6 text-left transition hover:border-cyan-300/60 hover:shadow-[0_0_30px_rgb(var(--glow)/0.25)]"
    >
        <a
            href={repo.html_url}
            target="_blank"
            rel="noopener noreferrer"
            className="neon-text break-words font-mono text-2xl font-semibold tracking-wide transition hover:brightness-125 sm:text-3xl"
        >
            {repo.name}
        </a>
        {repo.description && (
            <p className="mt-3 text-sm font-light leading-relaxed text-cyan-50/80">
                {repo.description}
            </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[0.65rem] uppercase tracking-[0.25em] text-cyan-300/60">
            {repo.language && <span>{repo.language}</span>}
            {repo.pushed_at && <span>
                    {t('projects.updated', {
                        date: formatDate(repo.pushed_at, lang),
                    })}
                </span>}
        </div>
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
            <a
                href={repo.html_url}
                target="_blank"
                rel="noopener noreferrer"
                className={`${NEON_LINK} inline-flex items-center gap-2`}
                style={NEON_GLOW}
            >
                GitHub <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
            </a>
            {repo.homepage && /^https?:\/\//i.test(repo.homepage) && (
                <a
                    href={repo.homepage}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${NEON_LINK} inline-flex items-center gap-2`}
                    style={NEON_GLOW}
                >
                    {t('projects.liveSite')}{' '}
                    <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                </a>
            )}
        </div>
    </motion.li>
    );
};

const OlderProjectsCard = ({ year, count }) => {
    const { t } = useI18n();
    return (
    <li className="rounded-xl border border-dashed border-cyan-400/25 bg-panel/50 p-6 text-left transition hover:border-cyan-300/60 hover:shadow-[0_0_30px_rgb(var(--glow)/0.25)] sm:col-span-2">
        <a
            href={PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="neon-text font-mono text-2xl font-semibold tracking-wide transition hover:brightness-125 sm:text-3xl"
        >
            {t('projects.before', { year })}
        </a>
        <p className="mt-3 text-sm font-light leading-relaxed text-cyan-50/80">
            {t(count === 1 ? 'projects.olderOne' : 'projects.olderMany', {
                count,
            })}
        </p>
        <a
            href={PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`${NEON_LINK} mt-4 inline-flex items-center gap-2`}
            style={NEON_GLOW}
        >
            GitHub <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
        </a>
    </li>
    );
};

const ProjectsPage = () => {
    const { t } = useI18n();
    // Show the current year and the previous one; older repos are grouped.
    const cutoffYear = new Date().getFullYear() - 1;
    const [repos, setRepos] = useState([]);
    const [status, setStatus] = useState('loading');

    useEffect(() => {
        const controller = new AbortController();
        (async () => {
            try {
                const res = await fetch(REPOS_URL, {
                    signal: controller.signal,
                    headers: { Accept: 'application/vnd.github+json' },
                });
                if (!res.ok) throw new Error(`GitHub ${res.status}`);
                const data = await res.json();
                const own = data
                    .filter((r) => !r.fork && !r.private)
                    .sort(
                        (a, b) =>
                            new Date(b.pushed_at) - new Date(a.pushed_at)
                    );
                setRepos(own);
                setStatus('ready');
            } catch (err) {
                if (err.name !== 'AbortError') setStatus('error');
            }
        })();
        return () => controller.abort();
    }, []);

    const isRecent = (r) => new Date(r.pushed_at).getFullYear() >= cutoffYear;
    const recent = repos.filter(isRecent);
    const olderCount = repos.length - recent.length;

    return (
        <main className="relative min-h-[100dvh] overflow-hidden bg-ink text-fg">
            <NeonBackground />
            <SiteControls />

            <div className="relative z-10 mx-auto max-w-4xl px-6 pb-16 pt-24 sm:pt-16">
                <header className="text-center">
                    <h1 className="font-mono text-3xl font-semibold tracking-[0.35em] text-fg sm:text-4xl">
                        <span className="neon-text">{t('projects.title')}</span>
                    </h1>
                    <p className="mt-3 font-mono text-[0.7rem] uppercase tracking-[0.45em] text-cyan-300/70">
                        {t('projects.subtitle')}
                    </p>
                    <div className="mt-6 flex justify-center gap-8">
                        <a href="/" className={NEON_LINK} style={NEON_GLOW}>
                            {t('nav.home')}
                        </a>
                        <a
                            href={PROFILE_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={NEON_LINK}
                            style={NEON_GLOW}
                        >
                            {t('nav.githubProfile')}
                        </a>
                    </div>
                </header>

                <section className="mt-12">
                    {status === 'loading' && (
                        <div className="flex justify-center text-cyan-300/70">
                            <Loader2 className="h-6 w-6 animate-spin" />
                        </div>
                    )}
                    {status === 'error' && (
                        <p className="text-center font-mono text-sm text-cyan-100/70">
                            {t('projects.errorBefore')}{' '}
                            <a
                                href={PROFILE_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-cyan-300 underline"
                            >
                                GitHub
                            </a>
                            {t('projects.errorAfter')}
                        </p>
                    )}
                    {status === 'ready' && (
                        <ul className="grid gap-5 sm:grid-cols-2">
                            {recent.map((repo, i) => (
                                <ProjectCard
                                    key={repo.id}
                                    repo={repo}
                                    index={i}
                                />
                            ))}
                            {olderCount > 0 && (
                                <OlderProjectsCard
                                    year={cutoffYear}
                                    count={olderCount}
                                />
                            )}
                        </ul>
                    )}
                </section>

                <p className="mt-12 text-center font-mono text-[0.65rem] uppercase tracking-[0.3em] text-cyan-200/40">
                    {t('projects.footer')}
                </p>
            </div>
        </main>
    );
};

export default ProjectsPage;
