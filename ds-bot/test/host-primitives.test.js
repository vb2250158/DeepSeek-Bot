import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { test } from 'node:test'

// The client reads DSH's UI primitives at run time. A name DSH drops does not fail
// the build: the call site sees undefined, and a feature gated on it switches off
// with no error (#1616: `projectUserText` went in DSH 0.2.1-alpha.3, and the user
// bubble, with its fold, time and IM tag, stopped mounting). Here every name the
// client reads is checked against what the DSH the tests run on really exports.

// Names the client reads only behind a fallback, for DSH releases on either side of
// a change. Each needs a reason, so a stale entry is easy to spot and drop.
const OPTIONAL = {
  // Releases before 0.2.1-alpha.3 drew user text with it; later ones by the
  // conversation.user.text factory (user-message.js draws with either).
  projectUserText: 'user text before DSH 0.2.1-alpha.3',
}

const harness = process.env.DSH_HARNESS
assert.ok(harness, 'The test launcher must provide the current Core source checkout')
const { parse } = createRequire(join(harness, 'packages/ptc-runtime/ptc-runtime-node/package.json'))('acorn')

// The Web loader receives the package's client.js factory. Check its top-level
// exports directly, so Web entry chunk ordering and minified identifiers do not matter.
function hostExports() {
  const source = readFileSync(join(harness, 'packages/client/ui-primitives/lib/client.js'), 'utf8')
  const program = parse(source, { ecmaVersion: 'latest', sourceType: 'script' })
  const registrations = program.body
    .filter(row => row.expression?.callee?.property?.name === 'load')
    .map(row => row.expression.arguments[0].properties)
  const entry = registrations.find(properties => !properties.some(prop => prop.key.name === 'chunk'))
  const factory = entry?.find(prop => prop.key.name === 'factory')
  assert.equal(factory?.value.type, 'ArrowFunctionExpression', 'the current primitives bundle must register a Web factory')
  const names = new Set()
  for (const row of factory.value.body.body) {
    const left = row.expression?.type === 'AssignmentExpression' ? row.expression.left : undefined
    if (left?.object?.name === 'exports' && left.computed === false) names.add(left.property.name)
  }
  return names
}

// `import * as ui from '…primitives'` then `ui.Name`, and `import { Name } from '…primitives'` or `export { Name } from '…primitives'`.
function clientReads() {
  const dir = new URL('../src/client/', import.meta.url)
  const reads = new Map()
  const note = (name, file) => reads.set(name, [...(reads.get(name) ?? []), file])
  for (const file of readdirSync(dir).filter(name => name.endsWith('.js'))) {
    const source = readFileSync(new URL(file, dir), 'utf8')
    for (const [, ns] of source.matchAll(/import \* as (\w+) from '@deepseek-ai\/dsh-client-ui-primitives'/g)) {
      for (const [, name] of source.matchAll(new RegExp(`\\b${ns}\\.([A-Za-z_$][\\w$]*)`, 'g'))) note(name, file)
    }
    // dsh-primitives.js re-exports them all (`export { … } from`), so the desktop window can put its own in.
    for (const [, list] of source.matchAll(/(?:import|export) \{([^}]*)\} from '@deepseek-ai\/dsh-client-ui-primitives'/g)) {
      for (const part of list.split(',')) {
        const name = part.trim().split(/\s+as\s+/)[0]
        if (name) note(name, file)
      }
    }
  }
  return reads
}

test('every UI primitive the client reads is one the DSH under test exports, or a listed fallback', () => {
  const exported = hostExports()
  assert.ok(exported.size > 100, 'the current DSH Web factory must expose its primitives namespace')
  const reads = clientReads()
  assert.ok(reads.size > 0)
  const missing = [...reads].filter(([name]) => !exported.has(name) && !(name in OPTIONAL))
  assert.deepEqual(missing.map(([name, files]) => `${name} (${[...new Set(files)].join(', ')})`), [])
  // A fallback the client no longer reads is no longer one. A DSH release older than the
  // change (the matrix still runs 0.2.0-rc.2) exports the name, so that is not checked.
  for (const name of Object.keys(OPTIONAL)) assert.ok(reads.has(name), `${name} is listed as optional but the client does not read it`)
})

// The desktop window's build swaps only dsh-primitives.js for its own module (app/vite.config.js),
// so a module that names the DSH package itself breaks the window's build.
test('only dsh-primitives.js names the DSH primitives package', () => {
  const dirs = [new URL('../src/client/', import.meta.url), new URL('../../app/ui/src/', import.meta.url)]
  const named = dirs.flatMap(dir => readdirSync(dir).filter(name => name.endsWith('.js'))
    .filter(name => /from '@deepseek-ai\/dsh-client-ui-primitives'/.test(readFileSync(new URL(name, dir), 'utf8')))
    .map(name => name))
  assert.deepEqual(named, ['dsh-primitives.js'])
})
