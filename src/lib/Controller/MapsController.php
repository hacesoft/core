<?php
/* 2026-12-16 / 0.31.7: plánování trasy přes Mapy.com. Předpony o objekt, a pole, s text, n číslo, m smíšený typ, b příznak. */

declare(strict_types=1);

namespace OCA\HcSharedAppCore\Controller;

use OCA\HcSharedAppCore\AppInfo\Application;
use OCA\HcSharedAppCore\Http\MapTileResponse;
use OCA\HcSharedAppCore\Service\AboutPolicy;
use OCA\HcSharedAppCore\Service\MapService;
use OCA\HcSharedAppCore\Service\MapRequestException;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\Attribute\NoCSRFRequired;
use OCP\AppFramework\Http\JSONResponse;
use OCP\IGroupManager;
use OCP\IRequest;
use OCP\IUserSession;

final class MapsController extends Controller {
    public function __construct(
        IRequest $request,
        private readonly MapService $maps,
        private readonly IUserSession $userSession,
        private readonly IGroupManager $groupManager,
        private readonly AboutPolicy $oAboutPolicy,
    ) { parent::__construct(Application::APP_ID, $request); }

    #[NoAdminRequired]
    #[NoCSRFRequired]
    public function providers(): JSONResponse {
        $this->requireUser();
        return new JSONResponse(['providers' => $this->maps->providers()]);
    }

    #[NoAdminRequired]
    #[NoCSRFRequired]
    public function tile(string $provider, string $mapset, int $tileSize, int $z, int $x, int $y): MapTileResponse|JSONResponse {
        $sUid = $this->requireUser();
        try {
            $tile = $this->maps->tile($provider, $mapset, $tileSize, $z, $x, $y, $sUid);
            return new MapTileResponse($tile['content'], $tile['mime'], $tile['headers']);
        } catch (\InvalidArgumentException $exception) {
            return new JSONResponse(['error' => $exception->getMessage()], 400);
        } catch (\RuntimeException $exception) {
            $status = $exception instanceof MapRequestException ? $exception->httpStatus : 503;
            $reason = $exception instanceof MapRequestException ? $exception->reason : 'cache_unavailable';
            $retryAfter = $exception instanceof MapRequestException ? $exception->retryAfter : 5;
            $response = new JSONResponse(['error' => $status === 429 ? 'Map request limit reached. Retry later.' : 'Map service temporarily unavailable.', 'code' => $reason, 'retryAfter' => $retryAfter], $status);
            $response->addHeader('Cache-Control', 'no-store');
            $response->addHeader('Retry-After', (string)$retryAfter);
            $response->addHeader('X-HC-Core-Map-Error', $reason);
            return $response;
        }
    }

    /** 0.19.0 — Shared technical visibility. Prefixes: a = array, o = object. */
    #[NoAdminRequired]
    #[NoCSRFRequired]
    public function diagnostics(): JSONResponse {
        $aPolicy = $this->oAboutPolicy->permissions();
        if (!$aPolicy['canViewTechnical']) {
            return new JSONResponse(['error' => 'Technical information is restricted.'], 403);
        }
        $aDiagnostics = $this->maps->diagnostics();
        if (!$aPolicy['canManage']) {
            unset($aDiagnostics['lastProviderError']);
        }
        $oResponse = new JSONResponse([...$aDiagnostics, 'canManage' => $aPolicy['canManage']]);
        $oResponse->addHeader('Cache-Control', 'no-store');
        return $oResponse;
    }

    #[NoAdminRequired]
    #[NoCSRFRequired]
    public function runtime(): JSONResponse {
        if (!$this->oAboutPolicy->permissions()['canViewTechnical']) {
            return new JSONResponse(['error' => 'Technical information is restricted.'], 403);
        }
        $oResponse = new JSONResponse($this->maps->runtimeStatus());
        $oResponse->addHeader('Cache-Control', 'no-store');
        return $oResponse;
    }

