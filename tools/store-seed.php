<?php
// Dev seed: sample products + placeholder images for both stores.
// Usage (STORE_CONFIG must point at the dev config, GD/pdo_sqlite enabled):
//   php tools/store-seed.php [--reset]
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
define('STORE_ENTRY', true);
require __DIR__ . '/../public/api/store/_bootstrap.php';

$reset = in_array('--reset', $argv, true);
$pdo = store_db();

$existing = (int) $pdo->query('SELECT COUNT(*) FROM products')->fetchColumn();
if ($existing > 0 && !$reset) {
    fwrite(STDERR, "Products already exist ($existing). Use --reset to wipe and reseed.\n");
    exit(1);
}
if ($reset) {
    foreach ($pdo->query('SELECT file FROM product_images')->fetchAll(PDO::FETCH_COLUMN) as $f) {
        store_delete_image_files($f);
    }
    foreach ($pdo->query('SELECT hero_file FROM store_settings WHERE hero_file IS NOT NULL')->fetchAll(PDO::FETCH_COLUMN) as $f) {
        store_delete_image_files($f);
    }
    $pdo->exec('DELETE FROM products'); // images cascade
    $pdo->exec("UPDATE store_settings SET title = '', tagline = '', hero_file = NULL, ml_store_url = ''");
}

// Placeholder: vertical gradient plus the name, drawn small and scaled up
// (built-in GD fonts are tiny and need no font files).
function seed_image(string $label, int $w, int $h, array $c1, array $c2): string
{
    $im = imagecreatetruecolor($w, $h);
    for ($y = 0; $y < $h; $y++) {
        $t = $y / max(1, $h - 1);
        $col = imagecolorallocate($im,
            (int) ($c1[0] + ($c2[0] - $c1[0]) * $t),
            (int) ($c1[1] + ($c2[1] - $c1[1]) * $t),
            (int) ($c1[2] + ($c2[2] - $c1[2]) * $t));
        imageline($im, 0, $y, $w, $y, $col);
    }
    $text = strtoupper(str_replace('-', ' ', store_slugify($label)));
    $scale = max(2, (int) round($w / 160));
    $tw = strlen($text) * 9 + 8;
    $small = imagecreatetruecolor($tw, 24);
    imagealphablending($small, false);
    imagefill($small, 0, 0, imagecolorallocatealpha($small, 0, 0, 0, 127));
    imagesavealpha($small, true);
    imagestring($small, 5, 4, 4, $text, imagecolorallocate($small, 255, 255, 255));
    $dw = min($w - 40, $tw * $scale);
    $dh = (int) (24 * $dw / $tw);
    imagealphablending($im, true);
    imagecopyresampled($im, $small, (int) (($w - $dw) / 2), (int) (($h - $dh) / 2), 0, 0, $dw, $dh, $tw, 24);
    $tmp = tempnam(sys_get_temp_dir(), 'seed');
    imagejpeg($im, $tmp, 88);
    imagedestroy($im);
    imagedestroy($small);
    return $tmp;
}

function seed_attach(PDO $pdo, int $productId, string $label, array $palette): void
{
    $sizes = [[1200, 1200], [1600, 1000], [900, 1400]];
    $n = 2 + ($productId % 2); // 2 or 3 images
    for ($i = 0; $i < $n; $i++) {
        [$w, $h] = $sizes[$i];
        $shade = [$palette[0], [max(0, $palette[1][0] - 25 * $i), max(0, $palette[1][1] - 25 * $i), max(0, $palette[1][2] - 25 * $i)]];
        $tmp = seed_image($label . ($i ? ' ' . ($i + 1) : ''), $w, $h, $shade[0], $shade[1]);
        $img = store_ingest_image($tmp);
        unlink($tmp);
        $img['alt'] = $label;
        store_add_product_image($pdo, $productId, $img);
    }
}

