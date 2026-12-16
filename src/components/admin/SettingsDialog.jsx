import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { adminSaveSettings, adminUploadHero } from '@/lib/storeApi';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { prepareImage } from './imageResize';
import {
    BTN_GHOST,
    BTN_PRIMARY,
    INPUT_CLS,
    LABEL_CLS,
    errorMessage,
    fieldMessage,
    isAuthError,
    isMlUrl,
} from './adminUtils';

const SettingsDialog = ({ store, storeLabel, settings, accent, onClose, onSaved, onAuthError }) => {
    const [form, setForm] = useState({
        title: settings?.title || '',
        tagline: settings?.tagline || '',
        ml_store_url: settings?.ml_store_url || '',
    });
    const [hero, setHero] = useState(settings?.hero || null);
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const [heroBusy, setHeroBusy] = useState(false);
    const inputRef = useRef(null);
    const busy = saving || heroBusy;

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const fail = (err, fallback) => {
        if (isAuthError(err)) {
            onAuthError();
            return;
        }
        if (err.fields) {
            setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, c]) => [k, fieldMessage(c)])));
            toast.error('Revisa los campos marcados en rojo.');
            return;
        }
        toast.error(errorMessage(err, fallback));
    };

    const validate = () => {
        const next = {};
        if (form.title.length > 80) next.title = 'Máximo 80 caracteres.';
        if (form.tagline.length > 200) next.tagline = 'Máximo 200 caracteres.';
        if (form.ml_store_url.length > 500 || !isMlUrl(form.ml_store_url.trim()))
            next.ml_store_url = 'Debe ser un enlace https de mercadolibre.com.co o mercadolibre.com.';
        setErrors(next);
        return Object.keys(next).length === 0;
    };

    const payload = () => ({
        store,
        title: form.title.trim(),
        tagline: form.tagline.trim(),
        ml_store_url: form.ml_store_url.trim(),
    });

    const submit = async (e) => {
        e.preventDefault();
        if (busy || !validate()) return;
        setSaving(true);
        try {
            const saved = await adminSaveSettings(payload());
            onSaved(saved);
            toast.success('Configuración guardada.');
            onClose();
        } catch (err) {
            fail(err, 'No se pudo guardar la configuración.');
        } finally {
            setSaving(false);
        }
    };

    const upload = async (file) => {
        if (!file || busy) return;
        setHeroBusy(true);
        try {
            const prepared = await prepareImage(file);
            const saved = await adminUploadHero(store, prepared);
            setHero(saved.hero);
            onSaved(saved);
            toast.success('Imagen de portada actualizada.');
        } catch (err) {
            fail(err, 'No se pudo subir la imagen.');
        } finally {
            setHeroBusy(false);
        }
    };

    const removeHero = async () => {
        if (busy) return;
        setHeroBusy(true);
        try {
            const saved = await adminSaveSettings({ ...payload(), remove_hero: true });
            setHero(saved.hero || null);
            onSaved(saved);
            toast.success('Imagen de portada eliminada.');
        } catch (err) {
            fail(err, 'No se pudo quitar la imagen.');
        } finally {
            setHeroBusy(false);
        }
    };

    const fieldErr = (key) =>
        errors[key] ? (
            <p role="alert" className="mt-1.5 text-sm text-red-400">
                {errors[key]}
            </p>
        ) : null;

    return (
        <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
            <DialogContent
                closeLabel="Cerrar"
                style={{ '--ac': accent }}
                onInteractOutside={(e) => {
                    if (e.target?.closest?.('[data-sonner-toast]')) e.preventDefault();
                }}
                className="max-h-[92vh] max-w-xl overflow-y-auto border-neutral-800 bg-neutral-950 text-neutral-100"
            >
                <div>
                    <DialogTitle className="text-lg font-bold">Configuración de {storeLabel}</DialogTitle>
                    <DialogDescription className="mt-1 text-sm text-neutral-400">
                        Título, frase y portada de la página pública de la tienda.
                    </DialogDescription>
                </div>

                <form onSubmit={submit} noValidate className="space-y-4">
                    <div>
                        <label htmlFor="st-title" className={LABEL_CLS}>
                            Título
                        </label>
                        <input
                            id="st-title"
                            value={form.title}
                            onChange={set('title')}
                            maxLength={80}
                            aria-invalid={errors.title ? 'true' : undefined}
                            className={INPUT_CLS}
                        />
                        {fieldErr('title')}
                    </div>
                    <div>
                        <label htmlFor="st-tagline" className={LABEL_CLS}>
                            Frase corta
                        </label>
                        <input
                            id="st-tagline"
                            value={form.tagline}
                            onChange={set('tagline')}
                            maxLength={200}
                            aria-invalid={errors.tagline ? 'true' : undefined}
                            className={INPUT_CLS}
                        />
                        {fieldErr('tagline')}
                    </div>
                    <div>
                        <label htmlFor="st-ml" className={LABEL_CLS}>
                            Enlace de tu tienda en Mercado Libre
                        </label>
                        <input
                            id="st-ml"
                            type="url"
                            inputMode="url"
                            value={form.ml_store_url}
                            onChange={set('ml_store_url')}
                            placeholder="https://www.mercadolibre.com.co/tienda/..."
                            aria-invalid={errors.ml_store_url ? 'true' : undefined}
                            className={INPUT_CLS}
                        />
                        {fieldErr('ml_store_url')}
                    </div>

                    <div>
                        <span className={LABEL_CLS}>Imagen de portada</span>
                        <div className="aspect-[16/7] overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900">
                            {hero ? (
                                <img
                                    src={hero.thumb || hero.url}
                                    alt="Portada actual"
                                    className="h-full w-full object-cover"
                                />
                            ) : (
                                <div className="flex h-full items-center justify-center text-sm text-neutral-500">
                                    Sin imagen de portada
                                </div>
                            )}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2">
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => inputRef.current?.click()}
                                className={BTN_GHOST}
                            >
                                {heroBusy ? (
                                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                ) : (
                                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                                )}
                                {hero ? 'Cambiar imagen' : 'Subir imagen'}
                            </button>
                            {hero && (
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={removeHero}
                                    className={`${BTN_GHOST} hover:!bg-red-950 hover:!text-red-300`}
                                >
                                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                                    Quitar imagen
                                </button>
                            )}
                            <input
                                ref={inputRef}
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="sr-only"
                                tabIndex={-1}
                                aria-label="Seleccionar imagen de portada"
                                onChange={(e) => {
                                    upload(e.target.files?.[0]);
                                    e.target.value = '';
                                }}
                            />
                        </div>
                        <p className="mt-1.5 text-xs text-neutral-500">
                            La imagen se sube al instante. Quitarla también guarda el texto escrito arriba.
                        </p>
                    </div>

                    <div className="flex gap-3 pt-2 sm:justify-end">
                        <button type="button" onClick={onClose} disabled={busy} className={`${BTN_GHOST} flex-1 sm:flex-none`}>
                            Cancelar
                        </button>
                        <button type="submit" disabled={busy} className={`${BTN_PRIMARY} flex-1 sm:flex-none`}>
                            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                            Guardar
                        </button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
};

export default SettingsDialog;
