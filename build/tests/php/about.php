<?php

declare(strict_types=1);

// Isolated test doubles for the public Nextcloud services used by About.
namespace OCP {
    interface IConfig {}
    interface IGroupManager {}
    interface IUserSession {}
    interface IRequest {}
    interface IL10N {}
    interface IURLGenerator {}
}
namespace OCP\App {
    interface IAppManager {}
}
namespace OCP\AppFramework {
    class App {}
    class Controller {
        public function __construct(string $sAppId, \OCP\IRequest $oRequest) {}
    }
}
namespace OCP\AppFramework\Bootstrap {
    interface IBootstrap {}
}
namespace OCP\AppFramework\Http {
    class DataDisplayResponse {
        public function __construct(public string $sData, public int $iStatus, public array $aHeaders) {}
    }
    class JSONResponse {
        public array $aHeaders = [];
        public function __construct(public array $aData, public int $iStatus = 200) {}
        public function addHeader(string $sName, string $sValue): void {
            $this->aHeaders[$sName] = $sValue;
        }
    }
}
namespace {
    use OCA\HcSharedAppCore\AppInfo\Application;
    use OCA\HcSharedAppCore\Controller\AboutController;
    use OCA\HcSharedAppCore\Service\AboutPolicy;
    use OCP\AppFramework\Http\Attribute\NoAdminRequired;
    use OCP\AppFramework\Http\Attribute\NoCSRFRequired;

    $sSource = getenv('HC_CORE_TEST_SOURCE') ?: __DIR__ . '/../../../src';
    require $sSource . '/lib/AppInfo/Application.php';
    require $sSource . '/lib/Service/AboutPolicy.php';
    require $sSource . '/lib/Controller/AboutController.php';

    function verify(bool $bCondition, string $sMessage): void {
        if (!$bCondition) {
            throw new \RuntimeException($sMessage);
        }
    }

