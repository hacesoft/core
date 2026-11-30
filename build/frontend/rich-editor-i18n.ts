const oCzech: Record<string, string> = {
  'Editor mode': 'Režim editoru', 'Visual editing': 'Vizuální úpravy', Source: 'Zdroj', Preview: 'Náhled',
  'Apply source': 'Použít zdroj', 'HTML source': 'Zdroj HTML', Formatting: 'Formátování', 'Formatted text': 'Formátovaný text',
  Undo: 'Zpět', Redo: 'Znovu', Bold: 'Tučné', Italic: 'Kurzíva', Underline: 'Podtržení',
  Strikethrough: 'Přeškrtnutí', Paragraph: 'Odstavec',
  'Heading 1': 'Nadpis 1', 'Heading 2': 'Nadpis 2', 'Heading 3': 'Nadpis 3',
  Quote: 'Citace', 'Code block': 'Předformátovaný blok', 'Bullet list': 'Odrážky',
  'Numbered list': 'Číslovaný seznam', Checklist: 'Zaškrtávací seznam',
  'Align left': 'Zarovnat vlevo', 'Align center': 'Zarovnat na střed', 'Align right': 'Zarovnat vpravo',
  'Table actions': 'Úpravy tabulky', 'Insert 2 × 2 table': 'Vložit tabulku 2 × 2',
  'Add row': 'Přidat řádek', 'Remove row': 'Odebrat řádek', 'Add column': 'Přidat sloupec',
  'Remove column': 'Odebrat sloupec', 'Merge cells': 'Sloučit buňky', 'Split cell': 'Rozdělit buňku',
  'Remove table': 'Odstranit tabulku', Link: 'Odkaz', 'Link URL': 'Adresa odkazu',
  'Apply link': 'Uložit odkaz', 'Remove link': 'Odebrat odkaz', 'Invalid link URL.': 'Neplatná adresa odkazu.',
  'Emoji library': 'Výběr emoji', 'Emoji category': 'Kategorie emoji', 'Find emoji': 'Hledat emoji',
  'Recently used': 'Nedávno použité', 'All emoji': 'Všechny emoji', Faces: 'Obličeje', People: 'Lidé',
  Animals: 'Zvířata', Food: 'Jídlo', Travel: 'Cestování', Activities: 'Činnosti',
  'Nature and objects': 'Příroda a předměty', More: 'Další', Symbols: 'Symboly', Flags: 'Vlajky',
  'Unsupported or unsafe HTML was removed.': 'Nepodporované nebo nebezpečné HTML bylo odstraněno.',
  'File paste is unavailable in the rich editor.': 'Vkládání souborů do vizuálního editoru není dostupné.',
  'Editor input exceeds 1 MiB.': 'Vstup editoru přesahuje 1 MiB.',
  'Editor input has too many elements.': 'Vstup editoru obsahuje příliš mnoho prvků.',
  'Editor input exceeds the document limits.': 'Dokument přesahuje povolené limity editoru.',
  'The formatted title must contain one line.': 'Formátovaný titulek musí mít jeden řádek.',
  'Tables must have at most 200 rows and 64 columns, without nesting.': 'Tabulka může mít nejvýše 200 řádků a 64 sloupců. Vnořené tabulky nejsou podporované.',
}

export const createRichTranslator = (fnTranslate?: (sLabel: string) => string) => {
  const bCzech = /^cs(?:[-_]|$)/i.test(document.documentElement.lang)
  return (sLabel: string): string => {
    const sTranslated = fnTranslate?.(sLabel)
    if (sTranslated && sTranslated !== sLabel) return sTranslated
    return bCzech ? (oCzech[sLabel] ?? sLabel) : sLabel
  }
}
