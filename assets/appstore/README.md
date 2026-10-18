# HC Shared App Core — App Store cover graphics

These images are *branding previews* of HC Shared App Core, **not screenshots of a standalone application UI**.

They must be hosted publicly by GitHub before the new App Store release is uploaded.

- `core-cover.png`: 1280 × 720 PNG (gallery/large picture).
- `core-cover-small.png`: 640 × 360 PNG (thumbnail on app search/list cards).

Public URLs are specified in `src/appinfo/info.xml` and use the immutable `v0.18.7` Git tag on GitHub.
The `v0.18.7` tag and its image assets are already published. For future releases (including `v0.18.8`), retain the immutable image URLs unless intentionally publishing replacement artwork under a new tag. Push the updated source code to `main` before creating the new release tag.
Check both image URLs in a private browser window; Nextcloud App Store must be able to fetch them unauthenticated.

The installed Nextcloud app icon is independently provided by `src/img/app.svg`.

## Version 0.18.8 note

The release uses the previously published `v0.18.7/assets/appstore/core-cover-small.png`
URL as both catalog thumbnail and detail-page preview because the wider image did not
render in the observed public App Store detail view. The two image files are retained
in the source package; this URL choice requires no replacement of existing GitHub tags.
Verify the public detail page after publishing; the remote site is not accessible to
the local offline tests.

## Linked applications for Core 0.18.8

The public App Store description links GridSight, Sticky Notes and the developer-only
Playground repository. Weather and Navigation repo links are deliberately omitted
until the user restores their GitHub contents. Public availability of the three
linked repos and reciprocal Playground README link should be verified separately.
