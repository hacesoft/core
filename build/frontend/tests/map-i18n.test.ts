// @vitest-environment jsdom
// 2026-12-04 / 0.30.0 — regresní testy jazyků map. Prefixy: s = řetězec, a = pole, o = objekt.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getCoreLocale, translateAbout } from '../about-i18n'
import { translateMap, translateMapError } from '../map-i18n'
import en from '../../../src/l10n/en.json'
import cs from '../../../src/l10n/cs.json'
import de from '../../../src/l10n/de.json'
import es from '../../../src/l10n/es.json'
import fr from '../../../src/l10n/fr.json'
import itLocale from '../../../src/l10n/it.json'
import nl from '../../../src/l10n/nl.json'
import pl from '../../../src/l10n/pl.json'
import pt from '../../../src/l10n/pt.json'
import sk from '../../../src/l10n/sk.json'
import uk from '../../../src/l10n/uk.json'

const oCatalogs: Record<string, { translations: Record<string,string> }> = { en, cs, de, es, fr, it: itLocale, nl, pl, pt, sk, uk }
const aKeys = Object.keys(en.translations).sort()
afterEach(() => { vi.unstubAllGlobals(); document.documentElement.lang = '' })

describe('Map localization', () => {
  it.each(Object.keys(oCatalogs))('uses complete, compatible catalog %s', sLocale => {
    vi.stubGlobal('OC', { getLanguage: () => sLocale + '_XX' })
    const oCatalog = oCatalogs[sLocale]!.translations
    expect(getCoreLocale()).toBe(sLocale)
    expect(Object.keys(oCatalog).sort()).toEqual(aKeys)
    for (const sKey of aKeys) {
      expect(oCatalog[sKey]?.trim()).toBeTruthy()
      expect(oCatalog[sKey]!.match(/\{[a-zA-Z]+\}/g)?.sort() ?? []).toEqual(sKey.match(/\{[a-zA-Z]+\}/g)?.sort() ?? [])
      expect(translateAbout(sKey)).toBe(oCatalog[sKey])
    }
    expect(translateMap('Removed entries: {count} ({size}).', { count: 42, size: '2 MiB' })).toContain('42')
    expect(translateMap('Removed entries: {count} ({size}).', { count: 42, size: '2 MiB' })).not.toMatch(/\{count\}|\{size\}/)
    expect(translateMapError('Unsupported map provider.', 'Map request failed.')).toBe(oCatalog['Unsupported map provider.'])
    expect(translateMapError('unrecognized server error', 'Core Maps request failed (HTTP {status}).', { status: 503 })).toContain('503')
  })

  it('uses the account locale, then document language, then English', () => {
    document.documentElement.lang = 'cs-CZ'
    vi.stubGlobal('OC', { getLanguage: () => 'de-DE' })
    expect(translateMap('Zoom in')).toBe('Vergrößern')
    vi.stubGlobal('OC', { getLanguage: () => '' })
    expect(translateMap('Zoom in')).toBe('Přiblížit')
    expect(translateAbout('About application')).toBe('O aplikaci')
    expect(translateAbout('This card is locked by an administrator.')).toBe('Tuto kartu uzamkl správce.')
    vi.stubGlobal('OC', { getLanguage: () => 'ja-JP' })
    expect(translateMap('Zoom in')).toBe('Zoom in')
    expect(translateMap('Map tile HTTP {status}', { status: 400 })).toBe('Map tile HTTP 400')
    expect(translateMapError('constructor', 'Map request failed.')).toBe('Map request failed.')
  })
})
