# Changelog

## 0.31.7 (2026-12-16)

- Authenticated Mapy.com route preview with the existing server-side key and request limits.

## 0.31.6 (2026-12-06)

- Optional Mapy.com terrain elevation correction; explicit opt-in, unchanged original data, bounded batches and safe fallback on failure.

- Fixed built Core identity and consumer startup checks; expected version from NPM metadata verified against info.xml, identity regression test and elevation correction API check (2026-12-12).

- Added bilingual Tracks documentation validation and links between translations.

## 0.31.5 (2026-12-06)

- Independent FIT telemetry, native sensor statistics and timer interruption boundary flags.

## 0.31.4 (2026-12-06)

- Native summary of one validated FIT session: date, timer time, distance, ascent/descent and calories. GPS analysis and existing API remain unchanged.

## 0.31.3 (2026-12-06)

- Bounded local ZIP import of GPX/FIT via `tracks.archiveFiles(blob)`, CRC32 validation, no filesystem writes.

## 0.31.2 (2026-12-06)

- Bounded recovery of unfinished FIT files with valid header CRC; payload integrity unverified; original preserved.


## 0.31.1 (2026-12-06)

- Independent FIT decoder and extension-based GPX/FIT dispatch; native sensor fields. Existing GPX API retained.

## 0.31.0 (2026-12-06)

- Add independent GPX parsing and segment-aware track analysis as an additive `Core.tracks` API. No new dependencies or database changes.


## 0.30.2

- Add the original Kytka testing logo to full and locked About cards, using the existing shared logo layout. Preserve custom application testing credits and API v1.

## 0.30.1

- Align the README catalog preview URLs with App Store metadata; preserve the published thumbnail and artwork.
- Update the development-only WebSocket dependency `ws` to 8.23.1 (CVE-2026-140009) and require an explicit npm audit before release.
- Preserve the Core API v1 and existing data.

## 0.30.0

- Localize shared map controls, cache settings, diagnostics, map and location errors in all eleven supported languages.
- Fix reversed localized About heading and restricted-card message; localize default dialog labels.
- Preserve the Core API v1 and existing data.

## 0.20.10

- Improve the shared form and map-cache settings layout, including narrow workspaces and hidden administrator actions. Add optional themed settings sections.
- Complete App Store metadata in all eleven supported languages. Preserve the existing About contract and public developer resources.

## 0.20.9

- Remove administrative controls from About. Each application can now set and refresh its own About visibility.

## 0.20.8

- Remove the configuration information visibility selector from About. Saving and resetting About now updates only its visibility.

## 0.20.7

- Link the publisher name to HaCeSOFT repositories and its logo to hacesoft.cz in both About views. Rename the configuration information visibility label.

## 0.20.6

- Use a dedicated third table column for the About logos.

## 0.20.5

- Print installer progress as each step starts and show the installed version, size and elapsed time at the end. Deploy and verify the packaged image assets during manual installation.
- Align the About logos in a shared column and vertically centre their rows.

## 0.20.4

- Embed the packaged publisher and Core logos in the About bundle, and place each credit logo after its text.

## 0.20.3

- Show shared publisher and testing credits in an existing About card when an administrator locks full details. Hide the retired update button in legacy Sticky Notes.

## 0.20.2

- Display both bundled logos in About through Nextcloud routing, improve the contrast of the application icon, and use the HaCeSOFT brand spelling.

## 0.20.1

- Added opt-in Markdown-compatible controls, document validation, and application-resolved image references to the shared visual editor.

## 0.20.0

- Added an opt-in WYSIWYG editor with visual, HTML source and preview modes.
- Added rich formatting, alignment, links, editable tables, tasks and a single-line title option.
- Shared the emoji picker between Markdown and rich editing and added recent selections.
- Preserved the Markdown interface used by Home Wiki. Rich editing loads a separate asset on demand.

## 0.19.1

- Applied Nextcloud collaboration-directory privacy and sharing policies. Restricted list and place collection queries to relevant grants and serialized shared mutations with grant changes.
- Kept settings requests on the Nextcloud origin and bounded stored settings payloads.
- Bounded map response bytes, image dimensions, upstream requests per account and cache lock files.
- Hardened installer staging and updated Vite to a security-fixed version.
- Reworked the bilingual GitHub documentation and added the security guide.

## 0.19.0

- Unified the About dialog with installed Nextcloud versions, the original app and Core icons, HaCeSoft publisher information and the Kytka testing credit.
- Added global About and technical visibility for Nextcloud administrators, with server-side authorization, CSRF protection and defaults for each option.
- Retired GitHub version checks and retained compatibility responses for contract v1 consumers.
- Added eleven About languages, the packaged HaCeSoft logo, optional testing logos, and bilingual integration documentation.

## 0.18.8

### Changed
- Added a bilingual list of existing Hacesoft applications using Core, with GitHub links for GridSight and Sticky Notes and a separate Playground reference.
- Clarified that these applications are not yet published in the Nextcloud App Store and will be added gradually.
- Reused the already public card preview image for the large catalog preview to avoid an unverified secondary image source.
- Updated version metadata and developer documentation.
- No changes to Core public API, database schema, or application behavior.

## 0.18.7

### Added
- App Store catalog cover image and a smaller thumbnail, hosted as public source assets.
- Screenshot metadata for the catalog card and application detail page.

### Changed
- No changes to the public API, database schema, data storage or runtime behavior.
- The existing installed-application SVG icon remains unchanged.

## 0.18.6

### Added
- Dedicated HC Shared App Core SVG application icon.
- English and Czech App Store descriptions, documentation links and project metadata.
- Public release notes in the runtime archive.

### Changed
- Aligned public documentation and release packaging with the new presentation.
- No changes to public API contracts, data schema, or user data.

## 0.18.5 – 2026-10-18

### Changed
- Initial public release of the existing shared application core.
