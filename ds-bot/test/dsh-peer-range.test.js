import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import semver from 'semver'

// `@deepseek-ai/dsh-typert-protocol` 0.1.2-alpha.2 is the first release that exports `RemoteError`
// (0.1.1-rc.2 and earlier ship no `lib/types/remote-error.js`). Below it a plugin that imports the
// class resolves a copy without it and fails to activate (#3246).
const FIRST_WITH_REMOTE_ERROR = '0.1.2-alpha.2'

const here = dirname(fileURLToPath(import.meta.url))
const readJson = path => JSON.parse(readFileSync(path, 'utf8'))
const peerRange = () => readJson(join(here, '..', 'package.json')).peerDependencies['@deepseek-ai/dsh-typert-protocol']
const harnessDshVersion = () => readJson(join(process.env.DSH_HARNESS, 'package.json')).version

const lowerBound = range => semver.minVersion(range)?.version ?? null

test('the typert-protocol peer has an explicit minimum version', () => {
  const range = peerRange()
  assert.notEqual(
    range,
    '*',
    'the peer must not be "*": semver matches no prerelease with it, so an install falls back to the stale latest tag (#3246)',
  )
  assert.notEqual(lowerBound(range), null, `expected a valid DSH peer range, got ${JSON.stringify(range)}`)
})

test('the lower bound is at least the first release that exports RemoteError', () => {
  const bound = lowerBound(peerRange())
  assert.notEqual(bound, null, 'expected a valid DSH peer range to compare against the first release with RemoteError')
  assert.ok(
    semver.compare(bound, FIRST_WITH_REMOTE_ERROR) >= 0,
    `${bound} is older than ${FIRST_WITH_REMOTE_ERROR}, the first release with RemoteError`,
  )
})

test('all DSH peers match the supported source Web releases and the locked manifest', () => {
  const peers = readJson(join(here, '..', 'package.json')).peerDependencies
  assert.deepEqual(peers, readJson(join(here, '..', 'package-lock.json')).packages[''].peerDependencies)
  for (const [name, range] of Object.entries(peers)) {
    if (!name.startsWith('@deepseek-ai/dsh-')) continue
    assert.equal(range, '0.3.0-rc.2 || 0.3.0-rc.3 || 0.3.0-rc.4', name)
    assert.ok(semver.satisfies(harnessDshVersion(), range), name)
  }
})
