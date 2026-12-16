import React from 'react';
import { discountPercent, formatPrice, hasDiscount } from '@/lib/storeFormat';

// Price with struck "before" price; size "lg" also shows the discount percent.
const PriceTag = ({ product, size = 'sm' }) => {
    const big = size === 'lg';
    const discounted = hasDiscount(product);
    return (
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span
                className={`shop-display shop-accent font-bold leading-none ${
                    big ? 'text-4xl sm:text-5xl' : 'text-xl'
                }`}
            >
                {formatPrice(product.price)}
            </span>
            {discounted && (
                <del
                    className={`shop-muted ${big ? 'text-lg' : 'text-sm'}`}
                    aria-label={formatPrice(product.compare_at_price)}
                >
                    {formatPrice(product.compare_at_price)}
                </del>
            )}
            {big && discounted && (
                <span className="shop-badge shop-badge-sale">
                    -{discountPercent(product)}%
                </span>
            )}
        </div>
    );
};

export default PriceTag;
