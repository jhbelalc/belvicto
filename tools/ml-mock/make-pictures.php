<?php
// Generates the 3 mock product photos used by the Mercado Libre import tests (CLI only).
// Usage: php -d extension=gd tools/ml-mock/make-pictures.php
if (PHP_SAPI !== 'cli') {
    exit(1);
}
$dir = __DIR__ . '/pictures';
@mkdir($dir, 0755, true);
$files = ['D_NQ_NP_mock1-MCO000-O.jpg' => [30, 40, 60], 'D_NQ_NP_mock2-MCO000-O.jpg' => [90, 60, 30], 'D_NQ_NP_mock3-MCO000-O.jpg' => [40, 90, 70]];
$i = 0;
foreach ($files as $name => [$r, $g, $b]) {
    $i++;
    $im = imagecreatetruecolor(1000, 1000);
    imagefill($im, 0, 0, imagecolorallocate($im, $r, $g, $b));
    $face = imagecolorallocate($im, 235, 235, 235);
    imagefilledellipse($im, 500, 500, 640, 640, $face);
    imagefilledellipse($im, 500, 500, 560, 560, imagecolorallocate($im, 20, 20, 24));
    $hand = imagecolorallocate($im, 220, 220, 220);
    imagesetthickness($im, 14);
    imageline($im, 500, 500, 500 + 160 * $i, 500 - 120, $hand);
    imageline($im, 500, 500, 500, 280, $hand);
    imagestring($im, 5, 20, 20, "MOCK photo $i", $face);
    imagejpeg($im, "$dir/$name", 60);
    imagedestroy($im);
    echo "$name " . filesize("$dir/$name") . " bytes\n";
}
