<?php

declare(strict_types=1);

namespace OCA\HcSharedAppCore\Controller;

use OCA\HcSharedAppCore\AppInfo\Application;
use OCA\HcSharedAppCore\Service\MutationLock;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\Attribute\NoCSRFRequired;
use OCP\AppFramework\Http\JSONResponse;
use OCP\IRequest;
use OCP\IConfig;
use OCP\IUserSession;
use OCP\Collaboration\Collaborators\ISearch;
use OCP\Share\IManager;
use OCP\Share\IShare;

final class ApiController extends Controller {
    public function __construct(
        IRequest $request,
        private IConfig $config,
        private IUserSession $userSession,
        private ISearch $oCollaborators,
        private IManager $oShares,
        private MutationLock $mutationLock,
    ) {
        parent::__construct(Application::APP_ID, $request);
    }

    #[NoAdminRequired]
    #[NoCSRFRequired]
    public function status(): JSONResponse {
        $sInstalledVersion = $this->config->getAppValue(Application::APP_ID, 'installed_version', Application::VERSION);
        $oResponse = new JSONResponse([
            'app' => Application::APP_ID,
            'version' => Application::VERSION,
            'installedVersion' => $sInstalledVersion,
            'apiVersion' => Application::API_VERSION,
            'nextcloud' => ['min' => Application::NEXTCLOUD_MIN, 'max' => Application::NEXTCLOUD_MAX],
            'repository' => 'https://github.com/hacesoft/core',
            'downloadUrl' => 'https://github.com/hacesoft/core/releases',
            'contract' => 'hc-shared-app-core-v1',
            'qualification' => 'pending-nc35-runtime',
        ]);
        $oResponse->addHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
        $oResponse->addHeader('Pragma', 'no-cache');
        $oResponse->addHeader('Expires', '0');
        return $oResponse;
    }

    /** 0.19.0 — Compatibility response for cached clients. No external requests. */
    #[NoAdminRequired]
    #[NoCSRFRequired]
    public function release(): JSONResponse {
        return new JSONResponse(['available' => false]);
    }

    #[NoAdminRequired]
    #[NoCSRFRequired]
    public function settings(string $namespace): JSONResponse {
        $userId = $this->requireUserId();
        if (!preg_match('/^[a-z][a-z0-9_]{1,63}$/D', $namespace)) {
            return new JSONResponse(['error' => 'Invalid settings namespace.'], 400);
        }
        $encoded = $this->getMigratedUserValue($userId, 'settings:' . $namespace, '{}');
        $values = json_decode($encoded, true);

        return $this->privateJson(['values' => is_array($values) ? $values : []]);
    }

    #[NoAdminRequired]
    public function saveSettings(string $namespace, array $values = []): JSONResponse {
        $userId = $this->requireUserId();
        if (!preg_match('/^[a-z][a-z0-9_]{1,63}$/D', $namespace)) {
            return new JSONResponse(['error' => 'Invalid settings namespace.'], 400);
        }
        if (count($values) > 256) {
            return new JSONResponse(['error' => 'Too many settings values.'], 400);
        }
        $safeValues = [];
        foreach ($values as $key => $value) {
            if (!is_string($key) || !preg_match('/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/', $key)) {
                return new JSONResponse(['error' => 'Invalid settings key.'], 400);
            }
            if (!is_string($value) && !is_int($value) && !is_float($value) && !is_bool($value) && $value !== null) {
                return new JSONResponse(['error' => 'Invalid settings value.'], 400);
            }
            if (is_string($value) && strlen($value) > 262144) {
                return new JSONResponse(['error' => 'Settings value is too large.'], 400);
            }
            $safeValues[$key] = $value;
        }
        $sEncoded = json_encode($safeValues);
        if ($sEncoded === false || strlen($sEncoded) > 262144) {
            return new JSONResponse(['error' => 'Invalid or oversized settings.'], 400);
        }
        $this->config->setUserValue(
            $userId,
            Application::APP_ID,
            'settings:' . $namespace,
            $sEncoded,
        );

        return new JSONResponse(['values' => $safeValues]);
    }

