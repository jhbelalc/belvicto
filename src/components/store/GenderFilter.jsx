import React from 'react';
import { motion } from 'framer-motion';
import { useI18n } from '@/i18n/LanguageContext';

const OPTIONS = ['', 'hombre', 'mujer'];

// Segmented Everyone / Men / Women switch; the highlight slides to the active option.
const GenderFilter = ({ value, counts, onChange, reduce }) => {
    const { t } = useI18n();
    return (
        <div role="group" aria-label={t('shop.gender')} className="shop-seg">
            {OPTIONS.map((g) => {
                const active = value === g;
                return (
                    <button
                        key={g || 'all'}
                        type="button"
                        className="shop-seg-btn"
                        aria-pressed={active}
                        onClick={() => onChange(g)}
                    >
                        {active && (
                            <motion.span
                                layoutId="shop-gender-thumb"
                                aria-hidden="true"
                                className="shop-seg-thumb"
                                transition={
                                    reduce
                                        ? { duration: 0 }
                                        : { type: 'spring', stiffness: 420, damping: 36 }
                                }
                            />
                        )}
                        <span className="relative">{t(`shop.gender.${g || 'all'}`)}</span>{' '}
                        <span className="shop-seg-count relative">{counts[g || 'all']}</span>
                    </button>
                );
            })}
        </div>
    );
};

export default GenderFilter;
