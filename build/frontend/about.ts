/// <reference types="vite/client" />
// 0.19.0 — Shared About and application-owned visibility.
// 2026-12-04 / 0.30.2 — původní logo testerky Kytky ve společné kartě About.
// Prefixes: a = array, b = boolean, fn = function, i = number, o = object, s = string.
import { translateAbout as tr } from './about-i18n'
import { maps } from './maps'
import sPublisherLogo from '../../src/img/hacesoft.gif?inline'
import sCoreLogo from '../../src/img/app.svg?inline'
import sTestingLogo from '../../src/img/logo_kytka.webp?inline'

export interface ComponentInfo {
  id: string
  name?: string
  version?: string
  repository?: string
  website?: string
  iconUrl?: string
  testing?: { name: string; iconUrl?: string }
  releaseNotes?: string
  documentation?: string
}

export interface ApplicationRegistration extends ComponentInfo {
  core?: string
}

type Visibility = 'all' | 'admin'
type VisibilitySettings = { about: Visibility; technical: Visibility }
type AboutPolicy = {
  canViewAbout: boolean
  canViewTechnical: boolean
  canManage: boolean
  visibility?: VisibilitySettings
}

type AboutDetails = {
  policy: AboutPolicy
  app: { name: string | null; version: string | null; iconUrl: string | null; repository: string | null; website: string | null }
  core: { version: string | null; iconUrl: string | null }
} & AboutCredits

type AboutCredits = {
  publisher: { name: string; iconUrl: string | null; website?: string }
  testing: { name: string; iconUrl: string | null }
}
type LockedAbout = AboutCredits & { policy: AboutPolicy }

export interface AboutOptions {
  app?: ComponentInfo
  heading?: string | false
  showMapsRuntime?: boolean
  // Accepted for compatibility with consumers of contract v1.
  requiredCoreVersion?: string
  coreRepository?: string
  endpoint?: string
  checkUpdates?: boolean
}

type UpdateResult = Readonly<ComponentInfo & {
  current: string; latest: null; latestVersion: null; latestUrl: string
  state: 'unavailable'; updateAvailable: false; checkedAt: null
  cached: false; stale: false; source: null; sourceUrl: null; fileName: null
}>
type UpdateSummary = Readonly<{ app: UpdateResult; core: UpdateResult }>
type UpdateCheckOptions = ComponentInfo & { endpoint?: string; refresh?: boolean }

export interface AboutController {
  readonly element: HTMLElement
  refresh(bLegacyRefresh?: boolean): Promise<UpdateSummary>
  destroy(): void
}

const sCoreId = 'hc_shared_app_core'
const sCoreName = 'HC Shared App Core'
const sPolicyEvent = 'hc-shared-app-core-about-policy'
const sPublisherRepositories = 'https://github.com/hacesoft?tab=repositories'
const sPublisherHomepage = 'https://hacesoft.cz/'
let oRegisteredApplication: Readonly<ApplicationRegistration> | null = null
const oPolicyRequests = new Map<string, Promise<AboutPolicy>>()

const nextcloud = () => (window as Window & {
  OC?: { generateUrl?: (sPath: string) => string }
}).OC

const request = (sResource: string): Promise<Response> => {
  const sPath = '/apps/hc_shared_app_core/api/v1/about/' + sResource
  return fetch(nextcloud()?.generateUrl?.(sPath) ?? sPath, {
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  })
}

const readPolicy = async (sAppId: string): Promise<AboutPolicy> => {
  const oResponse = await request(sAppId ? 'apps/' + encodeURIComponent(sAppId) + '/policy' : 'policy')
  if (!oResponse.ok) throw new Error(tr('Could not load About'))
  return oResponse.json() as Promise<AboutPolicy>
}

/** Coalesce reads for the same application without sharing policy between apps. */
const getPolicy = (sAppId = oRegisteredApplication?.id ?? ''): Promise<AboutPolicy> => {
  const oExisting = oPolicyRequests.get(sAppId)
  if (oExisting) return oExisting
  const oRequest = readPolicy(sAppId).finally(() => {
    if (oPolicyRequests.get(sAppId) === oRequest) oPolicyRequests.delete(sAppId)
  })
  oPolicyRequests.set(sAppId, oRequest)
  return oRequest
}

/** Call after the application's own settings endpoint has saved its policy. */
const refreshPolicy = async (sAppId = oRegisteredApplication?.id ?? ''): Promise<AboutPolicy> => {
  oPolicyRequests.delete(sAppId)
  const oPolicy = await getPolicy(sAppId)
  document.dispatchEvent(new CustomEvent(sPolicyEvent, { detail: { sAppId, oPolicy } }))
  return oPolicy
}

