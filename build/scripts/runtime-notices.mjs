import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const sBuild = fileURLToPath(new URL('../', import.meta.url))
const { packages: oPackages } = JSON.parse(await readFile(join(sBuild, 'package-lock.json'), 'utf8'))
const aNotices = ['Third-party notices for HC Shared App Core runtime dependencies.']
for (const [sPath, oPackage] of Object.entries(oPackages)) {
  if (!sPath || oPackage.dev) continue
  const sInstalled = join(sBuild, sPath)
  const aFiles = (await readdir(sInstalled)).filter(sName => /^(licen[cs]e|copying|notice)([.-]|$)/i.test(sName))
  if (!aFiles.length) throw new Error('Runtime dependency lacks a license file: ' + sPath)
  const oManifest = JSON.parse(await readFile(join(sInstalled, 'package.json'), 'utf8'))
  aNotices.push(oManifest.name + ' ' + oManifest.version + ' (' + oManifest.license + ')')
  for (const sFile of aFiles) aNotices.push((await readFile(join(sInstalled, sFile), 'utf8')).trim())
}
await writeFile(new URL('../../src/js/THIRD_PARTY_NOTICES.txt', import.meta.url), aNotices.join('\n\n') + '\n')
