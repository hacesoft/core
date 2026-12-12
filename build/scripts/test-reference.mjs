// 2026-12-12 / 0.31.6: společná kontrola identity před startem konzumenta.
// Předpony: o = objekt, s = řetězec.
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import { assertCoreIdentity } from './core-identity.mjs'

const sCore = await readFile(new URL('../../src/js/hc_shared_app_core.js', import.meta.url), 'utf8')
const oBrowser = { console }
oBrowser.window = oBrowser
vm.runInNewContext(sCore, oBrowser)
assertCoreIdentity(oBrowser.HcSharedAppCore)
oBrowser.HcSharedAppCore.assertCompatible('0.18.0-dev.2')
if (!oBrowser.HcSharedAppCore.concurrency || typeof oBrowser.HcSharedAppCore.concurrency.isConflict !== 'function' || typeof oBrowser.HcSharedAppCore.concurrency.watchRevision !== 'function') throw new Error('Core concurrency API is missing')
console.log('Core simple-start prerequisite: PASS')
