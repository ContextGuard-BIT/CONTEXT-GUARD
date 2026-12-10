import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { URL } from 'node:url'
import { runInNewContext } from 'node:vm'

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const themeScript = html.split('</head>')[0].split('<script>')[1]?.split('</script>')[0]

function startTheme({ saved, prefersDark, storageFails }) {
  assert.ok(themeScript, 'Theme initialization runs in the document head')
  const dataset = {}
  runInNewContext(themeScript, {
    document: { documentElement: { dataset } },
    matchMedia: () => ({ matches: prefersDark }),
    localStorage: { getItem(key) {
      assert.equal(key, 'contextguard-theme')
      if (storageFails) throw new Error('Storage unavailable')
      return saved
    } },
  })
  return dataset.theme
}

test('theme applies a valid saved preference before React starts', () => {
  assert.equal(startTheme({ saved: 'dark', prefersDark: false }), 'dark')
  assert.equal(startTheme({ saved: 'light', prefersDark: true }), 'light')
})

test('theme honors the system setting when saved storage is missing or invalid', () => {
  assert.equal(startTheme({ saved: 'invalid', prefersDark: true }), 'dark')
  assert.equal(startTheme({ storageFails: true, prefersDark: false }), 'light')
})
