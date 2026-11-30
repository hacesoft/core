// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { translateAbout } from '../about-i18n'

const labels = [
    "About application",
    "Application version",
    "Publisher",
    "Testing",
    "Testing acknowledgement",
    "Thanks for ongoing testing, verifying functionality and providing feedback during the development of HaCeSOFT applications.",
    "Official website",
    "Source code",
    "Administrator settings",
    "About visibility",
    "Technical information visibility",
    "All users",
    "Administrators only",
    "Save",
    "Restore defaults",
    "Settings saved",
    "Could not save settings",
    "Could not load About",
    "Unavailable",
    "Map cache",
    "Checking shared counters…",
    "Shared counters available",
    "Counters unavailable",
    "Could not check counters"
]

afterEach(() => { vi.unstubAllGlobals(); document.documentElement.lang = '' })

it.each(['cs', 'de', 'es', 'fr', 'it', 'nl', 'pl', 'pt', 'sk', 'uk'])('translates each About label in %s', locale => {
  vi.stubGlobal('OC', { getLanguage: () => locale + '_XX' })
  for (const label of labels) {
    expect(translateAbout(label)).not.toBe(label)
    expect(translateAbout(label)).toBeTruthy()
  }
})

it('prefers the user account language and falls back to English', () => {
  document.documentElement.lang = 'cs'
  vi.stubGlobal('OC', { getLanguage: () => 'en-GB' })
  expect(translateAbout('Application version')).toBe('Application version')
  vi.stubGlobal('OC', { getLanguage: () => 'ja' })
  expect(translateAbout('Application version')).toBe('Application version')
  vi.stubGlobal('OC', { getLanguage: () => '' })
  expect(translateAbout('Application version')).toBe('Verze aplikace')
  expect(translateAbout('Unknown label')).toBe('Unknown label')
})
