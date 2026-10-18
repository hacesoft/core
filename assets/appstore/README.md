# HC Shared App Core — App Store cover graphics

These images are *branding previews* of HC Shared App Core, **not screenshots of a standalone application UI**.

They must be hosted publicly by GitHub before the new App Store release is uploaded.

- `core-cover.png`: 1280 × 720 PNG (gallery/large picture).
- `core-cover-small.png`: 640 × 360 PNG (thumbnail on app search/list cards).

Public URLs are specified in `src/appinfo/info.xml` and use the immutable `v0.18.7` Git tag on GitHub.
When publishing, push these files and the new source code to the GitHub `main` branch **before creating the `v0.18.7` tag and GitHub Release**.
Check both image URLs in a private browser window; Nextcloud App Store must be able to fetch them unauthenticated.

The installed Nextcloud app icon is independently provided by `src/img/app.svg`.
