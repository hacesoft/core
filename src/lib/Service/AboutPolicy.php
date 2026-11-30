<?php

declare(strict_types=1);

namespace OCA\HcSharedAppCore\Service;

use OCA\HcSharedAppCore\AppInfo\Application;
use OCP\IConfig;
use OCP\IGroupManager;
use OCP\IUserSession;

/** 0.19.0 — Global About policy. Prefixes: a = array, b = boolean, o = object, s = string. */
final class AboutPolicy {
    public const DEFAULTS = ['about' => 'all', 'technical' => 'admin'];
    private const CONFIG_KEY = 'about_visibility';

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

    public function load(): array {
        $aStored = json_decode($this->oConfig->getAppValue(Application::APP_ID, self::CONFIG_KEY, '{}'), true);
        $aVisibility = self::DEFAULTS;
        foreach (self::DEFAULTS as $sKey => $sDefault) {
            $sValue = $aStored[$sKey] ?? $sDefault;
            if (in_array($sValue, ['all', 'admin'], true)) {
                $aVisibility[$sKey] = $sValue;
            }
        }
        return $aVisibility;
    }

    public function permissions(): array {
        $bAuthenticated = $this->oSession->getUser() !== null;
        $bAdmin = $this->isAdmin();
        $aVisibility = $this->load();
        $aResult = [
            'canViewAbout' => $bAuthenticated && ($bAdmin || $aVisibility['about'] === 'all'),
            'canViewTechnical' => $bAuthenticated && ($bAdmin || $aVisibility['technical'] === 'all'),
            'canManage' => $bAdmin,
        ];
        if ($bAdmin) {
            $aResult['visibility'] = $aVisibility;
        }
        return $aResult;
    }

    public function save(string $sAbout, string $sTechnical): void {
        if (!$this->isAdmin()) {
            throw new \RuntimeException('Administrator privileges are required.', 403);
        }
        if (!in_array($sAbout, ['all', 'admin'], true) || !in_array($sTechnical, ['all', 'admin'], true)) {
            throw new \InvalidArgumentException('Invalid About visibility.');
        }
        // Write both values together so readers always see one complete policy.
        $this->oConfig->setAppValue(Application::APP_ID, self::CONFIG_KEY, json_encode([
            'about' => $sAbout,
            'technical' => $sTechnical,
        ], JSON_THROW_ON_ERROR));
    }

    public function reset(): void {
        $this->save(self::DEFAULTS['about'], self::DEFAULTS['technical']);
    }
}
