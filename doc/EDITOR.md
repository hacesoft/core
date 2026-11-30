# Core rich editor

[Česky](EDITOR_CZ.md)

## Application integration

Applications requiring Core 0.20.0 can mount the rich editor on their existing editing surfaces.

```js
const oBody = await window.HcSharedAppCore.editor.createRich(oBodyHost, {
  value: sSavedBodyHtml,
  label: 'Note text',
  onChange: () => { bDirty = true },
})
const oTitle = await window.HcSharedAppCore.editor.createRich(oTitleHost, {
  value: sSavedTitleHtml,
  label: 'Note title',
  singleLine: true,
})

// Read the values before saving. Invalid source edits throw an error.
const oContent = {
  bodyHtml: oBody.getValue(),
  bodyText: oBody.getPlainText(),
  structuredBody: oBody.getStructuredContent(),
  titleHtml: oTitle.getValue(),
  titleText: oTitle.getPlainText(),
}
```

- `getValue()` returns sanitized, normalized HTML. `getStructuredContent()` returns the Tiptap JSON document. `getPlainText()` returns its plain text.
- `setValue(sHtml)` opens a new document with fresh editing history. Programmatic loading does not emit a change event. Use `focus()`, `setReadOnly()`, `insertText()` and `destroy()` to manage the editor.
- `setMode('visual' | 'source' | 'preview')` returns whether the mode switch succeeded. Source changes are applied with **Apply source**, when switching away from source, or when reading a value for saving. `onChange(fn)` returns an unsubscribe function.
- The visual toolbar supports paragraphs, three heading levels, quotations, code blocks, alignment, links, lists, tables with editable rows and columns, task lists, and the shared emoji picker. Keyboard shortcuts cover history, common formatting and links. Title mode uses a single-line model and a reduced toolbar.
- HTML import and clipboard input filter tags, styles and URLs. Input is limited to 1 MiB and direct file insertion is unavailable. Unsupported or unsafe HTML triggers an editor warning. For later migration, verify conversions and keep the original HTML.

The consuming application owns persistence, permissions, and server-side content validation. Core 0.20.0 does not convert existing Sticky Notes or alter their database.

## Using the visual editor with Markdown

Core 0.20.1 adds `showModeSwitcher: false` for host-managed mode selection and `markdownFormatting: true` for controls that fit Markdown. The host supplies its own parser, serializer, and `validateDocument(sHtml)` callback. Throw from the callback to reject a visual edit that the application cannot store faithfully.

Use `resolveImageUrl(sSource)` to resolve image references for display. The HTML returned by the editor retains the original reference. Use `insertImage(sSource, sAlt)` to insert an image from the host’s own upload flow. The host remains responsible for authorizing attachment access.

## Home Wiki compatibility

`editor.create()` and `editor.render()` continue to provide the original Markdown interface. Home Wiki loads page content through its API, passes the original Markdown to `setValue()`, and retains its own Wiki links, attachment URLs, synchronized panels, and saving workflow. The rich engine loads only through `createRich()`.
