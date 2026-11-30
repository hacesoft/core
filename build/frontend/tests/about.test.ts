// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { about, updates } from '../about'

const app = { id: 'hc_stickynotes', name: 'Sticky Notes', version: '1.0.0', repository: 'https://github.com/hacesoft/StickyNotes' }
const normal = { canViewAbout: true, canViewTechnical: false, canManage: false }
const admin = { canViewAbout: true, canViewTechnical: true, canManage: true, visibility: { about: 'all', technical: 'admin' } }
const details = (policy = normal) => ({
  policy,
  app: { name: 'Žluté lístečky', version: '2.0.15', iconUrl: '/apps/hc_stickynotes/img/app.svg', repository: app.repository },
  core: { version: '0.18.8', iconUrl: '/apps/hc_shared_app_core/img/app.svg' },
  publisher: { name: 'HaCeSOFT', website: 'https://publisher.example/', iconUrl: '/apps/hc_shared_app_core/img/hacesoft.png' },
  testing: { name: 'Kytka' },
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
  expect(host.querySelectorAll('img')).toHaveLength(3)
  const rows = Array.from(host.querySelectorAll('table tr'))
  expect(rows.every(row => row.children.length === 3)).toBe(true)
  expect(rows.filter(row => row.children[2]?.querySelector('img')).map(row => row.firstElementChild?.textContent))
    .toEqual(['HC Shared App Core', 'Publisher'])
  expect(Array.from(host.querySelectorAll('a'), link => link.href)).toEqual(['https://publisher.example/', app.repository])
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
  expect(host.querySelector('header, form, a')).toBeNull()
  expect(host.textContent).not.toContain('1.0.0')
  view.destroy()
  dispose()
})

it('saves both global values with Nextcloud CSRF and restores the documented defaults', async () => {
  const fetch = vi.fn().mockImplementation((path: string, init: RequestInit) => {
    if (init.method === 'PUT') return response({ ...admin, visibility: JSON.parse(String(init.body)) })
    return response(path.endsWith('/policy') ? admin : details(admin))
  })
  vi.stubGlobal('fetch', fetch)
  const host = document.createElement('div')
  const otherAppButton = document.createElement('button')
  const dispose = about.bindVisibility(otherAppButton)
  const view = about.mount(host, { app })
  await vi.waitFor(() => expect(host.querySelector('fieldset')).not.toBeNull())
  const form = host.querySelector('form')!
  const [visibility, technical] = Array.from(form.querySelectorAll('select'))
  visibility!.value = 'admin'
  technical!.value = 'all'
  form.dispatchEvent(new Event('submit', { cancelable: true }))
  await vi.waitFor(() => expect(form.textContent).toContain('Settings saved'))
  expect(otherAppButton.hidden).toBe(false)
  const writes = () => fetch.mock.calls.filter(([, init]) => init.method === 'PUT')
  expect(writes()[0]).toEqual([
    '/nc/index.php/apps/hc_shared_app_core/api/v1/about/policy',
    expect.objectContaining({ headers: expect.objectContaining({ requesttoken: 'nextcloud-token' }), body: '{"about":"admin","technical":"all"}' }),
  ])
  form.querySelector<HTMLButtonElement>('[type="button"]')!.click()
  await vi.waitFor(() => expect(visibility?.value).toBe('all'))
  expect(technical?.value).toBe('admin')
  expect(writes()[1]?.[1].body).toBe('{"about":"all","technical":"admin"}')
  view.destroy()
  dispose()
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
  expect(host.querySelector('a')).toBeNull()
  expect(host.querySelectorAll('img')).toHaveLength(3)
  view.destroy()
})
