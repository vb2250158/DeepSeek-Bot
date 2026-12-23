# AGENTS.md

Instructions for AI coding agents. Full workflow: [CONTRIBUTING.md](CONTRIBUTING.md) · Docs index: [docs/README.md](docs/README.md) · UI standard: [docs/design/ui-standard.md](docs/design/ui-standard.md).

## Repo map (DSH `0.4.0-alpha.1`)

| Path | Scope |
|---|---|
| `ds-bot/` | Core DSH plugin (`plugin.js` → `index.js`, `src/{host,client,deep-view,office,shared}/`, `web-search.js`, `web-fetch.js`, `code-mode.js`, `bin/`, `cordis.patch.yml`) |
| `app/` | Electron desktop app (`src/` main, `ui/src/` own React frontend, `engine/` pinned DSH host profile) |
| `link/` | Noise IK encrypted link (`src/`) and Relay Server (`server/`) |
| `mobile/` | Expo React Native app (iOS / Android) and browser remote (`export:web`) |
| `cloud-auth/`, `telemetry/` | Cloudflare Worker + D1 OAuth 2.0/OIDC service and opt-in anonymous telemetry collector |
| `browser-plugins/`, `docker/` | Standalone DSH browser wrappers/benchmarks and Docker images/Compose |
| `docs/`, `scripts/` | Plans (`docs/plans/`), vision, self-maintenance, release checklist, and CI/hygiene scripts |

