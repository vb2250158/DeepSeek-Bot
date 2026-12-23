<p align="center"><a href="https://dsbot.app"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.svg"><img src="docs/images/logo.svg" alt="DS Bot" width="260"></picture></a></p>

在 Bot 私聊发来新消息可继续普通暂停的前台工作。损坏的会话记录仍需修复，已尝试的旧投递不会重新执行。 旧分段里已写入会话的消息可凭原记录确认。仅留在旧收件箱里的输入，在接收分段保存后才会确认。

# DS Bot

**官网：[dsbot.app](https://dsbot.app)** · [English](README.md) | 中文 · [文档导航](docs/README.md) · [愿景](docs/vision.zh.md) · [已知问题](docs/known-issues.zh.md) · [参与开发](CONTRIBUTING.zh.md)

![版本](https://img.shields.io/badge/版本-v0.4.15--rabi.1-blue) ![DSH](https://img.shields.io/badge/DSH-0.3.0--rc.4-4D6BFE) ![许可](https://img.shields.io/badge/许可-Apache_2.0-green)

本 fork 已合并上游 0.4.15，保留公开 Bot 平等管理、Rabi 助手预设和延迟加载。私密 Bot 通过原生 Bot 工具向团队发布内容前需要批准；删除后，其文件夹、记忆和聊天仍受保护，可在设置中解除。Rabi 绑定 Bot 的记忆和学习技能继续由 Rabi 管理，项目 AGENTS.md 提案仍可使用。Office 目录输入拒绝内部链接，PNG 读取限制内存并拒绝截断图像。

本版合入上游群聊搜索、后台任务、界面动效及连接器投递更新。旧并行分段保留在 Bot 历史中，相关日程迁到当前聊天。源码 Web 的全局设置由 DSH 提供，Bot 入口打开 Bot 设置。受测 Core 为 c6539ebc8944965a06ebcc78df817f79feaea9fb / 0.4.0-alpha.1。

在 Bot 聊天中，点击回复头像可以查看本轮的工具调用和耗时。点击定时任务名称可以打开该任务的设置。

Rabi Agent 投递在 Bot 聊天中显示为一条来源提示。点开可查看正文、附件和原始投递内容。

Bot 双方与群聊历史保存到团队 `ledger/` 目录中的追加式文件，首次读取时导入已有团队历史。卸载群聊模块会等待其所属轮次及最终账本写入完成。旧群聊的 `group-lines/` 全文文件和 `group-logs/` 旧日志均不可用时，导入保留前缀及其声明长度，读取时说明剩余正文缺失。既有旧数据文件继续保留，供恢复使用。迁移或恢复快照时须连同团队保留这些文件，并使用支持本版账本的读取器。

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

设置中的本地 Agent 页直接读取请求数据；单页渲染错误仅显示在当前页，切换页面后用量页可重新加载。

Bot 和群聊自动选模型时只更新目标会话。宿主的手动模型选择器仍按原有方式保存默认模型。

## 受测宿主与环境

`0.3.6-rabi.1` 合入消息账本、持久群轮次与批次、辅助模型重试、邮件按需解析、当前宿主 API、多语言及可选手机连接。Rabi 原生定时投递、头像持久缓存和调用方取消继续保留原归属。群聊与双 Bot 消息写入 Bot Home 的账本，旧历史仍可读取。源码受测目标为 Core rc.2，最近记录的正式 Core 仍是 `54931fbd25050ef036e44b1daec931da2bfe7b39` / `0.2.2-rc.1`，采用结果由环境维护记录。

`0.3.2-rabi.24` 修正 Unicode 角色标识生成的长任务 ID 被原生投递错误拒绝的问题。队列回执和去重继续使用完整原始 ID。

`0.3.2-rabi.23` 支持明确选择 Rabi → DSH → DS Bot 投递目标，每日多个时间点仍是一条规则。任务列表按完整目标跨存储人格汇总；编辑沿用原人格配置修订号，原生队列回执在换段和重启后仍可核对，插件卸载等待已接纳投递完成。个人任务新建无需主角色会话，群任务沿用 DSH 行为。

`0.3.2-rabi.22` 将 Bot 布局覆盖限定在自己的聊天栏，普通会话保留原有控件；Rabi 来源的用户消息沿用头像列间距，并按聊天栏限制气泡宽度。本版同时合入已发布的测试夹具修复和上游赞助说明。

0.3.2-rabi.1 新增侧栏分组、统一 Bot 与 Harness 设置、明确的 Bot 运行方式、本地 Agent 协议修正、IM 连接恢复，以及记忆条目编号、置顶、容量、召回、移动和可撤销整理。现有团队数据增加可选分组和已关闭视图记录；已保存的本地 CLI 路由迁移到 `local-` 前缀，保留原生 OpenCode 服务商路由。记忆元数据在原文件中扩展，原群聊日志继续可读。Rabi 绑定人格的记忆和技能仍由 Rabi 独占管理，保留 Bot 工作台、独立置顶、回复头像和最后回复时间。

本维护 fork 的单一受测目标为 Windows x64、Node.js `24.22.3`、npm `11.19.1`、pnpm `11.28.5`，使用公开 Core 源码 `deepseek-ai/deepseek-harness@c6539ebc8944965a06ebcc78df817f79feaea9fb`（`0.4.0-alpha.1`）运行 Web。CI runner 为 `windows-2025`。不运行旧宿主或跨平台兼容矩阵。

Windows 本地 Agent 发现、Codex、Claude、ACP 驱动及手动 `ds-bot doctor` 命令会把 npm `.cmd` 启动器解析为 Node 入口，不经过 shell，也不弹出控制台窗口。含空格的路径和数组参数保持原样；取消和超时直接作用于 CLI 进程。任意 `.cmd`/`.bat` 脚本会以 `UNSUPPORTED_AGENT_WRAPPER` 明确拒绝，请选择可执行文件或 Node npm 入口。不会自动登录本地 Agent 账号。

本地 Agent 不继承名称含 `KEY`、`TOKEN`、`SECRET` 或 `PASSWORD` 的环境变量，也不继承 DSH 自有变量。引擎显式指定的环境设置及 CLI 自己保存在文件中的登录状态另行保留。

在 DS Bot 插件配置中设置 `localAgentsEnabled: false`，可在该 profile 停用本地 Agent 集成，默认值为 `true`。停用后不发现 CLI、不注册对应提供者、不探测版本或模型，也不提供本地 Agent 审批工具；设置页会显示停用状态，并拒绝修改本地 Agent 设置。已存自定义 Agent、CLI 会话映射和 Bot 模型引用保持不变，其他 Bot 提供者继续工作。重新启用该字段即可恢复集成；停用不会注销账号或移动其文件。

上述目标不代表已正式安装。加载或重建团队索引会保留 DSH Session 的既有归档，包括明确归档并停止活动的状态；用户显式打开较早部分时，仍会解除该部分的归档。源码准备、当前行为与已存数据回归、Web smoke 和 CI 范围见[测试策略](docs/dev/testing.md)。

**DS Bot**: the desktop app, the project and the plugin / 桌面应用、项目和插件 · **DeepSeek Harness (DSH)**: what they are built on / 它们的底层

快速响应模式只改变回复策略，保留已配置的工具。自动转段时，子任务结果仍交回原父会话；显式停止只处理所属子任务。公开 Bot 保持平等管理，发送群消息仍可发起一轮讨论。

<p align="center">

绑定 Rabi 人格的 Bot 使用 Rabi 助手模式创建新会话。既有会话可重建，保留 Bot 身份与归档历史。

私有维护版 0.2.3-rabi.1 合并上游 0.2.3 的头像库、浏览器交接和消息转向修复，保留原生 DSH 团队面板、Rabi 绑定与群资料库；头像库与群资料使用不同入口。测试适配 rc.3 执行器和已认证 API 路由。
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.svg">
    <img src="docs/images/logo.svg" alt="DS Bot" width="260">
  </picture>
</p>

# DS Bot

插件列表的 DS Bot 名称与说明跟随 DSH 语言，支持中文、英文、日文、西班牙文、法文、德文、俄文和葡萄牙文。Bot 界面支持中文和英文。

`0.2.3-rabi.1` 合入上游 0.2.3 正式版本，包括可复用头像库、浏览器接管卡片与持久截图、会话换段前安全迁移任务、历史分页、群内纠正和转向反馈。Rabi 工作台、群资料库、scoped-executor 兼容和延迟加载客户端保持。

`0.2.0-rabi.1` 合入上游 0.2.0 的群记忆、结构化卡片、头像、思考档位和运行统计；保留团队平权、独立置顶、原生 Bot 面板、Rabi 上下文与记忆归属、群资料库和中断续作。

`0.2.0-rabi.2` 在共享记忆弹窗打开时保留 Rabi 绑定，并在宽版详情中保留受管记忆标识。

恢复 Bot 聊天时，支持分页的 DSH 只查询该会话的元数据；较旧宿主仍通过刷新完整列表定位会话。

群聊右侧提供“详情 / 资料库 / 成员”三个标签，可直接在成员列表下添加 Bot。每个群按群 ID 保存独立的资料文件夹，改名后仍使用原文件夹。资料库支持新建、上传和查看 UTF-8 的 .md、.txt、.csv、.json、.yaml 文件，单文件默认上限 1 MiB，同名文件不会覆盖。主 Bot 可通过 `read_group_library` 列出并读取任意群的资料，其他 Bot 可读取自己所在群的资料。删除群聊后保留资料文件。

Bot 名字旁显示的是称号，由 Bot 通过现有设置工具根据实际工作生成；Rabi 导入不会把连接类型写成称号。Rabi 设置页自动检测本机服务，每个人格通过滑动开关控制绑定。群聊反馈显示正在本群工作的成员姓名。

Bot 聊天不显示手动继续或重试按钮。中断任务和额度失败由 DSH 原生续接接口自动继续，不重新发送用户消息。重复额度失败逐步延长等待，新消息、主动停止和卸载会取消等待中的续接；其它错误及结果未确认的 Rabi 写操作不自动重放。原有模型请求重试仍然生效。刷新后隐藏历史报错，消息和诊断记录保留，新发生的错误正常提示。

在 DSH 网页版中，主界面的 **设置** 菜单和全局快捷键打开 DSH 设置；DS Bot 工作台内部的 **Bot 设置** 打开 Bot 团队设置。

**设置 → Rabi** 默认显示“连接”，连接成功后可进入“电脑”。发现 Rabi 已安装但未启动时显示 **启动 Rabi**，启动后点击连接重试；找不到安装位置时可访问 Rabi GitHub 主页，或向现有主 Bot 投递安装配置请求。主 Bot 会先询问安装目录、初始化人格和偏好，再进行安装配置。本机发现和启动需要 `dsh-rabiroute-agent` 0.13.37 或更新版本。

这是 [vb2250158 维护的 fork](https://github.com/vb2250158/DeepSeek-Bot)，上游为 [Fei2411/DeepSeek-Bot](https://github.com/Fei2411/DeepSeek-Bot)。独立执行主机及电脑、手机浏览器客户端见[主机部署](host/README.zh.md)。

**远端电脑**：**设置 → Rabi → 电脑** 只保留一个默认开启的团队总开关，并只读展示远端电脑列表。点击 **在 Rabi 管理电脑授权**，在 Rabi WebGUI 中配对和授权。关闭开关会拦截所有 Bot（含群聊分会话）对 Rabi 远端电脑接口的调用，普通 DSH 会话不受影响；旧面板偏好不再生效。其他电脑只需 Rabi 客户端，无需运行另一套 DSH。

[English](README.md) | 中文

![版本](https://img.shields.io/badge/版本-v0.2_预览-blue) ![DSH](https://img.shields.io/badge/DSH-0.2.1--rc.5-4D6BFE) ![许可](https://img.shields.io/badge/许可-Apache_2.0-green)


DS Bot 是一个基于 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（简称 dsh）的 bot 插件，插件将 dsh 改造为 bot 形式。你可以与自己创建的 bot 交流、工作。

## 赞助

<table>
<tr>
<td width="180" align="center"><a href="https://modelgo.ai/?utm_source=dsbot&utm_medium=sponsorship&utm_content=readme&campaign_id=dsbot&ad_group_id=readme"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/sponsors/modelgo-dark.svg"><img src="docs/images/sponsors/modelgo.svg" alt="ModelGo" width="150"></picture></a></td>
<td>ModelGo 是一个稳定、高效的企业级 AI API 聚合平台，一个 API Key 即可调用 Claude、OpenAI、Gemini、DeepSeek 等主流 AI 模型。当前注册即享 6 折 deepseek v4.1 flash。<br>另为 DS-Bot 用户提供专属福利：注册即送 $0.5 额度，完成首次 API 调用再送 $2，充值赠金最高至 $10！立即体验：<a href="https://modelgo.ai/?utm_source=dsbot&utm_medium=sponsorship&utm_content=readme&campaign_id=dsbot&ad_group_id=readme">ModelGo 官网</a></td>
</tr>
</table>

<h2></h2>

![和 Chief 说一句话，它就把 bot 和群聊建好](docs/images/team.zh.png)

**Harness 集成：** 从原生 DSH 侧栏的自动化下方进入 DS Bot 时，侧栏自动收成图标栏。团队会话列表、共享聊天和详情各占一栏，保留原生 DSH 导航，并移除旧的浮动标题与记忆更新提示。

DS Bot 默认跟随当前 DSH 皮肤及浅色、深色模式。在 **设置 → 通用 → 主题** 中仍可选择独立配色和自定义强调色。

插件管理统一使用原生侧栏的 **插件** 入口。团队列表底部直接打开 **Bot 设置**，保留 Bot 用量、连接器和定时任务。Bot 用量只统计 Bot 与群聊，全局用量仍使用 Harness 设置中的统计。

**Rabi 绑定：** 打开 **Bot 设置 → Rabi 连接**，连接本机 Rabi 后选择 **绑定为 Bot** 或 **一键绑定全部人格**。重复绑定复用已有 Bot，并等待选择模型。需安装 `dsh-rabiroute-agent` 0.13.34 或更新版本并启用 Agent Hooks；原 DSH 会话使用 Rabi 的人格、记忆、计划、角色技能及生命周期决策。头像从 Rabi 读取，Bot 的资料库显示 Rabi 记忆、计划、技能和人格。绑定期间停用 DS Bot 独立记忆和自动整理，数据及修改仍由 Rabi 管理；连接或绑定异常会停止相关操作。解除关联保留 Bot，并恢复普通模式。

Rabi 的路由配置插件从 0.1.29 起支持在关联人格时补齐 DSH 连接，并把该 Bot 设为主控 Agent。已关联的人格可以点「设为 Rabi 主控 Agent」。之后可在 Rabi 的角色配置中切换主控。

头像成功读取后会保存到 Bot 数据目录的 `bot/rabi-avatars/`。启动和 Rabi 离线时立即显示上次成功的头像，后台每分钟最多刷新一次，刷新失败时保留旧图。取消单个头像请求会立即结束该请求的等待，共享刷新继续服务其他请求并落盘。角色名称和绑定继续保存在团队数据中，头像缓存只用于显示。

右侧头像、名称和角色居中排列。“详情”顶部显示一个模型选择器、当前运行统计和定时任务。通过齿轮修改 Bot 的权限预设、工作文件夹和简介。当前会话有后台任务时，单独显示“后台任务”标签。Rabi 资料放在“资料库”。资料按 Bot、人格、类型和条目在当前窗口缓存，切走不中断加载，返回时保留内容并后台刷新；同一请求只执行一次。分页结果追加保留，记忆直接展示近期、沉淀和归档内容，不提供二级菜单或手动刷新。缓存最多保留 64 个视图、约 4 MiB 的非活动内容，不写入浏览器持久存储，也不作为 Agent 上下文。

详情和定时任务页只显示明确指向当前 DSH 实例和个人 Bot 的 Rabi 规则，并汇总所有规则存储人格；Bot 绑定人格不决定列表归属。可直接新建、编辑和删除个人任务。新建时选择 Rabi 存储人格并核验当前 Bot 目的地；编辑保留原存储人格和规则 ID。每天任务可添加多个时间，共用一个任务标识和启用开关，保存时合并重复时间。每日、间隔和一次性任务使用 Rabi 所在电脑的时区；已有动作目标、脚本和其他规则保留原样。写入核对明确目的地和原存储人格的配置修订号；结果未知时在当前窗口保留原请求，连接故障保留已有列表并提供重试。群聊定时任务继续使用 DSH。Rabi 可通过已鉴权的 `POST /api/bot` 端点 `rabi-automation-catalog`、`rabi-automation-deliver` 和 `rabi-automation-reconcile`（schemaVersion 1）发现个人 Bot 目的地。投递携带不透明的 Home/工作区范围、稳定 Bot ID、delivery ID 和消息；接受回执只表示进入原生队列，重试会跨对话分段核对原 Session 回执。此接口暂不支持群聊。

Rabi 自动化提醒采用 DSH 原生 schedule 消息来源和公共提醒格式。可选 `scheduledAt` 表示 UTC 计划发生时刻，省略时使用 DS Bot 实际接收时刻。核对归档回执时直接读取会话，正在运行的会话则在确认持久化后返回接受回执。

拖动两侧分隔线可调整会话列表或详情栏宽度，并保存在当前浏览器。双击恢复默认宽度，选中分隔线后也可用方向键调整。空间不足时先隐藏详情，再收起列表，保留聊天区。

所有 Bot 都能创建、修改 Bot 和管理所有群聊。右键聊天可置顶或取消置顶。置顶会话在列表顶部显示消息预览，置顶状态独立保存，与权限无关。

消息提交后，聊天底部立即显示处理反馈；连接 Rabi、读取资料及结束同步分别显示当前状态，失败后保留原因与连接设置入口。已绑定 Bot 会自动连接；Rabi 未启动时明确提示，不静默启动。Hook 状态反馈需适配器 0.13.36 或更新版本。

## 安装

安装本 fork 的主机和浏览器客户端，请按[主机部署](host/README.zh.md)操作。下文保留上游原插件的安装方法。

**桌面应用（Windows、macOS、Linux）**

桌面应用自带锁定版本的 DSH，不需要先装 DSH。直接在 [dsbot.app](https://dsbot.app) 或 [Releases](https://github.com/Fei-Craft/DS-Bot/releases/latest) 下载对应系统的安装包，打开后在设置里配好模型即可使用（也可以直接复制你原来在 DSH 里的 Bot 团队）。

如果安装或打开时提示未签名拦截：Windows 点 **更多信息** → **仍要运行**；macOS 在 **系统设置** → **隐私与安全性** 里点 **仍要打开**。

**作为 DSH 插件**

先装好 DSH，并在 DSH 里配好至少一个模型。DS Bot 直接使用 DSH 里的模型。

- **DSH Desktop**：侧栏点 **插件** → **添加插件**，包名填 `ds-bot`（在中国大陆，安装源选 **中国大陆镜像源**），点 **安装** 并 **立即启用**。
- **DSH Web**（需要 Node.js `22.19` 以上和 pnpm）：

```sh
npx @deepseek-ai/dsh@0.2.2-rc.5 plugin --profile web add ds-bot
npx @deepseek-ai/dsh@0.2.2-rc.5 web
```

**Docker（NAS、Linux 服务器）**

见 [`docker/README.md`](docker/README.md)。

## 配置

最简单的方式是直接和你的 Main Bot 对话，让它帮你创建和配置其他 Bot 与群聊。

**设置**默认打开**概览**总控台，汇总待处理事项、团队卡片、近 7 天用量与各功能区入口；按 `⌘K` / `Ctrl+K`（或点顶部搜索栏）可直接搜到任意设置项、Bot、群聊或模型。**通用**在「通用 / 快捷键」页签间切换，其余多分区大类在一页内滚动并附顶部锚点：

- **账号**：DS Bot 云账号与 DSH 账号
- **通用**与**外观**（通用 · 快捷键；实时预览、8 种界面语言、主题、布局与动效）
- **模型**：服务商 · 本地 Agent · Bot 模型 · DeepSeek 服务
- **团队**：Bot · 群聊 · 定时任务
- **连接**：连接器 · IM · 手机 · API
- **工具**：电脑操控 · 浏览器 · 能力 · 密钥 · 网页搜索
- **插件**：内置插件（如 Bot Browser）、插件目录与界面/主题扩展
- **用量**与**关于 DS Bot**（含**隐私**与**反馈**）

在独立桌面应用中，可以直接登录 **ChatGPT** 或 **SpaceXSI** 套餐为 Bot 提供模型，无需 API 密钥（需要系统安全存储）。打开 **设置 → 模型 → 服务商**，选择 **OpenAI** 或 **SpaceXSI Plan**（或在**添加服务商**里添加）并登录。详见[模型说明](ds-bot/README.md#models)。

> **网页搜索与抓取提示**：DS Bot 会把 `auto` 提供方（`web-search-auto` 与 `web-fetch-auto`）设为整个 profile 的后端。禁用其中任一项时，须同时为该 profile 指定另一个已注册的对应提供方。详见[网页搜索说明](ds-bot/README.md#web-search)和[恢复步骤](docs/known-issues.zh.md#关掉web-search-auto后所有会话的网页搜索都失败)。

## 功能

在 DSH Web 启用 Codex Model Selector 插件后，Bot 详情使用共用的两栏模型选择器。入口显示当前模型和推理档位，左栏选择提供商，右栏显示该提供商的模型和品牌图标。

### 浏览器远程访问（预览）

无需安装 App，也能在浏览器里使用手机端界面。在电脑上打开 **设置 → 手机**，开启手机访问并显示配对码，然后选择 **Open in a browser** 或 **Copy browser link**；也可以在网页里粘贴配对链接。浏览器作为一台额外设备，经已有的端到端加密链路配对；在电脑的已配对设备列表里移除即可撤销访问。

中转服务器需要部署网页构建：在 `mobile/` 运行 `npm ci && npm run export:web`，启动[中转服务器](link/README.md)时把 `DSBOT_LINK_WEB_DIR` 设为 `mobile/dist` 的绝对路径。localhost 以外使用 HTTPS/WSS。`relay.dsbot.app` 完成这项部署后，默认服务器的浏览器链接才能使用。浏览器存储由 IndexedDB 中不可导出的密钥进行 AES-GCM 加密，但浏览器仍运行服务器提供的网页，请只使用可信的服务器。敏感操作需要改用手机 App 或电脑；网页没有后台通知。详见[设计与安全限制](docs/plans/2026-11-17-web-remote.md)。

### 本地 API 与 MCP

本机的其他智能体（Claude Desktop、Cursor、Codex、Antigravity 或你自己的脚本与本地服务）可以通过统一的本地 API 网关调用你的 Bot 和群聊。打开 **设置 → 连接 → API** 开启服务（默认关闭，仅监听 `127.0.0.1:17830`），按能力域与目标范围创建可撤销的 Bearer 令牌；令牌只在创建时展示一次并仅存哈希，隐私 Bot 默认彻底隔离，仅在显式二次确认后才对指定令牌开放。

同一本地网关同时提供版本化 `/v1/*` REST + SSE、MCP Streamable HTTP（`/mcp`）、可单独开关的 OpenAI 兼容层（`/compat/openai/v1/*`）以及薄层命令行（`ds-bot mcp` stdio 桥、`ds-bot send`、`ds-bot event`）。旧版 `mcp.json` 配置与 `npx -p ds-bot ds-bot-mcp` 命令自动平滑迁移与兼容。详见[设计](docs/plans/2026-11-21-external-api.md)。

### Bot

最左侧的 **聊天** 打开 Bot 工作台。选择 **对话** 或其他会话标签，可在 DSH 中查看同一个 Bot 会话。

Bot 工作时发出的插话会隔开前后的回复。每段回复独立显示头像、思考过程和思考用时，刷新对话后也保持分开。

每个 Bot 都是持久化身份，对外始终只有一条连续对话——没有会话列表，也不用手动切会话或开新会话。上下文快满时系统自动压缩或换段，历史记录持续可读可搜。每个 Bot 拥有自己保存的配置（模型、思考强度、指令、工作文件夹和权限预设），不同于 DSH 的安装 profile。

Bot 空闲时输入 `/new-part` 可开启不带交接摘要的干净新段（群聊中输入 `/new-part` 为所有空闲成员换段，或 `/new-part @Bot` 指定成员；群记录、群公告、共享待办、定时任务与长期记忆都完整保留）。IM 不提供 `/new-part`。手机 App 里可以在 Bot 的私聊输入 `/new-part`，或用 Bot 详情里的「换到新的一段」；群聊换段请在电脑上操作。其他渠道发往 Bot 的消息都继续当前对话；互不相关的工作请交给不同的 Bot 或群聊。

每个 Bot 可以单独设置工作文件夹、额外文件夹和权限预设——换文件夹直接和它说一声就行。耗时的终端命令会自动转入后台执行；Bot 正忙时发新消息可顺手插话或排队，需要并行干活时交给多个 Bot 分工协作，也可以输入 `/side` 开侧边对话顺手问一句。Bot 还支持长期记忆、在回复里绘制交互式图表/表格/表单、定时任务（`/scheduled-task` 打开本对话的定时任务），并可在侧边栏按工作收进折叠分组。

![bot 详情页：模型、记忆、用量](docs/images/details.zh.png)

### Main Bot

Main Bot 是你的团队总管，拥有创建和修改其他 Bot、管理群聊的高权限（删除 Bot 和修改 Main Bot 身份仅限用户操作）。首次打开时默认带有一个 Main Bot **Chief**——有问题或想搭建团队，直接找它即可。

在**设置 → 团队 → Bot**中可以给 Chief 改名或换头像，不会改变它的 Main Bot 身份。

### 群聊

每个群聊都有一名管理员，默认由管理员回复你的消息。你可以在消息里输入 `@名字` 直接叫某位成员参与，或通过输入框 **+ → 引用对话** 带入另一段对话作为上下文。Bot 在群内回复里写的 `@名字` 只用于显示——群内派活统一使用 `delegate_work`（从群外发起请求时调用 `post_to_group` 并设 `intent: "request"`）。

在**设置 → 团队 → 群聊**中选择群聊，可以设置或移除群头像。没有照片时，群聊会显示成员头像拼图。

你在同一条消息中点名多位成员时，他们会并行开工并回报进度。成员共享群记忆、群工作文件夹、群任务面板（`group_task`）和群待办（`group_todo`）。做大任务时，群聊可以运行 **Goal**（`/goal`）：管理员先和你对齐完成标准，拆分成阶段派给成员，每段带证据验收后再推进。

每个 Bot 在每个群里都有独立于私聊的会话记录。由于 Bot 在新群首轮会自动带入一小段近期私聊摘要，建议让 Bot 在对应群里同步进展与派活，以保持各项目上下文集中。

![群聊：管理员 Chief 把活派给写手和程序员](docs/images/group.zh.png)

#### 群聊与私聊的上下文

设置 → **能力** 是团队共享的 MCP 服务、技能和能力包列表。在 Bot 设置中启用能力后，从该 Bot 下一条消息开始生效，也适用于它参与的群聊。Bot 添加的本地 MCP 命令需要你先批准才能运行。

每个 Bot 在每个群里都有独立的会话，和它与你的私聊分开。即使项目 A 和项目 B 的群里有相同的 Bot，群内消息和派活也分别记在各自的群聊记录里。

私下备注（`note_bot`）进入接收方自己的私聊上下文，不会作为群消息发出。两个项目的备注可能进入同一个私聊，不按项目或发送方分开。备注不会唤醒接收方，也不要求回复。Bot 不能在群会话里直接发这类备注。群外的私下派活也可能在接收方自己的私聊中处理，不按项目分开。

群聊记录分开，不等于上下文完全隔离。Bot 在群里新建会话后，首轮上下文会带入一小段自己近期的私聊内容。如果其中有项目 A 的私下备注，Bot 在项目 B 的群会话里也能看到它，但它不会出现在项目 B 的群聊记录中。

要让项目上下文和决定留在一起，可以让 Bot 在对应群里更新进展和派活；需要某个成员参与时，你可以在群里 `@` 它。

### 隐私 Bot

把私密工作交给一个 Bot 时，可在它的设置里打开**隐私**并指定独立的工作文件夹。其他 Bot 读不到它的文件夹、记忆和聊天记录，它向其他 Bot 发消息或写外部文件都必须经你批准。即使删掉它，原有文件夹和记录也会继续受保护，直到你在设置里手动解除。

隐私 Bot 不能担任 Main Bot，也不能加入群聊。这道边界只隔离团队内的其他 Bot，不是操作系统沙箱：终端和联网权限仍会生效，模型服务商也会收到对话内容。

### 本地 Agent

可直接把电脑上已安装的编程 Agent CLI 接入为 Bot——包括 Claude Code、Codex CLI、Cursor CLI、GitHub Copilot、Devin CLI、OpenCode、Gemini CLI、Antigravity、Kimi CLI、Kilo CLI、Kiro CLI、Qwen Code 等（内置 24 款 CLI 及自定义 CLI）。它使用 CLI 自己的登录、套餐、模型、工具和上下文，同时照常参与私聊、群聊、派活和记忆。

由于使用 CLI 自己的工具，DS Bot 里的共享能力和连接器不会传给它，切换运行方式会新开一段对话；只有完全拒绝 MCP 服务的 CLI 才拿不到团队工具。注意 Cursor CLI 会把最后一次选中的模型存为全局默认（`~/.cursor`），不想改终端默认时保持「CLI 默认」即可。

### 浏览器

每个 Bot 有独立的浏览器和登录态，桌面应用支持从文件或本机浏览器（Chrome/Edge、Safari、Brave、Arc、Firefox、Zen 等）导入 Cookie 及受支持的 `localStorage`。**Bot Browser** 已内置并默认启用；可在 **设置 → 插件** 关闭其开关（回退为只读侧边栏 `read_browser` / `open_browser`）或接入其他浏览器插件，并在 **设置 → 工具 → 浏览器** 管理按站点操作授权。发帖、上传、下载、删除默认需要你批准；登录、验证码和付款会交还由你操作。

在 DS Bot 桌面应用中，Bot Browser 共用内嵌侧边栏面板并保留 `read_browser` / `open_browser`；在无桌面应用 CDP 面板中继的 DSH Desktop 插件模式下，Bot Browser 在独立 Chromium 窗口运行并自动隐藏侧边栏 `read_browser` / `open_browser`（在 **设置 → 插件** 关闭 Bot Browser 开关即可恢复只读侧边栏）；DSH Web 没有内嵌浏览器面板。仅桌面应用会在退出后保留登录态并支持导入 Cookie。

### 电脑操控

在 **设置 → 工具 → 电脑操控** 开启后，可按 Bot 设置权限档位（只看、后台操作、可以动前台）和允许操作的应用；操作时屏幕顶部显示指示条，随时可暂停或接管；系统设置、密码管理器等敏感应用永不授权。

所有 Bot 共用你的桌面，同一时间只有一个 Bot 可占用指定应用或前台鼠标。Windows 上 Chrome/Electron 应用通常需要「可以动前台」，且无法操控管理员权限应用；macOS 需要 14+ 并授予辅助功能与屏幕录制权限；Linux 支持 X11（Wayland 受限）。

### 连接器、能力与插件

- **设置 → 连接 → 连接器**：接入 GitHub、X、Gmail、QQ 邮箱、163 等邮箱及远程 MCP 服务（支持浏览器 OAuth 登录或固定 Header/Key），或从 Claude Desktop、Cursor、VS Code 导入配置。凭据存在受保护/可加密的密钥库中（**设置 → 工具 → 密钥**，可选接入 1Password CLI），发邮件默认需要确认。
- **设置 → 工具 → 能力**：管理团队共享的 MCP 服务、技能和能力包。每个 Bot 可按项设为**常驻**（每轮加载）、**清单**（提示词仅占一行索引，任务需要时由 Bot 用 `use_pack` / `drop_pack` 按会话装卸）或**关**；Bot 添加的本地命令必须经你批准才能运行。
- **设置 → 插件**：管理内置插件（如 Bot Browser）、浏览插件目录并启用界面或主题扩展。详见 [`docs/plugin-development.md`](docs/plugin-development.md)。
- **可选代码执行器（实验性）**：在当前 profile 的 `bot` 行（`cordis.patch.yml`）中设置 `config.codeMode.enabled: true` 并重启，即可启用 `ds-bot/code-mode` 脚本执行沙箱。详见 [`docs/plans/2026-12-09-code-mode-v2.md`](docs/plans/2026-12-09-code-mode-v2.md)。

### 联网搜索与 DeepSeek 服务

- **联网搜索与抓取**：`auto` 提供方（`web-search-auto` 与 `web-fetch-auto`）坚持使用发起会话自己的模型路由与 Key（绝不借用其他路由的 Key），支持同源 DeepSeek 官方 Search API，不可用时回退至无 Key 搜索与分层 HTTP/浏览器抓取。如需所有模型统一使用官方 Search / Fetch API，可在 **设置 → 工具 → 网页搜索** 打开 **Use the new Web Search API**。
- **DeepSeek 服务**（**设置 → 模型 → DeepSeek 服务**）：在 **设置 → 模型 → 服务商** 配好 DeepSeek API Key 后，可为任意主模型单独开启文档/图片识别（`read_document`）、DeepSeek 朗读与 DeepSeek 听写。各项默认关闭，按自己的 API Key 用量计费。

### Office 文件

Bot 可直接创建、检查和编辑 Word（`.docx`）、PowerPoint（`.pptx`）与 Excel（`.xlsx`）文档，并将页面渲染为图片核对排版。桌面应用自带完整离线运行时；DSH Web 仅支持检查和编辑已有文档，从零创建与页面渲染需使用桌面应用或 DSH Desktop。

### 本地 API 与 MCP

本机的其他智能体（Claude Desktop、Cursor、Codex、Antigravity 或你自己的脚本与本地服务）可以通过统一的本地 API 网关调用你的 Bot 和群聊。打开 **设置 → 连接 → API** 开启服务（默认关闭，仅监听 `127.0.0.1:17830`），按能力域与目标范围创建可撤销的 Bearer 令牌；令牌只在创建时展示一次并仅存哈希，隐私 Bot 默认彻底隔离，仅在显式二次确认后才对指定令牌开放。

同一本地网关同时提供版本化 `/v1/*` REST + SSE、MCP Streamable HTTP（`/mcp`）、可单独开关的 OpenAI 兼容层（`/compat/openai/v1/*`）以及 `ds-bot` 命令行（`ds-bot mcp` stdio 桥、`ds-bot send`、`ds-bot bots`、`ds-bot groups`、`ds-bot run`、`ds-bot event`、`ds-bot health`、`ds-bot doctor`、`ds-bot repair-session`）。旧版 `mcp.json` 配置与 `npx -p ds-bot ds-bot-mcp` 命令自动平滑迁移与兼容。详见[设计](docs/plans/2026-11-21-external-api.md)。

### 手机 App 与浏览器远程访问

通过端到端加密链路（Noise IK）在 iOS、Android 或浏览器里远程操控电脑上的 Bot 团队——既可经中转服务器（电脑仅向外连接，不需要公网 IP 或开放端口），也可使用直连传输（局域网 / Tailscale / SSH 隧道）。在 **设置 → 连接 → 手机** 开启手机访问，用手机 App 扫码即可配对（Android APK 见 [Releases](https://github.com/Fei-Craft/DS-Bot/releases/latest)，iOS 构建见 [`mobile/README.md`](mobile/README.md)）。

无需安装 App 也可使用**浏览器远程访问（预览）**：在同一配对页点 **在浏览器中打开** 或 **复制浏览器链接**，在已配对设备列表中移除即可撤销访问。浏览器存储由 IndexedDB 中不可导出的密钥进行 AES-GCM 加密，但浏览器仍运行中转服务器提供的网页，请只使用可信的服务器（敏感操作需要改用手机 App 或电脑，且无后台通知）。自建中转服务器部署（`mobile/` `npm run export:web` + `DSBOT_LINK_WEB_DIR`）与安全限制见 [`link/README.md`](link/README.md) 和 [`docs/plans/2026-11-17-web-remote.md`](docs/plans/2026-11-17-web-remote.md)。

### IM

在 **设置 → 连接 → IM**，可将任意 Bot 或群聊绑定到微信、飞书、钉钉、企业微信、QQ、Telegram、Discord 或 Slack。电脑运行时即可在聊天软件里对话、群内 `@` 机器人、回复提问卡和审批卡。

微信仅支持与扫码账号私聊；微信与 QQ 有平台回复时间窗；微信、QQ、钉钉不支持卡片按钮，按编号回复即可；密钥卡不允许在聊天软件中填写。

### 用量与外观

在 **设置 → 用量** 按时间、Bot、模型查看 Token 消耗。在 **设置 → 外观** 选择内置主题、强调色、气泡或平铺布局与宽度滑块、界面动效档位及头像动画三档，支持实时预览和 8 种界面语言。

![用量页](docs/images/usage.zh.png)

## 数据与隐私

所有数据都留在你自己的电脑上：桌面应用存在首次启动选定的数据目录（默认 `~/.ds-bot`），插件版存在 DSH 主目录（默认 `~/.dsh`）的 `bot/` 和 `sessions/` 下。卸载应用或插件不会删除这些数据。

可选的匿名遥测在首次隐私告知卡确认前不会发送任何数据；你随时可以在 **设置 → 关于 DS Bot → 隐私** 中调整、查看本机最近发出的 20 条完整 JSON 原文或一键关闭（也支持 `DS_BOT_TELEMETRY_DISABLED=1` / `DO_NOT_TRACK=1` 环境变量）。对话、记忆、密钥、文件路径、Bot 名称、隐私 Bot、报错原文与 IP 地址绝不收集。DS Bot 同时默认关闭 DSH 上游的官方 API Session Log 与反馈会话上传，并永久排除隐私 Bot。详见 [`docs/plans/2026-11-25-telemetry-and-privacy.md`](docs/plans/2026-11-25-telemetry-and-privacy.md) 与开源接收端 [`telemetry/`](telemetry/)。

在 `ds-bot/` 内运行 `npm ci && npm run build` 重生成客户端与 Office 产物。构建仅使用插件目录内的依赖，拒绝指向外部目录的 `node_modules` 链接；提交前运行 `node scripts/build-client.mjs --check` 和 `npm test`。

插件源码在 [`ds-bot/`](ds-bot/)。配置项和内部结构见 [`ds-bot/README.md`](ds-bot/README.md)，开发、测试和协作方式见 [CONTRIBUTING.zh.md](CONTRIBUTING.zh.md)，版本变化见 [CHANGELOG.md](CHANGELOG.md)。

## 文档与开发

- 文档总导航与架构速览：[`docs/README.md`](docs/README.md)
- AI 编程 Agent 协作规则：[`AGENTS.md`](AGENTS.md)
- 插件内部结构与配置项：[`ds-bot/README.md`](ds-bot/README.md)
- 桌面应用结构与打包：[`app/README.md`](app/README.md)
- 安全模型：[`SECURITY_MODEL.md`](SECURITY_MODEL.md)
- 开发环境、测试与协作规范：[`CONTRIBUTING.zh.md`](CONTRIBUTING.zh.md)
- 版本更新日志：[`CHANGELOG.md`](CHANGELOG.md)

## 致谢

- [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)：DS Bot 建在 DSH 的插件系统和 Session 上。模型 Bot 用它的 Agent 循环和模型服务；本地 Agent Bot 用 CLI 自己的工具和模型访问。辅助模型调用不经过 Agent 循环，搜索 / 抓取和 DeepSeek OCR、TTS、ASR 则直接请求服务。
- [esbuild](https://esbuild.github.io/)：用来打包插件的界面代码。
- 感谢下面这些项目公开的设计思路。DS Bot 参考了它们的思路，没有使用它们的代码：
  - [AgentMemoryRepo](https://github.com/AgentMemoryRepo/agentmemoryrepo)：Bot 记忆的 Markdown 格式。
  - [OpenAI Codex](https://github.com/openai/codex)：压缩时把用户原话留在摘要旁边，以及搜索聊天记录用的消息锚点。
  - [OpenMausBot](https://github.com/milind-soni/OpenMausBot)：群聊轮流发言和 `@` 接力。
  - [Hermes Agent](https://github.com/NousResearch/hermes-agent) 和 [Hermes Bot Mode](https://github.com/NousResearch/Hermes-Bot-Mode)：每个成员在每个群里一个会话，以及交接时带上用户之前的原话。
  - [OpenCode](https://github.com/sst/opencode)、[goose](https://github.com/block/goose)、[pi](https://github.com/badlogic/pi-mono)、[Gemini CLI](https://github.com/google-gemini/gemini-cli)：长对话什么时候压缩，交接笔记写哪些内容。
  - [obelisk](https://github.com/tommy0103/obelisk)：用 SQLite 全文索引搜索聊天记录。
- 每一位试用 DS Bot、提问题、报 bug 的人。

## 许可

[Apache License 2.0](LICENSE)。按“原样”提供，不附带任何担保。用到的第三方代码和它的许可见 [NOTICE](NOTICE)。

## 声明

DS Bot 是独立的社区项目，**不是 DeepSeek 官方产品**，与 DeepSeek 没有隶属、认可或赞助关系。“DeepSeek”“DeepSeek Harness”等名称是各自所有者的商标，这里只用来说明本插件和什么一起用。

bot 会消耗你自己的模型额度，也会按你的要求读写文件、运行命令。重要的操作请自己检查。

## 恢复中断的 Bot 对话

恢复群聊时，图片和配文会在同一轮交给指定的 Bot。前一轮回复可以先完成，无需重新发送图片。

如果模型启动失败，DSH 会把未处理的消息放回队列。解决问题后，点一次「继续」就能处理原消息。后续消息仍按原顺序排列。

恢复中断的投递时，DS Bot 沿用原消息编号。如果宿主无法原位唤醒消息，且还有其他输入在等待，DS Bot 会保留原队列，等待核对。当前回复恢复的任务会在本轮结束后再投递，其他新消息仍可引导本轮对话。

## Rabi 助手聊天

Rabi 助手会话通过持久化的可忽略事件 `rabiroute/assistant-mode` 及 `{ version: 1 }` 开始显式聊天呈现。标记前的助手消息继续可读。标记后，`rabiroute_assistant_say` 成功且文本与执行元数据一致时显示聊天气泡。定时轮次没有可见回复时，可以通过可忽略事件 `rabiroute/assistant-schedule-reply` 的 `{ turn, text }` 补记运行状态。聊天优先显示显式发言。没有聊天回复的旧轮次可点 Bot 头像查看执行记录和已保存的结语。刷新、早期会话、预览和聊天搜索从相同记录重建。