/** Keep a host menu item or technical panel in sync with server visibility. */
const bindVisibility = (oElement: HTMLElement, sSection: 'about' | 'technical' = 'about',
  sAppId = oRegisteredApplication?.id ?? ''): (() => void) => {
  let iRequest = 0
  const fnApply = (oPolicy: AboutPolicy): void => {
    oElement.hidden = !(sSection === 'about' ? oPolicy.canViewAbout : oPolicy.canViewTechnical)
  }
  const fnRefresh = async (): Promise<void> => {
    const iCurrent = ++iRequest
    try {
      const oPolicy = await getPolicy(sAppId)
      if (iCurrent === iRequest) fnApply(oPolicy)
    } catch {
      if (iCurrent === iRequest) oElement.hidden = true
    }
  }
  const fnSaved = (oEvent: Event): void => {
    const oDetail = (oEvent as CustomEvent<{ sAppId: string; oPolicy: AboutPolicy }>).detail
    if (oDetail.sAppId !== sAppId) return
    ++iRequest
    fnApply(oDetail.oPolicy)
  }
  const fnVisible = (): void => {
    if (document.visibilityState === 'visible') void fnRefresh()
  }
  oElement.classList.add('hc-shared-app-core-visibility-bound')
  oElement.hidden = true
  void fnRefresh()
  window.addEventListener('focus', fnRefresh)
  document.addEventListener('visibilitychange', fnVisible)
  document.addEventListener(sPolicyEvent, fnSaved)
  return () => {
    ++iRequest
    window.removeEventListener('focus', fnRefresh)
    document.removeEventListener('visibilitychange', fnVisible)
    document.removeEventListener(sPolicyEvent, fnSaved)
    oElement.classList.remove('hc-shared-app-core-visibility-bound')
  }
}

const registerApplication = (oApp: ApplicationRegistration): Readonly<ApplicationRegistration> => {
  if (!/^[a-z][a-z0-9_]{1,63}$/.test(oApp.id)) throw new Error('Invalid application id: ' + oApp.id)
  oRegisteredApplication = Object.freeze({ ...oApp })
  return oRegisteredApplication
}

/** Keep contract v1 callers operational after retiring update checks. */
const inactiveResult = (oComponent: ComponentInfo): UpdateResult => Object.freeze({
  ...oComponent, current: oComponent.version ?? '', latest: null, latestVersion: null,
  latestUrl: oComponent.repository ?? '', state: 'unavailable', updateAvailable: false,
  checkedAt: null, cached: false, stale: false, source: null, sourceUrl: null, fileName: null,
})
const inactiveSummary = (oApp: ComponentInfo, sCoreVersion?: string): UpdateSummary => Object.freeze({
  app: inactiveResult(oApp),
  core: inactiveResult({ id: sCoreId, name: sCoreName, version: sCoreVersion }),
})

export const checkComponentUpdate = async (oOptions: UpdateCheckOptions): Promise<UpdateResult> => inactiveResult(oOptions)
function check(): Promise<UpdateSummary>
function check(oOptions: UpdateCheckOptions): Promise<UpdateResult>
async function check(oOptions?: UpdateCheckOptions): Promise<UpdateResult | UpdateSummary> {
  return oOptions ? inactiveResult(oOptions) : inactiveSummary(oRegisteredApplication ?? { id: sCoreId })
}

const safeUrl = (sValue: string | null | undefined, sKind: 'link' | 'image'): URL | null => {
  if (!sValue) return null
  try {
    const oUrl = new URL(sValue, window.location.href)
    if (oUrl.username || oUrl.password) return null
    if (sKind === 'image') {
      return oUrl.origin === window.location.origin && /^https?:$/.test(oUrl.protocol) ? oUrl : null
    }
    return /^https?:\/\//i.test(sValue) && /^https?:$/.test(oUrl.protocol) ? oUrl : null
  } catch {
    return null
  }
}

/** The optional bundled image comes from a build-time asset import, never from metadata. */
const appendIcon = (oParent: HTMLElement, sSource?: string | null, sBundledImage?: string): void => {
  const sFallback = safeUrl(sSource, 'image')?.href
  const sImage = sBundledImage ?? sFallback
  if (!sImage) return
  const oIcon = document.createElement('img')
  oIcon.alt = ''
  oIcon.addEventListener('error', () => {
    if (sBundledImage && sFallback && oIcon.getAttribute('src') === sBundledImage) {
      oIcon.src = sFallback
    } else {
      oIcon.remove()
    }
  })
  oIcon.src = sImage
  oParent.append(oIcon)
}

