import { getBuffer } from '../noise';
import { createRig, MIN_GAIN, vary } from '../rig';

// Matches the word animation in HomePage: 6.5s cycle + 1.2s repeatDelay.
const PERIOD_MS = 7700;
const LOOKAHEAD_MS = 1500;
const RUMBLE_GAIN = 0.18;
const RUMBLE_LFO_HZ = 0.07;
const RUMBLE_LFO_DEPTH = 0.06;
const WAVE_LENGTH_S = 8.5;
const CURVE_END_S = 8;
const CURVE_RATE = 30; // envelope samples per second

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
 * Synthesized sea waves. `opts.getStartTime()` returns the performance.now()
 * value at which the text animation began, so each swell lines up with the
 * start of a text cycle.
 */
const start = (ctx, out, opts = {}) => {
    const rig = createRig(ctx);
    const brown = getBuffer(ctx, 'brown');
    const crackle = getBuffer(ctx, 'crackle');
    let lastCycle = -1;

    // Constant deep rumble that slowly breathes.
    const rumble = rig.noise('brown');
    const rumbleFilter = rig.keep(ctx.createBiquadFilter());
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 160;
    rumbleFilter.Q.value = 0.5;
    const rumbleGain = rig.keep(ctx.createGain());
    rumbleGain.gain.value = RUMBLE_GAIN;
    const lfo = rig.lfo(RUMBLE_LFO_HZ);
    const lfoGain = rig.keep(ctx.createGain());
    lfoGain.gain.value = RUMBLE_LFO_DEPTH;
    lfo.connect(lfoGain);
    lfoGain.connect(rumbleGain.gain);
    rumble.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(out);

    // `elapsed` (seconds) joins a cycle mid-envelope: each envelope is
    // sampled from the current phase onward, so values start exactly where
    // the cycle would be now.
    const scheduleWave = (t0, elapsed = 0) => {
        const tv = t0 - elapsed; // virtual cycle start

        const peak = vary(0.9, 0.2);
        const peakFreq = vary(900, 0.15);
        const foamPeak = vary(0.16, 0.2);

        const panner = rig.panner(out, (Math.random() * 2 - 1) * 0.3);
        const dest = panner || out;
        const owned = panner ? [panner] : [];

        // Wave body: brown noise through a gentle, low-Q lowpass sweep.
        const body = ctx.createBufferSource();
        body.buffer = brown;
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
        bodyGain.connect(dest);
        rig.add(body, [bodyFilter, bodyGain, ...owned]);
        body.start(t0, Math.random() * 3);
        body.stop(tv + WAVE_LENGTH_S);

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
        foamGain.connect(dest);
        rig.add(foam, [hp, lp, foamGain, ...owned]);
        foam.start(t0, Math.random() * 3);
        foam.stop(tv + WAVE_LENGTH_S);
    };

    const tick = () => {
        if (rig.isStopped()) return;
        const nowPerf = performance.now();
        const nowCtx = ctx.currentTime;
        const begin = opts.getStartTime ? opts.getStartTime() : nowPerf;

        // First tick: join the cycle currently on screen.
        if (lastCycle < 0) {
            const sinceStart = Math.max(0, nowPerf - begin);
            const k0 = Math.floor(sinceStart / PERIOD_MS);
            const elapsed = (sinceStart - k0 * PERIOD_MS) / 1000;
            if (elapsed < 7) scheduleWave(nowCtx, elapsed);
            lastCycle = k0;
        }

        let k = Math.max(
            lastCycle + 1,
            Math.ceil((nowPerf - begin) / PERIOD_MS)
        );
        while (begin + k * PERIOD_MS - nowPerf < LOOKAHEAD_MS) {
            const t0 = nowCtx + (begin + k * PERIOD_MS - nowPerf) / 1000;
            scheduleWave(Math.max(t0, nowCtx));
            lastCycle = k;
            k += 1;
        }
    };

    return { tick, stop: rig.stop };
};

export default { id: 'sea', start };
