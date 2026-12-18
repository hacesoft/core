<?php
/* 2026-12-16 / 0.31.7: plánování trasy přes Mapy.com. Předpony o objekt, a pole, s text, n číslo, m smíšený typ, b příznak. */

declare(strict_types=1);

namespace OCA\HcSharedAppCore\Service;

use OCA\HcSharedAppCore\AppInfo\Application;
use OCP\Files\IAppData;
use OCP\Http\Client\IClientService;
use OCP\Http\Client\IResponse;
use OCP\ICache;
use OCP\ICacheFactory;
use OCP\IConfig;
use OCP\Lock\ILockingProvider;
use OCP\Security\ICrypto;

final class MapService {
    private const DEFAULT_BROWSER_TTL = 604800;
    private const DEFAULT_TILE_TTL = 31536000;
    private const DEFAULT_MAX_CACHE_BYTES = 536870912;
    private const MAX_CACHE_BYTES = 5368709120;
    // Qualified on the target NAS with rapid pan/zoom on a large viewport.
    private const DEFAULT_TILE_REQUESTS_PER_MINUTE = 10000;
    private const DEFAULT_EXTERNAL_REQUESTS_PER_MINUTE = 5000;

    private readonly ICache $runtimeCache;

    // 0.19.1 — Limits for upstream responses and per-account cache misses.
    private const MAX_TILE_BYTES = 4194304;
    private const MAX_TILE_DIMENSION = 1024;
    private const USER_UPSTREAM_REQUESTS_PER_MINUTE = 600;

    public function __construct(
        private readonly IAppData $appData,
        private readonly IClientService $clientService,
        private readonly IConfig $config,
        ICacheFactory $cacheFactory,
        private readonly ILockingProvider $lockingProvider,
        private readonly ICrypto $crypto,
        private readonly MapProviderRegistry $providers,
        private readonly MapTileStore $tileStore,
    ) {
        // Nextcloud resolves this to Redis when memcache.distributed is configured.
        // Only short-lived counters live here; tile payloads use the shared filesystem store.
        $this->runtimeCache = $cacheFactory->createDistributed(Application::APP_ID . ':maps');
    }

    public function providers(): array {
        $result = [];
        foreach ($this->providers->list() as $provider) {
            $id = (string)$provider['id'];
            $provider['enabled'] = $this->isProviderEnabled($id);
            $provider['configured'] = !$provider['requiresApiKey'] || $this->activeKey($id) !== null;
            $result[] = $provider;
        }
        return $result;
    }

