# DS Bot desktop app

Standalone Electron desktop app for Windows, macOS, and Linux. It bundles a pinned DeepSeek Harness (`0.2.2-rc.5`) and `ds-bot`, boots its own profile `ds-bot` via `@deepseek-ai/dsh/profile-boot`, keeps data in its own `DSH_HOME` (never writing to `~/.dsh`), and loads DS Bot's own frontend (`ui/dist`) served same-origin by the pure-host `dsbot-engine` (`engine/`).

Designs: [desktop app](../docs/plans/2026-10-16-desktop-app.md) · [own frontend](../docs/plans/2026-11-21-own-frontend.md).

## Run

```sh
npm ci
node node_modules/electron/install.js   # only if npm skipped the Electron binary download
npm start                               # runs prestart (vite build → ui/dist) and launches Electron
```

- Set `ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/` when GitHub downloads are slow.
- Unset `ELECTRON_RUN_AS_NODE` before `npm start` (some Electron-based editor terminals set it, which makes Electron run as plain Node).
- On macOS, unpackaged runs with an isolated `DS_BOT_SHELL_DATA` automatically pass `--use-mock-keychain` so they never prompt against or overwrite an installed `DS Bot.app`'s login keychain entry (ChatGPT sign-in fails closed under mock keychain).
- `npm run runtime` downloads the bundled Python/Office + standalone Node runtime into `build/runtime` (required before `npm start` on Linux so Host runs outside Electron's libvips; optional for source runs on macOS/Windows; prepared automatically during packaging by `beforePack`).
- `.npmrc` sets `install-links=true` so `ds-bot` is copied from `../ds-bot`—re-run `npm ci` (or sync `node_modules/ds-bot`) after changing `ds-bot/`. `package.json` `overrides` pin Cordis `4.1.0` and `@deepseek-ai/dsh-*` packages to `0.2.2-rc.5`.

### Environment variables

| Variable | Purpose | Default |
|---|---|---|
| `DS_BOT_HOME` | App data location (`DSH_HOME`). When set, skips first-run prompts and import | Folder chosen at first start (`~/.ds-bot`) |
| `DS_BOT_WORKSPACE` | Team workspace (with `DS_BOT_HOME`) | `<data>/bot/workspace` (default new install: `~/DS Bot`) |
| `DS_BOT_SHELL_DATA` | Shell data (window bounds, Chromium storage, Bot browser logins, `locations.json`) | Electron `userData` (`%APPDATA%\DS Bot` / `~/Library/Application Support/DS Bot`) |
| `DS_BOT_UPDATE_URL` | Override update feed URL (Windows/AppImage: folder with `latest*.yml` + installer; macOS/deb: GitHub-releases-shaped JSON list). With `DS_BOT_HOME`, updates only check when this is set | Latest GitHub release |

### Run from source

From the repository root, with Node.js 22.19 or later and npm installed:

| Platform | How to start |
|---|---|
| Windows | Double-click `start.cmd`, or in PowerShell run `.\start.ps1` (old flags keep working: `-DataRoot`, `-PrepareOnly`, `-Dev`) |
| macOS | Double-click `start.command` in Finder |
| Linux | `./start.sh` |
| Any platform, terminal | `node scripts/start.mjs` |

All wrappers forward to `scripts/start.mjs`. The launcher builds the plugin, installs dependencies when they change, refreshes the app's copies of the plugin and the engine when their sources change, and starts the desktop app. The first run downloads dependencies and Electron; later runs reuse them. Configure real model providers in the app's Settings.

Options: `--data-root <folder>` uses a different data root (relative paths are resolved against the repository root); `--prepare-only` installs and builds without opening a window; `--dev` turns on watch mode (see below); `--help` lists them. In `start.ps1` these are `-DataRoot`, `-PrepareOnly` and `-Dev`. On Linux the launcher runs `npm run runtime` automatically before starting, since the Host needs that payload there; on Windows and macOS it stays optional. If script execution is blocked in PowerShell, use `pwsh -NoProfile -ExecutionPolicy Bypass -File .\start.ps1`; this applies only to that process.

Data persists across starts under the gitignored `.ds-bot-local/` in the repository: `data/` holds profiles, model settings, credentials, Bots and chats; `workspace` holds the Bots' files; `shell/` holds window and browser storage. The launcher always uses `data/`, `workspace` and `shell/` inside the data root. It does not clear these folders, use the installed app's data, use the user's `~/.dsh`, or import another team's data. Back up this directory before removing the checkout. Close the app before updating dependencies or launching changed source.

The app installs the local packages `ds-bot` and `dsbot-engine` (from `app/engine`) as copies of their files. When only their files change, the launcher syncs the changed copy into `app/node_modules` instead of running `npm ci`; when a manifest or lock file changes, it installs again.

`--dev` keeps the launcher in front of the app:

- Edits under `app/ui/src` or `ds-bot/src/client` rebuild the window bundle on save; press Ctrl+R in the DS Bot window to load it. A failed rebuild logs the error and keeps watching.
- Edits to Host code (`ds-bot/src/host`, `ds-bot/src/shared`, `ds-bot/src/deep-view`, `ds-bot/src/office`, the plugin entry files, `app/src`, `app/engine`) are not synced while the app runs. Quit DS Bot from the tray, and the launcher rebuilds the plugin, syncs the copies and reopens the app.
- Ctrl+C in the terminal stops the launcher and the app.

## Profile, first start & import

The Host profile `profiles/ds-bot` always prepends four bundles (migrating legacy `@deepseek-ai/dsh-web-app` to `dsbot-engine` automatically):

| Bundle | Role |
|---|---|
| `@deepseek-ai/dsh-base` | DSH core: models, Sessions, tools, settings, plugin manager |
| `dsbot-engine` | Loopback server, pure-host services, built-in agent presets, static server for `ui/dist` |
| `@deepseek-ai/dsh-experimental-voice-input-bundle` | Local SenseVoice / speech-to-text host service |
| `ds-bot` | Bot team plugin |

- **First start & locations**: defaults to `~/.ds-bot` (data) and `~/DS Bot` (workspace), saved in `locations.json`, changeable during first start or later in **Settings → General → Locations** (`src/move-data.mjs` stops the Host and copies atomically via a staging folder). Neither folder may overlap the other, the program folder, OneDrive, or the user's `~/.dsh` (`DS_BOT_USER_DSH_HOME`).
- **Import from DSH (`src/import.mjs`)**: read-only against `~/.dsh`. Verifies no lock is held and validates session compatibility via a throwaway `import-check` profile (`@deepseek-ai/dsh-base` + `dsbot-engine`, without `ds-bot`) before copying `bot/`, Sessions, attachments, `.credentials.yaml`, `.env`, model rows, and workspace files.
- **Model keys**: read from env vars, `.env`, `.credentials.yaml`, and `cordis.patch.yml`; [ChatGPT / SpaceXSI plan sign-ins](../ds-bot/README.md#models) are stored separately via OS-backed secure storage.

## Test & verify

```sh
npm run build                               # build ui/dist (Vite)
npm test                                    # unit tests (mocked Electron, profile/import/tray/deps/UI guards)
node ../scripts/check-desktop-selectors.mjs # ensure app/ui/src/ has no DSH-private selectors or --dsh-* vars
npm run check-lifecycle                     # real Electron tray/window lifecycle test (fake Host)
```

Screenshot smoke test with the plugin mock model (`MOCK_PORT=<port> node ../ds-bot/dev/mock-llm.mjs`):

```sh
DS_BOT_HOME=<tmp>/home DS_BOT_SHELL_DATA=<tmp>/shell \
DEEPSEEK_BASE_URL=http://127.0.0.1:<port>/v1 DEEPSEEK_API_KEY=mock-key \
node scripts/shot.mjs <tmp>/shot.png 20
```

## Package

Build on the target platform and architecture (`scripts/before-pack.mjs` blocks architecture mismatches; native modules `node-pty`, `sharp`, `koffi` are packed as installed, and `@deepseek-ai/libreoffice-kit-*` ships unpacked beside the asar). All peer dependencies required by DSH must appear in `package.json` `dependencies` (checked by `npm test`).

```sh
npm run pack          # unpacked build (dist-pack/{win,mac*,linux}-unpacked/)
npm run dist          # installers: win-x64 .exe, mac-{arm64,x64} .zip, linux-x64 .AppImage + .deb
npm run check-packed  # copies packaged app to temp dir, tests sharp + LibreOffice + mock-LLM chat
npm run icon          # regenerate app/tray icons from ds-bot's whale SVG
```

- **Windows**: per-user NSIS installer (`%LOCALAPPDATA%\Programs\DS Bot`, no admin required); uninstaller preserves user data.
- **macOS**: ad-hoc signed `.zip` per architecture (`arm64` / `x64`); first launch uses **System Settings → Privacy & Security → Open Anyway**.
- **Linux**: glibc `>= 2.28` (`docker/` covers older hosts). AppImage supports self-update (needs FUSE 2 or `--appimage-extract-and-run`); `.deb` installs to `/opt/DS Bot` (`dsbot`) and configures `chrome-sandbox` + AppArmor for Ubuntu 24.04+.
- **CI**: packaging jobs live in `.github/workflows/package.yml` (`Package & Native`) and run on daily `dev` Nightly, release/hotfix PRs to `main`, packaging workflow changes, manual dispatch, or opt-in `ci/full-package` PRs (not everyday `dev` PRs).

## Updates

Update checks start before the Host (so broken Host builds can still recover) and repeat every 4 hours. Stable builds ignore prereleases; prerelease builds include them.

- **Windows & Linux AppImage** (`src/updates.mjs`): `electron-updater` verifies `latest.yml` / `latest-linux.yml` sha512 and installs on restart or quit (Windows keeps a temporary rollback copy under `%LOCALAPPDATA%\dsbot-updater\rollback`).
- **macOS** (`src/mac-updater.mjs`): self-updates in place for writable, non-translocated `.app` bundles—downloads the arch-matched `.zip` over HTTPS, verifies SHA-256 against `SHA256SUMS.txt`, extracts via `ditto --noqtn`, verifies `Info.plist` + `codesign --verify --deep --strict`, and swaps atomically via `NSFileManager.replaceItemAtURL`. Falls back to the GitHub Releases page if read-only or App Translocated.
- **Linux `.deb`**: checks GitHub releases for `linux-amd64` `.deb` and opens the release page.

Test updates locally against a local feed (pass `--kill` so your installed app is not overwritten):

```sh
# Build a test feed for Windows, macOS, or Linux AppImage
npx electron-builder --publish never -c.extraMetadata.version=<next> -c.directories.output=dist-next
node scripts/check-update.mjs "dist-pack/win-unpacked/DS Bot.exe" dist-next --kill
node scripts/check-update.mjs "/Applications/DS Bot.app/Contents/MacOS/DS Bot" dist-next --kill
node scripts/check-update.mjs ./dsbot.AppImage dist-next --kill

# Mock-release version check for Linux .deb
node scripts/check-update.mjs "<app executable>" 99.0.0
```

## Tray and quitting

The app runs in the system tray (`src/shell.mjs`, `src/tray.mjs`). Closing the team window hides it so Bots keep running; relaunching brings it back (single-instance lock in `src/single-instance.mjs`). Quit via tray **Quit DS Bot** or macOS **⌘Q**. On Linux desktops without a tray, closing asks whether to quit or minimize. The Host launch URL token is single-use; subsequent windows authenticate with the session cookie.

## Layout

| Path | Responsibility |
|---|---|
| `src/main.mjs` | Main process: one instance, the start window and the team window, which loads the Host's loopback address as DSH Web does, and the sign-in page DSH opens, which goes to the system browser |
| `src/start/`, `src/start-window.mjs`, `src/start-frame.mjs`, `scripts/start-assets.mjs` | The start window (720 × 540, Mica on Windows 11): the whale swims across the waterline as the real startup phases finish, cards morph in place, and the window grows to the team window's rectangle on hand-off |
| `src/shell.mjs`, `src/tray.mjs`, `src/background-notice.mjs` | The window and the tray: the window hides instead of closing, the tray opens it again and quits the app, and the one-time confirmation before the window hides |
| `src/update-prompt.mjs` | An update prompt that waits for the window to be shown again |
| `src/host-port.mjs` | The Host's port, kept between starts, since the page keeps its storage per address |
| `src/logs.mjs`, `src/downloads.mjs` | Rotating `main.log` (2 MB × 3 in userData) with key, token and home-path redaction; downloads folder lookup that falls back cleanly when the OS Downloads path is missing |
| `src/preload.cjs` | Hands the start page `dsBotStart`, DS Bot's settings the data location and its move, and DS Bot's Bot browsers their webview leases and cookie imports. On Windows it marks the page for the frameless window and sends the caption buttons the colors of the surface under them |
| `src/bot-browser.mjs`, `src/bot-views.mjs` | The Bot browsers' webviews and native views: only a leased one attaches, with fixed preferences; each Bot's logins stay on disk until the Bot is deleted; pages cannot reach the Host |
| `src/cookie-parse.mjs`, `src/cookie-import.mjs`, `src/browser-sources.mjs` | Cookie imports: the cookie-file parser (Cookie-Editor JSON, Netscape, Playwright storageState), the write into a Bot's partition with read-back and flush, and the installed-browser profiles a source is cloned from — the source browser itself decrypts its own store over a CDP pipe; values never leave the main process |
| `src/window-frame.mjs`, `src/mica.css`, `src/fonts.css` | The frameless Windows window: the caption band, when Mica is available (Windows 11 22H2 and later), the stylesheet that lets Mica through the sidebar, and the font sheet that leaves CJK fallback to the OS |
| `src/host-process.mjs` | Starts the Host in the bundled plain Node on Linux, Electron's Node mode elsewhere, and owns its exit |
| `src/host.mjs` | The Host: boots the profile with `runProfile()` and reports the launch URL and the page injections; for the first-run check (`DS_BOT_CHECK`), the chats it cannot read |
| `src/profile.mjs`, `src/legacy.mjs` | The profiles: the app's own and the first-run check's, their bundles, creation and update, and the migration / encryption identity compatibility with earlier installs |
| `src/app-patch.mjs`, `src/office-patch.mjs`, `src/goal-patch.mjs`, `src/search-patch.mjs` | The app's profile overlays (passed through `patchFiles`): turns off DSH Web's automatic credential step (`credentialOnboarding: false`), wires the bundled Office runtime when present, removes DSH's `/goal` command and tool from presets in favor of DS Bot's group Goal, and restores a working search provider when `web-search-auto` was disabled |
| `src/session-check.mjs` | Which chats the pinned DSH refuses because a newer DSH wrote them |
| `src/first-run.mjs` | The first start's places (the defaults, the saved ones, the folder picker of 「换个位置…」), its offer to import, and the texts of the data move |
| `src/place.mjs` | The place line of the start page (drive, free space) and the root rule of a picked folder |
| `src/import.mjs` | The import of a Bot team from the user's DSH |
| `src/move-data.mjs` | The move of the data location: which folders can take it, and the copy through a staging folder |
| `src/updates.mjs` | The self-updates (Windows installer, Linux AppImage) and the release-page checks (macOS, Linux deb) |
| `engine/` | The pure-host bundle `dsbot-engine`: loopback webserver, host services, built-in agent presets, host-only directory picker, and the static UI server for `ui/dist` |
| `test/` | `npm test`: the composition of the profile, the dependencies that the package needs, and the window and the tray (the main process runs there with the Electron parts as test doubles, in `test/helpers/`) |
| `ui/` | The desktop app's own frontend. React, built with Vite (`vite.config.js`) into `ui/dist` (automatically via `prestart` / `prepack` / `predist`). It draws the plugin's own Bot views from `../ds-bot/src/client/` and talks exclusively to `api/bot` and `api/bot/feed` |
| `assets/` | The app icon: `icon.svg`, `icon.png` (1024 px) and `icon.ico` (Windows, 16 to 256 px), and the tray marks: `tray.ico` (Windows), `tray.png` (Linux) and `trayTemplate.png` with its `@2x` (macOS). `npm run icon` (`scripts/icon.mjs`) draws them again from the Main Bot's whale in `../ds-bot` |
| `electron-builder.yml`, `build/` | The package and the installers: app identity, files, icons, the Windows installer, the macOS zip and the Linux AppImage and deb |
| `scripts/check-packed.mjs` | `npm run check-packed`: the check of a packaged app |
| `scripts/check-update.mjs` | The check of a packaged app's update from a feed folder (Windows, AppImage) or a mocked release (macOS, deb) |
| `scripts/release-notes.mjs` | The release's `Download / 下载` table, `SHA256SUMS.txt` and the version-less package copies, run by the release workflow after every package is attached |
| `scripts/check-lifecycle.mjs` | `npm run check-lifecycle`: the check of the window and the tray in a real Electron, with a fake Host |

The Host installs plugins with the app's own pnpm (`node_modules/pnpm`).

Some files adapt code from DSH Desktop (MIT); see [NOTICE](../NOTICE).

Closing the app during first-run preparation cancels the remaining startup work, so delayed module loading cannot open a team window or start its engine after you quit. Imports read the selected source data without changing it.
