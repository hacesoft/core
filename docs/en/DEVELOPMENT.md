[🇨🇿 Česky](../cz/DEVELOPMENT.md) | [🇬🇧 **English**](../en/DEVELOPMENT.md)

# Developing applications using Core

Core exposes shared services through the public `window.HcSharedAppCore` interface. Check that Core is available and its contract version is compatible before mounting your UI.

The reference application is available in `build/examples/empty-app/`; shared frontend TypeScript lives in `build/frontend/`. Production app installations do not need these build tools.

A separate [Playground example application](https://github.com/hacesoft/Playground) demonstrates Core integration. It is a developer reference published on GitHub, not a Nextcloud App Store release. The reference is linked from Core; the reverse link in Playground should be checked separately in its repository.

Service areas include layout, workspace, dialogs, forms, notifications, settings, Markdown editor, maps, lists, sharing and concurrency helpers. Consuming apps remain responsible for storage, authorization and APIs. Do not rely on Core's internal database tables as a public interface.

```js
const core = window.HcSharedAppCore
if (!core) throw new Error('Shared App Core is required')
// Initialize only the services your application uses.
```

See [API and services](API.md) for lists and sharing details.

## Detailed developer references
- [Core integration and contracts](CORE_REFERENCE.md)
- [Public services catalog](SERVICES.md)
- [Background jobs](BACKGROUND_JOBS.md)
- [Concurrent edits and conflicts](CONCURRENCY.md)

- [Shared About integration](../../doc/ABOUT.md)