    public function tile(string $provider, string $mapset, int $tileSize, int $z, int $x, int $y, string $sUid): array {
        $this->providers->validateTile($provider, $mapset, $tileSize, $z, $x, $y);
        $allowed = $this->config->getAppValue(Application::APP_ID, "maps:provider:$provider:allowed-mapsets-v2", '__legacy__');
        if ($allowed === '__legacy__') {
            $allowed = $this->config->getAppValue(Application::APP_ID, "maps:provider:$provider:allowed-mapsets", '*');
            if ($allowed === '') $allowed = '*'; // Previous releases interpreted an empty list as unrestricted.
        }
        if ($allowed !== '*' && !in_array($mapset, explode(',', $allowed), true)) throw new \InvalidArgumentException('This mapset is disabled by the administrator.');
        if (!$this->isProviderEnabled($provider)) throw new \RuntimeException('The map provider is temporarily disabled.');
        $cacheKey = sprintf('maps:tile:%s:%s:%d:%d:%d:%d', $provider, $mapset, $tileSize, $z, $x, $y);
        $hash = hash('sha256', $cacheKey);
        $this->increment('requests');
        $cached = $this->tileStore->get($hash);
        if ($cached !== null && $cached['freshUntil'] > time()) {
            $this->increment('hits');
            return $this->tileResult($cached, 'hit', $provider, $mapset, $z, $x, $y);
        }
        $this->increment('misses');
        try {
            return $this->tileStore->withTile($hash, function () use ($hash, $provider, $mapset, $tileSize, $z, $x, $y, $sUid): array {
                $entry = $this->tileStore->get($hash);
                if ($entry !== null && $entry['freshUntil'] > time()) {
                    $this->increment('misses', -1); $this->increment('hits'); $this->increment('deduplicated');
                    return $this->tileResult($entry, 'deduplicated', $provider, $mapset, $z, $x, $y);
                }
                // Read-only lazy legacy migration. Existing cache is not deleted on upgrade.
                if ($entry === null && !$this->legacyDisabled()) {
                    $entry = $this->readLegacy($hash, $provider);
                    if ($entry !== null) {
                        $this->tryStore($hash, $entry);
                        if ($entry['freshUntil'] > time()) { $this->increment('misses', -1); $this->increment('hits'); return $this->tileResult($entry, 'legacy-hit', $provider, $mapset, $z, $x, $y); }
                    }
                }
                try {
                    $this->consumeRate('account', self::USER_UPSTREAM_REQUESTS_PER_MINUTE, $sUid);
                    $this->consumeRate('tile', (int)$this->config->getAppValue(Application::APP_ID, 'maps:tile-rpm', (string)self::DEFAULT_TILE_REQUESTS_PER_MINUTE));
                    $this->consumeRate('external', (int)$this->config->getAppValue(Application::APP_ID, 'maps:external-rpm', (string)self::DEFAULT_EXTERNAL_REQUESTS_PER_MINUTE));
                    $url = $this->providers->tileUrl($provider, $mapset, $tileSize, $z, $x, $y, $this->activeKey($provider));
                    $headers = ['Accept' => 'image/png,image/jpeg,image/webp', 'User-Agent' => 'HC-Shared-App-Core/' . Application::VERSION . ' (+https://github.com/hacesoft/core)'];
                    if (!empty($entry['etag'])) $headers['If-None-Match'] = $entry['etag'];
                    if (!empty($entry['lastModified'])) $headers['If-Modified-Since'] = $entry['lastModified'];
                    $this->increment('external');
                    $response = $this->clientService->newClient()->get($url, ['timeout' => 12, 'connect_timeout' => 5, 'allow_redirects' => false, 'http_errors' => false, 'stream' => true, 'read_timeout' => 5, 'headers' => $headers]);
                    $status = $response->getStatusCode();
                    $sBody = $this->readTileBody($response, $status >= 200 && $status < 300);
                    if ($status === 304 && $entry !== null) {
                        $next = $entry;
                        $this->increment('revalidated');
                    } else {
                        $content = $sBody;
                        $mime = $this->imageMime($content);
                        if ($status < 200 || $status >= 300 || $mime === null) throw new \RuntimeException('The provider returned an invalid tile response.');
                        $next = ['content' => $content, 'mime' => $mime, 'provider' => $provider];
                    }
                    $control = (string)$response->getHeader('Cache-Control');
                    $expires = (string)$response->getHeader('Expires');
                    if ($status === 304 && $control === '' && $expires === '') $control = (string)($entry['cacheControl'] ?? 'no-cache');
                    $policy = MapCachePolicy::fromHeaders($control, $expires, (string)$response->getHeader('Age'), $this->tileTtl());
                    $next['storedAt'] = time(); $next['freshUntil'] = time() + $policy['ttl'];
                    $next['cacheControl'] = $control;
                    $next['etag'] = (string)$response->getHeader('ETag') ?: ($status === 304 ? ($entry['etag'] ?? '') : '');
                    $next['lastModified'] = (string)$response->getHeader('Last-Modified') ?: ($status === 304 ? ($entry['lastModified'] ?? '') : '');
                    $next['allowStale'] = $policy['allowStale'];
                    $this->increment('externalSuccess');
                    if ($policy['store']) $this->tryStore($hash, $next);
                    else { $this->tileStore->remove($hash); $next['freshUntil'] = time(); }
                    return $this->tileResult($next, $status === 304 ? 'revalidated' : 'miss', $provider, $mapset, $z, $x, $y);
                } catch (\Throwable $exception) {
                    $this->increment('errors');
                    $reason = $exception instanceof MapRequestException ? $exception->reason : 'provider_unavailable';
                    $this->increment($reason);
                    $this->rememberError($reason);
                    if ($entry !== null && ($entry['allowStale'] ?? false) && time() < $entry['freshUntil'] + 86400) {
                        $this->increment('fallbacks');
                        return $this->tileResult($entry, 'stale', $provider, $mapset, $z, $x, $y);
                    }
                    // Never expose a client exception containing an API key / request URL.
                    if ($exception instanceof MapRequestException) throw $exception;
                    throw new MapRequestException('provider_unavailable', 503, 5);
                }
            });
        } catch (\Throwable $exception) {
            if ($cached !== null && ($cached['allowStale'] ?? false) && time() < $cached['freshUntil'] + 86400) { $this->increment('fallbacks'); return $this->tileResult($cached, 'stale', $provider, $mapset, $z, $x, $y); }
            throw $exception;
        }
    }

