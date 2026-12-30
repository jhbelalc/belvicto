// Add a new highlight by appending an object to this array.
// Videos: { id, type: 'short' | 'video', title, lang? } where id is the YouTube video id.
// A video with lang ('en' | 'es') is shown only in that language; without lang it is always shown.
// Images go in /public/images/ (not /public/highlights: that path is the page route).
// Text fields (tagline, intro, section titles/items, outro, video titles) are { en, es } objects.

export const HIGHLIGHTS = [
    {
        id: 'piradar',
        name: 'piRadar',
        tagline: {
            en: 'Expense tracker for iPhone, iPad and Android',
            es: 'Control de gastos para iPhone, iPad y Android',
        },
        logo: '/images/piradar.png',
        storeUrl: 'https://apps.apple.com/us/app/piradar-expense-tracker/id6817079629',
        playUrl: 'https://play.google.com/store/apps/details?id=com.jhbelalc.piradar',
        intro: {
            en: 'piRadar is a personal finance app that keeps everything on your phone. No accounts, no cloud and no internet needed: your transactions, receipts and reports never leave your device.',
            es: 'piRadar es una app de finanzas personales que guarda todo en tu teléfono. Sin cuentas, sin nube y sin necesidad de internet: tus transacciones, recibos e informes nunca salen de tu dispositivo.',
        },
        sections: [
            {
                title: { en: 'Log in seconds', es: 'Registra en segundos' },
                items: {
                    en: [
                        'Expenses and income in US dollars (USD) and Colombian pesos (COP).',
                        'Categories and subcategories with icons and colors, ready to use or made your way.',
                        'Payment methods: cash, cards, bank accounts, digital wallets like Venmo or Zelle, and your own.',
                        'Merchant, description and notes so you can find every transaction later.',
                    ],
                    es: [
                        'Gastos e ingresos en dólares estadounidenses (USD) y pesos colombianos (COP).',
                        'Categorías y subcategorías con íconos y colores, listas para usar o a tu manera.',
                        'Métodos de pago: efectivo, tarjetas, cuentas bancarias, billeteras digitales como Venmo o Zelle, y los tuyos.',
                        'Comercio, descripción y notas para que puedas encontrar cada transacción después.',
                    ],
                },
            },
            {
                title: { en: 'Scan your receipts', es: 'Escanea tus recibos' },
                items: {
                    en: [
                        'Take a photo of the receipt or pick one from your gallery.',
                        'The text is read on your phone and is never sent to any server.',
                        'piRadar suggests the total, date and merchant; you confirm before saving.',
                        'It remembers the name and category you chose last time for that merchant.',
                        'The photo is stored next to the transaction, inside the encrypted database.',
                    ],
                    es: [
                        'Toma una foto del recibo o elige una de tu galería.',
                        'El texto se lee en tu teléfono y nunca se envía a ningún servidor.',
                        'piRadar sugiere el total, la fecha y el comercio; tú confirmas antes de guardar.',
                        'Recuerda el nombre y la categoría que elegiste la última vez para ese comercio.',
                        'La foto se guarda junto a la transacción, dentro de la base de datos cifrada.',
                    ],
                },
            },
            {
                title: {
                    en: 'See where your money goes',
                    es: 'Mira a dónde va tu dinero',
                },
                items: {
                    en: [
                        "A home screen with this month's totals and how they compare with last month.",
                        'Reports by day, week, month or year.',
                        'Charts by category and by payment method, and over time.',
                        'Average daily spending.',
                        'A combined view in your base currency using the exchange rates you enter.',
                    ],
                    es: [
                        'Una pantalla de inicio con los totales de este mes y su comparación con el mes anterior.',
                        'Informes por día, semana, mes o año.',
                        'Gráficos por categoría y por método de pago, y a lo largo del tiempo.',
                        'Gasto diario promedio.',
                        'Una vista combinada en tu moneda base usando las tasas de cambio que ingreses.',
                    ],
                },
            },
            {
                title: { en: 'Private by design', es: 'Privada por diseño' },
                items: {
                    en: [
                        "The database is encrypted with a key kept in your phone's secure storage.",
                        'The app does not request internet access, so it cannot send your data anywhere.',
                        'No ads, no sign-up and no tracking.',
                    ],
                    es: [
                        'La base de datos está cifrada con una clave guardada en el almacenamiento seguro de tu teléfono.',
                        'La app no solicita acceso a internet, por lo que no puede enviar tus datos a ningún lado.',
                        'Sin anuncios, sin registro y sin rastreo.',
                    ],
                },
            },
            {
                title: {
                    en: 'Your backup, in your hands',
                    es: 'Tu copia de seguridad, en tus manos',
                },
                items: {
                    en: [
                        'Export an encrypted backup file with a password you choose.',
                        'Save it wherever you like and restore it on another device.',
                        'piRadar reminds you to back up if more than a month has passed.',
                    ],
                    es: [
                        'Exporta un archivo de respaldo cifrado con una contraseña que tú elijas.',
                        'Guárdalo donde quieras y restáuralo en otro dispositivo.',
                        'piRadar te recuerda hacer una copia si ha pasado más de un mes.',
                    ],
                },
            },
        ],
        outro: {
            en: 'Also: light, dark or system theme, in English or Spanish, and a layout that adapts to phones and tablets.',
            es: 'Además: tema claro, oscuro o del sistema, en inglés o español, y un diseño que se adapta a teléfonos y tabletas.',
        },
        videos: [
            { id: 'gROeHvwQ0Js', type: 'short', title: { en: 'piRadar short 1', es: 'Short de piRadar 1' } },
            { id: 'KENa9gr38fs', type: 'short', title: { en: 'piRadar short 2', es: 'Short de piRadar 2' } },
            { id: 'qO7Mhn5W89w', type: 'video', title: { en: 'piRadar video', es: 'Video de piRadar' } },
        ],
    },
    {
        id: 'thecatalog',
        name: 'TheCatalog',
        tagline: {
            en: 'Product catalogs for iPhone, iPad and Android',
            es: 'Catálogos de productos para iPhone, iPad y Android',
        },
        logo: '/images/thecatalog.png',
        storeUrl: 'https://apps.apple.com/us/app/thecatalog-product-catalogs/id6829320432',
        playUrl: 'https://play.google.com/store/apps/details?id=com.belvicto.thecatalog',
        intro: {
            en: 'TheCatalog turns your phone into a tool for building product catalogs in minutes and sharing them as a PDF by WhatsApp, email or any app. Made for small businesses, shops, catalog sellers, makers and distributors.',
            es: 'TheCatalog convierte tu teléfono en una herramienta para crear catálogos de productos en minutos y compartirlos en PDF por WhatsApp, correo o cualquier app. Pensada para pequeños negocios, tiendas, vendedores por catálogo, artesanos y distribuidores.',
        },
        sections: [
            {
                title: { en: 'Photos that sell', es: 'Fotos que venden' },
                items: {
                    en: [
                        'Up to 8 photos per product, from the camera or your photo library.',
                        'Crop and rotate without leaving the app.',
                        'One-tap background removal that puts the product on white (Pro, iOS 17 or later).',
                        'Full-screen zoom, and you choose the main photo.',
                    ],
                    es: [
                        'Hasta 8 fotos por producto, desde la cámara o tu galería.',
                        'Recorta y rota sin salir de la app.',
                        'Quita el fondo con un toque y deja el producto sobre blanco (Pro, iOS 17 o posterior).',
                        'Zoom a pantalla completa, y tú eliges la foto principal.',
                    ],
                },
            },
            {
                title: { en: 'Organize your products', es: 'Organiza tus productos' },
                items: {
                    en: [
                        'Name, SKU, price, description and category for each product.',
                        'Attributes such as size, color and material.',
                        'Categories and attributes shared across all your catalogs.',
                        'Drag to reorder, and search across every catalog, even by price range.',
                    ],
                    es: [
                        'Nombre, SKU, precio, descripción y categoría para cada producto.',
                        'Atributos como talla, color y material.',
                        'Categorías y atributos compartidos entre todos tus catálogos.',
                        'Arrastra para reordenar y busca en todos los catálogos, incluso por rango de precio.',
                    ],
                },
            },
            {
                title: { en: 'Export and share', es: 'Exporta y comparte' },
                items: {
                    en: [
                        'PDF catalogs in a grid or list layout.',
                        'Editable Word and PowerPoint files (Pro).',
                        'Your logo, phone, email, website and social networks on the catalog.',
                        "Share straight from your phone's share menu.",
                    ],
                    es: [
                        'Catálogos en PDF con diseño de cuadrícula o de lista.',
                        'Archivos editables de Word y PowerPoint (Pro).',
                        'Tu logo, teléfono, correo, sitio web y redes sociales en el catálogo.',
                        'Comparte directamente desde el menú de compartir de tu teléfono.',
                    ],
                },
            },
            {
                title: { en: 'Your data, on your phone', es: 'Tus datos, en tu teléfono' },
                items: {
                    en: [
                        'Works offline and stores everything on your device.',
                        'No accounts and no ads.',
                        'Back up to a single file and restore it, even on another phone.',
                    ],
                    es: [
                        'Funciona sin conexión y guarda todo en tu dispositivo.',
                        'Sin cuentas y sin anuncios.',
                        'Haz una copia en un solo archivo y restáurala, incluso en otro teléfono.',
                    ],
                },
            },
            {
                title: { en: 'Free and Pro', es: 'Gratis y Pro' },
                items: {
                    en: [
                        'Free: 1 catalog with up to 25 products and 5 PDF exports a month, with a watermark.',
                        'Pro: unlimited catalogs, products and exports without a watermark, plus Word, PowerPoint and background removal.',
                        'Pro is available monthly, yearly or as a one-time lifetime purchase.',
                    ],
                    es: [
                        'Gratis: 1 catálogo con hasta 25 productos y 5 exportaciones en PDF al mes, con marca de agua.',
                        'Pro: catálogos, productos y exportaciones ilimitados sin marca de agua, además de Word, PowerPoint y quitar fondos.',
                        'Pro está disponible por mes, por año o con una compra única de por vida.',
                    ],
                },
            },
        ],
        outro: {
            en: 'Also: light and dark themes, in English or Spanish, on iPhone, iPad and Android.',
            es: 'Además: temas claro y oscuro, en inglés o español, en iPhone, iPad y Android.',
        },
        videos: [
            { id: 'F7zbjiq0z_c', type: 'short', lang: 'en', title: { en: 'TheCatalog short', es: 'Short de TheCatalog' } },
            { id: 'qPNfVoopsNA', type: 'short', lang: 'es', title: { en: 'TheCatalog short', es: 'Short de TheCatalog' } },
        ],
    },
    {
        id: 'mifacweb',
        name: 'MifacWeb',
        tagline: {
            en: 'Sales, inventory and point of sale',
            es: 'Ventas, inventario y punto de venta',
        },
        logo: '/images/mifacweb.svg',
        intro: {
            en: 'MifacWeb is a sales and inventory system with a point of sale, built for small businesses that need to get up and running quickly. It runs in the browser, on one computer or across several stations, and keeps the owner informed by email about what happens in the shop.',
            es: 'MifacWeb es un sistema de ventas e inventario con punto de venta, creado para pequeños negocios que necesitan ponerse en marcha rápidamente. Funciona en el navegador, en un solo equipo o en varias estaciones, y mantiene informado al dueño por correo sobre lo que ocurre en la tienda.',
        },
        sections: [
            {
                title: { en: 'Sell and control stock', es: 'Vende y controla el inventario' },
                items: {
                    en: [
                        'Point of sale for fast checkout at the counter.',
                        'Sales and inventory in one place, so stock follows every sale.',
                        'Quick to set up and learn, made for small teams.',
                    ],
                    es: [
                        'Punto de venta para cobrar rápido en el mostrador.',
                        'Ventas e inventario en un solo lugar, para que el inventario se actualice con cada venta.',
                        'Rápido de configurar y de aprender, pensado para equipos pequeños.',
                    ],
                },
            },
            {
                title: {
                    en: 'Email alerts for key events',
                    es: 'Alertas por correo de eventos clave',
                },
                items: {
                    en: [
                        'First sale of the day.',
                        'Closing of the day.',
                        'Movements in the cash register.',
                        'Login audit, and other events.',
                    ],
                    es: [
                        'Primera venta del día.',
                        'Cierre del día.',
                        'Movimientos en la caja registradora.',
                        'Auditoría de inicios de sesión y otros eventos.',
                    ],
                },
            },
            {
                title: { en: 'Install it your way', es: 'Instálalo a tu manera' },
                items: {
                    en: [
                        'Locally on a Windows or Linux computer.',
                        'Work directly on the server PC, or connect several stations over Wi-Fi.',
                        'Or deploy it to a Windows or Linux VPS.',
                    ],
                    es: [
                        'De forma local en un equipo con Windows o Linux.',
                        'Trabaja directamente en el PC servidor, o conecta varias estaciones por Wi-Fi.',
                        'O despliégalo en un VPS con Windows o Linux.',
                    ],
                },
            },
            {
                title: { en: 'Built with', es: 'Construido con' },
                items: {
                    en: [
                        '.NET 10',
                        'ASP.NET Core and Blazor',
                        'MudBlazor',
                        'EF Core with SQLite',
                    ],
                    es: [
                        '.NET 10',
                        'ASP.NET Core y Blazor',
                        'MudBlazor',
                        'EF Core con SQLite',
                    ],
                },
            },
        ],
        demo: {
            url: 'https://demo.mifac.tech/',
            user: 'publicdemo@belvicto.com',
            password: 'publicdemo2026',
        },
    },
];
