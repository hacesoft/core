// 0.19.0 — About labels. Prefixes: a = array, i = index, o = object, s = string.
// 2026-12-04 / 0.30.0 — společné lokalizace map, dialogů a About; b = boolean, s = řetězec, o = objekt.
import cs from '../../src/l10n/cs.json'
import de from '../../src/l10n/de.json'
import en from '../../src/l10n/en.json'
import es from '../../src/l10n/es.json'
import fr from '../../src/l10n/fr.json'
import it from '../../src/l10n/it.json'
import nl from '../../src/l10n/nl.json'
import pl from '../../src/l10n/pl.json'
import pt from '../../src/l10n/pt.json'
import sk from '../../src/l10n/sk.json'
import uk from '../../src/l10n/uk.json'

const oTranslations: Record<string, { translations: Record<string, string> }> = { cs, de, en, es, fr, it, nl, pl, pt, sk, uk }

/** Určí jazyk účtu Nextcloud, jinak dokumentu, s fallbackem EN. Bez parametrů a vedlejších účinků; vrací kód jazyka. */
export const getCoreLocale = (): string => {
  const oNextcloud = typeof window === 'undefined' ? undefined : (window as Window & { OC?: { getLanguage?: () => string } }).OC
  const sLocale = (oNextcloud?.getLanguage?.() || (typeof document === 'undefined' ? '' : document.documentElement.lang) || 'en').toLowerCase().split(/[-_]/)[0]!
  return Object.prototype.hasOwnProperty.call(oTranslations, sLocale) ? sLocale : 'en'
}

/** Ověří, zda anglický klíč sText existuje v katalogu. Vrací boolean, bez vedlejších účinků. */
export const hasCoreTranslation = (sText: string): boolean => Object.prototype.hasOwnProperty.call(oTranslations.en!.translations, sText)

/** Přeloží klíč sText do jazyka účtu, jinak anglicky. Vrací řetězec; nemění stav. */
export const translateAbout = (sText: string): string => {
  if (!hasCoreTranslation(sText)) return sText
  return oTranslations[getCoreLocale()]?.translations[sText] ?? oTranslations.en!.translations[sText] ?? sText
}
