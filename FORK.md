# Fork 定制说明（nuwax-ai/dbx）

本仓库是官方 [t8y2/dbx](https://github.com/t8y2/dbx) 的 fork，**核心用途是 dbx-web 模式的 Docker 自部署**。
相对官方 main 保留少量刻意差异，本文档是这些差异的权威清单，合并官方更新时对照使用。

> 快速定位所有定制点：前端搜 `UPDATER_ENABLED`、`startup.loading`、`browserStorageScopeSuffix` 和注释 `nuwax`，Rust 侧搜 `nuwax`。
> 最近的差异核验：2026-10-29（合并官方 1227 提交至 v0.6.61 之后，逐文件核对 diff = 12 条定制）。
> 上游基线：`main` = v0.6.61（`f9f7dfed4`）。2026-12-17 做过一次合并预演（官方 main `afd7237a5`，领先 1553 提交），
> 结果与待办见文末「下次合并预判」。

## 差异总览

| # | 定制 | 主要文件 | 实现方式 |
|---|------|---------|---------|
| 1 | 屏蔽工具栏「检查更新」入口 | `apps/desktop/src/components/layout/AppToolbar.vue` | `const UPDATER_ENABLED = false` 门控（**不删官方代码**） |
| 2 | 删除工具栏主题切换按钮 | 同上 + `settingsStore.ts` + `settingsSearch.ts` | 整段删除 |
| 3 | 删除工具栏 GitHub 图标 | 同上 | 整段删除 |
| 4 | 「设置 → 关于我们」裁剪 + 改名「版本信息」 | `apps/desktop/src/components/editor/EditorSettingsDialog.vue` + 14 个 locale（改 13 个，`ja` 本就符合未动） | 删除社区链接卡片组；`aboutTab` 全语言改为"版本信息"语义 |
| 5 | 应用更新提醒默认关闭 | `apps/desktop/src/stores/settingsStore.ts` | 默认值 true → false |
| 6 | PG 本地免密登录（unix socket） | `crates/dbx-core/src/local_pg.rs` 等 5 处 | 新增模块 + 启动钩子 |
| 7 | Docker 构建加固 | `deploy/Dockerfile` | pip 镜像重试 + amd64 交叉库 |
| 8 | 启动 loading 文案（「正在启动 DBX…」） | `apps/desktop/src/StartupGate.vue` | label 用 `startup.loading` 替代 `migration.checking`（连续加载方案已上游化） |
| 9 | 删除「插件中心」入口（2026-09-28） | `AppToolbar.vue` + `settingsStore.ts` + `settingsSearch.ts` + `App.vue` | 删按钮/菜单项/设置开关；插件系统本身保留 |
| 10 | 删除「隧道维护」设置 tab（2026-09-28） | `EditorSettingsDialog.vue` + `settingsSearch.ts` | 删导航项 + tab 内容 + 搜索条目 |
| 11 | 删除「更新管理」设置 tab（2026-09-28） | `EditorSettingsDialog.vue` + `settingsSearch.ts` | 删导航项 + tab 区块 + 搜索条目；更新设置字段/逻辑保留；`updates` 深链改道「版本信息」（2026-10-29） |
| 12 | 浏览器存储按挂载路径隔离工作台（2026-09-29） | `workspaceStorageScope.ts`（新）+ 3 个存储模块 | IndexedDB 库名/localStorage 兜底前缀追加 `browserStorageScopeSuffix()` 后缀 |

---

## 1. 屏蔽工具栏「检查更新」入口

**原因**：dbx-web 以容器部署，镜像内的应用无法自更新，更新入口只会造成困惑。

**实现**：官方更新相关代码（props、`ToolbarUpdateIcon.vue`、`showToolbarUpdateEntry` computed、
`checkUpdates` 设置字段）**全部原样保留**，只用 `AppToolbar.vue` 中的常量拦住入口：

```ts
// The in-app updater misbehaves in this fork's Docker deployment; keep its toolbar entries hidden.
const UPDATER_ENABLED = false;
```

共 3 处门控：computed 声明后、溢出菜单 `if (UPDATER_ENABLED && showToolbarUpdateEntry.value)`、
模板 `<template v-if="UPDATER_ENABLED && showToolbarUpdateEntry">`。

**注意**：官方 `ToolbarUpdateIcon.spec.ts` 曾用源码字符串断言检查这些行（2026-09-24 官方已删掉该类断言）。
若官方恢复此类测试，需同步把断言改成带 `UPDATER_ENABLED &&` 前缀。

## 2 & 3. 删除主题切换按钮、GitHub 图标

**原因**：自部署场景不需要外观主题按钮，也不引导用户去官方 GitHub。

**删除范围**（三个文件联动）：

- `AppToolbar.vue`：lucide 的 `Moon/Sun/SunMoon` 图标导入、`appTheme` 导入、`GithubIcon` 组件、
  `isDark`/`themeMode` props、`set-theme-mode`/`open-github` emits、`cycleThemeMode` 等主题函数、
  模板中两个 Tooltip 按钮、菜单项、主题图标 CSS 动画
- `settingsStore.ts`：`ToolbarItems` 的 `theme`/`github` 字段（类型、默认值、normalize 三处）
- `settingsSearch.ts`：`ToolbarVisibilityItemKey` 类型和 `TOOLBAR_VISIBILITY_ITEMS` 列表中的两项

**保留**：App.vue 中 Welcome 页（`WelcomeScreen`）的 `@open-github` 绑定属于另一组件，不动。官方新增的 `alwaysOnTop` 工具栏项**保留**。
**刻意不删的死绑定**（2026-12-17 评审补记）：App.vue 里 `<AppToolbar>` 上的 `:is-dark` / `:theme-mode` / `@set-theme-mode` /
`@open-github` 原样保留——AppToolbar 已不声明这些 props/emits，它们成为透传到工具栏根 `div` 的无害属性/监听器
（单根组件、未关 `inheritAttrs`，vue-tsc 不报）。不删是为了少碰官方行，合并时无需处理。

`useToast` 导入已随主题按钮一并删除——指 `AppToolbar.vue` 的导入（官方当时唯一 `toast(` 用法即主题按钮；
App.vue 自身的 `useToast` 保留且大量在用）；官方若新增别的 toast 用法则恢复，见第 8 条附带注意。
「外观 → 工具栏」可见性开关列表（`TOOLBAR_VISIBILITY_ITEMS` / `ToolbarVisibilityItemKey`）中官方的
`checkUpdates`、`theme`、`github`、`pluginCenter` 四项一并删除——入口已被删除/门控，开关是死控件；
`settingsStore` 的 `checkUpdates` 字段保留（`AlwaysOnTopVisibilitySync.spec` 哨兵在用）。

## 4. 「设置 → 关于我们」裁剪 + 改名「版本信息」

**原因**：About 页的 QQ 群/Discord/微信群/飞书群/GitHub 仓库/官方文档卡片对自部署用户是噪音；
裁剪后只剩支持信息和版本号，"关于我们"名字不再贴切。

**保留**：支持信息卡片（about-support）、`SettingsTransferPanel`（配置导入与导出）、
桌面端 `!isWeb` 的调试日志块（web 模式不可见）。
**删除**：上述六张社区链接卡片（`grid gap-3 sm:grid-cols-3` 整块）及 `AppLogo` 导入。

**改名**（2026-09-28）：`aboutTab` 的 locale 值改为"版本信息"语义（zh-CN「版本信息」、zh-TW「版本資訊」、en "Version Info" 等；ja 本来就是
「バージョン情報」未动）。2026-10-29 官方新增 id/pl/th 三语言，已同步改名（Informasi Versi / Informacje o wersji / ข้อมูลเวอร์ชัน）——
此后 locale 总数 14，官方再添新语言时需同步补改名。设置搜索分类标签复用同一 key 自动跟随。
官方若调整各语言 aboutTab 文案，合并时取 main 后需重套。
**下次合并待办**（2026-12-17 预演）：官方已新增法语 `fr.ts`（`aboutTab: "À propos"`，未改），合并后是 15 个 locale，需补改名。
13 个已改语言的 `aboutTab` 行都会冲突——官方紧挨着它插了新键（如 `webCaptcha*`），取 main 后重套一行即可。

## 5. 应用更新提醒默认关闭

**原因**：同第 1 条，容器内无法自更新，默认提醒无意义。

`settingsStore.ts` 的 `DEFAULT_EDITOR_SETTINGS` 中三个互为别名的字段默认改为 `false`：

```ts
// nuwax fork: dbx-web deployments cannot self-update; default app update notifications off.
updateNotificationsEnabled: false,
autoDownloadUpdates: false,
autoUpdateApp: false,
```

**组件自动更新不受影响**：`autoUpdateDrivers`/`autoUpdateJdbc`/`autoUpdateMcp`/`autoUpdatePlugins` 保持 `true`。
**注意**（2026-10-29 更新）：官方已把 `updateNotificationsEnabled` 改为 `autoUpdateApp` 的别名（集中更新控制），
仅存过旧字段 `true`、未单独持久化 `autoUpdateApp`/`autoDownloadUpdates` 的实例会回落到默认值——fork 默认 `false`，
此类实例升级后应用更新提醒被动关闭（更新 tab 已删，无 UI 可再开）。这是官方别名语义与 fork 默认值的叠加结果，
自部署场景本就应关，接受该行为。
**合并注意**（2026-12-17 评审补记）：normalize 的输出会把 `updateNotificationsEnabled` 回写为 `autoUpdateApp`
（fork 即 `false`）并随设置整体持久化，之后的加载里官方的 `legacyUpdateOptOut`（`updateNotificationsEnabled === false`）
恒为 true。官方若再按 `legacyUpdateOptOut ? false : DEFAULT` 的模式新增组件更新开关，fork 用户会被动默认关闭，
与"组件更新默认全开"不符——合并后 grep `legacyUpdateOptOut` 核对一遍。

## 6. PG 本地免密登录（unix socket）

**原因**：容器编排里 PG 与 dbx-web 同机部署时，用 unix socket + trust 认证免密直连，
平台侧重置 PG 密码也不影响 dbx-web。

| 文件 | 内容 |
|------|------|
| `crates/dbx-core/src/local_pg.rs` | 核心模块：`POSTGRES_USER` 环境变量存在时，幂等播种/升级 "Local PostgreSQL" 连接（socket host + 空密码，凭据不落盘；host/port/user/db 任一偏离出厂值，下次启动刷回） |
| `crates/dbx-core/src/lib.rs` | `pub mod local_pg;`（跟在 `pub mod db;` 后） |
| `crates/dbx-web/src/main.rs` | 启动钩子：`Storage::open_unmigrated(...).with_secret_key_policy(ManagedDataDir)` 之后调用（钩子只写空凭据，pre-migration 写入安全） |
| `crates/dbx-types/src/models/connection.rs` | `postgres_socket_url`：PG 连接串 host 以 `/` 开头时走 socket |
| `crates/dbx-driver-postgres/src/postgres.rs` | `UnixSocketSafeTls`：socket 连接时跳过 TLS。**2026-09-28 官方驱动拆分后新路径**（原 `dbx-drivers/src/db/postgres.rs`，git rename 自动跟随） |

**注意**：官方 2026-09-24 起 `main.rs` 重构为 `fn main() + serve()` 并引入数据迁移门禁
（migration gate + StartupGate 向导）；旧的 `storage.migrate_from_json()` 调用**不要加回**，
JSON 迁移已归迁移门禁管。

**钩子失败语义（2026-10-29）**：启动钩子失败仅 `log::warn` 后继续（原 `.expect()` 会在密钥
不匹配的存量数据上 crash-loop，官方迁移门禁本就容忍该状态交给恢复向导）。代价：钩子失败后
迁移恢复完成时**不会自动重跑**，local-pg 播种要等下一次容器重启——容器编排常重启，接受。

**PG URL 归一化（2026-10-29，TCP 与 socket 共享）**：`normalize_postgres_url_params` 统一将
`sslmode` key/value 重写为小写规范形（tokio-postgres 对两者均大小写敏感，`SSLMode=REQUIRE`
会 invalid connection string），参数内 `#` 编码为 `%23`（dbx-driver-postgres 的
`postgres_connection_url` 按 `#` 切 query，后续参数全部丢失）；`postgres_socket_url` 另显式
传递 `port`（tokio-postgres 按 `{dir}/.s.PGSQL.{port}` 定位 socket 文件，丢弃会静默回落 5432）。
**sslmode 未知值策略（fail-closed）**：空值/裸键=无意图，丢弃走默认注入；未知非空值
（如拼错的 `verify-ful`）**原样透传**（保持原始百分号编码，只 trim + 转小写——2026-12-17 修正：
此前拼回的是解码后的值，`%26`/`%3D`/`%23` 会被还原成 `&`/`=`/`#`，等于往连接串注入 `hostaddr`
等参数、绕过同函数对 host/hostaddr/port 的剔除），由下游以 invalid sslmode 明确报错——绝不静默降级
prefer（否则会以不校验证书甚至明文连上）；`allow`（libpq 合法、tokio 不支持）映射到最近的
prefer（加密倾向收紧方向）。
**上游归责**：sslmode 大小写与 `#` 截断上游同样存在，适合上游化；socket 形态整体
（`postgres_socket_url` 及其 port 传递）为 fork 专属，官方没有该函数。
回归测试：dbx-types `postgres_url_params_*` / `postgres_socket_host_*` /
`postgres_tcp_url_canonicalizes_*`，dbx-driver-postgres
`generated_pg_urls_parse_with_tokio_postgres`（经 `postgres_connection_url` 消毒后的真实
Config::from_str 解析断言，含 TCP `#` 与 verify-full→require+主机名校验映射）、
`unknown_sslmode_fails_closed_through_driver_sanitize`（未知 sslmode 值经消毒管道后必须被
tokio 拒绝，编码的分隔符不得变成真实参数，2026-12-17 新增）；dbx-core `local_pg::*`
（含 `edited_port_resets_to_factory`，2026-12-17 新增）。

## 7. Docker 构建加固（国内网络）

`deploy/Dockerfile` 的 fork 修改（均不影响上游层缓存；用户通过 build-agent-docker 仓的
`make build-dbx-fork` 构建本 fork——最终镜像只作抽取载体，`docker cp` 拿走
`/usr/local/bin/dbx-web` + `/app/static`，镜像本身不部署、不关心体积）：

- **apt 阿里云镜像（backend 阶段）**：`rust:1-bookworm` 自带 curl，直接跑 LinuxMirrors
  脚本换 `mirrors.aliyun.com`（参考 https://github.com/SuperManito/LinuxMirrors ）
- **apt 阿里云镜像（runtime 阶段）**：`debian:bookworm-slim` 无 curl，先走一次官方源
  装 curl（层缓存后仅首次付费），再跑同一脚本；后续 ~200MB openjdk 等全走阿里云
- **ziglang pip 安装重试**：国内镜像偶发连接死掉，外层循环换新 TCP 连接重试 5 次，独立层隔离；
  pip 源由 make 注入 `--build-arg PIP_INDEX_URL=https://mirrors.aliyun.com/pypi/simple`
- **amd64 交叉编译库**：arm64 宿主（OrbStack/mac）交叉 amd64 时补装 fontconfig/freetype 的 amd64 dev 库

**合并注意**：LinuxMirrors 脚本块插在 `FROM rust:1-bookworm` 的 WORKDIR/ARG 之后、
官方第一条 apt 之前；runtime 阶段脚本块替换官方 `apt-get update && install` 的首行。
官方若重构这两个 FROM 块，按"脚本紧跟 FROM、官方 apt 原样接续"重套。
**冗余差异，待删**（2026-12-17 评审发现）：预编译层还有一行
`mkdir -p crates/dbx-sqlite-worker/src && echo 'fn main() {}' > crates/dbx-sqlite-worker/src/main.rs`
（`3a0b88a13`，2026-09-13 引入）。官方 `bc0043183`（2026-09-18）已在同一层用循环等价覆盖，这行现在纯属重复，
下次动 Dockerfile 时删除（删掉后本条即消失，无需保留）。

## 8. 启动屏文案（「正在启动 DBX…」）

**历史**：2026-09-25 fork 曾自研启动屏连续化方案（provide/inject 跳过 App 重复认证 +
`appLoaded` 覆盖层防 chunk 加载空白），解决免密部署下密码页闪现问题。

**2026-09-28 官方上位替代**：官方在 0.6.22+ 实现了等价方案且更完整——`StartupLoading`
组件（index.html 内联 loading 的 Vue 版）、locale 预载（先加载语言再显示文案）、
auth 结果通过 **`startup-authentication` prop** 传给 App（不再重复请求）、异步组件自带
loading/error 组件 + 预载失败恢复。**合并时 StartupGate.vue 和 App.vue 的认证/加载
部分直接取 main 侧**，fork 的旧实现（provide、appLoaded、authCheckPending）全部删除。

**现存 fork 差异只剩一处**（`StartupGate.vue`，带 `nuwax fork` 注释）：启动 loading 文案
用官方 `startup.loading`（"正在启动 DBX…"，StartupLoading 的默认值 key，稳定性最高）而非
`migration.checking`（"正在检查本地数据安全状态…"，措辞对最终用户偏生硬，且该 key 在迁移
向导内部语义正确需保留原值）。冲突时重套这一处即可。

**附带注意**：AppToolbar 里 `useToast` 是否保留取决于官方剩余用法——2026-09-28 起
官方唯一的 `toast(` 用法是主题按钮（fork 删除项），故 fork 侧连 import 一起删；若官方
后续新增别的 toast 用法则恢复。

## 9. 删除「插件中心」入口（2026-09-28）

**原因**：自部署不使用插件市场，管理入口是多余的视觉噪音。

**删除范围**（仅入口，**插件系统/市场/快捷方式全部保留**——官方在大力发展插件功能，动底层必撞）：

- `AppToolbar.vue`：工具栏文字按钮、溢出菜单项、`open-plugin-center` emit、lucide `PlugZap` 导入；
  按钮组 div 保留（仅当 `showPluginCenterShortcuts` 时渲染，作为插件快捷方式的锚点）
- `App.vue`：AppToolbar 上的 `@open-plugin-center` 绑定
- `settingsStore.ts`：`ToolbarItems.pluginCenter` 字段（类型/默认值/normalize 三处）
- `settingsSearch.ts`：`ToolbarVisibilityItemKey` 与 `TOOLBAR_VISIBILITY_ITEMS` 中的 pluginCenter

**保留的打开路径**：`dbx://` 插件安装深链（`openPluginInstallDeepLink`）仍可打开页面——页面本身
未删，只是没有常规入口；标签栏的插件中心 tab 本就只在页面已打开时渲染（非常驻按钮），无需处理；
更新中心内的入口被 UPDATER_ENABLED 门控挡住，不可达。
**潜在漏网（2026-10-29 评审发现，暂不动）**：设置 → AI 面板的 cc-switch 插件安装提示仍会 emit
`open-cc-switch-plugin-center`（EditorSettingsDialog），当前被官方自身的 `!isWeb` 条件挡住，
web 模式不可见；官方若放开该条件，此入口会复活插件市场页。合并后留意官方对该条件的改动。

**合并注意**：官方对 AppToolbar 菜单/按钮组的重构会与此冲突，按"入口全删、系统保留"重套。

## 10. 删除「隧道维护」设置 tab（2026-09-28）

**原因**：自部署不用 SSH 隧道，管理页多余；连接对话框里的临时隧道配置不受影响。

**删除范围**：

- `EditorSettingsDialog.vue`：`settingsCategoryNav` 中的 tunnels 项 + tab 内容
  （`<section v-else-if="activeSettingsTab === 'tunnels'">` + `TunnelProfileManager` 及其 import）
- `settingsSearch.ts`：tunnels 搜索条目 + `SETTINGS_CATEGORIES` 数组中的 "tunnels"
  （`SettingsCategory` **类型**联合保留 "tunnels" 成员——settingsSearch.spec 的
  `Record<SettingsCategory, string>` categoryLabels 仍需要它，且减少类型手术）

**已知瑕疵**：连接对话框中"由共享隧道档案管理，请在 设置 > 隧道维护 中编辑"提示文案仍指向
已删除的 tab（仅使用共享隧道档案的连接可见，自部署场景碰不到，故意不动 locale）。
该提示所在按钮 `@open-tunnel-profile-settings`（App.vue `openSettings('tunnels')`）点击后会经
`resolveSettingsCategory` 回落到「外观」tab——同样是已知死路，同样只在共享隧道档案场景可达。

**合并注意**：官方若往 tunnels tab 加新设置，冲突时保持整块删除；`TunnelProfileManager` 组件
本身保留（连接对话框的隧道选择仍在用共享档案数据）。

## 11. 删除「更新管理」设置 tab（2026-09-28）

**原因**：dbx-web 容器部署无法自更新（与第 1/5 条同源）；工具栏入口早已门控，
设置页里这个 tab 是更新功能最后一个可见入口。

**删除范围**：

- `EditorSettingsDialog.vue`：`settingsCategoryNav` 的 updates 项 + updates tab 的整个
  `<section>`（应用/组件更新状态卡、自动更新开关、下载源选择、ChangelogPanel）+
  `settingsTabsWithApplyFooter` 中的 "updates"
- `settingsSearch.ts`：6 条 `category: "updates"` 搜索条目 + `SETTINGS_CATEGORIES`
  数组项（`SettingsCategory` 类型成员保留，同 tunnels）
- `settingsSearch.ts`：`resolveSettingsCategory` 增加一行 `if (initialTab === "updates") return "about"`——
  已删 tab 的历史深链/外部导航（`openSettings('updates')`）改道到「版本信息」页，而不是像 tunnels 那样回落「外观」
  （`7ce5a28f3`，2026-10-29 合并 v0.6.61 时引入；2026-12-17 评审补记，对应测试见「测试适配点」）

**刻意保留的死代码（减少合并冲突）**：`else if (tab === "updates")` 重置分支、
`editAutoUpdateApp` 等脚本状态、`check-updates` emit、相关 props、settingsStore 的
更新字段与 normalize 逻辑——官方怎么改都不撞。**只有 vue-tsc TS6133 报出的未使用
声明才删**（`ChangelogPanel` 导入、`hasAnyUpdate` computed、
`onUpdateDownloadSourceChange` 函数）。

**行为说明**：组件自动更新（驱动/JDBC/MCP/插件）按已保存设置继续工作（默认全开），
只是没有 UI 入口；已存显式配置的实例不受影响。

**注意**：更新中心弹层、工具栏更新图标本就被 `UPDATER_ENABLED` 门控，与此互补——
更新功能的三个可见入口（工具栏/弹层/设置 tab）至此全部不可达。

## 12. 浏览器存储按挂载路径隔离工作台（2026-09-29）

**原因**：RCoder 以同源反代方式挂载多个 dbx 工作台
（`/api/v1/userapp/proxy/dbx/{env}/{user_id}/{app_id}/`，代理剥前缀直连各容器内的 root 模式
dbx-web）。浏览器 IndexedDB/localStorage 只按 origin 隔离，不按路径——dev/prod/不同 app 的
标签（含 SQL 草稿）、编辑器位置、结果缓存会互相覆盖，且 A 工作台的 prune 会把 B 的缓存条目
按孤儿规则误删（orphan 按 createdAt>24h 清理）。连接/元数据缓存在后端容器内，天然隔离，
无需处理。

**实现**：新增 `apps/desktop/src/lib/backend/workspaceStorageScope.ts`，以官方
`dbxWebBasePath()`（运行时从 `location.pathname` 推断挂载前缀，`/login` 已剥除）生成后缀：

```
/api/v1/userapp/proxy/dbx/dev/1/197  →  :api-v1-userapp-proxy-dbx-dev-1-197
```

三个存储模块的库名/localStorage 兜底前缀追加该后缀：

| 模块 | 库名 |
|------|------|
| `lib/backend/browserAppStateStorage.ts` | `dbx-app-state:<slug>`（open_tabs / saved_sql_editor_positions / editor_settings / transfer_task_library）|
| `lib/tabs/tabResultCache.ts` | `dbx-tab-runtime-cache:<slug>`（每工作台独立 512MB 配额与 prune 域）|
| `lib/nacos/nacosReplaceHistoryStorage.ts` | `dbx-nacos-replace-history:<slug>` |

**兼容性**：桌面版（tauri 协议）与根路径部署（`/`）推导 base 为空 → 后缀为空串 →
存储名与官方逐字节相同，存量用户零迁移，官方测试零适配（jsdom/happy-dom pathname 为 `/`）。

**语义**：`editor_settings` 随工作台隔离（用户确认）——`transfer_task_library` 引用各容器
连接 ID，共享本就是错的；"工作台=完全独立环境"更一致。主题/侧栏/语言等 UI 偏好仍走各自
localStorage 直存键，同类同浏览器共享（100+ 调用点，刻意不动，避免合并摩擦）。

**旧数据**：升级前共享时代的未加后缀条目原样留在库里、不再被读取（保留可查）；不做
"复制进每个工作台"的迁移。legacy `dbx-open-tabs` localStorage 恢复路径维持官方现状：
只有升级后第一个打开的工作台导入一次然后清除。

**合并注意**：官方对这三个模块的重构若改到库名常量，保持"基础名 + `browserStorageScopeSuffix()`"
的形态重套即可；`queryStore.database-open.spec` 等官方测试不需要任何适配。此问题为通用
子路径反代部署问题，适合后续 PR 上游化。
**下次合并待办**（2026-12-17 预演）：上游已重写 `browserAppStateStorage.ts`（书签/折叠持久化、版本化兜底），
fork 侧的 `scopedDbName()` / `fallbackKey()` 要重套，且上游**新增的两组 localStorage 键前缀同样要加后缀**：
`dbx-app-state-versioned:`（`VERSIONED_LOCAL_STORAGE_PREFIX`）与 `dbx-app-state-updates:`（`pendingUpdatesKey`）。
不加的话，同源多工作台会共享版本化兜底条目和待写入队列。上游未新增 IndexedDB 库（仍只有这 3 个）。

**测试**：`lib/backend/__tests__/workspaceStorageScope.spec.ts`（后缀推导 + 存储路由 +
根路径字节兼容）。验证方式：本地起两个 dbx-web 后端 + 20 行 node 路径代理
（`/ws/dev/`→4225、`/ws/prod/`→4226，剥前缀同 RCoder），确认 IndexedDB 出现
`dbx-app-state:ws-{dev,prod}` 两套库、标签互不可见、刷新后各自恢复。

## 合并摩擦控制原则（2026-09-28 与用户确认）

1. **只删 UI 入口（模板/导航项/搜索条目），官方 script 逻辑尽量原样保留**——死代码
   留着不影响运行，官方怎么改都不冲突
2. **vue-tsc TS6133 报出的未使用声明/导入必须删**（否则编译不过），这是唯一例外，删
   时保持最小化
3. 官方积极开发的区域（插件、更新）用"入口删除 + 系统保留"，不用门控常量也行——
   入口行数少、冲突可控；UPDATER_ENABLED 式门控适合官方频繁重构内部实现的场景

---

## 测试适配点（官方断言 vs fork 删减）

官方测试会断言被我们删掉的内容，以下文件在合并后需要人工核对/适配：

> 2026-12-17 预演：官方 main 已删除 `settingsSearchCoverage.spec.ts`、`AppToolbar.updateEntry.spec.ts`、
> `AlwaysOnTopVisibilitySync.spec.ts`、`settingsStore.spec.ts` 四个文件（merge-tree 报 modify/delete）。
> 下次合并接受删除即可，合并后本表只剩 `settingsSearch.spec.ts` 和 `packages/app-tests/settingsStore.test.ts` 两行。

| 文件 | 适配 |
|------|------|
| `apps/desktop/src/lib/settings/__tests__/settingsSearch.spec.ts` | webKeys 断言改为 `not.toContain("theme")` / `not.toContain("github")`；官方 tunnels 条目 keyword 搜索用例（it.each）改用 backups 条目的 keywordKeys（2026-10-29）；新增 `maps retired settings tabs to their surviving homes`，断言 `resolveSettingsCategory("updates")` 为 `"about"`（2026-10-29，对应第 11 条） |
| `apps/desktop/src/lib/settings/__tests__/settingsSearchCoverage.spec.ts` | 嵌套设置表单覆盖断言移除 `TunnelProfileManager.vue`（tunnels tab 已删，2026-10-29 新增） |
| `apps/desktop/src/components/layout/__tests__/AppToolbar.updateEntry.spec.ts` | 官方新 spec 断言更新入口渲染（checkUpdates 开启时）；fork 侧反转为断言入口被 UPDATER_ENABLED 门控隐藏（2026-10-29 新增） |
| `apps/desktop/src/components/layout/__tests__/AlwaysOnTopVisibilitySync.spec.ts` | 无关字段哨兵从 `toolbarItems.github` 换成 `toolbarItems.checkUpdates` |
| `apps/desktop/src/stores/__tests__/settingsStore.spec.ts` | 更新默认值断言为 `false` |
| `packages/app-tests/settingsStore.test.ts` | 同上（**注意此目录在 apps/desktop 之外，容易漏**） |

## 合并官方 main 的流程

1. 先确认本地 `main` 已快进到 `origin/main`（`origin/main` 跟随官方 main；2026-12-17 时本地 `main` 仍停在
   v0.6.61，直接比会拿旧基线），再 `git merge-tree --write-tree --name-only test main` 预判冲突
   （通常集中在 AppToolbar.vue 等上表文件；最近一次预演见文末「下次合并预判」）
2. 冲突块先取 main 侧还原官方逻辑，再重套本文档 1–12 条差异
3. 验证：
   ```bash
   pnpm install --frozen-lockfile
   pnpm exec vue-tsc --noEmit -p apps/desktop/tsconfig.json   # 必须从仓库根目录跑
   pnpm exec vitest run
   cargo check -p dbx-web -p dbx-core
   # 覆盖第 6 条的全部回归测试。旧的 `-p dbx-core -p dbx-types -p dbx-drivers local_pg socket` 跑不到
   # 名字不含 local_pg/socket 的 4 个 TCP/归一化用例，也跑不到 dbx-driver-postgres 的
   # generated_pg_urls_parse_with_tokio_postgres（包不在 -p 列表、名字也不匹配）
   cargo nextest run -p dbx-core -p dbx-types -p dbx-driver-postgres \
     -E 'test(local_pg) | test(socket) | test(postgres_url_params) | test(postgres_tcp) | test(generated_pg_urls) | test(unknown_sslmode)'
   cargo nextest run -p dbx-web
   ```
4. 全量 vitest 中 `queryStore.*`/`connectionStore.timeout` 等 ~10s 超时用例在本机负载高时会偶发超时，单独重跑即可判定

**已知坑**：官方 main 曾推送过自身测试编译失败的提交（2026-09-24 的 734503f4c 弄坏 dbx-core 测试编译，
官方随后以 d58b3c6a2 修复，本 fork 已 cherry-pick）。遇到 `cargo check -p dbx-core --tests` 编不过，
先在纯 main worktree 上复现确认是否上游问题。
另：2026-10-29 起官方 dbx-web 测试二进制变大（链接器报 `__eh_frame section too large`），
`routes::connection` 的 sqlite 加密用例在默认测试线程栈下会 stack overflow（SIGABRT），
本机跑 `cargo nextest run -p dbx-web` 需前置 `RUST_MIN_STACK=33554432`（32MB）。
`cargo nextest run -p dbx-core` 全量同理（2026-12-17 实测 13 个用例 SIGABRT，分布在 `data::table_export`、
`data::transfer`、`ai::agent_tools`，均为 "has overflowed its stack"，加 32MB 栈后全部通过）。
第 3 步那条过滤命令选中的 20 个 fork 回归用例不受影响，不用前置。

## 下次合并预判（2026-12-17，基线 v0.6.61 → 官方 main `afd7237a5`）

用隔离的 shared clone 取回官方 main（领先 1553 提交，最新 release v0.6.83）后跑 `git merge-tree`。只做文本合并，
**没有编译、没有跑测试**，实际合并后仍按上面流程验证。合并完成后删除本节。

**冲突 22 个文件**（fork 改动的 37 个里）：

| 文件 | 冲突 | 对应条目 | 处理 |
|------|------|---------|------|
| `AppToolbar.vue` | 10 块 | 1 / 2 / 3 / 9 | 上游大改：`toolbarKey` / `data-toolbar-item` 新机制、工作区窗口重命名 props、新增"书签"入口（`open-bookmarks`，保留）。更新门控的新位置是 `toolbarKey === 'checkUpdates' && showToolbarUpdateEntry`；上游侧仍有主题/GitHub 按钮和 `data-toolbar-item="pluginCenter"` 按钮组，按原样重删 |
| `EditorSettingsDialog.vue` | 5 块 | 4 / 11 | 更新 tab 上游在活跃开发（#16630 状态展示、新增 `onUpdateChannelChange`）：`ChangelogPanel` 导入、`hasAnyUpdate`、`onUpdateDownloadSourceChange`、整个 updates section 四处保持删除。「关于」的社区卡片块与上游改动相邻而冲突（上游侧仍是整块卡片），同样整块删。导航项与 tunnels section 自动合并干净 |
| `browserAppStateStorage.ts` | 4 块 | 12 | 见第 12 条「下次合并待办」 |
| `settingsSearch.ts` | 3 块 | 2 / 3 / 9 / 10 / 11 | `ToolbarVisibilityItemKey` 类型行、tunnels 条目、updates 条目上游都改过，保持删除；`updates → about` 那行不冲突 |
| `settingsSearch.spec.ts` | 1 块 | 测试适配 | tunnels 的 `it.each`，保持换用 backups 条目 |
| 13 个 locale | 各 1 块 | 4 | 见第 4 条 |
| 4 个 spec | modify/delete | 测试适配 | 官方已删除，接受删除 |

**自动合并干净的 8 个**：`App.vue`、`settingsStore.ts`、`lib.rs`、`postgres.rs`、`connection.rs`、`main.rs`、`Dockerfile`、
`packages/app-tests/settingsStore.test.ts`。合并结果逐个看过：

- `settingsStore.ts`：三个应用更新默认值 `false`、组件更新 `true` 都在，官方新增的断言与之兼容
- `main.rs`：钩子位置未变。`postgres.rs`：两处 TLS 包装都在，上游没有新增未包装的 `NoticeCapturingConnect` 调用点
- `Dockerfile`：fork 的层完好，上游只在 frontend 阶段多了一行 `COPY patches/ patches/`（第 7 条的冗余行仍在）
- 上游没有其它代码引用 fork 删掉的 `toolbarItems.pluginCenter` / `theme` / `github`（`AppToolbar.vue` 除外），
  也没有新测试断言被删内容。上游未新增插件中心入口（`activate-plugin-center`、`OPEN_PLUGIN_SETTINGS` 在 v0.6.61 已存在）

**合并时的待办清单**：

1. `fr.ts` 补 `aboutTab` 改名（第 4 条）
2. `browserAppStateStorage.ts` 的 `dbx-app-state-versioned:` / `dbx-app-state-updates:` 两组前缀加后缀（第 12 条）
3. 接受 4 个 spec 的删除，「测试适配点」表同步减到两行
4. AppToolbar 的 3 处 `UPDATER_ENABLED` 门控、主题/GitHub/插件中心删除在新结构上重套
5. grep `legacyUpdateOptOut`，确认官方没有按该模式新增组件更新开关（第 5 条）

## 已上游化（勿再保留本地版）

- object_cache、query 元数据失效等曾属于 test 分支的功能已通过 PR 进官方 main，合并时直接取 main 侧
- dbx-web 免密码界面：用官方 `DBX_DISABLE_PASSWORD=1` 环境变量，非代码定制
- **启动屏连续化/防密码页闪现**（2026-09-28）：官方 0.6.22+ 用 `StartupLoading` + locale 预载 +
  `startup-authentication` prop 实现了等价方案，fork 的 provide/appLoaded/authCheckPending 全部删除，
  StartupGate.vue 与 App.vue 的认证/加载部分合并时直接取 main 侧（文案差异见第 8 条）
