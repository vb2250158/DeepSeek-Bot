# 参与 DS Bot 开发

[English](CONTRIBUTING.md) | 中文

感谢参与。本文说明团队怎么协作、怎么搭环境、怎么测试改动，以及改动必须遵守的规则。插件做什么、用户怎么安装，见 [README.zh.md](README.zh.md)。

## 谁可以提 Pull Request

本仓库的协作者直接在这里推分支，向 `dev` 提 Pull Request（见[协作方式](#协作方式)）。目前只有协作者能提 Pull Request。如果你不是协作者，发现 bug 请开 Issue（见[报告问题](#报告问题)），提问或建议请到 [Discussions](https://github.com/Fei-Craft/DS-Bot/discussions)。

清晰的问题报告、根因排查或被采纳的功能建议，与 Pull Request 同等宝贵。如果外部用户提交的 Issue 或想法直接促成了修复或功能落地，维护者可能会在提交中将提出者列为 `Co-authored-by`（见[为高质量 Issue 署名 Co-author](#为高质量-issue-署名-co-author)）。

## 最重要的规则

1. **基于 DSH 构建，不改 DSH。** Bot 功能是 DSH 插件：只用 DSH 有文档的插件接口（Cordis 服务、插件客户端入口、profile patch）。桌面应用只通过 DSH 有文档的入口启动 DSH（`@deepseek-ai/dsh/profile-boot`、`dsh` 命令）。不修改 DeepSeek Harness，不依赖 DSH 安装目录里的文件。功能需要 DSH 没有提供的能力时，先在这里开 Issue；修复可能应该放在 DSH 里。
2. **Bot 的工作跑在 DSH Session 里。** 每个 Bot 都有自己保存的配置（包括模型、思考强度、指令、文件夹和权限），不是独立的 DSH profile。私聊、群内工作和后台任务各用独立 Session；长上下文可以原地压缩，也可以交接到新分段。模型 Bot 使用 DSH 的 agent 循环和模型服务；本地智能体路由把工具、模型访问和上下文交给 CLI。辅助模型调用不经过 agent 循环，DeepSeek OCR/TTS/ASR 和搜索 / 抓取还会直接请求服务。不要假设所有请求都走 DSH 模型路由，也不要另加无关的运行时。
3. **任何地方都不放真实密钥。** 不要提交 API key、token、cookie、`DSH_HOME` 目录、日志，或带个人信息的截图。测试和测试台用脚本化的模拟模型，不需要密钥。
4. **只用原创素材。** 不要从其他产品或网站复制代码、文字、图标、logo 或其他图形。唯一例外是与 Apache 2.0 兼容许可的代码：注明出处，并把它的声明加进 `NOTICE` 文件。
5. **验证受影响的行为。** 按[测试改动](#测试改动)选择检查，复用输入未变化的通过结果。

## 协作方式

团队里谁都可以做任何工作：分诊、修 bug、做功能、改界面、写文档。只有一部分决定归维护者：产品方向、改动已定的设计、这些规则、发版和架构。需要这类决定的 Issue 和 Pull Request 带 `maintainer` 标签；开工前先等维护者回复。DS Bot 要做成什么，见 [docs/vision.zh.md](docs/vision.zh.md)；已定的设计在 [docs/plans/](docs/plans/)；UI 规范见 [docs/design/ui-standard.md](docs/design/ui-standard.md)。拿不准是 bug 还是设计如此时，先查这些文档，再在 Issue 里问。

### 分支

| 分支 | 用途 | 谁来合并 |
|---|---|---|
| `dev` | 集成分支。所有修复和功能先进这里 | 所有协作者，CI 通过即可 |
| `main` | 只放已发版的代码。维护者发版时把 `dev` 合进来，或合入热修 | 维护者 |
| `fix/<Issue 号>-<短名>`、`feat/<Issue 号>-<短名>`、`docs/<短名>`、`chore/<短名>` | 你的工作分支。从最新的 `dev` 切出 | — |

- 分支名不要以 `dev/` 开头。有 `dev` 分支时，Git 建不了 `dev/<名字>`。
- 同步分支用 `scripts/merge-dev.sh`：合入 `origin/dev`，生成文件 `ds-bot/client.js` / `ds-bot/src/shared/release-notes-generated.js` 冲突时取 `dev` 的版本再执行 `npm run build` 重新生成（热修分支用 `git merge main`）。已推送的分支不要 rebase，也不要强推。
- 默认分支是 `main`，所以 GitHub 新建 Pull Request 时默认的 base 是 `main`。请改成 `dev`。

### Issue

1. **分诊。** 给每个新 Issue 打类型、优先级和领域标签（见[标签](#标签)）。每个 Issue 只有一个优先级标签。具体步骤和列出待分诊 Issue 的脚本见 [.agents/skills/issue-triage/](.agents/skills/issue-triage/SKILL.md)，AI 也可以照着做。
   - 是提问（怎么装、怎么用）：选 **Convert to discussion**，转到 Q&A 分类。
   - 信息不够，找不到原因：加 `needs-info`，写清楚还缺什么。`issue-housekeeping.yml` 会在 7 天后自动提醒、14 天无回复后自动关闭。
   - 原因在 DSH 或其他插件：加 `upstream`，并链接到应该处理它的地方。
   - 和已有的 Open Issue 相同：加 `duplicate`，链接原 Issue，关闭这一条。
2. **认领。** 开工前把 Issue 指派（Assign）给自己，并在 Issue 里写「我来做」，避免两个人做同一件事。已经有人认领的 Issue 不要抢；想接手先在 Issue 里问。
3. **功能。** 新想法先在 Discussions（Ideas）里讨论。维护者认可后，再开成带 `enhancement` 标签的 Issue。做功能前，先在 Issue 里写几句打算怎么做。大功能在同一个 Pull Request 里附上设计说明 `docs/plans/<日期>-<主题>.md`。
4. **有证据才关。** 关闭 Issue 时，附上修复它的 Pull Request 或提交、它重复的 Issue，或不修的原因。评论用 Issue 本身的语言。

### 标签

| 维度 | 标签 |
|---|---|
| 类型 | `bug` · `enhancement` · `documentation` |
| 优先级 | `P0` 崩溃、丢数据或无法使用 · `P1` 影响日常使用 · `P2` 一般缺陷或功能 · `P3` 建议或窄场景 |
| 领域 | `area/host` 服务端（`index.js`、`src/host/`）· `area/client` 界面（`src/client/`）· `area/group` 群聊、@ 提及、Bot 之间的消息 · `area/memory` 记忆、对话分段、上下文 · `area/browser` Bot 浏览器、读网页、网页搜索 · `area/build` CI、发版、脚本、测试台 · `area/docs` |
| 流程 | `maintainer` 等维护者 · `needs-info` 等报告人 · `upstream` 原因在 DSH 或其他插件 · `duplicate` · `auto-found` 自动测试发现 · `good first issue` · `do-not-close` 免自动关闭 |
| 发版与门禁 | `needs-product-ok` 用户可见改动待产品验收 · `ui-slot-approved` UI 门禁变更维护者签字 · `ci/full-package` 按需触发全量打包 CI · `release/hotfix` · `release-blocker` |
| PR 制作 Agent | `agent/antigravity` · `agent/claude-code` · `agent/codex` · `agent/devin` · `agent/dsbot` · `agent/other`（哪个 AI Agent 开的 PR） |
| PR 审查状态 | `review/approved` · `review/changes-requested` · `review/needs-decision` · `review/re-review`（互斥）· `reviewed-by/<agent>`（哪个 AI Agent 做的独立审查） |

跨多个领域或不属于任何领域的 Issue，不打领域标签。

### Pull Request

1. 向 `dev` 提 Pull Request，按模板填写。用 `Fixes #<号>` 关联 Issue；修 bug 的 PR 一定要写明修的是哪个 bug。从 fork 提 Pull Request 时，请保持勾选 **Allow edits from maintainers**，方便维护者在合并前解决冲突或做小调整。
2. 在模板的 **Changelog** 一栏写一句用户能看到的变化，没有就写「无」。不要改 `CHANGELOG.md`：维护者发版时根据这些句子统一写。
3. CI 通过且独立审查通过（带有 `review/approved` 标签）后，用 **Create a merge commit** 合并到 `dev`，然后删除分支。
4. 合进 `dev` 的修复不会关闭对应的 Issue：`Fixes #<号>` 只在合入默认分支时生效。Issue 会一直开着，直到发版，意思是「已在 `dev` 修复，尚未发版」。

一个 Pull Request 只对应一个 Issue。大改动拆成多个 Pull Request。

### 为高质量 Issue 署名 Co-author

清晰的问题报告、根因排查或经过思考的功能建议，往往与 Pull Request 同等宝贵。当外部用户的 Issue 或被采纳的 Discussion 想法直接促成了修复或功能落地时，维护者可以酌情在对应实现的提交中添加 `Co-authored-by`——若分支已推送，直接写在合入 `dev` 的合并提交里（不要为了补署名而 rebase 或强推）：

- **适用范围**：由维护者酌情授予，面向有实质贡献的反馈（清晰复现、定位根因，或直接促成落地的方案/功能建议）。一句话许愿、重复或低信息量的报告不予署名；提交作者本人开的 Issue 也不重复署名。
- **格式与隐私**：一律使用对方的 GitHub noreply 邮箱，绝不填写私人邮箱。通过 GitHub API 查询数字 ID：

  ```sh
  gh api users/<login> --jq '"\(.id)+\(.login)@users.noreply.github.com"'
  ```

  在提交说明末尾空一行后添加 trailer，将上面命令的输出填入 `<...>`，并配合 `Fixes #<号>` 与 `Reported-by: @<login>`（或 `Idea-by: @<login>`），让 Git 历史清楚区分「提出问题/想法」与「编写代码」：

  ```text
  Fixes #<号>
  Reported-by: @<login>
  Co-authored-by: <login> <123456+login@users.noreply.github.com>
  ```

  （2017 年 7 月前注册的旧版 GitHub 账号若数字 ID 形式未关联到主页，可改用 `<login>@users.noreply.github.com`。）

- **尊重意愿**：合并前尽量在 Issue 回复中说明计划署名。若对方不希望被写入 Git 历史，不加 `Co-authored-by`（可改为仅在 Release Notes 致谢）。
- **仍禁止为 AI 署名**：该机制仅面向提出 Issue 或想法的人类贡献者，绝不把 AI 工具或 Bot 写成作者、提交者或 `Co-authored-by`。

### 合并冲突

- **生成产物（`ds-bot/client.js`、`ds-bot/assets/deep-view-rich.js`、`ds-bot/office.js`、`ds-bot/src/shared/release-notes-generated.js`、`ds-bot/link.js`）**：不要手工解决。先解决源码里的冲突，再在 `ds-bot/` 运行 `npm run build`，提交重新生成的产物。
- **`CHANGELOG.md`**：Pull Request 不改它，所以不应该冲突。如果冲突了，两边都保留。

### 发版（维护者）

1. 通过 `.github/workflows/cut-release.yml`（`stable` / `daily` / `hotfix` 模式）——或手动向 `dev` 提 PR——同步更新 `ds-bot/package.json`、`app/package.json` 与 `README.md` / `README.zh.md` 版本号，编写 `ds-bot/src/shared/release-notes.json`（应用内更新说明）和 `CHANGELOG.md`，并重建生成产物。`dev` 分支每日两次的 Alpha 预发布由 `.github/workflows/alpha-release.yml` 自动完成。
2. 提一个从 `dev` 到 `main` 的 Pull Request，标题为 `release: vX.Y.Z`。`.github/workflows/release-auto-fixes.yml` 会自动核对 `Fixes #<号>` 列表，并在合并后兜底关闭遗漏的 Issue。
3. 合并前按[发版前真机检查](docs/dev/release-checklist.md)在真机验证并把结果贴在 PR 里。用 merge commit 合并后在 `main` 上发布 GitHub Release `vX.Y.Z`（不勾「Set as the latest release」）：`.github/workflows/release.yml` 会校验 tag、构建桌面端安装包（Windows、macOS arm64/x64、Linux AppImage/deb）与 Android APK（`mobile/` 有改动或勾选 `force_android` 时），上传 `SHA256SUMS.txt` 和下载表、标为最新并把 `ds-bot` 发到 npm（预发布发到 `next` 标签）。不要手动 `npm publish`。
4. 热修：从 `main` 切 `fix/hot-<短名>`，带 `release/hotfix` 标签向 `main` 提 Pull Request，发补丁版本后再把 `main` 合回 `dev`。

## 搭建环境

本 fork 使用 Windows x64、Node.js `24.15.0`、npm `11.12.1` 和 pnpm `11.28.5`。测试固定公开 Core 源码 `3ff2154e44fcec3b98e1c529ae9f62b26b20096c`（宿主 `0.2.2-alpha.3`），`DSH_HARNESS` 指向独立源码目录；不再通过 `npm run harness` 下载旧 npm Core。正式 Core564/`0.2.2-alpha.2` 与候选的区别、现有源码构建命令见[测试标准](docs/dev/testing.md)。

在 `ds-bot/` 运行 `npm ci` 安装插件工具。`@deepseek-ai/*` peer 由源码宿主提供；`.npmrc` 阻止 npm 将它们安装到插件目录。

## 目录结构

| 路径 | 内容 |
|---|---|
| `ds-bot/plugin.js`、`ds-bot/index.js`、`ds-bot/src/host/` | 服务端：Bot 名册与存储、工具、回合与投递、后台任务、群聊与账本、SQLite 协调库（`coordination.sqlite`）、记忆、能力/功能包/插件、连接器、IM、手机与本地 API/MCP 网关（`src/host/api/`） |
| `ds-bot/src/client/`、`ds-bot/src/deep-view/`、`ds-bot/src/office/`、`ds-bot/src/shared/` | 前端界面（`ui/deep-view.js`、`ui/island.js`、设置总控台、8 语种 `locales/`）、Deep View 蓝图渲染器、Office 文档工具与共享常量/更新说明 |
| `ds-bot/client.js`、`assets/deep-view-rich.js`、`office.js`、`link.js`、`src/shared/release-notes-generated.js` | 在 `ds-bot/` 运行 `npm run build` 生成的 5 个入库产物，确保 Git 安装免构建 |
| `ds-bot/web-search.js`、`web-fetch.js`、`code-mode.js`、`bin/`、`cordis.patch.yml` | `auto` 搜索/抓取提供方、实验性代码执行器、`ds-bot` 命令行与默认 profile patch |
| `ds-bot/test/`、`ds-bot/dev/` | 单元测试、浏览器测试、架构与样式门禁、模拟模型、测试台、冒烟测试、角色生成器与评测工具 |
| `app/`、`app/engine/`、`app/ui/` | 独立桌面应用：Electron 主进程（`src/`）、自绘前端（`ui/src/`）、锁定 DSH 引擎 profile（`engine/`）、安装包与自动更新 |
| `link/`、`mobile/` | Noise IK 端到端加密库与中转服务器（`link/`），以及 Expo React Native 手机 App 与浏览器远程导出（`mobile/`） |
| `cloud-auth/`、`telemetry/` | Cloudflare Worker + D1 OAuth 2.0/OIDC 云账号服务（`auth.dsbot.app`）与可选匿名遥测接收端 |
| `browser-plugins/`、`docker/` | 独立 DSH 浏览器插件包装与基准测试（`refs` / `script` / `task`），以及 Docker 部署配置 |
| `docs/`、`scripts/` | [文档导航](docs/README.md)、愿景、UI 标准、已定设计、自维护手册、发版检查清单与仓库级 CI/扫描脚本 |

## 测试改动

按[测试标准](docs/dev/testing.md)选择受影响的检查，复用输入未变化的通过结果。当前版本的行为、保存数据、Session、绑定、记忆和恢复断言继续保留。文档或 CI 配置改动不要求重跑无关的完整旧验收。

CI 的单一 Windows **Test result** 检查依次运行当前行为回归、构建产物一致性、lint、源码 Host Web smoke 和受跟踪发布树的泄漏扫描。没有旧 DSH、多 Node、多 OS 矩阵，也不自动测试或打包桌面、移动、Docker、SDK 产品。源码宿主准备与全部命令见测试标准。

## 写改动

- 一个改动只做一件事。
- 不要手改生成产物（`client.js`、`assets/deep-view-rich.js`、`office.js`、`src/shared/release-notes-generated.js`、`link.js`）。改源码后在 `ds-bot/` 运行 `npm run build`，两者一起提交。
- 遵守界面与架构门禁：
  - `ds-bot/src/client/` 与 `app/ui/src/` 统一复用 `ds-bot/src/client/ui/` 中的标准载体（`DeepView`、`DynamicIsland`、`Dialog`、`Slider`、`PopoverMenu`、`LAYER`、`controls.js`）；颜色用 `--bt-*` 变量，圆角只用 `0`、`4`、`6`、`8`、`10`、`12`、`16`、`18`、`20`、`22`、`999px`、`50%`、`inherit`，弹簧用 `motion.js`。由 `ui-architecture-guard.test.js`、`composer-slot-guard.test.js`、`style-debt.test.js`、`scripts/check-desktop-selectors.mjs` 与 `mobile/src/ui/architecture-guard.test.ts` 强制检查；清理已有债务后运行 `node scripts/style-debt.mjs --write` 或 `node scripts/ui-architecture-guard.mjs --write` 同步下调基线。
  - 保持 `ds-bot/src/host/` 无 ESM 循环依赖（`host-cycles.test.js`）并与 `rt` 契约一致（`rt-contract.test.js`）。
  - 在 `ds-bot/src/client/` 和 `ds-bot/src/shared/` 新增的任何 `t('...')` 文案，都须同步补齐所有多语言包（`ds-bot/src/client/locales/{zh,ja,ko,es,fr,de}.js`，由 `i18n.test.js` 校验）。
- 跟随改动周围代码的风格。只有当代码本身看不出原因时才写注释。
- 提交说明用英文。标题简短，用祈使句（如 "Keep group replies visible"），在正文里写原因。
- 提交的作者是做出改动的人。用 AI 工具辅助时，不要把它加为作者，也不要加 `Co-authored-by` 行；在工具里关掉这个设置。促成改动的高质量外部 Issue 或被采纳想法的人类提出者，可以按规范署名（见[为高质量 Issue 署名 Co-author](#为高质量-issue-署名-co-author)）。
- 不要改 [CHANGELOG.md](CHANGELOG.md)。把用户能看到的变化写在 Pull Request 的 Changelog 一栏。

## 报告问题

最简单的方式是在 DS Bot 里：打开 **设置 → 关于 DS Bot → 反馈**，写下发生了什么，选 **在 GitHub 上报告**。它会新开一个 Issue，DS Bot 和 DSH 版本、系统、模型和最近的错误都已填好。**复制** 会把同样的内容放进剪贴板，**下载** 会保存完整的错误日志（`<DSH_HOME>/bot/logs/diagnostics.jsonl`）。

手动开 Issue 时，请写上：

- DSH 版本（DSH Desktop 或 `@deepseek-ai/dsh`）、操作系统，以及用的是 DSH Desktop 还是 DSH Web。
- DS Bot 的安装方式（npm、发布文件、Git 地址或命令行）和版本。
- 你做了什么、期望什么、实际发生了什么，报错请贴原文。
- 一张整窗截图，包含聊天和报错。
- 能让问题再次出现的步骤。

DS Bot 会从诊断信息里去掉 API key、token、保存的密钥和你的用户目录。发出前请读一遍，并去掉截图里的个人信息。

安全问题不要开公开 Issue。请在仓库的 **Security** 页使用 **Report a vulnerability**。

Issue 只用来报告 bug。提问、想法和功能建议请发到 [Discussions](https://github.com/Fei-Craft/DS-Bot/discussions)。维护者认可的想法会开成 Issue。

## 许可

DS Bot 使用 [Apache License 2.0](LICENSE)。提交贡献即表示你同意按同一许可授权，如该许可第 5 条所述。
