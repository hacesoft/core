// 0.19.0 — About labels. Prefixes: a = array, i = index, o = object, s = string.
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

/** Prefer the Nextcloud account language, with English as the default. */
export const translateAbout = (sText: string): string => {
  const oNextcloud = (window as Window & { OC?: { getLanguage?: () => string } }).OC
  const sLocale = (oNextcloud?.getLanguage?.() || document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0]!
  return oTranslations[sLocale]?.translations[sText] ?? sText
}