    private function requireUserId(): string {
        $user = $this->userSession->getUser();
        if ($user === null) {
            throw new \RuntimeException('Authenticated user is required.');
        }
        return $user->getUID();
    }

    #[NoAdminRequired]
    #[NoCSRFRequired]
    public function sharees(string $query = '', string $types = 'user,group'): JSONResponse {
        // 0.19.1 — Delegate directory filtering to Nextcloud. Prefixes: a = array, i = integer, s = string.
        $sUser = $this->requireUserId();
        $sQuery = mb_substr(trim($query), 0, 80);
        $iMinimum = $this->config->getSystemValueInt('sharing.minSearchStringLength', 0);
        if (strlen($sQuery) < $iMinimum || $this->oShares->sharingDisabledForUser($sUser)) {
            return new JSONResponse(['items' => []]);
        }
        $aTypes = [];
        $aRequested = explode(',', $types, 8);
        if (in_array('user', $aRequested, true)) {
            $aTypes['users'] = IShare::TYPE_USER;
        }
        if (in_array('group', $aRequested, true) && $this->oShares->allowGroupSharing()) {
            $aTypes['groups'] = IShare::TYPE_GROUP;
        }
        if ($aTypes === []) {
            return new JSONResponse(['items' => []]);
        }
        $iConfiguredLimit = $this->config->getSystemValueInt('sharing.maxAutocompleteResults', 30);
        $iLimit = $iConfiguredLimit > 0 ? min(30, $iConfiguredLimit) : 30;
        [$aResults] = $this->oCollaborators->filteredSearch($sQuery, array_values($aTypes), false, Application::APP_ID, null, $iLimit, 0);
        $aItems = [];
        foreach ($aTypes as $sBucket => $iType) {
            $sType = $iType === IShare::TYPE_USER ? 'user' : 'group';
            foreach ([...($aResults['exact'][$sBucket] ?? []), ...($aResults[$sBucket] ?? [])] as $aResult) {
                $sId = $aResult['value']['shareWith'] ?? null;
                if (is_string($sId) && isset($aResult['label']) && is_string($aResult['label'])) {
                    $aItems[$sType . ':' . $sId] = ['id' => $sId, 'label' => $aResult['label'], 'type' => $sType];
                }
            }
        }
        usort($aItems, static fn (array $aLeft, array $aRight): int => strcasecmp($aLeft['label'], $aRight['label']));
        return $this->privateJson(['items' => array_slice($aItems, 0, $iLimit)]);
    }

    private function privateJson(array $aPayload): JSONResponse {
        $oResponse = new JSONResponse($aPayload);
        $oResponse->addHeader('Cache-Control', 'private, no-store');
        return $oResponse;
    }

    #[NoAdminRequired]
    #[NoCSRFRequired]
    public function mapFavorites(): JSONResponse {
        return $this->privateJson(['items' => $this->loadMapFavorites($this->requireUserId())]);
    }

    #[NoAdminRequired]
    public function addMapFavorite(array $favorite = []): JSONResponse {
        $userId = $this->requireUserId();
        return $this->withFavoriteMutation($userId, function () use ($userId, $favorite): JSONResponse {
            $items = $this->loadMapFavorites($userId);
            $now = gmdate('c');
            $item = $this->validateMapFavorite($favorite, 'place_' . bin2hex(random_bytes(8)), $now, $now);
            $items[] = $item;
            $this->saveMapFavorites($userId, $items);
            return new JSONResponse(['item' => $item], 201);
        });
    }

    #[NoAdminRequired]
    public function updateMapFavorite(string $id, array $changes = []): JSONResponse {
        $userId = $this->requireUserId();
        return $this->withFavoriteMutation($userId, function () use ($userId, $id, $changes): JSONResponse {
            $items = $this->loadMapFavorites($userId);
            foreach ($items as $index => $existing) {
                if (($existing['id'] ?? '') !== $id) continue;
                $candidate = array_merge($existing, $changes, ['id' => $id, 'createdAt' => $existing['createdAt'], 'updatedAt' => gmdate('c')]);
                $items[$index] = $this->validateMapFavorite($candidate, $id, (string)$existing['createdAt'], (string)$candidate['updatedAt']);
                $this->saveMapFavorites($userId, $items);
                return new JSONResponse(['item' => $items[$index]]);
            }
            return new JSONResponse(['error' => 'Favorite place was not found.'], 404);
        });
    }

