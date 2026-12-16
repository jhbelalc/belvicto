import React from 'react';

export const CardSkeleton = () => (
    <div className="shop-panel overflow-hidden" aria-hidden="true">
        <div className="shop-skeleton aspect-square !rounded-none" />
        <div className="space-y-2 p-3 sm:p-4">
            <div className="shop-skeleton h-3 w-1/3" />
            <div className="shop-skeleton h-4 w-4/5" />
            <div className="shop-skeleton h-3 w-full" />
            <div className="shop-skeleton h-6 w-1/2" />
        </div>
    </div>
);

export const GridSkeleton = ({ count = 8 }) => (
    <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: count }, (_, i) => (
            <CardSkeleton key={i} />
        ))}
    </div>
);

export const ProductSkeleton = () => (
    <div className="grid gap-8 lg:grid-cols-2 lg:gap-12" aria-hidden="true">
        <div className="space-y-3">
            <div className="shop-skeleton aspect-square w-full" />
            <div className="flex gap-2">
                {[0, 1, 2, 3].map((n) => (
                    <div key={n} className="shop-skeleton h-16 w-16" />
                ))}
            </div>
        </div>
        <div className="space-y-4">
            <div className="shop-skeleton h-4 w-1/4" />
            <div className="shop-skeleton h-10 w-4/5" />
            <div className="shop-skeleton h-12 w-1/3" />
            <div className="shop-skeleton h-14 w-full" />
            <div className="shop-skeleton h-32 w-full" />
        </div>
    </div>
);