    /** 2026-12-06 / 0.31.6: výškový model Mapy.com. Předpony: a pole, s řetězec,
     * n číslo, o objekt. Vstup: 1–128 dvojic [lat, lon], identita účtu.
     * Výstup: výšky v metrech ve stejném pořadí; neúplná odpověď je chyba.
     * I/O pouze na pevně určený HTTPS endpoint; klíč zůstává na serveru. */
    public function elevation(array $aPositions, string $sUid): array {
        $aPositions = self::validateElevationPositions($aPositions);
        $sKey = $this->activeKey('mapy');
        if (!$this->isProviderEnabled('mapy') || $sKey === null) {
            throw new MapRequestException('elevation_unavailable', 503, 5);
        }
        $this->consumeRate('elevation-account', 80, $sUid);
        $this->consumeRate('elevation', 300);
        $this->consumeRate('external', (int)$this->config->getAppValue(Application::APP_ID, 'maps:external-rpm', (string)self::DEFAULT_EXTERNAL_REQUESTS_PER_MINUTE));
        $aPairs = array_map(static fn(array $aPoint): string => number_format($aPoint[1], 7, '.', '') . ',' . number_format($aPoint[0], 7, '.', ''), $aPositions);
        try {
            $oResponse = $this->clientService->newClient()->get('https://api.mapy.com/v1/elevation?positions=' . rawurlencode(implode(';', $aPairs)), [
                'timeout' => 12, 'connect_timeout' => 5, 'read_timeout' => 5, 'stream' => true,
                'allow_redirects' => false, 'http_errors' => false,
                'headers' => ['Accept' => 'application/json', 'X-Mapy-Api-Key' => $sKey],
            ]);
            $nStatus = $oResponse->getStatusCode();
            $sBody = $this->readTileBody($oResponse, $nStatus === 200);
            if ($nStatus === 429) throw new MapRequestException('elevation_rate_limit', 429, 60);
            if ($nStatus !== 200 || strlen($sBody) > 65536) throw new \RuntimeException('Invalid elevation response');
            return self::validateElevationResult($aPositions, json_decode($sBody, true, 16, JSON_THROW_ON_ERROR));
        } catch (MapRequestException $oError) {
            throw $oError;
        } catch (\Throwable) {
            throw new MapRequestException('elevation_unavailable', 503, 5);
        }
    }

    /** 2026-12-06 / 0.31.6: kontrola počtu, typu a rozsahu souřadnic; bez I/O. */
    public static function validateElevationPositions(array $aPositions): array {
        if (!array_is_list($aPositions) || count($aPositions) < 1 || count($aPositions) > 128) throw new \InvalidArgumentException('Invalid elevation positions');
        foreach ($aPositions as $aPoint) {
            if (!is_array($aPoint) || !array_is_list($aPoint) || count($aPoint) !== 2) throw new \InvalidArgumentException('Invalid elevation positions');
            foreach ($aPoint as $nIndex => $nValue) {
                if ((!is_int($nValue) && !is_float($nValue)) || !is_finite((float)$nValue) || abs($nValue) > ($nIndex === 0 ? 90 : 180)) throw new \InvalidArgumentException('Invalid elevation positions');
            }
        }
        return $aPositions;
    }

    /** 2026-12-06 / 0.31.6: ověří úplnost, pořadí a rozsah výšek; bez I/O.
     * Sentinel poskytovatele -100000 ani jiné neplatné hodnoty nejsou výškou. */
    public static function validateElevationResult(array $aPositions, mixed $oData): array {
        $aItems = is_array($oData) ? ($oData['items'] ?? null) : null;
        if (!is_array($aItems) || !array_is_list($aItems) || count($aItems) !== count($aPositions)) throw new \RuntimeException('Incomplete elevation response');
        $aHeights = [];
        foreach ($aItems as $nIndex => $oItem) {
            $nHeight = $oItem['elevation'] ?? null;
            $nLat = $oItem['position']['lat'] ?? null;
            $nLon = $oItem['position']['lon'] ?? null;
            if ((!is_int($nHeight) && !is_float($nHeight)) || !is_finite((float)$nHeight) || $nHeight < -12000 || $nHeight > 10000 || !is_numeric($nLat) || !is_numeric($nLon) || !is_finite((float)$nLat) || !is_finite((float)$nLon) || abs((float)$nLat - $aPositions[$nIndex][0]) > 0.000001 || abs((float)$nLon - $aPositions[$nIndex][1]) > 0.000001) throw new \RuntimeException('Invalid elevation response');
            $aHeights[] = $nHeight;
        }
        return $aHeights;
    }

