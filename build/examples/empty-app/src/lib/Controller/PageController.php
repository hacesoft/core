<?php

declare(strict_types=1);

namespace OCA\HcExampleApp\Controller;

use OCA\HcExampleApp\AppInfo\Application;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\Attribute\NoCSRFRequired;
use OCP\AppFramework\Http\JSONResponse;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\IConfig;
use OCP\IRequest;
use OCP\IURLGenerator;

final class PageController extends Controller {
    public function __construct(IRequest $request, private readonly IConfig $oConfig, private readonly IURLGenerator $oUrls) {
        parent::__construct(Application::APP_ID, $request);
    }

    #[NoAdminRequired]
    #[NoCSRFRequired]
    public function index(): TemplateResponse {
        $aContract = json_decode((string)file_get_contents(__DIR__ . '/../../appinfo/hc_shared_app_core.json'), true, 512, JSON_THROW_ON_ERROR);
        return new TemplateResponse(Application::APP_ID, 'main', [
            'aboutVisibilityUrl' => $this->oUrls->linkToRoute('hc_example_app.page.saveAboutVisibility'),
            'appVersion' => Application::VERSION,
            'requiredCoreVersion' => (string)$aContract['requiredVersion'],
            'requiredCoreApiVersion' => (int)$aContract['requiredApiVersion'],
            'coreDownloadUrl' => (string)$aContract['downloadUrl'],
        ]);
    }

    // Bez výjimek pro správce ani CSRF. Nextcloud ochrání zápis standardním middleware.
    public function saveAboutVisibility(string $visibility = ''): JSONResponse {
        if (!in_array($visibility, ['all', 'admin'], true)) {
            return new JSONResponse(['error' => 'Unsupported About visibility.'], 400);
        }
        $this->oConfig->setAppValue(Application::APP_ID, 'core_about_visibility', $visibility);
        return new JSONResponse(['visibility' => $visibility]);
    }
}
