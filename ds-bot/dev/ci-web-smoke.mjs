// Starts the built source Web profile and checks a locally authenticated DS Bot route.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'

const shellScript = fileURLToPath(import.meta.url)
const plugin = resolve(dirname(shellScript), '..')
assert(process.env.DSH_HARNESS, 'Set DSH_HARNESS to the tested Core source checkout')
const core = realpathSync.native(process.env.DSH_HARNESS)
const coreRequire = createRequire(join(core, 'apps/cli/package.json'))
const link = file => pathToFileURL(file).href
const requestTimeoutMs = 45_000

if (process.argv[2] === '--host') {
  const { runProfile } = await import(link(coreRequire.resolve('@deepseek-ai/dsh/profile-boot')))
  const { loadLayeredEnv } = await import(link(coreRequire.resolve('@deepseek-ai/dsh-app-boot')))
  // CI builds the Host and Web targets separately. The built Web assets already
  // contain their client environment, and no aggregate build record is needed.
  const port = Number(process.argv[3])
  const app = await runProfile({
    environment: loadLayeredEnv('dsh', process.env.DSH_HOME),
    profile: 'web',
    args: ['--no-open', '--host', '127.0.0.1', '--port', String(port)],
    patchFiles: [],
  })
  process.once('message', async command => {
    assert.equal(command, 'shutdown')
    await app.shutdown.shutdown(0)
    process.disconnect?.()
  })
  const entries = []
  app.ctx.emit(app.ctx.webServer, 'webserver/entry-url', 'http://127.0.0.1:' + port, entries)
  const entry = entries.find(item => item.label === 'dsh web')
  assert(entry, 'Source Web did not publish its authenticated entry')
  process.send(entry.url)
} else {
  assert(existsSync(join(core, 'apps/web/dist/index.html')), 'Build the Core Web assets before running the DS Bot Web smoke')
  const temp = realpathSync.native(tmpdir())
  const home = mkdtempSync(join(temp, 'ds-bot-ci-web-'))
  const profile = join(home, 'profiles', 'web')
  const modules = join(profile, 'node_modules')
  mkdirSync(modules, { recursive: true })
  symlinkSync(plugin, join(modules, 'ds-bot'), process.platform === 'win32' ? 'junction' : 'dir')
  writeFileSync(join(profile, 'package.json'), JSON.stringify({
    name: 'dsh-profile-web',
    private: true,
    dependencies: { 'ds-bot': 'link:' + plugin },
    dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', 'ds-bot'] } },
  }))
  // The Bot receipt fixture uses its loopback Web client and never launches the native computer-use provider.
  writeFileSync(join(profile, 'cordis.patch.yml'), '- id: ui-cua\n  config:\n    enabled: false\n')
  const portLease = createServer()
  portLease.listen(0, '127.0.0.1')
  await once(portLease, 'listening')
  const { port } = portLease.address()
  await new Promise((done, reject) => portLease.close(error => error ? reject(error) : done()))
  const inherited = /^(?:PATH|PATHEXT|SYSTEMROOT|SYSTEMDRIVE|WINDIR|PROGRAMDATA|COMSPEC|PROGRAMFILES(?:\(X86\))?|NUMBER_OF_PROCESSORS|PROCESSOR_ARCHITECTURE)$/i
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => inherited.test(name)))
  Object.assign(env, {
    DSH_HARNESS: core,
    DSH_HOME: home,
    DSH_SOURCE_ROOT: core,
    DSH_TELEMETRY_DISABLED: '1',
    TSX_TSCONFIG_PATH: join(core, 'tsconfig.json'),
    USERPROFILE: home,
    HOME: home,
    TEMP: home,
    TMP: home,
    APPDATA: join(home, 'roaming'),
    LOCALAPPDATA: join(home, 'local'),
  })
  const child = spawn(process.execPath, [
    '--import', link(coreRequire.resolve('tsx/esm')),
    '--import', link(join(plugin, 'test/harness-resolve.mjs')),
    shellScript, '--host', String(port),
  ], { env, cwd: home, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] })
  const exited = once(child, 'exit').then(([code, signal]) => ({ code, signal }))
  let output = ''
  for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => { output = (output + chunk).slice(-6000) })
  let ready = false
  let probeError
  try {
    const entry = await Promise.race([once(child, 'message').then(([value]) => value), exited, delay(120_000, undefined, { ref: false })])
    assert.equal(typeof entry, 'string', 'Source Web did not become ready')
    ready = true
    const origin = 'http://127.0.0.1:' + port
    assert.equal(new URL(entry).origin, origin)
    const login = await fetch(entry, { redirect: 'manual', signal: AbortSignal.timeout(requestTimeoutMs) })
    assert.equal(login.status, 303)
    const cookie = login.headers.getSetCookie().map(value => value.split(';')[0]).join('; ')
    assert(cookie)
    const headers = { cookie, origin, referer: origin + '/', 'sec-fetch-site': 'same-origin' }
    const web = await fetch(origin, { headers, signal: AbortSignal.timeout(requestTimeoutMs) })
    assert.equal(web.status, 200)
    const callBot = async (endpoint, payload = {}) => {
      const response = await fetch(origin + '/api/bot', {
        method: 'POST',
        headers: { ...headers, 'content-type': 'application/json' },
        body: JSON.stringify({ endpoint, payload }),
        signal: AbortSignal.timeout(requestTimeoutMs),
      }).catch(error => { throw new Error(`${endpoint}: Bot request failed`, { cause: error }) })
      assert.equal(response.status, 200)
      const result = await response.json()
      assert.equal(result.ok, true, `${endpoint}: ${result.error?.message ?? 'request failed'}`)
      return result.value
    }
    await callBot('state')
    const bot = await callBot('create-bot', { name: 'Receipt test' })
    const { botScopeId } = await callBot('rabi-automation-catalog', { schemaVersion: 1 })
    const delivery = {
      schemaVersion: 1, botScopeId, botId: bot.id, deliveryId: 'web-smoke-receipt', message: 'Receipt fixture',
    }
    const receipt = await callBot('rabi-automation-reconcile', delivery)
    assert.equal(receipt.state, 'not_found')
    const accepted = await callBot('rabi-automation-deliver', delivery)
    assert.equal(accepted.state, 'accepted')
    assert.equal(accepted.requestId, delivery.deliveryId)
    assert.ok(accepted.sessionId)
    const confirmed = await callBot('rabi-automation-reconcile', delivery)
    assert.equal(confirmed.state, 'accepted')
    assert.equal(confirmed.sessionId, accepted.sessionId)
    const repeated = await callBot('rabi-automation-deliver', delivery)
    assert.equal(repeated.state, 'accepted')
    assert.equal(repeated.sessionId, accepted.sessionId)
    const conflict = await callBot('rabi-automation-reconcile', { ...delivery, message: 'Different fixture' })
    assert.equal(conflict.state, 'conflict')
    const client = readFileSync(join(plugin, 'client.js'), 'utf8')
    const built = client.replace(/(?:\r?\n)?\/\/[#@] sourceMappingURL=[^\r\n]*\r?\n?$/u, '')
    const routes = new Set()
    for (const match of (await web.text()).matchAll(/<(?:script|link)\b[^>]*(?:src|href)=["']([^"']+)["']/gu)) {
      const url = new URL(match[1].replaceAll('&amp;', '&'), origin)
      if (url.pathname === '/plugins/') {
        assert.equal(url.origin, origin)
        routes.add(url)
      }
    }
    assert(routes.size, 'The Web page has no plugin resource')
    const bodies = await Promise.all([...routes].map(async route => {
      const response = await fetch(route, { headers, signal: AbortSignal.timeout(requestTimeoutMs) })
      assert.equal(response.status, 200)
      return response.text()
    }))
    assert(bodies.some(body => body.includes(built)), 'The Web profile did not serve the built DS Bot client')
    console.log('Source Web served the built client and returned a native DS Bot receipt result')
    if (process.argv.includes('--check-navigation')) await checkNavigation(entry)
  } catch (error) {
    probeError = error
    console.error(output.replace(/([?&](?:token|key)=)[A-Za-z0-9_-]+/giu, '$1[redacted]'))
    throw error
  } finally {
    if (ready && child.connected) child.send('shutdown')
    else if (child.exitCode === null && child.signalCode === null) child.kill()
    const ended = await Promise.race([exited, delay(30_000, undefined, { ref: false })])
    if (ended === undefined) {
      child.kill()
      await exited
      throw new Error('Source Web did not stop after shutdown', { cause: probeError })
    }
    if (ready) assert.deepEqual(ended, { code: 0, signal: null })
    assert.equal(dirname(realpathSync.native(home)), temp)
    rmSync(home, { recursive: true, maxRetries: 8, retryDelay: 50 })
  }
}

async function checkNavigation(entry) {
  const { chromium } = await import('playwright-core')
  const browser = await chromium.launch(process.env.BROWSER_EXECUTABLE_PATH
    ? { executablePath: process.env.BROWSER_EXECUTABLE_PATH }
    : { channel: 'chrome' })
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'en-US' })
    const origin = new URL(entry).origin
    await page.route('**/*', route => (new URL(route.request().url()).origin === origin ? route.continue() : route.abort()))
    await page.addInitScript(() => localStorage.setItem('ds-bot:surface', 'bot'))
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(entry, { waitUntil: 'domcontentloaded' })
    const workbench = page.locator('.bt-workbench')
    const nav = page.getByRole('button', { name: 'DS Bot', exact: true })
    const sidebarToggle = page.locator('[data-sidebar-toggle]')
    const back = workbench.getByRole('button', { name: /back to DSH|返回 DSH/i })
    await nav.waitFor()
    await dismissTestNotices(page)
    await workbench.waitFor({ state: 'hidden' })
    await nav.click()
    await workbench.waitFor()
    await page.locator('[data-sidebar-collapsed]').first().waitFor()
    await workbench.getByRole('region', { name: /Bot list|Bot 列表/i }).waitFor()
    await dismissTestNotices(page)
    await sidebarToggle.click()
    await page.locator('[data-sidebar-collapsed]').first().waitFor({ state: 'detached' })
    await workbench.waitFor()
    await back.click()
    await workbench.waitFor({ state: 'hidden' })
    assert.equal(await nav.getAttribute('aria-current'), null)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await nav.waitFor()
    await workbench.waitFor({ state: 'hidden' })
    assert.equal(await page.evaluate(() => localStorage.getItem('ds-bot:panel')), '')
    await page.evaluate(() => localStorage.setItem('ds-bot:panel', 'ds-bot'))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await workbench.waitFor()
    await page.locator('[data-sidebar-collapsed]').first().waitFor()
    assert.deepEqual(errors, [])
    console.log('Native sidebar opens and leaves the DS Bot panel, with manual expansion and refresh restore')
  } finally {
    await browser.close()
  }
}

async function dismissTestNotices(page) {
  const preview = page.getByRole('dialog', { name: 'Preview Notice' })
  const privacy = page.getByRole('dialog', { name: 'Help improve DS Bot' })
  const release = page.locator('.bt-rn-close')
  // This fresh test profile has no prior acknowledgement. Decline all telemetry.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const notice = await Promise.any([preview, privacy, release].map(async dialog => {
      await dialog.waitFor({ timeout: 1800 })
      return dialog
    })).catch(() => null)
    if (!notice) return
    if (await release.isVisible()) {
      await release.click()
      await release.waitFor({ state: 'hidden' })
      continue
    }
    const stopPreview = await preview.isVisible()
    const dialog = stopPreview ? preview : privacy
    await dialog.getByRole('button', { name: stopPreview ? 'Continue' : 'Turn all off', exact: true }).click()
    await dialog.waitFor({ state: 'hidden' })
  }
}
