<?php

declare(strict_types=1);

// 2026-12-04 / 0.30.2 — bezpečná trasa WebP, původní bajty a kredity. Předpony: a = pole, b = bool, i = číslo, o = objekt, s = řetězec.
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
    verify($oAbout->policy()->aData === ['canViewAbout' => true, 'canViewTechnical' => false, 'canManage' => false], 'User defaults');
    verify($oAbout->appPolicy('hc_other')->iStatus === 404, 'Unavailable application policy');
    $oDetail = $oAbout->details('hc_stickynotes');
    verify($oDetail->aData['app']['version'] === '2.0.15' && $oDetail->aData['core']['version'] === '0.19.0', 'Installed versions');
    verify($oDetail->aData['app']['name'] === 'Lokalizovaný název', 'Localized metadata');
    verify($oDetail->aData['app']['website'] === null, 'Omit GitHub as official site');
    verify($oDetail->aData['publisher']['name'] === 'HaCeSOFT' && $oDetail->aData['testing']['name'] === 'Kytka', 'Brand and credit');
    verify($oAbout->logo('publisher')->aHeaders['Content-Type'] === 'image/gif', 'GIF served with correct MIME type');
    verify($oAbout->logo('core')->iStatus === 200, 'Core logo is available');
    $oKytka = $oAbout->logo('kytka');
    verify($oKytka->iStatus === 200 && $oKytka->aHeaders['Content-Type'] === 'image/webp', 'Tester logo MIME and status');
    verify($oKytka->sData === file_get_contents($sSource . '/img/logo_kytka.webp'), 'Tester logo bytes are unchanged');
    verify($oKytka->aHeaders['X-Content-Type-Options'] === 'nosniff', 'Tester logo MIME protection');
    verify($oAbout->logo('../logo_kytka.webp')->iStatus === 404, 'Unlisted path denied');
    verify($oDetail->aData['testing']['iconUrl'] === '/index.php/apps/hc_shared_app_core/api/v1/about/logos/kytka', 'Tester logo route');
    verify($oDetail->aData['publisher']['website'] === 'https://hacesoft.cz', 'Official site');
    verify($oDetail->aData['publisher']['iconUrl'] === '/index.php/apps/hc_shared_app_core/api/v1/about/logos/publisher', 'Packaged publisher logo');
    verify($oDetail->aHeaders['Cache-Control'] === 'no-store', 'Do not cache role-sensitive metadata');
    verify($oAbout->details('hc_other')->iStatus === 404, 'Disabled application');
    $oConfig->setAppValue(Application::APP_ID, 'about_visibility', '{"about":"admin","technical":"all"}');
    verify($oAbout->details('hc_stickynotes')->iStatus === 200, 'Legacy global About restriction is obsolete');
    $oConfig->setAppValue('hc_stickynotes', AboutPolicy::APP_VISIBILITY_KEY, 'admin');
    verify($oAbout->appPolicy('hc_stickynotes')->aData['canViewAbout'] === false, 'Application policy is restricted');
    verify($oAbout->appPolicy('hc_homewiki')->aData['canViewAbout'] === true, 'Other application policy is open');
    verify($oAbout->details('hc_homewiki')->iStatus === 200, 'Other application About is open');
    verify($oAbout->appPolicy('hc_stickynotes')->aData['canViewTechnical'] === true, 'Independent technical policy preserved');
    $oLocked = $oAbout->details('hc_stickynotes');
    verify($oLocked->iStatus === 403, 'Restricted application metadata is denied');
    verify(array_keys($oLocked->aData) === ['policy', 'publisher', 'testing'], 'Locked response contains only policy and shared credits');
    verify(!isset($oLocked->aData['publisher']['website']), 'Locked response excludes website');
    verify($oLocked->aData['testing'] === $oDetail->aData['testing'], 'Locked About preserves tester logo');
    $oSession->sUid = 'admin';
    verify($oAbout->appPolicy('hc_stickynotes')->aData['visibility']['about'] === 'admin', 'Administrator reads the configured app visibility');
    verify($oAbout->details('hc_stickynotes')->iStatus === 200, 'Administrator always has access');
    $oSession->sUid = null;
    verify($oAbout->details('hc_stickynotes')->iStatus === 404, 'Anonymous user cannot access metadata');
    echo "PASS: app-specific About policy and locked metadata\n";
}
