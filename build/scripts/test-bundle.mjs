// 2026-12-12 / 0.31.6: očekávaná verze z metadat; kontrola nového API výšek.
// Předpony nových kontrol: o = objekt, s = řetězec.
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import { assertCoreIdentity } from './core-identity.mjs'

const source = await readFile(new URL('../../src/js/hc_shared_app_core.js', import.meta.url), 'utf8')
const browser = { console }
browser.window = browser
vm.runInNewContext(source, browser)

const core = browser.HcSharedAppCore
assertCoreIdentity(core)
for (const method of ['watchLocation', 'followLocation']) {
  if (typeof core?.maps?.[method] !== 'function') throw new Error('Missing maps.' + method)
}
if (!core.layout || !core.about || !core.updates || !core.maps || !core.maps.favorites || !core.maps.providers || !core.maps.diagnostics || !core.maps.cache || typeof core.maps.cache.openSettings !== 'function' || !core.concurrency || typeof core.concurrency.withExpectedRevision !== 'function' || typeof core.concurrency.isConflict !== 'function' || typeof core.concurrency.resolveConflict !== 'function' || typeof core.concurrency.watchRevision !== 'function') {
  throw new Error('Built bundle is missing required Core modules or methods.')
}

for (const member of ['assertCompatible', 'events', 'config', 'logger', 'workspace', 'dialogs', 'notifications', 'toolbar', 'forms', 'settings', 'picker']) {
  if (core[member] === undefined) {
    throw new Error('Built bundle is missing public member: ' + member)
  }
}

core.assertCompatible('0.1.0')
console.log('Bundle smoke test passed: window.HcSharedAppCore ' + core.version)

for (const [owner, methods] of [
 [core.layout,['observe','createAppLayout','createView','createPanel','createScrollArea','createSplitView','createSurface']],
 [core.maps,['mount','tileTemplate','watchLocation','followLocation']],
 [core.maps.favorites,['list','add','update','remove']],
 [core.about,['register','mount']],
 [core.editor,['create','createRich','render']],
]) for(const method of methods) if(typeof owner[method] !== 'function') throw Error('Documented public method missing: '+method)
if ('create' in core.layout) throw Error('Unexpected layout.create API')

// 2026-12-06 / 0.31.5: additive GPX API.
for (const sMethod of ['parse', 'parseFit', 'parseFile', 'archiveFiles', 'distance', 'analyze', 'sample', 'correctElevation']) if (typeof core.tracks?.[sMethod] !== 'function') throw Error('Missing tracks.' + sMethod)
