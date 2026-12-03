import { getBuffer } from './noise';

export const MIN_GAIN = 0.0001;

export const vary = (value, amount) =>
    value * (1 + (Math.random() * 2 - 1) * amount);

const safe = (fn) => {
    try {
        fn();
    } catch {
        // already stopped / disconnected
    }
};

/**
 * Bookkeeping for one running sound: tracks every source (continuous and
 * one-shot) so `stop(when)` can stop them all and everything created gets
 * disconnected once the sources have ended.
 */
export const createRig = (ctx) => {
    const sources = new Set();
    const nodes = new Set();
    let stopped = false;

    const disconnectAll = () => {
        nodes.forEach((n) => safe(() => n.disconnect()));
        nodes.clear();
    };

    // Persistent node, disconnected after the last source ends.
    const keep = (node) => {
        nodes.add(node);
        return node;
    };

    // Track a started/to-be-started source. `chain` are nodes owned by this
    // source alone, disconnected as soon as it ends.
    const add = (source, chain = []) => {
        sources.add(source);
        source.onended = () => {
            sources.delete(source);
            safe(() => source.disconnect());
            chain.forEach((n) => safe(() => n.disconnect()));
            if (stopped && sources.size === 0) disconnectAll();
        };
        return source;
    };

    // Looping noise source, already started at a random offset.
    const noise = (kind) => {
        const source = ctx.createBufferSource();
        source.buffer = getBuffer(ctx, kind);
        source.loop = true;
        add(source);
        source.start(0, Math.random() * 3);
        return source;
    };

    // Started oscillator (LFO).
    const lfo = (hz) => {
        const osc = ctx.createOscillator();
        osc.frequency.value = hz;
        add(osc);
        osc.start(0);
        return osc;
    };

    // Stereo panner connected to `dest`, or `dest` itself if unsupported.
    const panner = (dest, pan) => {
        if (!ctx.createStereoPanner) return null;
        const p = ctx.createStereoPanner();
        p.pan.value = pan;
        p.connect(dest);
        return p;
    };

    const stop = (when) => {
        stopped = true;
        sources.forEach((s) => safe(() => s.stop(when)));
        if (sources.size === 0) disconnectAll();
    };

    return {
        keep,
        add,
        noise,
        lfo,
        panner,
        stop,
        isStopped: () => stopped,
    };
};

/**
 * Returns a tick function that fires `fire(time)` at random (Poisson)
 * intervals, scheduling up to `lookahead` seconds ahead.
 */
export const createEventTicker = (ctx, meanInterval, lookahead, fire) => {
    let next = null;
    return () => {
        const now = ctx.currentTime;
        if (next === null || next < now) next = now + 0.02;
        while (next < now + lookahead) {
            fire(next);
            next += -Math.log(1 - Math.random()) * meanInterval;
        }
    };
};
