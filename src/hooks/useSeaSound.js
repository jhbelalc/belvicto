import { useCallback, useEffect, useRef, useState } from 'react';

// Matches the word animation in HomePage: 6.5s cycle + 1.2s repeatDelay.
const PERIOD_MS = 7700;
const LOOKAHEAD_MS = 1500;
const TICK_MS = 250;
const MASTER_PEAK = 0.35;
const RUMBLE_GAIN = 0.18;
const RUMBLE_LFO_HZ = 0.07;
const RUMBLE_LFO_DEPTH = 0.06;
const FADE_IN_S = 1.5;
const FADE_OUT_S = 0.6;
const WAVE_LENGTH_S = 8.5;
const CURVE_END_S = 8;
const CURVE_RATE = 30; // envelope samples per second
const MIN_GAIN = 0.0001;

const vary = (value, amount) => value * (1 + (Math.random() * 2 - 1) * amount);

// ~4s stereo brown noise (independent channels), crossfaded per channel so
// the loop wrap is continuous.
const createNoiseBuffer = (ctx) => {
    const length = Math.floor(ctx.sampleRate * 4);
    const fade = Math.floor(ctx.sampleRate * 0.15);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
        const tmp = new Float32Array(length + fade);
        let last = 0;
        for (let i = 0; i < tmp.length; i++) {
            const white = Math.random() * 2 - 1;
            last = (last + 0.02 * white) / 1.02;
            tmp[i] = last * 3.5;
        }
        const out = buffer.getChannelData(c);
        for (let i = 0; i < length; i++) {
            if (i < fade) {
                const mix = i / fade;
                out[i] = tmp[i] * mix + tmp[length + i] * (1 - mix);
            } else {
                out[i] = tmp[i];
            }
        }
    }
    return buffer;
};

// ~4s stereo crackle: sparse impulses, each a tiny decaying burst.
// Written with wrap-around so the loop is seamless.
const createCrackleBuffer = (ctx) => {
    const length = Math.floor(ctx.sampleRate * 4);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
        const out = buffer.getChannelData(c);
        for (let i = 0; i < length; i++) {
            if (Math.random() >= 0.03) continue;
            const amp = (Math.random() * 2 - 1) * (0.3 + Math.random() * 0.7);
            const burst = 20 + Math.floor(Math.random() * 41);
            for (let j = 0; j < burst; j++) {
                out[(i + j) % length] += amp * Math.exp((-4 * j) / burst);
            }
        }
        for (let i = 0; i < length; i++) {
            out[i] = Math.max(-1, Math.min(1, out[i]));
        }
    }
    return buffer;
};

// Unit envelopes by seconds into the cycle (e). Pure functions, so a
// mid-cycle join can start from the exact current value.
const RISE_S = 1.4;
const RECEDE_S = 4.7;
const HOLD = 0.4;
const rise = (e) => (1 - Math.exp(-e / 0.45)) / (1 - Math.exp(-RISE_S / 0.45));
const holdDecay = (t) => HOLD + (1 - HOLD) * Math.exp(-t / 0.9);
const bodyGainAt = (e) => {
    if (e < RISE_S) return rise(e);
    if (e < RECEDE_S) return holdDecay(e - RISE_S);
    return holdDecay(RECEDE_S - RISE_S) * Math.exp(-(e - RECEDE_S) / 0.9);
};
const bodyFreqAt = (e, peakFreq) => {
    if (e < RISE_S) return 250 + (peakFreq - 250) * rise(e);
    const f = (t) => 350 + (peakFreq - 350) * Math.exp(-t / 1.0);
    if (e < RECEDE_S) return f(e - RISE_S);
    return 250 + (f(RECEDE_S - RISE_S) - 250) * Math.exp(-(e - RECEDE_S) / 0.9);
};
const foamGainAt = (e) => {
    if (e < 1.0) return 0;
    if (e < 2.0) {
        const x = e - 1.0;
        return x * x * (3 - 2 * x);
    }
    return Math.exp(-(e - 2.0) / 1.6);
};

