import { createRig } from '../rig';

/**
 * Waterfall: a dense, nearly constant roar. White + pink noise lowpassed at
 * 3.5 kHz, a strong sub-120 Hz rumble and a soft high mist layer, with only
 * very subtle slow modulation.
 */
const start = (ctx, out) => {
    const rig = createRig(ctx);

    const chain = (kind, filters, level) => {
        const src = rig.noise(kind);
        const gain = rig.keep(ctx.createGain());
        gain.gain.value = level;
        let prev = src;
        filters.forEach(([type, freq, q]) => {
            const f = rig.keep(ctx.createBiquadFilter());
            f.type = type;
            f.frequency.value = freq;
            if (q !== undefined) f.Q.value = q;
            prev.connect(f);
            prev = f;
        });
        prev.connect(gain);
        gain.connect(out);
        return gain;
    };

    const roarWhite = chain('white', [['lowpass', 3500]], 0.5);
    const roarPink = chain('pink', [['lowpass', 3500]], 0.45);
    chain('brown', [['lowpass', 120, 0.5]], 0.5);
    chain('white', [['highpass', 5000]], 0.06);

    // Very subtle slow breathing of the roar's level.
    const lfo = rig.lfo(0.08);
    const depth = rig.keep(ctx.createGain());
    depth.gain.value = 0.04;
    lfo.connect(depth);
    depth.connect(roarWhite.gain);
    depth.connect(roarPink.gain);

    return { stop: rig.stop };
};

// Trim measured against the sea (K-weighted): about -3 dB.
export default { id: 'waterfall', level: 0.7, start };