    //** -------------------------------------------------------------------
    /** Pro body [lat, lon], způsob dopravy a účet vyžádá geometrii trasy z Mapy.com.
     * Vrátí souřadnice, délku v metrech a dobu v sekundách. Požadavek může čerpat kredity;
     * použije stávající serverový klíč a omezení požadavků.
     */
    public function route(array $aPositions, string $sMode, string $sUid): array {
        if (count($aPositions) < 2 || count($aPositions) > 17) {
            throw new \InvalidArgumentException('Invalid route positions');
        }
        $aPositions = self::validateElevationPositions($aPositions);
        $sType = match ($sMode) {
            'walking' => 'foot_hiking',
            'bicycling' => 'bike_road',
            'driving' => 'car_fast',
            default => throw new \InvalidArgumentException('Invalid travel mode'),
        };
        $sKey = $this->activeKey('mapy');
        if (!$this->isProviderEnabled('mapy') || $sKey === null) {
            throw new MapRequestException('routing_unavailable', 503, 5);
        }
        $this->consumeRate('routing-account', 10, $sUid);
        $this->consumeRate('routing', 60);
        $this->consumeRate('external', (int)$this->config->getAppValue(Application::APP_ID, 'maps:external-rpm', (string)self::DEFAULT_EXTERNAL_REQUESTS_PER_MINUTE));
        $aPairs = array_map(static fn(array $aPoint): string =>
            number_format($aPoint[1], 7, '.', '') . ',' . number_format($aPoint[0], 7, '.', ''), $aPositions);
        $aQuery = [
            'start' => $aPairs[0],
            'end' => $aPairs[count($aPairs)-1],
            'routeType' => $sType,
            'format' => 'geojson',
        ];
        if (count($aPairs) > 2) {
            $aQuery['waypoints'] = implode(';', array_slice($aPairs, 1, -1));
        }
        try {
            $oResponse = $this->clientService->newClient()->get('https://api.mapy.com/v1/routing/route?' . http_build_query($aQuery, '', '&', PHP_QUERY_RFC3986), [
                'timeout' => 15, 'connect_timeout' => 5, 'read_timeout' => 5, 'stream' => true,
                'allow_redirects' => false, 'http_errors' => false,
                'headers' => ['Accept' => 'application/json', 'X-Mapy-Api-Key' => $sKey],
            ]);
            $nStatus = $oResponse->getStatusCode();
            $sBody = $this->readTileBody($oResponse, $nStatus === 200);
            if ($nStatus === 429) throw new MapRequestException('routing_rate_limit', 429, 60);
            if ($nStatus === 404 || $nStatus === 422) throw new MapRequestException('route_not_found', 422, 0);
            if ($nStatus !== 200) throw new \RuntimeException('Route response failed');
            return self::validateRouteResult(json_decode($sBody, true, 16, JSON_THROW_ON_ERROR));
        } catch (MapRequestException $oError) {
            throw $oError;
        } catch (\Throwable) {
            throw new MapRequestException('routing_unavailable', 503, 5);
        }
    }

    //** -------------------------------------------------------------------
    /** Z odpovědi Mapy.com ověří LineString, rozsah souřadnic a souhrn, vrátí vlastní formát.
     * Nekopíruje další pole poskytovatele ani nemění stav služby.
     */
    public static function validateRouteResult(mixed $mData): array {
        if (!is_array($mData)) throw new \RuntimeException('Invalid route response');
        $oFeature = $mData['geometry'] ?? null;
        $oLine = $oFeature['geometry'] ?? null;
        $aCoordinates = $oLine['coordinates'] ?? null;
        if (($oFeature['type'] ?? null) !== 'Feature' || ($oLine['type'] ?? null) !== 'LineString'
            || !is_array($aCoordinates) || !array_is_list($aCoordinates)
            || count($aCoordinates) < 2 || count($aCoordinates) > 100000) {
            throw new \RuntimeException('Invalid route geometry');
        }
        $aPoints = [];
        foreach ($aCoordinates as $aPoint) {
            if (!is_array($aPoint) || !array_is_list($aPoint) || count($aPoint) !== 2
                || (!is_int($aPoint[0]) && !is_float($aPoint[0])) || (!is_int($aPoint[1]) && !is_float($aPoint[1]))
                || !is_finite((float)$aPoint[0]) || !is_finite((float)$aPoint[1])
                || abs($aPoint[0]) > 180 || abs($aPoint[1]) > 90) {
                throw new \RuntimeException('Invalid route coordinates');
            }
            $aPoints[] = ['lat' => $aPoint[1], 'lon' => $aPoint[0]];
        }
        foreach (['length', 'duration'] as $sField) {
            $nValue = $mData[$sField] ?? null;
            if ((!is_int($nValue) && !is_float($nValue)) || !is_finite((float)$nValue) || $nValue < 0) {
                throw new \RuntimeException('Invalid route summary');
            }
        }
        return ['points' => $aPoints, 'length' => $mData['length'], 'duration' => $mData['duration']];
    }

