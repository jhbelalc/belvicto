import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
    X,
    Send,
    Loader2,
    Waves,
    CloudRain,
    Droplets,
    Mountain,
    VolumeX,
} from 'lucide-react';

import NeonBackground from '@/components/NeonBackground';
import useAmbientSound from '@/hooks/useAmbientSound';
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';

const SOUND_OPTIONS = [
    { id: 'sea', label: 'Sea waves', Icon: Waves },
    { id: 'rain', label: 'Rain', Icon: CloudRain },
    { id: 'river', label: 'Rushing river', Icon: Droplets },
    { id: 'waterfall', label: 'Waterfall', Icon: Mountain },
];
const SOUND_ICONS = Object.fromEntries(
    SOUND_OPTIONS.map(({ id, Icon }) => [id, Icon])
);
const SOUND_ITEM_CLASS =
    'gap-2 rounded-md py-2 text-cyan-200 focus:bg-cyan-400/10 focus:text-cyan-100 data-[state=checked]:text-cyan-100';

const LOGO = '/logo.png';

const PARAGRAPH =
    'Successful digital transformation begins with informed decisions. With over two decades of experience designing, modernizing, and leading software initiatives across diverse industries, we guide organizations through technology change with a focus on scalability, performance, and AI-driven innovation. From legacy modernization to future-ready architectures, we provide the expertise needed to move forward with confidence.';

const words = PARAGRAPH.split(' ');

