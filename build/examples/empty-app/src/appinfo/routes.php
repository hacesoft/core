<?php

declare(strict_types=1);

return ['routes' => [[
    'name' => 'page#index',
    'url' => '/',
    'verb' => 'GET',
], [
    'name' => 'page#saveAboutVisibility',
    'url' => '/settings/about-visibility',
    'verb' => 'PUT',
]]];
