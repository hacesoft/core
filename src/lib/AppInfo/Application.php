<?php

declare(strict_types=1);

namespace OCA\HcSharedAppCore\AppInfo;

use OCP\AppFramework\App;
use OCP\AppFramework\Bootstrap\IBootContext;
use OCP\AppFramework\Bootstrap\IBootstrap;
use OCP\AppFramework\Bootstrap\IRegistrationContext;

/** Identita a registrace Core. 2026-12-04 / 0.30.0: synchronizace verze s info.xml. */
final class Application extends App implements IBootstrap {
    public const APP_ID = 'hc_shared_app_core';
    public const LEGACY_APP_ID = 'appcore';
    // 2026-12-04 / 0.30.2: version synchronization; API unchanged.
    // 2026-12-06 / 0.31.2: additive tracks API; API version 1.
    // 2026-12-06 / 0.31.6: terrain elevation correction; API version 1.
    // 2026-12-06 / 0.31.5: FIT session summary; API version 1.
    public const VERSION = '0.31.6';
    public const API_VERSION = 1;
    public const NEXTCLOUD_MIN = 35;
    public const NEXTCLOUD_MAX = 35;

    public function __construct() {
        parent::__construct(self::APP_ID);
    }

    public function register(IRegistrationContext $context): void {
    }

    public function boot(IBootContext $context): void {
    }
}
