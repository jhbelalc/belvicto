import { createEventTicker, createRig, MIN_GAIN, vary } from '../rig';
import { getBuffer } from '../noise';

const LOOKAHEAD_S = 0.6;
const MEAN_DROP_INTERVAL_S = 0.16;

const filter = (ctx, type, frequency, q) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    if (q !== undefined) f.Q.value = q;
    return f;
};

/**
 * Steady soft rain: pink-noise hiss + two layers of tiny droplet clicks,
 * a very slow intensity LFO, and occasional heavier, lower drops.
 */
const start = (ctx, out) => {
    const rig = createRig(ctx);
    const white = getBuffer(ctx, 'white');

    // Slow intensity swell shared by hiss and droplets.
    const lfo = rig.lfo(0.05);

    const addLayer = (kind, nodes, level, depth) => {
        const src = rig.noise(kind);
        const gain = rig.keep(ctx.createGain());
        gain.gain.value = level;
        const mod = rig.keep(ctx.createGain());
        mod.gain.value = depth;
        lfo.connect(mod);
        mod.connect(gain.gain);
        let prev = src;
        nodes.forEach((n) => {
            rig.keep(n);
            prev.connect(n);
            prev = n;
        });
        prev.connect(gain);
        gain.connect(out);
    };

    addLayer(
        'pink',
        [filter(ctx, 'highpass', 1500), filter(ctx, 'lowpass', 9000)],
        0.7,
        0.12
    );
    addLayer(
        'drops',
        [filter(ctx, 'highpass', 2000), filter(ctx, 'lowpass', 8000)],
        0.5,
        0.12
    );
    addLayer(
        'drizzle',
        [filter(ctx, 'highpass', 3000), filter(ctx, 'lowpass', 8000)],
        0.3,
        0.08
    );

    // Heavier, lower drop: a ~50 ms filtered noise burst with fast decay.
    const fireDrop = (t) => {
        const dur = vary(0.05, 0.4);
        const src = ctx.createBufferSource();
        src.buffer = white;
        const bp = filter(ctx, 'bandpass', vary(1700, 0.5), 2.5);
        const gain = ctx.createGain();
        const peak = vary(0.16, 0.5);
        gain.gain.setValueAtTime(peak, t);
        gain.gain.exponentialRampToValueAtTime(MIN_GAIN, t + dur);
        const panner = rig.panner(out, Math.random() * 2 - 1);
        src.connect(bp);
        bp.connect(gain);
        gain.connect(panner || out);
        rig.add(src, panner ? [bp, gain, panner] : [bp, gain]);
        src.start(t, Math.random() * 3, dur + 0.02);
    };

    const dropTick = createEventTicker(
        ctx,
        MEAN_DROP_INTERVAL_S,
        LOOKAHEAD_S,
        fireDrop
    );
    const tick = () => {
        if (!rig.isStopped()) dropTick();
    };

    return { tick, stop: rig.stop };
};

// Trim measured against the sea (K-weighted): about -3 dB.
export default { id: 'rain', level: 0.7, start };
