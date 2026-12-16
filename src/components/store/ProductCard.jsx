import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { isSoldOut, productPath } from '@/lib/storeFormat';
import Badges from './Badges';
import ImagePlaceholder from './ImagePlaceholder';
import PriceTag from './PriceTag';

const ProductCard = ({ product, store, index = 0, reduce = false }) => {
    const location = useLocation();
    const image = product.images?.[0];
    const sold = isSoldOut(product);

    return (
        <motion.div
            initial={reduce ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: reduce ? 0 : Math.min(index, 12) * 0.045 }}
            className="h-full"
        >
            <Link
                to={productPath(store, product.slug)}
                state={{ search: location.search }}
                className="shop-card group h-full"
            >
                <div className="relative aspect-square overflow-hidden">
                    {image ? (
                        <img
                            src={image.thumb || image.url}
                            alt={image.alt || product.name}
                            width={image.width}
                            height={image.height}
                            loading="lazy"
                            decoding="async"
                            className={`shop-card-img h-full w-full object-cover ${sold ? 'opacity-60 grayscale' : ''}`}
                        />
                    ) : (
                        <ImagePlaceholder store={store} />
                    )}
                    <div className="absolute left-2 top-2">
                        <Badges product={product} />
                    </div>
                </div>
                <div className="flex flex-1 flex-col gap-1 p-3 sm:p-4">
                    {product.brand && (
                        <p className="shop-accent text-[0.7rem] font-semibold uppercase tracking-[0.18em]">
                            {product.brand}
                        </p>
                    )}
                    <h3 className="shop-display line-clamp-2 text-lg leading-tight">
                        {product.name}
                    </h3>
                    {product.short_description && (
                        <p className="shop-muted line-clamp-2 text-sm">
                            {product.short_description}
                        </p>
                    )}
                    <div className="mt-auto pt-2">
                        <PriceTag product={product} />
                    </div>
                </div>
            </Link>
        </motion.div>
    );
};

export default ProductCard;
