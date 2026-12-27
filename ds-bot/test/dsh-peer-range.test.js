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
const harnessVersion = (...path) => readJson(join(process.env.DSH_HARNESS, ...path, 'package.json')).version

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
  const manifest = readJson(join(here, '..', 'package.json'))
  const lock = readJson(join(here, '..', 'package-lock.json'))
  const peers = manifest.peerDependencies
  assert.deepEqual(peers, lock.packages[''].peerDependencies)
  assert.equal(lock.version, manifest.version)
  assert.equal(lock.packages[''].version, manifest.version)
  assert.equal(harnessVersion(), '0.4.0-rc.1')
  for (const [name, range] of Object.entries(peers)) {
    if (!name.startsWith('@deepseek-ai/dsh-')) continue
    assert.equal(range, '0.3.0-rc.2 || 0.3.0-rc.3 || 0.3.0-rc.4 || 0.4.0-alpha.1 || 0.4.0-alpha.2 || 0.4.0-rc.1', name)
    assert.ok(semver.satisfies(harnessVersion(), range), name)
  }
  const vendorVersions = [['cordis', '4.2.2', '4.3.0'], ['schemastery', '3.20.2', '3.21.0']]
  for (const [name, previousStable, currentStable] of vendorVersions) {
    const range = peers[`@deepseek-ai/${name}`]
    assert.equal(harnessVersion('vendor', name), currentStable, name)
    const admitted = [previousStable, currentStable, ...[1, 3, 4].map(number => `${previousStable}-alpha.${number}`)]
    for (const version of admitted) assert.ok(semver.satisfies(version, range), `${name} ${version}`)
    for (const number of [2, 5]) {
      const prerelease = `${previousStable}-alpha.${number}`
      assert.equal(semver.satisfies(prerelease, range), false, `${name} ${prerelease}`)
    }
  }
  assert.equal(harnessVersion('vendor', 'cosmokit'), '1.11.0')
})
