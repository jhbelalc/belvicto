import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ExternalLink, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { adminSaveProduct } from '@/lib/storeApi';
import { formatPrice } from '@/lib/storeFormat';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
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
import SpecsEditor from './SpecsEditor';
import ImageManager from './ImageManager';
import {
    BTN_DANGER,
    BTN_GHOST,
    BTN_PRIMARY,
    INPUT_CLS,
    LABEL_CLS,
    errorMessage,
    fieldMessage,
    isAuthError,
    isMlUrl,
    parseIntOrNull,
    parsePrice,
    slugify,
} from './adminUtils';

const maxMsg = (n) => `Máximo ${n} caracteres.`;
const isWhole = (n) => n === null || (Number.isInteger(n) && n >= 0);

const schema = z.object({
    name: z.string().trim().min(1, 'El nombre es obligatorio.').max(120, maxMsg(120)),
    slug: z
        .string()
        .trim()
        .max(120, maxMsg(120))
        .refine(
            (v) => v === '' || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v),
            'Solo minúsculas, números y guiones (ej. aceite-5w30).'
        ),
    brand: z.string().max(60, maxMsg(60)),
    category: z.string().max(60, maxMsg(60)),
    short_description: z.string().max(200, maxMsg(200)),
    description: z.string().max(5000, maxMsg(5000)),
    price: z
        .string()
        .refine((v) => {
            const n = parsePrice(v);
            return n !== null && isWhole(n);
        }, 'Ingresa un precio válido, ej. 45.900.'),
    compare_at_price: z
        .string()
        .refine((v) => isWhole(parsePrice(v)), 'Ingresa un precio válido, ej. 52.900.'),
    stock: z
        .string()
        .refine((v) => isWhole(parseIntOrNull(v)), 'Número entero de 0 o más (vacío = sin control).'),
    sku: z.string().max(60, maxMsg(60)),
    ml_url: z
        .string()
        .trim()
        .max(500, maxMsg(500))
        .refine(isMlUrl, 'Debe ser un enlace https de mercadolibre.com.co o mercadolibre.com.'),
    specs: z
        .array(z.object({ label: z.string().max(40, maxMsg(40)), value: z.string().max(120, maxMsg(120)) }))
        .max(30, 'Máximo 30 filas.')
        .superRefine((rows, ctx) => {
            rows.forEach((r, i) => {
                const l = r.label.trim();
                const v = r.value.trim();
                // A label without a value is a template row not filled in yet: it is skipped on save.
                if (v && !l) ctx.addIssue({ code: 'custom', path: [i, 'label'], message: 'Falta el nombre.' });
            });
        }),
    featured: z.boolean(),
    active: z.boolean(),
    sort_order: z
        .string()
        .refine((v) => {
            const n = parseIntOrNull(v);
            return n === null || (Number.isInteger(n) && n >= 0);
        }, 'Debe ser un número entero (0 o más).'),
});

const FORM_FIELDS = Object.keys(schema.shape);

const toForm = (p) => ({
    name: p?.name ?? '',
    slug: p?.slug ?? '',
    brand: p?.brand ?? '',
    category: p?.category ?? '',
    short_description: p?.short_description ?? '',
    description: p?.description ?? '',
    price: p?.price !== undefined && p?.price !== null ? String(p.price) : '',
    compare_at_price:
        p?.compare_at_price !== undefined && p?.compare_at_price !== null ? String(p.compare_at_price) : '',
    stock: p?.stock !== undefined && p?.stock !== null ? String(p.stock) : '',
    sku: p?.sku ?? '',
    ml_url: p?.ml_url ?? '',
    specs: (p?.specs || []).map((s) => ({ label: s.label ?? '', value: s.value ?? '' })),
    featured: !!p?.featured,
    active: p ? !!p.active : true,
    sort_order: p?.sort_order ? String(p.sort_order) : '',
});

