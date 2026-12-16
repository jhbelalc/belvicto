import React from 'react';
import { useFieldArray } from 'react-hook-form';
import { ArrowDown, ArrowUp, ListPlus, Plus, Trash2, Wand2 } from 'lucide-react';
import { ICON_BTN, INPUT_CLS, SPEC_TEMPLATES } from './adminUtils';

const MAX_SPECS = 30;

const SpecsEditor = ({ control, register, errors, store }) => {
    const { fields, append, remove, move } = useFieldArray({ control, name: 'specs' });

    const useTemplate = () => {
        const existing = new Set(fields.map((f) => f.label?.trim().toLowerCase()));
        SPEC_TEMPLATES[store]
            .filter((l) => !existing.has(l.toLowerCase()))
            .slice(0, MAX_SPECS - fields.length)
            .forEach((label) => append({ label, value: '' }, { shouldFocus: false }));
    };

    return (
        <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
                <button
                    type="button"
                    onClick={useTemplate}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-700 px-3 py-2 text-sm text-neutral-200 hover:bg-neutral-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ac)]"
                >
                    <Wand2 className="h-4 w-4" aria-hidden="true" />
                    Usar plantilla
                </button>
                <span className="text-xs text-neutral-500">
                    {fields.length}/{MAX_SPECS} filas · las filas sin valor no se guardan
                </span>
            </div>

            {fields.length === 0 && (
                <p className="rounded-lg border border-dashed border-neutral-700 p-4 text-center text-sm text-neutral-500">
                    Sin especificaciones. Agrega filas como «Viscosidad: 5W-30».
                </p>
            )}

            <ul className="space-y-2">
                {fields.map((field, i) => {
                    const rowErr = errors?.specs?.[i];
                    return (
                        <li key={field.id} className="rounded-lg border border-neutral-800 bg-neutral-900/60 p-2">
                            <div className="flex flex-col gap-2 sm:flex-row">
                                <div className="sm:w-2/5">
                                    <input
                                        {...register(`specs.${i}.label`)}
                                        aria-label={`Especificación ${i + 1}: nombre`}
                                        placeholder="Nombre (ej. Volumen)"
                                        maxLength={40}
                                        aria-invalid={rowErr?.label ? 'true' : undefined}
                                        className={INPUT_CLS}
                                    />
                                    {rowErr?.label && (
                                        <p className="mt-1 text-xs text-red-400">{rowErr.label.message}</p>
                                    )}
                                </div>
                                <div className="flex-1">
                                    <input
                                        {...register(`specs.${i}.value`)}
                                        aria-label={`Especificación ${i + 1}: valor`}
                                        placeholder={store === 'reloj' ? 'Valor (ej. 42 mm)' : 'Valor (ej. 946 ml)'}
                                        maxLength={120}
                                        aria-invalid={rowErr?.value ? 'true' : undefined}
                                        className={INPUT_CLS}
                                    />
                                    {rowErr?.value && (
                                        <p className="mt-1 text-xs text-red-400">{rowErr.value.message}</p>
                                    )}
                                </div>
                            </div>
                            <div className="mt-2 flex justify-end gap-1.5">
                                <button
                                    type="button"
                                    className={ICON_BTN}
                                    onClick={() => move(i, i - 1)}
                                    disabled={i === 0}
                                    aria-label={`Subir especificación ${i + 1}`}
                                >
                                    <ArrowUp className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    className={ICON_BTN}
                                    onClick={() => move(i, i + 1)}
                                    disabled={i === fields.length - 1}
                                    aria-label={`Bajar especificación ${i + 1}`}
                                >
                                    <ArrowDown className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    className={`${ICON_BTN} hover:!bg-red-950 hover:!text-red-300`}
                                    onClick={() => remove(i)}
                                    aria-label={`Quitar especificación ${i + 1}`}
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        </li>
                    );
                })}
            </ul>

            <button
                type="button"
                onClick={() => append({ label: '', value: '' })}
                disabled={fields.length >= MAX_SPECS}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-[var(--ac)] hover:bg-neutral-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ac)] disabled:opacity-40"
            >
                {fields.length === 0 ? (
                    <ListPlus className="h-4 w-4" aria-hidden="true" />
                ) : (
                    <Plus className="h-4 w-4" aria-hidden="true" />
                )}
                Agregar fila
            </button>
        </div>
    );
};

export default SpecsEditor;