const formatDateTime = (d) => {
    const pad = (n) => String(n).padStart(2, '0');
    let h = d.getHours();
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return (
        `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
        `${pad(h)}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${ampm}`
    );
};

// Live date and time, fixed at the top left above the links.
const DateTimeTicker = () => {
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(id);
    }, []);

    return (
        <span
            className="pointer-events-none absolute left-[2vw] top-2 z-20 whitespace-nowrap font-mono text-[0.7rem] font-semibold uppercase tracking-[0.35em] text-cyan-200/80"
            style={{ textShadow: '0 0 10px rgba(0,229,255,0.5)' }}
        >
            {formatDateTime(now)}
        </span>
    );
};

const LINK_CLASS =
    'block cursor-pointer whitespace-nowrap bg-transparent p-0 text-left font-mono text-[0.7rem] font-semibold uppercase tracking-[0.35em] text-cyan-200/80 outline-none transition hover:text-cyan-100 focus-visible:text-cyan-100';
const LINK_STYLE = { textShadow: '0 0 10px rgba(0,229,255,0.5)' };

const TopLinks = ({ onContact }) => {
    const [ip, setIp] = useState(null);
    const [visible, setVisible] = useState(false);
    const [loading, setLoading] = useState(false);

    // Click toggles the IP; it is fetched once and reused afterwards.
    const toggleIp = async () => {
        if (loading) return;
        if (visible) {
            setVisible(false);
            return;
        }
        if (ip) {
            setVisible(true);
            return;
        }
        setLoading(true);
        try {
            const res = await fetch('/myip.php', { cache: 'no-store' });
            const data = await res.json();
            setIp(data.ip || 'Unavailable');
        } catch {
            setIp('Unavailable');
        } finally {
            setLoading(false);
            setVisible(true);
        }
    };

    return (
        <div className="absolute left-[2vw] top-9 z-20 flex flex-col items-start gap-1.5">
            <button
                type="button"
                onClick={toggleIp}
                className={LINK_CLASS}
                style={LINK_STYLE}
            >
                {loading ? '...' : visible ? ip : 'Show my IP'}
            </button>
            <button
                type="button"
                onClick={onContact}
                className={LINK_CLASS}
                style={LINK_STYLE}
            >
                Contact
            </button>
            <a
                href="https://jhbelalc.github.io/jhbelalc/"
                target="_blank"
                rel="noopener noreferrer"
                className={LINK_CLASS}
                style={LINK_STYLE}
            >
                Portfolio
            </a>
            <a
                href="/projects"
                target="_blank"
                rel="noopener noreferrer"
                className={LINK_CLASS}
                style={LINK_STYLE}
            >
                Projects
            </a>
            <a
                href="/highlights"
                target="_blank"
                rel="noopener noreferrer"
                className={LINK_CLASS}
                style={LINK_STYLE}
            >
                Highlights
            </a>
            <a
                href="/play"
                target="_blank"
                rel="noopener noreferrer"
                title="All work and no play makes Jack a dull boy"
                className={LINK_CLASS}
                style={LINK_STYLE}
            >
                All work &amp; no play…
            </a>
        </div>
    );
};

const NEON_INPUT =
    'w-full rounded-lg border border-cyan-400/25 bg-[#081422]/70 px-4 py-3 font-mono text-sm text-cyan-50 placeholder:text-cyan-200/30 outline-none transition focus:border-cyan-300/70 focus:shadow-[0_0_18px_rgba(0,229,255,0.35)]';

const ContactDialog = ({ open, onClose }) => {
    const [form, setForm] = useState({
        name: '',
        whatsapp: '',
        cell: '',
        email: '',
        message: '',
        website: '', // honeypot: real users never see or fill this
    });
    const [status, setStatus] = useState('idle');
    const [error, setError] = useState('');
    const openedAt = useRef(Date.now());

    useEffect(() => {
        if (open) openedAt.current = Date.now();
    }, [open]);

    const update = (key) => (e) =>
        setForm((f) => ({ ...f, [key]: e.target.value }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
            setError('Please fill in name, email and message.');
            return;
        }
        if (status === 'sending') return;
        setStatus('sending');
        try {
            const res = await fetch('/contact.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: form.name.trim(),
                    whatsapp: form.whatsapp.trim(),
                    cell: form.cell.trim(),
                    email: form.email.trim(),
                    message: form.message.trim(),
                    website: form.website,
                    elapsed: Date.now() - openedAt.current,
                }),
            });
            if (res.status === 429) {
                setStatus('idle');
                setError('Too many messages sent. Please try again later.');
                return;
            }
            if (!res.ok) throw new Error('Send failed');
            setStatus('sent');
        } catch (err) {
            setStatus('idle');
            setError('Something went wrong. Please try again.');
        }
    };

    const handleClose = () => {
        onClose();
        setTimeout(() => {
            setForm({
                name: '',
                whatsapp: '',
                cell: '',
                email: '',
                message: '',
                website: '',
            });
            setStatus('idle');
            setError('');
        }, 300);
    };

    return (
        <AnimatePresence>
            {open && (
                <motion.div
                    className="fixed inset-0 z-50 flex items-center justify-center px-4"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                >
                    <div
                        className="absolute inset-0 bg-[#02040a]/80 backdrop-blur-sm"
                        onClick={handleClose}
                    />
                    <motion.div
                        initial={{ opacity: 0, y: 24, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 24, scale: 0.96 }}
                        transition={{ duration: 0.3, ease: 'easeOut' }}
                        className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-cyan-400/30 bg-[#050b16]/95 p-7 shadow-[0_0_60px_rgba(0,229,255,0.25)]"
                    >
                        <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full bg-cyan-500/20 blur-[80px]" />
                        <button
                            onClick={handleClose}
                            aria-label="Close"
                            className="absolute right-4 top-4 text-cyan-200/60 transition hover:text-cyan-100"
                        >
                            <X className="h-5 w-5" strokeWidth={1.75} />
                        </button>

                        {status === 'sent' ? (
                            <div className="relative py-8 text-center">
                                <h2 className="neon-text font-mono text-2xl font-semibold tracking-[0.15em]">
                                    MESSAGE SENT
                                </h2>
                                <p className="mt-4 text-sm text-cyan-100/70">
                                    Thanks for reaching out. We&apos;ll get back to
                                    you shortly.
                                </p>
                                <button
                                    onClick={handleClose}
                                    className="mt-7 rounded-lg border border-cyan-400/40 px-6 py-2.5 font-mono text-xs uppercase tracking-[0.25em] text-cyan-100 transition hover:bg-cyan-400/10 hover:shadow-[0_0_20px_rgba(0,229,255,0.35)]"
                                >
                                    Close
                                </button>
                            </div>
                        ) : (
                            <form onSubmit={handleSubmit} className="relative">
                                <h2 className="neon-text font-mono text-2xl font-semibold tracking-[0.12em]">
                                    CONTACT ME
                                </h2>
                                <p className="mt-2 mb-6 font-mono text-[0.65rem] uppercase tracking-[0.35em] text-cyan-300/60">
                                    Use this to send me a message or directly to john@belvicto.com
                                </p>

                                <div className="space-y-3">
                                    <input
                                        type="text"
                                        name="website"
                                        tabIndex={-1}
                                        autoComplete="off"
                                        aria-hidden="true"
                                        value={form.website}
                                        onChange={update('website')}
                                        className="absolute -left-[9999px] h-0 w-0 opacity-0"
                                    />
                                    <input
                                        className={NEON_INPUT}
                                        placeholder="Name *"
                                        value={form.name}
                                        onChange={update('name')}
                                        required
                                    />
                                    <input
                                        className={NEON_INPUT}
                                        type="email"
                                        placeholder="Email *"
                                        value={form.email}
                                        onChange={update('email')}
                                        required
                                    />
                                    <input
                                        className={NEON_INPUT}
                                        placeholder="WhatsApp number (optional)"
                                        value={form.whatsapp}
                                        onChange={update('whatsapp')}
                                    />
                                    <input
                                        className={NEON_INPUT}
                                        placeholder="Cell number (optional)"
                                        value={form.cell}
                                        onChange={update('cell')}
                                    />
                                    <textarea
                                        className={`${NEON_INPUT} min-h-[110px] resize-none`}
                                        placeholder="Message *"
                                        value={form.message}
                                        onChange={update('message')}
                                        required
                                    />
                                </div>

                                {error && (
                                    <p className="mt-3 font-mono text-xs text-fuchsia-400">
                                        {error}
                                    </p>
                                )}

                                <button
                                    type="submit"
                                    disabled={status === 'sending'}
                                    className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-400/50 bg-cyan-400/10 py-3 font-mono text-xs uppercase tracking-[0.3em] text-cyan-100 transition hover:bg-cyan-400/20 hover:shadow-[0_0_24px_rgba(0,229,255,0.45)] disabled:opacity-60"
                                >
                                    {status === 'sending' ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                        <Send className="h-4 w-4" strokeWidth={1.75} />
                                    )}
                                    {status === 'sending' ? 'Sending' : 'Send message'}
                                </button>
                            </form>
                        )}
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

const HomePage = () => {
    const reduce = useReducedMotion();
    const [contactOpen, setContactOpen] = useState(false);
    const [logoFailed, setLogoFailed] = useState(false);
    // Moment the text animation starts; the sea sound syncs its waves to it.
    const startRef = useRef(performance.now());
    const { current: sound, select, off } = useAmbientSound(startRef.current);
    const soundOn = sound !== null;
    const SoundIcon = sound ? SOUND_ICONS[sound] : VolumeX;

    // Wave loop: each word rises in, glows, then recedes; the whole
    // sequence loops so the text keeps washing in like the sea.
    const container = {
        animate: {
            transition: {
                staggerChildren: 0.09,
                repeat: Infinity,
                repeatType: 'loop',
                repeatDelay: 2.4,
            },
        },
    };

    const wordVariant = {
        animate: (i) => ({
            opacity: [0, 1, 1, 0],
            y: [26, 0, 0, -18],
            filter: [
                'blur(8px)',
                'blur(0px)',
                'blur(0px)',
                'blur(8px)',
            ],
            transition: {
                duration: 6.5,
                times: [0, 0.16, 0.72, 1],
                ease: 'easeInOut',
                repeat: Infinity,
                repeatDelay: 1.2,
                delay: i * 0.11,
            },
        }),
    };

    return (
        <main className="relative min-h-[100dvh] overflow-hidden bg-[#04070f] text-[#eafcff]">
            <DateTimeTicker />
            <TopLinks onContact={() => setContactOpen(true)} />
            <NeonBackground />

            <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                    <motion.button
                        type="button"
                        aria-label="Ambient sound"
                        title="Ambient sounds"
                        className="fixed right-[2vw] top-2 z-30 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-transparent text-cyan-200/80 outline-none transition hover:text-cyan-100 focus-visible:text-cyan-100 focus-visible:ring-2 focus-visible:ring-cyan-300/70"
                        style={{ filter: 'drop-shadow(0 0 6px rgba(0,229,255,0.5))' }}
                        animate={
                            reduce || soundOn
                                ? { opacity: 1 }
                                : {
                                      opacity: [0.6, 1, 0.6],
                                      filter: [
                                          'drop-shadow(0 0 3px rgba(0,229,255,0.35))',
                                          'drop-shadow(0 0 12px rgba(0,229,255,0.9))',
                                          'drop-shadow(0 0 3px rgba(0,229,255,0.35))',
                                      ],
                                  }
                        }
                        transition={
                            reduce || soundOn
                                ? { duration: 0.2 }
                                : {
                                      duration: 2.6,
                                      ease: 'easeInOut',
                                      repeat: Infinity,
                                  }
                        }
                    >
                        <SoundIcon className="h-5 w-5" strokeWidth={1.75} />
                    </motion.button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                    align="end"
                    className="z-40 min-w-[11rem] rounded-lg border-cyan-300/30 bg-[#04070f]/90 p-1.5 text-cyan-200 shadow-[0_0_18px_rgba(0,229,255,0.25)] backdrop-blur"
                >
                    <DropdownMenuRadioGroup
                        value={sound ?? 'off'}
                        onValueChange={(value) => {
                            if (value === 'off') off();
                            else select(value);
                        }}
                    >
                        {SOUND_OPTIONS.map(({ id, label, Icon }) => (
                            <DropdownMenuRadioItem
                                key={id}
                                value={id}
                                className={SOUND_ITEM_CLASS}
                            >
                                <Icon className="h-4 w-4" />
                                {label}
                            </DropdownMenuRadioItem>
                        ))}
                        <DropdownMenuSeparator className="bg-cyan-300/20" />
                        <DropdownMenuRadioItem
                            value="off"
                            className={SOUND_ITEM_CLASS}
                        >
                            <VolumeX className="h-4 w-4" />
                            Off
                        </DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                </DropdownMenuContent>
            </DropdownMenu>

            <div className="relative z-10 mx-auto flex min-h-[100dvh] max-w-4xl flex-col items-center justify-center px-6 py-20 text-center">
                {/* logo + brand */}
                <motion.div
                    initial={{ opacity: 0, y: -12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, ease: 'easeOut' }}
                    className="mb-10 flex flex-col items-center"
                >
                    <button
                        type="button"
                        onClick={() => setContactOpen(true)}
                        aria-label="Open contact form"
                        className="group relative rounded-full outline-none"
                    >
                        {logoFailed ? (
                            <span
                                aria-label="Belvicto logo"
                                className="flex h-24 w-24 items-center justify-center rounded-full border border-cyan-300/60 bg-[#081422] font-mono text-5xl font-semibold text-cyan-100 drop-shadow-[0_0_25px_rgba(0,229,255,0.55)] transition duration-300 group-hover:scale-105 group-hover:drop-shadow-[0_0_40px_rgba(0,229,255,0.85)]"
                            >
                                B
                            </span>
                        ) : (
                            <img
                                src={LOGO}
                                alt="Belvicto logo"
                                onError={() => setLogoFailed(true)}
                                className="h-24 w-24 cursor-pointer drop-shadow-[0_0_25px_rgba(0,229,255,0.55)] transition duration-300 group-hover:scale-105 group-hover:drop-shadow-[0_0_40px_rgba(0,229,255,0.85)]"
                            />
                        )}
                        <span className="pointer-events-none absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[0.55rem] uppercase tracking-[0.3em] text-cyan-300/0 transition duration-300 group-hover:text-cyan-300/70">
                            Contact me
                        </span>
                    </button>
                    <h1 className="mt-5 font-mono text-3xl font-semibold tracking-[0.35em] text-white sm:text-4xl">
                        <span className="neon-text">BELVICTO</span>
                    </h1>
                    <p className="mt-3 font-mono text-[0.7rem] uppercase tracking-[0.45em] text-cyan-300/70">
                        Software Advisory
                    </p>
                </motion.div>

                {/* wave text */}
                <motion.p
                    variants={reduce ? undefined : container}
                    initial={reduce ? undefined : 'initial'}
                    animate={reduce ? undefined : 'animate'}
                    className="max-w-3xl text-balance text-lg font-light leading-relaxed text-cyan-50/90 sm:text-2xl sm:leading-[1.7]"
                >
                    {reduce
                        ? PARAGRAPH
                        : words.map((word, i) => (
                              <motion.span
                                  key={i}
                                  custom={i}
                                  variants={wordVariant}
                                  className="mr-[0.32em] inline-block wave-word"
                              >
                                  {word}
                              </motion.span>
                          ))}
                </motion.p>
            </div>

            <ContactDialog open={contactOpen} onClose={() => setContactOpen(false)} />

            <footer className="relative z-10 pb-8 text-center font-mono text-[0.65rem] uppercase tracking-[0.3em] text-cyan-200/40">
                © {new Date().getFullYear()} Belvicto — Guiding software decisions
            </footer>
        </main>
    );
};

export default HomePage;