    $oConfig = new class implements OCP\IConfig {
        public array $aValues = [
            'hc_stickynotes' => ['installed_version' => '2.0.15'],
            'hc_homewiki' => ['installed_version' => '1.2.8'],
            Application::APP_ID => ['installed_version' => '0.19.0'],
        ];
        public function getAppValue(string $sApp, string $sKey, string $sDefault): string {
            return $this->aValues[$sApp][$sKey] ?? $sDefault;
        }
        public function setAppValue(string $sApp, string $sKey, string $sValue): void {
            $this->aValues[$sApp][$sKey] = $sValue;
        }
    };
    $oSession = new class implements OCP\IUserSession {
        public ?string $sUid = 'user';
        public function getUser(): ?object {
            return $this->sUid === null ? null : new class ($this->sUid) {
                public function __construct(private string $sUid) {}
                public function getUID(): string { return $this->sUid; }
            };
        }
    };
    $oGroups = new class implements OCP\IGroupManager {
        public function isAdmin(string $sUid): bool { return $sUid === 'admin'; }
    };
    $oApps = new class ($sSource, $oConfig) implements OCP\App\IAppManager {
        public function __construct(private string $sSource, private OCP\IConfig $oConfig) {}
        public function getAppInstalledVersions(): array {
            return array_map(static fn (array $aApp): string => $aApp['installed_version'], $this->oConfig->aValues);
        }
        public function isEnabledForUser(string $sId, object $oUser): bool {
            return in_array($sId, ['hc_stickynotes', 'hc_homewiki'], true);
        }
        public function getAppInfo(string $sId, bool $bPath, string $sLang): array {
            return ['name' => $sLang === 'cs' ? 'Lokalizovaný název' : 'Localized name', 'version' => '9.9.9',
                'website' => 'https://github.com/hacesoft/core', 'repository' => 'https://github.com/hacesoft/core'];
        }
        public function getAppPath(string $sId): string { return $this->sSource; }
    };
    $oUrls = new class implements OCP\IURLGenerator {
        public function linkToRoute(string $sRoute, array $aParams): string { return '/index.php/apps/hc_shared_app_core/api/v1/about/logos/' . $aParams['name']; }
        public function imagePath(string $sApp, string $sFile): string { return '/apps/' . $sApp . '/img/' . $sFile; }
    };
    $oL10n = new class implements OCP\IL10N {
        public function getLanguageCode(): string { return 'cs'; }
    };
    $oRequest = new class implements OCP\IRequest {};
    $oPolicy = new AboutPolicy($oConfig, $oSession, $oGroups);
    $oAbout = new AboutController($oRequest, $oPolicy, $oApps, $oConfig, $oL10n, $oUrls, $oSession);
    $oWriteMethod = new ReflectionMethod($oAbout, 'savePolicy');
    verify($oWriteMethod->getAttributes(NoAdminRequired::class) === [], 'Nextcloud admin middleware must be enabled');
    verify($oWriteMethod->getAttributes(NoCSRFRequired::class) === [], 'Nextcloud CSRF middleware must be enabled');
    verify($oAbout->policy()->aData === ['canViewAbout' => true, 'canViewTechnical' => false, 'canManage' => false], 'User defaults');
    verify($oAbout->savePolicy('admin', 'all')->iStatus === 403, 'User cannot write global configuration');
    $oDetail = $oAbout->details('hc_stickynotes');
    verify($oDetail->aData['app']['version'] === '2.0.15' && $oDetail->aData['core']['version'] === '0.19.0', 'Installed versions');
    verify($oDetail->aData['app']['name'] === 'Lokalizovaný název', 'Localized metadata');
    verify($oDetail->aData['app']['website'] === null, 'Omit GitHub as official site');
    verify($oDetail->aData['publisher']['name'] === 'HaCeSOFT' && $oDetail->aData['testing']['name'] === 'Kytka', 'Brand and credit');
    verify($oAbout->logo('publisher')->aHeaders['Content-Type'] === 'image/gif', 'GIF served with correct MIME type');
    verify($oAbout->logo('core')->iStatus === 200, 'Core logo is available');
    verify($oDetail->aData['publisher']['website'] === 'https://hacesoft.cz', 'Official site');
    verify($oDetail->aData['publisher']['iconUrl'] === '/index.php/apps/hc_shared_app_core/api/v1/about/logos/publisher', 'Packaged publisher logo');
    verify($oDetail->aHeaders['Cache-Control'] === 'no-store', 'Do not cache role-sensitive metadata');
    verify($oAbout->details('hc_other')->iStatus === 404, 'Disabled application');
    $oSession->sUid = 'admin';
    verify($oAbout->savePolicy('everyone', 'admin')->iStatus === 400, 'Reject invalid settings');
    verify($oAbout->savePolicy('admin', 'all')->iStatus === 200, 'Administrator can write');
    verify($oAbout->details('hc_homewiki')->iStatus === 200, 'Administrator always has access');
    $oSession->sUid = 'user';
    verify($oAbout->logo('publisher')->iStatus === 200, 'Publisher logo is visible on the locked card');
    verify($oAbout->logo('core')->iStatus === 404, 'Core logo respects About policy');
    $oLocked = $oAbout->details('hc_stickynotes');
    verify(array_keys($oLocked->aData) === ['policy', 'publisher', 'testing'], 'Locked response contains only policy and shared credits');
    verify(!isset($oLocked->aData['publisher']['website']), 'Locked response excludes website');
    $oReloadedPolicy = new AboutPolicy($oConfig, $oSession, $oGroups);
    verify($oReloadedPolicy->permissions() === ['canViewAbout' => false, 'canViewTechnical' => true, 'canManage' => false], 'Persisted independent options');
    verify($oAbout->details('hc_stickynotes')->iStatus === 403 && $oAbout->details('hc_homewiki')->iStatus === 403, 'Global enforcement on app details');
    $oSession->sUid = 'admin';
    $oPolicy->reset();
    verify($oPolicy->load() === AboutPolicy::DEFAULTS, 'Restore defaults');
    $oSession->sUid = null;
    verify($oAbout->details('hc_stickynotes')->iStatus === 403, 'Anonymous user cannot access metadata');
    echo "PASS: About server policy, v1 metadata and defaults\n";
}