$ml = 'https://articulo.mercadolibre.com.co/MCO-000000000-ejemplo';
$motor = [
    ['Aceite sintético 5W-30 4 L', 'Belvicto Lube', 'Aceites', 'Aceite 100% sintético para motores a gasolina modernos.', 189900, 219900, 24, true, true,
        [['Viscosidad', '5W-30'], ['Volumen', '4 L'], ['Norma API', 'SP'], ['Base', 'Sintético']]],
    ['Aceite mineral 20W-50 1 L', 'Belvicto Lube', 'Aceites', 'Protección económica para motores con kilometraje alto.', 45900, null, 80, false, true,
        [['Viscosidad', '20W-50'], ['Volumen', '1 L'], ['Norma API', 'SL'], ['Base', 'Mineral']]],
    ['Aditivo limpiador de inyectores', 'Motorex Pro', 'Aditivos', 'Limpia inyectores y válvulas, mejora el consumo.', 38500, null, 120, true, true,
        [['Volumen', '355 ml'], ['Combustible', 'Gasolina'], ['Dosis', '1 frasco por tanque']]],
    ['Grasa multipropósito de litio', 'Motorex Pro', 'Grasas', 'Grasa EP para rodamientos, chasis y articulaciones.', 27900, null, 0, false, true,
        [['Presentación', 'Cartucho 400 g'], ['Base', 'Litio'], ['NLGI', '2']]],
    ['Refrigerante largo vida 50/50', 'Belvicto Cool', 'Refrigerantes', 'Listo para usar, protege contra la corrosión y el sobrecalentamiento.', 52900, 59900, 40, false, true,
        [['Volumen', '1 galón'], ['Color', 'Rojo'], ['Mezcla', '50/50 listo para usar']]],
    ['Aceite de transmisión 75W-90', 'Belvicto Lube', 'Aceites', 'Para cajas manuales y diferenciales.', 74900, null, 15, false, false,
        [['Viscosidad', '75W-90'], ['Volumen', '1 L'], ['Norma API', 'GL-5']]],
];
$reloj = [
    ['Reloj automático Atlas 40 mm', 'Atlas', 'Automáticos', 'Movimiento automático con fondo transparente.', 1250000, 1490000, 6, true, true,
        [['Movimiento', 'Automático'], ['Material de la caja', 'Acero inoxidable'], ['Diámetro', '40 mm'], ['Resistencia al agua', '100 m']]],
    ['Reloj de cuarzo Clásico 36 mm', 'Meridian', 'Cuarzo', 'Elegante y ligero para el día a día.', 289000, null, 25, false, true,
        [['Movimiento', 'Cuarzo'], ['Material de la caja', 'Acero inoxidable'], ['Diámetro', '36 mm'], ['Resistencia al agua', '50 m']]],
    ['Cronógrafo Sport 44 mm', 'Meridian', 'Cronógrafos', 'Cronógrafo con bisel de tachymeter y correa de silicona.', 459000, 520000, 10, true, true,
        [['Movimiento', 'Cuarzo cronógrafo'], ['Material de la caja', 'Acero y PVD negro'], ['Diámetro', '44 mm'], ['Resistencia al agua', '100 m']]],
    ['Reloj buzo Abisal 300 m', 'Atlas', 'Automáticos', 'Reloj de buceo con corona atornillada y bisel unidireccional.', 1890000, null, 0, false, true,
        [['Movimiento', 'Automático'], ['Material de la caja', 'Acero inoxidable'], ['Diámetro', '42 mm'], ['Resistencia al agua', '300 m']]],
    ['Reloj digital Retro', 'Pixel', 'Digitales', 'Digital con alarma, cronómetro y luz.', 129000, null, 50, false, true,
        [['Movimiento', 'Digital'], ['Material de la caja', 'Resina'], ['Diámetro', '38 mm'], ['Resistencia al agua', '30 m']]],
    ['Reloj dress oro rosa 38 mm', 'Meridian', 'Cuarzo', 'Caja chapada en oro rosa con correa de cuero.', 340000, null, 8, false, false,
        [['Movimiento', 'Cuarzo'], ['Material de la caja', 'Acero chapado'], ['Diámetro', '38 mm'], ['Resistencia al agua', '30 m']]],
];

$palettes = [
    'motor' => [[[200, 90, 20], [40, 20, 10]], [[30, 90, 160], [10, 25, 50]], [[40, 130, 70], [10, 40, 25]]],
    'reloj' => [[[60, 60, 80], [15, 15, 25]], [[160, 120, 40], [45, 30, 10]], [[110, 40, 90], [30, 10, 30]]],
];

foreach (['motor' => $motor, 'reloj' => $reloj] as $store => $list) {
    foreach ($list as $i => [$name, $brand, $cat, $short, $price, $cmp, $stock, $featured, $active, $specs]) {
        $p = store_save_product($pdo, [
            'store' => $store,
            'name' => $name,
            'brand' => $brand,
            'category' => $cat,
            'short_description' => $short,
            'description' => $short . "\n\nProducto de ejemplo para pruebas del catálogo. Reemplázalo con tus datos reales desde el panel de administración.",
            'price' => $price,
            'compare_at_price' => $cmp,
            'stock' => $stock,
            'sku' => strtoupper(substr($store, 0, 3)) . '-' . str_pad((string) ($i + 1), 3, '0', STR_PAD_LEFT),
            'ml_url' => $ml,
            'specs' => array_map(fn($s) => ['label' => $s[0], 'value' => $s[1]], $specs),
            'featured' => $featured,
            'active' => $active,
            'sort_order' => $i,
        ], null);
        seed_attach($pdo, $p['id'], $name, $palettes[$store][$i % 3]);
        echo "[$store] {$p['slug']}\n";
    }
}

$titles = [
    'motor' => ['Belvicto Motor', 'Aceites, aditivos y todo para el cuidado de tu motor.'],
    'reloj' => ['Belvicto Relojes', 'Relojes automáticos, de cuarzo y cronógrafos para cada ocasión.'],
];
$heroPalette = ['motor' => [[230, 110, 20], [20, 20, 30]], 'reloj' => [[70, 90, 140], [10, 10, 20]]];
foreach ($titles as $store => [$title, $tagline]) {
    $old = $pdo->query("SELECT hero_file FROM store_settings WHERE store = '$store'")->fetchColumn();
    store_delete_image_files($old ?: null);
    $tmp = seed_image($title, 1920, 800, $heroPalette[$store][0], $heroPalette[$store][1]);
    $hero = store_ingest_image($tmp);
    unlink($tmp);
    $pdo->prepare('UPDATE store_settings SET title = ?, tagline = ?, hero_file = ?, ml_store_url = ?, updated_at = ? WHERE store = ?')
        ->execute([$title, $tagline, $hero['file'], 'https://listado.mercadolibre.com.co/belvicto', store_now(), $store]);
}
echo "Seed done.\n";