**Core invariants:** Each Bot has its own saved profile (separate from DSH's profile) and runs in DSH Sessions (one continuous private chat, one per group, separate background tasks; condenses in place or rolls to a fresh part). Request paths differ—model Bots use DSH's agent loop; local-agent Bots use the CLI's tools/models; auxiliary calls bypass the agent loop; DeepSeek OCR/TTS/ASR and web search/fetch call services directly. Only Main Bots manage other Bots; only the user deletes Bots or changes Main Bot status.

## Hard rules

1. **Build on DSH; never patch it.** Use documented plugin APIs and entry points (`@deepseek-ai/dsh/profile-boot`, `dsh` CLI). Stop and report if DSH lacks a capability.
2. **No secrets.** Never write, print, or commit API keys, tokens, cookies, personal paths/emails, or `DSH_HOME` contents. Use `ds-bot/dev/mock-llm.mjs` for tests.
3. **Original material only.** Apache-2.0-compatible code or official logos for connected third-party products must be listed in `NOTICE`.
4. **Never hand-edit generated bundles.** `npm run build` in `ds-bot/` produces **5 committed outputs**: `client.js`, `assets/deep-view-rich.js`, `office.js`, `src/shared/release-notes-generated.js`, and `link.js`. Edit source, rebuild, commit both.
5. **Do not touch user DSH data.** Desktop app import only reads `~/.dsh`; tests isolate state in `.dsh-test-<name>/`. Never point tests at `~/.dsh`, `~/.ds-bot`, or a running user DSH.
6. **Canonical UI carriers only (`ds-bot/src/client/ui/index.js`).**
   - **One card:** `DeepView` (`ui/deep-view.js`, blocks in `ui/deep-view-blocks.js` / `ui/deep-view-row.js`, `show_view` blueprints in `deep-view-blueprint.js`, approvals in `approval-card.js`). Pending cards mount inline in `RequestTail` / `IntoTranscript` (`transcript-tail.js`). Never add a second card, `.bt-q` frame, `bt-q-raised`, or `bt-q-dock`.
   - **One status surface:** `DynamicIsland` (`ui/island.js`). Never add persistent bars or docks above the composer.
   - **Primitives:** reuse `Slider`, `Dialog` (no custom mask/scrim props), `LAYER`/`--bt-z-*` (no `z-index >= 45`), `PopoverMenu`, `HoverTip`, `useScrollFade`, `controls.js`, and `motion.js` springs. No raw `<select>`, `<input type="range">`, `role="switch"`, or hand-rolled modals in `ds-bot/src/client/` or `app/ui/src/`.
   - **Strict gates:** `ui/deep-view*.js`, `request-registry.js`, and `transcript-tail.js` must not import `src/deep-view/*` or business cards. Enforced by `ui-architecture-guard.test.js`, `composer-slot-guard.test.js`, `style-debt.test.js`, `app/test/composer-slot-guard.test.mjs`, `mobile/src/ui/architecture-guard.test.ts`, and `PR merge guard` (`.github/workflows/pr-merge-guard.yml` blocks allowlist/debt increases and edits to `UI_GUARD_ENFORCEMENT_FILES` without maintainer `ui-slot-approved`). When removing debt, update baselines with `node scripts/style-debt.mjs --write` or `node scripts/ui-architecture-guard.mjs --write`.
7. **Host, desktop & i18n guards.**
   - Zero ESM cycles in `ds-bot/index.js` + `ds-bot/src/host/` (`host-cycles.test.js`); keep `rt` contract & types synced (`rt-contract.test.js`, `node scripts/rt-contract.mjs --write-types`).
   - No `--dsh-*` vars or DSH-private selectors in `app/ui/src/` outside `*-dsh.js` (`scripts/check-desktop-selectors.mjs`).
   - Every `t('...')` key in `ds-bot/src/{client,shared}/` must be translated in `ds-bot/src/client/locales/{zh,ja,ko,es,fr,de}.js` (`i18n.test.js`).

For upstream merges and cross-machine sync, run the [maintained Web checks](docs/design/ui-standard.md#preserving-the-maintained-web-experience) against the fixed candidate and the adopted Web runtime.

## Commands

Use the current Windows source Web target in [docs/dev/testing.md](docs/dev/testing.md): Node `24.22.3`, npm `11.19.1`, pnpm `11.28.5`, Core `vb2250158/deepseek-harness@f9c035cc571abcb9a4af2fb5d5db10c05cd06384` / `0.4.0-alpha.1`. Set `DSH_HARNESS` to that independent Core source checkout. Prepare only the existing native Host, Host/Client library and Web build steps listed there; do not install older npm Core versions for compatibility or build SDK executables and desktop/mobile packages.

In `ds-bot/`:

```powershell
npm ci
npm ci --no-fund --no-audit --prefix ../link
node --import ./test/harness-resolve.mjs --test --test-concurrency=4 --test-reporter=tap "test/*.test.js"
node scripts/build-client.mjs --check
node scripts/build-link.mjs --check
npm run lint
node dev/ci-web-smoke.mjs
```

Select local checks by the changed surface and reuse passing evidence with unchanged inputs. Keep current behavior and production-history regressions. CI runs this one Windows target plus the tracked-tree leak scan; documentation and configuration changes do not justify replaying unrelated historical suites. Formal installation is tracked separately by the environment-maintenance owner.

## Git, PRs & reviews

See [CONTRIBUTING.md](CONTRIBUTING.md#how-we-work) for full policy. Agent rules:

- Maintain this fork on the existing `main`; do not create maintenance branches. The upstream contribution workflow in CONTRIBUTING is separate from routine fork maintenance.
- Publish normal commits with an ordinary push and verify the remote commit. Preserve unrelated drafts and existing history.
- Fill in the pull request template. Link the issue with `Fixes #<number>`; a bug fix names the bug it fixes. Write the user-visible change in the Changelog field, and do not edit `CHANGELOG.md`.
- When opening a pull request as an AI agent:
  - Write `Agent: <Agent> (<Model>)` in the PR body (for example, `Agent: Antigravity (Gemini 4 Neon)` or `Agent: Claude Code (Claude Opus 5.5)`).
  - Always add the matching `agent/*` label (`agent/antigravity`, `agent/claude-code`, `agent/codex`, `agent/devin`, `agent/dsbot`, or `agent/other`).
  - If a target release version has been decided (for example `v0.3.9` or `v0.4.0`), attach the matching GitHub Milestone.
  - Still keep the human requester as the git commit author without an AI `Co-authored-by`.
- When a PR fixes or implements a substantive external issue or accepted Discussion idea (clear reproduction, root-cause trace, or accepted design/feature proposal—not a one-line wish or a self-filed issue):
  - At maintainer discretion (and unless the reporter opted out), credit them at the end of the implementing commit—or, if the branch is already pushed, on the merge commit into `dev` rather than amending or force-pushing—using their GitHub noreply address fetched via `gh api users/<login> --jq '"\(.id)+\(.login)@users.noreply.github.com"'`:
    ```text
    Fixes #<number>
    Reported-by: @<login>
    Co-authored-by: <login> <noreply-address>
    ```
  - Use `Idea-by: @<login>` for accepted feature ideas. Never put a personal email in commit history, and mention the planned credit in the issue before merging when practical so the author can opt out.
- When completing an independent review on a pull request:
  - Post a structured comment (or review) on the PR starting with:
    ```
    Review: approved | changes-requested | needs-decision
    Reviewer: <Agent> (<Model>) @ <short-sha>
    ```
  - Immediately set the mutually-exclusive `review/*` label (`review/approved`, `review/changes-requested`, `review/needs-decision`, or `review/re-review`) and add the matching `reviewed-by/*` label (`reviewed-by/antigravity`, `reviewed-by/claude-code`, `reviewed-by/codex`, `reviewed-by/devin`, `reviewed-by/dsbot`, or `reviewed-by/other`).
  - When new commits are pushed after `review/approved` or `review/changes-requested`, switch the review status label to `review/re-review` and remove stale `reviewed-by/*` labels until re-reviewed (also automated by `.github/workflows/pr-triage-labels.yml` once on the default branch).
- Do not start work on an issue or pull request with the `maintainer` label; it waits for the maintainer. Do not take an issue that someone else is assigned to.
- Before you change behavior, read the design for it in `docs/plans/` (and `docs/vision.md`); for interface work also `docs/design/ui-standard.md`. A change to a decided design needs the maintainer; a new large feature adds its design note to the same pull request.
- Do not close an issue without evidence: the pull request or commit that fixed it, the issue it duplicates, or the reason it will not be fixed.
- To triage issues, follow [.agents/skills/issue-triage/SKILL.md](.agents/skills/issue-triage/SKILL.md).
- To audit and polish client UI interactions against `docs/design/ui-standard.md`, follow [.agents/skills/ui-interaction-audit/SKILL.md](.agents/skills/ui-interaction-audit/SKILL.md).
- To record a demonstration GIF for an interface change, follow [.agents/skills/record-browser-gif/SKILL.md](.agents/skills/record-browser-gif/SKILL.md).

## Layout

- `ds-bot/index.js` and `ds-bot/src/host/`: the server side (roster and store, tools, turns and delivery, groups, conversation parts and the search index, images, the browser bridge, the `api/bot` channel).
- `ds-bot/src/client/`: the browser side (sidebar, chat, panels, themes, characters, the Bot browser panel).
- `ds-bot/web-search.js`: the `auto` web-search provider, independent of the Bot team code.
- `ds-bot/test/`: unit tests and fixtures. `ds-bot/dev/`: the DSH packages for the tests (`harness/`), mock model, test bench, smoke test, character generator, Desktop scripts for Linux.
- `app/`: the desktop app (Electron main process and window, first-run setup and import, installer and updates).

## Style

- Match surrounding code; comment **why**, not **what**.
- Commit messages in English: imperative subject, rationale in body.
- Keep EN/ZH doc pairs (`README*`, `CONTRIBUTING*`, `docs/known-issues*`, `docs/vision*`) in sync.