    /** Read at most the supported image size from Nextcloud's streamed HTTP response. */
    private function readTileBody(IResponse $oResponse, bool $bRead): string {
        $xStream = $oResponse->getBody();
        if (!is_resource($xStream)) {
            if (!$bRead && $xStream === null) return '';
            throw new \RuntimeException('The provider did not return a readable stream.');
        }
        try {
            if (!$bRead) return '';
            $sLength = $oResponse->getHeader('Content-Length');
            if (ctype_digit($sLength) && (float)$sLength > self::MAX_TILE_BYTES) {
                throw new \RuntimeException('Map tile is too large.');
            }
            $sBody = stream_get_contents($xStream, self::MAX_TILE_BYTES + 1);
            if ($sBody === false || strlen($sBody) > self::MAX_TILE_BYTES || !feof($xStream)) {
                throw new \RuntimeException('Map tile is oversized or incomplete.');
            }
            return $sBody;
        } finally {
            fclose($xStream);
        }
    }

    private function imageMime(string $content): ?string {
        if (strlen($content) > self::MAX_TILE_BYTES) return null;
        $info = @getimagesizefromstring($content);
        if ($info === false || $info[0] < 1 || $info[1] < 1
            || $info[0] > self::MAX_TILE_DIMENSION || $info[1] > self::MAX_TILE_DIMENSION) return null;
        $mime = $info['mime'] ?? '';
        return in_array($mime, ['image/png', 'image/jpeg', 'image/webp'], true) ? $mime : null;
    }

    private function tryStore(string $hash, array $entry): void {
        try { if (!$this->tileStore->put($hash, $entry, $this->cacheLimit())) $this->increment('uncached'); }
        catch (\Throwable) { $this->increment('cacheWriteErrors'); $this->rememberError('Cache write failed; valid provider image was served without caching.'); }
    }

    private function rememberError(string $message): void {
        try { $this->runtimeCache->set('last-error-v3', gmdate('c') . ' ' . $message, 86400); } catch (\Throwable) {}
    }

    public function diagnostics(): array {
        $cache = $this->tileStore->statistics($this->cacheLimit());
        $runtime = $this->runtimeStatus();
        $hits = $runtime['available'] ? $this->counter('hits') : null;
        $deduplicated = $runtime['available'] ? $this->counter('deduplicated') : null;
        return [
            'runtimeCache' => $runtime,
            'tileStorage' => 'shared-filesystem-v2',
            'legacyCacheRetained' => !$this->legacyDisabled(),
            'externalSuccess' => $this->counter('externalSuccess'),
            'errors' => $this->counter('errors'),
            'cacheWriteErrors' => $this->counter('cacheWriteErrors'),
            'revalidatedRequests' => $this->counter('revalidated'),
            'requests' => $this->counter('requests'),
            'cacheHits' => $hits,
            'cacheMisses' => $this->counter('misses'),
            'externalRequests' => $this->counter('external'),
            'deduplicatedRequests' => $deduplicated,
            'fallbackResponses' => $this->counter('fallbacks'),
            'savedExternalRequests' => $hits,
            'rateLimitedRequests' => $this->counter('rate_limit_external') + $this->counter('rate_limit_tile'),
            'limiterUnavailableRequests' => $this->counter('limiter_unavailable'),
            'providerErrors' => $this->counter('provider_unavailable'),
            'cacheBytes' => $cache['bytes'],
            'cacheLimitBytes' => $cache['limitBytes'],
            'cacheFreeBytes' => $cache['freeBytes'],
            'cacheUsagePercent' => $cache['usagePercent'],
            'cacheEntryCount' => $cache['entryCount'],
            'cacheOldestStoredAt' => $cache['oldestStoredAt'],
            'cacheNewestStoredAt' => $cache['newestStoredAt'],
            'tileCacheTtlSeconds' => $this->tileTtl(),
            'browserCacheTtlSeconds' => $this->browserTtl(),
            'defaultProvider' => $this->config->getAppValue(Application::APP_ID, 'maps:default-provider', 'osm'),
            'tileRequestsPerMinute' => (int)$this->config->getAppValue(Application::APP_ID, 'maps:tile-rpm', (string)self::DEFAULT_TILE_REQUESTS_PER_MINUTE),
            'externalRequestsPerMinute' => (int)$this->config->getAppValue(Application::APP_ID, 'maps:external-rpm', (string)self::DEFAULT_EXTERNAL_REQUESTS_PER_MINUTE),
            'lastProviderError' => $this->lastError(),
            'providers' => $this->providers(),
        ];
    }