const toPayload = (v, store, id) => ({
    ...(id ? { id } : {}),
    store,
    name: v.name.trim(),
    slug: v.slug.trim(),
    brand: v.brand.trim(),
    category: v.category.trim(),
    short_description: v.short_description.trim(),
    description: v.description.trim(),
    price: parsePrice(v.price),
    compare_at_price: parsePrice(v.compare_at_price),
    stock: parseIntOrNull(v.stock),
    sku: v.sku.trim(),
    ml_url: v.ml_url.trim(),
    specs: v.specs
        .map((s) => ({ label: s.label.trim(), value: s.value.trim() }))
        .filter((s) => s.label && s.value),
    featured: v.featured,
    active: v.active,
    sort_order: parseIntOrNull(v.sort_order) ?? 0,
});

const Field = ({ label, htmlFor, error, hint, children, className = '' }) => (
    <div className={className}>
        <label htmlFor={htmlFor} className={LABEL_CLS}>
            {label}
        </label>
        {children}
        {error ? (
            <p role="alert" className="mt-1.5 text-sm text-red-400">
                {error.message}
            </p>
        ) : hint ? (
            <p className="mt-1.5 text-xs text-neutral-500">{hint}</p>
        ) : null}
    </div>
);

const Section = ({ title, children }) => (
    <section className="space-y-4 border-b border-neutral-800 px-4 py-5 sm:px-6">
        <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--ac)]">{title}</h3>
        {children}
    </section>
);

