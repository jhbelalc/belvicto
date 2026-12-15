// Add a new game by appending an object to this array.
// Games are deployed outside this app, as static folders under /games/<id>/ on the server,
// so `url` and `icon` point at the live site.
// Text fields (tagline, intro, facts) are { en, es } objects.

export const GAMES = [
    {
        id: 'wasp',
        name: 'Wasp',
        tagline: {
            en: 'Arcade climber for phone and desktop',
            es: 'Juego arcade de escalada para móvil y escritorio',
        },
        url: 'https://www.belvicto.com/games/wasp/',
        icon: 'https://www.belvicto.com/games/wasp/icon-192.png',
        storeUrl: 'https://apps.apple.com/us/app/wasp-escape-the-shower/id6836850966',
        // Not on Google Play yet: shows the early tester popup. Replace with `playUrl` once published.
        playTesterEmail: 'belvictodeveloper@gmail.com',
        intro: {
            en: 'Help a small wasp climb 33 steps up a wet window pane. Raindrops slide down and bubbles drift across the glass: pick your lane, keep moving and do not get hit.',
            es: 'Ayuda a una pequeña avispa a subir 33 escalones por un vidrio de ventana mojado. Las gotas de lluvia resbalan y las burbujas flotan por el cristal: elige tu carril, no dejes de moverte y evita que te golpeen.',
        },
        facts: {
            en: [
                'Tap or click left, center or right to choose your lane.',
                '6 levels of drops and bubbles to dodge.',
                'Plays in the browser, nothing to install.',
            ],
            es: [
                'Toca o haz clic a la izquierda, al centro o a la derecha para elegir tu carril.',
                '6 niveles de gotas y burbujas que esquivar.',
                'Se juega en el navegador, sin instalar nada.',
            ],
        },
    },
    {
        id: 'labyrinth',
        name: 'Labyrinth',
        tagline: {
            en: '3D memory maze',
            es: 'Laberinto de memoria en 3D',
        },
        url: 'https://www.belvicto.com/games/labyrinth/',
        icon: '/images/labyrinth.svg',
        storeUrl: 'https://apps.apple.com/us/app/labyrinth-memory-maze/id6839039313',
        // Not on Google Play yet: shows the early tester popup. Replace with `playUrl` once published.
        playTesterEmail: 'belvictodeveloper@gmail.com',
        intro: {
            en: 'Take a quick look at the way out, then find it from memory. Labyrinth shows you the maze from above with the escape route marked, then drops you inside it in 3D. Walk the corridors and retrace the path: you get just enough time to leave, or you lose.',
            es: 'Echa un vistazo rápido a la salida y luego encuéntrala de memoria. Labyrinth te muestra el laberinto desde arriba con la ruta de escape marcada y después te lleva dentro en 3D. Recorre los pasillos y repite el camino: tienes el tiempo justo para salir, o pierdes.',
        },
        facts: {
            en: [
                'Study the maze from above while the way out is shown.',
                'Then walk it in first-person 3D, with only your memory to guide you.',
                'Find the exit before the time runs out.',
            ],
            es: [
                'Estudia el laberinto desde arriba mientras se muestra la salida.',
                'Luego recórrelo en 3D en primera persona, guiándote solo con tu memoria.',
                'Encuentra la salida antes de que se acabe el tiempo.',
            ],
        },
    },
];
