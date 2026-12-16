import React, { useRef, useState } from 'react';
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    ImagePlus,
    Loader2,
    Trash2,
    UploadCloud,
} from 'lucide-react';
import { toast } from 'sonner';
import {
    adminDeleteImage,
    adminOrderImages,
    adminUploadProductImage,
} from '@/lib/storeApi';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { prepareImage } from './imageResize';
import { BTN_DANGER, BTN_GHOST, MAX_IMAGES, errorMessage, isAuthError } from './adminUtils';

// images / setImages are owned by ProductEditor. ensureSaved() resolves to the
// product id (auto-saving a new product as inactive first) or null on failure.
const ImageManager = ({ images, setImages, productId, ensureSaved, onAuthError, accent }) => {
    const inputRef = useRef(null);
    const [queue, setQueue] = useState([]); // [{key, name, status, message}]
    const [dragOver, setDragOver] = useState(false);
    const [dragId, setDragId] = useState(null);
    const [ordering, setOrdering] = useState(false);
    const [toDelete, setToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const uploading = queue.some((q) => q.status === 'pending' || q.status === 'uploading');

    const patchQueue = (key, patch) =>
        setQueue((q) => q.map((it) => (it.key === key ? { ...it, ...patch } : it)));

    const handleError = (err) => {
        if (isAuthError(err)) {
            onAuthError();
            return true;
        }
        return false;
    };

    const addFiles = async (fileList) => {
        const all = Array.from(fileList || []);
        if (all.length === 0 || uploading) return;
        const files = all.filter((f) => ['image/jpeg', 'image/png', 'image/webp'].includes(f.type));
        if (files.length < all.length) toast.error('Solo se aceptan imágenes JPG, PNG o WebP.');
        const room = MAX_IMAGES - images.length;
        if (room <= 0) {
            toast.error(`Máximo ${MAX_IMAGES} fotos por producto.`);
            return;
        }
        const batch = files.slice(0, room);
        if (files.length > room) {
            toast.warning(`Solo caben ${room} foto(s) más; se omitieron ${files.length - room}.`);
        }
        if (batch.length === 0) return;

        const id = productId || (await ensureSaved());
        if (!id) return;

        const items = batch.map((file, i) => ({
            key: `${Date.now()}-${i}`,
            file,
            name: file.name,
            status: 'pending',
        }));
        setQueue(items.map(({ file: _f, ...rest }) => rest));

        let okCount = 0;
        for (const item of items) {
            patchQueue(item.key, { status: 'uploading' });
            try {
                const prepared = await prepareImage(item.file);
                const image = await adminUploadProductImage(id, prepared);
                setImages((prev) => [...prev, image]);
                okCount += 1;
                setQueue((q) => q.filter((it) => it.key !== item.key));
            } catch (err) {
                if (handleError(err)) return;
                const message = errorMessage(err, 'No se pudo subir la foto.');
                patchQueue(item.key, { status: 'error', message });
            }
        }
        if (okCount > 0) toast.success(okCount === 1 ? 'Foto subida.' : `${okCount} fotos subidas.`);
    };

    const persistOrder = async (next, prev) => {
        setImages(next);
        setOrdering(true);
        try {
            const saved = await adminOrderImages(productId, next.map((i) => i.id));
            if (Array.isArray(saved) && saved.length) setImages(saved);
        } catch (err) {
            setImages(prev);
            if (!handleError(err)) toast.error(errorMessage(err, 'No se pudo guardar el orden.'));
        } finally {
            setOrdering(false);
        }
    };

    const moveImage = (from, to) => {
        if (ordering || from < 0 || to < 0 || to >= images.length || from === to) return;
        const next = [...images];
        const [item] = next.splice(from, 1);
        next.splice(to, 0, item);
        persistOrder(next, images);
    };

    const confirmDelete = async () => {
        setDeleting(true);
        try {
            await adminDeleteImage(toDelete.id);
            setImages((prev) => prev.filter((i) => i.id !== toDelete.id));
            setToDelete(null);
            toast.success('Foto eliminada.');
        } catch (err) {
            if (!handleError(err)) toast.error(errorMessage(err, 'No se pudo eliminar la foto.'));
        } finally {
            setDeleting(false);
        }
    };

    const onZoneDrop = (e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
    };

    const full = images.length >= MAX_IMAGES;

    return (
        <div>
            <div
                onDragOver={(e) => {
                    if (e.dataTransfer?.types?.includes('Files')) {
                        e.preventDefault();
                        setDragOver(true);
                    }
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={onZoneDrop}
                className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                    dragOver ? 'border-[var(--ac)] bg-[var(--ac)]/10' : 'border-neutral-700 bg-neutral-900/50'
                }`}
            >
                <UploadCloud className="mx-auto h-8 w-8 text-neutral-400" aria-hidden="true" />
                <p className="mt-2 text-sm text-neutral-300">
                    Arrastra fotos aquí o
                </p>
                <button
                    type="button"
                    disabled={uploading || full}
                    onClick={() => inputRef.current?.click()}
                    className="mt-2 inline-flex items-center gap-2 rounded-lg bg-[var(--ac)] px-4 py-2.5 text-sm font-semibold text-neutral-950 hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ac)] focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-950 disabled:opacity-50"
                >
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    Elegir fotos o tomar foto
                </button>
                <input
                    ref={inputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="sr-only"
                    tabIndex={-1}
                    aria-label="Seleccionar fotos del producto"
                    onChange={(e) => {
                        addFiles(e.target.files);
                        e.target.value = '';
                    }}
                />
                <p className="mt-2 text-xs text-neutral-500">
                    {images.length}/{MAX_IMAGES} fotos · JPG, PNG o WebP · se reducen automáticamente
                    {!productId && ' · el producto se guardará como inactivo al subir la primera foto'}
                </p>
            </div>

            {queue.length > 0 && (
                <ul className="mt-3 space-y-1.5" aria-live="polite">
                    {queue.map((q) => (
                        <li
                            key={q.key}
                            className="flex items-center gap-2 rounded-lg bg-neutral-900 px-3 py-2 text-sm"
                        >
                            {q.status === 'error' ? (
                                <AlertCircle className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
                            ) : (
                                <Loader2
                                    className={`h-4 w-4 shrink-0 text-[var(--ac)] ${
                                        q.status === 'uploading' ? 'animate-spin' : 'opacity-40'
                                    }`}
                                    aria-hidden="true"
                                />
                            )}
                            <span className="min-w-0 flex-1 truncate text-neutral-200">{q.name}</span>
                            <span className={q.status === 'error' ? 'text-red-400' : 'text-neutral-400'}>
                                {q.status === 'error'
                                    ? q.message
                                    : q.status === 'uploading'
                                      ? 'Subiendo…'
                                      : 'En espera'}
                            </span>
                            {q.status === 'error' && (
                                <button
                                    type="button"
                                    className="text-xs text-neutral-400 underline hover:text-neutral-100"
                                    onClick={() => setQueue((all) => all.filter((it) => it.key !== q.key))}
                                >
                                    Cerrar
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            {images.length > 0 && (
                <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {images.map((img, i) => (
                        <li
                            key={img.id}
                            draggable={!ordering}
                            onDragStart={(e) => {
                                setDragId(img.id);
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData('text/plain', String(img.id));
                            }}
                            onDragEnd={() => setDragId(null)}
                            onDragOver={(e) => {
                                if (dragId !== null) e.preventDefault();
                            }}
                            onDrop={(e) => {
                                if (dragId === null) return;
                                e.preventDefault();
                                const from = images.findIndex((x) => x.id === dragId);
                                setDragId(null);
                                moveImage(from, i);
                            }}
                            className={`overflow-hidden rounded-xl border bg-neutral-900 ${
                                dragId === img.id ? 'border-[var(--ac)] opacity-50' : 'border-neutral-800'
                            }`}
                        >
                            <div className="relative aspect-square bg-neutral-800">
                                <img
                                    src={img.thumb || img.url}
                                    alt={`Foto ${i + 1}`}
                                    draggable={false}
                                    className="h-full w-full object-cover"
                                />
                                {i === 0 && (
                                    <span
                                        className="absolute left-2 top-2 rounded-md px-2 py-0.5 text-xs font-bold text-neutral-950"
                                        style={{ backgroundColor: accent }}
                                    >
                                        Principal
                                    </span>
                                )}
                            </div>
                            <div className="flex items-center justify-between gap-1 p-1.5">
                                <div className="flex gap-1">
                                    <button
                                        type="button"
                                        onClick={() => moveImage(i, i - 1)}
                                        disabled={i === 0 || ordering}
                                        aria-label={`Mover foto ${i + 1} a la izquierda`}
                                        className="flex h-10 w-10 items-center justify-center rounded-lg text-neutral-200 hover:bg-neutral-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ac)] disabled:opacity-30"
                                    >
                                        <ArrowLeft className="h-4 w-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => moveImage(i, i + 1)}
                                        disabled={i === images.length - 1 || ordering}
                                        aria-label={`Mover foto ${i + 1} a la derecha`}
                                        className="flex h-10 w-10 items-center justify-center rounded-lg text-neutral-200 hover:bg-neutral-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ac)] disabled:opacity-30"
                                    >
                                        <ArrowRight className="h-4 w-4" />
                                    </button>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setToDelete(img)}
                                    disabled={ordering}
                                    aria-label={`Eliminar foto ${i + 1}`}
                                    className="flex h-10 w-10 items-center justify-center rounded-lg text-red-400 hover:bg-red-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:opacity-30"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
            {images.length > 1 && (
                <p className="mt-2 text-xs text-neutral-500">
                    La primera foto es la principal. Usa las flechas o arrastra para reordenar.
                </p>
            )}

            <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && !deleting && setToDelete(null)}>
                <AlertDialogContent
                    className="border-neutral-800 bg-neutral-900 text-neutral-100"
                    style={{ '--ac': accent }}
                >
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Eliminar esta foto?</AlertDialogTitle>
                        <AlertDialogDescription className="text-neutral-400">
                            La foto se borra de inmediato y no se puede recuperar.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={deleting} className={`${BTN_GHOST} mt-0`}>
                            Cancelar
                        </AlertDialogCancel>
                        <AlertDialogAction
                            disabled={deleting}
                            className={BTN_DANGER}
                            onClick={(e) => {
                                e.preventDefault();
                                confirmDelete();
                            }}
                        >
                            {deleting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                            Eliminar
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
};

export default ImageManager;
