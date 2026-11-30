/** Shared emoji picker for Markdown and rich editing. Prefixes: a = list, fn = callback, o = object, s = string. */
const EMOJI_RANGES: Array<[string, number, number]> = [
  ['Faces', 0x1f600, 0x1f64f], ['People', 0x1f900, 0x1f9ff],
  ['Animals', 0x1f400, 0x1f43f], ['Food', 0x1f950, 0x1f96f],
  ['Activities', 0x1f3a0, 0x1f3ff], ['Travel', 0x1f680, 0x1f6ff],
  ['Nature and objects', 0x1f300, 0x1f5ff], ['More', 0x1fa00, 0x1faff],
  ['Symbols', 0x2300, 0x27bf],
]
const emojiCatalog = (): Array<{ category: string; symbol: string }> => {
  const result: Array<{ category: string; symbol: string }> = [], seen = new Set<string>()
  for (const [category, start, end] of EMOJI_RANGES) for (let point = start; point <= end; point++) {
    const symbol = String.fromCodePoint(point)
    if (/\p{Emoji_Presentation}/u.test(symbol) && !/\p{Emoji_Modifier}/u.test(symbol) && !seen.has(symbol)) {
      seen.add(symbol); result.push({ category, symbol })
    }
  }
  for (const code of ['CZ','SK','DE','AT','PL','GB','US','FR','IT','ES','UA','CA','AU','JP','CN','IN','BR','EU']) {
    const symbol = [...code].map(letter => String.fromCodePoint(letter.charCodeAt(0) - 65 + 0x1f1e6)).join('')
    result.push({ category: 'Flags', symbol })
  }
  return result
}
const sRecentKey = 'hc_shared_app_core:recent-emoji'

export const createEmojiPicker = (fnLabel: (sLabel: string) => string, fnInsert: (sSymbol: string) => void) => {
  const oPanel = document.createElement('div')
  oPanel.className = 'hc-core-editor__picker'
  oPanel.hidden = true
  const oCategory = document.createElement('select')
  oCategory.setAttribute('aria-label', fnLabel('Emoji category'))
  const oSearch = document.createElement('input')
  oSearch.type = 'search'
  oSearch.placeholder = fnLabel('Find emoji')
  oSearch.setAttribute('aria-label', fnLabel('Find emoji'))
  const oGrid = document.createElement('div')
  oGrid.className = 'hc-core-editor__emoji-grid'
  const aEmoji = emojiCatalog()
  const oAvailable = new Map(aEmoji.map(oItem => [oItem.symbol, oItem]))
  let aRecent: string[] = []
  let oReturnFocus: HTMLElement | null = null
  try {
    const oSaved: unknown = JSON.parse(window.localStorage.getItem(sRecentKey) ?? '[]')
    if (Array.isArray(oSaved)) aRecent = oSaved.filter(s => typeof s === 'string' && oAvailable.has(s)).slice(0, 16)
  } catch { /* Recent emoji are optional. */ }
  for (const sCategory of ['All emoji', 'Recently used', ...new Set(aEmoji.map(oItem => oItem.category))]) {
    oCategory.add(new Option(fnLabel(sCategory), sCategory))
  }
  const fnRender = (): void => {
    oGrid.replaceChildren()
    const sQuery = oSearch.value.trim().toLowerCase()
    const aItems = oCategory.value === 'Recently used' ? aRecent.map(s => oAvailable.get(s)!) : aEmoji
    for (const oItem of aItems) {
      const sCategory = fnLabel(oItem.category)
      const aCodes = [...oItem.symbol].map(s => 'U+' + s.codePointAt(0)!.toString(16).toUpperCase())
      if (oCategory.value !== 'All emoji' && oCategory.value !== 'Recently used' && oCategory.value !== oItem.category) continue
      if (sQuery && ![sCategory, oItem.category, oItem.symbol, ...aCodes].some(s => s.toLowerCase().includes(sQuery))) continue
      const oButton = document.createElement('button')
      oButton.type = 'button'
      oButton.textContent = oItem.symbol
      oButton.title = sCategory + ' ' + aCodes.join(' ')
      oButton.setAttribute('aria-label', oItem.symbol + ' ' + oButton.title)
      oButton.addEventListener('click', () => {
        aRecent = [oItem.symbol, ...aRecent.filter(s => s !== oItem.symbol)].slice(0, 16)
        try { window.localStorage.setItem(sRecentKey, JSON.stringify(aRecent)) } catch { /* Optional history. */ }
        oPanel.hidden = true
        fnInsert(oItem.symbol)
      })
      oGrid.append(oButton)
    }
  }
  oPanel.addEventListener('keydown', oEvent => {
    if (oEvent.key !== 'Escape') return
    oEvent.preventDefault()
    oEvent.stopPropagation()
    oPanel.hidden = true
    oReturnFocus?.focus()
  })
  oSearch.addEventListener('keydown', oEvent => {
    if (oEvent.key !== 'ArrowDown') return
    oEvent.preventDefault()
    oGrid.querySelector('button')?.focus()
  })
  oGrid.addEventListener('keydown', oEvent => {
    const aButtons = Array.from(oGrid.querySelectorAll('button'))
    const nIndex = aButtons.indexOf(document.activeElement as HTMLButtonElement)
    if (nIndex === -1) return
    const nColumns = Math.max(1, getComputedStyle(oGrid).gridTemplateColumns.trim().split(/\s+/).length)
    const nOffset = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -nColumns, ArrowDown: nColumns } as Record<string, number>)[oEvent.key]
    if (nOffset === undefined) return
    oEvent.preventDefault()
    aButtons[Math.max(0, Math.min(nIndex + nOffset, aButtons.length - 1))]?.focus()
  })
  oCategory.addEventListener('change', fnRender)
  oSearch.addEventListener('input', fnRender)
  oPanel.append(oCategory, oSearch, oGrid)
  return {
    element: oPanel,
    toggle(): void {
      oPanel.hidden = !oPanel.hidden
      if (!oPanel.hidden) {
        oReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
        fnRender()
        oSearch.focus()
      }
    },
    setReadOnly(bValue: boolean): void {
      oCategory.disabled = bValue
      oSearch.disabled = bValue
      if (bValue) oPanel.hidden = true
    },
  }
}
