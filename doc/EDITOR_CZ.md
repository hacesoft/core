# Vizuální editor Core

[English](EDITOR.md)

## Napojení v aplikaci

Aplikace, která vyžaduje Core 0.20.0, může na existující editační plochu přidat vizuální editor.

```js
const oBody = await window.HcSharedAppCore.editor.createRich(oBodyHost, {
  value: sSavedBodyHtml,
  label: 'Text poznámky',
  onChange: () => { bDirty = true },
})
const oTitle = await window.HcSharedAppCore.editor.createRich(oTitleHost, {
  value: sSavedTitleHtml,
  label: 'Název poznámky',
  singleLine: true,
})

// Před uložením načíst hodnoty; neplatný rozpracovaný zdroj vyvolá chybu.
const oContent = {
  bodyHtml: oBody.getValue(),
  bodyText: oBody.getPlainText(),
  structuredBody: oBody.getStructuredContent(),
  titleHtml: oTitle.getValue(),
  titleText: oTitle.getPlainText(),
}
```

- `getValue()` vrací bezpečně normalizované HTML. `getStructuredContent()` vrací dokument Tiptap ve formátu JSON. `getPlainText()` vrací text bez značek.
- `setValue(sHtml)` otevře jiný dokument a založí novou historii úprav. Programové načtení nevyvolá událost změny. `focus()`, `setReadOnly()`, `insertText()` a `destroy()` řídí editační plochu.
- `setMode('visual' | 'source' | 'preview')` vrací informaci, zda přepnutí proběhlo. Rozpracovaný HTML zdroj se použije tlačítkem **Použít zdroj**, přepnutím do jiného režimu nebo načtením hodnoty k uložení. `onChange(fn)` vrací funkci pro odhlášení odběru.
- Vizuální režim podporuje odstavce, tři úrovně nadpisů, citace, předformátované bloky, zarovnání, odkazy, seznamy, tabulky s upravitelnými řádky a sloupci, checklisty a společný výběr emoji. K dispozici jsou klávesové zkratky pro historii, zvýraznění a odkaz. U titulku se používá jednořádkový model a omezená lišta.
- Import HTML a vložení ze schránky filtrují značky, styly a URL. Limit vstupu je 1 MiB a soubory se do vizuálního editoru přímo nevkládají. U nepodporovaného nebo nebezpečného HTML editor zobrazí upozornění. Aplikace si musí při pozdější migraci ověřit převod a zachovat původní HTML.

Aplikace uchovává vlastní data, řídí oprávnění a validuje obsah i na serveru. Tato verze Core nepřevádí stávající Sticky Notes ani nemění jejich databázi.

## Kompatibilita Home Wiki

`editor.create()` a `editor.render()` zůstávají rozhraním pro Markdown původního editoru. Home Wiki přes vlastní API načte obsah stránky, předá původní Markdown metodě `setValue()` a dál používá své wikiodkazy, adresování příloh, synchronizaci panelů i ukládání. Vizuální modul se načítá až při zavolání `createRich()`.

## Vizuální editor pro Markdown

Core 0.20.1 přidává volbu `showModeSwitcher: false` pro vlastní přepínač režimů v aplikaci a `markdownFormatting: true` pro ovládání přizpůsobené Markdownu. Aplikace dodá převodník do Markdownu a zpět a ověření `validateDocument(sHtml)`. Výjimka z ověřovací funkce zamítne úpravu, kterou nelze věrně uložit.

Funkce `resolveImageUrl(sSource)` poskytne adresu obrázku k zobrazení. V HTML vráceném editorem zůstane původní odkaz. Aplikace může prostřednictvím `insertImage(sSource, sAlt)` vložit obrázek, který sama nahrála. Za oprávnění k přílohám stále odpovídá aplikace.

