import type {} from '../../../frontend/index'

const fShowError = (oRoot: HTMLElement, sMessage: string): void => {
  const oPanel = document.createElement('section')
  oPanel.setAttribute('role', 'alert')
  const oTitle = document.createElement('h1'); oTitle.textContent = 'Aplikaci nelze spustit'
  const oText = document.createElement('p'); oText.textContent = sMessage
  const oLink = document.createElement('a'); oLink.href = 'https://github.com/hacesoft/core/releases'; oLink.textContent = 'Stáhnout Shared App Core'
  oPanel.append(oTitle, oText, oLink); oRoot.replaceChildren(oPanel)
}

/** Ovládání v nastavení této aplikace. Core po uložení znovu načte její pravidlo. */
const fAddAboutVisibility = (oRoot: HTMLElement, oContent: HTMLElement, oCore: NonNullable<Window['HcSharedAppCore']>): void => {
  const sUrl = oRoot.dataset.aboutVisibilityUrl
  if (!sUrl) return
  const oNextcloud = (window as Window & { OC?: { requestToken?: string } }).OC
  void oCore.about.getPolicy().then(oPolicy => {
    if (!oRoot.isConnected || !oPolicy.canManage || !oPolicy.visibility) return
    const oLabel = document.createElement('label')
    const oToggle = document.createElement('input')
    oToggle.type = 'checkbox'
    oToggle.checked = oPolicy.visibility.about === 'admin'
    oLabel.append(oToggle, ' Omezit About této aplikace na správce')
    oContent.append(oLabel)
    oToggle.addEventListener('change', async () => {
      const bRestricted = oToggle.checked
      oToggle.disabled = true
      try {
        const oResponse = await fetch(sUrl, {
          method: 'PUT',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json', requesttoken: oNextcloud?.requestToken ?? '' },
          body: JSON.stringify({ visibility: bRestricted ? 'admin' : 'all' }),
        })
        if (!oResponse.ok) throw new Error('Zápis nastavení selhal')
      } catch {
        oToggle.checked = !bRestricted
        oCore.notifications.error('Viditelnost About se nepodařilo uložit.')
        oToggle.disabled = false
        return
      }
      oToggle.disabled = false
      void oCore.about.refreshPolicy('hc_example_app').catch(() =>
        oCore.notifications.error('Uloženo. Viditelnost se projeví po obnovení stránky.'))
    })
  }).catch(() => undefined)
}

const fStart = (): void => {
  const oRoot = document.getElementById('hc_example_app')
  if (!oRoot) return
  const oCore = window.HcSharedAppCore
  if (!oCore) { fShowError(oRoot, 'Shared App Core není nainstalované, povolené nebo se nepodařilo načíst.'); return }
  try {
    if (oCore.apiVersion !== Number(oRoot.dataset.requiredCoreApiVersion)) throw new Error('Nekompatibilní API Shared App Core.')
    oCore.assertCompatible(oRoot.dataset.requiredCoreVersion ?? '')
  }
  catch (oError) { fShowError(oRoot, oError instanceof Error ? oError.message : 'Shared App Core není kompatibilní.'); return }
  const aCleanup: Array<() => void> = []
  oRoot.classList.add('hc-example-app')
  const oLayout = oCore.layout.createAppLayout(oRoot, { header: 'Ukázková aplikace', ariaLabel: 'Ukázková aplikace' })
  aCleanup.push(() => oLayout.destroy())
  oCore.about.register({ id: 'hc_example_app' })
  const oToolbar = oCore.toolbar.create(oLayout.elements.toolbar, {
    actions: [
      { id: 'about', label: 'O aplikaci', onClick: async () => {
        if (!(await oCore.about.getPolicy().catch(() => null))?.canViewAbout) return
        const oHost = document.createElement('div')
        const oAbout = oCore.about.mount(oHost, { heading: false })
        const oDialog = oCore.dialogs.open({ title: 'O aplikaci', content: oHost, actions: [{ label: 'Zavřít' }] })
        void oDialog.closed.then(() => oAbout.destroy())
        aCleanup.push(() => { oDialog.close(); oAbout.destroy() })
      } },
      { id: 'cache', label: 'Mapová cache', onClick: () => { const oDialog = oCore.maps.cache.openSettings(); aCleanup.push(() => oDialog.close()) } },
      { id: 'rich-editor', label: 'Vizuální editor', onClick: async () => {
        const oHost = document.createElement('div')
        try {
          const oEditor = await oCore.editor.createRich(oHost, {
            value: '<p><strong>Ukázka</strong> formátovaného textu.</p>',
          })
          if (!oRoot.isConnected) { oEditor.destroy(); return }
          const oDialog = oCore.dialogs.open({ title: 'Vizuální editor', content: oHost, size: 'large',
            actions: [{ label: 'Zavřít' }], onClose: () => oEditor.destroy() })
          aCleanup.push(() => oDialog.close())
        } catch (oError) {
          oCore.notifications.error(oError instanceof Error ? oError.message : String(oError))
        }
      } },
      { id: 'confirm', label: 'Ukázka potvrzení', onClick: async () => {
        const bAccepted = await oCore.dialogs.confirm({ title: 'Potvrzení', message: 'Potvrdit ukázkovou akci?' })
        if (document.contains(oRoot) && bAccepted) oCore.notifications.success('Akce potvrzena.')
      } },
    ],
  })
  aCleanup.push(() => oToolbar.destroy())
  for (const [sAction, sSection] of [['about', 'about'], ['cache', 'technical']] as const) {
    const oButton = oToolbar.element.querySelector<HTMLElement>(`[data-toolbar-action="${sAction}"]`)
    if (oButton) aCleanup.push(oCore.about.bindVisibility(oButton, sSection))
  }
  const oContent = oCore.layout.createScrollArea()
  const oText = document.createElement('p')
  oText.textContent = `Aplikace je spuštěna. Core ${oCore.version}, API ${oCore.apiVersion}.`
  oContent.append(oText)
  fAddAboutVisibility(oRoot, oContent, oCore)
  oLayout.elements.content.append(oContent)
  const onPageHide = (event: PageTransitionEvent): void => {
    if (event.persisted) return
    window.removeEventListener('pagehide', onPageHide)
    for (const fn of aCleanup.splice(0).reverse()) fn()
  }
  window.addEventListener('pagehide', onPageHide)
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fStart, { once: true })
else fStart()