const createInfoTable = (): HTMLTableElement => {
  const oTable = document.createElement('table')
  oTable.className = 'hc-shared-app-core-about__metadata'
  oTable.setAttribute('aria-label', tr('About application'))
  oTable.createTBody()
  return oTable
}

const appendRow = (oTable: HTMLTableElement, sLabel: string, xValue: string | HTMLElement,
  sIcon?: string | null, sBundledImage?: string, oLogoLink?: HTMLAnchorElement): HTMLElement => {
  const oRow = oTable.insertRow()
  const oLabel = document.createElement('th')
  const oValue = document.createElement('div')
  oLabel.scope = 'row'
  oLabel.textContent = sLabel
  oRow.append(oLabel)
  oValue.className = 'hc-shared-app-core-about__value'
  oValue.append(xValue)
  oRow.insertCell().append(oValue)
  const oLogo = oRow.insertCell()
  oLogo.className = 'hc-shared-app-core-about__logo'
  appendIcon(oLogoLink ?? oLogo, sIcon, sBundledImage)
  if (oLogoLink?.hasChildNodes()) oLogo.append(oLogoLink)
  return oValue
}

const createExternalLink = (sUrl: string): HTMLAnchorElement => {
  const oLink = document.createElement('a')
  oLink.href = sUrl
  oLink.target = '_blank'
  oLink.rel = 'noopener noreferrer'
  return oLink
}

const appendLink = (oTable: HTMLTableElement, sLabel: string, sText: string, sUrl?: string | null): void => {
  const oUrl = safeUrl(sUrl, 'link')
  if (!oUrl) return
  const oLink = createExternalLink(oUrl.href)
  oLink.textContent = sText
  appendRow(oTable, sLabel, oLink)
}

/** Přidá společné kredity a loga do tabulky; vlastní kredit aplikace nenahrazuje logem Kytky. */
const appendCredits = (oTable: HTMLTableElement, oCredits: AboutCredits, oTestingOverride?: ComponentInfo['testing']): void => {
  const oPublisher = createExternalLink(sPublisherRepositories)
  oPublisher.className = 'hc-shared-app-core-about__publisher-link'
  oPublisher.textContent = oCredits.publisher.name
  oPublisher.setAttribute('aria-label', oCredits.publisher.name + ' · GitHub')
  const oHomepage = createExternalLink(sPublisherHomepage)
  oHomepage.className = 'hc-shared-app-core-about__publisher-link'
  oHomepage.setAttribute('aria-label', oCredits.publisher.name + ' · ' + tr('Official website'))
  appendRow(oTable, tr('Publisher'), oPublisher, oCredits.publisher.iconUrl, sPublisherLogo, oHomepage)
  const oTesting = oTestingOverride ?? oCredits.testing
  const oCredit = appendRow(oTable, tr('Testing'), oTesting.name, oTesting.iconUrl,
    oTestingOverride ? undefined : sTestingLogo)
  if (!oTestingOverride) {
    const oInfo = document.createElement('details')
    const oSummary = document.createElement('summary')
    const oText = document.createElement('p')
    oSummary.textContent = 'ⓘ'
    oSummary.setAttribute('aria-label', tr('Testing acknowledgement'))
    oText.textContent = tr('Thanks for ongoing testing, verifying functionality and providing feedback during the development of HaCeSOFT applications.')
    oInfo.append(oSummary, oText)
    oCredit.append(oInfo)
  }
}

const prependHeading = (oElement: HTMLElement, oOptions: AboutOptions): void => {
  if (oOptions.heading !== false) {
    const oHeading = document.createElement('h2')
    oHeading.textContent = oOptions.heading ?? tr('About application')
    oHeading.className = 'hc-shared-app-core-about__heading'
    oElement.prepend(oHeading)
  }
}

const renderLockedAbout = (oElement: HTMLElement, oCredits: AboutCredits, oOptions: AboutOptions): void => {
  const oMessage = document.createElement('p')
  const oTable = createInfoTable()
  oMessage.setAttribute('role', 'status')
  oMessage.textContent = tr('This card is locked by an administrator.')
  appendCredits(oTable, oCredits)
  oElement.replaceChildren(oMessage, oTable)
  prependHeading(oElement, oOptions)
}

