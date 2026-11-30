<?php

declare(strict_types=1);

/** 0.19.1 — Exercise bounded reads with the real service and temporary local streams. */
namespace OCP\Http\Client {
    interface IResponse {
        public function getBody();
        public function getStatusCode(): int;
        public function getHeader(string $sKey): string;
        public function getHeaders(): array;
    }
}

namespace {
    use OCA\HcSharedAppCore\Service\MapService;
    use OCP\Http\Client\IResponse;

    require (getenv('HC_CORE_TEST_SOURCE') ?: __DIR__ . '/../../../src') . '/lib/Service/MapService.php';

    function response($rStream, string $sLength = ''): IResponse {
        return new class ($rStream, $sLength) implements IResponse {
            public function __construct(private $rStream, private string $sLength) {}
            public function getBody() { return $this->rStream; }
            public function getStatusCode(): int { return 200; }
            public function getHeader(string $sKey): string { return $sKey === 'Content-Length' ? $this->sLength : ''; }
            public function getHeaders(): array { return []; }
        };
    }

    $oClass = new ReflectionClass(MapService::class);
    $oService = $oClass->newInstanceWithoutConstructor();
    $oRead = $oClass->getMethod('readTileBody');
    $rValid = tmpfile();
    fwrite($rValid, 'tile');
    rewind($rValid);
    if ($oRead->invoke($oService, response($rValid, '4'), true) !== 'tile' || is_resource($rValid)) {
        throw new RuntimeException('A valid tile stream should be returned and closed.');
    }
    foreach (['', '4194305'] as $sLength) {
        $rLarge = tmpfile();
        if (!ftruncate($rLarge, 4194305)) throw new RuntimeException('Cannot prepare limit boundary.');
        try {
            $oRead->invoke($oService, response($rLarge, $sLength), true);
            throw new LogicException('The response limit was not enforced.');
        } catch (RuntimeException $oError) {
            if (is_resource($rLarge)) throw new LogicException('A rejected stream must be closed.');
        }
    }
    $rUnused = tmpfile();
    if ($oRead->invoke($oService, response($rUnused), false) !== '' || is_resource($rUnused)) {
        throw new LogicException('A status-only response should be closed without reading the body.');
    }
    echo "PASS: bounded map input and stream cleanup\n";
}
