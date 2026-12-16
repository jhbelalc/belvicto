import React, { lazy, Suspense, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react';
import { useI18n } from '@/i18n/LanguageContext';
import ImagePlaceholder from './ImagePlaceholder';

const ImageLightbox = lazy(() => import('./ImageLightbox'));

const SWIPE = 45;

// Main image (click / tap opens the lightbox), swipeable on touch, plus a thumbnail strip.
const ProductGallery = ({ product, store }) => {
    const { t } = useI18n();
    const images = product.images ?? [];
    const [index, setIndex] = useState(0);
    const [open, setOpen] = useState(false);
    const touch = useRef(null);
    const swiped = useRef(false);
    const total = images.length;
    const current = images[Math.min(index, Math.max(total - 1, 0))];

    const go = (delta) => setIndex((i) => (i + delta + total) % total);

    const onPointerDown = (e) => {
        if (e.pointerType === 'mouse') return;
        touch.current = { x: e.clientX, y: e.clientY };
        swiped.current = false;
    };
    const onPointerUp = (e) => {
        const start = touch.current;
        touch.current = null;
        if (!start || total < 2) return;
        const dx = e.clientX - start.x;
        const dy = e.clientY - start.y;
        if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) {
            swiped.current = true;
            go(dx < 0 ? 1 : -1);
        }
    };

    if (!current) {
        return (
            <div className="shop-panel aspect-square overflow-hidden">
                <ImagePlaceholder store={store} large />
            </div>
        );
    }

    return (
        <div className="space-y-3" role="group" aria-label={t('shop.gallery')}>
            <div className="shop-panel group relative aspect-square overflow-hidden">
                <button
                    type="button"
                    aria-label={t('shop.openImage')}
                    onPointerDown={onPointerDown}
                    onPointerUp={onPointerUp}
                    onClick={() => {
                        if (swiped.current) {
                            swiped.current = false;
                            return;
                        }
                        setOpen(true);
                    }}
                    className="block h-full w-full cursor-zoom-in"
                    style={{ touchAction: 'pan-y' }}
                >
                    <img
                        key={current.id ?? current.url}
                        src={current.url}
                        alt={current.alt || product.name}
                        width={current.width}
                        height={current.height}
                        draggable={false}
                        className="shop-fade h-full w-full select-none object-contain"
                    />
                </button>
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white"
                >
                    <Maximize2 className="h-4 w-4" />
                </span>
                {total > 1 && (
                    <>
                        <button
                            type="button"
                            aria-label={t('shop.lb.prev')}
                            onClick={() => go(-1)}
                            className="absolute left-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition focus-visible:opacity-100 group-hover:opacity-100 sm:flex"
                        >
                            <ChevronLeft className="h-5 w-5" />
                        </button>
                        <button
                            type="button"
                            aria-label={t('shop.lb.next')}
                            onClick={() => go(1)}
                            className="absolute right-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition focus-visible:opacity-100 group-hover:opacity-100 sm:flex"
                        >
                            <ChevronRight className="h-5 w-5" />
                        </button>
                    </>
                )}
            </div>

            {total > 1 && (
                <ul className="shop-strip flex gap-2 overflow-x-auto p-1">
                    {images.map((img, i) => (
                        <li key={img.id ?? img.url} className="shrink-0">
                            <button
                                type="button"
                                onClick={() => setIndex(i)}
                                aria-label={t('shop.showImage', { n: i + 1 })}
                                aria-current={i === index}
                                className={`block h-16 w-16 overflow-hidden border-2 transition sm:h-20 sm:w-20 ${
                                    i === index
                                        ? 'border-[rgb(var(--s-accent))]'
                                        : 'border-transparent opacity-70 hover:opacity-100'
                                }`}
                                style={{ borderRadius: 'var(--s-radius)' }}
                            >
                                <img
                                    src={img.thumb || img.url}
                                    alt=""
                                    loading="lazy"
                                    className="h-full w-full object-cover"
                                />
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            {open && (
                <Suspense fallback={null}>
                    <ImageLightbox
                        images={images}
                        startIndex={index}
                        name={product.name}
                        onClose={() => setOpen(false)}
                    />
                </Suspense>
            )}
        </div>
    );
};

export default ProductGallery;
