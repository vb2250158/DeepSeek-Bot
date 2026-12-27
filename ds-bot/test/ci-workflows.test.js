import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parse } from 'yaml'

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8')
const workflow = name => parse(read(`../../.github/workflows/${name}.yml`))
const step = (job, name) => {
  const found = job.steps.find(entry => entry.name === name)
  assert.ok(found, `Missing ${name}`)
  return found
}

test('pushes to main and pull requests run the Windows source Web gate', () => {
  const workflowYaml = workflow('test')
  assert.deepEqual(workflowYaml.on.push.branches, ['main'])
  assert.ok(Object.hasOwn(workflowYaml.on, 'pull_request'))
  assert.ok(Object.hasOwn(workflowYaml.on, 'workflow_dispatch'))
  assert.deepEqual(workflowYaml.permissions, { contents: 'read' })
  assert.equal(workflowYaml.concurrency['cancel-in-progress'], true)
  const job = workflowYaml.jobs.test
  assert.equal(job['runs-on'], 'windows-2025')
  assert.equal(job.defaults.run.shell, 'pwsh')
  assert.equal(job.env.DSH_HARNESS, '${{ github.workspace }}/core')
  assert.equal(job.env.ELECTRON_SKIP_BINARY_DOWNLOAD, '1')
})

test('the source Web gate pins and verifies the Windows x64 toolchain and Core checkout', () => {
  const job = workflow('test').jobs.test
  const node = job.steps.find(entry => entry.uses?.startsWith('actions/setup-node@'))
  const pnpm = job.steps.find(entry => entry.uses?.startsWith('pnpm/action-setup@'))
  assert.deepEqual(node?.with, { 'node-version': '24.22.3', architecture: 'x64' })
  assert.equal(pnpm?.with.version, '11.28.5')
  assert.match(step(job, 'Pin npm').run, /npm@11\.19\.1\b/)
  const core = step(job, 'Check out the tested Core source')
  assert.equal(core.with.repository, 'vb2250158/deepseek-harness')
  assert.equal(core.with.path, 'core')
  assert.match(core.with.ref, /^[a-f0-9]{40}$/)
  assert.equal(job.env.DSH_CORE_SHA, core.with.ref)
  const source = `${core.with.repository}@${core.with.ref}`
  assert.ok(read('../../docs/dev/testing.md').includes(`\`${source}\``))
  const verify = step(job, 'Verify the target environment').run
  assert.match(verify, /process\.platform !== 'win32' \|\| process\.arch !== 'x64'/)
  for (const command of ['node', 'npm', 'pnpm']) assert.ok(verify.includes(`(${command} --version)`))
  assert.match(verify, /git -C core rev-parse HEAD\) -ne \$env:DSH_CORE_SHA/)
  assert.match(verify, /core\/package\.json'\)\.version !== '0\.4\.0-rc\.1'/)
  assert.match(verify, /core\/vendor\/cordis\/package\.json'\)\.version !== '4\.3\.0'/)
  assert.match(verify, /core\/vendor\/schemastery\/package\.json'\)\.version !== '3\.21\.0'/)
  assert.match(verify, /core\/vendor\/cosmokit\/package\.json'\)\.version !== '1\.11\.0'/)
})

test('source Web builds Core and installs both dependency locks before its tests and smoke', () => {
  const job = workflow('test').jobs.test
  const ordered = [
    ['Install Core source dependencies', 'core', /pnpm install --frozen-lockfile/],
    ['Build the Host native addon', 'core', /build:native-system/],
    ['Build Host libraries', 'core', /compile-referenced-projects\.ts host-libraries/],
    ['Build Client libraries', 'core', /build:lib:client/],
    ['Build Web assets', 'core', /build:web/],
    ['Install plugin tools', 'ds-bot', /npm ci/],
    ['Install the phone link build dependencies', 'link', /npm ci/],
    ['Slack fixed callback port regression', 'ds-bot', /--test-isolation=none.*connectors-slack-flow\.test\.js/],
    ['Current behavior and saved-data regressions', 'ds-bot', /--test-concurrency=2.*@files/],
    ['Check generated plugin artifacts', 'ds-bot', /build-client\.mjs --check && node scripts\/build-link\.mjs --check/],
    ['Lint', 'ds-bot', /npm run lint/],
    ['Source Host Web smoke', 'ds-bot', /dev\/ci-web-smoke\.mjs/],
  ]
  let previous = -1
  for (const [name, directory, command] of ordered) {
    const entry = step(job, name)
    assert.equal(entry['working-directory'], directory, name)
    assert.match(entry.run, command, name)
    const index = job.steps.indexOf(entry)
    assert.ok(index > previous, `${name} ran out of order`)
    previous = index
  }
  const suite = step(job, 'Current behavior and saved-data regressions').run
  assert.match(suite, /Get-ChildItem -LiteralPath test -File -Filter '\*\.test\.js'/)
  assert.match(suite, /Where-Object Name -ne 'connectors-slack-flow\.test\.js'/)
  assert.match(suite, /if \(\$files\.Count -eq 0\).*throw/)
})

test('the Windows result requires every shard and runs the fixed-port and publication checks once', () => {
  const { test: job, result } = workflow('test').jobs
  assert.deepEqual(job.strategy.matrix.shard, [1, 2, 3])
  assert.equal(job.strategy['fail-fast'], false)
  const suite = step(job, 'Current behavior and saved-data regressions')
  assert.equal(suite.env.SHARD_INDEX, '${{ strategy.job-index }}')
  assert.equal(suite.env.SHARD_COUNT, '${{ strategy.job-total }}')
  assert.doesNotMatch(suite.if, /matrix.shard/)
  assert.match(suite.run, /\$i = \$index; \$i -lt \$all.Count; \$i \+= \$count\) \{ \$all\[\$i\] \}/)
  for (const name of ['Slack fixed callback port regression', 'Check generated plugin artifacts', 'Lint', 'Source Host Web smoke', 'Scan the published tree']) {
    assert.match(step(job, name).if, /matrix\.shard == 1\b/)
  }
  assert.equal(result.name, 'Test result')
  assert.equal(result.needs, 'test')
  assert.equal(result.if, 'always()')
  const gate = step(result, 'Require every Windows shard')
  assert.equal(gate.env.STATUS, '${{ needs.test.result }}')
  assert.match(gate.run, /STATUS -ne 'success'.*throw/)
})

test('the public-tree scan uses the tracked archive and rejects a failed archive or extraction', () => {
  const scan = step(workflow('test').jobs.test, 'Scan the published tree').run
  assert.match(scan, /git archive --format=tar --output=\$archive HEAD[^]*?Cannot archive/)
  assert.match(scan, /tar -xf \$archive -C \$tree[^]*?Cannot extract[^]*?node scripts\/scan\.mjs \$tree/)
})

test('the plugin package has an explicit runtime allowlist and excludes build and test tooling', () => {
  const pkg = JSON.parse(read('../package.json'))
  const files = new Set(pkg.files)
  for (const required of ['plugin.js', 'client.js', 'office.js', 'link.js', 'src/host/', 'src/shared/']) {
    assert.ok(files.has(required), `Missing packaged ${required}`)
  }
  for (const entry of files) {
    assert.doesNotMatch(entry, /^(?:\*|\.|src\/?$|dev(?:\/|$)|test(?:\/|$)|scripts(?:\/|$)|node_modules(?:\/|$))/)
  }
  assert.ok(!Object.hasOwn(pkg.dependencies, 'yaml'))
})

test('the release gates publication on its main tag, tests, dry-run selection and npm provenance', () => {
  const release = workflow('release')
  assert.deepEqual(release.on.release.types, ['published'])
  assert.deepEqual({ type: release.on.workflow_dispatch.inputs.dry_run.type, default: release.on.workflow_dispatch.inputs.dry_run.default },
    { type: 'boolean', default: true })
  assert.equal(release.permissions['id-token'], 'write')
  assert.equal(release.concurrency['cancel-in-progress'], false)
  const job = release.jobs.publish
  assert.equal(job.steps.find(entry => entry.uses?.startsWith('actions/checkout@'))?.with['fetch-depth'], 0)
  const tag = step(job, 'Check the tag and the branch')
  assert.equal(tag.if, "github.event_name == 'release'")
  assert.match(tag.run, /"\$TAG" != "v\$version"/)
  assert.match(tag.run, /git merge-base --is-ancestor "\$GITHUB_SHA" origin\/main/)
  const appVersion = step(job, 'Check the app version').run
  assert.match(appVersion, /require\('\.\.\/app\/package\.json'\).version/)
  assert.match(appVersion, /"\$app" != "\$version"/)
  const pack = step(job, 'Pack (dry run)')
  assert.equal(pack.if, "github.event_name == 'workflow_dispatch' && inputs.dry_run")
  assert.match(pack.run, /npm pack --dry-run/)
  const publish = step(job, 'Publish')
  assert.equal(publish.if, "github.event_name == 'release' || (!inputs.dry_run && github.ref == 'refs/heads/main')")
  assert.match(publish.run, /'next' : 'latest'/)
  assert.match(publish.run, /npm publish --provenance --access public --tag "\$tag"/)
  assert.doesNotMatch(job.steps.map(entry => JSON.stringify(entry)).join('\n'), /NODE_AUTH_TOKEN|NPM_TOKEN/)
  const tests = job.steps.findIndex(entry => entry.run === 'npm test')
  const built = job.steps.findIndex(entry => entry.run === 'node scripts/build-client.mjs --check')
  assert.ok(tests >= 0 && built > tests && built < job.steps.indexOf(publish))
  const latest = step(release.jobs.downloads, 'Mark the release as Latest')
  assert.equal(latest.if, "github.event_name == 'release' && !github.event.release.prerelease")
  assert.ok(release.jobs.downloads.steps.indexOf(latest) > release.jobs.downloads.steps.indexOf(step(release.jobs.downloads, 'Attach the checksums and the copies without a version')))
})
