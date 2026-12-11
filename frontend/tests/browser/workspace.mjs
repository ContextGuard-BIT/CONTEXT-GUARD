import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { argv } from 'node:process'
import { setTimeout } from 'node:timers/promises'

const executable = argv[2]
assert.ok(executable, 'Pass the full path to the installed Chrome or Edge executable.')

const temporaryRoot = await realpath(tmpdir())
const profile = await mkdtemp(join(temporaryRoot, 'contextguard-browser-'))
const browser = spawn(executable, [
  '--headless=new', '--disable-gpu', '--disable-extensions', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore', windowsHide: true })
const stopped = new Promise((resolve) => browser.once('close', resolve))
let launchError
browser.once('error', (error) => { launchError = error })

async function waitFor(read, label) {
  const deadline = Date.now() + 15000
  while (Date.now() < deadline) {
    if (launchError) throw launchError
    const result = await read()
    if (result) return result
    await setTimeout(75)
  }
  assert.fail(`Timed out waiting for ${label}`)
}

const origin = (port) => `http://127.0.0.1:${port}`
const requests = []
const errors = []
let socket
try {
  const port = await waitFor(async () => {
    const address = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '')
    return Number(address.split('\n')[0])
  }, 'browser startup')
  const tab = await waitFor(async () => {
    const targets = await (await globalThis.fetch(`${origin(port)}/json/list`)).json()
    return targets.find((target) => target.type === 'page' && target.url === 'about:blank')
  }, 'the blank browser tab')
  socket = new globalThis.WebSocket(tab.webSocketDebuggerUrl)
  await once(socket, 'open')
  const pending = new Map()
  let messageId = 0
  socket.addEventListener('close', () => {
    for (const { reject } of pending.values()) reject(new Error('Browser closed'))
    pending.clear()
  })
  socket.addEventListener('message', ({ data }) => {
    const { id, method, params, result, error } = JSON.parse(data)
    if (id) {
      const request = pending.get(id)
      pending.delete(id)
      if (error) request.reject(new Error(error.message))
      else request.resolve(result)
    }
    if (method === 'Network.requestWillBeSent' && ['Fetch', 'XHR'].includes(params.type)) {
      const { url } = params.request
      if (/^https?:/.test(url) && !url.endsWith('/@vite/client')) requests.push(url)
    }
    if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.text)
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') errors.push(params.args.map((arg) => arg.value ?? arg.description).join(' '))
    if (method === 'Log.entryAdded' && params.entry.level === 'error') errors.push(params.entry.text)
  })
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++messageId
      pending.set(id, { resolve, reject })
      socket.send(JSON.stringify({ id, method, params }))
    })
  }
  async function read(expression) {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true })
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
    return result.result.value
  }
  const click = (selector) => read(`document.querySelector(${JSON.stringify(selector)}).click()`)
  const heading = (label) => waitFor(() => read(`document.querySelector('h1')?.textContent === ${JSON.stringify(label)}`), label)
  async function navigate(port, path, label) {
    const url = origin(port) + path
    await waitFor(async () => {
      const result = await send('Page.navigate', { url })
      if (result.errorText === 'net::ERR_ABORTED') return false
      assert.equal(result.errorText, undefined, url)
      return true
    }, `navigation to ${url}`)
    await waitFor(() => read(`location.href === ${JSON.stringify(url)}`), url)
    await heading(label)
  }

  for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await send(`${domain}.enable`)
  const views = [
    [4173, '/', 'See the context behind the claim.'],
    [4173, '/analyze', 'Analyze a claim'],
    [4173, '/results', 'Analysis results'],
    [4173, '/categories', 'Distortion categories'],
    [4173, '/how-it-works', 'How it works'],
    [4173, '/about', 'ContextGuard'],
    [4173, '/history', 'Analysis history'],
    [4173, '/admin', 'System overview'],
    [4173, '/missing', 'Page not found'],
    [5175, '/dev/results', 'Analysis results'],
    [5174, '/dev/admin', 'System overview'],
    [5174, '/dev/admin/sources', 'Trusted source corpus'],
    [5174, '/dev/admin/datasets', 'Dataset management'],
    [5174, '/dev/admin/models', 'Model registry'],
    [5174, '/dev/admin/evaluation', 'Model evaluation'],
    [5174, '/dev/admin/retrieval', 'Evidence retrieval'],
    [5174, '/dev/admin/logs', 'System and analysis logs'],
    [5174, '/dev/admin/settings', 'System capabilities'],
  ]
  const widths = [320, 360, 390, 480, 768, 1024, 1280, 1440, 1920]
  for (const theme of ['light', 'dark']) {
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] })
    for (const [server, path, label] of views) {
      await navigate(server, path, label)
      if (await read('document.documentElement.dataset.theme') !== theme) {
        await click(`button[aria-label="Switch to ${theme} theme"]`)
      }
      await waitFor(() => read(`document.documentElement.dataset.theme === "${theme}"`), `${theme} theme`)
      assert.equal(await read('document.querySelectorAll("main").length'), 1, path)
      assert.equal(await read('document.querySelectorAll("h1").length'), 1, path)
      for (const width of widths) {
        await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false })
        // Let viewport media queries and ResizeObserver callbacks run before measuring the layout.
        await send('Runtime.evaluate', {
          expression: 'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))',
          awaitPromise: true,
        })
        assert.equal(await read('document.documentElement.scrollWidth <= innerWidth'), true, `${path} ${theme} ${width}px`)
        if (path === '/dev/admin/sources' && [320, 1440].includes(width)) {
          const labelsStayTogether = await read(`(() => {
            const headers = [...document.querySelectorAll('.admin-table th button')]
            const labels = [headers.find(button => button.textContent.trim() === 'Verification'),
              document.querySelector('.admin-table .admin-text-button')]
            return labels.every(label => {
              const range = document.createRange()
              range.selectNodeContents(label.firstChild)
              return range.getClientRects().length === 1
            })
          })()`)
          assert.equal(labelsStayTogether, true, `Admin table labels at ${width}px in ${theme}`)
        }
      }
    }
    globalThis.console.log(`Verified ${views.length} views in the ${theme} theme at ${widths.length} widths.`)
  }

  await navigate(4173, '/', 'See the context behind the claim.')
  await click('#site-navigation a[href="/categories"]')
  await heading('Distortion categories')
  await waitFor(() => read('document.title === "ContextGuard | Distortion categories"'), 'category title')
  assert.equal(await read('document.querySelector("#site-navigation [aria-current=page]")?.pathname'), '/categories')
  await read('history.back()')
  await heading('See the context behind the claim.')
  await read('history.forward()')
  await heading('Distortion categories')
  const timeOrigin = await read('performance.timeOrigin')
  await send('Page.reload')
  await waitFor(() => read(`performance.timeOrigin !== ${timeOrigin}`), 'a fresh document')
  await heading('Distortion categories')
  assert.equal(await read('document.documentElement.dataset.theme'), 'dark')

  await navigate(4173, '/analyze', 'Analyze a claim')
  // The browser's counter and field errors should match the live FastAPI contract.
  async function setTextarea(selector, value) {
    await read(`(() => {
      const field = document.querySelector(${JSON.stringify(selector)})
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(field, ${JSON.stringify(value)})
      field.dispatchEvent(new Event('input', { bubbles: true }))
    })()`)
  }
  await setTextarea('#claim-text', '🌱'.repeat(4000))
  assert.equal(await read("document.querySelector('#claim-text').getAttribute('aria-invalid')"), 'false')
  assert.equal(await read("document.querySelector('#content-count').textContent"), await read("(4000).toLocaleString() + ' / ' + (4000).toLocaleString() + ' characters'"))
  await click('input[value="provided"]')
  await setTextarea('#source-passage', 'x'.repeat(30001))
  await click('.analyzer-submit-button')
  await waitFor(() => read("document.activeElement?.id === 'source-passage'"), 'focus on invalid passage')
  assert.equal(await read("document.querySelector('#source-passage').getAttribute('aria-invalid')"), 'true')
  assert.equal(await read("document.querySelector('#source-url').getAttribute('aria-invalid')"), 'false')
  await click('input[value="automatic"]')
  await read(`(() => {
    const field = document.querySelector('#claim-text')
    const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set
    set.call(field, 'A browser test draft with <em>literal text</em> and 🌱.')
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })()`)
  await click('.analyzer-submit-button')
  await waitFor(() => read('document.querySelector(".analyzer-notice")?.textContent.includes("requires a backend connection")'), 'the disconnected submission notice')
  assert.ok(await read('document.querySelector("#claim-text").value.includes("<em>literal text</em>")'))
  assert.deepEqual(await read('Object.keys(sessionStorage)'), [])

  await navigate(4173, '/admin?preview=true', 'System overview')
  await read('localStorage.setItem("contextguard-admin", "true")')
  for (const [path, label, copy] of [
    ['/admin/login', 'System overview', 'Administration access unavailable'],
    ['/admin/sources?admin=true', 'Trusted source corpus', 'Administration access unavailable'],
    ['/admin/unknown', 'Administration', 'Section not found'],
    ['/results/missing-id', 'Analysis results', 'Analysis service unavailable'],
    ['/dev/admin', 'Page not found', 'Check the address'],
    ['/dev/results', 'Page not found', 'Check the address'],
  ]) {
    await navigate(4173, path, label)
    assert.ok(await read(`document.querySelector('main').textContent.includes(${JSON.stringify(copy)})`), path)
  }
  await read('localStorage.removeItem("contextguard-admin")')
  assert.deepEqual(await read('Object.keys(localStorage)'), ['contextguard-theme'])
  assert.deepEqual(requests, [])
  assert.deepEqual(errors, [])
  globalThis.console.log('Verified production navigation, refresh, access boundaries, browser storage, and zero Fetch/XHR requests or page errors.')
} finally {
  socket?.close()
  browser.kill()
  await stopped
  const resolvedProfile = await realpath(profile).catch(() => undefined)
  if (resolvedProfile === profile && dirname(resolvedProfile) === temporaryRoot) {
    await rm(resolvedProfile, { recursive: true, force: true, maxRetries: 3 }).catch(() => {})
  }
}