    public function offerKey(string $provider, string $sourceApp, string $key, bool $activate = true): array {
        $definition = $this->providers->get($provider);
        if (!$definition['requiresApiKey']) {
            throw new \InvalidArgumentException('This provider does not use an API key.');
        }
        if (!preg_match('/^hc_[a-z0-9_]{2,60}$/', $sourceApp) || strlen($key) < 8 || strlen($key) > 512) {
            throw new \InvalidArgumentException('Invalid provider key registration.');
        }
        $fingerprint = substr(hash('sha256', $key), 0, 16);
        $active = $this->activeKey($provider);
        if ($active !== null && hash_equals(substr(hash('sha256', $active), 0, 16), $fingerprint)) {
            return $this->keyStatus($provider, 'unchanged');
        }
        $this->validateKey($provider, $key);
        $this->config->setAppValue(Application::APP_ID, "maps:key:$provider:candidate", $this->crypto->encrypt($key));
        $this->config->setAppValue(Application::APP_ID, "maps:key:$provider:candidate-fingerprint", $fingerprint);
        $this->config->setAppValue(Application::APP_ID, "maps:key:$provider:candidate-source", $sourceApp);
        $this->config->setAppValue(Application::APP_ID, "maps:key:$provider:candidate-validated-at", gmdate('c'));
        if ($activate || $active === null) {
            $this->activateCandidate($provider);
            return $this->keyStatus($provider, 'activated');
        }
        return $this->keyStatus($provider, 'validated');
    }

    public function activateCandidate(string $provider): void {
        $candidateEncrypted = $this->config->getAppValue(Application::APP_ID, "maps:key:$provider:candidate", '');
        if ($candidateEncrypted === '') {
            throw new \RuntimeException('No validated candidate key is available.');
        }
        foreach (['candidate' => 'active', 'candidate-fingerprint' => 'active-fingerprint', 'candidate-source' => 'active-source', 'candidate-validated-at' => 'active-validated-at'] as $from => $to) {
            $value = $this->config->getAppValue(Application::APP_ID, "maps:key:$provider:$from", '');
            $this->config->setAppValue(Application::APP_ID, "maps:key:$provider:$to", $value);
        }
    }

    public function setProviderEnabled(string $provider, bool $enabled): array {
        $this->providers->get($provider);
        $this->config->setAppValue(Application::APP_ID, "maps:provider:$provider:enabled", $enabled ? '1' : '0');
        return ['provider' => $provider, 'enabled' => $enabled];
    }

    public function configure(string $defaultProvider, int $cacheLimitBytes, int $tileCacheTtlDays, int $browserCacheTtlDays, int $tileRequestsPerMinute, int $externalRequestsPerMinute, array $allowedMapsets = []): array {
        $this->providers->get($defaultProvider);
        if ($cacheLimitBytes < 104857600 || $cacheLimitBytes > self::MAX_CACHE_BYTES
            || $tileCacheTtlDays < 1 || $tileCacheTtlDays > 3650
            || $browserCacheTtlDays < 1 || $browserCacheTtlDays > 365
            || $tileRequestsPerMinute < 60 || $tileRequestsPerMinute > 10000
            || $externalRequestsPerMinute < 10 || $externalRequestsPerMinute > 5000) {
            throw new \InvalidArgumentException('Map service limits are outside the supported range.');
        }
        $aValidatedMapsets = [];
        foreach ($allowedMapsets as $provider => $mapsets) {
            $definition = $this->providers->get((string)$provider);
            if (!is_array($mapsets) || count($mapsets) > count($definition['mapsets'])) {
                throw new \InvalidArgumentException('Invalid allowed mapsets configuration.');
            }
            foreach ($mapsets as $sMapset) {
                if (!in_array($sMapset, $definition['mapsets'], true)) {
                    throw new \InvalidArgumentException('Invalid allowed mapsets configuration.');
                }
            }
            $aValidatedMapsets[$provider] = implode(',', $mapsets);
        }
        foreach ($aValidatedMapsets as $provider => $sMapsets) {
            $this->config->setAppValue(Application::APP_ID, "maps:provider:$provider:allowed-mapsets-v2", $sMapsets);
        }
        $this->config->setAppValue(Application::APP_ID, 'maps:default-provider', $defaultProvider);
        $this->config->setAppValue(Application::APP_ID, 'maps:cache-limit-bytes', (string)$cacheLimitBytes);
        $this->config->setAppValue(Application::APP_ID, 'maps:tile-ttl-seconds', (string)($tileCacheTtlDays * 86400));
        $this->config->setAppValue(Application::APP_ID, 'maps:browser-ttl-seconds', (string)($browserCacheTtlDays * 86400));
        $this->config->setAppValue(Application::APP_ID, 'maps:tile-rpm', (string)$tileRequestsPerMinute);
        $this->config->setAppValue(Application::APP_ID, 'maps:external-rpm', (string)$externalRequestsPerMinute);
        $this->tileStore->trim($cacheLimitBytes);
        return $this->diagnostics();
    }

