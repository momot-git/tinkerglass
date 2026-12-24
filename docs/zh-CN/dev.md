[English](../dev.md) | [简体中文](dev.md)

# 开发

## 环境准备

| 工具 | 用途 |
|---|---|
| Node ≥ 24 与 pnpm | host 代码、Web 应用、`tg`（执行一次 `pnpm install`） |
| Android NDK r25+ | 仅用于编译在眼镜上运行的代码（`ANDROID_NDK_HOME`，或最新的 `~/Android/Sdk/ndk/*`；Windows：`%LOCALAPPDATA%\Android\Sdk\ndk\<version>`，从 developer.android.com 下载的 zip 可直接解压）。没有它时，`tg web`、`tg dev push --pr=<n>` 以及读取眼镜的命令（`tg status`、`config`、`network`、`logs`、`doctor`）会使用 CI 构建的 bundle（对于读取命令和 `tg web`：使用当前 commit 的 bundle，因此必须先完成 CI 推送；每个 commit 下载一次到 `out/cache/ci`），或使用 `--bundle=<zip>` |
| adb（platform-tools） | 从 CLI 与眼镜通信 |
| gh | `--pr=<n>`；在没有 NDK 时使用 `tg web` 和读取命令 |
| Linux 上的 C 编译器，或 Docker/Podman | C 代码的 host 测试（`tgd`、hub、link、核心模块、bridge）：`tg dev test` 在 Linux 且装有 C 编译器时原生运行它们，否则在容器中运行（`host/dev/Dockerfile`）；两者都没有时这些测试会被报告为跳过 |

`tg` 是 CLI，有两种形态。在 checkout 中，`pnpm tg <command>` 运行本目录树中的副本（`bin/tg.js`，使用 `tsx` 运行 TypeScript）。
在其他位置，`npm i -g tinkerglass` 安装已发布的包（或使用 `npx tinkerglass <command>` 运行一次）；它只需要
Node ≥ 24，以及用于眼镜的 `adb`。文档中两者都写作 `tg`，仅能在 checkout 中工作的示例写作 `pnpm tg`。
用 `npm i -g tinkerglass@latest` 更新已安装的副本。
（较新的 npm 版本会将 `usb` 的安装脚本列为不被允许；这没有影响：`usb` 为常见平台提供了预编译二进制文件。）

该包是将 CLI 编译成的单个文件（`dist/tg.js`），旁边附带其版本的站点（`site/`，内嵌该版本的设备 bundle）：`tg install` 安装它携带的 bundle，`tg web` 在 `localhost:5199` 上提供站点（`--port=<n>`），
因此 `tg` 永远不需要下载匹配的 bundle。它没有源码、devDependencies 或 git 历史，所以 `tg web --build|--bundle|--base|--local-proxy`、
`tg dev build|pack|panel|proto|proto-mod|schema|test` 以及带指定 mod 或仓库 URL 的 `tg dev push` 或 `tg install` 会拒绝执行并提示需要 checkout。不带参数的 `tg dev push` 会尝试它携带的 bundle 并在 RAM 中运行；`--bundle=<zip>`、`--pr=<n>` 和 `--undo` 同样可用。`--pr=<n>`（install、push、web）使用 `gh` 下载 CI 构建，仓库为
`tinkerglass-org/tinkerglass`，除非 `--repo=owner/name` 另行指定。

`tg doctor` 会说明缺少什么（并在连接时检查眼镜）。没有 NDK 时你仍可开发 Web 应用：`tg web`
会下载 CI 为当前 commit 构建的 bundle。

### Nix

`nix develop` 提供 Node、pnpm、adb、gh、Git、protobuf 生成器，以及（在
x86_64 Linux 和 macOS 上）Android NDK r27。该 flake 接受 Google 的 Android SDK 许可证，
并为 NDK 启用 unfree 包。使用 `tg` 前请先在 shell 中运行 `pnpm install`。在 aarch64 Linux 上，shell 不提供 NDK：如果可用请单独安装，或使用 CI bundle。完整的原生 C 测试仍需要 Linux；
在 macOS 上，`tg dev test` 需要单独安装的 Docker 或 Podman 运行时。

在 x86_64 Linux 和 macOS 上，`nix build`（或 `nix build .#bundle`）构建发布用的
设备 ZIP；`nix build .#site` 构建内嵌该 ZIP 的静态站点。站点
使用默认的根 base 路径，与 `tg web --build` 相同。开发 shell 中的 CLI 从 checkout 运行，因为其开发命令会写入工作树。

Linux 上，浏览器和 adb 的 USB 访问（`/etc/udev/rules.d/51-dji-goggles.rules`，然后
`sudo udevadm control --reload` 并重新插拔）：

```
SUBSYSTEM=="usb", ATTR{idVendor}=="2ca3", MODE="0660", TAG+="uaccess"
```

Windows：`tg`（`npm i -g tinkerglass`，或在 checkout 中使用 `pnpm tg …`）工作方式相同；构建、设备命令和 `tg web` 都可运行。`pnpm test` 也可以在这里运行，但会跳过（并说明）所有为 host 编译 C 的测试：那些需要 C 编译器，且大多还需要 Linux。`tg dev test` 会在容器中运行它们（Docker Desktop 或 Podman）；不需要其他任何东西（无需配置 WSL，也无需本地 gcc）。

