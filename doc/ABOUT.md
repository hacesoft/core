[Česky](ABOUT_CZ.md)

# Shared About

The consuming application keeps its existing dialog or settings tab. Core owns the content and the permission decisions. Core itself has no administration page.

About visibility is stored under `core_about_visibility` in the application's own configuration namespace. `all` allows signed-in users to see the full card. Under `admin`, an existing card shows the restriction notice and credits. Administrators can always see the full card. Apps without their own setting use `all`. Core 0.20.9 no longer uses the old global `about` value. The separate `technical` policy for map diagnostics remains in Core's configuration.

## Integrating a consuming application

Add the control to the consuming application's own settings and save through its admin- and CSRF-protected endpoint. Validate `all` and `admin` and write only to the app's configuration namespace, for example `$oConfig->setAppValue(Application::APP_ID, 'core_about_visibility', $sVisibility)`. The [reference app](../build/examples/empty-app/README.md) includes the endpoint and UI. After saving, call `await oAbout.refreshPolicy('hc_example_app')` to update bound buttons and open cards. Without a registered application, pass the ID directly to `getPolicy(appId)` or as the third parameter of `bindVisibility(element, 'about', appId)`.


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

Core renders the publisher and default testing credit. A consuming app may register `testing: { name, iconUrl }` to supply its own approved credit. Core bundles `src/img/hacesoft.gif`, `src/img/app.svg` and the original `src/img/logo_kytka.webp`. The default testing logo appears in both full and locked About cards in the same logo column and at the same display height as the other logos. Application-provided testing credits keep their own icon; external metadata image URLs are not accepted. The same-origin logo endpoint also serves the original assets.

The default official website is `https://hacesoft.cz`. It can be changed centrally via the Core app-config key `about_website`. A registered `website` or a non-GitHub address in the application's metadata overrides it for an individual app. Missing links or images are omitted.

## Server contract

- `GET /api/v1/about/policy` retains compatibility for reading technical permissions without an app ID.
- `GET /api/v1/about/apps/{appId}` returns metadata when the user can open About and the requested HaCeSoft app is enabled for their account.
- `GET /api/v1/about/apps/{appId}/policy` returns the policy for the requested enabled app. The consuming application owns the settings endpoint.

The contract-v1 calls `about.register()`, `about.mount()` and `refresh()` remain usable. Legacy `updates.check()` and `/api/v1/release` return inactive results without making external requests. Existing apps that supply their own About entry or update button need to adopt the binding and remove the button in their own code.

## NC35 acceptance

On a Nextcloud 35 test instance, restrict one app and leave a second one open. Verify the card and both publisher links for an administrator and a normal user. Verify that the app settings endpoint rejects a normal user and an administrator without CSRF.

The publisher name links to the HaCeSOFT repositories and the logo opens the HaCeSOFT website in both About views.
