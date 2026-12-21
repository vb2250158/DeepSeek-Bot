import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

// #3166: a standalone shell detail can cover the Bot mode. In Web,
// the workbench itself is the selected panel and must stay selected.
const source = readFileSync(new URL('../src/client/index.js', import.meta.url), 'utf8')

function applySurfaceInShell({ embedded, initialMode, activePanelId, mode, drawerOpen = false }) {
  const start = source.indexOf('  const applySurface = ')
  assert.notEqual(start, -1)
  const end = source.indexOf('\n  const actions = ', start)
  assert.notEqual(end, -1)
  const steps = []
  let current = { mode: initialMode }
  runInNewContext(`${source.slice(start, end)}\napplySurface(mode)`, {
    mode,
    embedded,
    surface: { getSnapshot: () => current, set: update => { current = update(current) } },
    ui: { set: () => {} },
    writeMode: () => {},
    hasOpenDshDrawer: () => drawerOpen,
    ensureBotHome: () => steps.push('land'),
    ctx: { layout: {
      panelInfo: { getSnapshot: () => ({ activePanelId }) },
      toggleSidebar: () => steps.push('toggle'),
      selectPanel: id => steps.push(id),
    } },
    window: { innerWidth: drawerOpen ? 900 : 1600 },
    DSH_NARROW: 1200,
    frame: { getSnapshot: () => ({ collapsed: false }) },
  })
  return steps
}

test('returning to standalone Bot closes a shell detail before landing, while embedded Web keeps the selected workbench (#3166)', () => {
  const back = { initialMode: 'agent', mode: 'bot' }
  assert.deepEqual(applySurfaceInShell({ ...back, embedded: false, activePanelId: 'plugin-details' }), [null, 'land'])
  assert.deepEqual(applySurfaceInShell({ ...back, embedded: false, activePanelId: null }), ['land'])
  assert.deepEqual(applySurfaceInShell({ ...back, embedded: false, activePanelId: 'plugin-details', drawerOpen: true }), ['toggle', null, 'land'])
  assert.deepEqual(applySurfaceInShell({ ...back, embedded: true, activePanelId: 'ds-bot' }), ['land'])
  assert.deepEqual(applySurfaceInShell({ ...back, embedded: true, activePanelId: 'ds-bot', drawerOpen: true }), ['land'])
  assert.deepEqual(applySurfaceInShell({ embedded: false, initialMode: 'bot', activePanelId: 'plugin-details', mode: 'agent' }), [])
})
