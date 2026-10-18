[🇨🇿 Česky](README_CZ.md) | [🇬🇧 **English**](README.md)

# HC Shared App Core 0.18.8

Reusable components and services for Nextcloud 35 applications. App ID: `hc_shared_app_core`.

Core is a shared application dependency, not a standalone end-user workspace. The public API contains reusable UI elements, a Markdown editor, maps, lists and developer utilities. Individual consumer applications are responsible for data, authorization and their specific behavior.

## Applications built on Core

The following Hacesoft applications already exist and use HC Shared App Core. They are **not yet published in the Nextcloud App Store**; public releases will be added gradually after preparation and testing.

- **[GridSight](https://github.com/hacesoft/GridSight)** — source repository on GitHub; not yet in the App Store.
- **[Sticky Notes (Žluté lístečky)](https://github.com/hacesoft/nextcloud-stickynotes)** — source repository on GitHub; not yet in the App Store.
- **Weather (Počasí)** — development version exists; public repository updates are being prepared.
- **Places and Navigation (Navigace)** — development version exists; public repository updates are being prepared.
- **Wiki** — currently developed locally, without a public repository.
- **Family Tree (Rodokmen)** — existing project; no public repository link confirmed yet.

**Developer example:** [HC Shared App Core Playground](https://github.com/hacesoft/Playground) is a separate demonstration/reference project, intended for GitHub, **not for publication in the Nextcloud App Store**. The source package also includes a minimal example under `build/examples/empty-app/`.

- [Installation and updates](docs/en/INSTALLATION.md)
- [Developer guide](docs/en/DEVELOPMENT.md)
- [API and services](docs/en/SERVICES.md)
- [Reference application](build/examples/empty-app/README.md)
- [Changelog](CHANGELOG.md)
- [Report an issue](https://github.com/hacesoft/core/issues)

**Supported server:** Nextcloud 35. **License:** [AGPL-3.0-or-later](LICENSE).
