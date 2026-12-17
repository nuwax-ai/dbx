# Fork 定制说明（nuwax-ai/dbx）

本仓库是官方 [t8y2/dbx](https://github.com/t8y2/dbx) 的 fork，**核心用途是 dbx-web 模式的 Docker 自部署**。
相对官方 main 保留少量刻意差异，本文档是这些差异的权威清单，合并官方更新时对照使用。

> 快速定位所有定制点：前端搜 `UPDATER_ENABLED`、`startup.loading`、`browserStorageScopeSuffix` 和注释 `nuwax`，Rust 侧搜 `nuwax`。
> 最近的差异核验：2026-12-17（合并官方 1559 提交至 v0.6.83 之后，逐文件核对 diff = 12 条定制，34 个文件）。
> 上游基线：`main` = 官方 main `89eb873f8`（v0.6.83，2026-12-17）。上一次核验：2026-10-29 / v0.6.61（`f9f7dfed4`）。

## 差异总览

| # | 定制 | 主要文件 | 实现方式 |
|---|------|---------|---------|
| 1 | 屏蔽工具栏「检查更新」入口 | `apps/desktop/src/components/layout/AppToolbar.vue` | `const UPDATER_ENABLED = false` 门控（**不删官方代码**） |
| 2 | 删除工具栏主题切换按钮 | 同上 + `settingsStore.ts` + `settingsSearch.ts` + `EditorSettingsDialog.vue`（开关处理函数） | 整段删除 |
| 3 | 删除工具栏 GitHub 图标 | 同上 | 整段删除 |
| 4 | 「设置 → 关于我们」裁剪 + 改名「版本信息」 | `apps/desktop/src/components/editor/EditorSettingsDialog.vue` + 15 个 locale（改 14 个，`ja` 本就符合未动） | 删除社区链接卡片组；`aboutTab` 全语言改为"版本信息"语义 |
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

共 3 处门控：常量声明（`useWindowControls()` 之后）、溢出菜单 `if (UPDATER_ENABLED && showToolbarUpdateEntry.value)`、
模板 `<template v-if="UPDATER_ENABLED && toolbarKey === 'checkUpdates' && showToolbarUpdateEntry">`
（v0.6.83 起右侧按钮按 `toolbarKey` 迭代渲染，2026-12-17 重套）。

**注意**：官方 `ToolbarUpdateIcon.spec.ts` 曾用源码字符串断言检查这些行（2026-09-24 官方已删掉该类断言）。
若官方恢复此类测试，需同步把断言改成带 `UPDATER_ENABLED &&` 前缀。

## 2 & 3. 删除主题切换按钮、GitHub 图标

**原因**：自部署场景不需要外观主题按钮，也不引导用户去官方 GitHub。

**删除范围**（四个文件联动）：

- `AppToolbar.vue`：lucide 的 `Moon/Sun/SunMoon` 图标导入、`appTheme` 导入、`GithubIcon` 组件、
  `isDark`/`themeMode` props、`set-theme-mode`/`open-github` emits、`cycleThemeMode` 等主题函数、
  模板中两个 Tooltip 按钮、菜单项、主题图标 CSS 动画
- `settingsStore.ts`：`ToolbarItems` 的 `theme`/`github` 字段（类型、默认值、normalize 三处）
- `settingsSearch.ts`：`TOOLBAR_VISIBILITY_ITEMS` 列表中的两项（`ToolbarVisibilityItemKey` 自 v0.6.83 起直接等于上游的
  `ToolbarItemKey`，不再是需要改的显式联合类型）
- `EditorSettingsDialog.vue`：「外观 → 工具栏」开关的 toggle 改走 `setToolbarItemVisibility()`（见下文）

**保留**：App.vue 中 Welcome 页（`WelcomeScreen`）的 `@open-github` 绑定属于另一组件，不动。官方新增的 `alwaysOnTop` 工具栏项**保留**。
**刻意不删的死绑定**（2026-12-17 评审补记）：App.vue 里 `<AppToolbar>` 上的 `:is-dark` / `:theme-mode` / `@set-theme-mode` /
`@open-github` 原样保留——AppToolbar 已不声明这些 props/emits，它们成为透传到工具栏根 `div` 的无害属性/监听器
（单根组件、未关 `inheritAttrs`，vue-tsc 不报）。不删是为了少碰官方行，合并时无需处理。

**上游工具栏新机制的适配**（2026-12-17，合并 v0.6.83）：上游工具栏改为数据驱动——`lib/settings/toolbarCustomization.ts` 的
`TOOLBAR_ITEM_GROUPS` 派生出 `ToolbarItemKey`，模板按 `toolbarItemOrder` 迭代，每个按钮是一个 `v-if="toolbarKey === 'xxx'"` 分支；
`settingsSearch.ts` 的 `ToolbarVisibilityItemKey` 现在直接等于 `ToolbarItemKey`。fork 侧的处理：
- 主题 / GitHub / 插件中心按钮所在的 `toolbarKey` 分支，以及右侧溢出菜单（`collapsibleRightItemDefs`）里的 theme/github 项，整段删除
- 「外观 → 工具栏」新的开关列表，行取自 `TOOLBAR_VISIBILITY_ITEMS`（fork 已删那四项），所以不会出现死开关
- `ToolbarItemKey` 仍含 `theme` / `github` / `pluginCenter`，而 fork 的 `ToolbarItems` 没有这些字段，上游模板里的
  `editToolbarItems[key] = visible` 会报 TS7053——`EditorSettingsDialog.vue` 改用 `setToolbarItemVisibility()`
  （`Object.assign`）。

`useToast` 导入已随主题按钮一并删除——指 `AppToolbar.vue` 的导入（官方当时唯一 `toast(` 用法即主题按钮；
App.vue 自身的 `useToast` 保留且大量在用）；官方若新增别的 toast 用法则恢复，见第 8 条附带注意。
「外观 → 工具栏」可见性开关列表（`TOOLBAR_VISIBILITY_ITEMS` / `ToolbarVisibilityItemKey`）中官方的
`checkUpdates`、`theme`、`github`、`pluginCenter` 四项一并删除——入口已被删除/门控，开关是死控件；
`settingsStore` 的 `checkUpdates` 字段保留（`showToolbarUpdateEntry` 和门控代码在用；曾拿它当哨兵的
`AlwaysOnTopVisibilitySync.spec` 官方已删除）。

## 4. 「设置 → 关于我们」裁剪 + 改名「版本信息」

**原因**：About 页的 QQ 群/Discord/微信群/飞书群/GitHub 仓库/官方文档卡片对自部署用户是噪音；
裁剪后只剩支持信息和版本号，"关于我们"名字不再贴切。

**保留**：支持信息卡片（about-support）、`SettingsTransferPanel`（配置导入与导出）、
桌面端 `!isWeb` 的调试日志块（web 模式不可见）。
**删除**：上述六张社区链接卡片（`grid gap-3 sm:grid-cols-3` 整块）及 `AppLogo` 导入。

**改名**（2026-09-28）：`aboutTab` 的 locale 值改为"版本信息"语义（zh-CN「版本信息」、zh-TW「版本資訊」、en "Version Info" 等；ja 本来就是
「バージョン情報」未动）。2026-10-29 官方新增 id/pl/th 三语言，已同步改名（Informasi Versi / Informacje o wersji / ข้อมูลเวอร์ชัน）；
2026-12-17 官方新增法语 `fr.ts`，同样已改名（Infos sur la version）——此后 locale 总数 15，
官方再添新语言时需同步补改名。设置搜索分类标签复用同一 key 自动跟随。
官方若调整各语言 aboutTab 文案，合并时取 main 后需重套。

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
2026-12-17 合并 v0.6.83 后已核对：仍是 drivers/jdbc/mcp/plugins 四个，官方没有新增。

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
2026-12-17 合并 v0.6.83：两个 FROM 块官方没有重构，只在 frontend 阶段加了一行 `COPY patches/ patches/`，fork 的层原样保留。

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
- `settingsSearch.ts`：`TOOLBAR_VISIBILITY_ITEMS` 中的 pluginCenter（类型随上游，见第 2 & 3 条）

**保留的打开路径**：`dbx://` 插件安装深链（`openPluginInstallDeepLink`）仍可打开页面——页面本身
未删，只是没有常规入口；标签栏的插件中心 tab 本就只在页面已打开时渲染（非常驻按钮），无需处理；
更新中心内的入口被 UPDATER_ENABLED 门控挡住，不可达。
**潜在漏网（2026-10-29 评审发现，暂不动）**：设置 → AI 面板的 cc-switch 插件安装提示仍会 emit
`open-cc-switch-plugin-center`（EditorSettingsDialog），当前被官方自身的 `!isWeb` 条件挡住，
web 模式不可见；官方若放开该条件，此入口会复活插件市场页。合并后留意官方对该条件的改动。

**合并注意**：官方对 AppToolbar 菜单/按钮组的重构会与此冲突，按"入口全删、系统保留"重套。
2026-12-17 合并 v0.6.83 后的形态：工具栏按 key 迭代（`v-for ... in primaryToolbarEntries`），插件中心组仍在
`toolbarKey === 'pluginCenter'` 分支里，但条件只看 `showPluginCenterShortcuts`、按钮删除；"More" 菜单的 plugin-center 项
和 `toolbarMenuItemKeys` 里的 `plugin-center` 映射一并删除。上游没有新增插件中心入口
（`activate-plugin-center`、`OPEN_PLUGIN_SETTINGS` 在 v0.6.61 已存在），cc-switch 提示仍被 `!isWeb` 挡住。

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
  `<section>`（应用/组件更新状态卡、自动更新开关、下载源与更新通道选择、ChangelogPanel）+
  `settingsTabsWithApplyFooter` 中的 "updates"
- `settingsSearch.ts`：7 条 `category: "updates"` 搜索条目（v0.6.83 起含 updates-channel）+ `SETTINGS_CATEGORIES`
  数组项（`SettingsCategory` 类型成员保留，同 tunnels）
- `settingsSearch.ts`：`resolveSettingsCategory` 增加一行 `if (initialTab === "updates") return "about"`——
  已删 tab 的历史深链/外部导航（`openSettings('updates')`）改道到「版本信息」页，而不是像 tunnels 那样回落「外观」
  （`7ce5a28f3`，2026-10-29 合并 v0.6.61 时引入；2026-12-17 评审补记，对应测试见「测试适配点」）

**刻意保留的死代码（减少合并冲突）**：`else if (tab === "updates")` 重置分支、
`editAutoUpdateApp` / `editUpdateDownloadSource` / `editUpdateChannel` 等脚本状态、`check-updates` emit、
更新检查的 `watch(props.checkingUpdates)` 动画计时器、相关 props、settingsStore 的
更新字段与 normalize 逻辑——官方怎么改都不撞。**只有 vue-tsc TS6133 报出的未使用
声明才删**（2026-12-17 合并 v0.6.83 后的清单：`ChangelogPanel` 导入、`hasAnyUpdate` computed、
`appUpdateStatus` / `appUpdateStatusText` computed 及只被它们使用的 `useAppUpdater` 导入、
`onUpdateDownloadSourceChange` / `onUpdateChannelChange` 函数）。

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
**2026-12-17 合并 v0.6.83 后的形态**：上游重写了 `browserAppStateStorage.ts`（书签/折叠持久化、版本化兜底、
待写入队列），fork 侧改为在模块顶部的常量里统一加后缀，覆盖该模块的全部存储名：
IndexedDB 库名 `dbx-app-state:<slug>`、旧版兜底 `dbx-app-state:<slug>:<key>`、版本化兜底
`dbx-app-state-versioned:<slug>:<key>:<updatedAt>:<clear|value>`、待写入队列 `dbx-app-state-updates:<slug>:<key>`
（Web Lock 名跟随兜底键，也带后缀）。上游未新增 IndexedDB 库（仍只有 3 个）。

**测试**：`lib/backend/__tests__/workspaceStorageScope.spec.ts`（后缀推导 + 存储路由 +
根路径字节兼容；2026-12-17 起同时断言版本化兜底与待写入队列两组键）。验证方式：本地起两个 dbx-web 后端 + 20 行 node 路径代理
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

> 官方 main 已删除（2026-12-17 合并 v0.6.83 时接受删除）：`settingsSearchCoverage.spec.ts`、`AppToolbar.updateEntry.spec.ts`、
> `AlwaysOnTopVisibilitySync.spec.ts`、`settingsStore.spec.ts`。settingsStore 的覆盖并入了 `packages/app-tests/settingsStore.test.ts`；
> 更新入口和 always-on-top 目前官方没有替代测试。
>
> fork 自有的守护测试（官方没有对应测试）：`apps/desktop/src/components/layout/__tests__/AppToolbar.fork.spec.ts`——
> 挂载合并后的 AppToolbar，断言不声明已删的 props/emits、不渲染更新入口和主题/GitHub/插件中心按钮、插件快捷方式的锚点还在。
> 2026-12-17 合并时 vue-tsc 和全量 vitest 都没发现 AppToolbar.vue 的结构错误，所以补了这个（挂载时 SFC 编译失败会直接红）。

| 文件 | 适配 |
|------|------|
| `apps/desktop/src/lib/settings/__tests__/settingsSearch.spec.ts` | webKeys 断言改为 `not.toContain("theme")` / `not.toContain("github")`；官方 tunnels 条目 keyword 搜索用例（it.each）改用 backups 条目的 keywordKeys（2026-10-29）；新增 `maps retired settings tabs to their surviving homes`，断言 `resolveSettingsCategory("updates")` 为 `"about"`（2026-10-29，对应第 11 条） |
| `packages/app-tests/settingsStore.test.ts` | 同上（**注意此目录在 apps/desktop 之外，容易漏**） |

## 合并官方 main 的流程

1. 先更新本地 `main` 到官方最新：`git fetch https://github.com/t8y2/dbx.git main`，确认 `main` 是 `FETCH_HEAD`
   的祖先后 `git branch -f main FETCH_HEAD`。不要直接用 `origin/main`——nuwax-ai/dbx 的 main 是官方的镜像，
   可能落后几个提交（2026-12-17 时落后 7 个）。然后 `git merge-tree --write-tree --name-only test main`
   预判冲突（通常集中在 AppToolbar.vue、EditorSettingsDialog.vue 等上表文件）
2. 冲突块先取 main 侧还原官方逻辑，再重套本文档 1–12 条差异。被官方大改的文件（AppToolbar.vue、
   EditorSettingsDialog.vue）以 main 侧整个文件为底重套 fork 的删减，比逐块解冲突可靠
3. 验证：
   ```bash
   pnpm install --frozen-lockfile
   # 必须从仓库根目录跑。Node 24 上 vue-tsc 默认堆（4GB）和默认栈都不够（OOM / RangeError: Maximum call
   # stack size exceeded）；--stack-size 不能写进 NODE_OPTIONS，只能直接传给 node。CI 用 Node 22 + 8GB 堆
   node --stack-size=8192 --max-old-space-size=8192 node_modules/vue-tsc/bin/vue-tsc.js --noEmit -p apps/desktop/tsconfig.json
   pnpm exec vitest run
   # vue-tsc 报 0 错误不代表 SFC 没问题（2026-12-17 合并时 AppToolbar.vue 先少一个 </div>——oxfmt 报
   # Unexpected closing tag；修完 CSS 又少一个左花括号——只有 vite build 报 CssSyntaxError）。两条都要跑
   pnpm exec oxfmt --check "apps/desktop/src/**/*.{ts,vue}"
   pnpm build   # 产物进 dist/（已 gitignore）；不想动 dist 就给 vite build 加 --outDir 指到临时目录
   cargo check -p dbx-web -p dbx-core
   # 覆盖第 6 条的全部回归测试。旧的 `-p dbx-core -p dbx-types -p dbx-drivers local_pg socket` 跑不到
   # 名字不含 local_pg/socket 的 4 个 TCP/归一化用例，也跑不到 dbx-driver-postgres 的
   # generated_pg_urls_parse_with_tokio_postgres（包不在 -p 列表、名字也不匹配）
   cargo nextest run -p dbx-core -p dbx-types -p dbx-driver-postgres \
     -E 'test(local_pg) | test(socket) | test(postgres_url_params) | test(postgres_tcp) | test(generated_pg_urls) | test(unknown_sslmode)'
   RUST_MIN_STACK=33554432 cargo nextest run -p dbx-web   # 默认测试线程栈会 overflow，见下方「已知坑」
   ```
4. 全量 vitest 中 `queryStore.*`/`connectionStore.timeout` 等 ~10s 超时用例在本机负载高时会偶发超时，单独重跑即可判定

**已知坑**：官方 main 曾推送过自身测试编译失败的提交（2026-09-24 的 734503f4c 弄坏 dbx-core 测试编译，
官方随后以 d58b3c6a2 修复，本 fork 已 cherry-pick）。遇到 `cargo check -p dbx-core --tests` 编不过，
先在纯 main worktree 上复现确认是否上游问题。
另：2026-10-29 起官方 dbx-web 测试二进制变大（链接器报 `__eh_frame section too large`），
`routes::connection` 的 sqlite 加密用例在默认测试线程栈下会 stack overflow（SIGABRT），
本机跑 `cargo nextest run -p dbx-web` 需前置 `RUST_MIN_STACK=33554432`（32MB）。
`cargo nextest run -p dbx-core` 全量同理：2026-12-17（v0.6.83）实测 19 个用例 SIGABRT，分布在 `data::table_export`、
`data::transfer`、`ai::agent_tools`、`query::pl_debug`、`database_export_partition_ddl`，均为 "has overflowed its stack"；
`RUST_MIN_STACK=33554432 cargo nextest run -p dbx-core` 全量 5138 个通过。
第 3 步那条过滤命令选中的 20 个 fork 回归用例不受影响，不用前置。
另：三个 crate 全量并行（5778 个用例）时机器满载，起 python 假 agent 的 `query::tests::*manual_transaction*` /
`*manual_sql_file*` 系列（12 个）可能报 `Agent startup timed out (15s)`——是负载问题不是代码问题，
空载下不带 RUST_MIN_STACK 单独重跑即过（2026-12-17 实测）。

## 已上游化（勿再保留本地版）

- object_cache、query 元数据失效等曾属于 test 分支的功能已通过 PR 进官方 main，合并时直接取 main 侧
- dbx-web 免密码界面：用官方 `DBX_DISABLE_PASSWORD=1` 环境变量，非代码定制
- **启动屏连续化/防密码页闪现**（2026-09-28）：官方 0.6.22+ 用 `StartupLoading` + locale 预载 +
  `startup-authentication` prop 实现了等价方案，fork 的 provide/appLoaded/authCheckPending 全部删除，
  StartupGate.vue 与 App.vue 的认证/加载部分合并时直接取 main 侧（文案差异见第 8 条）
