[🇨🇿 **Česky**](README_CZ.md) | [🇬🇧 English](README.md)

# HC Shared App Core 0.18.8

Sdílené komponenty a služby pro aplikace Nextcloud 35. ID aplikace: `hc_shared_app_core`.

Core slouží jako závislost ostatních aplikací, nikoli jako samostatné uživatelské prostředí. Veřejné API zahrnuje komponenty rozhraní, Markdown editor, mapové funkce, seznamy a vývojářské nástroje. Každá navazující aplikace odpovídá za svá data, oprávnění a vlastní funkce.

## Aplikace využívající Core

Následující aplikace Hacesoft již existují a využívají HC Shared App Core. **Zatím nejsou zveřejněné v Nextcloud App Store**; jejich vydání budou do katalogu postupně přibývat po dokončení příprav a testování.

- **[GridSight](https://github.com/hacesoft/GridSight)** — zdrojový repozitář na GitHubu, zatím bez vydání v App Store.
- **[Žluté lístečky](https://github.com/hacesoft/nextcloud-stickynotes)** — zdrojový repozitář na GitHubu, zatím bez vydání v App Store.
- **Počasí** — vývojová verze existuje; zveřejnění aktuálního repozitáře se připravuje.
- **Navigace** — vývojová verze existuje; zveřejnění aktuálního repozitáře se připravuje.
- **Wiki** — zatím pouze lokální projekt bez veřejného repozitáře.
- **Rodokmen** — existující projekt, veřejný odkaz zatím není potvrzený.

**Ukázková aplikace pro vývojáře:** [HC Shared App Core Playground](https://github.com/hacesoft/Playground) je samostatný demonstrační/referenční projekt zveřejňovaný na GitHubu, **nikoli v Nextcloud App Store**. Přímo ve zdrojích Core je navíc minimální příklad v `build/examples/empty-app/`.

- [Instalace a aktualizace](docs/cz/INSTALLATION.md)
- [Příručka vývojáře](docs/cz/DEVELOPMENT.md)
- [API a služby](docs/cz/SERVICES.md)
- [Referenční aplikace](build/examples/empty-app/README.md)
- [Historie změn](CHANGELOG.cs.md)
- [Hlášení problémů](https://github.com/hacesoft/core/issues)

**Podporovaný server:** Nextcloud 35. **Licence:** [AGPL-3.0-or-later](LICENSE).
