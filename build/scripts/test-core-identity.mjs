// 2026-12-12 / 0.31.6: regresní test identity Core bez závislosti na Vite.
// Předpony: o = objekt, s = řetězec, fn = funkce.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assertCoreIdentity, sExpectedCoreVersion } from './core-identity.mjs'

/** Ověří, že kontrola přijímá aktuální verzi a odmítá nesprávnou identitu.
 * Vstup: syntetické objekty Core; výstup: výsledek čtyř regresních kontrol. */
function fnCheckIdentity() {
  const oCurrent = { version: sExpectedCoreVersion, apiVersion: 1 }
  assert.doesNotThrow(() => assertCoreIdentity(oCurrent))
  assert.throws(() => assertCoreIdentity({ ...oCurrent, version: sExpectedCoreVersion + '-old' }), /version differs/)
  assert.throws(() => assertCoreIdentity({ ...oCurrent, apiVersion: 2 }), /API version mismatch/)
  assert.throws(() => assertCoreIdentity(undefined), /does not publish window/)
}

test('Core identity accepts only the current package version and API 1', fnCheckIdentity)
