<?php

declare(strict_types=1);

namespace OCA\HcSharedAppCore\Service;

use OCA\HcSharedAppCore\AppInfo\Application;
use OCP\IConfig;
use OCP\IGroupManager;
use OCP\IUserSession;

/** 0.20.9 — App-owned About visibility and legacy technical policy. Prefixes: a = array, b = boolean, o = object, s = string. */
final class AboutPolicy {
    public const APP_VISIBILITY_KEY = 'core_about_visibility';

    public function __construct(
        private readonly IConfig $oConfig,
        private readonly IUserSession $oSession,
        private readonly IGroupManager $oGroups,
    ) {
    }

    public function isAdmin(): bool {
        $oUser = $this->oSession->getUser();
        return $oUser !== null && $this->oGroups->isAdmin($oUser->getUID());
    }

    public function permissions(?string $sAppId = null): array {
        $bAuthenticated = $this->oSession->getUser() !== null;
        $bAdmin = $this->isAdmin();
        $sVisibility = $sAppId === null
            ? 'all'
            : $this->oConfig->getAppValue($sAppId, self::APP_VISIBILITY_KEY, 'all');
        $aLegacyPolicy = json_decode($this->oConfig->getAppValue(Application::APP_ID, 'about_visibility', '{}'), true);
        $sTechnical = ($aLegacyPolicy['technical'] ?? 'admin') === 'all' ? 'all' : 'admin';
        $aResult = [
            'canViewAbout' => $bAuthenticated && ($bAdmin || $sVisibility === 'all'),
            'canViewTechnical' => $bAuthenticated && ($bAdmin || $sTechnical === 'all'),
            'canManage' => $bAdmin,
        ];
        if ($bAdmin) {
            $aResult['visibility'] = ['about' => $sVisibility === 'all' ? 'all' : 'admin', 'technical' => $sTechnical];
        }
        return $aResult;
    }
}