const renderAbout = (oElement: HTMLElement, oDetails: AboutDetails, oApp: ComponentInfo, oOptions: AboutOptions): void => {
  const oIdentity = document.createElement('header')
  const oName = document.createElement('strong')
  const oTable = createInfoTable()
  oIdentity.className = 'hc-shared-app-core-about__identity'
  appendIcon(oIdentity, oApp.iconUrl ?? oDetails.app.iconUrl)
  oName.textContent = oDetails.app.name || oApp.name || oApp.id
  oIdentity.append(oName)
  appendRow(oTable, tr('Application version'), oDetails.app.version ?? tr('Unavailable'))
  appendRow(oTable, sCoreName, oDetails.core.version ?? tr('Unavailable'), oDetails.core.iconUrl, sCoreLogo)
  appendCredits(oTable, oDetails, oApp.testing)
  appendLink(oTable, tr('Official website'), oDetails.publisher.name, oApp.website || oDetails.app.website || oDetails.publisher.website)
  appendLink(oTable, tr('Source code'), 'GitHub', oDetails.app.repository ?? oApp.repository)
  oElement.replaceChildren(oIdentity, oTable)
  prependHeading(oElement, oOptions)
}

const mountAbout = (oElement: HTMLElement, oOptions: AboutOptions = {}): AboutController => {
  const oApp = oOptions.app ?? oRegisteredApplication
  if (!oApp) throw new Error('No application is registered in Shared App Core About service.')
  let iRequest = 0
  let bDestroyed = false
  const bInitiallyHidden = oElement.hidden
  oElement.classList.add('hc-shared-app-core-about')
  oElement.hidden = true
  const fnRefresh = async (): Promise<UpdateSummary> => {
    if (bDestroyed) return inactiveSummary(oApp)
    const iCurrent = ++iRequest
    try {
      const oResponse = await request('apps/' + encodeURIComponent(oApp.id))
      if (bDestroyed || iCurrent !== iRequest) return inactiveSummary(oApp)
      if (oResponse.status === 403) {
        const oLocked = await oResponse.json() as LockedAbout
        if (bDestroyed || iCurrent !== iRequest) return inactiveSummary(oApp)
        if (oLocked.policy?.canViewAbout !== false || !oLocked.publisher || !oLocked.testing) {
          throw new Error(tr('Could not load About'))
        }
        renderLockedAbout(oElement, oLocked, oOptions)
        oElement.hidden = false
        return inactiveSummary(oApp)
      }
      if (!oResponse.ok) throw new Error(tr('Could not load About'))
      const oDetails = await oResponse.json() as AboutDetails
      if (bDestroyed || iCurrent !== iRequest) return inactiveSummary(oApp)
      renderAbout(oElement, oDetails, oApp, oOptions)
      oElement.hidden = false
      if (oOptions.showMapsRuntime && oDetails.policy.canViewTechnical) {
        const oStatus = document.createElement('p')
        oStatus.textContent = tr('Map cache') + ' · ' + tr('Checking shared counters…')
        oElement.append(oStatus)
        void maps.runtime.get().then(oRuntime => {
          oStatus.textContent = tr('Map cache') + ' · ' + tr(oRuntime.available ? 'Shared counters available' : 'Counters unavailable')
        }, () => { oStatus.textContent = tr('Could not check counters') })
      }
      return inactiveSummary({ ...oApp, version: oDetails.app.version ?? undefined }, oDetails.core.version ?? undefined)
    } catch {
      if (!bDestroyed && iCurrent === iRequest) {
        const oError = document.createElement('p')
        oError.setAttribute('role', 'status')
        oError.textContent = tr('Could not load About')
        oElement.replaceChildren(oError)
        oElement.hidden = false
      }
      return inactiveSummary(oApp)
    }
  }
  const fnPolicyChanged = (oEvent: Event): void => {
    if ((oEvent as CustomEvent<{ sAppId: string }>).detail.sAppId === oApp.id) void fnRefresh()
  }
  document.addEventListener(sPolicyEvent, fnPolicyChanged)
  void fnRefresh()
  return Object.freeze({
    element: oElement,
    refresh: fnRefresh,
    destroy(): void {
      bDestroyed = true
      document.removeEventListener(sPolicyEvent, fnPolicyChanged)
      oElement.replaceChildren()
      oElement.hidden = bInitiallyHidden
      oElement.classList.remove('hc-shared-app-core-about')
    },
  })
}

export const updates = Object.freeze({ check, checkComponent: checkComponentUpdate })
export const about = Object.freeze({
  register: registerApplication,
  getRegistration: () => oRegisteredApplication,
  getPolicy,
  refreshPolicy,
  bindVisibility,
  mount: mountAbout,
})
