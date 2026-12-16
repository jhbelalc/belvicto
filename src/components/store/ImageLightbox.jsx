import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useI18n } from '@/i18n/LanguageContext';

const MIN_SCALE = 1;
const MAX_SCALE = 6;
const DOUBLE_TAP_SCALE = 2.5;
const TAP_MOVE = 10; // px a finger may move and still count as a tap
const DOUBLE_TAP_MS = 320;
const SWIPE_X = 60;
const SWIPE_CLOSE_Y = 100;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const BTN =
    'flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white outline-none backdrop-blur transition hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white';

/*
  Fullscreen image viewer. The transform (translate + scale) lives in a ref and is written
  straight to the <img> style, so pinch / pan / wheel never re-render React.
  Coordinates are measured from the centre of the viewer, which is also the image's
  transform origin, so zooming about a point is: x' = px - (px - x) * (s' / s).
*/
const ImageLightbox = ({ images, startIndex = 0, onClose, name }) => {
    const { t } = useI18n();
    const reduce = useReducedMotion();
    const [index, setIndex] = useState(startIndex);
    const [zoomed, setZoomed] = useState(false); // only used for cursor + button states

    const dialogRef = useRef(null);
    const surfaceRef = useRef(null);
    const imgRef = useRef(null);
    const closeRef = useRef(null);
    const view = useRef({ s: 1, x: 0, y: 0 });
    const pointers = useRef(new Map());
    const gesture = useRef(null);
    const lastTap = useRef({ time: 0, x: 0, y: 0 });
    const total = images.length;
    const image = images[index];

    const apply = useCallback((animate = false) => {
        const el = imgRef.current;
        if (!el) return;
        const { s, x, y } = view.current;
        el.style.transition = animate && !reduce ? 'transform 0.22s ease-out' : 'none';
        el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${s})`;
    }, [reduce]);

    // Keep the image inside the viewer once it is larger than it.
    const clampView = useCallback(() => {
        const el = imgRef.current;
        const box = surfaceRef.current;
        if (!el || !box) return;
        const v = view.current;
        const maxX = Math.max(0, (el.offsetWidth * v.s - box.clientWidth) / 2);
        const maxY = Math.max(0, (el.offsetHeight * v.s - box.clientHeight) / 2);
        v.x = clamp(v.x, -maxX, maxX);
        v.y = clamp(v.y, -maxY, maxY);
    }, []);

    const syncZoomed = () => setZoomed(view.current.s > 1.01);

    const reset = useCallback((animate = false) => {
        view.current = { s: 1, x: 0, y: 0 };
        apply(animate);
        setZoomed(false);
    }, [apply]);

    // Zoom to newScale keeping the point (px, py), relative to the viewer centre, fixed.
    const zoomAt = useCallback((newScale, px, py, animate = false) => {
        const v = view.current;
        const s = clamp(newScale, MIN_SCALE, MAX_SCALE);
        v.x = px - ((px - v.x) * s) / v.s;
        v.y = py - ((py - v.y) * s) / v.s;
        v.s = s;
        clampView();
        apply(animate);
        syncZoomed();
    }, [apply, clampView]);

    const centreOf = (clientX, clientY) => {
        const r = surfaceRef.current.getBoundingClientRect();
        return { x: clientX - r.left - r.width / 2, y: clientY - r.top - r.height / 2 };
    };

    const go = useCallback((delta) => {
        if (total < 2) return;
        setIndex((i) => (i + delta + total) % total);
    }, [total]);

    // New image: start unzoomed.
    useLayoutEffect(() => {
        view.current = { s: 1, x: 0, y: 0 };
        apply(false);
        setZoomed(false);
    }, [index, apply]);

    // Preload neighbours so swiping is instant.
    useEffect(() => {
        if (total < 2) return;
        [index - 1, index + 1].forEach((i) => {
            const n = images[(i + total) % total];
            if (n) new Image().src = n.url;
        });
    }, [index, images, total]);

    // Body scroll lock + focus return.
    useEffect(() => {
        const previous = document.activeElement;
        const { overflow } = document.body.style;
        document.body.style.overflow = 'hidden';
        closeRef.current?.focus();
        return () => {
            document.body.style.overflow = overflow;
            if (previous && typeof previous.focus === 'function') previous.focus();
        };
    }, []);

    // Keyboard: Esc, arrows, +/-, Tab trap.
    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
            } else if (e.key === 'ArrowLeft') go(-1);
            else if (e.key === 'ArrowRight') go(1);
            else if (e.key === '+' || e.key === '=') zoomAt(view.current.s * 1.5, 0, 0, true);
            else if (e.key === '-') zoomAt(view.current.s / 1.5, 0, 0, true);
            else if (e.key === 'Tab') {
                const items = [...(dialogRef.current?.querySelectorAll('button:not([disabled])') ?? [])].filter(
                    (b) => b.offsetParent !== null
                );
                if (items.length === 0) return;
                const first = items[0];
                const last = items[items.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                } else if (!dialogRef.current.contains(document.activeElement)) {
                    e.preventDefault();
                    first.focus();
                }
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [go, onClose, zoomAt]);

    // Wheel zoom needs a non-passive listener to stop the page from scrolling.
    useEffect(() => {
        const box = surfaceRef.current;
        if (!box) return undefined;
        const onWheel = (e) => {
            e.preventDefault();
            const p = centreOf(e.clientX, e.clientY);
            zoomAt(view.current.s * Math.exp(-e.deltaY * 0.0018), p.x, p.y);
        };
        box.addEventListener('wheel', onWheel, { passive: false });
        return () => box.removeEventListener('wheel', onWheel);
    }, [zoomAt]);

    // ---- pointer gestures ----
    const startPinch = () => {
        const [a, b] = [...pointers.current.values()];
        const mid = centreOf((a.x + b.x) / 2, (a.y + b.y) / 2);
        gesture.current = {
            mode: 'pinch',
            dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
            s: view.current.s,
            x: view.current.x,
            y: view.current.y,
            mid,
        };
    };

    const onPointerDown = (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.current.size === 2) {
            startPinch();
        } else if (pointers.current.size === 1) {
            gesture.current = {
                mode: 'single',
                startX: e.clientX,
                startY: e.clientY,
                lastX: e.clientX,
                lastY: e.clientY,
                moved: false,
                time: performance.now(),
                onImage: e.target === imgRef.current,
                base: { ...view.current },
            };
        }
    };

    const onPointerMove = (e) => {
        const p = pointers.current.get(e.pointerId);
        if (!p) return;
        p.x = e.clientX;
        p.y = e.clientY;
        const g = gesture.current;
        if (!g) return;
        const v = view.current;

        if (g.mode === 'pinch' && pointers.current.size >= 2) {
            const [a, b] = [...pointers.current.values()];
            const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
            const mid = centreOf((a.x + b.x) / 2, (a.y + b.y) / 2);
            const s = clamp((g.s * dist) / g.dist, MIN_SCALE * 0.9, MAX_SCALE);
            // keep the content point under the starting midpoint under the moving midpoint
            v.x = mid.x - ((g.mid.x - g.x) * s) / g.s;
            v.y = mid.y - ((g.mid.y - g.y) * s) / g.s;
            v.s = s;
            if (s >= 1) clampView();
            apply();
            return;
        }
        if (g.mode !== 'single') return;

        const dx = e.clientX - g.startX;
        const dy = e.clientY - g.startY;
        if (!g.moved && Math.hypot(dx, dy) > TAP_MOVE) g.moved = true;
        if (!g.moved) return;

        if (v.s > 1.01) {
            // pan the zoomed image
            v.x += e.clientX - g.lastX;
            v.y += e.clientY - g.lastY;
            clampView();
        } else {
            // follow the finger for swipe-to-change / swipe-down-to-close
            const vertical = Math.abs(dy) > Math.abs(dx);
            v.x = vertical ? 0 : dx;
            v.y = vertical ? Math.max(dy, 0) : 0;
        }
        g.lastX = e.clientX;
        g.lastY = e.clientY;
        apply();
    };

    const endPointer = (e) => {
        const had = pointers.current.delete(e.pointerId);
        if (!had) return;
        const g = gesture.current;
        const v = view.current;

        if (g?.mode === 'pinch') {
            if (pointers.current.size === 1) {
                // continue as a pan with the remaining finger
                const [rest] = [...pointers.current.values()];
                gesture.current = {
                    mode: 'single', startX: rest.x, startY: rest.y, lastX: rest.x, lastY: rest.y,
                    moved: true, time: 0, onImage: true, base: { ...v },
                };
            } else {
                gesture.current = null;
            }
            if (v.s < 1.02) reset(true);
            else {
                clampView();
                apply(true);
                syncZoomed();
            }
            return;
        }
        if (!g || g.mode !== 'single' || e.type === 'pointercancel') {
            if (v.s <= 1.01) reset(true);
            gesture.current = null;
            return;
        }
        gesture.current = null;

        const dx = e.clientX - g.startX;
        const dy = e.clientY - g.startY;

        if (!g.moved) {
            // a tap: double tap toggles zoom, a tap on the backdrop closes
            const now = performance.now();
            const lt = lastTap.current;
            const isDouble =
                now - lt.time < DOUBLE_TAP_MS && Math.hypot(e.clientX - lt.x, e.clientY - lt.y) < 30;
            lastTap.current = isDouble ? { time: 0, x: 0, y: 0 } : { time: now, x: e.clientX, y: e.clientY };
            if (isDouble) {
                if (v.s > 1.01) reset(true);
                else {
                    const c = centreOf(e.clientX, e.clientY);
                    zoomAt(DOUBLE_TAP_SCALE, c.x, c.y, true);
                }
            } else if (!g.onImage && v.s <= 1.01) {
                onClose();
            }
            return;
        }

        if (v.s <= 1.01) {
            if (dy > SWIPE_CLOSE_Y && dy > Math.abs(dx)) {
                onClose();
                return;
            }
            if (Math.abs(dx) > SWIPE_X && Math.abs(dx) > Math.abs(dy) && total > 1) {
                go(dx < 0 ? 1 : -1);
                return;
            }
            reset(true);
        }
    };

    if (!image) return null;

    return createPortal(
        <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={`${t('shop.lb.dialog')}: ${name}`}
            className="fixed inset-0 z-[100] bg-black/95"
        >
            <div
                ref={surfaceRef}
                className="absolute inset-0 flex items-center justify-center overflow-hidden"
                style={{ touchAction: 'none', cursor: zoomed ? 'grab' : 'zoom-in' }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endPointer}
                onPointerCancel={endPointer}
                onDoubleClick={(e) => e.preventDefault()}
            >
                <img
                    key={image.id ?? image.url}
                    ref={imgRef}
                    src={image.url}
                    alt={image.alt || name}
                    draggable={false}
                    className="max-h-full max-w-full select-none object-contain"
                    style={{ willChange: 'transform', transformOrigin: 'center center' }}
                />
            </div>

            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-3 sm:p-5">
                <span
                    className="rounded-full bg-black/60 px-3 py-1.5 text-sm font-medium tabular-nums text-white backdrop-blur"
                    aria-live="polite"
                >
                    {t('shop.lb.counter', { n: index + 1, total })}
                </span>
                <div className="pointer-events-auto flex gap-2">
                    <button
                        type="button"
                        className={BTN}
                        aria-label={t('shop.lb.zoomOut')}
                        disabled={!zoomed}
                        onClick={() => zoomAt(view.current.s / 1.6, 0, 0, true)}
                    >
                        <ZoomOut className="h-5 w-5" />
                    </button>
                    <button
                        type="button"
                        className={BTN}
                        aria-label={t('shop.lb.zoomIn')}
                        onClick={() => zoomAt(view.current.s * 1.6, 0, 0, true)}
                    >
                        <ZoomIn className="h-5 w-5" />
                    </button>
                    <button
                        ref={closeRef}
                        type="button"
                        className={BTN}
                        aria-label={t('shop.lb.close')}
                        onClick={onClose}
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>
            </div>

            {total > 1 && (
                <>
                    <button
                        type="button"
                        className={`${BTN} absolute left-3 top-1/2 hidden -translate-y-1/2 sm:flex`}
                        aria-label={t('shop.lb.prev')}
                        onClick={() => go(-1)}
                    >
                        <ChevronLeft className="h-6 w-6" />
                    </button>
                    <button
                        type="button"
                        className={`${BTN} absolute right-3 top-1/2 hidden -translate-y-1/2 sm:flex`}
                        aria-label={t('shop.lb.next')}
                        onClick={() => go(1)}
                    >
                        <ChevronRight className="h-6 w-6" />
                    </button>
                </>
            )}
        </div>,
        document.body
    );
};

export default ImageLightbox;
