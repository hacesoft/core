# HC Shared App Core for Nextcloud

Current version: **0.31.3**.

**English** · [Česky](README_CZ.md)

**HC Shared App Core** is the shared component for HaCeSoft applications on Nextcloud 35. It has no workspace of its own. Its app ID is `hc_shared_app_core`.

## Features

- **Application interface** — workspaces, dialogs, forms, pickers, notifications and an About panel.
- **Content editing** — a shared Markdown editor and renderer.
- **Maps and lists** — map tiles, a shared cache, personal favorites, nested lists and access controls for sharing.
- **Developer services** — settings, events, API compatibility, concurrency helpers and a reference integration.

## Screenshot

![HC Shared App Core catalog overview](https://raw.githubusercontent.com/hacesoft/core/v0.18.7/assets/appstore/core-cover-small.png)

## Getting started

Install HC Shared App Core from the [Nextcloud App Store](https://apps.nextcloud.com/apps/hc_shared_app_core). For requirements, updates and manual installation, see [Installation](docs/en/INSTALLATION.md).

Core is used by [FamilyTree](https://github.com/hacesoft/familytree), [Home Wiki](https://github.com/hacesoft/Wiki), [Sticky Notes](https://github.com/hacesoft/StickyNotes), [Weather](https://github.com/hacesoft/Weather), [Places & Navigation](https://github.com/hacesoft/Places-and-Navigation) and [GridSight](https://github.com/hacesoft/GridSight).

## Documentation

- [Installation and updates](docs/en/INSTALLATION.md) · [Troubleshooting](docs/en/TROUBLESHOOTING.md)
- [Application integration](docs/en/DEVELOPMENT.md) · [Public services](docs/en/SERVICES.md) · [Reference app](build/examples/empty-app/README.md)
- [API and shared data](docs/en/API.md) · [Concurrent changes](docs/en/CONCURRENCY.md) · [Background jobs](docs/en/BACKGROUND_JOBS.md)
- [Security and permissions](docs/en/SECURITY.md) · [About and visibility](doc/ABOUT.md)

- [Rich editor integration](doc/EDITOR.md)

- [Core API reference and themed settings](docs/en/CORE_REFERENCE.md)

## Project

[Nextcloud App Store](https://apps.nextcloud.com/apps/hc_shared_app_core) · [Changelog](CHANGELOG.md) · [Report an issue](https://github.com/hacesoft/core/issues) · [HaCeSoft](https://hacesoft.cz) · [AGPL-3.0-or-later](LICENSE)

[GPX/FIT API](docs/en/TRACKS.md) — independent GPX and FIT parsers, segment-aware statistics and sampling.


Optional Mapy.com terrain elevation correction is described in the [track documentation](docs/en/TRACKS.md).