浏览器和 `tg adb`（通过 `usb` 包，即 libusb）只有在 Windows 将 DUML 接口（interface 4）绑定到 **WinUSB** 时才能打开它。DJI Assistant 改为给接口 3–7 安装
libusb-win32（`libusb0`）；libusb 无法打开它，此时眼镜看起来就像不存在。`tg doctor` 会显示驱动（`usb driver`），`tg adb` 会指出驱动名称。要切换：打开
[Zadig](https://zadig.akeo.ie)，Options → List All Devices，选择 **BULK Interface (Interface 4)**
（USB ID `2CA3 0020 04`；五个 DJI bulk 接口名称相同，只有编号不同），
选择 WinUSB，Replace Driver，然后重新插拔。只有该接口会改变；要撤销，设备管理器 → 该接口 → 驱动程序 → 回退驱动程序（或卸载它并重新插拔）。DJI Assistant 可能希望恢复它自己在该接口上的驱动。

启用 ADB 后，眼镜会以 `acm,adb` 重新出现，Windows 10/11 会按类别将 ADB 接口（`ff/42/01`）绑定到它自带的 `winusb.inf`：无需第二步驱动操作。WinUSB 同一时间只允许一个程序打开一个接口：当某个 `adb` 服务器占用时，浏览器无法使用 ADB（`adb kill-server`），反之亦然。

## 命令

`tg --help` 显示顶层命令以及 `dev` 和 `mod` 命令组（`tg dev --help`、
`tg mod --help` 列出各自的命令）。`tg <command> --help` 显示命令的参数和选项，例如 `tg dev proto --help` 或 `tg mod proxy --help`。

用于开发 tinkerglass 本身的命令（构建本目录树、在 RAM 中试用、驱动眼镜、测试）归在 `tg dev` 下（`tg dev build`、`tg dev push` 等）。

### 调用与输出

- 使用 `tg <command> [arguments] [options]`：选项放在命令之后，而不是之前（`tg status --serial=S`，不是 `tg --serial=S status`）。带值选项接受 `--name=value` 或 `--name value`；开关不带值，例如 `--experimental`。`--json` 可以放在命令前或命令后（对于 `tg dev shell`，放在远程命令前）。
  未知选项或缺少值会报错（退出码 `1`），未知命令的退出码为 `2`。
  `--serial` 默认为 `$ANDROID_SERIAL`。
- 对于以 `-` 开头的位置参数，前面使用 `--`，例如
  `tg dev shell -- echo --help`（`tg dev shell ls -la` 不需要：shell 的命令从其第一个参数开始）。
- 每条命令都接受 `--json` 以输出机器可读结果。大多数命令输出一个 JSON
  对象；`logs -f` 为每条新日志行输出一个对象。`screencast --stdout` 将 stdout 保留给视频流，并将诊断信息写入 stderr。
- 退出码 `0` 表示成功；非零表示命令或运行时失败。未知命令返回 `2`。

| 命令 | 作用 |
|---|---|
| `tg dev build [--only=a,b] [--experimental] [--no-cache] [--platform=<id>]` | 编译所有内容，写出 `out/tinkerglass-<version>.zip`（先根据 `contract/` 重新生成 `device/sdk/tg_contract.h`，并根据每个 mod 的 `contract.json` 生成其 `gen/tg_<id>_contract.h`）。源码并行编译；每个目标文件保存在 `out/cache/obj` 中，并在工具链与编译器读取的每个文件都未改变时复用（新出现的头文件如果遮蔽了已使用的头文件，不会被发现）。受跟踪的 alpha mod 需要 `--experimental` 或 `--only`；本地 checkout 无论成熟度如何都会包含。`--no-cache` 不使用缓存编译所有内容（发布和已验证构建）。`--platform=<id>` 为其他 DJI 平台构建（`TG_PLATFORM`）：生成的契约带有 `TG_PLATFORM` 和该平台的 SELinux 地址，按平台区分的 mod 契约值也采用该平台的值 |
| `tg dev build --core-only` | 构建仅平台 bundle 以供 marketplace 组合，排除本地 mod |
| `tg web [--bundle=zip[,zip]\|--platform=<id,...>] [--build] [--base=/x] [--experimental]` | 使用工作树的 bundle 启动应用（或构建静态站点）；alpha mod 需要在应用中开启开发者模式才能看到；使用 NDK 构建时会包含本地 checkout |
| `tg web --local-proxy [--proxy-port=8787] [--proxy-dir=<dir>] [--proxy-config=<file>]` | 开发服务器还会运行本地 [mod proxy](mod-proxy.md) 并让应用指向它；否则应用从 `contract/mod-proxy.json` 获取公共 proxy，或使用环境变量中的 `VITE_TG_MOD_PROXY`。直接运行 vite 时：使用 `TG_MOD_PROXY_LOCAL=1` 以及 `TG_MOD_PROXY_PORT`、`TG_MOD_PROXY_DIR`、`TG_MOD_PROXY_CONFIG` |
| `tg dev check [mod ...] [--dir=<checkout>] [--release=<zip>] [--target=n3\|g3] [--strict] [--list-rules]` | mod 的静态兼容性检查（默认 N3）：manifest 平台/SDK 范围、N3 源码风险以及构建出的 ELF 架构/依赖/导出/SDK；无需眼镜、adb 或 NDK；出错时退出码 1（`--strict` 时警告也视为出错），`--json` 供 CI 使用 |
| `tg dev proto-mod --dir=<checkout>` | 重新生成独立 mod 的 `build.protos` 所声明的 nanopb 代码 |
| `tg web --pr=<n>` | 在 `localhost:2xxxx` 上提供 CI 为拉取请求 n 构建的站点（使用独立 origin）；PR 站点使用仅核心 bundle |
| `tg adb [--scan] [--accept-unknown-device]` | 打开 USB 上的 ADB（仅使用固件已知的命令；`--scan` 也会尝试未知命令）。它不改变 SELinux 状态：在 Goggles 3 上，下一条通过 ADB 连接的命令（`tg status`）会将其设为 permissive，直到重启，所以直接执行 `adb shell` 前先运行一条命令；Goggles N3 保持 enforcing。握手 id 不是已知平台的设备会被拒绝，除非使用 `--accept-unknown-device`（`--yes` 只涉及固件） |
| `tg status` / `tg doctor` | 已安装和正在运行的内容 / 对本机工具与眼镜的只读检查。`status`、`config`、`network`、`logs`（不带 `-f`）和 `doctor` 的眼镜部分通过 ADB 上的控制协议读取：使用本目录树的服务器，或 `--bundle=<zip>` / `--pr=<n>`。有 NDK 时会构建并保留在 `out/cache/server`，并以 `device/`、`contract/`、构建版本和 NDK 的哈希为键，因此未改变的目录树不会重新构建；没有 NDK 时使用当前 commit 的 CI bundle |
| `tg mod installed` | 读取已安装 mod 的 release 身份；识别旧版 mod |
| `tg mod list [--sort=downloads\|stars] [--mod-proxy=<url>] [--allow-untrusted] [--trust=provenance\|org\|maintainer]` | 列出受信任的 marketplace mod：在 `tinkerglass-org` 中构建或由维护者信任。`--allow-untrusted` 列出全部，`--trust` 仅保留具有该已验证证明的 mod |
| `tg mod plan --bundle=<core-only zip> [URL-or-ZIP... \| --updates] [--remove=<id,...>] [--temporary] [--mod-proxy=<url>] [--allow-untrusted]` | 预览完整的 marketplace 选择而不改变眼镜；除非使用 `--allow-untrusted`，release 必须受信任（`mod apply`、`mod fetch`、`dev push` 同样如此） |
| `tg mod apply` | 接受 `mod plan` 的参数：显示计划并在安装前询问 `[y/N]`；`--yes` 跳过询问，`--confirm=<digest>`（来自 `mod plan`）仅安装该确切计划，供脚本使用 |
| `tg mod attest <repository URL> [--id=<id> --tag=<tag> --sha256=<digest>] [--out=<bundle.json>] [--no-upload] [--url=<proxy>]` | 用你自己的身份为 release 签名：打开浏览器通过 Sigstore 登录（GitHub、Google 或 Microsoft；`--oidc-provider=` 选择其中之一），然后将证明 bundle 上传到 mod proxy（默认为公共 proxy，无需 token）和/或写入文件（`--out`；`--no-upload`：仅写文件）。`--identity-token=<jwt>` 或 `SIGSTORE_ID_TOKEN` 可跳过登录；`--no-browser` 只打印登录 URL |
| `tg mod review <release URL \| repository URL --tag=<tag>> [--markdown=<file>] [--extract=<new or empty dir>]` | 按 GitHub 所示内容检查 release 是否满足 marketplace 要求，使用 proxy 自身的代码且不运行其中的任何内容（不会询问 proxy 本身，proxy 会固定 tag 的归档）：仓库具有 `tinkerglass-mod` 主题；存在稳定 release；它具有 `tinkerglass-mod.zip` 或 `tinkerglass-mod-<variant>.zip` 归档（最多 32 个，已上传）；没有超过 32 MiB；每个归档都是该 tag 的有效 mod release；每个都具有来自仓库自身在该 tag 上工作流的构建来源证明。由共享的 `mod-release.yml` 以外的工作流构建会给出警告，不是 commit 中文件的资产也会给出警告（连同其哈希列出）。检查失败时退出码 1。`--extract` 将验证过的归档内容（`release.json`、`files/`、`panel/`、`images/`）写入新的或空目录以供阅读；结果表列出每个归档自己的 commit 和 run；`--markdown` 写出结果表。供 `tinkerglass-mods` 中的 mod 审核使用 |
| `tg dev panel --dir=<mod checkout>` | 将独立 Web 面板构建到 `out/panels/<id>` |
| `tg dev push [mod or repository URL ...] [--experimental] [--mod-proxy=<url>] [--preview\|--confirm=<hash>] [--pr=<n>] [--verbose]` | 将工作树（或 PR 的 CI bundle）安装到 RAM（重启即撤销），等待健康检查。运行中的会话会就地切换到新版本（不显示原厂 UI，无需等待稳定），除非 tgd 本身发生变化。进度行带有自命令启动以来的秒数；`--verbose` 列出每个已构建文件 |
| `tg dev push --undo` | 立即结束临时安装，如同重启一般：原厂 UI 回来，`/vendor` 上的版本重新生效 |
| `tg install [--mods=a,b] [--boot-start] [--pr=<n>]` | 在 `/vendor` 上进行真实安装 |
| `tg start [--full]` / `tg stop` | 会话控制（与开机时完全相同）；`start` 重新加载运行中会话的 UI（`--full`：停止后重新启动） |
| `tg dev open <entry\|mod> [--args="..."] [--snap=ui.png]` | 像在眼镜菜单中点击一样启动 mod 的应用（core.menu 的启动请求：使用 UI 的 SELinux 域，因此例如 PC Display 会获得 hub） |
| `tg reboot` | 重启眼镜：运行中的会话停止其 hub、link 和应用并设置 `sys.powerctl reboot`（拒绝来自 ADB shell 的调用）。mod 会恢复到原样，不保留 RAM 试用。Web 应用通过控制链路请求同一会话（`power`） |
| `tg shutdown` | 像按电源键一样关闭眼镜：运行中的会话停止其 hub、link 和应用，并向 DJI 的 SysMode 请求 level 6，由它通知电源 MCU。绝不使用内核关机（`sys.powerctl shutdown`）：那样 MCU 会忽略按键，直到按住 30 s |
| `tg boot on\|off\|never` | 开机启动：`on` 布置 `/cache` 触发器（也会在开机启动自行暂停后重新武装，见 safety.md），`off` 移除它（会话仅在手动启动时运行），`never` 是终止开关：完全禁止会话，无论是开机还是手动（正在运行的会话会停止），直到执行 `on` 或 `off` |
| `tg dev usb [on\|off\|switch]` | tinkerglass USB 模式：`on`/`off` 是开机启动的设置；`switch` 立即进入该模式而不等待开机启动（直到眼镜重启；ADB 会中断几秒后恢复；从 shell 启动的会话会再次启动）。`tg install`、`tg start` 和 `tg boot on` 也会执行它（`tg dev usb off` 关闭该模式） |
| `tg rollback` | 切回上一版本并移除被回滚的版本；运行中的 mod 不会停止；`tg start` 运行恢复后的版本 |
| `tg logs [-f] [--mod=<id>] [--since=90s\|5m\|session\|<date>] [--grep=<regex>] [--all] [--bridge] [--report=file.json]` | 眼镜的日志；`--all`：按墙上时间合并的时间线，包含 PC Display bridge（`B`）和内核（`K`，省略周期性噪声）日志；`--since=session`：从运行中会话启动开始；`--report`：将所有日志完整输出为 JSON（即应用“Download report”保存的内容） |
| `tg diagnostics [--out=file.zip] [--full-blackbox]` | 通过普通 ADB 进行的只读扫描，用于其他功能失败的眼镜：其他 mod 和残留 shim（安装会拒绝的内容），以及包含系统状态、目录列表、tinkerglass 文件、崩溃转储和 `/blackbox` 日志的 ZIP（`--full-blackbox`：全部内容，数 GB；无法装入 4 GB ZIP 的内容会列为跳过）。与 `tg logs --report` 不同，它包含序列号和 Wi-Fi 密码：请私下分享。应用在 `/app/diagnostics` 提供相同功能；无法直接保存到文件的浏览器（Brave、Android）限制为 256 MiB |
| `tg config <mod> [k=v...]` | 根据已安装版本的 schema 检查并显示或修改设置 |
| `tg dev snap [file.png] [--scale=2] [--ui]` / `tg dev shell [cmd]` | 截取面板显示的内容（FPV 视频、前置摄像头、UI），显示控制器的各平面（视频、两个 UI 层）从 `/dev/mem` 读取并在 PC 上根据其寄存器状态（`/proc/display/regcfg`：地址、stride、裁剪、alpha、颜色矩阵）混合。输出会指出混合无法绘制的显示效果（调光、peaking、zebra 等）；只读，无需会话，使用面板的模式（1920x1080 或 1280x720）；运动视频可能撕裂。`--ui`：仅通过 core.display 截取 UI 画布（需要会话；如果 UI 自启动以来未绘制任何内容则拒绝，绝不返回旧图）/ root shell，一并显示 stdout 和 stderr，并显示退出码 |
| `tg dev key DOWN DOWN OK [--snap=ui.png] [--ui]` | 按键（BACK、OK、UP、DOWN、LEFT、RIGHT），可选在之后截图（面板；`--ui`：仅 UI 画布） |
| `tg ui <command>` | 按语义驱动控制台，每一步都会根据眼镜报告的状态进行校验：`state`、`open`、`go Mods/Background`、`set Volume 35`、`expect …`、`run script.txt`（见下文“驱动 UI”） |
| `tg uninstall [--purge]` | 移除所有内容（除非 `--purge`，否则保留设置），同时移除临时目录 `/data/tinkerglass/tmp` 和 `/data/local/tmp/tinkerglass-*`；仍在使用的旧版本会留在 `/vendor` 上，不会再启动，直到下一次安装；要立即删除它，请重启眼镜后再次运行 |

### 本地 mod checkout

将以 schema 3 的 `mod.json` 表示的 checkout 放在 `mods-external/` 下，可以作为 `mods-external/` 目录本身，也可以放在其直接子目录中。checkout 自己的 `mod.json` 优先；嵌套目录会被忽略。`tg dev build` 和 `tg dev push` 会自动包含本地 mod（`tg dev push <mod...>` 只构建列出的 mod 及其依赖）；`tg install` 仍然仅限平台。
使用 `--core-only` 构建仅平台 bundle。
CI、release 和 Nix bundle 都是仅平台的，因此 marketplace 计划可以将它们与选中的 mod 组合。
构建会包含外部 checkout，无论其成熟度如何；安装预览仍会对 alpha 和 beta mod 发出警告。

```sh
git clone https://github.com/example/tinkerglass-mod-sounds ./mods-external/sounds
pnpm tg dev build
pnpm tg dev push sounds
pnpm tg web
```

Web 开发服务器会监视 `mods-external/` 下的 mod checkout，在更改后重建并重启，并在构建失败时保留上一次成功的 bundle。Mods 页面会将这些本地 checkout 与远程 mod 一并列出。浏览器会重新加载；向眼镜部署始终是手动操作。构建本地 mod 需要 Android NDK；没有它时 `tg web` 会跳过它们并提供当前 commit 的 CI bundle。本地 mod 携带索引元数据，以便后续临时计划保留它们，包括没有面板的 mod。本地 Web 面板会被构建进 bundle 并随 mod 一起安装；没有面板元数据的旧安装需要重新安装。应用会自动打开面板而不是通用设置和数据上传，从眼镜读取本地和远程面板。本地 checkout 中的 Web 修改会重建其面板并在沙箱 iframe 中重新加载，无需重启应用或重新安装。重新加载会重置面板状态并关闭其设备会话。已安装的 manifest 仍限定面板的 `PanelClient` API。安装 bundle 单独重建；本地预览会等待重建成功。manifest 和原生代码修改仍需要重建和部署。实时重载永远不会替换来自仓库的面板。`tg web --build` 构建仅核心的静态站点；其 mod 目录来自 proxy。传入的 `--bundle` 对静态构建也必须是仅核心的。`--bundle` 和 `--pr` 使用它们提供的 bundle/站点而不是本地源码，因此没有本地 mod，也没有实时面板。

远程 mod 详情使用 `/mod/<host>/<owner>/<repo>/<tag>`。静态主机必须将这些路径重写到 `fallback.html`，且不重定向浏览器。构建会提供 Cloudflare Workers 的 `_redirects` 规则；其他主机需要等效的重写，包括配置的 `--base` 路径。本地 checkout 详情使用 `/mod/local/<directory>`，当 `mods/` 本身是 checkout 时使用 `/mod/local`；这些路径也需要该重写。`tg web --pr` 会自行处理这些路径。

在已安装 mod 的情况下，`tg dev push --preview` 预览临时安装。用 `--confirm=<hash>` 代替 `--preview` 重复该命令；已更改的文件或设备状态会使确认失效。本地 Web 服务器在应用中提供相同的预览和确认。对于临时安装，本地 mod 只会替换其匹配 ID。Web 应用通过配置的 proxy 按确切 tag 获取其他仓库 release。`tg mod fetch` 默认使用 mod proxy 的本地缓存和注册表；`--proxy-dir` 和 `--proxy-config` 与 `tg mod proxy` 匹配。如果缓存已被使用，请使用 `--mod-proxy=<url>` 通过其运行中的 proxy 获取。其他 CLI mod 操作默认使用 GitHub 直接下载。内置 proxy 仅支持 github.com。在 Web 应用中选择其他仓库 release，或将它们的 URL 添加到 `tg dev push`。仓库选择始终需要预览，即使在全新设备上也是如此。预览会获取最新 release；使用其确认重复该命令时会再次获取并检查当前 release。同时选择具有相同 mod ID 的本地目录和仓库会报错。例如：

```sh
pnpm tg dev push sounds https://github.com/example/tinkerglass-mod-other \
  --mod-proxy=http://localhost:8787 --preview
# Repeat with --confirm=<hash> instead of --preview.
```

已安装的 ZIP mod 从眼镜读取。缺失的 release 和未选中的旧版 mod 会阻止试用。配置和数据保留在眼镜上。重启或 `tg dev push --undo` 会恢复持久安装。

解压后的 mod 运行自己的测试；这里的 `pnpm test` 和 `tg dev test` 只测试平台。各 checkout 的 README 中说明了其测试命令和平台要求。PC Display 的 bridge 和 hub 集成测试需要 Linux。

## 测试分支或 PR

- 你自己的 checkout：运行 `tg web`（一条命令），然后在浏览器中点击 Connect 和“Just try it”，
  或在 CLI 中运行 `tg dev push`。没有眼镜时，开发服务器上的 `/app/?demo=<screen>` 会显示
  每个界面及虚构状态（`install`、`upload`、`writing`、`settle`、`health`、`final`、`overview`、
  `boot-on`、`boot-paused`、`crash`、`update`、`error`、`fwdialog`、`devicedialog`、`connecting`、
  `needclick`、`nonechosen`、`disconnected`、`cast`、`network`、`network-join`）。最后三个显示 Screen Cast
  正在播放录制的 liveview，以及 Network 面板（默认热点，或加入热点用 `network-join`）。
  运行 `tg web --experimental`，并将 `tg screencast --out` 录制的文件放到
  `host/web/static/demo-liveview.h264`。追加 `-untested` 显示固件警告，追加 `#logs`/`#more`
  打开某个标签页。
- 他人的 PR，无需 checkout：`tg web --pr=<n>` 提供 CI 为其构建的站点（点击 Connect，然后
  “Try”），或 `tg dev push --pr=<n>` 从 CLI 安装其 bundle。两者都安装到 RAM；重启
  眼镜会恢复之前的状态。每个 PR 都有自己的 localhost 端口，因此绝不会与你自己的开发服务器
  共享浏览器的 USB 权限或存储的 ADB 密钥。

## CI、发布

两个 executable/mmap 租约测试需要 `$TMPDIR`（通常是 `/tmp`）或 `/dev/shm` 上的可执行、非 overlay 文件系统。
当两者都不满足时，原生测试只会跳过这两个测试并说明原因；`tg dev test --container` 提供可执行的 tmpfs。

- [ci.yml](../../.github/workflows/ci.yml)：检查、测试、设备构建、静态站点；产物为
  `bundle` 和 `site`。每次推送到拉取请求以及推送到 main 时运行；没有 PR 的分支
  需手动运行（`gh workflow run ci.yml --ref <branch>`）。PR 构建的版本为
  `<version>-pr-<n>-<commit>`（`TG_VERSION_SUFFIX`），main 和本地构建（`tg dev build`、
  `tg web`）为 `<version>-dev-<commit>`，因此它们与 release 及其他构建不同：应用
  会优先提供 release，绝不会用它们覆盖 release。只有 release.yml 和 site.yml 会设置
  `TG_VERSION_SUFFIX=none` 以使用普通版本，且两者都会在构建出的 bundle 版本与 release 版本不一致时失败。
  在 main ref 上运行时会在上传前对 bundle ZIP 进行证明；其他运行保持
  未证明。用 `gh attestation verify <zip> -R
  tinkerglass-org/tinkerglass --signer-workflow tinkerglass-org/tinkerglass/.github/workflows/ci.yml` 验证解压后的 ZIP。
- Release：提升 `package.json` 中的 `version`，打上 `v<version>` 标签，推送标签 →
  [release.yml](../../.github/workflows/release.yml)。每个 release 文件都会获得构建来源证明：`gh attestation verify tinkerglass-<v>.zip -R
  tinkerglass-org/tinkerglass` 显示构建它的 commit 和工作流运行（不涉及签名密钥）。
  这一个 zip 包含设备 bundle（`tg install --bundle=<zip>`）和构建好的 Web 应用、无依赖的本地
  服务器以及一个 README（运行 `node serve.mjs`，然后打开 `http://localhost:5199/app/`）：[host/release](../../host/release)。
- npm：同一工作流发布包 `tinkerglass`（[host/release/pack-npm.mjs](../../host/release/pack-npm.mjs)）：CLI 用
  esbuild 编译为 `dist/tg.js`（`usb` 仍是可选依赖，`TG_PACKAGED` 使其成为包的 CLI），该
  release 的站点位于 `site/`，以及许可证文件。包版本是嵌入站点中的 bundle 的版本，它必须
  是 `package.json` 中的版本（CI 中带 `-dev-`/`-pr-` 后缀，ci.yml 会打包并安装它作为检查，但不发布）。
  `npm publish --provenance` 通过可信发布（OIDC，无需 token）运行：npmjs.com 上该包的 *Trusted publisher*（`tinkerglass` 的 Settings）必须指明仓库 `tinkerglass-org/tinkerglass` 和工作流文件 `release.yml`。配置
  可信发布者需要该包已存在于 npmjs.com，因此第一个版本需手动发布一次（使用你自己的登录）。预发布
  版本会以 `next` 标签发布。用 `npm audit signatures` 验证安装。
- Provenance 使用 GitHub OIDC 和 Sigstore 将确切 ZIP 的 SHA-256 绑定到其源码
  commit 和 Actions run。证明存储在 GitHub 的 attestation API 中；不需要签名
  密钥。证明失败会阻止 release 发布。公共仓库
  支持证明；私有/内部仓库需要 GitHub Enterprise Cloud。
  在验证时添加 `--source-digest <commit-sha>` 可要求特定源码 commit，
  或添加 `--format json` 以检查已签名的 provenance，包括运行 URL。
- 生产站点：[site.yml](../../.github/workflows/site.yml) 在每次 release tag 时部署到
  Cloudflare Workers（仅静态资源，[host/web/wrangler.jsonc](../../host/web/wrangler.jsonc)）：worker
  `tinkerglass` 位于 `https://tinkerglass.org/`。它需要密钥 `CLOUDFLARE_API_TOKEN` 和
  `CLOUDFLARE_ACCOUNT_ID`，缺少时会跳过并给出提示。
- 开发站点：[dev-site.yml](../../.github/workflows/dev-site.yml) 将最近一次成功
  main 推送的 CI 站点部署到 `https://dev.tinkerglass.org/`，并先显示警告和“Try”。
  独立的 worker `tinkerglass-dev` 和自定义域在 Cloudflare 中配置；
  [wrangler.dev.jsonc](../../host/web/wrangler.dev.jsonc) 记录了该域。该工作流复用
  生产环境的 `CLOUDFLARE_API_TOKEN` 和 `CLOUDFLARE_ACCOUNT_ID`，当
  main 已前进时跳过过期的构建，并在 CI 失败时保留之前的部署。
- PR 预览：`tg web --pr=<n>` 始终可用（本地，CI 的 `site` 产物）。Cloudflare Workers 上的托管预览：
  [preview.yml](../../.github/workflows/preview.yml) 使用 `wrangler preview` 将每个
  成功的 PR 构建部署到 worker `tinkerglass-previews`，位于
  `https://pr-<n>.pr-previews.tinkerglass.org/app/`（每个 PR 一个 origin），并保持 PR 上的一条评论
  最新。它需要同样的两个密钥（设置步骤在工作流头部），且
  其他任何东西都不依赖它。它只上传 CI 构建的静态站点，同为 fork 也是如此，
  且绝不会用密钥运行 PR 代码。CI
  产物保留 14 天。

## Web 应用离线与作为已安装应用

站点一旦在线打开过，就可以在没有互联网的情况下工作：所有页面、应用代码、
图标和 mod bundle 都在浏览器中，因此连接并安装到眼镜不需要
网络连接（针对平台 bundle）。Marketplace 下载需要 mod proxy；
已安装的面板直接从眼镜加载。
Chrome 和 Edge 提供将其安装为应用（桌面端：地址栏中的安装图标；
Android：菜单 → “Install app”）；它打开时进入应用页面。WebUSB 以及应用
仅在基于 Chromium 的浏览器中工作：计算机上的 Chrome、Edge、Opera、Brave，以及
Android 上的 Chrome。iPhone 或 iPad 上的任何浏览器都无法连接；启动界面会说明这一点。

原理（详情见 [architecture.md](architecture.md#web-app-offline-one-version-at-a-time)）：一个
service worker（[offline.ts](../../host/web/src/lib/offline.ts)）为每个构建保留一个缓存，
并从该缓存提供该构建的所有内容，因此页面和 bundle 始终来自同一次
部署。每个构建都是新版本（同一 commit 的重新构建也是：bundle 会记录
构建时间）。

更新：部署后，下一次访问仍运行缓存的版本，并在后台获取新版本
（已打开的页面也每 30 分钟检查一次）。如果它在页面打开后 10 秒内
完成且没有正在连接或运行的内容，页面会自行切换并重新加载。
否则会出现提示“A new version of tinkerglass is ready”，并提供 **Reload**。之后
不会有任何内容自行切换：操作进行中（安装、启动、上传等）时 Reload
会被禁用，站点另一个标签页忙碌时会等待；“Later”会隐藏提示。关闭站点的所有
标签页也会在下次访问时切换。重新加载会断开 USB 连接；之后请再次 Connect（权限
会保留）。如果页面遇到其他部署的 bundle（例如部署仍在
传播时），它会拒绝安装并要求重新加载。

Service worker 运行的位置：

| 站点 | Service worker |
|---|---|
| `tg web`（vite dev） | 无；它还会移除 `localhost:5173` 上由静态构建遗留的 service worker |
| `tg web --build`、生产站点、release | 有 |
| 开发站点（`dev.tinkerglass.org`） | 有，与生产环境和 PR 预览隔离。其已安装应用名为“tinkerglass development (unstable)”，并使用警告色 |
| PR 预览（Cloudflare）与 `tg web --pr=<n>` | 有，与生产环境相同。各自拥有独立 origin（`pr-<n>.pr-previews.tinkerglass.org`、`localhost:2xxxx`），因此其缓存、已安装应用、USB 权限和 ADB 密钥绝不会与生产环境混合。已安装的预览名为“tinkerglass preview #n (unchecked code)”，图标为警告色。在新推送后再次运行 `tg web --pr=<n>` 会像生产环境一样显示更新提示 |

manifest 和图标在构建时生成
（[pwa.ts](../../host/web/src/lib/pwa.ts)、预渲染端点）：其 URL 是相对的，因此会
跟随 `--base`；PNG 使用 host core 中的 PNG 编码器从 tinkerglass 标志绘制
（无需维护图像文件，也无需图像工具）。

本地试用（Chrome）：

```sh
pnpm tg web --build
python3 -m http.server -d host/web/build 4173     # any static server on localhost
```

1. 打开 `http://localhost:4173/app/`。DevTools → Application：“Service workers”显示
   已激活，“Cache storage”有一个缓存 `tinkerglass / <version>`，“Manifest”无错误。
2. 离线：停止服务器（或 DevTools → Network → Offline），重新加载；`/`、`/mods/`、`/about/`
   和 `/app/` 仍可加载。
3. 更新：再次启动服务器，再次运行 `tg web --build`，重新加载页面：提示
   出现；Reload 会切换，并且 Cache storage 只保留新缓存。
4. Base 路径：`tg web --build --base=/tinkerglass`，然后提供一个包含该构建
   的文件夹（作为 `tinkerglass/`），并打开 `/tinkerglass/app/`。
5. 从头开始：DevTools → Application → Storage → “Clear site data”。

测试：`pnpm test` 在模拟作用域上运行 worker 逻辑
（[offline.test.ts](../../host/web/test/offline.test.ts)）以及 manifest 和图标；当
`host/web/build` 存在时还会检查构建出的站点（[site.test.ts](../../host/web/test/site.test.ts)：
worker 预缓存构建的每个文件，只接受自己的 bundle，manifest 的
图标存在）。CI 在构建站点后运行站点测试（`TG_SITE_TEST=1`）。仍需在
真实设备上完成：Android 上的安装、离线安装到眼镜、真实部署后的更新提示。

## 带截图进行 UI 开发（人和 agent）

### 会话与开机时一致

CLI 和 Web 应用共享这段代码（`host/core`、`startSession` 和 `install`）。host 启动的每个
会话（`push`、`install`、`start`、`config`、应用）都会在原厂 UI 的 SELinux 域
（`dji_services`）中运行 `tgd`、修改后的 UI、其 mod 和应用，这也是它们开机时获得的域：
core.link 在收到 `start` 请求时在该域中启动 `tgd start`。

每个变更都是一个控制请求，core.link 通过运行 `tgd <command>` 来回应
（[architecture.md](architecture.md)，“Changes: requests that run tgd”）。这些命令也可以
在 `tg dev shell` 中手动运行以进行调试：`tgd help` 列出它们，每条打印一行并以
0（完成）、1（失败）、2（用法）或 3（部分完成）退出；`tgd status` 打印 `name: value` 行。
`tg install`、`uninstall` 及其他变更上的 `--verbose` 会实时显示 tgd 的日志行。

在 Goggles 3 上，只要 tinkerglass 运行，SELinux 就是 permissive（[safety.md](safety.md)，I8；
Goggles N3 保持 enforcing，[architecture.md](architecture.md)，“Two layouts, two backends”）：一次 tinkerglass 启动
即如此，并且 host 自己的服务器（`tinkerglass_link --socket`）会在启动时一次性切换以原厂方式启动的眼镜
（BACK 绕过、开机启动关闭）；只有重启才能切回。之后的一切
都假设为 permissive（会话的域，在 enforcing 下 `su` 可能无法进入；
commit；`/cache` 写入；内核日志；目录树；服务器的 socket）。当没有已知的
`selinux_state` 地址匹配时，眼镜保持 enforcing，服务器以 `enforcing` 退出，
host 会说明原因并拒绝一次（`StaysEnforcing`：固件没有已知地址；请
将眼镜更新到测试过的固件，或等待支持该固件的 tinkerglass）。只有
启动路径本身（触发器、init、充电器启动、时序）仍需断电重启。

### 驱动 UI

我们的控制台（以及 `tg_ui` 上的任何应用）会在 host 询问时报告其显示内容：`tg ui` 将一个 token
写入 `run/ui.state.req`（契约 `files.ui_state_req`）并在每次调用时 touch 它，`tg_ui` 随后
在屏幕变化时重写 `run/ui.state`（`files.ui_state`），`tg ui` 读取该文件
而不是截图。每条命令结束时 `tg ui` 会移除这两个文件。如果没有
比 `limits.ui_state_req_s` 更新的请求（host 崩溃），则不会写入任何内容（safety.md I7）。
在有会话运行时（`tg dev push`）：

```sh
tg ui open                              # the console, as a menu tap opens it
tg ui go "Mods/Button sounds"           # the Mods tab, then OK on that row
tg ui set Volume 30                     # toggles, choices, sliders, lists; checked afterwards
tg ui expect 'path="Mods/Button sounds" row:Volume=30'
tg ui back                              # leaves the page (applying staged edits, as Back does)
tg ui state [--json]                    # what is shown: path, rows and values, the selection
tg ui close
tg ui run steps.txt                     # one of these commands per line (# comments); stops at
                                          # the first failure and prints each step with its time
```

- **每个按键都会被确认。** 状态携带 `keys`，即应用接受的按键数；它
  会在应用下次等待按键或绘制时写入，因此即使某个按键没有改变屏幕
  也会被确认。`tg ui` 按下按键后，在眼镜上等待（在同一 shell 中每 20 ms 轮询，无 host 往返）
  直到该计数变化，然后才发送下一个。无需 sleep，
  无需截图；任何命令上的 `--snap=file.png` 会额外添加一张截图。应用丢弃的按键（打开后
  的 400 ms 内）会被再次按下。
- **按标签选择行**：精确匹配（不区分大小写），否则匹配标签的唯一部分，或 `#<index>`。
  `go` 和 `tab` 会先回到侧栏；用 Back 离开页面会应用其暂存的编辑。
- **谓词**（`expect`、`wait [--timeout=ms]`）：必须全部满足的项：`open`、`closed`、
  `modal`、`nomodal`、`key=value`、`key~part`、`key!=value`，键包括 `path`、`title`、
  `note`、`focus`（侧栏或内容区）、`sel`（选中行的标签）、`modal`（其类型）、
  `option`、`rail`、`app`、`view` 和 `row:<label>`（该行的值；`40` 匹配 `40%`，`on`
  匹配 `1`）。各项是独立参数，或一个参数内部含带引号的值
  （`'path="Mods/Button sounds" row:Volume=30'`）。失败会打印屏幕上的内容。
- **防护措施**：除非我们的某个应用拥有屏幕，否则不会发出按键（否则会到达
  下面 DJI 的 UI）；一批操作会在关闭应用的按键处停止；一旦
  应用接受了不是 `tg ui` 按下的按键（有人在按按钮：选择可能已移动），就不会再发出
  按键。对于应用标记为危险的行（`danger`：System 操作），OK
  和 Right 会被拒绝；对于危险对话框的确认按钮，OK 也会被拒绝，
  除非使用 `--allow=<label>`。`tg ui` 只驱动我们的
  应用；DJI 的菜单仍需使用 `tg dev key`。
- **USB 断开**：每次调用都经过 `retrying()`；如果某次按键的回答丢失，会在重连后
  读回按键计数，且绝不会再次发送：除非其所有按键都已被计数，
  否则命令失败（计数可能滞后，或包含别人按下的按键）。

状态文件，每个事实一行制表符分隔：头部（`tgui 1`、`seq`、`req`（请求的
token：host 只信任自己的）、`pid`、`app`、
`open`、`keys`、`dropped`）；对于面板：`view pane`、`focus`、`page`（侧栏之上的页面）、
`tab`、`rail <i> <label> <value>`、`title`、`note <text> <failed>`、`status`、`hint`、`sel`（在
滚动而非选择的面板中为 -1，如 Info）
以及 `item <i> <kind> <flags> <label> <value> <detail> <tag>`（flags：`s` 可选，`d`
危险）；对于消息：`view message`、`title`、`text`；打开的下拉框、对话框或详情
会添加 `modal <kind>`、`mtitle`、`mtext`、`msel`、`mcurrent`、`mdanger`、`mlines` 和
`option <i> <label>`。文本中的制表符和换行变为空格；字段在 240 字节处截断。
它不会同步到闪存：它描述屏幕，断电后不保留任何内容。仅在
被请求时发生变化才写入，每个按键或绘制的帧至多一次。

原始按键，用于 DJI 自己的 UI 或 `tg ui` 无法读取的屏幕：

```sh
tg dev key OK --snap=ui.png          # open the menu, screenshot (half size by default with --snap)
tg dev key DOWN DOWN --snap=ui.png   # move, look again
tg dev key BACK
```

摇杆会镜像报告两个轴；契约中的按键映射已对此加以考虑。避免
在 DJI 的设置页面内按 OK，除非这正是目的：它会更改真实设置。
同样的调用也驱动应用的 Remote 面板（开发者模式）。

## 语言

英文始终是源语言和默认语言；中文在各处可用：

- **Web 应用和 CLI**：页头按钮切换 `en`/`zh`（保存在 `tg.locale.v1`）；CLI 支持 `--lang=zh|en`
  或 `TG_LANG`。以英文原文为 key 的字典是 `host/core/src/i18n.zh.ts`（core 与 CLI 共用），
  Web 的分片 `host/web/src/lib/i18n-zh-*.ts` 在 `host/web/src/lib/i18n.zh.ts` 合并。Svelte 组件从
  `i18n.svelte.ts` 导入 `t`；普通模块和测试从 `i18n.ts` 导入。mod 元数据与配置标签用
  `host/web/src/lib/mod-text.ts` 和 `i18n-zh-moddata.ts`；内置 mod 面板各自维护 `web/i18n-zh.ts`。
- **护目镜上**：设置 → 系统 → 语言（`core.settings` 的 `language=en|zh`，存于
  `core.settings.conf`）。设备代码调用 `tgc_tr()` / `tgc_tr_fmt()`（`device/runtime/common/tgc_i18n.h`）；
  mod 通过 `tgc.h` 使用同样的函数。字典在 `device/runtime/common/tgc_i18n.txt`。
- **字体**：新增或修改设备端译文、用到新字符后，运行
  `python3 device/lib/ui/font/gen_font.py`（需要 Pillow 和可用的 Noto Sans SC 字体，或用
  `TG_CJK_FONT` 指定路径）；它会按字典中出现的字符和英文字符集重建 `.tgf` 图集。缺字会显示空白，
  记得提交重新生成的图集。

## 测试

`tg dev test` 运行平台的 host 测试（`pnpm test`）。在装有 C 编译器的 Linux 上
它在本机运行；否则在 `host/dev/Dockerfile` 的容器中运行（Node、pnpm、gcc、git；Docker 或
Podman），容器以只读方式获取 checkout 并测试副本，因此目录树中的任何内容都不会改变，
本机的 `node_modules` 也绝不会与容器的混合（pnpm 的存储是一个卷，
`tinkerglass-dev-pnpm-store`）。`--native` 总是本机运行，`--container` 强制
使用容器。`tg doctor` 会说明将采用哪种方式。

`TG_ASAN=1 pnpm test` 使用 ASan 和 UBSan 构建 mod C 代码的驱动（`host/testing.ts` 中的 `ccSanitized`），
因此越界访问会导致测试中止。默认关闭：gcc 12（容器中的版本）的 ASan 运行时
在具有 32 位 mmap 随机化的内核上启动时会随机崩溃，例如 CI runner 上。

如果安装了 `docker` 但挂起（`docker info` 永不返回；Docker Desktop 的后端日志显示
`connect tcp 192.168.65.7:2375: operation timed out`），即使 Docker
Desktop 窗口已打开，其引擎也已卡住：重启 Docker Desktop（Troubleshoot → Restart，或退出后重新启动）。
`tg dev test` 和 `tg doctor` 会在引擎 10 秒内不响应时放弃并说明。

单独运行 `pnpm test` 可在任何操作系统上工作：为 host 编译 C 的测试从
[host/testing.ts](../../host/testing.ts) 获取 `test`、`before` 和 `after`（`hostC`：C 编译器；`linuxC`：Linux 和
C 编译器，用于使用 `SOCK_SEQPACKET`、`prctl`、`linux/input.h`、FIFO 的设备代码），并在
无法运行的地方报告为跳过并附上原因。

`pnpm test` 运行：

- `device/runtime/tgd/test`：为 host 构建的 `tgd`（`-DTG_HOST`：路径位于 `$TG_ROOT` 下，
  模拟属性、挂载和按键）针对伪造的 `dji_glasses`（以及伪造的 hub）：安装
  事务、回滚、启动门控、健康、崩溃循环、可疑项、RAM 安装、hub 的
  启动、重启和停止；
- `host/core/test`：DUML 向量、planner（包括 TS → C 索引往返）以及针对伪造眼镜的整个
  安装流程。
- `device/core/hub/test`：为 host 构建的 hub 与伪造 MCU（`mcu_fake.c`：其状态
  是文件 `$TG_ROOT/mcu`，因此像在眼镜上一样在其进程结束后依然存在）以及基于
  SDK 辅助函数的客户端：fan-out、引用计数、慢客户端、MCU 停止的每条退出路径、
  协议拒绝、`-Z`，以及真实 hub 在真实 host `tgd` 下的情况；
- 每个解压的 mod 仓库分别运行自己的测试。