    /** 2026-12-06 / 0.31.6: autentizované výšky, POST s CSRF; a pole, o objekt, s řetězec. */
    #[NoAdminRequired]
    public function elevation(array $positions = []): JSONResponse {
        $sUid = $this->requireUser();
        try {
            $oResponse = new JSONResponse(['heights' => $this->maps->elevation($positions, $sUid), 'provider' => 'mapy']);
        } catch (\InvalidArgumentException) {
            $oResponse = new JSONResponse(['error' => 'Invalid elevation positions'], 400);
        } catch (MapRequestException $oError) {
            $oResponse = new JSONResponse(['error' => $oError->reason], $oError->httpStatus);
            $oResponse->addHeader('Retry-After', (string)$oError->retryAfter);
        }
        $oResponse->addHeader('Cache-Control', 'no-store');
        return $oResponse;
    }

    //** -------------------------------------------------------------------
    /** Z přihlášené relace, bodů a profilu vrátí náhled trasy. Ověření CSRF ponechá Nextcloudu. */
    #[NoAdminRequired]
    public function route(array $positions = [], string $mode = ''): JSONResponse {
        $sUid = $this->requireUser();
        try {
            $oResponse = new JSONResponse($this->maps->route($positions, $mode, $sUid));
        } catch (\InvalidArgumentException) {
            $oResponse = new JSONResponse(['error' => 'invalid_route'], 400);
        } catch (MapRequestException $oError) {
            $oResponse = new JSONResponse(['error' => $oError->reason], $oError->httpStatus);
            if ($oError->retryAfter > 0) $oResponse->addHeader('Retry-After', (string)$oError->retryAfter);
        }
        $oResponse->addHeader('Cache-Control', 'no-store');
        return $oResponse;
    }

    public function offerKey(string $provider, string $sourceApp, string $key, bool $activate = true): JSONResponse {
        $this->requireAdmin();
        try { return new JSONResponse($this->maps->offerKey($provider, $sourceApp, trim($key), $activate)); }
        catch (\InvalidArgumentException $exception) { return new JSONResponse(['error' => $exception->getMessage()], 400); }
        catch (\Throwable $exception) { return new JSONResponse(['error' => 'Provider key validation failed. Existing key was retained.'], 422); }
    }

    public function setProviderEnabled(string $provider, bool $enabled): JSONResponse {
        $this->requireAdmin();
        try { return new JSONResponse($this->maps->setProviderEnabled($provider, $enabled)); }
        catch (\InvalidArgumentException $exception) { return new JSONResponse(['error' => $exception->getMessage()], 400); }
        catch (\RuntimeException) { return new JSONResponse(['error' => 'Cache operation could not complete. Refresh diagnostics before retrying.'], 503); }
    }

    public function configure(string $defaultProvider = 'osm', int $cacheLimitBytes = 536870912, int $tileCacheTtlDays = 365, int $browserCacheTtlDays = 7, int $tileRequestsPerMinute = 10000, int $externalRequestsPerMinute = 5000, array $allowedMapsets = []): JSONResponse {
        $this->requireAdmin();
        try { return new JSONResponse($this->maps->configure($defaultProvider, $cacheLimitBytes, $tileCacheTtlDays, $browserCacheTtlDays, $tileRequestsPerMinute, $externalRequestsPerMinute, $allowedMapsets)); }
        catch (\InvalidArgumentException $exception) { return new JSONResponse(['error' => $exception->getMessage()], 400); }
        catch (\RuntimeException) { return new JSONResponse(['error' => 'Cache operation could not complete. Refresh diagnostics before retrying.'], 503); }
    }

    public function clearCache(string $mode = 'expired', ?string $provider = null, bool $confirm = false): JSONResponse {
        $this->requireAdmin();
        try { return new JSONResponse($this->maps->clearCache($mode, $provider, $confirm)); }
        catch (\InvalidArgumentException $exception) { return new JSONResponse(['error' => $exception->getMessage()], 400); }
        catch (\RuntimeException) { return new JSONResponse(['error' => 'Cache operation could not complete. Refresh diagnostics before retrying.'], 503); }
    }

    private function requireUser(): string {
        $user = $this->userSession->getUser();
        if ($user === null) throw new \RuntimeException('Authenticated user is required.');
        return $user->getUID();
    }

    private function requireAdmin(): void {
        if (!$this->groupManager->isAdmin($this->requireUser())) throw new \RuntimeException('Administrator privileges are required.');
    }
}