    public function clearCache(string $mode, ?string $provider, bool $confirm): array {
        if (!in_array($mode, ['expired', 'provider', 'all'], true)) {
            throw new \InvalidArgumentException('Unsupported cache clear mode.');
        }
        if ($mode === 'provider') {
            if ($provider === null || $provider === '') throw new \InvalidArgumentException('Provider is required for provider cache clear.');
            $this->providers->get($provider);
        }
        if ($mode === 'all' && !$confirm) {
            throw new \InvalidArgumentException('Explicit confirmation is required to clear the complete map cache.');
        }

        // Disable legacy resurrection before any explicit purge. Legacy bytes remain
        // as an upgrade backup and are not included in the v2 cache byte budget.
        $this->config->setAppValue(Application::APP_ID, 'maps:legacy-cache-disabled', '1');
        $cleared = $this->tileStore->clear($mode, $provider);
        if ($mode === 'all') {
            try { $legacy = $this->appData->getFolder('map-tiles'); }
            catch (\OCP\Files\NotFoundException) { $legacy = null; }
            if ($legacy !== null) $legacy->delete();
        }
        return ['mode' => $mode, 'provider' => $provider, ...$cleared, 'cache' => $this->tileStore->statistics($this->cacheLimit())];
    }

    private function validateKey(string $provider, string $key): void {
        $url = $this->providers->tileUrl($provider, 'basic', 256, 0, 0, 0, $key);
        $response = $this->clientService->newClient()->get($url, [
            'timeout' => 10, 'connect_timeout' => 5, 'read_timeout' => 5, 'stream' => true,
            'allow_redirects' => false, 'http_errors' => false, 'headers' => ['Accept' => 'image/png,image/jpeg,image/webp'],
        ]);
        $bSuccess = $response->getStatusCode() >= 200 && $response->getStatusCode() < 300;
        if ($this->imageMime($this->readTileBody($response, $bSuccess)) === null) {
            throw new \RuntimeException('The provider rejected the offered API key.');
        }
    }

    private function activeKey(string $provider): ?string {
        $encrypted = $this->config->getAppValue(Application::APP_ID, "maps:key:$provider:active", '');
        if ($encrypted === '') return null;
        try { return $this->crypto->decrypt($encrypted); } catch (\Throwable) { return null; }
    }

    private function keyStatus(string $provider, string $result): array {
        return [
            'provider' => $provider,
            'result' => $result,
            'activeKeyFingerprint' => $this->config->getAppValue(Application::APP_ID, "maps:key:$provider:active-fingerprint", ''),
            'activeKeySourceApp' => $this->config->getAppValue(Application::APP_ID, "maps:key:$provider:active-source", ''),
            'activeKeyValidatedAt' => $this->config->getAppValue(Application::APP_ID, "maps:key:$provider:active-validated-at", ''),
            'candidateKeyFingerprint' => $this->config->getAppValue(Application::APP_ID, "maps:key:$provider:candidate-fingerprint", ''),
            'candidateKeySourceApp' => $this->config->getAppValue(Application::APP_ID, "maps:key:$provider:candidate-source", ''),
        ];
    }

    private function isProviderEnabled(string $provider): bool {
        return $this->config->getAppValue(Application::APP_ID, "maps:provider:$provider:enabled", '1') === '1';
    }

    private function legacyDisabled(): bool { return $this->config->getAppValue(Application::APP_ID, 'maps:legacy-cache-disabled', '0') === '1'; }
    private function cacheLimit(): int { return (int)$this->config->getAppValue(Application::APP_ID, 'maps:cache-limit-bytes', (string)self::DEFAULT_MAX_CACHE_BYTES); }

