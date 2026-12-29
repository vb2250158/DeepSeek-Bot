<p align="center"><a href="https://dsbot.app"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.svg"><img src="docs/images/logo.svg" alt="DS Bot" width="260"></picture></a></p>

# DS Bot

**Website: [dsbot.app](https://dsbot.app)** · English | [中文](README.zh.md) · [Docs](docs/README.md) · [Vision](docs/vision.md) · [Known issues](docs/known-issues.md) · [Contributing](CONTRIBUTING.md)

![version](https://img.shields.io/badge/version-v0.4.15--rabi.1-blue) ![DSH](https://img.shields.io/badge/DSH-0.3.0--rc.4-4D6BFE) ![license](https://img.shields.io/badge/license-Apache_2.0-green)

A new message in a Bot’s direct chat resumes paused foreground work. Corrupt session logs still require repair, and previously attempted deliveries are preserved without replay. A retry can confirm a saved message in a retired part; inbox-only input is confirmed once the replacement part has received and saved it.

This fork integrates upstream 0.4.12 with shared management for public Bots, Rabi assistant presets and deferred client loading. Private Bots require approval before native Bot tools publish their content to the team. Deleted private Bots retain protected folders, memory and chats until you release them in Settings. Rabi-bound Bots keep memory and learned skills under Rabi ownership; project AGENTS.md proposals remain available. Office directory inputs reject internal links, and PNG decoding bounds allocation and rejects truncated image data.

Upstream group search, background tasks, motion controls and connector delivery changes are included. Legacy parallel conversation parts remain in the Bot’s history and their scheduled tasks move to its current chat. DSH keeps its own global settings in the source Web app, and the Bot entry opens Bot settings. The maintained Web build admits Core 0.4.1-alpha.1 and retains support for 0.4.0-rc.1. DS Bot restores its current Sessions after archival in Core, and permanent deletion follows the Core lifecycle.

In a Bot chat, select a reply avatar to see that run's tool calls and timings. Select a scheduled task's name to open its settings.

Direct Rabi Agent messages appear as a sender notice in Bot chats. Open it to read the message and attachments or inspect the original delivery.

Bot-pair and group history now persists in append-only files under the team's `ledger/` directory, importing existing team history on first use. Group shutdown waits for owned rounds and their final ledger writes. Legacy group prefixes retain their declared length when their `group-lines/` whole-text file and `group-logs/` entry are unavailable, and reads report the missing remainder. Existing legacy source files remain available for recovery. Keep these books with the team when migrating or restoring a snapshot, and use a reader that supports this release's ledger.

**[Download DS Bot for Windows 10/11 (64-bit) / 下载 Windows 10/11（64 位）版](https://github.com/Fei2411/DS-Bot/releases/latest)**, about 212 MB / 约 212 MB. A community project, not an official DeepSeek product. / 社区开源项目，不是 DeepSeek 官方产品。

On that page, download `DS-Bot-<version>-win-x64.exe`. Double-click it to install; DS Bot opens when it is done. No administrator rights, no Node or DSH needed. You need a DeepSeek account (you can sign up with a phone number on the spot) or a DeepSeek API key. DeepSeek bills by usage: see [its prices](https://api-docs.deepseek.com/quick_start/pricing). For macOS, Linux or the DSH plugin, see [Install](README.md#install).

在这个页面下载 `DS-Bot-<版本>-win-x64.exe`，双击就会安装，装好自动打开。不用管理员权限，不用另装 Node 或 DSH。需要一个 DeepSeek 账号（可以当场用手机号注册）或 DeepSeek API Key。DeepSeek 按用量收费，见[价格页](https://api-docs.deepseek.com/quick_start/pricing)。macOS、Linux 和 DSH 插件见[安装](README.zh.md#安装)。

<details>
<summary><b>The browser or Windows warns you, or blocks the installer? / 浏览器或 Windows 提示、拦下了安装包？</b></summary>

The installer is not signed yet, so Windows does not know its publisher.

- Edge says the file is not commonly downloaded: **···** → **Keep** → **Show more** → **Keep anyway**.
- "Windows protected your PC": **More info** → **Run anyway**.
- "Smart App Control blocked …", with no **Run anyway**: there is no safe way around this for an unsigned installer. Use [DSH Desktop with the DS Bot plugin](README.md#install) instead. Do not turn Smart App Control off.
- An antivirus blocks it: check the file first. In Command Prompt, run `certutil -hashfile <file> SHA256` and compare the result with the file's line in `SHA256SUMS.txt` on the release page. If they match, choose to trust the file in the antivirus.
- The installer says it could not uninstall the old version: close DS Bot and run the installer again. If your antivirus stopped the installer, check and trust it as above first.

Still stuck? [Report an install problem](https://github.com/Fei2411/DS-Bot/issues/new?template=install.yml).

安装包还没有签名，所以 Windows 认不出发布者。

- Edge 提示「不常下载」：「···」→「保留」→「显示更多」→「仍然保留」。
- 「Windows 已保护你的电脑」：「更多信息」→「仍要运行」。
- 「智能应用控制已阻止…」，而且没有「仍要运行」：未签名的安装包没有安全的绕过办法，请改用 [DSH Desktop 加 DS Bot 插件](README.zh.md#安装)。不要关掉智能应用控制。
- 杀毒软件拦截：先核对文件。在命令提示符里运行 `certutil -hashfile <文件> SHA256`，和 Release 页上 `SHA256SUMS.txt` 里这个文件的那一行比较，一致后再在杀毒软件里选「信任」。
- 安装时提示卸载旧版失败：先关掉 DS Bot，再运行一次安装包。杀毒软件拦了安装包时，先按上面的方法核对，选「信任」。

还是装不上？[报告安装问题](https://github.com/Fei2411/DS-Bot/issues/new?template=install.yml)。
</details>

Local agents settings read the request data directly. A failed settings page stays contained, and switching pages lets Usage load again.

Automatic model selection for Bot and group sessions updates only the target session. The Host model picker retains its own default-selection behavior.

## Tested host and environment

Release `0.3.6-rabi.1` merges the message ledger, persistent group rounds and batches, auxiliary model retries, lazy mail decoding, current Host APIs, additional languages and the optional phone link. Existing Rabi native scheduled delivery and persistent avatar caching retain their original ownership and caller cancellation. Group and pair message records move to the Bot home ledger while earlier history stays readable. The tested source target is Core rc.2. The last recorded formal Core remains `54931fbd25050ef036e44b1daec931da2bfe7b39` / `0.2.2-rc.1` until environment maintenance records adoption.

Release `0.3.2-rabi.24` fixes native delivery of long stable task IDs generated from Unicode role identifiers. The complete original ID remains intact for queue receipts and deduplication.

Release `0.3.2-rabi.23` adds explicit Rabi → DSH → DS Bot destinations and daily schedules with multiple times under one rule. Task lists follow the exact destination across storage roles. Editing retains source-role revisions, native queue receipts survive conversation parts and restarts, and plugin unload waits for accepted deliveries. Personal task creation no longer requires a primary-role session; group tasks retain DSH behavior.

Release `0.3.2-rabi.22` confines Bot layout overrides to its own chat column so ordinary Sessions retain their controls. Rabi user messages use the same avatar-column spacing and bounded bubble width as Bot messages. The published fixture corrections and upstream sponsor documentation are included.

Version 0.3.2-rabi.1 adds sidebar sections, one settings dialog for Bot and Harness pages, explicit Bot run modes, current local-agent protocol fixes, IM connection recovery, and memory entry IDs, pins, limits, recall, moves and reversible tidying. Existing team data gains optional sections and closed-view records; saved local CLI routes migrate to the `local-` prefix, preserving native OpenCode provider routes. Memory metadata is extended in place and group logs remain readable. Rabi-bound personas continue using Rabi memory and skills exclusively. The Bot workbench, independent pinned chats, reply avatars and last-reply times stay in place.

This maintenance fork tests Windows x64, Node.js `24.22.3`, npm `11.19.1` and pnpm `11.28.5`, running the [pinned Core source Web build](docs/dev/testing.md). The CI runner is `windows-2025`. Earlier-host and cross-platform compatibility matrices are outside this target.

Windows local-agent discovery, the Codex, Claude and ACP drivers, and the manual `ds-bot doctor` command resolve npm `.cmd` shims to their Node entry point and run without a shell or console window. Paths with spaces and array arguments are preserved; cancellation and timeouts target the CLI process itself. Arbitrary `.cmd`/`.bat` scripts are rejected with `UNSUPPORTED_AGENT_WRAPPER`: select the executable or a Node npm entry point instead. No local-agent account is signed in automatically.

Inherited environment variables whose names contain `KEY`, `TOKEN`, `SECRET` or `PASSWORD`, and DSH-owned variables, are withheld from local agents. Explicit engine environment settings and the CLI's own file-based sign-in remain separate.

Set `localAgentsEnabled: false` in the DS Bot plugin configuration to exclude the local-agent integration in that profile. The default is `true`. Disabled profiles do not discover CLIs, register their providers, probe versions or models, or offer local-agent approval tools. The settings page reports the disabled state; modifying local-agent settings is refused. Saved custom agents, CLI session mappings and Bot model references remain intact, and other Bot providers keep working. Re-enable the field to restore the integration; disabling it does not sign accounts out or move their files.

The target above is not a formal-installation claim. Loading or reindexing the team preserves existing DSH Session archives, including an explicit archive with activity stopped. Opening an earlier part remains an explicit action that unarchives that part. See the [test policy](docs/dev/testing.md) for source preparation, behavior and saved-data regressions, Web smoke and CI scope.

**DS Bot**: the desktop app, the project and the plugin / 桌面应用、项目和插件 · **DeepSeek Harness (DSH)**: what they are built on / 它们的底层

Responsive chat changes response strategy while keeping configured tools available. Automatic conversation rollover retains delegated results in their original parent Session; explicit stop drains only owned children. Public Bots keep equal management and can initiate group rounds with posts.

<p align="center">

Rabi-bound Bots use the Rabi assistant preset for new conversations. Existing conversations can be rebuilt with their Bot identity and archived history retained.

Private maintenance 0.2.3-rabi.1 integrates upstream 0.2.3 with avatar storage, browser handoff and steering fixes. It retains the native DSH team panel, Rabi bindings and group library; avatar-library controls stay separate from group documents. Tests use the rc.3 tool executor and authenticated API route.
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.svg">
    <img src="docs/images/logo.svg" alt="DS Bot" width="260">
  </picture>
</p>

# DS Bot

The plugin list shows the DS Bot name and description in the DSH language: English, Chinese, Japanese, Spanish, French, German, Russian or Portuguese. The Bot interface supports English and Chinese.

`0.2.3-rabi.1` integrates the upstream 0.2.3 release, including reusable avatars, browser handoff cards and stored screenshots, task-safe conversation rollover, archived-history paging, group corrections and steering feedback. The Rabi workbench, team libraries, scoped-executor compatibility and deferred client loading remain.

`0.2.0-rabi.1` integrates upstream 0.2.0: group-scoped memory, structured view cards, photos, thinking levels and live turn metrics. This fork keeps equal team-management rights, independent pinned chats, the native Bot panel, Rabi-owned context and memory, group libraries and interrupted-turn recovery.

`0.2.0-rabi.2` retains Rabi bindings when the shared memory overlay opens and keeps the managed-memory label in wide Bot details.

Restoring a Bot chat requests only that Session's metadata on paged DSH hosts. Older hosts retain the full catalog refresh used for navigation.

Bot chats continue interrupted turns and quota failures automatically through DSH's native continuation API, without manual retry buttons or resending user messages. Repeated failures back off; new input, explicit stops and unloading cancel pending continuation. Unknown Rabi write outcomes are not replayed. See the [plugin configuration](ds-bot/README.md) for timing options.

Group chats have Details, Library and Members tabs. Add a Bot directly below the member list. Each group keeps its UTF-8 text documents in a separate folder keyed by the group ID; renaming the group keeps the same folder. Library supports creating, uploading and reading .md, .txt, .csv, .json and .yaml files, with a default 1 MiB file limit. Existing names are never overwritten. Main Bots can use `read_group_library` to list and read any group library. Other Bots can use it for groups they belong to. Deleting a group retains its documents.

Bot name labels are work titles, assigned from actual responsibilities through the existing Bot settings tool. Rabi imports do not use the provider name as a title. Rabi settings discover the local service automatically, and each persona has a binding switch. Group feedback names the members working in that group.

Bot chat failures are shown for the current page visit. Refreshing clears historical error rows and their retry buttons from the chat view, while retaining messages and diagnostic records. New failures remain visible.

In DSH Web, the main **Settings** menu and global shortcut open DSH settings. Inside the DS Bot workbench, **Bot settings** opens the team settings.

**Settings → Rabi** opens Connection first, then Computers after connecting. A discovered but stopped Rabi shows **Start Rabi**; after it starts, retry the connection. If the installation cannot be found, open the Rabi GitHub repository or ask the existing Bot to install and configure it. That request asks your installation directory, personas and preferences before making installation changes. Local discovery and startup require `dsh-rabiroute-agent` 0.13.37 or newer.

**Remote computers:** **Settings → Rabi → Computers** contains one team-wide switch, enabled by default, and a read-only list of remote computers. Use **Manage computer access in Rabi** to open Rabi WebGUI for pairing and authorization. Disabling the switch blocks Bot calls to Rabi remote-computer APIs, including group parts; ordinary DSH sessions are unchanged. The old panel preference is ignored. Other computers need only the Rabi client, without a separate DSH runtime.

English | [中文](README.zh.md)

This is the [vb2250158 maintenance fork](https://github.com/vb2250158/DeepSeek-Bot) of [Fei2411/DeepSeek-Bot](https://github.com/Fei2411/DeepSeek-Bot). For a dedicated execution host with computer and phone browser clients, see [Host deployment](host/README.md).

![version](https://img.shields.io/badge/version-v0.2_preview-blue) ![DSH](https://img.shields.io/badge/DSH-0.2.1--rc.5-4D6BFE) ![license](https://img.shields.io/badge/license-Apache_2.0-green)



DS Bot is a bot plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH). It turns DSH into bots. You create your own bots, then talk and work with them.

## Sponsors

<table>
<tr>
<td width="180" align="center"><a href="https://modelgo.ai/?utm_source=dsbot&utm_medium=sponsorship&utm_content=readme&campaign_id=dsbot&ad_group_id=readme"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/sponsors/modelgo-dark.svg"><img src="docs/images/sponsors/modelgo.svg" alt="ModelGo" width="150"></picture></a></td>
<td>ModelGo is a reliable, high-performance, enterprise-grade AI API aggregation platform. Access leading AI models—including Claude, OpenAI, Gemini, and DeepSeek—with a single API key. Sign up now and get 40% off DeepSeek V4.1 Flash.<br>Exclusive perks for DS-Bot users: get $0.50 in credits when you sign up, earn another $2 after your first API call, and receive up to $10 in bonus credits when you top up! Try it now: <a href="https://modelgo.ai/?utm_source=dsbot&utm_medium=sponsorship&utm_content=readme&campaign_id=dsbot&ad_group_id=readme">ModelGo Official Website</a></td>
</tr>
</table>

<h2></h2>

![Say one sentence to Chief, and it sets up the bots and the group chat](docs/images/team.png)

**Harness integration:** DS Bot opens below automation in the native DSH sidebar and folds it to the icon rail. The team list, shared conversation and details stay in separate columns. Native navigation stays available, and the floating title/memory-update pill is removed.

DS Bot follows the active DSH skin by default, including light and dark mode. **Settings → General → Theme** also keeps the standalone palettes and custom accents available.

Manage plugins through the native **Plugins** entry. The team footer opens **Bot settings** directly, where Bot usage, connectors and tasks remain available. Bot usage includes Bots and group chats; global usage stays in Harness settings.

**Rabi binding:** open **Bot settings → Rabi → Connect**, connect local Rabi, then choose **Bind as Bot** or **Bind all personas**. Binding reuses an existing Bot and waits for model selection. With `dsh-rabiroute-agent` 0.13.34 or newer and Agent Hooks enabled, the original DSH session uses Rabi’s persona, memories, plans, role skills and lifecycle decisions. Avatar images are saved under the Bot data folder (`bot/rabi-avatars/`) after a successful Rabi read. Startup and offline display use the saved image immediately, with stale images refreshed in the background at most once per minute. Failed refreshes keep the last successful image. A cancelled viewer stops waiting immediately. Other viewers and the disk cache share the ongoing Host refresh. Bot names and role links remain in the saved team. The image cache supplies display only. The Bot’s library displays Rabi memory, plans, skills and persona. The bound Bot stops using DS Bot’s independent memory and review. Data and changes stay in Rabi; connection or binding failures stop dependent work. Unlink keeps the Bot and restores its ordinary mode.

With Rabi Route Control 0.1.29 or later, linking a persona also adds the DSH connection if needed and sets the Bot as the persona’s primary Agent. For an existing link, use **Set as Rabi primary Agent**. You can switch the primary Agent later in Rabi’s role settings.

The right panel centers the avatar, name and role above Details and Library. Details starts with one model selector, current turn metrics and scheduled tasks. Open the gear menu to change the Bot’s permission preset, working folder or instructions. Background tasks has its own tab when the current chat has any. Rabi resources live in Library. A window-local cache separates Bot, persona, resource and item reads, keeps in-flight requests alive across navigation, and refreshes retained content in the background on return. Duplicate reads share one request. Pages append and resume; memory categories appear together without nested menus or manual refresh. The cache retains up to 64 views and about 4 MiB of inactive content, never enters browser storage, and never supplies Agent context.

Details and Scheduled tasks show only Rabi rules explicitly addressed to this DSH instance and personal Bot, across all Rabi storage roles. Persona binding does not decide which rules appear. Create, edit and delete personal schedules here; new tasks use the confirmed DS Bot destination and a selected Rabi storage role, while edits retain the original source role and rule identity. Daily schedules can include several times under one task identity and enable switch; duplicate times are combined on save. Daily, interval and one-time schedules use the Rabi host's time zone. Existing action targets, scripts and unrelated rules stay in Rabi. Changes check the exact destination and source-role configuration revision; uncertain operations retain their original request in this window for retry. Group chat schedules continue using DSH. Rabi integrations can discover personal Bot destinations through the authenticated `POST /api/bot` endpoints `rabi-automation-catalog`, `rabi-automation-deliver` and `rabi-automation-reconcile` (schemaVersion 1). Delivery uses an opaque Home/workspace scope, stable Bot ID, delivery ID and message; acceptance confirms the native queue, and retries reconcile the original Session receipt across conversation parts. Groups are excluded from this interface.

Rabi automation reminders use the native DSH schedule message source and public reminder framing. Optional `scheduledAt` is the UTC occurrence instant. When omitted, framing records the DS Bot admission time. Acceptance requires acknowledged Session persistence. Receipt checks read archived Sessions without starting their Agents and accept live receipts after persistence is confirmed.

Drag either column divider to resize the conversation list or details. Widths stay on this browser; double-click resets a column, and the focused divider accepts arrow keys. Narrow panels hide details and then compact the list to keep the chat usable.

Every Bot can create and change Bots and manage every group chat. Right-click a chat to pin or unpin it. Pinned chats stay at the top of the list and show the same message previews as other chats. Pinning is saved independently of permissions.

The chat tail shows feedback as soon as a message is submitted, names active Rabi connection/synchronization waits and retains actionable failures. Bound Bots connect automatically; a stopped Rabi Host is reported explicitly and is never silently started. Hook progress requires adapter 0.13.36 or newer.

## Install

For this fork's host and browser clients, follow [Host deployment](host/README.md). The instructions below install the original upstream plugin.

**Desktop app (Windows, macOS, Linux)**

The desktop app bundles a pinned DSH, so you do not need to install DSH first. Download the package for your system from [dsbot.app](https://dsbot.app) or [Releases](https://github.com/Fei-Craft/DS-Bot/releases/latest), open it, and configure a model in Settings (it can also copy your existing bot team from DSH).

If your OS warns about an unsigned app: on Windows select **More info** → **Run anyway**; on macOS open **System Settings** → **Privacy & Security** and select **Open Anyway**.

**As a plugin in DSH**

First install DSH and configure at least one model in it. DS Bot uses the models from DSH.

- **DSH Desktop**: In the sidebar, select **Plugins** → **Add plugin**, enter `ds-bot` (in mainland China, set **Registry** to **Mainland China mirror**), then select **Install** and **Enable now**.
- **DSH Web** (needs Node.js `22.19` or later, and pnpm):

```sh
npx @deepseek-ai/dsh@0.2.2-rc.5 plugin --profile web add ds-bot
npx @deepseek-ai/dsh@0.2.2-rc.5 web
```

**Docker (NAS, Linux server)**

See [`docker/README.md`](docker/README.md).

## Setup

The easiest way to set up other bots and group chats is to just talk to your Main Bot.

**Settings** opens on an **Overview** console showing items that need attention, your team, last 7 days' usage, and quick cards for every area. Press `⌘K` / `Ctrl+K` (or use the top search bar) to jump straight to any setting, bot, group chat, or model. **General** switches between **General** and **Shortcuts** tabs, while other multi-section domains scroll as one page with top anchors:

- **Account**: DS Bot Cloud Account and DSH account
- **General** & **Appearance** (General · Shortcuts; live preview, 8 UI languages, themes, layout and motion)
- **Models**: Providers · Local agents · Bot models · DeepSeek services
- **Team**: Bots · Group chats · Scheduled tasks
- **Connect**: Connectors · IM · Phone · API
- **Tools**: Computer use · Browser · Capabilities · Secrets · Web search
- **Plugins**: Built-in plugins (such as Bot Browser), plugin catalog, and UI/theme extensions
- **Usage** & **About DS Bot** (includes **Privacy** and **Feedback**)

In the standalone desktop app, you can sign in to a **ChatGPT** or **SpaceXSI** plan for bot models without an API key (requires OS-backed secure storage). Open **Settings → Models → Providers**, choose **OpenAI** or **SpaceXSI Plan** (or add it under **Add a provider**), and sign in. See [Models](ds-bot/README.md#models) for details.

> **Note on web search and fetch**: DS Bot selects its `auto` providers (`web-search-auto` and `web-fetch-auto`) for the whole profile. If you disable either one, select another registered provider in that profile too. See [Web search](ds-bot/README.md#web-search) and the [recovery steps](docs/known-issues.md#web-search-fails-everywhere-after-turning-off-web-search-auto).

## Features

In DSH Web, Bot details use the shared two-column model picker when the Codex Model Selector plugin is available. The field shows the current model and reasoning effort. Browse providers in the left column and their models, with brand marks, in the right column.

### Browser remote (preview)

Use the phone app's interface in a browser without installing it. On the computer, open **Settings → Connect → Phone**, enable phone access, show a pairing code, then choose **Open in a browser** or **Copy browser link**. You can also paste the pairing link into the web app. The browser pairs as another device over the existing end-to-end encrypted link; remove it from the computer's paired-device list to revoke access.

The Relay Server must serve the web build: run `npm ci && npm run export:web` in `mobile/`, then set `DSBOT_LINK_WEB_DIR` to the absolute `mobile/dist` directory when starting the [Relay Server](link/README.md). Use HTTPS/WSS outside localhost. `relay.dsbot.app` needs this deployment before its browser links work. Browser storage is AES-GCM encrypted with a non-extractable key in IndexedDB, but the browser still runs the Server's page: only use a trusted Server. Sensitive operations require the phone app or computer, and there are no background notifications. See the [design and security limits](docs/plans/2026-11-17-web-remote.md).

### Local API & MCP

Other agents on this computer (Claude Desktop, Cursor, Codex, Antigravity, or your own scripts) can call your Bots and group chats through the unified local API gateway. Open **Settings → Connect → API**, turn it on (off by default, bound to `127.0.0.1:17830`), and create scoped, revocable Bearer tokens. Each token is shown once and stored as a salted hash; private Bots stay excluded unless explicitly confirmed per token.

The same local gateway serves versioned `/v1/*` REST + SSE endpoints, Streamable HTTP MCP (`/mcp`), an optional OpenAI-compatible adapter (`/compat/openai/v1/*`), and the `ds-bot` CLI (`ds-bot mcp` stdio bridge, `ds-bot send`, `ds-bot event`). Existing `mcp.json` setups and `npx -p ds-bot ds-bot-mcp` commands migrate automatically. See the [design](docs/plans/2026-11-21-external-api.md).

### Bot

The leftmost **Bot chat** tab opens the Bot workspace. Select **Chat** or another session tab to open that DSH view for the same Bot session.

Messages sent while a Bot is working separate the surrounding replies. Each reply keeps its own speaker heading, reasoning disclosure and thinking time, including after reloading the chat.

Each bot is a long-lived identity with one continuous conversation—no session lists or manual session switching. When context fills up, DS Bot condenses or moves to a fresh part automatically while earlier history stays readable and searchable. Each bot keeps its own saved profile (model, thinking level, instructions, working folder and permission preset), separate from the host's DSH installation profile.

Type `/new-part` when a bot is idle to start a clean context without a handoff note (in a group chat, `/new-part` resets all idle members or `/new-part @Bot` targets specific ones; chat history, group notice, shared to-dos, scheduled tasks, and long-term memory stay intact). `/new-part` is not offered in IM. In the phone app, type `/new-part` in a Bot's own chat, or Start a new part in Bot details; a group's `/new-part` is run from the computer. All other messages to a bot continue its active conversation; assign unrelated work to separate bots or groups.

Each bot can have its own working folder, extra folders, and permission preset—just tell it when to switch folders. Slow shell commands move to native background jobs automatically, new messages queue or steer cleanly while a bot is busy, and you can delegate parallel work across multiple bots or type `/side` to ask a side question. Bots also maintain long-term memory, render interactive charts/tables/forms in replies, run scheduled tasks (`/scheduled-task` opens a chat's tasks), and can be organized into collapsible sidebar sections.

![Bot details: model, memory, usage](docs/images/details.png)

### Main bot

The Main Bot is your chief. It has elevated rights to create and manage other bots and group chats (only you delete bots or change Main Bot status). A new team starts with a Main Bot named **Chief**—talk to it whenever you want to build out your team or ask how something works.

You can rename Chief or change its avatar in **Settings → Team → Bots** without changing its Main Bot role.

### Group chats

Every group chat has an admin that answers your messages by default. Type `@Name` in your message to call a member directly, or use **+ → Reference a chat** to attach another chat as context. In a Bot's own group reply, `@Name` is display-only—Bots assign in-group tasks with `delegate_work` (and from outside a group, call `post_to_group` with `intent: "request"`).

Select a group in **Settings → Team → Group chats** to set or remove its avatar. Without a photo, the group shows its members' avatars.

When you mention several members in one message, they run in parallel and report progress. Members share a group memory, working folder, task board (`group_task`), and to-do list (`group_todo`). For larger projects, a group can run a **Goal** (`/goal`): the admin aligns with you on completion criteria, splits the work into stages, and verifies evidence before moving on.

Each bot keeps a separate conversation history per group apart from its private chat with you. Because a bot's first turn in a new group includes a short brief from its private chat, ask bots to post project updates and task assignments inside the relevant group to keep project context together.

![Group chat: the admin, Chief, hands the work to Writer and Coder](docs/images/group.png)

### Private bot

Settings → **Capabilities** is a shared library of MCP servers, skills and packs. Add a capability to a Bot in its settings; it is available from that Bot's next message in its own chat and group chats. A local MCP command that a Bot adds needs your approval before it can run.

Turn on **Private** in a bot's settings and assign it a separate working folder for sensitive work. Other bots cannot read its folder, memory or chat history, and sending messages out or writing outside its folder requires your approval. Even after deletion, its records and folder stay protected until you release them in Settings.

A private bot cannot be a Main Bot or join group chats. This isolates it from other bots in your team, not as an OS sandbox: shell and network access still apply, and its model provider receives the conversation.

### Local agents

Connect coding-agent CLIs already installed on your computer directly as bots—including Claude Code, Codex CLI, Cursor CLI, GitHub Copilot, Devin CLI, OpenCode, Gemini CLI, Antigravity, Kimi CLI, Kilo CLI, Kiro CLI, Qwen Code, and more (24 built-in CLIs plus custom CLIs). A local-agent bot uses the CLI's own sign-in, plan, models, tools and context, while still participating in private chats, group chats, handoffs and memory.

Because it uses the CLI's own tools, shared capabilities and connectors in DS Bot are not passed into it, and switching between model and local-agent modes starts a fresh conversation part. Only CLIs that reject MCP servers altogether run without team tools. Note that Cursor CLI saves the last chosen model as its own global default (`~/.cursor`); keep **CLI default** if you do not want to change your terminal default.

### Browser

Each bot has its own isolated browser with separate logins, and in the desktop app can import cookies and supported `localStorage` from files or local browsers (including Chrome/Edge, Safari, Brave, Arc, Firefox and Zen). **Bot Browser** is built in and enabled by default; in **Settings → Plugins** you can toggle it off (falling back to read-only sidebar `read_browser`/`open_browser`) or add another browser plugin, and **Settings → Tools → Browser** manages per-site action grants. Posting, uploading, downloading and deleting require approval unless preauthorized; logins, CAPTCHAs and payments hand control back to you.

In the desktop app, Bot Browser shares the embedded sidebar panel (keeping `read_browser`/`open_browser` available). In DSH Desktop plugin mode (without the desktop app CDP relay), Bot Browser runs in an external Chromium window and hides sidebar `read_browser`/`open_browser` until toggled off; DSH Web has no embedded browser panel. Only the desktop app persists panel sign-ins across restarts and supports cookie import.

### Computer use

Enable **Settings → Tools → Computer use** to let bots operate desktop apps within your limits. Set a per-bot access level (view only, background, or foreground) and allowed apps, with an on-screen indicator to pause or take over at any time; sensitive apps such as system settings and password managers are never granted.

All bots share your desktop, so only one bot can hold an app or the foreground pointer at a time. On Windows, Chrome/Electron apps often need **foreground** and elevated apps cannot be controlled; macOS requires macOS 14+ with Accessibility and Screen Recording permissions; Linux supports X11 (Wayland is limited).

### Connectors, capabilities and plugins

- **Settings → Connect → Connectors**: Connect GitHub, X, Gmail, QQ Mail, 163 and other mailboxes, and remote MCP servers (OAuth browser sign-in or static headers/keys), or import configs from Claude Desktop, Cursor and VS Code. Credentials stay in encrypted/protected secrets (`Settings → Tools → Secrets`, including optional 1Password CLI integration), and outbound emails require confirmation by default.
- **Settings → Tools → Capabilities**: Manage shared MCP servers, skills and packs for the team. Each bot can set an item to **Always on** (loaded every turn), **In catalog** (listed in a compact index and loaded on demand via `use_pack` / `drop_pack`), or **Off**. Local commands added by a bot require your approval before they run.
- **Settings → Plugins**: Manage built-in plugins (such as Bot Browser), browse the plugin catalog, and enable UI or theme extensions. See [`docs/plugin-development.md`](docs/plugin-development.md).
- **Optional code-mode executor (experimental)**: Opt into `ds-bot/code-mode` by setting `config.codeMode.enabled: true` on the active profile's `bot` row (`cordis.patch.yml`) and restarting. See [`docs/plans/2026-12-09-code-mode-v2.md`](docs/plans/2026-12-09-code-mode-v2.md).

### Web search & DeepSeek services

- **Web search & fetch**: The `auto` providers (`web-search-auto` and `web-fetch-auto`) use the asking conversation's own model route and key (never borrowing another route's key), try DeepSeek's official Search API on matching routes, and fall back to keyless search and tiered HTTP/browser fetch. To use DeepSeek's official Search and Fetch APIs across all models, turn on **Use the new Web Search API** under **Settings → Tools → Web search**.
- **DeepSeek services** (**Settings → Models → DeepSeek services**): With a DeepSeek API key in **Settings → Models → Providers**, you can independently opt into document/image OCR (`read_document`), DeepSeek text-to-speech, and DeepSeek dictation for any model. Each switch is off by default and billed to your own API key.

### Office files

Bots can create, inspect and edit Word (`.docx`), PowerPoint (`.pptx`) and Excel (`.xlsx`) files directly, and render pages to images to verify layout. The desktop app ships the full offline runtime; DSH Web can inspect and edit existing documents, while creating from scratch and page rendering require the desktop app or DSH Desktop.

### Local API & MCP

Other agents on this computer (Claude Desktop, Cursor, Codex, Antigravity, or your own scripts) can call your Bots and group chats through the unified local API gateway. Open **Settings → Connect → API**, turn it on (off by default, bound to `127.0.0.1:17830`), and create scoped, revocable Bearer tokens. Each token is shown once and stored as a salted hash; private Bots stay excluded unless explicitly confirmed per token.

The gateway serves versioned `/v1/*` REST + SSE endpoints, Streamable HTTP MCP (`/mcp`), an optional OpenAI-compatible adapter (`/compat/openai/v1/*`), and the `ds-bot` CLI (`ds-bot mcp` stdio bridge, `ds-bot send`, `ds-bot bots`, `ds-bot groups`, `ds-bot run`, `ds-bot event`, `ds-bot health`, `ds-bot doctor`, `ds-bot repair-session`). Existing `mcp.json` setups and `npx -p ds-bot ds-bot-mcp` commands migrate automatically. See the [design](docs/plans/2026-11-21-external-api.md).

### Mobile app & browser remote

Control your running bot team from iOS, Android, or a browser over an end-to-end encrypted link (Noise IK)—either through a Relay Server (outbound only, no public IP or open ports) or over direct transports (LAN, Tailscale, SSH tunnel). Open **Settings → Connect → Phone**, enable phone access, and scan the QR code in the mobile app (Android APK in [Releases](https://github.com/Fei-Craft/DS-Bot/releases/latest); see [`mobile/README.md`](mobile/README.md) for iOS).

For **browser remote (preview)**, pick **Open in a browser** or **Copy browser link** on the same pairing screen to use the mobile interface without installing an app; remove it from the paired-device list to revoke access. Browser storage is AES-GCM encrypted with a non-extractable key in IndexedDB, but the browser still executes the Relay Server's page—only use a trusted server (sensitive operations require the phone app or computer, and there are no background notifications). Self-hosted relay deployment (`mobile/` `npm run export:web` + `DSBOT_LINK_WEB_DIR`) and security limits are in [`link/README.md`](link/README.md) and [`docs/plans/2026-11-17-web-remote.md`](docs/plans/2026-11-17-web-remote.md).

### IM

In **Settings → Connect → IM**, link any bot or group chat to WeChat, Feishu, DingTalk, WeCom, QQ, Telegram, Discord or Slack. Chat, `@` bots in groups, and answer question/approval cards directly from your messaging app while your computer is running.

WeChat supports private chat with the QR-paired account only; WeChat and QQ enforce platform reply windows; WeChat, QQ and DingTalk use numbered replies instead of card buttons; secret cards cannot be submitted from IM apps.

### Usage & appearance

In **Settings → Usage**, track token usage by time range, bot and model. In **Settings → Appearance**, pick themes, accent colors, bubble or flat message layout with width sliders, interface motion tiers, and avatar animation levels—all with live preview across 8 supported languages.

![Usage page](docs/images/usage.png)

## Data & privacy

All data stays on your computer: in the data folder chosen for the desktop app (`~/.ds-bot` by default), or in `bot/` and `sessions/` inside your DSH home folder (`~/.dsh` by default) for the plugin. Uninstalling the app or plugin does not delete your data.

Optional anonymous telemetry is gated behind a one-time notice before anything is sent, and can be changed, inspected (raw JSON of the last 20 payloads), or disabled anytime in **Settings → About DS Bot → Privacy** (or via `DS_BOT_TELEMETRY_DISABLED=1` / `DO_NOT_TRACK=1`). Chats, memories, secrets, file paths, Bot names, private Bots, error messages, and IP addresses are never collected. Upstream DSH official API session-log upload and feedback session upload are disabled by default in DS Bot, with private Bots permanently excluded. See [`docs/plans/2026-11-25-telemetry-and-privacy.md`](docs/plans/2026-11-25-telemetry-and-privacy.md) and [`telemetry/`](telemetry/).

## Documentation & development

- Documentation index and architecture map: [`docs/README.md`](docs/README.md)
- AI coding agent instructions: [`AGENTS.md`](AGENTS.md)
- Plugin internals and configuration: [`ds-bot/README.md`](ds-bot/README.md)
- Desktop app internals and packaging: [`app/README.md`](app/README.md)
- Security model: [`SECURITY_MODEL.md`](SECURITY_MODEL.md)
- Development setup, tests and workflow: [`CONTRIBUTING.md`](CONTRIBUTING.md)
- Version history: [`CHANGELOG.md`](CHANGELOG.md)

## Acknowledgments

- [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness): DS Bot is built on the DSH plugin system and Sessions. Model Bots use its agent loop and model service; local-agent Bots use their CLI's tools and model access. Auxiliary model calls run outside the agent loop, while web search/fetch and DeepSeek OCR, TTS and ASR make direct service requests.
- [esbuild](https://esbuild.github.io/): bundles the plugin's interface code.
- Thanks to these projects for the ideas they published. DS Bot learned from their designs and does not contain their code:
  - [AgentMemoryRepo](https://github.com/AgentMemoryRepo/agentmemoryrepo): the Markdown format of Bot memory.
  - [OpenAI Codex](https://github.com/openai/codex): checkpoints that keep the user's messages next to the summary, and message anchors for chat search.
  - [OpenMausBot](https://github.com/milind-soni/OpenMausBot): group chat rounds and @mention relays.
  - [Hermes Agent](https://github.com/NousResearch/hermes-agent) and [Hermes Bot Mode](https://github.com/NousResearch/Hermes-Bot-Mode): one session per member per group chat, and handoffs that carry the earlier user messages.
  - [OpenCode](https://github.com/sst/opencode), [goose](https://github.com/block/goose), [pi](https://github.com/badlogic/pi-mono) and [Gemini CLI](https://github.com/google-gemini/gemini-cli): when to condense a long chat, and what a handoff note holds.
  - [obelisk](https://github.com/tommy0103/obelisk): chat search with a SQLite full-text index.
- Everyone who tries DS Bot, asks questions and reports bugs.

## License

[Apache License 2.0](LICENSE). Provided "as is", without any warranty. Third-party code and its license are listed in [NOTICE](NOTICE).

## Disclaimer

DS Bot is an independent community project. **It is not an official DeepSeek product**, and it is not affiliated with, endorsed by or sponsored by DeepSeek. "DeepSeek", "DeepSeek Harness" and the other names are trademarks of their owners. They are used here only to say what this plugin works with.

Bots use your own model quota, and they read and write files and run commands when you ask them to. Check important actions yourself.

## Recovering interrupted Bot conversations

When a group chat resumes, a queued image and its caption reach the intended Bot together in their own round. An earlier reply can finish first.

When the model fails to start and DSH returns a message to the queue, click **Continue** after correcting the problem. The first click wakes the original message. Any later messages stay in order.

DS Bot resumes an interrupted delivery with its original message ID. If the host cannot wake it in place and another input is waiting, DS Bot keeps the queue intact for review. Background dispatch waits for the current reply to finish before delivering the work that reply resumed. Other incoming messages can still guide the active turn.

## Rabi Assistant chat

Rabi Assistant sessions use the persisted ignorable `rabiroute/assistant-mode` event with `{ version: 1 }` to begin explicit chat presentation. Earlier assistant messages remain readable. After that marker, successful `rabiroute_assistant_say` results with matching text and execution metadata appear as chat bubbles. A scheduled run without a visible reply can record a chat status through the ignorable `rabiroute/assistant-schedule-reply` event with `{ turn, text }`. The chat gives explicit speech priority. For older runs without a chat reply, the Bot avatar opens the run record, including any saved final text. Refresh, earlier parts, previews and chat search rebuild from the recorded messages.
