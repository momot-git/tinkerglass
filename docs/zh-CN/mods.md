[English](../mods.md) | [简体中文](mods.md)

# 编写 mod

mod 是一个独立的仓库，包含 `mod.json` 及其源码。仓库可以使用任意
名称（`tinkerglass-mod-<id>` 只是一种惯例）；mod ID 仅来自 `mod.json`，并且
安装会拒绝两个具有相同 ID 的仓库。将仓库宣告给 proxy 即可将其加入
该 proxy 的目录。
构建使用 Android NDK（bionic，API 28）将其编译为独立的 release；
应用和 `tg` 将其与平台 bundle 组合。

## mod 可以包含什么

Mod 没有类型之分：mod 的行为取决于它包含的内容，一个 mod 可以同时包含
以下几种。

| 部分 | 在 `mod.json` 中 | 运行位置 / 最终位置 |
|---|---|---|
| 原厂 UI 内的代码 | `build.preload` | 预加载到 `dji_glasses` 的库（钩子、外观、服务） |
| 程序 | `build.bins` | `mods/<id>/bin/<name>`，独立进程 |
| 菜单项 | `menu` | tinkerglass 控制台中 mod 页面的前几行：一个开关，或用于启动程序 |
| 设置 | `config` | 在眼镜上由 tinkerglass 控制台显示；存储在 `config/<id>.conf` |
| Home | `home` | 控制台 Home 上的一行、卡片、药丸、页脚行和日志（[Home](#home)） |
| 用户数据 | `data` | 应用中的上传槽；存储在 `data/<id>/` |
| 文件 | `assets` | 安装到代码旁边 |
| 供其他处理器使用的代码 | `build.images` | 资产中的原始镜像（射频芯片的 Cortex-M7；见 `mods/analog`） |
| Web 面板 | `web.panel` | 来自其已安装 release 或本地 checkout 的沙箱浏览器 iframe |

mod 需要原厂 UI 内的代码或程序（或两者）。id 以
`core.` 开头的模块是第一方模块，始终安装（display、menu、settings、hub）；它们的运行和数据
文件夹去掉前缀（`core.hub` → `run/hub/`），且其菜单项保留在 More 菜单中。

## 版本兼容性

Schema 3 manifest 声明构建和加载兼容性：

```json
{
  "schema": 3,
  "id": "my_mod",
  "name": "My Mod",
  "version": "1.0.0",
  "summary": "Example mod",
  "sdk": "^1.0.0",
  "platforms": { "zv902": "1.0.1600" },
  "requires": { "core.menu": "^1.0.0", "other_mod": ">=1.0.0 <2.0.0" },
  "conflicts": { "incompatible_mod": "<2.0.0" },
  "build": { "preload": { "src": ["*.c"] } }
}
```

兼容性契约如下：

- `sdk`：**构建** mod 所需的 SDK 版本的 SemVer 范围。这与
  构建后的模块中记录的实际 SDK 版本无关。
- `requires` 和 `conflicts`：mod ID 到 SemVer 范围的映射，定义 mod **加载**时
  必须或不得选择哪些其他 mod。
- `platforms`：设备平台 ID 到固件 SemVer 范围的映射，表示 mod 可加载的固件范围。

安装前，planner 会将每个选中的 schema 3 mod 的 `sdk` 范围与
bundle 的 SDK 版本进行核对。它检查每个必需的 mod 都以匹配的版本被选中，并且
只有在选中的冲突 mod 的版本匹配冲突范围时才拒绝它。Requirements
不会自动选中。planner 还会根据目标平台
和已知固件检查 `platforms`；安装会拒绝未知固件版本。离线预览在无法检查
固件兼容性时会发出警告。

加载器在调用每个 preload 模块的初始化函数之前，会检查嵌入其中的 SDK 主版本、次版本和补丁版本：
主版本必须与加载器的匹配，且模块的版本不得比
加载器的更新。例如，使用 SDK `1.2.3` 构建的加载器接受 `1.1.9` 和 `1.2.3`，但拒绝
`1.2.4` 和 `2.0.0`。这与 manifest 范围和 planner 检查无关。

构建目前会验证 `sdk` 范围的语法，但不会检查构建所用的 SDK 是否符合它。
独立 release 归档记录其构建时使用的 SDK；读取器按加载器的规则接受它：
与应用的 SDK 主版本相同且不更新。使用 SDK `1.0.0` 构建的 release 可以从
SDK 为 `1.1.0` 的应用安装；而使用 `1.2.0` 或 `2.0.0` 构建的则不行。

每个 SDK 和核心模块版本增加了什么（以便 mod 可以在 `sdk` 和 `requires` 中要求它）见
[CHANGELOG.md](../../CHANGELOG.md)。

构建、bundle 读取器和 mods 页面会根据
[`mod.schema.json`](../../contract/mod.schema.json) 验证 manifest。独立 release 读取器会根据 [`release.schema.json`](../../contract/release.schema.json) 验证
`release.json`，包括其中的 manifest。Schema 验证同时适用于旧版 schema 2 和 schema 3；
旧读取器接受的格式错误字段现在可能会被拒绝。仍然允许未知属性。运行时检查
还会强制执行 schema 无法表达 SemVer 范围和关系，release
读取器会检查归档内容和完整性。

预发布版本需要显式包含它们的范围。Schema 2 仍然支持
现有 bundle，使用无版本的 `requires` 和 `conflicts` 数组；其 requirements 会自动添加。

Schema 3 mod 以 release 归档 `tinkerglass-mod.zip` 发布：一个归档携带
release 元数据（`release.json`，由 [release.schema.json](../../contract/release.schema.json) 描述）、
设备文件以及 `manifest.images` 中列出的截图。截图路径相对于
mod 目录；独立归档将其字节存储在 `images/<path>` 下。数组
顺序即显示顺序。release 元数据要求 `"schema": 1`，与内嵌
manifest 的 schema 版本无关。具有 `web.panel` 的 mod 还会携带其
预构建面板，入口点为 `index.html`。release tag 是 mod 的版本，
可选带 `v` 前缀。

仓库 release 可以作为 `tinkerglass-mod.zip` 或
`tinkerglass-mod-*.zip` 资产向 proxy 提供多个 mod 归档。其 manifest ID 标识 mod；其 SHA-256 摘要区分
同一 mod 的变体。每个 manifest 版本都必须与仓库 tag 匹配。Marketplace
列出变体并选择与目标平台和固件兼容的变体；proxy 不会
选择变体。

对于位于单独 checkout 中的 schema 3 mod，用以下命令构建 release 归档：

```sh
tg dev pack --dir=../tinkerglass-mod-my_mod
```

它会为 manifest 的 `platforms` 中的每种眼镜型号构建一个归档，因为一次构建只编译进一种型号的地址
和限制：Goggles 3 为 `out/tinkerglass-mod.zip`，Goggles N3 为 `out/tinkerglass-mod-zv300.zip`
（`--platform=<id>`：只构建该型号）。每个归档都携带 release 元数据（`release.json`，其 `platforms` 只列出该
型号，因此应用和 `tg` 不会在其他型号上提供或安装它）以及每个文件。具有 `web.panel` 的 mod 还必须提供
`--panel=<directory>`，其中包含其预构建面板，入口点为 `index.html`。
将它们全部作为同一个 release 的资产发布，并使用 mod 的版本（可选带
`v` 前缀）作为 release tag。在 GitHub 仓库的 About 设置中添加 `tinkerglass-mod` 主题；
proxy 和 CLI 直接下载会在获取 release 之前拒绝没有该主题的仓库。
该主题不是发布者验证。哈希可检测损坏；它们不能证明
是谁发布了 release。Mod 仓库可以使用可复用的 `mod-build.yaml` 工作流进行
分支和拉取请求构建，并使用 `mod-release.yml` 构建和发布匹配的 `v` tag。
release 工作流要求 `v` 前缀，尽管归档读取器也接受不带前缀的 tag。
发布后，它默认向 `https://api.tinkerglass.org` 宣告该 release。
覆盖 `mod-proxy` 输入以使用其他 proxy，或将其设为 `""` 以禁用宣告。
可复用工作流在发布前签署构建来源；失败会阻止 release。
其调用 job 必须授予 `contents: write`、`id-token: write` 和 `attestations: write`。
将可复用工作流固定到某个平台 commit SHA：它会检出同一个 commit 以获取
工具链并固定其 action。GitHub Enterprise Server 不提供所需的可复用
工作流身份上下文。

发布前，请检查[版本兼容性](#版本兼容性)。应用可以读取
使用其自身 SDK 版本或同一主版本系列中更早版本构建的归档。

例如，在 mod 仓库中添加 `.github/workflows/ci.yml`：

```yaml
name: Build and release
on:
  push:
    branches: [main]
    tags: ["v*"]
  pull_request:
  workflow_dispatch:
permissions:
  contents: read
jobs:
  build:
    if: github.ref_type != 'tag'
    uses: tinkerglass-org/tinkerglass/.github/workflows/mod-build.yaml@<platform-commit-sha>
  release:
    if: github.event_name == 'push' && startsWith(github.ref, 'refs/tags/v')
    permissions:
      contents: write
      id-token: write
      attestations: write
    uses: tinkerglass-org/tinkerglass/.github/workflows/mod-release.yml@<platform-commit-sha>
```

#### 生成的资产

当生成的资产较小且很少变化时，请提交它们。否则在 mod 自己的 CI 的某个 job 中使用
任意工具生成它们，并通过产物名称交给两个共享工作流：

```yaml
jobs:
  assets:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<commit-sha>
        with:
          persist-credentials: false
      - run: node make-assets.ts   # writes assets/*.bin, which git ignores
      - uses: actions/upload-artifact@<commit-sha>
        with:
          name: assets
          path: assets/*.bin
          if-no-files-found: error
  build:
    needs: assets
    if: github.ref_type != 'tag'
    uses: tinkerglass-org/tinkerglass/.github/workflows/mod-build.yaml@<platform-commit-sha>
    with:
      assets-artifact: assets
```

`release` job 使用相同的 `needs` 和 `with`。因此 mod 的代码绝不会在签名和发布的 job 中运行。
产物只包含普通文件，不含文件夹；每个文件都必须匹配 `mod.json` 中 `assets` 的一个条目，且不得
替换已提交的文件。没有匹配任何文件的条目会使构建失败。证明只证明哪个工作流打包了这些
文件，而不证明它们是如何生成的：`tg mod review` 会列出每个不是 commit 中文件的资产。
在本地 `tg dev build` 之前，运行相同的脚本；对于 `tg dev pack`，保存在 checkout 之外的文件通过
`--assets=<directory>` 加入。

#### 验证 release

公共仓库支持证明；私有/内部
仓库需要 GitHub Enterprise Cloud。对照 mod
仓库和可复用构建器验证下载的归档：

```sh
gh attestation verify tinkerglass-mod.zip --repo <owner>/<mod-repo> \
  --signer-workflow tinkerglass-org/tinkerglass/.github/workflows/mod-release.yml \
  --source-digest <mod-commit-sha>
```

验证会检查归档的摘要、签名身份和源码 commit；已签名的
来源还标识 Actions run。proxy 本身不验证签名。Web 应用和
CLI 会根据下载字节的 SHA-256 以及为其存储的 Sigstore bundle 进行验证
（`host/core/src/mod/trust.ts`）。只有 GitHub Actions 颁发了证书的 bundle 才有效，且仅针对它所保证的内容：

| 信任 | 含义 |
|---|---|
| 由 tinkerglass 构建 | 由 `tinkerglass-org` 组织中 mod 仓库自身的工作流在 release tag（`refs/tags/<tag>`）上签名的构建来源证明 |
| 由维护者信任 | 来自维护者对归档的证明（`contract/mod-proxy.json` 中的 `trusted_maintainers`）：维护者邮箱地址的个人 Sigstore 登录（GitHub、Google 或 Microsoft），或者对于 GitHub 账户名条目，该账户某个仓库中的工作流，或者对于 `owner/repo` 条目，由该仓库在 `main` 上的工作流运行签名的背书声明（`https://tinkerglass.org/attestation/vouch/v1`）；维护者可以为其并非所有者的仓库背书 |
| 由 GitHub Actions 构建 | 由 mod 自己仓库的工作流在 release tag 上签名的构建来源证明，无论所有者是谁 |

只有前两种受信任。目录和安装默认只接受受信任的 mod；Web 应用的
开发者设置（仅本次页面会话）和 CLI 的 `--allow-untrusted` 也允许其余内容，包括没有任何
证明的 mod、ZIP 和本地 checkout。CLI 会检查它读取的每个 release，无论是通过 proxy 还是直接从 GitHub
（对于 GitHub，它会自行向 API 请求仓库和维护者的证明），包括 `mod plan` 和 `mod apply` 再次读取的已安装
release。目录按信任过滤；`tg mod list` 列出受信任的 mod
并接受 `--allow-untrusted` 和 `--trust=provenance|org|maintainer`。
仓库中的任何工作流都可以满足对该仓库的检查，因此信任只能证明是谁构建或
为归档背书，而不能证明该工作流或 mod 是安全的。
`tg mod attest <repository URL>` 生成个人证明：它通过 proxy 读取 release（因此 proxy 已将其
缓存），在浏览器中通过 Sigstore 的公共身份提供者登录（GitHub、Google 或 Microsoft；
`--oidc-provider=` 选择其一），获取该账户邮箱的短期 Fulcio 证书，签署关于该归档摘要的
`https://tinkerglass.org/attestation/vouch/v1` 声明，并在 Rekor 中记录。该 bundle
在上传时无需 token 即可发送到 proxy（`--url`，默认为公共 proxy）：proxy 接受能通过验证的 bundle。`--out` 也会
保存它，`--no-upload` 则只保存。当签名证书中的邮箱列在
`trusted_maintainers` 中时，验证会将其识别为维护者的证明。针对在线 Sigstore 服务的签名和登录尚未经过实践验证。
`tg mod attest` 也支持在 GitHub Actions 中登录：将 `SIGSTORE_ID_TOKEN`（或 `--identity-token`）设为该 job 针对 audience `sigstore`
（`id-token: write`）的 OIDC token 时，无需浏览器。Fulcio 随后将证书绑定到工作流（`job_workflow_ref`，其扩展中带有仓库和 ref），
且声明的 subject 是归档的 SHA-256。mod review 仓库的 `/attest` 评论会执行此操作，而
`trusted_maintainers` 中的 `tinkerglass-org/tinkerglass-mods` 会使这些 bundle 生效：只有由该仓库的
`.github/workflows/mod-attest.yml` 在 `main` 上签名的背书声明（证书的 Build Signer URI）才有效，因此请保护 `main` 上的该文件，因为任何能修改它的人都可以进行证明。这些 bundle 存在于 Rekor 和 proxy 中（上传的），而不是 GitHub 的证明存储中，因此不经过 proxy 直接从 GitHub 读取的客户端看不到它们。
proxy 按归档摘要缓存 GitHub 来源、SBOM 和其他证明 bundle 以供以后
验证，包括维护者账户为其发布的那些。它只检查结构和 subject 摘要；
见 [GitHub 证明](mod-proxy.md#证明)。
Web 详情页加载 release 的 bundle 并在浏览器中验证每个 bundle（`host/core/src/sigstore.ts`）：
DSSE 签名、Fulcio 证书链和 Rekor 签名条目时间戳，对照固定的
Sigstore public-good 信任根。构建来源以可读行显示。来自其他 Sigstore
实例的 bundle（例如 GitHub 自己用于私有仓库的）会显示为未验证。每个 bundle 还会显示它所保证的内容。
卡片的徽章计数是缓存的 bundle 数；“Trusted”或“Untrusted”标签是验证结果，
与安装使用的是同一个。

## Web 面板

Schema 3 mod 可以声明 `web: { "panel": "web/Panel.svelte" }`。`Panel.svelte` 是一个 Svelte
组件，接受 `client: PanelClient` prop（`import type { PanelClient } from
"#tg/panel"`）。对于打包的面板，添加 `web/index.html` 作为 Vite 入口点；其脚本
在 iframe 中调用来自 `#tg/panel` 的 `connectPanel()`，用 client 挂载组件，并
可从 `#tg/panel.css` 导入共享样式。

树内的 Network 和 Screen Cast 面板是旧式站点内嵌面板，不是独立
release 面板。它们使用 `web/LegacyPanel.svelte`，其 manifest 不声明
`web.panel`；没有这些内嵌面板的应用会显示通用设置。

使用以下命令构建并打包独立面板：

```sh
tg dev panel --dir=../tinkerglass-mod-my_mod
tg dev pack --dir=../tinkerglass-mod-my_mod --panel="$PWD/out/panels/my_mod"
```

client 公开 `manifest`、`asset(path)`、`status()`、`getConfig()`、
`setConfig(values)`、`readData(slot)`、`writeData(slot, bytes)`、`removeData(slot)`、`readFile(path)`、
`restart()`、`requestRestart()`、`launch(menuIndex, args)`（返回所启动应用的 `pid`）以及
`stream.open({ pid })/send/recv/close` 和 `capture.start({ fps, width, height })`。所有操作都是
异步的。`asset` 从已安装的 mod 读取面板文件和带有索引的 `assets/` 文件。
构建会展平源资产 glob，因此已安装资产请使用 `assets/<basename>`；
`restart()` 和 `requestRestart()` 请求 host 在重新加载眼镜 UI 前确认；
`requestRestart()` 被取消时返回 `false`。配置键、
数据槽和菜单项受 mod 的 manifest 限制；
数据和流负载有大小限制；面板一次只能有一个流，且只能连到自己的 mod。完成后
关闭 client。类型见 [panel.ts](../../device/sdk/panel.ts)。
任何面板都可以调用 `readFile(path)` 读取绝对设备路径，大小受平台 RAM
限制约束。这会在未经确认的情况下将设备文件暴露给面板代码；请仅安装你信任的面板。
`panelPaths.stockBackground` 指定原厂 JPEG 路径。
`getPreference(key)` 和 `setPreference(key, value)` 为每个 mod 分别存储小型浏览器本地首选项；
它们不存储在眼镜上。键包含 1–64 个 ASCII 字母、
数字、`_` 或 `-`；值最多 1024 个 UTF-16 码元，单个 mod 的序列化首选项最多
4096 个码元。
SDK 还从平台契约导出 `panelLimits.screencastRecordBytes` 和
`panelLimits.liveviewFirstFrameMs`，供 Screen Cast 面板使用。

新安装会将面板文件及其带索引的元数据一起存储在眼镜上。
应用从眼镜读取本地和远程 mod 的面板文件。
面板会替换通用设置和数据上传，并在可用时自动打开。
Mod 元数据使用与目录相同的卡片，位于分隔线上方，面板
或通用设置位于下方。
host 会应用应用的样式，并根据内容调整 iframe 大小，对之前
安装的面板也是如此。面板专用样式可以使用更具体的选择器覆盖应用的默认样式。
面板没有单独打开/关闭控件。离开 mod 标签页、重新加载、导航或断开连接时，
设备访问会关闭。没有存储面板的旧安装
需要重新安装；面板绝不会从 marketplace 下载。
对于本地 checkout 开发，将 checkout 放在 `./mods-external` 下并运行
`tg web`。Web 修改会重建面板并在沙箱 iframe 中重新加载，而无需
重新安装 mod。重新加载会重置面板状态并关闭其设备会话。client
受已安装 manifest 的范围限制。对于本地 checkout，通过 `asset()` 只能获得重建后的 `index.html`；
其他面板资产需要已安装的面板。安装 bundle
在预览之前会单独重建。
已安装面板在不透明源 iframe 中运行，没有直接的 WebUSB 访问权限，但**可以
访问网络**并使用所有面板操作。请只打开来自你信任的发布者的面板。

不透明源可能无法向浏览器请求屏幕捕获，因此 `capture.start()` 由应用来完成：
浏览器要求用户选择屏幕或窗口（从点击事件中调用），面板
以 `ReadableStream<VideoFrame>` 接收帧（最多两帧等待读取器，
最旧的先被丢弃；每个帧都要关闭）。面板永远得不到 `MediaStream`；一次只能运行一个捕获，
在 `stop()` 时结束（它在应用放开屏幕后返回，如果无法通知则 reject：
请再次调用）、用户停止共享时或面板关闭时结束。应用
在听到面板收到一帧之前只发送几帧。帧时间戳使用
应用页面的时钟：`timeOrigin` 是其 `performance.timeOrigin`，用于转换到面板的时钟。
没有 `capture` 的应用会使 `start()` 失败，并提示更新应用。

具有生成的 nanopb 代码的 mod 可以在 `build.protos` 中声明：

```json
{
  "proto": "schema.proto",
  "options": "bridge/nanopb.options",
  "out": "bridge/gen",
  "generated": ["schema.pb.h", "schema.pb.c"]
}
```

路径相对于 mod checkout。构建会检查每个生成文件的 schema
和选项哈希是否为最新。使用 `tg dev proto-mod --dir=<mod checkout>` 重新生成；它
需要与 `tg dev proto` 相同的 nanopb 生成器。

在通过 CLI 预览或应用持久安装之前，请先结束任何临时安装，这样预览才会包含底层持久 mod 集合
（`tg dev push --undo`，或重启）。在应用中，在临时安装运行期间进行的持久安装会基于
运行中的集合制定计划，并在审核中把“End the temporary install”列为其第一步；随后
安装会结束试用并安装审核过的计划。总览中的“End try”只执行第一步。

`tg mod fetch <URL>` 下载并
验证仓库的最新稳定 release，而不安装它，将其加入与 `tg mod proxy` 相同的
注册表和内容寻址缓存（默认 `$XDG_CACHE_HOME/tinkerglass/mods`，
若 XDG 未设置或为相对路径则为 `~/.cache/tinkerglass/mods`；
`--proxy-dir` 和 `--proxy-config` 选择其他缓存/配置）。凭据来自
环境变量。如果该缓存正在使用，请传入 `--mod-proxy=<url>` 改为通过其运行中的
proxy 获取。这会在那里注册该 mod。
Proxy 凭据来自其环境，而不是客户端。运行中的 proxy 必须支持
`POST /repos/<forge>/<path>/-/latest` 以进行最新 release 查询。

Web 应用列出其 proxy 已知的受信任 mod，并一次接受一个 GitHub 仓库 URL，包括
尚未列出的仓库。仓库必须具有 `tinkerglass-mod` 主题；否则 API、CLI 和应用
会说明如何添加。添加符合条件的仓库会获取其最新 release，并为每个 mod 选择其
唯一兼容且已验证的变体。当多个变体符合条件时，请在目录中选择一个。
不受信任 mod 的开发者设置同样适用于添加仓库。
`tg mod list` 刷新并列出本地 proxy 的目录，包括变体摘要；`--all` 包含已缓存的旧 release。
对于运行中的 proxy，使用 `--mod-proxy=<url>`，
或使用 `--proxy-dir` 和 `--proxy-config` 指定其他本地缓存和配置。用 `--sort=downloads` 或 `--sort=stars`
对列表排序。
proxy 获取并缓存每个 release；应用在使用前
会再次检查其身份和归档。目录支持元数据搜索、源、成熟度和信任过滤器，以及
按名称、下载数、star、证明或作者排序。下载数仅涵盖由
该 proxy 提供的归档，不包括 GitHub 或其他 proxy。缺少的 star 数会被省略。远程卡片链接到
仓库和列出的 release；选择 mod 的标题可查看其完整元数据和突出显示的 manifest。
在目录加载期间移除的条目会被省略并记录；刷新以加载当前目录。
目录按仓库分组缓存 release，并提供与已连接
固件和所选平台 SDK 兼容的未 yank 版本。没有连接眼镜时，公共目录显示受信任的未 yank 版本，且无法检查兼容性。
已安装的 release 以其已安装版本被选中；取消选择它们以在下一个计划中移除它们。
没有可见受信任 release 的已安装 mod 仍保持安装，但会被隐藏，直到启用不受信任 mod 设置。
卡片显示 marketplace 已知的、更新的兼容且未 yank 的 release。保留已安装版本或
为每个 mod 选择更新；预览会拒绝不兼容的依赖，而不是自动更新它们。
相同 tag 的变体通过其归档摘要识别。所选 tag 和摘要会为安装预览固定下来；mod 依赖和冲突在
准备计划时检查。proxy 在 release 被请求或显式宣告时缓存它们，而不是通过枚举
GitHub release。
远程详情 URL 将 release 标识为 `/mod/<host>/<owner>/<repo>/<tag>?mod=<id>&sha256=<digest>`；本地 checkout URL
使用 `/mod/local/<directory>`（对于 `mods/` 处的 checkout 使用 `/mod/local`）。已安装
mod 的详情要求眼镜在应用中保持连接。内置 proxy 仅支持 github.com；以 host 为键的
proxy API 以后可以添加其他适配器。
在本地开发服务器上，checkout 和远程 mod 共享目录。启用不受信任
mod 以选择 checkout；包含 checkout 的计划只能在重启前试用。
其他计划只使用本地 bundle 中的平台。
审核
显示最终的 mod 变更，并对实验性 mod 和第三方 release 或 ZIP 发出警告。
`tg web` 启动本地 proxy。静态站点默认使用 `https://api.tinkerglass.org`。
要使用其他 proxy，请向 `tg web --build` 传入 `--mod-proxy=<url>`，或在构建时
设置 `VITE_TG_MOD_PROXY`。相对 URL 会在站点的 base 路径下解析；站点必须将它们路由到
使用匹配的 `--prefix` 配置的 proxy。
信任 proxy 操作者：proxy 提供 release 身份和摘要，因此归档检查
可以检测损坏，但不能独立认证发布者。

Proxy 凭据配置在 proxy 服务器上，而不是浏览器中。proxy 没有
客户端认证：任何能访问它的人都可以宣告任意仓库路径、使用配置的 forge token 触发对带主题仓库的元数据查询和
获取，并列出或下载这些 token 可读取的任何已缓存私有 release。
请将启用了 token 的 proxy 放在受信任网络中；如果
私有 release 必须保持私有，请勿公开暴露它。见 [proxy 配置](mod-proxy.md#配置)。

`tg mod installed` 读取当前已安装集合，并显示每个 mod 的 release 来源和
摘要，或在未索引到 release 元数据时将其标记为旧版。完整但
被此 tinkerglass 的 schema 拒绝的元数据（为其他版本构建的 mod）会将 mod 标记为
*不兼容*：没有计划会保留它，包含相同 mod ID 的计划会替换它（来自其来源仓库的 `--updates`），
任何其他计划都会移除它并说明原因。与
索引不匹配的元数据（哈希、大小、文件）或不是 JSON 的元数据仍然报错。

在不改变眼镜的情况下预览完整的 marketplace 选择：

```sh
pnpm tg dev build --core-only
tg mod plan --bundle=out/tinkerglass-0.1.1.zip https://github.com/owner/tinkerglass-mod-my_mod
tg mod plan --bundle=out/tinkerglass-0.1.1.zip --remove=old_mod
tg mod plan --bundle=out/tinkerglass-0.1.1.zip --updates
tg mod plan --bundle=out/tinkerglass-0.1.1.zip ./tinkerglass-mod.zip
tg mod plan --bundle=out/tinkerglass-0.1.1.zip --updates --temporary
```

请将示例 bundle 名称替换为构建输出。URL 参数选择最新 release；
没有 URL 时，已安装的 mod 保持固定在其确切 release 上并按 tag 下载。
`--updates` 检查每个已安装的仓库来源 mod 的最新 release；它不能与 URL 或 ZIP 参数组合使用。
使用 proxy 时，更新会选择与目标固件和 SDK 兼容的未 yank 变体。
在已知固件时，如果已安装变体在同一 tag 上仍然符合条件且已验证，则保留它。
否则，更新会选择唯一通过归档 SDK 和证明检查的变体；如果多个通过，
或固件未知且多个兼容，请显式选择一个，而不是使用 `--updates`。
对于已缓存的 release，请向 `mod plan` 和 `mod apply` 传入一个仓库
URL 以及 `--mod-proxy=<url> --id=<id> --tag=<tag> --sha256=<digest>`，
或向 `mod fetch` 传入相同的选择标志。使用 `mod list --all` 查找已缓存变体。
如果仓库的最新 release 更改了 mod ID，更新会失败；请改为显式选择该仓库。
Web 应用也接受 ZIP 文件以及仓库 URL。ZIP mod 会被验证，其
解压后的设备文件、元数据和面板资产会安装到眼镜上。后续计划和
面板从眼镜读取这些文件；声明的截图也会保留以供后续计划使用。
不会推断自动更新来源。ZIP 可以包含
预发布版本。请检查 ZIP 的来源：其内容未经发布者认证。
如果 release
不可用或不兼容，预览会失败，而不会回退到旧版本。
每个旧版 mod 都必须显式
移除，或由仓库 URL 或 ZIP 替换。预览报告源变更、验证整个
选择，且从不安装它。要安装，使用相同参数运行 `mod apply`：它显示
计划并询问 `apply this plan? [y/N]`，然后安装它刚刚下载的 release。没有
终端（或使用 `--json`）时，除非提供 `--yes`（不询问直接安装）或 `mod plan` 打印的完整
`--confirm=<digest>`（仅当计划仍然完全是该计划时才安装），否则会拒绝。向两个命令都添加
`--temporary` 可在重启前试用该选择；临时安装不会武装开机启动。
已安装集合、平台、release、固件、开机启动状态或安装目标的变更
会使确认失效。
Web 应用为其预览下载 release，并
需要单独的确认点击。新的下载路径尚未在
硬件或真实私有仓库上验证。
预览显示 mod 作者声明的行为，而不是沙箱或已验证的权限列表；
设备原生 mod 代码以设备权限运行。

## 检查 N3 兼容性

Goggles N3（`zv300`，固件 `01.00.0900`）保持 SELinux enforcing 并使用扁平的 `/vendor`
布局：preload 库和可执行文件作为扁平 `/vendor/tg_*` 文件存在，数据位于
`/data/tinkerglass/current` 下，`/vendor` 不能添加目录，且 RAM 试用和 tinkerglass
USB 模式不可用。Schema 3 mod 只有在 `platforms` 列出 `zv300` 且其
范围覆盖该固件时才能安装，并且其代码必须遵守这些限制。

`tg dev check` 是静态兼容性检查器；它不需要眼镜、adb 或 NDK：

| 命令 | 作用 |
|---|---|
| `tg dev check [mod ...]` | 检查本目录树中的可选 mod（`mods/*`）对 N3 的兼容性 |
| `tg dev check --dir=<mod checkout>` | 检查独立 checkout：`mod.json` 及其 C/C++ 源码（跳过测试目录） |
| `tg dev check --release=<tinkerglass-mod.zip>` | 检查构建出的 release 归档：manifest 以及 ELF 架构、依赖、导出和嵌入的 SDK |
| `tg dev check --target=g3 ...` | 使用 G3 配置而非 N3（`--firmware=<version>` 覆盖其固件版本） |
| `tg dev check --strict ...` | 让警告也失败；为 CI 添加 `--json` |
| `tg dev check --list-rules` | 打印规则目录 |

它也是 [`host/core/src/mod/compat.ts`](../../host/core/src/mod/compat.ts) 中的一个库：
`checkModDir(dir, opts)`、`checkRelease(zip, opts)`、`checkManifest(manifest, opts)`、
`getCompatProfile("n3" | "g3")` 和 `COMPAT_RULES`。规则是 `COMPAT_RULES` 中的一个条目，具有
稳定的 `id`、`severity`、可选的 `targets` 和 `check(ctx)`，返回带有文件/行号（如果有）的问题。
`contract/device.json` 和 `contract/firmware.json` 仍然是配置所基于的路径、平台 ID 和安装布局的来源。

错误会使检查失败；警告仅在 `--strict` 时失败：

| 规则 | 严重性 | 检查内容 |
|---|---|---|
| `manifest.legacy` | warning | schema 2 manifest 而非 schema 3 的 `platforms`；旧版 `firmware` 列表遗漏目标固件 |
| `manifest.sdk` | error | manifest 的 `sdk` 范围不接受 bundle/应用 SDK |
| `manifest.platform-missing` | error | `platforms` 没有目标平台的条目（N3 上为 `zv300`） |
| `manifest.platform-range` | error | 目标平台的固件范围不包含目标固件 |
| `source.hardcoded-path` | error on N3, warning on G3 | 硬编码的 `/vendor/tinkerglass`、`/data/tinkerglass` 或 N3 扁平 `/vendor/tg_*` 路径，而非 `h->path()`、`$TG_RUN_ROOT`/`$TG_DATA_DIR`/`$TG_CONFIG_FILE` 或 `tgc_file_path()`/`tgc_exec_path()` |
| `n3.selinux-bypass` | error | `setenforce`、`/sys/fs/selinux`、`/dev/mem`、`devmem`、`runcon`、`setcon`（N3 保持 SELinux enforcing） |
| `n3.boot-trigger` | error | 引用 `/cache/upgrade_test` 或其保存的命令（原厂启动触发器；mod 不得触碰它） |
| `n3.vendor-write` | error | 对 `/vendor` 或 `/system` 的写入、目录/符号链接/链接/重命名/取消链接、挂载或重新标记调用 |
| `n3.data-exec` | warning | `exec*`/`system`/`popen`/`dlopen` 与运行/数据/文件路径同时出现；在 N3 上 `/data` 对 `dji_services` 不可执行 |
| `n3.usb-mode` | error | `/dev/usb-ffs`、`sys.usb.config` 或 `TG_USB_*`（N3 上无 tinkerglass USB 模式） |
| `n3.g3-symbol` | warning | 可能在 N3（`zv300`）上不存在的 `ZV902`/`zv902` 名称 |
| `artifact.missing` | error | `build` 中声明的 preload 或二进制文件在 release 中缺失 |
| `artifact.elf` | error | 不是有效的 64 位 AArch64 共享对象/PIE ELF |
| `artifact.elf-needed` | error | DT_NEEDED 超出 `libc.so`、`libdl.so`、`libm.so`、`liblog.so` |
| `artifact.elf-textrel` | error | 文本重定位（Android 的加载器会拒绝它们） |
| `artifact.preload-symbols` | error | preload 缺少导出的 `tg_mod_id`、`tg_mod_init` 或 `tg_mod_sdk_*` |
| `artifact.preload-id` | error | preload 中的 `TG_MOD` id 与 `mod.json` 不同 |
| `artifact.preload-sdk` | error | preload 使用比应用 SDK 更新或主版本不同的 SDK 构建 |
| `check.source-scan-skipped` | info | release 模式没有可扫描的源码；使用 `--dir` 检查源码规则 |

`--release` 检查已发布的归档；那里会跳过源码规则（并作为该 info 问题列出）。`checkModDir` 将格式错误的 manifest 报告为 `manifest.invalid`，`checkRelease` 将格式错误的归档/`release.json` 报告为 `release.invalid`。通过静态检查是一份清单，
不能替代在 N3 上试用该 mod：只有在 N3 上验证之后才声明 `zv300`。

## mod.json

```json
{
  "schema": 3,
  "id": "my_mod",                       // 2–32 chars, [a-z0-9_]; non-official mods: <owner>_<name>
  "name": "My Mod",
  "version": "1.0.0",
  "sdk": "^1.0.0",
  "summary": "One sentence for the install list.",
  "description": "Longer text for the details and the mods page.",
  "authors": [{ "name": "you", "email": "you@example.org",
                "github": "https://github.com/example", "website": "https://example.org" }],
  "license": "AGPL-3.0-or-later",
  "links": { "source": "…", "homepage": "…", "issues": "…",
             "companions": [{ "label": "PC app", "url": "…" }] },
  "platforms": { "zv902": "1.0.1600" },
  "requires": { "core.menu": "^1.0.0" }, "conflicts": {},
  "default": false,                     // preselected at install
  "maturity": "stable",
  "capabilities": ["what it does, in plain words"],
  "images": ["screenshots/menu.png", "screenshots/flight.webp"], // ordered screenshots
  "build": {
    "preload": { "src": ["*.c"], "libs": [], "cflags": [] },
    "bins": { "my_tool": { "src": ["tool/*.c"], "libs": ["m"], "use": ["ui"] } }
  },
  "assets": ["assets/*"],               // installed to mods/<id>/assets/
  "menu": [{ "label": "My Tool", "subtitle": "…", "icon": "assets/icon.rgba",
             "run": "my_tool", "args": ["-x"], "priority": 300,
             "kind": "app", "page_label": "Open" }],   // app | toggle (+ "state") | action | hidden;
                                           // page_label: the row's label on the mod's page (default: label)
  "config": { "enabled": { "type": "bool", "label": "On", "default": true },
              "tone": { "type": "enum", "label": "Tone", "default": "Soft", "options": ["Soft", "Bright"], "live": true },
              "speed": { "type": "int", "label": "Speed", "default": 3, "min": 1, "max": 10, "step": 1 },
              "style": { "type": "enum", "label": "Style", "default": "Calm", "options": ["Calm", "Lively"] } },
  "data": { "image": { "label": "Picture", "accept": "image/*", "file": "pic.jpg", "max_kb": 2048 } },
  "home": { "glyph": "settings", "idle": "Off", "card": true, "footer": "Mine" },  // see Home below
  "web": { "panel": "web/Panel.svelte" }
}
```

- `images` 是可选的、有序的唯一截图路径列表，相对于 mod 目录。
  支持的格式：AVIF、GIF、JPEG、PNG、SVG 和 WebP。独立 release ZIP
  将每个文件放在 `images/<path>` 下。
- 作者有必需的 `name`，以及可选的 `email`、`github`、`x`、`mastodon`、`website`
  和 `discord`。社交字段是 HTTP(S) URL。Schema-3 读取器也接受旧版作者
  字符串。
- Schema 3 要求非空的 `platforms` 对象，并拒绝旧的 `firmware` 字段。
  每个键是 DJI 内部平台 ID（Goggles 3 为 `zv902`）；其值是该平台支持的官方固件版本的 SemVer 范围，
  与 `requires` 和 `conflicts` 类似（`"1.0.1600"`、`">=1.0.1600 <2.0.0"`）。固件版本比较时忽略前导
  零（`01.00.1600` 即 `1.0.1600`）。除非列出了该平台
  且其范围匹配，否则安装会被阻止；未知固件版本也会阻止安装。离线
  预览会警告兼容性未检查。
  平台匹配使用已连接设备的平台，通过 DUML 握手 `id=` 或
  Android `ro.product.device`/`ro.product.name` 属性检测；离线预览和没有设备的 host 会
  回退到构建目标（`TG_PLATFORM`，默认是 `contract/device.json` 的 `platform`）。
  Schema 2 保留其可选的 `firmware` 数组和仅警告的行为。
- `maturity` 为 `stable`（默认）、`alpha`、`beta` 或 `eol`。Beta mod 默认被包含并显示，
  带有警告标签；开发者模式仅控制 alpha mod：Web 应用
  只有在开启它时才列出并提供它们（marketplace 和内置 mod），但
  已安装的 mod 除外，并且对于以 alpha 安装的 mod，其仓库的其他 alpha release 也会显示。生命周期结束的
  mod 默认不被选中，并会触发警告。
  Schema 3 拒绝 `experimental`；将 `true` 替换为 `maturity: "alpha"`，将 `false` 替换为
  `maturity: "stable"`。Schema 2 保留 `experimental`。
- `int` 设置在眼镜上和应用中都是滑块（`min`、`max`、`step`，可选的
  `unit`，如 `"%"`）。
- 一个 mod 最多有 32 个设置，其中最多 6 个 `string`（`contract/device.json` 的 `limits`
  `settings_fields` 和 `settings_strings`：其眼镜页面可容纳的数量）；验证会拒绝更多。
- 整个 `mod.json` 作为紧凑 JSON 最多 12 KiB（`limits.mod_manifest_max`）：安装
  会将其保留在眼镜上，客户端在一次控制链路应答（`get_manifest`）中完整获取它。
- `string` 设置在应用中是文本字段；眼镜没有键盘，因此 mod 的页面会在页面底部
  以只读方式在“Set in the web app”下列出它们（`secret` 项仅显示已设置、未设置或默认值）；
  使用 `"secret": true`（密码）时，应用的字段是密码字段，且 `tg config` 会隐藏
  该值，除非使用 `--show-secrets`。这只是遮蔽它：配置文件以明文保存它，
  权限 0644，眼镜上的任何进程（以及通过 ADB）都可读取。
- `"when": { "mode": "hotspot", "hotspot_5g": [true] }` 仅在（眼镜上和应用表单中）
  同一 mod 的每个指定设置当前等于该值或所列值之一时显示该设置
  （按当前编辑值）。它最多可指定四个其他 `bool`、`enum` 或 `int` 设置；值
  的类型与它们相同。隐藏的设置保留其值。
- `tg config <id> key=value` 在写入任何内容之前，会依据已安装版本的 schema 检查每个值：
  `bool` 接受 `1`、`true`、`on`、`0`、`false` 或 `off`；`enum` 必须是其某个选项的精确值；
  `int` 是 `min`..`max` 范围内按其 `step` 的整数；`string` 最多 95 字节
  （眼镜会将换行变为空格），更长的值会在写入任何内容之前使整个变更失败。未知键或任何错误值
  都会拒绝整个变更（`--json`：`refused` 列出每个拒绝项及允许的值；对于 `network`，
  还有 mod 自身检查最先拒绝的内容）。这些是
  `cfg_get` 的规则，区别在于它原本会替换为默认值或调整到范围内的值会被
  拒绝，且 `cfg_get` 不强制执行 `step`。当无法读取已安装设置文件时，
  只有眼镜自身的检查生效：它们拒绝未知键，并按 `cfg_get` 的方式存储其余内容。
- `config` 键会以 `key=value` 形式写入 `/data/tinkerglass/config/<id>.conf`（`bool` →
  `1`/`0`），仅包含有人设置过的键。用 `host->cfg_get()` 读取它们（或 `host->cfg_get_many()`
  以原子方式从同一配置修订中读取多个键）：它返回根据你的 `config` 检查过的存储值
  （未知选项或错误数字给出默认值，数字保持在范围内）或默认值，因此 mod 无需
  自带默认值或回退逻辑。它每次都会读取文件：在使用值时调用它。设置属于眼镜（见 architecture.md）：
  控制台在眼镜上渲染此 schema；Web 应用也将其显示为表单。在眼镜上，
  `"live": true` 会立即保存字段；其他字段等待 Back 或 Apply。只有更改过的
  非 live 设置需要重新加载 UI。导出 `void tg_mod_changed(int what)` 以接收变更通知：
  加载器会调用它（在其 watcher 线程上，变更后几百毫秒），新设置使用
  `TG_CHANGED_CONFIG`， gdy 数据文件夹中的文件被添加、替换或删除时使用 `TG_CHANGED_DATA`
  （Sounds 和 Background mod 会这样做）。时间戳在
  `tg_mod_init` 之前采集，因此启动期间所做的更改不会遗漏；在 `tg_mod_init` 期间写入自己的配置或
  数据文件夹的 mod 因此会在启动后立即收到一次 `tg_mod_changed` 调用。
- 具有 `"use": ["ui"]` 的程序获得 UI 工具包（`device/lib/ui/tg_ui.h`）：它在打开期间拥有
  屏幕和按钮，绘制到画布中，并按名称获取按键。在 PC 上预览其
  屏幕：使用 `-DTG_HOST` 构建它（见 `device/core/settings/test`），用
  `TG_UI_KEYS=OK,DOWN,…` 和 `TG_UI_DUMP=/tmp/f-%02d.ppm` 运行。`tg_ui_set_palette()` 替换
  16 角色 `tg_palette`（`device/sdk/tg_palette.h`），`tg_ui_load_palette()` 从
  `<run>/ui/palette`（`tg_palette_file`）实时同步它，以便控制台和其他 `tg_ui` 应用跟随主题 mod。
  `tg_ui_open_canvas()` 只提供字体和画布，没有屏幕也没有按钮：用于
  程序自己发布的画面，例如叠加卡片（`tg_popup.h` 将帧放在
  `$TG_RUN_ROOT/display/overlay`，在其持有 `display/overlay.lock` 时显示）。
  主题也可以更改形状：`tg_ui_set_style()` 接受 `tg_style`（圆角半径、斜边、
  标题后的色带、复选框、轨道条、半透明卡片上对话框的颜色），而版本 2 的调色板文件
  （`tg_style_file`）在调色板之后携带一个。颜色具有不透明度：弹窗通过半透明卡片显示眼镜的 UI，
  全屏应用则将其绘制为实色。
- 用于 `use` 的其他 SDK 库：`nanopb`（protobuf 运行时）。`use` 用于程序
  （`build.bins`）；preload 不能使用它。
- 到 host 客户端的字节流：`device/sdk/tg_stream.h`。mod 使用
  `tg_stream_listen("<id>")`（在 `run/<id>/stream.sock` 上）监听，并用
  `tg_stream_accept()` 接受每个流；客户端在其连接上通过 `StreamOpen` 打开它（面板使用
  `stream.open({ pid })`，pid 来自 `launch()` 的返回值，因此只有该实例会应答）。请及时读取到达的数据：停止读取的 mod 会丢失该流。
- `data` 槽在应用中显示为上传，并落在 `/data/tinkerglass/data/<id>/<file>`。
- More 菜单（在 Goggles N3 上它没有该菜单，因此是主菜单）只显示核心条目（tinkerglass，以及 preload 通过
  菜单服务添加的条目）。控制台的 Mods 列表为每个有页面的 mod 显示一行，按名称排序；该行只打开页面（mod 的
  开关在那里显示其状态，但只能在页面上更改）。页面按 `priority` 排序（越小越靠上）以 mod 的 `menu` 条目开始，
  然后是其状态卡片（如果有 `page` 块，见下文）、其设置和
  其字符串。`kind` 说明条目的行所执行的操作：
  `app`（默认）是带 `›` 的行，启动程序并关闭控制台（程序
  显示自己的屏幕）；`toggle` 是启动程序并保持的开关，当 run-root 文件 `state`
  （例如 `my_mod/tool.pid`，仅 pid，或来自 `tg_status_self` 的 `pid=` 与 `start=` 行）中的 pid 存活时为开。
  两个方向都以相同的 `args` 运行同一个程序：它自行读取 `state`，在开启时停止
  正在运行的那个，否则启动，并相应地写入或移除 `state`（开关
  跟随 `state`，而不是按键）；
  `action` 是启动程序的按钮；`hidden` 不列出（用于来自
  `tg` 或应用的启动请求）。
- 菜单条目使用 fork/exec 启动 `mods/<id>/bin/<run>`（无 shell），在它们自己的会话中，
  不带 `LD_PRELOAD`，设置 `TG_MOD_ID`、`TG_RUN_DIR`、`TG_DATA_DIR`、`TG_CURRENT_DIR`、`TG_CONFIG_FILE` 和
  `TG_RUN_ROOT`，以及 `TG_LAUNCHED_BY`：在眼镜上按下时为 `menu`（More
  菜单中的点击，或控制台中 mod 页面上的一行），其他启动请求（`tg dev open`、
  控制链路的 launch、`tgd`）为 `request`，因此应用可以区分眼镜上的按下与 host 的启动。

## mod 自己的契约

平台契约（`contract/device.json`，生成到 `tg_contract.h`）命名 tgd、
加载器和核心模块使用的内容。仅你的 mod 使用的值（其文件名、超时、仅由它触碰的原厂路径）放在
`mod.json` 旁的 `contract.json` 中，作为命名值的块
（[schema](../../contract/mod-contract.schema.json)）：

```json
{
  "my_mod": { "state": "my_mod.state", "poll_ms": 250 },
  "limit": { "my_mod_frames": [1, 2, 4] }
}
```

`tg dev build` 会据此在 mod 目录中生成 `gen/tg_<id>_contract.h`，每个值一个
`#define TG_<BLOCK>_<KEY>`（数组还会获得 `_COUNT`），并将 `gen/` 添加到 mod 的 preload 和程序的 include
路径；`#include "tg_<id>_contract.h"`。如果某个名称已被平台头文件
定义，则报错，因此 mod 不能遮蔽平台值。提交生成的头部
（CI 会检查它是最新的）；构建默认包含 beta mod，除非
给定 `--experimental` 或 `--only=<id>`，否则省略 alpha mod。构建的依赖闭包仍然可以包含被包含 mod 所需的 alpha
mod（[`modsForBuild`](../../host/cli/src/build.ts)）。TypeScript 导入
该 JSON。以 `$` 开头的键是注释，字符串必须是可打印 ASCII。其他 mod 的
值不属于你：与其他 mod 通信的
mod 会将接口的少数值复制到自己的契约中，并在 `requires` 中固定另一个 mod 的
版本。

## Home

tinkerglass 控制台（core.settings）从 More → tinkerglass（Goggles N3：主菜单中的 tinkerglass）打开，或在主界面
将摇杆向左推时打开（DJI 的任何内容都未打开时；core.display 的 `console_key` 设置会关闭
它），位于分类栏上：首次使用时为 Home，之后为上次的分类。Home 显示状态卡片、声明了 `home` 的 mod 的行、设备
和查看器（如果存在）以及最近的错误。在卡片或行上按 OK 会执行 mod 页面会做的操作：
切换 mod 的 `menu` 条目中的第一个 `toggle`，否则启动第一个非隐藏条目。没有这些的 mod
有一个只读卡片。无需为其声明任何额外内容。在错误上按 OK 会在 Logs 中打开其行。分类栏有 LIVE 页脚，Logs 为每个日志提供一个来源药丸。
core.display 按 DJI 自己的读数绘制药丸。这些都不认识 mod 的名称：mod
通过在 `home` 中声明并写入状态文件来获得每个部分。限制（`cards`、`mods`、
`devices`、`errors`、`footer`、`logs`、`sources`、`pills`、`peers`）和 glyph 名称在
`contract/device.json` 的 `home` 中。

```json
"home": {
  "order": 10,                 // 在 Home、页脚和药丸中的位置；越小越靠前（默认 500）
  "glyph": "display",          // signal router wifi cast display picture person devices fault settings
  "status": "status",          // mod 写入 run/<id>/ 中的文件（默认 "status"）
  "idle": "Off",               // 没有实时状态时的读数
  "hint": "Switch it on",      // 其下方的行
  "card": true,                // Home 顶部的卡片
  "footer": "Mine",            // 分类栏 LIVE 页脚中的一行，使用此标签
  "pills": ["display", "person"],            // 按 DJI 读数显示的药丸；空闲时这些 glyph 为灰色
  "logs": [{ "label": "Mine", "file": "my_tool.log" }]   // run/<id>/ 中供 Logs 屏幕使用的文件
}
```

没有 `home` 的 mod 没有 Home 行。行的标签是第一个非隐藏的菜单条目
（否则是 mod 的名称）。一个 mod 只显示一次：前 `cards` 个具有 `card` 的 mod
在顶部获得卡片而没有行；其他（包括未放下的卡片）是 STATUS 行，超过 `mods` 的行
折叠为“N more mods”。

仅当 mod 在 `home` 旁通过 `page` 块请求时，控制台中 mod 的页面才会作为卡片显示相同的读数
（状态说明其开关失败原因
的 mod 希望在那里显示；页面仅有设置的 mod 则不需要）：

```json
"page": {
  "status": true,              // 页面上的状态卡片；需要 `home`，其状态文件为其提供数据
  "idle": "Off",               // 没有实时状态时的读数（默认：home 的 idle）
  "hint": "Switch it on"       // 其下方的行（默认：home 的 hint）
}
```

状态文件是 `key=value` 行，整体写入（[device/sdk/tg_status.h](../../device/sdk/tg_status.h)：
`tg_status_store` 将临时文件重命名覆盖它），且仅在变化时写入，因为 `run/` 位于
闪存。core.settings 和 core.display 只读取它：

| 键 | |
|---|---|
| `pid`, `start` | 写入者；只有该进程存活时文件才有效（`start`：其 `/proc/<pid>/stat` 的第 22 个字段，用于防止 pid 复用）。没有 `pid` 时，它会一直有效直到被移除，包括后续会话（`run/` 位于闪存且没有东西清理它）。以 `tg_status_self` 的行开始该文件：如果仅有 `pid`，崩溃或断电后获得相同 pid 的后续进程会使其复活 |
| `tone` | `grey`、`green`、`amber`、`red` 或 `blue`：圆点、卡片、页脚 |
| `value`, `detail` | 读数和其下方的行（卡片；行显示为 `value · detail`） |
| `short` | 页脚中的词 |
| `tag`, `glyph`, `level` | 卡片的标签、替代已声明值的 glyph、信号 glyph 的条形数（0 到 4） |
| `pill` | `<glyph> <tone> <count or -> [<level>]`，每个已声明药丸一行，按顺序 |
| `device`, `viewer` | `<address>\t<name>`：mod 运行网络中的设备、正在观看的人（随后 `<name>` 说明方式，例如 `50 fps`）；相同地址的行会合并 |

日志文件是普通行（`<number> <text>` 会去掉数字）或 tinkerglass.log 的格式；
包含 "error"、"fail"、"cannot" 或 "refus" 的行计为错误，包含 "warn"、"weak"、"stale" 或 "retry"
的行计为警告。[mods/template](../../mods/template) 声明一行并从原厂
UI 写入其状态；mods/pcdisplay 在其 bridge 服务 PC 时写入一行。host 测试
`device/core/settings/test` 使用仅通过声明就在 Home 上的伪造 mod 运行控制台。

## dji_glasses 内的代码

```c
#include "tg.h"
TG_MOD("my_mod");

__attribute__((visibility("default"))) int tg_mod_init(const tg_host *h) {   /* called once, in preload order */
    char v[8] = "";
    h->cfg_get(NULL, "enabled", v, sizeof v);     /* the default when it is not set */
    int on = v[0] == '1';
    TG_LOG(h, TG_INFO, "ready, enabled=%d", on);
    const tg_menu_api *menu = h->service_get(TG_SERVICE_MENU, TG_MENU_VERSION);
    /* menu->add(&(tg_menu_item){ ... .on_select = fn }) */
    return 0;                                  /* < 0: counts as failed, start unhealthy */
}
```

规则：

- 一切都发生在 `tg_mod_init` 中；没有构造函数（它们的顺序未定义）。
- 使用 `__attribute__((visibility("default")))` 导出 `tg_mod_init`（以及你定义的 `tg_mod_changed`）：
  库以 `-fvisibility=hidden` 编译。
  `TG_MOD` 导出自己的符号。`tg dev build` 会拒绝动态符号表中没有 `tg_mod_init`
  或 `TG_MOD` 符号的库。
- 钩子在 UI 的线程上运行：不能有阻塞 I/O、不能 sleep、不能获取 UI 可能持有的锁。
- 插入的函数（`open`、`ioctl` 等）也必须在从未调用 `tg_mod_init` 的进程中工作：
  `dji_glasses` 的子进程继承 `LD_PRELOAD`。请延迟解析真实函数。
- 插入 libc 函数的 mod 使用 `"cflags": ["-U_FORTIFY_SOURCE"]` 构建。
- 路径来自 `h->path()`；绝不要硬编码设备路径。
- 使用 `TG_LOG` 记录日志；日志是共享的、限速的，并在应用中显示。

服务：`menu`（`tg_menu_api`：使用回调添加/移除条目）和 `display`
（`tg_display_api`：帧计数、GUI 平面、GUI 是否隐藏）。在视频平面上显示自己
画面的应用获取 GUI 租约：创建文件
`$TG_RUN_ROOT/display/gui_hide` 并执行 `flock(LOCK_EX)`，在显示期间保持锁定（见 PC Display bridge）。
其单行为 `<pid> [alpha=N] [keys=C,C...]`，变化时就地重写（相同长度）：

- `alpha=0`（默认）：UI 被隐藏且不接收按键；应用自行读取按键。
- `alpha` 为 1–254：UI 以该不透明度作为整个图层显示在应用的画面上。
  `alpha=255` 按原厂 UI 的绘制方式显示它：不透明控件，应用画面透过其
  透明部分显示。两种情况下其主画面都被抑制，且它获得按键，但在其不忙时
  除外 `keys`（Linux 键码，例如 28 为 OK，158 为 Back）。
  `display/ui_busy` 在 UI 显示需要其按键的内容（其菜单、面板、快捷栏、对话框）时存在；
  此时应用也忽略其按键。

`display/gui_hidden` 用于确认：租约应用后出现，并读取为 `alpha=N`。

## 共享硬件：hub

只有一个用户的硬件属于 hub（`core.hub`，tgd 在每个会话中运行的核心进程），
而不属于 mod。程序通过
[`device/sdk/tg_hub.h`](../../device/sdk/tg_hub.h) 作为客户端使用它（仅头文件；包含它，如果使用
`tg_hub_imu_ypr` 则链接 `-lm`）。目前只有一个 topic，即头部 IMU（`TG_HUB_TOPIC_IMU`）：
MCU 以 100 Hz 输出的单位四元数姿态，不需要无人机。

```c
#include "tg_hub.h"

tg_hub_welcome w;
int st, fd = tg_hub_open("my_mod", &w, &st);        /* $TG_RUN_ROOT/hub/hub.sock, HELLO */
if (fd < 0) { /* tg_hub_strerror(st): no session, other protocol version, too many clients */ }
tg_hub_subscribe(fd, TG_HUB_TOPIC_IMU);              /* the first subscriber starts the MCU */
tg_hub_msg m;
while (running && tg_hub_recv(fd, &m, 100) >= 0) {  /* 1 = message, 0 = timeout, -1 = hub gone */
    if (m.hdr.type == TG_HUB_SAMPLE && m.hdr.topic == TG_HUB_TOPIC_IMU) {
        float yaw, pitch, roll;                      /* degrees: + right, + up, + right ear down */
        tg_hub_imu_ypr(&m.u.imu, &yaw, &pitch, &roll);
    } else if (m.hdr.type == TG_HUB_EVENT) { /* unavailable now / provider failed: it retries */ }
}
tg_hub_close(fd);                                    /* unsubscribes; the last one stops the MCU */
```

规则：

- 只在需要数据时订阅，并持续读取：hub 从不等待客户端；
  未及时读取的内容会为你丢弃（`m.hdr.seq` 中的间隔表示丢弃了多少）。
- 关闭 socket（包括崩溃）会取消订阅。绝不要自行切换 MCU 流：
  hub 拥有它，并在每条退出路径上停止它（docs/architecture.md）。
- `tg_hub_recv` 返回 `-1` 表示 hub 已离开（它由 `tgd` 重启）：一秒后
  重新打开。每个线程一个连接。
- Yaw 会漂移且没有固定零点：请相对你选择的时刻使用它。Pitch 和 roll 以重力为参考。
- 从 ADB shell（`su`）启动的客户端可以到达 hub 的 socket：会话以 permissive 运行。
- 手动恢复：`tinkerglass_hub -Z` 发送 MCU 停止，除非有 hub 正在运行（`-f` 强制发送）。

新的提供者（屏幕授权、按钮）作为 `core.hub` 的一部分通过本仓库引入（`device/core/hub/hub.h`）；
它们的 topic 将出现在 `tg_hub.h` 中。

## 测试

```sh
pnpm tg dev build --only=my_mod      # compile, ELF dependency check, size budget
pnpm tg dev check my_mod             # static N3 compatibility check (manifest, source, built ELF with --release)
pnpm tg dev push my_mod              # RAM install on G3 (ask before running on someone's goggles; N3 has no RAM try)
tg logs -f --mod=my_mod
```
