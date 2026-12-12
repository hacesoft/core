// 2026-12-12 / 0.31.6: společná kontrola identity sestaveného Core.
// Předpony: o = objekt, s = řetězec.
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

// Verze package.json je při vydání ověřena proti autoritativnímu info.xml
// skriptem scripts/check-appstore-metadata.py ještě před sestavením.
const oPackage = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
export const sExpectedCoreVersion = oPackage.version
assert.match(sExpectedCoreVersion, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/, 'Invalid Core package version')

/** Ověří veřejný objekt Core, jeho přesnou verzi a generaci API.
 * Vstup: oCore – objekt zveřejněný skutečně sestaveným balíčkem.
 * Výstup: žádný; při chybě vyvolá výjimku s přesnou diagnostikou. */
export function assertCoreIdentity(oCore) {
  assert.ok(oCore && typeof oCore === 'object', 'Built bundle does not publish window.HcSharedAppCore')
  assert.equal(oCore.version, sExpectedCoreVersion, 'Built Core version differs from package.json')
  assert.equal(oCore.apiVersion, 1, 'Built Core API version mismatch')
}