// Sample an envelope from `elapsed` to CURVE_END_S for setValueCurveAtTime.
const sampleCurve = (fn, elapsed, floor) => {
    const span = Math.max(0.1, CURVE_END_S - elapsed);
    const n = Math.max(2, Math.ceil(span * CURVE_RATE) + 1);
    const values = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        values[i] = Math.max(floor, fn(elapsed + (span * i) / (n - 1)));
    }
    return { values, span };
};

/**
 * Opt-in synthesized sea waves (Web Audio, no audio files).
 * `startTime` is the performance.now() value at which the text animation
 * began, so each wave swell lines up with the start of a text cycle.
 */
const useSeaSound = (startTime) => {
    const [enabled, setEnabled] = useState(false);
    const enabledRef = useRef(false);
    const startRef = useRef(startTime);
    const audioRef = useRef(null);
    const intervalRef = useRef(null);
    const suspendRef = useRef(null);
    const lastCycleRef = useRef(-1);
    const wavesRef = useRef(new Set());

    startRef.current = startTime;

    // `elapsed` (seconds) joins a cycle mid-envelope: each envelope is
    // sampled from the current phase onward, so values start exactly where
    // the cycle would be now.
    const scheduleWave = useCallback((audio, t0, elapsed = 0) => {
        const { ctx, buffer, crackle, master } = audio;
        const tv = t0 - elapsed; // virtual cycle start

        const peak = vary(0.9, 0.2);
        const peakFreq = vary(900, 0.15);
        const foamPeak = vary(0.16, 0.2);

        const panner = ctx.createStereoPanner
            ? ctx.createStereoPanner()
            : null;
        if (panner) {
            panner.pan.value = (Math.random() * 2 - 1) * 0.3;
            panner.connect(master);
        }
        const out = panner || master;

        const track = (source, nodes, owner) => {
            const wave = { source, gain: nodes[nodes.length - 1] };
            wavesRef.current.add(wave);
            source.onended = () => {
                wavesRef.current.delete(wave);
                source.disconnect();
                nodes.forEach((n) => n.disconnect());
                if (owner && panner) panner.disconnect();
            };
        };

        // Wave body: brown noise through a gentle, low-Q lowpass sweep.
        const body = ctx.createBufferSource();
        body.buffer = buffer;
        body.loop = true;
        const bodyFilter = ctx.createBiquadFilter();
        bodyFilter.type = 'lowpass';
        bodyFilter.Q.value = 0.4;
        const bodyGain = ctx.createGain();
        bodyGain.gain.value = MIN_GAIN;
        const g = sampleCurve((e) => bodyGainAt(e) * peak, elapsed, MIN_GAIN);
        const f = sampleCurve((e) => bodyFreqAt(e, peakFreq), elapsed, 100);
        bodyGain.gain.setValueCurveAtTime(g.values, t0, g.span);
        bodyFilter.frequency.setValueCurveAtTime(f.values, t0, f.span);
        body.connect(bodyFilter);
        bodyFilter.connect(bodyGain);
        bodyGain.connect(out);
        body.start(t0, Math.random() * 3);
        body.stop(tv + WAVE_LENGTH_S);
        track(body, [bodyFilter, bodyGain], true);

        // Foam fizz: sparse crackle, band-limited high, swells after crash.
        const foam = ctx.createBufferSource();
        foam.buffer = crackle;
        foam.loop = true;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 1800;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 7000;
        const foamGain = ctx.createGain();
        foamGain.gain.value = MIN_GAIN;
        const h = sampleCurve(
            (e) => foamGainAt(e) * foamPeak,
            elapsed,
            MIN_GAIN
        );
        foamGain.gain.setValueCurveAtTime(h.values, t0, h.span);
        foam.connect(hp);
        hp.connect(lp);
        lp.connect(foamGain);
        foamGain.connect(out);
        foam.start(t0, Math.random() * 3);
        foam.stop(tv + WAVE_LENGTH_S);
        track(foam, [hp, lp, foamGain], false);
    }, []);

    const tick = useCallback(() => {
        const audio = audioRef.current;
        if (!audio || !enabledRef.current) return;
        const { ctx } = audio;
        const nowPerf = performance.now();
        const nowCtx = ctx.currentTime;
        const start = startRef.current;

        // First tick after enabling: join the cycle currently on screen.
        if (lastCycleRef.current < 0) {
            const sinceStart = Math.max(0, nowPerf - start);
            const k0 = Math.floor(sinceStart / PERIOD_MS);
            const elapsed = (sinceStart - k0 * PERIOD_MS) / 1000;
            if (elapsed < 7) scheduleWave(audio, nowCtx, elapsed);
            lastCycleRef.current = k0;
        }

        let k = Math.max(
            lastCycleRef.current + 1,
            Math.ceil((nowPerf - start) / PERIOD_MS)
        );
        while (start + k * PERIOD_MS - nowPerf < LOOKAHEAD_MS) {
            const t0 = nowCtx + (start + k * PERIOD_MS - nowPerf) / 1000;
            scheduleWave(audio, Math.max(t0, nowCtx));
            lastCycleRef.current = k;
            k += 1;
        }
    }, [scheduleWave]);

    const setup = useCallback(() => {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return null;
        const ctx = new Ctor();
        const buffer = createNoiseBuffer(ctx);
        const crackle = createCrackleBuffer(ctx);

        const master = ctx.createGain();
        master.gain.value = 0;
        master.connect(ctx.destination);

        // Constant deep rumble that slowly breathes.
        const rumble = ctx.createBufferSource();
        rumble.buffer = buffer;
        rumble.loop = true;
        const rumbleFilter = ctx.createBiquadFilter();
        rumbleFilter.type = 'lowpass';
        rumbleFilter.frequency.value = 160;
        rumbleFilter.Q.value = 0.5;
        const rumbleGain = ctx.createGain();
        rumbleGain.gain.value = RUMBLE_GAIN;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = RUMBLE_LFO_HZ;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = RUMBLE_LFO_DEPTH;
        lfo.connect(lfoGain);
        lfoGain.connect(rumbleGain.gain);
        rumble.connect(rumbleFilter);
        rumbleFilter.connect(rumbleGain);
        rumbleGain.connect(master);
        rumble.start(0, Math.random() * 3);
        lfo.start(0);

        return { ctx, buffer, crackle, master, rumble, lfo };
    }, []);

    const enable = useCallback(() => {
        // Created lazily inside the user's click (autoplay policy).
        if (!audioRef.current) {
            audioRef.current = setup();
            if (!audioRef.current) return;
        }
        const { ctx, master } = audioRef.current;
        clearTimeout(suspendRef.current);
        enabledRef.current = true;
        setEnabled(true);
        ctx.resume();

        const now = ctx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(master.gain.value, now);
        master.gain.linearRampToValueAtTime(MASTER_PEAK, now + FADE_IN_S);

        lastCycleRef.current = -1;
        tick();
        clearInterval(intervalRef.current);
        intervalRef.current = setInterval(tick, TICK_MS);
    }, [setup, tick]);

    const disable = useCallback(() => {
        const audio = audioRef.current;
        enabledRef.current = false;
        setEnabled(false);
        clearInterval(intervalRef.current);
        intervalRef.current = null;
        if (!audio) return;
        const { ctx, master } = audio;
        const now = ctx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(master.gain.value, now);
        master.gain.linearRampToValueAtTime(0, now + FADE_OUT_S);
        // Nothing pending (or already playing) may survive into next enable.
        // The master fade covers the volume; each wave just has to stop.
        // (Touching a wave's gain here can throw while its value curve is
        // active, which would skip the stop.)
        wavesRef.current.forEach(({ source }) => {
            try {
                source.stop(now + FADE_OUT_S);
            } catch {
                // already stopped
            }
        });
        clearTimeout(suspendRef.current);
        suspendRef.current = setTimeout(() => {
            if (!enabledRef.current && ctx.state === 'running') {
                ctx.suspend();
            }
        }, FADE_OUT_S * 1000 + 100);
    }, []);

    const toggle = useCallback(() => {
        if (enabledRef.current) disable();
        else enable();
    }, [enable, disable]);

    useEffect(
        () => () => {
            enabledRef.current = false;
            clearInterval(intervalRef.current);
            clearTimeout(suspendRef.current);
            const audio = audioRef.current;
            audioRef.current = null;
            if (audio) {
                try {
                    audio.rumble.stop();
                    audio.lfo.stop();
                } catch {
                    // already stopped
                }
                audio.ctx.close().catch(() => {});
            }
        },
        []
    );

    return { enabled, toggle };
};

export default useSeaSound;
