import { createEventTicker, createRig, MIN_GAIN, vary } from '../rig';

const LOOKAHEAD_S = 0.6;
const MEAN_BUBBLE_INTERVAL_S = 0.14;

// [noise, center Hz, Q, base gain]
const BANDS = [
    ['brown', 320, 1.1, 1.0],
    ['pink', 620, 1.2, 0.8],
    ['pink', 1050, 1.3, 0.75],
    ['pink', 1800, 1.4, 0.6],
];

const randomRate = () => 0.1 + Math.random() * 0.5; // 0.1-0.6 Hz

/**
 * Rushing river: noise split into four bandpass bands whose frequency and
 * gain each wander on their own slow LFOs, plus random rising bubbles.
 */
const start = (ctx, out) => {
    const rig = createRig(ctx);

    BANDS.forEach(([kind, center, q, level]) => {
        const src = rig.noise(kind);
        const bp = rig.keep(ctx.createBiquadFilter());
        bp.type = 'bandpass';
        bp.frequency.value = center;
        bp.Q.value = q;
        const gain = rig.keep(ctx.createGain());
        gain.gain.value = level;

        // Slow wandering of the band's center frequency...
        const fLfo = rig.lfo(randomRate());
        const fDepth = rig.keep(ctx.createGain());
        fDepth.gain.value = center * 0.35;
        fLfo.connect(fDepth);
        fDepth.connect(bp.frequency);

        // ...and of its loudness, at a different rate.
        const gLfo = rig.lfo(randomRate());
        const gDepth = rig.keep(ctx.createGain());
        gDepth.gain.value = level * 0.5;
        gLfo.connect(gDepth);
        gDepth.connect(gain.gain);

        src.connect(bp);
        bp.connect(gain);
        gain.connect(out);
    });

    // Low body underneath.
    const body = rig.noise('brown');
    const bodyFilter = rig.keep(ctx.createBiquadFilter());
    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.value = 250;
    const bodyGain = rig.keep(ctx.createGain());
    bodyGain.gain.value = 0.3;
    body.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    bodyGain.connect(out);

    // Bubble: short sine blip with exponentially rising pitch.
    const fireBubble = (t) => {
        const dur = 0.02 + Math.random() * 0.04;
        const f0 = vary(400, 0.3);
        const f1 = f0 * (2.2 + Math.random() * 1.2);
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f0, t);
        osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
        const gain = ctx.createGain();
        const peak = vary(0.05, 0.5);
        gain.gain.setValueAtTime(MIN_GAIN, t);
        gain.gain.exponentialRampToValueAtTime(peak, t + 0.004);
        gain.gain.exponentialRampToValueAtTime(MIN_GAIN, t + dur);
        const panner = rig.panner(out, Math.random() * 2 - 1);
        osc.connect(gain);
        gain.connect(panner || out);
        rig.add(osc, panner ? [gain, panner] : [gain]);
        osc.start(t);
        osc.stop(t + dur + 0.02);
    };

    const bubbleTick = createEventTicker(
        ctx,
        MEAN_BUBBLE_INTERVAL_S,
        LOOKAHEAD_S,
        fireBubble
    );
    const tick = () => {
        if (!rig.isStopped()) bubbleTick();
    };

    return { tick, stop: rig.stop };
};

// Trim measured against the sea (K-weighted): about -4.5 dB.
export default { id: 'river', level: 0.6, start };
