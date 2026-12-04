// @vitest-environment jsdom
// 2026-12-04 / 0.30.2 — ověření loga testerky v plném i omezeném About.
// Předpony: o = objekt/HTML prvek, s = řetězec.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { about, updates } from '../about'
import sTestingLogo from '../../../src/img/logo_kytka.webp?inline'

const app = { id: 'hc_stickynotes', name: 'Sticky Notes', version: '1.0.0', repository: 'https://github.com/hacesoft/StickyNotes' }
const normal = { canViewAbout: true, canViewTechnical: false, canManage: false }
const admin = { canViewAbout: true, canViewTechnical: true, canManage: true, visibility: { about: 'all', technical: 'admin' } }
const details = (policy = normal) => ({
  policy,
  app: { name: 'Žluté lístečky', version: '2.0.15', iconUrl: '/apps/hc_stickynotes/img/app.svg', repository: app.repository },
  core: { version: '0.18.8', iconUrl: '/apps/hc_shared_app_core/img/app.svg' },
  publisher: { name: 'HaCeSOFT', website: 'https://publisher.example/', iconUrl: '/apps/hc_shared_app_core/img/hacesoft.png' },
  testing: { name: 'Kytka', iconUrl: '/apps/hc_shared_app_core/api/v1/about/logos/kytka' },
})
const response = (body: unknown, status = 200) => Promise.resolve({ ok: status < 400, status, json: async () => body })

beforeEach(() => {
  vi.stubGlobal('OC', { requestToken: 'nextcloud-token', generateUrl: (path: string) => '/nc/index.php' + path })
})
afterEach(() => vi.unstubAllGlobals())

it('uses installed metadata, links and logos with no external update requests for v1 consumers', async () => {
  const fetch = vi.fn().mockImplementation(() => response(details()))
  vi.stubGlobal('fetch', fetch)
  about.register(app)
  const host = document.createElement('div')
  const view = about.mount(host, { checkUpdates: true, endpoint: '/legacy-release', showMapsRuntime: true })
  await vi.waitFor(() => expect(host.textContent).toContain('2.0.15'))
  expect(host.textContent).toContain('0.18.8')
  expect(host.textContent).toContain('Žluté lístečky')
  expect(host.textContent).toContain('HaCeSOFT')
  expect(host.textContent).toContain('Kytka')
  expect(host.textContent).not.toContain('1.0.0')
  expect(host.querySelector('form')).toBeNull()
  expect(host.querySelectorAll('img')).toHaveLength(4)
  const rows = Array.from(host.querySelectorAll('table tr'))
  expect(rows.every(row => row.children.length === 3)).toBe(true)
  expect(rows.filter(row => row.children[2]?.querySelector('img')).map(row => row.firstElementChild?.textContent))
    .toEqual(['HC Shared App Core', 'Publisher', 'Testing'])
  const oTestingRow = rows.find(oRow => oRow.firstElementChild?.textContent === 'Testing')
  expect(oTestingRow?.querySelector('.hc-shared-app-core-about__logo img')?.getAttribute('src')).toBe(sTestingLogo)
  expect(Array.from(host.querySelectorAll('a'), link => link.href)).toEqual(['https://github.com/hacesoft?tab=repositories', 'https://hacesoft.cz/', 'https://publisher.example/', app.repository])
  expect(await updates.check(app)).toMatchObject({ state: 'unavailable', updateAvailable: false })
  expect(await updates.check()).toMatchObject({ core: { updateAvailable: false } })
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch.mock.calls[0]?.[0]).toBe('/nc/index.php/apps/hc_shared_app_core/api/v1/about/apps/hc_stickynotes')
  view.destroy()
})

