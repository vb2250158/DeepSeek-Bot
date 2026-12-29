# Tested host and environment

This fork tests its current DS Bot behavior on one source Web host. It does not promise compatibility with earlier DSH releases, other Node versions or other operating systems. Existing saved-team, Session, binding, memory and recovery fixtures remain behavior regressions for the current host; they are not an old-host matrix.

| Input | Tested value |
|---|---|
| Platform | Windows x64; GitHub runner `windows-2025` |
| Node.js | `24.22.3` |
| npm, plugin tools | `11.19.1` |
| pnpm, Core source dependencies | `11.28.5` |
| Core source | [`vb2250158/deepseek-harness@9768df1228f36672a46a05c2b2da53fc65a256af`](https://github.com/vb2250158/deepseek-harness/commit/9768df1228f36672a46a05c2b2da53fc65a256af) |
| Upstream Core base | [`deepseek-ai/deepseek-harness@a27af8b2726eccfcbdbffc1c79b5100248bb81bc`](https://github.com/deepseek-ai/deepseek-harness/commit/a27af8b2726eccfcbdbffc1c79b5100248bb81bc) |
| Core host version | `0.4.0-rc.1` |
| Core vendor versions | Cordis `4.3.0`, Schemastery `3.21.0`, Cosmokit `1.11.0` |
| Runtime entry | Source `dsh` Web profile through `@deepseek-ai/dsh/profile-boot` |

This table declares the source verification target; it does not report a production installation. DS Bot source releases remain candidates until its actual profile installation, loaded source and Web behavior are verified. Production switching belongs to the environment-maintenance owner.

DS Bot 0.4.15-rabi.12 keeps the CI target above and adds an exact Windows source Web admission check for Core 0.4.1-alpha.1, Cordis 4.3.1-alpha.1, Schemastery 3.21.1-alpha.1 and Cosmokit 1.11.1-alpha.1. Earlier peer ranges remain in place. The Cordis and Schemastery ranges include the stable vendor releases and the explicitly listed prereleases.

Rabi schedule regressions cover roles with no stored automation rules, the first schedule saved without losing other role configuration, inherited primary-route schedules, and warnings for failed or malformed role responses. The Rabi index also includes message-triggered rules. The Host counts the schedules it validates on each requested page. Overview counts distinct loaded schedules and shows a lower bound while pages remain unread or the read reports incomplete data.

The Workspace registry checks that archival restores current Bot and group Sessions and keeps earlier parts archived. Permanent deletion removes the selected history and its descendants without triggering DS Bot's archive recovery.

The current Host checks exercise retry decisions on the request-finish waterfall, bounded checkpoint excerpts, historical session forks, scoped tool lookup, and cold recovery of Bot Sessions created in a workspace. Core's default environment supplies the workspace directory for managed Session creation and folder suggestions. Native model selections reach Session storage before DS Bot saves a matching model record for cold recovery. Client checks mount the committed bundle on the strict Cordis host and verify Settings, Bot navigation, and native Web layout.

## Prepare the source host

Use an independent Core checkout at the exact commit above. In PowerShell, from that checkout:

```powershell
$env:ELECTRON_SKIP_BINARY_DOWNLOAD = '1'
pnpm install --frozen-lockfile
pnpm run build:native-system
pnpm exec tsx scripts/compile-referenced-projects.ts host-libraries
pnpm run build:lib:client
pnpm run build:web
```

These existing Core commands emit the native Host addon, Host and Client libraries, and Web assets. They do not package SDK executables, desktop installers or mobile apps. `DSH_HARNESS` must name this checkout; do not run `npm run harness` to download an older npm Core for this verification target.

From `ds-bot/`, with `DSH_HARNESS` set to the absolute Core checkout path:

```powershell
npm ci --no-fund --no-audit
npm ci --no-fund --no-audit --prefix ../link
node --import ./test/harness-resolve.mjs --test --test-concurrency=4 --test-reporter=tap "test/*.test.js"
node scripts/build-client.mjs --check
node scripts/build-link.mjs --check
npm run lint
node dev/ci-web-smoke.mjs
```

The Web smoke creates and removes a temporary Home and profile with the native Computer Use provider disabled and no configured model or production credentials. It starts the public source Web profile on a dynamically allocated loopback port, checks authenticated HTML, verifies acceptance, idempotency and conflict handling for a synthetic Bot delivery, compares the served Client code with the built plugin, and waits for graceful shutdown with exit code zero.

## Default CI and local evidence

[`Test`](../../.github/workflows/test.yml) splits the sorted list of test files across three Windows jobs on the same Core and Node versions. Each job runs at most two test files concurrently to limit contention between persistence and real-runtime tests. The first job also runs the fixed-port Slack test separately and checks the artifacts, lint, Web smoke and published tree. **Test result** requires all three jobs to pass. Pushes to `main`, pull requests and manual dispatch run the same checks. The native TAP reporter retains a test file's exit code and signal even when it exits before reporting an individual case. No old DSH, multi-Node or multi-OS matrix runs. Desktop, mobile, Docker and SDK packaging are outside this automatic test workflow.

Locally, select checks for the changed surface and reuse passing results whose inputs have not changed. Configuration-only or documentation-only changes do not require replaying the historical full behavior suite or desktop acceptance. Validate the new workflow and any changed smoke fixture; CI runs the declared current target. A change to runtime behavior still needs its affected behavior and current-data regressions. Keep assertions that protect production history; do not remove them to make a host update pass.

Standalone app releases in `release.yml` are a separate, explicitly initiated release operation. They are not triggered by a push or pull request and are not evidence for this source Web target.
