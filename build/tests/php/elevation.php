<?php
declare(strict_types=1);
// 2026-12-06 / 0.31.6: test validace výškového modelu bez sítě.
// Předpony a pole, o objekt, b boolean; výsledek PASS nebo výjimka.
require __DIR__.'/../../../src/lib/Service/MapService.php';
use OCA\HcSharedAppCore\Service\MapService;
/** Ověří tvrzení, při neúspěchu ukončí test. */
function check(bool $bOk): void {if (!$bOk) throw new RuntimeException('Assertion failed');}
/** Očekává odmítnutí neplatných dat. */
function reject(callable $fnTest): void {try {$fnTest();} catch (InvalidArgumentException|RuntimeException) {return;} throw new RuntimeException('Invalid data accepted');}
$aPositions=[[50.0,15.0],[50.1,15.1]];
$aResponse=['items'=>[['elevation'=>123.4,'position'=>['lat'=>50,'lon'=>15]],['elevation'=>-2,'position'=>['lat'=>50.1,'lon'=>15.1]]]];
check(MapService::validateElevationPositions($aPositions)===$aPositions);
check(MapService::validateElevationResult($aPositions,$aResponse)===[123.4,-2]);
foreach ([[],[[91,0]],[[0,181]],[['0',1]],array_fill(0,129,[1,1]),[[NAN,0]]] as $aBad) reject(fn()=>MapService::validateElevationPositions($aBad));
foreach ([-100000,null,'123',NAN] as $nBad) {$oBad=$aResponse;$oBad['items'][0]['elevation']=$nBad;reject(fn()=>MapService::validateElevationResult($aPositions,$oBad));}
reject(fn()=>MapService::validateElevationResult($aPositions,['items'=>array_reverse($aResponse['items'])]));
reject(fn()=>MapService::validateElevationResult($aPositions,['items'=>[$aResponse['items'][0]]]));
echo "PASS: elevation request/response validation\n";
