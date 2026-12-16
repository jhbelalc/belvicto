import React from 'react';
import { useI18n } from '@/i18n/LanguageContext';
import { discountPercent, isSoldOut } from '@/lib/storeFormat';

const Badges = ({ product }) => {
    const { t } = useI18n();
    const pct = discountPercent(product);
    return (
        <div className="flex flex-wrap gap-1.5">
            {isSoldOut(product) && (
                <span className="shop-badge shop-badge-sold">{t('shop.badge.soldOut')}</span>
            )}
            {product.featured && (
                <span className="shop-badge shop-badge-featured">
                    {t('shop.badge.featured')}
                </span>
            )}
            {pct > 0 && (
                <span className="shop-badge shop-badge-sale">
                    {t('shop.badge.sale', { pct })}
                </span>
            )}
        </div>
    );
};

export default Badges;
