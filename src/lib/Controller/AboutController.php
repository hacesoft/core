<?php

declare(strict_types=1);

namespace OCA\HcSharedAppCore\Controller;

use OCA\HcSharedAppCore\AppInfo\Application;
use OCA\HcSharedAppCore\Service\AboutPolicy;
use OCP\App\IAppManager;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\Attribute\NoCSRFRequired;
use OCP\AppFramework\Http\DataDisplayResponse;
use OCP\AppFramework\Http\JSONResponse;
use OCP\IConfig;
use OCP\IL10N;
use OCP\IRequest;
use OCP\IURLGenerator;
use OCP\IUserSession;

/** 0.19.0 — Shared About metadata and policy API. Prefixes: a = array, i = integer, o = object, s = string. */
final class AboutController extends Controller {
    public function __construct(
        IRequest $oRequest,
        private readonly AboutPolicy $oPolicy,
        private readonly IAppManager $oApps,
        private readonly IConfig $oConfig,
        private readonly IL10N $oL10n,
        private readonly IURLGenerator $oUrls,
        private readonly IUserSession $oSession,
    ) {
        parent::__construct(Application::APP_ID, $oRequest);
    }

    #[NoAdminRequired]
    #[NoCSRFRequired]
    public function policy(): JSONResponse {
        return $this->respond($this->oPolicy->permissions());
    }

    // Nextcloud enforces admin access and CSRF on this route.
    public function savePolicy(string $about = '', string $technical = ''): JSONResponse {
        try {
            $this->oPolicy->save($about, $technical);
        } catch (\InvalidArgumentException $oError) {
            return $this->respond(['error' => $oError->getMessage()], 400);
        } catch (\RuntimeException $oError) {
            if ($oError->getCode() !== 403) {
                throw $oError;
            }
            return $this->respond(['error' => $oError->getMessage()], 403);
        }
        return $this->policy();
    }

    #[NoAdminRequired]
    #[NoCSRFRequired]
    public function details(string $appId): JSONResponse {
        $aPolicy = $this->oPolicy->permissions();
        if (!$aPolicy['canViewAbout']) {
            return $this->respond(['policy' => $aPolicy, ...$this->credits()], 403);
        }
        if (!preg_match('/^hc_[a-z0-9_]{1,61}$/D', $appId)
            || !$this->oApps->isEnabledForUser($appId, $this->oSession->getUser())) {
            return $this->respond(['error' => 'Application unavailable.'], 404);
        }
        $aInfo = $this->oApps->getAppInfo($appId, false, $this->oL10n->getLanguageCode());
        if ($aInfo === null) {
            return $this->respond(['error' => 'Application unavailable.'], 404);
        }
        $sWebsite = $aInfo['website'] ?? null;
        // Several existing apps use their repository as the website in info.xml.
        if (is_string($sWebsite) && strtolower((string)parse_url($sWebsite, PHP_URL_HOST)) === 'github.com') {
            $sWebsite = null;
        }
        $aInstalled = $this->oApps->getAppInstalledVersions();
        $aCredits = $this->credits();
        $aCredits['publisher']['website'] = $this->oConfig->getAppValue(Application::APP_ID, 'about_website', 'https://hacesoft.cz');
        return $this->respond([
            'policy' => $aPolicy,
            'app' => [
                'name' => $aInfo['name'] ?? null,
                'version' => $aInstalled[$appId] ?? null,
                'iconUrl' => $this->iconUrl($appId, 'app.svg'),
                'repository' => $aInfo['repository'] ?? null,
                'website' => $sWebsite,
            ],
            'core' => [
                'version' => $aInstalled[Application::APP_ID] ?? null,
                'iconUrl' => $this->oUrls->linkToRoute('hc_shared_app_core.about.logo', ['name' => 'core']),
            ],
            ...$aCredits,
        ]);
    }

    /** Shared credits are visible even in a locked About card. */
    private function credits(): array {
        return [
            'publisher' => [
                'name' => 'HaCeSOFT',
                'iconUrl' => $this->oUrls->linkToRoute('hc_shared_app_core.about.logo', ['name' => 'publisher']),
            ],
            'testing' => [
                'name' => 'Kytka',
                'iconUrl' => $this->brandIcon('kytka'),
            ],
        ];
    }

    /** Serves the two packaged logos through the Nextcloud front controller. */
    #[NoAdminRequired]
    #[NoCSRFRequired]
    public function logo(string $name): DataDisplayResponse {
        $aLogos = ['core' => ['app.svg', 'image/svg+xml'], 'publisher' => ['hacesoft.gif', 'image/gif']];
        if (!isset($aLogos[$name]) || ($name === 'core' && !$this->oPolicy->permissions()['canViewAbout'])) {
            return new DataDisplayResponse('', 404, ['Cache-Control' => 'no-store']);
        }
        [$sFile, $sMimeType] = $aLogos[$name];
        $sPath = $this->oApps->getAppPath(Application::APP_ID) . '/img/' . $sFile;
        $sData = is_readable($sPath) ? file_get_contents($sPath) : false;
        if ($sData === false) {
            return new DataDisplayResponse('', 404, ['Cache-Control' => 'no-store']);
        }
        return new DataDisplayResponse($sData, 200, [
            'Content-Type' => $sMimeType,
            'Cache-Control' => 'no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    private function brandIcon(string $sName): ?string {
        return $this->iconUrl(Application::APP_ID, $sName . '.svg')
            ?? $this->iconUrl(Application::APP_ID, $sName . '.png')
            ?? $this->iconUrl(Application::APP_ID, $sName . '.gif');
    }

    private function iconUrl(string $sAppId, string $sFile): ?string {
        if (!is_file($this->oApps->getAppPath($sAppId) . '/img/' . $sFile)) {
            return null;
        }
        return $this->oUrls->imagePath($sAppId, $sFile);
    }

    private function respond(array $aData, int $iStatus = 200): JSONResponse {
        $oResponse = new JSONResponse($aData, $iStatus);
        $oResponse->addHeader('Cache-Control', 'no-store');
        return $oResponse;
    }
}
