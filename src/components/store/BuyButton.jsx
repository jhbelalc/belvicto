import React from 'react';
import { ExternalLink } from 'lucide-react';
import { useI18n } from '@/i18n/LanguageContext';
import { isSoldOut } from '@/lib/storeFormat';

const BuyButton = ({ product }) => {
    const { t } = useI18n();
    if (isSoldOut(product) || !product.ml_url) {
        return (
            <button type="button" disabled aria-disabled="true" className="shop-cta">
                {isSoldOut(product) ? t('shop.soldOut') : t('shop.soon')}
            </button>
        );
    }
    return (
        <a
            href={product.ml_url}
            target="_blank"
            rel="noopener noreferrer"
            className="shop-cta"
        >
            {t('shop.buy')}
            <ExternalLink className="h-5 w-5" aria-hidden="true" />
        </a>
    );
};

export default BuyButton;
