[Česky](ABOUT_CZ.md)

# Shared About

The consuming application keeps its existing dialog or settings tab. Core owns the content and the permission decisions. Core itself has no administration page.

| Setting | Default | Effect |
| --- | --- | --- |
| About visibility | `all` | With `admin`, only Nextcloud administrators can open About. |
| Technical information visibility | `admin` | With `all`, authenticated users may see non-sensitive diagnostics such as map cache statistics. |

The settings are independent. Nextcloud administrators can always open About and change or restore both settings from any integrated app. The rules are stored together in the Nextcloud app configuration of `hc_shared_app_core`, under `about_visibility`. An update of Core or any consumer retains them. When an application already displays the card in its own settings, the locked card shows a message and the shared publisher and testing credits. The server returns HTTP 403 with only policy and credits. A standalone entry wired to the About visibility rule remains hidden.

## Integrating a consuming application

Use the existing Core script and stylesheet and require Core 0.19.0 for the new integration. Core uses Nextcloud's localized `appinfo/info.xml` name and accepts a registered name as a fallback. Use the original `img/app.svg`. Core reads Nextcloud's `installed_version` for each component. The repository comes from `info.xml` or the registered `repository`.

```js
const oAbout = window.HcSharedAppCore.about
oAbout.register({ id: 'hc_example_app' })

const fnUnbind = oAbout.bindVisibility(oAboutButton)
oAboutButton.addEventListener('click', async () => {
  if (!(await oAbout.getPolicy().catch(() => null))?.canViewAbout) return
  const oMount = oAbout.mount(oAboutHost)
  // Show the host's existing dialog, then call oMount.destroy() on close.
})
// Call fnUnbind() when the menu is torn down.
```

Bind every entry point, including settings tabs and overflow menus. If an entry becomes unavailable while selected, return to a visible tab in the host application. Bind optional technical links with `bindVisibility(oElement, 'technical')`. Check `AboutPolicy::permissions()` on the server before returning non-sensitive diagnostic data. A separate server-side administrator check is required for sensitive data, and this data should not appear in About. Keep ordinary user settings outside this policy.

Core renders the publisher and default testing credit. A consuming app may register `testing: { name, iconUrl }` to supply its own approved credit. Core discovers packaged `src/img/hacesoft.svg`, `.png` or `.gif` and optionally `src/img/kytka.svg`, `.png` or `.gif`. Keep the Core icon in `src/img/app.svg`. Only same-origin icon URLs are rendered.

The default official website is `https://hacesoft.cz`. It can be changed centrally via the Core app-config key `about_website`. A registered `website` or a non-GitHub address in the application's metadata overrides it for an individual app. Missing links or images are omitted.

## Server contract

- `GET /api/v1/about/policy` returns effective permissions for the authenticated user. It includes the stored visibility values for administrators.
- `GET /api/v1/about/apps/{appId}` returns metadata when the user can open About and the requested HaCeSoft app is enabled for their account.
- `PUT /api/v1/about/policy` requires a Nextcloud administrator and the Nextcloud CSRF token. It accepts `about` and `technical` with values `all` or `admin`. Restore defaults by saving the values in the table.

The contract-v1 calls `about.register()`, `about.mount()` and `refresh()` remain usable. Legacy `updates.check()` and `/api/v1/release` return inactive results without making external requests. Existing apps that supply their own About entry or update button need to adopt the binding and remove the button in their own code.

## NC35 acceptance

On a Nextcloud 35 test instance, open About in two integrated apps as admin and as a normal user. Verify both defaults, change each option independently, reload the other app, restart or upgrade Core, and check the saved policy. Verify unauthorized PUT, administrator PUT without CSRF, and restricted GETs. Compare both versions against the installed versions. Open the dialog in both themes on a phone and a tablet, verify localized labels and the approved logos, and check the network log for GitHub update requests. Record the tested application versions and results before release.