const ProductEditor = ({ product, store, storeLabel, categories, accent, onClose, onSaved, onImages, onAuthError }) => {
    const [current, setCurrent] = useState(product); // gains an id after save/auto-save
    const [images, setImages] = useState(product?.images || []);
    const [saving, setSaving] = useState(false);
    const [confirmDiscard, setConfirmDiscard] = useState(false);
    const slugTouched = useRef(!!product?.slug || !!product);
    const firstImages = useRef(true);

    const {
        register,
        handleSubmit,
        watch,
        setValue,
        setError,
        reset,
        trigger,
        getValues,
        control,
        formState: { errors, isDirty },
    } = useForm({ resolver: zodResolver(schema), defaultValues: toForm(product), mode: 'onTouched' });

    const [name, price, compare, slug] = watch(['name', 'price', 'compare_at_price', 'slug']);

    useEffect(() => {
        if (!slugTouched.current) setValue('slug', slugify(name));
    }, [name, setValue]);

    useEffect(() => {
        if (firstImages.current) {
            firstImages.current = false;
            return;
        }
        if (current?.id) onImages(current.id, images);
    }, [images]); // eslint-disable-line react-hooks/exhaustive-deps

    const priceNum = parsePrice(price);
    const compareNum = parsePrice(compare);
    const slugRegister = register('slug');

    const handleSaveError = useCallback(
        (err) => {
            if (isAuthError(err)) {
                onAuthError();
                return;
            }
            if (err.code === 'slug_taken' || err.status === 409) {
                setError('slug', { type: 'server', message: fieldMessage('slug_taken') }, { shouldFocus: true });
                return;
            }
            if (err.fields && Object.keys(err.fields).length) {
                const unknown = [];
                Object.entries(err.fields).forEach(([key, code]) => {
                    const root = key.split(/[.[]/)[0];
                    if (FORM_FIELDS.includes(root)) {
                        setError(key, { type: 'server', message: fieldMessage(code) });
                    } else {
                        unknown.push(`${key}: ${fieldMessage(code)}`);
                    }
                });
                toast.error(unknown.length ? unknown.join(' ') : 'Revisa los campos marcados en rojo.');
                return;
            }
            toast.error(errorMessage(err, 'No se pudo guardar el producto.'));
        },
        [onAuthError, setError]
    );

    const save = async (values) => {
        setSaving(true);
        try {
            const saved = await adminSaveProduct(toPayload(values, store, current?.id));
            setCurrent(saved);
            // Once saved, the URL is public: renaming must not change it silently.
            slugTouched.current = true;
            reset(toForm(saved));
            onSaved(saved);
            toast.success('Producto guardado.');
            onClose(true);
        } catch (err) {
            handleSaveError(err); // keeps typed data in the form
        } finally {
            setSaving(false);
        }
    };

    // New product + first photo: save it as inactive so it has an id.
    const ensureSaved = async () => {
        if (current?.id) return current.id;
        const ok = await trigger();
        if (!ok) {
            toast.error('Completa los campos obligatorios (nombre y precio) para poder subir fotos.');
            return null;
        }
        setSaving(true);
        try {
            const saved = await adminSaveProduct({ ...toPayload(getValues(), store), active: false });
            setCurrent(saved);
            // Once saved, the URL is public: renaming must not change it silently.
            slugTouched.current = true;
            reset(toForm(saved));
            onSaved(saved);
            toast.success('Producto guardado como inactivo. Actívalo cuando esté listo.');
            return saved.id;
        } catch (err) {
            handleSaveError(err);
            return null;
        } finally {
            setSaving(false);
        }
    };

    const requestClose = () => {
        if (saving) return;
        if (isDirty) setConfirmDiscard(true);
        else onClose(false);
    };

    const isNew = !current?.id;
    const urlSlug = slug || slugify(name) || '…';
    const mlUrl = watch('ml_url');
    const style = { '--ac': accent };

    return (
        <>
            <Sheet open onOpenChange={(o) => !o && requestClose()}>
                <SheetContent
                    side="right"
                    style={style}
                    onInteractOutside={(e) => {
                        if (e.target?.closest?.('[data-sonner-toast]')) e.preventDefault();
                    }}
                    className="flex h-full w-full flex-col gap-0 border-neutral-800 bg-neutral-950 p-0 text-neutral-100 sm:max-w-2xl"
                >
                    <form onSubmit={handleSubmit(save)} noValidate className="flex min-h-0 flex-1 flex-col">
                        <div className="border-b border-neutral-800 px-4 py-4 pr-14 sm:px-6">
                            <SheetTitle className="text-lg font-bold text-neutral-100">
                                {isNew ? 'Nuevo producto' : 'Editar producto'}
                                <span className="ml-2 text-sm font-normal text-neutral-400">{storeLabel}</span>
                            </SheetTitle>
                            <SheetDescription className="sr-only">
                                Formulario del producto. Los campos con asterisco son obligatorios.
                            </SheetDescription>
                        </div>

                        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                            <Section title="Datos básicos">
                                <Field label="Nombre *" htmlFor="pf-name" error={errors.name}>
                                    <input
                                        id="pf-name"
                                        {...register('name')}
                                        maxLength={120}
                                        autoComplete="off"
                                        aria-invalid={errors.name ? 'true' : undefined}
                                        className={INPUT_CLS}
                                    />
                                </Field>
                                <Field
                                    label="Enlace (slug)"
                                    htmlFor="pf-slug"
                                    error={errors.slug}
                                    hint={`Dirección: belvicto.com/${store}/${urlSlug}`}
                                >
                                    <input
                                        id="pf-slug"
                                        {...slugRegister}
                                        onChange={(e) => {
                                            slugTouched.current = true;
                                            slugRegister.onChange(e);
                                        }}
                                        maxLength={120}
                                        autoComplete="off"
                                        autoCapitalize="none"
                                        aria-invalid={errors.slug ? 'true' : undefined}
                                        className={INPUT_CLS}
                                    />
                                </Field>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <Field label="Marca" htmlFor="pf-brand" error={errors.brand}>
                                        <input
                                            id="pf-brand"
                                            {...register('brand')}
                                            maxLength={60}
                                            className={INPUT_CLS}
                                        />
                                    </Field>
                                    <Field label="Categoría" htmlFor="pf-category" error={errors.category}>
                                        <input
                                            id="pf-category"
                                            {...register('category')}
                                            list="pf-categories"
                                            maxLength={60}
                                            autoComplete="off"
                                            className={INPUT_CLS}
                                        />
                                        <datalist id="pf-categories">
                                            {categories.map((c) => (
                                                <option key={c} value={c} />
                                            ))}
                                        </datalist>
                                    </Field>
                                </div>
                            </Section>

                            <Section title="Precio e inventario">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <Field
                                        label="Precio (COP) *"
                                        htmlFor="pf-price"
                                        error={errors.price}
                                        hint={
                                            priceNum !== null && Number.isFinite(priceNum)
                                                ? `Se mostrará como ${formatPrice(priceNum)}`
                                                : 'Ej. 45.900 o 45900'
                                        }
                                    >
                                        <input
                                            id="pf-price"
                                            {...register('price')}
                                            inputMode="numeric"
                                            autoComplete="off"
                                            aria-invalid={errors.price ? 'true' : undefined}
                                            className={INPUT_CLS}
                                        />
                                    </Field>
                                    <Field
                                        label="Precio anterior (opcional)"
                                        htmlFor="pf-compare"
                                        error={errors.compare_at_price}
                                        hint="Se muestra tachado si es mayor que el precio."
                                    >
                                        <input
                                            id="pf-compare"
                                            {...register('compare_at_price')}
                                            inputMode="numeric"
                                            autoComplete="off"
                                            aria-invalid={errors.compare_at_price ? 'true' : undefined}
                                            className={INPUT_CLS}
                                        />
                                        {!errors.compare_at_price &&
                                            compareNum !== null &&
                                            Number.isFinite(compareNum) &&
                                            priceNum !== null &&
                                            Number.isFinite(priceNum) &&
                                            compareNum <= priceNum && (
                                                <p className="mt-1.5 text-xs text-amber-400">
                                                    Debe ser mayor que el precio para mostrarse como oferta.
                                                </p>
                                            )}
                                    </Field>
                                    <Field
                                        label="Stock"
                                        htmlFor="pf-stock"
                                        error={errors.stock}
                                        hint="Vacío = no se controla · 0 = agotado"
                                    >
                                        <input
                                            id="pf-stock"
                                            {...register('stock')}
                                            inputMode="numeric"
                                            autoComplete="off"
                                            aria-invalid={errors.stock ? 'true' : undefined}
                                            className={INPUT_CLS}
                                        />
                                    </Field>
                                    <Field label="SKU" htmlFor="pf-sku" error={errors.sku}>
                                        <input
                                            id="pf-sku"
                                            {...register('sku')}
                                            maxLength={60}
                                            className={INPUT_CLS}
                                        />
                                    </Field>
                                </div>
                            </Section>

                            <Section title="Fotos">
                                <ImageManager
                                    images={images}
                                    setImages={setImages}
                                    productId={current?.id || null}
                                    ensureSaved={ensureSaved}
                                    onAuthError={onAuthError}
                                    accent={accent}
                                />
                            </Section>

                            <Section title="Descripción">
                                <Field
                                    label="Descripción corta"
                                    htmlFor="pf-short"
                                    error={errors.short_description}
                                    hint={`${watch('short_description').length}/200 · una línea para las tarjetas`}
                                >
                                    <input
                                        id="pf-short"
                                        {...register('short_description')}
                                        maxLength={200}
                                        className={INPUT_CLS}
                                    />
                                </Field>
                                <Field
                                    label="Descripción"
                                    htmlFor="pf-desc"
                                    error={errors.description}
                                    hint={`${watch('description').length}/5000 · texto simple, se respetan los saltos de línea`}
                                >
                                    <textarea
                                        id="pf-desc"
                                        {...register('description')}
                                        rows={6}
                                        maxLength={5000}
                                        className={`${INPUT_CLS} resize-y`}
                                    />
                                </Field>
                            </Section>

                            <Section title="Mercado Libre">
                                <Field
                                    label="Enlace de la publicación"
                                    htmlFor="pf-ml"
                                    error={errors.ml_url}
                                    hint="Debe empezar con https:// y ser de mercadolibre.com.co o mercadolibre.com"
                                >
                                    <div className="flex gap-2">
                                        <input
                                            id="pf-ml"
                                            {...register('ml_url')}
                                            type="url"
                                            inputMode="url"
                                            autoComplete="off"
                                            placeholder="https://articulo.mercadolibre.com.co/..."
                                            aria-invalid={errors.ml_url ? 'true' : undefined}
                                            className={INPUT_CLS}
                                        />
                                        <a
                                            href={isMlUrl(mlUrl) && mlUrl ? mlUrl : undefined}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            aria-disabled={!(mlUrl && isMlUrl(mlUrl))}
                                            onClick={(e) => {
                                                if (!(mlUrl && isMlUrl(mlUrl))) e.preventDefault();
                                            }}
                                            className={`${BTN_GHOST} shrink-0 whitespace-nowrap ${
                                                mlUrl && isMlUrl(mlUrl) ? '' : 'pointer-events-none opacity-50'
                                            }`}
                                        >
                                            <ExternalLink className="h-4 w-4" aria-hidden="true" />
                                            Probar enlace
                                        </a>
                                    </div>
                                </Field>
                            </Section>

                            <Section title="Especificaciones">
                                <SpecsEditor control={control} register={register} errors={errors} store={store} />
                                {(errors.specs?.message || errors.specs?.root?.message) && (
                                    <p role="alert" className="text-sm text-red-400">
                                        {errors.specs.message || errors.specs.root.message}
                                    </p>
                                )}
                            </Section>

                            <Section title="Publicación">
                                <div className="flex flex-col gap-3 sm:flex-row sm:gap-8">
                                    <label className="flex cursor-pointer items-center gap-3 text-sm text-neutral-200">
                                        <input
                                            type="checkbox"
                                            {...register('active')}
                                            className="h-5 w-5 rounded accent-[var(--ac)]"
                                        />
                                        Activo (visible en la tienda)
                                    </label>
                                    <label className="flex cursor-pointer items-center gap-3 text-sm text-neutral-200">
                                        <input
                                            type="checkbox"
                                            {...register('featured')}
                                            className="h-5 w-5 rounded accent-[var(--ac)]"
                                        />
                                        Destacado (aparece primero)
                                    </label>
                                </div>
                                <Field
                                    label="Orden"
                                    htmlFor="pf-sort"
                                    error={errors.sort_order}
                                    hint="Número menor = aparece antes (después de los destacados). Vacío = 0."
                                    className="sm:max-w-[12rem]"
                                >
                                    <input
                                        id="pf-sort"
                                        {...register('sort_order')}
                                        inputMode="numeric"
                                        className={INPUT_CLS}
                                    />
                                </Field>
                            </Section>
                        </div>

                        <div className="flex gap-3 border-t border-neutral-800 bg-neutral-950 px-4 py-3 sm:justify-end sm:px-6">
                            <button
                                type="button"
                                onClick={requestClose}
                                disabled={saving}
                                className={`${BTN_GHOST} flex-1 sm:flex-none`}
                            >
                                Cancelar
                            </button>
                            <button type="submit" disabled={saving} className={`${BTN_PRIMARY} flex-1 sm:flex-none`}>
                                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                                Guardar
                            </button>
                        </div>
                    </form>
                </SheetContent>
            </Sheet>

            <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
                <AlertDialogContent className="border-neutral-800 bg-neutral-900 text-neutral-100" style={style}>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Descartar los cambios?</AlertDialogTitle>
                        <AlertDialogDescription className="text-neutral-400">
                            Tienes cambios sin guardar en este producto. Si sales ahora se perderán.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel className={`${BTN_GHOST} mt-0`}>Seguir editando</AlertDialogCancel>
                        <AlertDialogAction className={BTN_DANGER} onClick={() => onClose(false)}>
                            Descartar
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
};

export default ProductEditor;
