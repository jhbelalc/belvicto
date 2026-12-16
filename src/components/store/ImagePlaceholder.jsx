import React from 'react';
import { STORE_THEMES } from './storeTheme';

// Shown when a product has no images.
const ImagePlaceholder = ({ store, large = false, className = '' }) => {
    const { Icon } = STORE_THEMES[store];
    return (
        <div
            aria-hidden="true"
            className={`flex h-full w-full items-center justify-center ${className}`}
            style={{
                background:
                    'radial-gradient(circle at 50% 40%, rgb(var(--s-accent)/0.16), rgb(var(--s-panel2)) 70%)',
            }}
        >
            <Icon
                className={`shop-accent opacity-70 ${large ? 'h-24 w-24' : 'h-12 w-12'}`}
                strokeWidth={1.1}
            />
        </div>
    );
};

export default ImagePlaceholder;
