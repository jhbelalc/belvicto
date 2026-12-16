import { Droplet, Watch, Wrench } from 'lucide-react';

// Per-store identity: icons, web font and fallback copy keys. Colors live in store.css.
export const STORE_THEMES = {
    motor: {
        key: 'motor',
        Icon: Droplet,
        AltIcon: Wrench,
        fontFamily: 'Oswald',
        fontHref:
            'https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&display=swap',
        titleKey: 'shop.motor.title',
        taglineKey: 'shop.motor.tagline',
        descriptionKey: 'shop.motor.description',
        backdropClass: 'shop-bg-motor',
    },
    reloj: {
        key: 'reloj',
        Icon: Watch,
        AltIcon: Watch,
        fontFamily: 'Cormorant Garamond',
        fontHref:
            'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&display=swap',
        titleKey: 'shop.reloj.title',
        taglineKey: 'shop.reloj.tagline',
        descriptionKey: 'shop.reloj.description',
        backdropClass: 'shop-bg-reloj',
    },
};
