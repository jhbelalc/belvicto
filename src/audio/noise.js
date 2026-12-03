// Procedural noise buffers (no audio files). Every buffer is ~4s, stereo with
// independent channels, and loops seamlessly. Buffers are generated lazily
// and cached per AudioContext.

const SECONDS = 4;
const FADE_S = 0.15;

// Continuous noise: generate length+fade samples, then crossfade the tail
// into the head so the loop wrap is continuous.
const createLoopedNoise = (ctx, makeNext) => {
    const length = Math.floor(ctx.sampleRate * SECONDS);
    const fade = Math.floor(ctx.sampleRate * FADE_S);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
        const next = makeNext();
        const tmp = new Float32Array(length + fade);
        for (let i = 0; i < tmp.length; i++) tmp[i] = next();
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

export const createNoiseBuffer = (ctx) =>
    createLoopedNoise(ctx, () => {
        let last = 0;
        return () => {
            const white = Math.random() * 2 - 1;
            last = (last + 0.02 * white) / 1.02;
            return last * 3.5;
        };
    });

// Pink noise via the Paul Kellet filter.
export const createPinkBuffer = (ctx) =>
    createLoopedNoise(ctx, () => {
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        let b3 = 0;
        let b4 = 0;
        let b5 = 0;
        let b6 = 0;
        return () => {
            const white = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.969 * b2 + white * 0.153852;
            b3 = 0.8665 * b3 + white * 0.3104856;
            b4 = 0.55 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.016898;
            const pink =
                b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
            b6 = white * 0.115926;
            return pink * 0.11;
        };
    });

export const createWhiteBuffer = (ctx) =>
    createLoopedNoise(ctx, () => () => (Math.random() * 2 - 1) * 0.35);

// Sparse impulses, each a tiny decaying burst. Written with wrap-around so
// the loop is seamless.
const createImpulseBuffer = (ctx, probability, minBurst, burstRange, decay) => {
    const length = Math.floor(ctx.sampleRate * SECONDS);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
        const out = buffer.getChannelData(c);
        for (let i = 0; i < length; i++) {
            if (Math.random() >= probability) continue;
            const amp = (Math.random() * 2 - 1) * (0.3 + Math.random() * 0.7);
            const burst = minBurst + Math.floor(Math.random() * burstRange);
            for (let j = 0; j < burst; j++) {
                out[(i + j) % length] += amp * Math.exp((-decay * j) / burst);
            }
        }
        for (let i = 0; i < length; i++) {
            out[i] = Math.max(-1, Math.min(1, out[i]));
        }
    }
    return buffer;
};

// ~4s stereo crackle (dense fizz, used for sea foam).
export const createCrackleBuffer = (ctx) =>
    createImpulseBuffer(ctx, 0.03, 20, 41, 4);

// Sparse individual droplet clicks (~18 per second per channel).
const createDropsBuffer = (ctx) => createImpulseBuffer(ctx, 0.0004, 8, 18, 4);

// Denser, tinier clicks (~130 per second per channel).
const createDrizzleBuffer = (ctx) => createImpulseBuffer(ctx, 0.003, 4, 9, 4);

const GENERATORS = {
    brown: createNoiseBuffer,
    pink: createPinkBuffer,
    white: createWhiteBuffer,
    crackle: createCrackleBuffer,
    drops: createDropsBuffer,
    drizzle: createDrizzleBuffer,
};

const cache = new WeakMap();

export const getBuffer = (ctx, kind) => {
    let buffers = cache.get(ctx);
    if (!buffers) {
        buffers = {};
        cache.set(ctx, buffers);
    }
    if (!buffers[kind]) buffers[kind] = GENERATORS[kind](ctx);
    return buffers[kind];
};
