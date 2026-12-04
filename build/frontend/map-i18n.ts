// 2026-12-04 / 0.30.0 — lokalizace map přes společné katalogy Core.
// Prefixy: s = řetězec, o = objekt / neznámá hodnota, a = asociativní mapa parametrů.
import { translateAbout, hasCoreTranslation } from './about-i18n'

/** Přeloží anglický klíč sText a dosadí aParams do pojmenovaných zástupných značek.
 * Vrací prostý text; nemění stav ani HTML. Neznámé značky ponechá pro diagnostiku. */
export const translateMap = (sText: string, aParams: Record<string, string | number> = {}): string =>
  translateAbout(sText).replace(/\{([a-zA-Z]+)\}/g, (sMatch, sKey: string) =>
    Object.prototype.hasOwnProperty.call(aParams, sKey) ? String(aParams[sKey]) : sMatch)

/** Přeloží známé serverové hlášení oMessage; u neznámého použije sFallback a aParams.
 * Vrací bezpečný prostý text, bez změny HTTP kódu či dat a bez vedlejších účinků. */
export const translateMapError = (oMessage: unknown, sFallback: string, aParams: Record<string, string | number> = {}): string =>
  typeof oMessage === 'string' && hasCoreTranslation(oMessage) ? translateMap(oMessage) : translateMap(sFallback, aParams)