    private function readLegacy(string $hash, string $provider): ?array {
        try {
            $folder = $this->appData->getFolder('map-tiles');
            $oMetadata = $folder->getFile($hash . '.json');
            $oImage = $folder->getFile($hash . '.bin');
            if ($oMetadata->getSize() > 8192 || $oImage->getSize() > self::MAX_TILE_BYTES) return null;
            $meta = json_decode($oMetadata->getContent(), true, 32, JSON_THROW_ON_ERROR);
            $content = $oImage->getContent();
            $mime = $this->imageMime($content);
            if ($mime === null || !is_array($meta)) return null;
            // Legacy entries had no upstream policy. Revalidate after at most seven days.
            $storedAt = (int)($meta['storedAt'] ?? 0);
            return ['content' => $content, 'mime' => $mime, 'provider' => $provider, 'storedAt' => $storedAt,
                'freshUntil' => $storedAt + min(604800, $this->tileTtl()), 'allowStale' => false];
        } catch (\Throwable) { return null; }
    }

    private function consumeRate(string $bucket, int $limit, ?string $sUid = null): void {
        if (!str_contains(strtolower(get_class($this->runtimeCache)), 'redis')) throw new MapRequestException('limiter_unavailable', 503, 5);
        $now = time();
        $key = 'rate:v2:' . $bucket . ':' . gmdate('YmdHi', $now);
        if ($sUid !== null) $key .= ':' . hash('sha256', $sUid);
        try {
            $this->runtimeCache->add($key, 0, 120);
            $count = $this->runtimeCache->inc($key);
            if (!is_int($count) || $count < 1) throw new \RuntimeException('Atomic shared counter unavailable.');
        } catch (\Throwable) { throw new MapRequestException('limiter_unavailable', 503, 5); }
        if ($count > $limit) throw new MapRequestException('rate_limit_' . $bucket, 429, max(1, 60 - ($now % 60) - (time() - $now)));
    }

    private function increment(string $name, int $delta = 1): void {
        $key = 'stats:v3:' . gmdate('Ymd') . ':' . $name;
        try { $this->runtimeCache->add($key, 0, 172800); $delta < 0 ? $this->runtimeCache->dec($key, -$delta) : $this->runtimeCache->inc($key, $delta); } catch (\Throwable) {}
    }

    private function counter(string $name): ?int {
        if (!str_contains(strtolower(get_class($this->runtimeCache)), 'redis')) return null;
        try { $value = $this->runtimeCache->get('stats:v3:' . gmdate('Ymd') . ':' . $name); return $value === null ? 0 : (is_numeric($value) ? (int)$value : null); }
        catch (\Throwable) { return null; }
    }

    private function lastError(): string {
        try { return (string)($this->runtimeCache->get('last-error-v3') ?? ''); } catch (\Throwable) { return 'Shared counters unavailable; cached tiles can still be served.'; }
    }

    public function runtimeStatus(): array {
        $class = get_class($this->runtimeCache);
        $configured = str_contains(strtolower($class), 'redis');
        $available = false;
        try {
            $key = 'health:' . bin2hex(random_bytes(8));
            $this->runtimeCache->add($key, 0, 10);
            $available = $configured && $this->runtimeCache->inc($key) === 1;
            $this->runtimeCache->remove($key);
        } catch (\Throwable) {}
        return ['backend' => $configured ? 'redis' : 'other', 'available' => $available,
            'externalRequestsAllowed' => $available, 'tileStorage' => 'shared-filesystem-v2'];
    }

    private function tileTtl(): int {
        return (int)$this->config->getAppValue(Application::APP_ID, 'maps:tile-ttl-seconds', (string)self::DEFAULT_TILE_TTL);
    }

    private function browserTtl(): int {
        return (int)$this->config->getAppValue(Application::APP_ID, 'maps:browser-ttl-seconds', (string)self::DEFAULT_BROWSER_TTL);
    }

    private function tileResult(array $entry, string $cache, string $provider, string $mapset, int $z, int $x, int $y): array {
        $ttl = $cache === 'stale' ? 0 : min($this->browserTtl(), max(0, (int)$entry['freshUntil'] - time()));
        return ['content' => $entry['content'], 'mime' => $entry['mime'], 'headers' => [
            'Cache-Control' => $ttl > 0 ? 'private, max-age=' . $ttl : 'private, no-store',
            'X-HC-Core-Map-Cache' => $cache, 'X-HC-Core-Map-Provider' => $provider,
            'X-HC-Core-Mapset' => $mapset, 'X-HC-Core-Tile' => "$z/$x/$y",
        ]];
    }
}
