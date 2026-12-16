// Client-side downscale so phone photos upload quickly on mobile data.

const MAX_SIDE = 2400;
const MAX_BYTES = 2.5 * 1024 * 1024;

const decode = async (file) => {
    if (typeof createImageBitmap === 'function') {
        try {
            const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
            return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
        } catch {
            // fall through to <img>
        }
    }
    const url = URL.createObjectURL(file);
    try {
        const img = await new Promise((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = reject;
            el.src = url;
        });
        return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => {} };
    } finally {
        URL.revokeObjectURL(url);
    }
};

const toBlob = (canvas, type, quality) =>
    new Promise((resolve) => canvas.toBlob(resolve, type, quality));

// Returns the original file if small enough (or if it cannot be decoded),
// otherwise a JPEG File scaled to at most 2400 px on the longest side.
export const prepareImage = async (file) => {
    if (!file.type.startsWith('image/')) return file;
    let decoded;
    try {
        decoded = await decode(file);
    } catch {
        return file; // e.g. HEIC the browser cannot decode: let the server decide
    }
    try {
        const { source, width, height } = decoded;
        const longest = Math.max(width, height);
        if (file.size <= MAX_BYTES && longest <= MAX_SIDE) return file;

        const scale = Math.min(1, MAX_SIDE / longest);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff'; // JPEG has no alpha
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
        const blob = await toBlob(canvas, 'image/jpeg', 0.9);
        if (!blob || (scale === 1 && blob.size >= file.size)) return file;
        const base = file.name.replace(/\.[^.]+$/, '') || 'foto';
        return new File([blob], `${base}.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
    } finally {
        decoded.close();
    }
};
