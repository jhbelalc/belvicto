import { useCallback, useEffect, useRef, useState } from 'react';
import sea from '@/audio/sounds/sea';
import rain from '@/audio/sounds/rain';
import river from '@/audio/sounds/river';
import waterfall from '@/audio/sounds/waterfall';

const SOUNDS = { sea, rain, river, waterfall };

const TICK_MS = 250;
const MASTER_PEAK = 0.35;
const FADE_IN_S = 1.5;
const FADE_OUT_S = 0.6;
const CROSSFADE_S = 1.2;

const safe = (fn) => {
    try {
        fn();
    } catch {
        // already stopped / closed
    }
};

/**
 * Opt-in synthesized ambient sounds (Web Audio, no audio files).
 * `startTime` is the performance.now() value at which the text animation
 * began; the sea sound syncs its waves to it.
 * Returns `{ current, select(id), off() }`; `current` is a sound id or null.
 */
const useAmbientSound = (startTime) => {
    const [current, setCurrent] = useState(null);
    const currentRef = useRef(null); // id
    const startRef = useRef(startTime);
    const audioRef = useRef(null); // { ctx, master }
    const activeRef = useRef(null); // { id, out, sound }
    const fadingRef = useRef(new Set()); // { out, sound, timer }
    const intervalRef = useRef(null);
    const suspendRef = useRef(null);

    startRef.current = startTime;

    const setup = useCallback(() => {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return null;
        const ctx = new Ctor();
        const master = ctx.createGain();
        master.gain.value = 0;
        master.connect(ctx.destination);
        return { ctx, master };
    }, []);

    // Fade an entry's gain to 0 over `fadeS` and stop its sound then.
    const retire = useCallback((entry, fadeS) => {
        const { ctx } = audioRef.current;
        const now = ctx.currentTime;
        const { out, sound } = entry;
        out.gain.cancelScheduledValues(now);
        out.gain.setValueAtTime(out.gain.value, now);
        out.gain.linearRampToValueAtTime(0, now + fadeS);
        safe(() => sound.stop(now + fadeS));
        clearTimeout(entry.timer);
        entry.timer = setTimeout(() => {
            safe(() => out.disconnect());
            fadingRef.current.delete(entry);
        }, fadeS * 1000 + 200);
        fadingRef.current.add(entry);
    }, []);

    const select = useCallback(
        (id) => {
            const def = SOUNDS[id];
            if (!def || currentRef.current === id) return;

            // Created lazily inside the user's click (autoplay policy).
            if (!audioRef.current) {
                audioRef.current = setup();
                if (!audioRef.current) return;
            }
            const { ctx, master } = audioRef.current;
            clearTimeout(suspendRef.current);
            ctx.resume();
            const now = ctx.currentTime;

            const previous = activeRef.current;
            // Per-sound trim so switching keeps a similar perceived loudness.
            const level = def.level ?? 1;
            const out = ctx.createGain();
            out.connect(master);

            if (previous) {
                retire(previous, CROSSFADE_S);
                out.gain.setValueAtTime(0, now);
                out.gain.linearRampToValueAtTime(level, now + CROSSFADE_S);
            } else {
                // Coming from silence: the master fade handles the ramp.
                out.gain.value = level;
            }

            master.gain.cancelScheduledValues(now);
            master.gain.setValueAtTime(master.gain.value, now);
            master.gain.linearRampToValueAtTime(
                MASTER_PEAK,
                now + (previous ? CROSSFADE_S : FADE_IN_S)
            );

            const sound = def.start(ctx, out, {
                getStartTime: () => startRef.current,
            });
            const entry = { id, out, sound, timer: null };
            activeRef.current = entry;
            currentRef.current = id;
            setCurrent(id);
            safe(() => sound.tick && sound.tick());

            if (!intervalRef.current) {
                intervalRef.current = setInterval(() => {
                    const active = activeRef.current;
                    if (active && active.sound.tick) active.sound.tick();
                }, TICK_MS);
            }
        },
        [setup, retire]
    );

    const off = useCallback(() => {
        const audio = audioRef.current;
        currentRef.current = null;
        setCurrent(null);
        clearInterval(intervalRef.current);
        intervalRef.current = null;
        if (!audio) return;
        const { ctx, master } = audio;
        const now = ctx.currentTime;

        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(master.gain.value, now);
        master.gain.linearRampToValueAtTime(0, now + FADE_OUT_S);

        // Nothing pending (or already playing) may survive into next select,
        // including sounds still crossfading out.
        const active = activeRef.current;
        activeRef.current = null;
        Array.from(fadingRef.current).forEach((entry) =>
            retire(entry, FADE_OUT_S)
        );
        if (active) retire(active, FADE_OUT_S);

        clearTimeout(suspendRef.current);
        suspendRef.current = setTimeout(() => {
            if (!currentRef.current && ctx.state === 'running') {
                ctx.suspend();
            }
        }, FADE_OUT_S * 1000 + 300);
    }, [retire]);

    useEffect(
        () => () => {
            currentRef.current = null;
            clearInterval(intervalRef.current);
            intervalRef.current = null;
            clearTimeout(suspendRef.current);
            const audio = audioRef.current;
            audioRef.current = null;
            const entries = Array.from(fadingRef.current);
            if (activeRef.current) entries.push(activeRef.current);
            activeRef.current = null;
            fadingRef.current.clear();
            entries.forEach((entry) => {
                clearTimeout(entry.timer);
                safe(() => entry.sound.stop(0));
            });
            if (audio) audio.ctx.close().catch(() => {});
        },
        []
    );

    return { current, select, off };
};

export default useAmbientSound;
