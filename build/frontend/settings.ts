import type { ConfigValue, CoreConfig } from './config'

export interface SettingsClient {
  load(): Promise<CoreConfig>
  save(oValues: CoreConfig): Promise<CoreConfig>
}

const validateNamespace = (sNamespace: string): string => {
  if (!/^[a-z][a-z0-9_]{1,63}$/.test(sNamespace)) {
    throw new Error('Invalid settings namespace: ' + sNamespace)
  }
  return sNamespace
}

const getRequestToken = (): string => {
  const oWindow = window as Window & { OC?: { requestToken?: string } }
  return oWindow.OC?.requestToken ?? ''
}

export const createSettingsClient = (sEndpoint: string, sNamespace: string): SettingsClient => {
  const sSafeNamespace = validateNamespace(sNamespace)
  // 0.19.1 — Keep the Nextcloud request token on this origin.
  const oEndpoint = new URL(sEndpoint, window.location.href)
  if (oEndpoint.origin !== window.location.origin || !/^https?:$/.test(oEndpoint.protocol) || oEndpoint.username || oEndpoint.password) {
    throw new Error('Settings endpoint must use the Nextcloud origin.')
  }
  const fnRequest = async (sMethod: 'GET' | 'PUT', oValues?: CoreConfig): Promise<CoreConfig> => {
    const oUrl = new URL(oEndpoint)
    oUrl.searchParams.set('namespace', sSafeNamespace)
    const oHeaders: Record<string, string> = { Accept: 'application/json' }
    const sToken = getRequestToken()
    if (sToken) oHeaders.requesttoken = sToken
    if (oValues) oHeaders['Content-Type'] = 'application/json'
    const oResponse = await fetch(oUrl.toString(), {
      method: sMethod,
      credentials: 'same-origin',
      redirect: 'error',
      cache: 'no-store',
      headers: oHeaders,
      body: oValues ? JSON.stringify({ values: oValues }) : undefined,
    })
    if (!oResponse.ok) throw new Error('Settings request failed with HTTP ' + oResponse.status + '.')
    const oPayload = await oResponse.json() as { values?: Record<string, ConfigValue> }
    return Object.freeze({ ...(oPayload.values ?? {}) })
  }
  return Object.freeze({
    load: () => fnRequest('GET'),
    save: (oValues: CoreConfig) => fnRequest('PUT', oValues),
  })
}

export const settings = Object.freeze({ create: createSettingsClient })