it('renders a locked card with shared credits and keeps a bound entry hidden', async () => {
  const denied = { ...normal, canViewAbout: false }
  vi.stubGlobal('fetch', vi.fn().mockImplementation((path: string) => (path.endsWith('/policy') ? response(denied) : response({ policy: denied, publisher: details().publisher, testing: details().testing }, 403))))
  const host = document.createElement('div')
  const button = document.createElement('button')
  const dispose = about.bindVisibility(button)
  const view = about.mount(host, { app })
  await view.refresh()
  expect(button.hidden).toBe(true)
  expect(host.hidden).toBe(false)
  expect(host.querySelector('[role="status"]')?.textContent).toBe('This card is locked by an administrator.')
  expect(Array.from(host.querySelectorAll('th[scope=row]'), el => el.textContent)).toEqual(['Publisher', 'Testing'])
  expect(host.textContent).toContain('HaCeSOFT')
  expect(host.textContent).toContain('Kytka')
  expect(host.querySelector('header, form')).toBeNull()
  const links = Array.from(host.querySelectorAll<HTMLAnchorElement>('.hc-shared-app-core-about__publisher-link'))
  expect(links.map(link => link.href)).toEqual(['https://github.com/hacesoft?tab=repositories', 'https://hacesoft.cz/'])
  expect(links.every(link => link.target === '_blank' && link.rel === 'noopener noreferrer')).toBe(true)
  expect(links[1]?.querySelector('img')).not.toBeNull()
  expect(host.querySelectorAll('.hc-shared-app-core-about__logo img')).toHaveLength(2)
  expect(host.querySelector('tr:last-child .hc-shared-app-core-about__logo img')?.getAttribute('src')).toBe(sTestingLogo)
  expect(host.textContent).not.toContain('1.0.0')
  view.destroy()
  dispose()
})

it('uses independent app policies and keeps administration outside About', async () => {
  let bRestricted = false
  const sOtherId = 'hc_homewiki'
  const fetch = vi.fn().mockImplementation((path: string) => {
    if (path.endsWith('/' + sOtherId + '/policy')) return response(normal)
    if (path.endsWith('/' + app.id + '/policy')) return response({ ...normal, canViewAbout: !bRestricted })
    if (bRestricted) return response({ ...details(), policy: { ...normal, canViewAbout: false } }, 403)
    return response(details(admin))
  })
  vi.stubGlobal('fetch', fetch)
  const host = document.createElement('div')
  const ownButton = document.createElement('button')
  const otherAppButton = document.createElement('button')
  const dispose = about.bindVisibility(ownButton, 'about', app.id)
  const disposeOther = about.bindVisibility(otherAppButton, 'about', sOtherId)
  const view = about.mount(host, { app })
  await vi.waitFor(() => {
    expect(host.querySelector('table')).not.toBeNull()
    expect(ownButton.hidden).toBe(false)
    expect(otherAppButton.hidden).toBe(false)
  })
  expect(host.querySelector('form, select, button')).toBeNull()
  bRestricted = true
  await about.refreshPolicy(app.id)
  await vi.waitFor(() => expect(host.textContent).toContain('This card is locked by an administrator.'))
  expect(ownButton.hidden).toBe(true)
  expect(otherAppButton.hidden).toBe(false)
  expect(fetch.mock.calls.some(([, init]) => init.method === 'PUT')).toBe(false)
  view.destroy()
  dispose()
  disposeOther()
})

it('omits unsafe links and permits a per-app testing credit', async () => {
  const data = details()
  data.publisher.website = 'javascript:alert(1)'
  data.app.repository = 'data:text/html,source'
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(await response(data)))
  const host = document.createElement('div')
  const view = about.mount(host, { app: { ...app, testing: { name: 'QA', iconUrl: 'https://elsewhere.example/logo.png' } } })
  await vi.waitFor(() => expect(host.textContent).toContain('QA'))
  expect(host.textContent).not.toContain('Kytka')
  expect(host.querySelector('a:not(.hc-shared-app-core-about__publisher-link)')).toBeNull()
  expect(host.querySelectorAll('img')).toHaveLength(3)
  expect(host.querySelector(`img[src="${sTestingLogo}"]`)).toBeNull()
  view.destroy()
})