    #[NoAdminRequired]
    public function deleteMapFavorite(string $id): JSONResponse {
        $userId = $this->requireUserId();
        return $this->withFavoriteMutation($userId, function () use ($userId, $id): JSONResponse {
            $items = $this->loadMapFavorites($userId);
            $filtered = array_values(array_filter($items, static fn (array $item): bool => ($item['id'] ?? '') !== $id));
            if (count($filtered) === count($items)) return new JSONResponse(['error' => 'Favorite place was not found.'], 404);
            $this->saveMapFavorites($userId, $filtered);
            return new JSONResponse(['deleted' => true]);
        });
    }

    /** Convert transient write contention to a stable API conflict response. */
    private function withFavoriteMutation(string $userId, callable $operation): JSONResponse {
        try {
            return $this->mutationLock->synchronized('map:favorites', $userId, $operation);
        } catch (\InvalidArgumentException $e) {
            return new JSONResponse(['error' => $e->getMessage()], 400);
        } catch (\RuntimeException $e) {
            if ($e->getCode() !== 409) throw $e;
            return new JSONResponse(['error' => 'Another edit is in progress. Please retry.'], 409);
        }
    }

    private function loadMapFavorites(string $userId): array {
        $decoded = json_decode($this->getMigratedUserValue($userId, 'map:favorites', '[]'), true);
        return is_array($decoded) ? array_values(array_filter($decoded, 'is_array')) : [];
    }

    private function saveMapFavorites(string $userId, array $items): void {
        if (count($items) > 500) throw new \InvalidArgumentException('Too many favorite places.');
        $this->config->setUserValue($userId, Application::APP_ID, 'map:favorites', json_encode(array_values($items), JSON_THROW_ON_ERROR));
    }

    private function getMigratedUserValue(string $userId, string $key, string $default): string {
        $missing = '__HC_SHARED_APP_CORE_MISSING__';
        $value = $this->config->getUserValue($userId, Application::APP_ID, $key, $missing);
        if ($value !== $missing) return $value;
        return $this->config->getUserValue($userId, Application::LEGACY_APP_ID, $key, $default);
    }

    private function validateMapFavorite(array $value, string $id, string $createdAt, string $updatedAt): array {
        foreach (['name', 'sourceApp', 'color', 'type', 'icon', 'note'] as $sField) {
            if (isset($value[$sField]) && !is_string($value[$sField])) {
                throw new \InvalidArgumentException('Invalid favorite place metadata.');
            }
        }
        $lat = filter_var($value['lat'] ?? null, FILTER_VALIDATE_FLOAT);
        $lon = filter_var($value['lon'] ?? null, FILTER_VALIDATE_FLOAT);
        if ($lat === false || $lon === false || $lat < -90 || $lat > 90 || $lon < -180 || $lon > 180) throw new \InvalidArgumentException('Invalid coordinates.');
        $name = mb_substr(trim((string)($value['name'] ?? '')), 0, 120);
        $sourceApp = mb_substr(trim((string)($value['sourceApp'] ?? '')), 0, 64);
        if ($name === '' || !preg_match('/^[a-z][a-z0-9_]{1,63}$/', $sourceApp)) throw new \InvalidArgumentException('Invalid favorite place.');
        $color = (string)($value['color'] ?? '#3388ff');
        if (!preg_match('/^#[0-9a-fA-F]{6}$/', $color)) $color = '#3388ff';
        return ['id' => $id, 'name' => $name, 'lat' => (float)$lat, 'lon' => (float)$lon, 'type' => mb_substr((string)($value['type'] ?? 'favorite'), 0, 40), 'icon' => mb_substr((string)($value['icon'] ?? 'star'), 0, 40), 'color' => $color, 'note' => mb_substr((string)($value['note'] ?? ''), 0, 1000), 'sourceApp' => $sourceApp, 'createdAt' => $createdAt, 'updatedAt' => $updatedAt];
    }
}
