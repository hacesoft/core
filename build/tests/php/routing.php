<?php
declare(strict_types=1);
// 2026-12-16 / 0.31.7: validace odpovědi směrovací služby. Předpony a pole, o objekt, s text.
require __DIR__.'/../../../src/lib/Service/MapService.php';

use OCA\HcSharedAppCore\Service\MapService;

$aResponse = ['length' => 2100, 'duration' => 900, 'geometry' => [
    'type' => 'Feature',
    'geometry' => ['type' => 'LineString', 'coordinates' => [[16.6, 49.2], [16.61, 49.201]]],
]];
$aResult = MapService::validateRouteResult($aResponse);
if ($aResult !== ['points' => [['lat'=>49.2,'lon'=>16.6], ['lat'=>49.201,'lon'=>16.61]], 'length'=>2100, 'duration'=>900]) {
    throw new RuntimeException('Unexpected normalization');
}
foreach ([[], [[16.6,49.2]], [[181,49], [16,49]], [[16,91], [16,49]], [['16',49], [16,49]]] as $aInvalid) {
    $aBad = $aResponse;
    $aBad['geometry']['geometry']['coordinates'] = $aInvalid;
    try {
        MapService::validateRouteResult($aBad);
    } catch (RuntimeException) {
        continue;
    }
    throw new RuntimeException('Invalid geometry accepted');
}
foreach (['length', 'duration'] as $sField) {
    $aBad = $aResponse;
    $aBad[$sField] = -1;
    try {
        MapService::validateRouteResult($aBad);
    } catch (RuntimeException) {
        continue;
    }
    throw new RuntimeException('Invalid summary accepted');
}
echo "PASS: route response validation\n";
