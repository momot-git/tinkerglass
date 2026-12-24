[English](../architecture.md) | [简体中文](architecture.md)

# 架构

型号差异和固件覆盖范围见[平台兼容性](platforms.md)。

tinkerglass 把一台已 root 的 DJI Goggles 3 变成一个小巧、安全的 mod 平台。它由四个部分组成，
共享同一份契约（[`contract/`](../../contract)）：

| 部分 | 运行位置 | 语言 | 目录 |
|---|---|---|---|
| 运行时：`tgd`、加载器、核心服务 | 眼镜 | C（Android NDK、bionic、API 28） | [`device/`](../../device) |
| mod | 眼镜（+ 可选的沙箱化 Web 面板） | C | 独立的 Git 仓库 |
| host 核心 + `tg` 开发 CLI | 浏览器和 Node | TypeScript | [`host/core`](../../host/core)、[`host/cli`](../../host/cli) |
| Web 应用 | 浏览器（静态站点） | SvelteKit | [`host/web`](../../host/web) |

命名：平台叫 **tinkerglass**；其开发 CLI 是 `tg`，设备二进制是 `tgd`，C 前缀是
`tg_`/`TG_`（短，一个词干贯穿各处）。用户安装的是 **mod**。mod 不分类型：一个 mod 做什么取决于它
包含什么（原厂 UI 内的代码、程序、菜单条目、设置、数据；见 mods.md），而
带 `core.` 前缀的模块是第一方模块且始终安装。“Mod” 是眼镜圈使用的词，诚实地表明 DJI 的软件
被修改了；“plugin” 对程序（独立进程）来说是错的，“extension”/“add-on” 则掩盖了这一点。

经验法则：**设备执行事务，host 负责思考。** host 代码读取
manifest、规划安装，并通过基于行的 `index` 传输解压后的暂存树。
`tgd` 从不解析 JSON 或 zip 文件；它检查哈希、复制、打标签、同步和切换。

## 设备上的布局

```
/vendor/tinkerglass/boot.rc               固定内容，每个版本相同；init 在
                                       ctl.loadrc 时解析它，boot 触发器将其植入 /cache
/vendor/tinkerglass/current -> v<ver>-<id> 原子符号链接切换
/vendor/tinkerglass/v<ver>-<id>/
  index                                 已安装内容（文件、preload 顺序、mod）
  menu                                  根据 mod manifest 生成的菜单条目
  settings                              根据 mod manifest 生成的设置 schema（基于行）
  manifests/<id>.json                   每个 mod 的 mod.json，紧凑格式，供客户端使用（get_manifest）
  bin/tgd                               启动器、监督者、安装器（标签 dji_services_exec）
  lib/loader.so                         唯一始终预加载的库（vendor_file）
  core/display.so  core/menu.so         UI 内的核心服务（vendor_file）
  core/bin/tinkerglass_hub                  hub；core/bin/tinkerglass_settings 设置应用
                                       （dji_services_exec）
  mods/<id>/...                         mod 的库、二进制、资源
/data/tinkerglass/
  config/<id>.conf                      用户设置（key=value），安装永远不会触碰
  data/<id>/                            用户数据（图片等），卸载时保留，除非清除
  state/                                armed、attempts、disabled、build、install_id、last_boot、last_crash
  log/tinkerglass.log(.1)                  环形日志，2 x 256 KiB，所有组件共享
  run/                                  每次启动时清空：health、breadcrumb、session、leases
  run/hub/                              hub 的 socket 和锁；imu_on（保留到确认停止
                                       MCU 姿态流）
  run/ui/palette                        共享的 tg_palette_file（或 tg_style_file：调色板和形状），用于动态 tg_ui 主题
  tmp/                                  临时文件夹（`paths.tmp`），每次启动清空一次（见下文）；
                                       tmp/stage-<16hex>/ 是一次安装的上传
/cache/upgrade_test/                    派生状态，每次 boot 启动时重新植入：
  upgrade_info                          upgrade_tag:client_saved_cmd_size 及其值
  UP_INFO_BLK_UP_TEST_SAVED_CMD         init 得到的固定命令行
```

以上每个目录都具有 `contract/device.json`（`tree`）赋予其类别的模式和 SELinux 标签；
`tgd` 在每次 commit 和会话开始时创建并修复它们（umask 022），因此无论谁先创建文件夹，
两个单元最终都相同（ADB shell 的 umask 为 000，init 为 077）。
host 从不自己创建文件夹：它向 core.link 请求一个 stage（`new_stage`），
服务器创建 `tmp/stage-<16hex>`（在临时文件夹的每启动清理之后）。commit 运行
stage 自己的 `tgd`，它会移除该 stage；服务器在 commit 失败后移除其剩余部分。上传期间
连接丢失会将 stage 留在临时文件夹中，下次启动的清理或下次卸载会移除它。
RAM 试用是 `tgd commit --ram` 挂载到 `/vendor/tinkerglass` 本身的 tmpfs
（只创建一次空挂载点）；真实安装或卸载会先卸载它。

为什么是 `/data/tinkerglass`，为什么标签是 `system_data_file`：在 enforcing SELinux 下，原厂 UI
域 `dji_services` 不能写 `/data/local/tmp`，在 `vendor_data_file` 上它可以使用文件
但不能使用目录。`dji_domain`（包含 `dji_services`）对
`core_data_file_type`（DJI 自己的 `/data/dji` 的标签，`system_data_file`）拥有完全权限，因此数据树
携带该标签。这也是 `/data/tinkerglass` 的 `file_contexts` 默认值，因此重新打标签会保留它。
直到 0.3.0 的版本使用 `/data/vendor/tinkerglass`。在某些单元上，init 会在启动早期将 `/data/vendor` 下的所有内容
重新标记为 `vendor_data_file`（在一个 01.00.1600 单元上每次启动都能看到：目录的变更时间约为
通电后一秒；在另一个 01.00.1600 单元上标签保持不变，原因未知）。在那里 `tgd boot` 无法
打开自己的树，每次 boot 启动都以原厂 UI 结束。commit 会迁移这样的树（config、
data、state、log）并移除它。库保留默认 `/vendor` 标签（`vendor_file`），
`dji_services` 可以映射并执行它。标签只在安装时设置在我们自己的文件上；没有
编辑任何策略或 `file_contexts` 文件。

临时文件夹 `/data/tinkerglass/tmp` 存放 ADB shell 从 `/vendor` 之外运行的内容：host 的
控制服务器（`host-<sha16>/tinkerglass_link`，每个构建一个文件夹，仅在缺失时推送；
`adb push` 创建文件夹和 `file_contexts` 标签（即数据树的标签），
但此固件的 adbd 对 `/data` 路径运行 `fs_config`，并按照同步协议请求的模式
以 0644 写入推送的文件，因此 `pushFile` 在传输写入后通过 shell 对它执行 chmod；树检查不看 `tmp`，
下次 commit 会修复 `/data/tinkerglass` 本身）以及 `tgd` 自身用于卸载的副本（`tgd.<pid>`）。
它没有映射到 0.3.0 及更早版本的树（`tgc_legacy_data`）。唯一的访问器 `tgc_tmp_dir` 拥有它：
启动后的第一次调用（一个 `.boot` 标记，带有内核的 boot id，位于 `flock` 下）会清空
它，保留正在运行的程序自己的文件。规则：host 在写入其他任何内容之前先启动其服务器，
因此清理永远不会移除正在使用的文件。每次卸载都会移除它（它不是用户数据）。
会话从不使用它。host 仍会运行来自
`/data/local/tmp/tinkerglass-tgd.<hex>` 的残留 `tgd` 副本以卸载它，并且每次卸载都会移除
`/data/local/tmp/tinkerglass-*`（此类副本，以及早期开发工具的 `tinkerglass-dev` 目录）。

### 两种布局，两个后端

上面的树是 Goggles 3 的布局。Goggles N3（`zv300`）保持 SELinux enforcing，因为不知道
其 `selinux_state` 的地址，在那里无法创建该树：root shell（`su`）可以重新挂载
`/vendor` 但不能在其中写入，而 `dji_services` 可以在那里写文件但不能创建目录。因此它的
库、程序、boot rc 和启动器是扁平的 `/vendor/tg_*` 文件：`su` 重新挂载并将每个文件放到
`/data` 上，`dji_services` 将其复制过去，`su` 再读取回来（[vendorpush.ts](../../host/core/src/vendorpush.ts)）。
命令通过 DJI 的 `dji_blackbox` DUML 处理器到达 `dji_services`
（[blackbox.ts](../../host/core/src/blackbox.ts)；契约中的 `blackbox`）。其余位于
`/data/tinkerglass/current`，以 `flat.index` 为索引。

两者都通过控制协议（见下文）访问：status、settings、files、logs、stop、reload、
kill 开关和重启在两个设备上是相同的请求。安装、卸载、启动和开机启动不同，
因此 host 为每种布局都有一个后端：带版本的布局是
[install.ts](../../host/core/src/install.ts)，扁平布局是
[flatbackend.ts](../../host/core/src/flatbackend.ts)。[backend.ts](../../host/core/src/backend.ts) 根据固件契约选择
一个，并说明眼镜具有哪些能力（RAM 试用、USB 模式、
回滚）：`tg` 和 Web 应用会询问它，从不查看布局，因此针对一种型号的更改
不会进入另一种型号的代码。

会话、开机启动、kill 开关、状态、日志和设置在两个设备上都属于 `tgd`。对于扁平布局，
它用 `TG_FLAT` 构建（即带 `install_flat` 的平台的契约头文件）：
不包含 `install.c` 和 `selinux.c`，且 `index.c` 读取 `flat.index`。N3 没有 tinkerglass USB 模式，
因此 host 使用通过 ADB 推送的服务器（`tinkerglass_link --socket`，为此布局构建的版本）。它
以 `su` 运行，SELinux 为 enforcing：它不能执行 `/vendor` 中的程序，因此运行位于
`/data/tinkerglass/current` 下的 `tgd` 副本，并且无法读取 `/cache` 触发器是否已植入
（status 中没有 `boot_trigger`）。启动以及所有写入 `/cache` 的操作都通过 `dji_services`
送到 `/vendor/tg_tgd`（[flatsession.ts](../../host/core/src/flatsession.ts)）。

N3 上只有一组文件，就地替换（[flatinstall.ts](../../host/core/src/flatinstall.ts)）。
`flat.index` 最先删除、最后写入：没有它时 `tgd` 不碰原厂菜单，且没有任何内容视为已安装，
因此被中断的安装永远不会运行混合版本。host 在替换旧版本之前读取它，并在新版本启动失败时
写回。较早版本和被移除 mod 的文件会在新版本运行后删除。卸载会先移除 `/cache` boot 触发器，然后移除
我们扁平的 `/vendor` 文件和 `/data/tinkerglass/current`；DJI 的文件不受影响。

### 其他 mod

在写入任何内容之前，任一布局上的安装都会查找其他 mod 框架
（[other-mods.ts](../../host/core/src/other-mods.ts)），并在有活跃框架时拒绝：其程序、被替换的
库、boot 属性或触发器，或正在运行的进程。那些工具自己的卸载器留下的内容
（设置、图片）只算警告，因为用户无法用它们清除。tinkerglass 从不移除
其他 mod 的文件。`tg doctor` 和诊断扫描（[diagnostics.ts](../../host/core/src/diagnostics.ts)）
显示相同的发现。扫描只读取；应用的诊断页面在其结果旁提供正常的卸载。

## 进程与 SELinux 域

除原厂 UI `dji_glasses` 外，我们的任何代码都不在 DJI 的守护进程内运行，而且仅在 `tgd`
启动它时。某部分运行在哪个域取决于谁启动了 `tgd`：

| 部分 | 进程 | 启动者 | boot 启动时的域 | host 会话中的域 |
|---|---|---|---|---|
| boot 触发器（固定命令行） | `sh -c`，位于 DJI 的 `upgrade_test` 下 | `start_dji_system.sh` → `product_config.sh` → `start_upgrade_test.sh -r` → `upgrade_test load_cmd` → `system()` | `start_dji_system` | — |
| `tgd boot` / `tgd start`（启动器、监督者） | `tgd` | init（`boot.rc` 中的 `tinkerglass_boot`，在触发器的 `ctl.loadrc` 之后） / 通过 `runcon` 的 ADB shell（`tg start`、安装、临时安装、应用） | `dji_services`（exec 标签 `dji_services_exec`） | 也是 `dji_services` |
| `tgd status`、`commit`、`arm` 等 | 短生命周期的 `tgd` | core.link，为某个请求（或手工通过 ADB shell） | — | 服务器的域：会话中为 `dji_services`，host 自己的服务器为 `su` |
| 改过的 UI | `dji_glasses`（DJI 的二进制），`tgd` 的子进程 | `tgd`（fork、exec 带 `LD_PRELOAD`） | `dji_services` | `dji_services` |
| 加载器、`core.display`、`core.menu`、mod 库（`background`、`sounds`） | 在该 `dji_glasses` 内 | `LD_PRELOAD`（加载器在前） | 与 UI 相同 | 与 UI 相同 |
| 应用：`core.settings`（`tinkerglass_settings`）、PC Display（`pcdisplay_bridge`） | 它们自己的进程，`dji_glasses` 的子进程 | `core.menu`（fork/exec，自己的会话，无 `LD_PRELOAD`） | `dji_services` | `dji_services` |
| hub（`tinkerglass_hub`，core.hub） | 它自己的进程，`tgd` 的子进程 | `tgd`（随会话启动，紧跟 UI 之后；带退避重启；随会话停止） | `dji_services` | `dji_services` |
| hub 的 IMU helper 和停止器 | 再次运行 hub 二进制（fork + exec）；helper 在自己的会话中 | hub（IMU 有订阅者时运行 helper，helper 死亡后运行停止器）；`tgd`（在留下 IMU 标记的会话结束时运行停止器） | 与 hub 相同 | 与 hub 相同 |
| 手工运行 `tinkerglass_hub -Z`、`pcdisplay_bridge -Z` | 短生命周期 | ADB shell（eyepiece-pc 的安全停止） | — | `su` |
| 原厂 UI | `dji_glasses` | init（`dji.glasses_service=1`） | `dji_services`；`tgd` 为会话停止它，之后重新启动 | 相同 |

后果：我们的一切都运行在 `dji_services` 中，即原厂 UI 自己的域，因此 DJI 为其 UI 写的策略
就是我们的代码得到的（见上面的标签选择以及 [safety.md](safety.md) 中已知的限制）。
SELinux 对所有这些都处于 permissive（safety.md，I8）：`tgd boot` 在其 boot 关卡通过后
通过 `/dev/mem` 清除内核的 enforce 标志（标签为 `device`，`dji_domain` 可以映射），
而 host 自己的服务器在通过 ADB 启动时为以原厂启动的眼镜切换它（host 会拒绝切换失败的眼镜）。
眼镜上没有原厂域记录拒绝日志，因此这对 DJI 的服务没有任何改变；
mod 需要它（例如对相机服务执行 `ptrace`）。`core.display` 和其他库
从不作为自己的进程运行：菜单修改 EW 对象，`core.display` 更改
GUI 平面的混合，这两者都只能由 UI 进程完成。
`dji_glasses` 自己的子进程（DJI 的 helper）可能继承 `LD_PRELOAD`；加载器和
`core.display` 在任何未初始化它们的进程中保持不活动。

hub 的 socket：策略允许 `dji_domain` 连接自己的 Unix socket，并允许
`dji_services` 在 `system_data_file` 目录中创建 socket 文件以及执行自己的
二进制，因此 hub 可以为自己的 helper 重新执行自身。ADB shell 的 `su` 只能在 permissive 时
连接 `dji_services`，而会话始终如此。

## 决策

### 菜单框架和显示叠加层

为每块共享基础设施考虑过的选项：

| 选项 | 优点 | 缺点 |
|---|---|---|
| 烘焙进加载器 | 一个文件，始终存在 | 加载器（安全关键部分）变得依赖固件：EW 符号或 HAL 函数变化会破坏每个会话，而且损坏的钩子无法单独跳过 |
| 可选 mod | 灵活 | 用户可能取消选择其他 mod 需要的内容（"requires overlay"）、UI 中需要处理依赖 |
| 独立进程中的服务 | 崩溃隔离 | 对这两者不可行：菜单在 `dji_glasses` 内修改 EW 对象，并且只有拥有显示平面的进程可以更改其混合 |
| **核心模块 + 服务注册表**（选中） | 加载器保持通用且极小；每个核心模块是独立的始终安装的 `.so`，可以单独失败或被跳过；mod 使用带版本的 C API 而非符号 | 三个小文件而非一个 |

结果：

- **`core.menu`**（`device/core/menu`）。条目来自 mod manifest（`menu` 块）：
  host 将它们写入版本的 `menu` 文件，`core.menu` 在启动时读取；只有核心
  条目进入 DJI 的 More 菜单（Goggles N3 没有该菜单：主菜单），mod 的条目在 tinkerglass 控制台中。因此 App mod
  完全不需要 `.so`。点击用 `posix_spawn` 和 `setsid` 启动 mod 的二进制，
  不使用 shell 字符串。需要动态条目的 mod 调用 `menu` 服务。`Postreload` 按名称解析
  （`MxBindableAbstractMenu_Postreload`），而不是按 vtable 槽位，并且没有
  条目数量限制。
- **`core.display`**（`device/core/display`）。原子 `push_frame` detour（用于
  健康检查的帧计数器，找到 GUI 平面）、GUI 租约（应用在
  `run/display/gui_hide` 上持有 `flock`，其行给出 GUI 的 alpha 和应用按键：0 隐藏 UI，
  大于 0 时以该不透明度在应用画面上显示它；当锁消失时（包括
  应用死亡时），原厂 GUI 恢复）、`EVIOCGRAB` 拦截（使应用可以在
  策略允许的地方抓取按钮）、按键过滤器（UI 自己对输入设备的 `read`/`__read_chk`
  会失去应用拿走的按键：UI 隐藏时是所有按键，UI 显示且不忙时只失去租约的按键，
  适用于不 `EVIOCGRAB` 它们的应用（enforcing 下 `dji_services` 不能如此）；一次释放
  只在 UI 收到一次按下之后才通过）、UI 的忙碌状态（`run/display/ui_busy`：其菜单、
  面板、快捷栏或对话框显示；通过导出的 `__vmt_` 符号按类找到）、
  当显示的 GUI 位于应用画面之上时抑制主画面（
  背景层的不透明度，设为 0 再恢复：绝不使用其可见性，UI 会将其读回为
  状态；隐藏该层曾将 UI 的按键焦点移到它上面并可能使 UI 空白），以及
  按请求截图（`run/display/screencap.req`）。
  控制台键：在主界面按 LEFT 打开控制台。把关的是 DJI 自己：根的
  光标键处理器只在根的焦点是其 `DuOSDView` 子节点时生效（菜单、抽屉、
  快捷栏或对话框打开时焦点在别处），并且主界面上它对 Left 什么也不做。
  UI 线程发布该状态；按键过滤器只在它成立、没有弹窗显示且没有应用的租约拿走
  LEFT 时，才不让 UI 收到 LEFT 按下、其重复和释放（隐藏的 GUI 拿走所有按键；像 analog 那样显示 GUI 的租约，
  只拿走它声明的按键），并且 worker 给 core.menu 留下一个针对 `core.settings` 的启动请求
  （写入者 `display`，以 `TG_LAUNCHED_BY=menu` 启动，如同点击）。在控制台启动时再次按下
  会启动第二个实例，它无法取得弹窗锁并退出。若 core.display 的 `console_key`
  设置关闭（默认开启），LEFT 会原样到达 UI。每个新弹窗从右边缘滑入
  （在 `limits.popup_slide_ms` 上 ease-out），在 UI 线程上移动；期间复制的帧
  在弹窗自己的坐标中被作废。
  它还绘制状态药丸（`badge.h`）：位于 DJI 底部读数左侧的卡片，高度与
  其图标相同（`contract/device.json` `status_badge`），按 Home 顺序显示 mod 声明的药丸
  （mod.json 中的 `home.pills`，[mods.md](mods.md#home)）。只要其写入者存活，
  每个药丸就是 mod 状态文件中的一行 `pill=`，否则是灰色声明的 glyph。灰色药丸
  是柔和的轮廓，有色药丸是带深色文字的实心填充。core.display 自己的 `status_icons`
  设置选择显示全部（默认）、仅有色或都不显示。worker 每 `poll_ms` 读取一次
  状态文件；只有变化才会向 UI 线程提交新卡片，UI 线程在 UI 的根节点中替换
  一个禁用的组（从不获得焦点、不接收按键），并将打开的弹窗重新堆叠在
  其上方。当应用持有 GUI 租约或 UI 忙碌时它被隐藏。
  叠加卡片是单个 mod 的常驻画面，方式相同，即 analog 的接收 HUD：
  mod 在 `run/display/overlay.lock` 上持有 `LOCK_EX`，并将 `tg_popup.h` 帧发布到
  `run/display/overlay`（`tg_popup_write_card` 接受已预乘的像素）。worker
  将每个新帧提交到 UI 线程，UI 线程在根节点中保留一个禁用的组，只复制
  变化的部分。当 GUI 隐藏（alpha 为 0 的租约）、UI 忙碌或弹窗显示时它消失，
  并随锁消失；像 analog 那样显示 GUI 的租约保留它。新的
  位置是重命名覆盖旧文件的新文件。
  其 `double_tap` 设置（`doubletap.h`）关闭 DJI 打开 Real View 的双击。
  点击不是按钮事件：MCU 在总线上发送它（UI 命令集 `0x53`，id `0x02`，键码
  10），而 `libapp_util.so` 中的 `UserInputManager::handleUserInput` 调用
  `VstManager::triggerNormalVstToggleRequest`，或在虚拟 liveview 中调用
  `VirtualLvManager::triggerVirtualToggleRequestByIMU`，两者都通过该库的 GOT。core.display
  将这两个槽指向一个过滤器，在设置关闭且 Real View 关闭时丢弃点击；会关闭它的点击则通过。
  来自 `test:7` 客户端的相同消息
  （`dji_mb_ctrl -S test -R diag -g 28 -t 0 -s 0x53 -c 2 -a 40 000000000000000000000000000300010a0000`）
  对测试来说就是一次点击。DJI 只在接近传感器看到头部时才打开 Real View。

### 失败处理：回退到原厂，指出可疑对象

没有按 mod 的隔离。任何失败都以原厂 UI 结束，日志会说明哪个 mod 最可能
负责：

- 加载器在每个 mod 初始化前写入面包屑（`run/breadcrumb`）；初始化期间死亡
  会指出该 mod；
- 加载器中尽力而为的崩溃处理器记录出错地址和包含它的库
  （`run/crash`），然后链接到之前的处理器；
- `tgd` 将两者复制到 `state/last_crash`（在之后的启动健康时再次移除）和日志中；
  Web 应用显示 "Mods stopped after a crash. Suspected: <mod>"，并提供 "Reinstall without it"
  （一次正常的重新安装）。

按 mod 隔离会增加状态、重试和部分会话，而用户无论如何都能一键解决。

### 健康检查

当 `dji_glasses` 启动 35 秒后，进程仍是 `tgd` 启动的那个，并且加载器报告每个预期模块
都已初始化（`run/health`，在 10、20 和 30 秒写入），一次启动就算健康。
UI 推送的帧数会被记录但不被要求：屏幕关闭时（存在传感器）UI 可能
不渲染。从未达到健康的启动（崩溃、挂起或用户在 35 秒内断电）会使 boot 尝试计数器增加；
两次这样的启动会移除触发器并暂停 boot 启动，直到重新 arm。

host（`tg` 和应用，`host/core/src/session.ts`）会*更早*将 mod 显示为正在运行：
只要加载器报告属于 `tgd` 启动的 UI、说明每个模块都已加载并且 UI 绘制了
帧。加载器每秒检查一次，并在条件满足时立即写入报告（也会超过
时间表，针对绘制较晚的 UI），除契约的 10/20/30 秒之外；中间不写（`run/`
位于闪存）。这只是显示：finalize、arming 和回滚决策等待
`healthy=1`，并且在早期报告之后死亡的启动也会像其他任何启动一样回滚。

### mod 运行中的更新

`tgd` 从不停止比 `ui_settle_s`（15 秒；见 safety.md）更年轻的 UI。先停止会话的更新
会让原厂 UI 回来，因此下一次启动会等待那个年轻的原厂 UI：每次更新
约 13–15 秒。现在正在运行的会话就地切换：host 在会话运行期间上传并 commit
（commit 将新版本写在正在运行的版本旁边并切换 `current`；正在运行的 UI 保留其已映射的文件），
然后写入 `run/switch.req`。
`tgd` 加载新版本（index、preload、hub），停止菜单的应用、hub 和
改过的 UI（它已过稳定时间），丢弃旧版本为其下一个 UI 留下的内容
（`run/launch.after-*`，其 id 指出旧版本的条目，以及 `run/reload.req`），并
立即启动新版本的 UI，中间没有原厂 UI；新 UI 的 core.menu 会丢弃
它之前的所有启动请求。健康检查、finalize 和回滚与启动时相同。不就地切换的：
在 RAM 和 `/vendor` 之间移动（commit 此时会停止会话）。

新的 `tgd` 会接管。切换之前，监督者比较其自身二进制（`/proc/self/exe`）
的 sha256 与新版本的 `bin/tgd`。不同时，它像切换时那样停止 UI、hub
和应用，并 exec 新的 `tgd start`：pid 相同，因此 init 的服务、
会话锁和 core.link 对会话的视图保持不变；其描述符是 close-on-exec，
因此新的 `tgd` 会重新取得锁。新的 `tgd` 立即启动新 UI（旧 UI 已
过稳定时间）。`--handover` 告诉它没有 UI 在运行：切换期间请求的停止
对它来说不算过期，当它不启动时（那个停止、kill 开关、失败），它会启动
原厂 UI。这使通过会话连接（USB 链路）的更新能够在不使用 ADB 的情况下更改 `tgd`：
core.link 随会话重启，USB 功能保留（它们属于 `tg-usbd`，而不是
会话），客户端在同一接口上重连，无需重新枚举。
`run/session` 写明监督者的构建（`version=`）：没有它的监督者早于
切换请求，因此 host 会改为停止并启动它。尚未健康的 boot 会话
在切换时算作良好启动。重启正在运行的
会话（`tg start`、应用的 Restart）以同样方式使用 reload 请求。

### 启动应用：启动请求

`core.menu` 为启动请求启动条目的应用，即文件 `run/menu/launch-<writer>-<pid>-<n>`，
包含 `<entry or mod id> [args]`：与点击相同的环境和 SELinux 域
（`dji_services`），参数在条目自身的参数之后。控制台、tgd（reload 后）、core.link
（PC Display 面板、eyepiece-pc）和 `tg dev open` 写入它们；从 ADB shell 启动的应用
则以 `su` 运行，使用 shell 的环境。每个写入者一个协议
（`device/sdk/tg_request.h`）：请求有自己的名称，因此互不替换；它
被写为 `.<name>` 再重命名到位置，因此 `core.menu` 永远不会读到半个；
`core.menu` 通过在读取前精确重命名该文件走它来认领（每 100 ms）；
等待请求被取走但放弃的写入者会移除自己的文件，绝不移除别人的。
这些请求需要 mod 正在运行；新的 UI 会丢弃它之前未读的请求。

### 没有 panic 组合键

冻结但"健康"的 UI 通过断电并按 BACK（boot 绕过）或通过在 boot 后 30 秒内断电两次
（尝试计数器）来处理。会话期间的按键组合需要
一个在 UI 旁边读取输入的进程，并且与应用抓取按钮冲突，且没有
额外的安全性。

### `/vendor` 上的上一版本

安装将新版本写在正在运行的版本旁边（作为 `.build-<dir>` 直到完成），然后
切换 `current`。每次 commit 都返回新的 install ID，即使它重用
同一目录，并首先将其原子写入唯一的 receipt `state/install_id`（目标、
ID、目录、回滚目标）；此设计的测试构建遗留的第二个槽位 `state/install_id.next`
也随之移除。回滚目标是最后一个已知良好的版本：在一个仍在等待健康的版本之上
commit（包括同一版本）会保留该版本的目标；否则它是被替换的版本。
在该目标待定期间，RAM 试用无法隐藏真实更新。一旦健康完成
运行，完全相同的重新安装就没有上一版本。当前版本没有匹配的 receipt（receipt 写入后
切换失败、回退、中间有 RAM 试用）是未知的：它需要一次全新安装来稳定或
回退，并且 commit 不会为它删除其他版本（其回滚目标可能就在其中）。
如果 receipt 重命名成功但其目录同步失败，失败会报告新的 ID
和回滚目标；它现在可用但未确认持久。更改的固定 boot rc 会
先暂存，并且只在选中 `current` 之后才发布（或对无 rc 版本移除）。如果
中间断电在无 rc 版本上留下旧 rc，`tgd boot` 保持原厂。
监督者记录它实际启动的目录，包括就地切换之后。
host 等待该目录的健康检查，然后发送 `tgd settle <new> <id> arm|disarm`。
在 `/vendor` 被锁定时，`tgd` 会检查目录、安装 ID、目标（RAM 或真实）以及
活跃会话匹配的健康报告，然后才
删除旧版本并应用请求的 boot 设置。清理警告不会使
安装失败；恢复只读或应用 boot 设置失败会。host 报告该版本
已健康启动，不会因完成失败而回滚它。如果健康失败，
`tgd revert <new> <id> <previous>` 在停止会话并恢复 commit
返回的上一目录之前，检查同一 receipt 和上一版本的目录
及匹配的索引。为正在运行的进程保留的较旧目录
不是回滚目标。

**混合版本：** 使用此协议的 bundle 具有 `bundle.json` schema 2。旧 host
只接受 schema 1；新 host 只接受 schema 2。两者都在本地读取时拒绝
不兼容的 zip，在暂存、停止会话或更改 `/vendor` 之前。请使用与 bundle 同一发布
版本的 CLI 或 Web 安装器。更新已安装的旧版本
受支持：commit 运行**新暂存的二进制**，而不是正在被替换的那个。
没有从被拒绝的 `settle` 或 `revert` 回退到无防护命令的路径。

**降级：** 降到第一个具有控制协议 2 的版本（0.4.0 之后的发布）以下
不受支持：较旧的 `tg` 或应用无法读取这样的安装。用较新的版本
卸载（设置和数据保留），然后用较旧版本自己的 `tg` 或应用安装较旧版本。
从该版本起，用较新 host 安装较旧版本必须继续工作，因此每个
后续版本都保持三样东西兼容：

- 上传 stage 布局（`tmp/stage-<16hex>/files/...`，如 host 填充的那样）以及 bundle 自己的
  `tgd commit <stage> [--ram]` 接口（其参数、退出码以及它写入的 receipt
  `state/install_id`）：core.link 暂存，旧 bundle 自己的 `tgd` 执行 commit；
- core.link 通过运行 `tgd` 回答的请求：命令、其参数和退出码
  （见下文）保持不变；
- bundle 格式：较新 host 读取该版本及以后每个版本的 bundle（`bundle.json`
  只增加字段，schema 检查接受较旧的值）；
- 状态文件（`state/`、`config/`、`run/`、索引）：它们只增加字段或行，没有
  任何一项改变含义，因此旧版本能读取新版本留下的内容。

就地切换会重启 UI 和 mod，而不是会话的 `tgd`。其旧可执行文件，如
`tg-usbd` 或被某个子进程仍映射的 mod 库，必须保持链接：ext4 拒绝在存在
打开且未链接的 inode 时将 `/vendor` 重新挂载为只读。监督者在共享安装锁下
打开所选版本的索引，并在该版本使用期间保持打开，包括
启动新 UI 之前的等待。切换会在下一个监督者 tick 重试忙锁；
它从不等待在需要监督者停止的卸载之后。删除版本之前，`tgd` 会探测每个
文件是否有独占的 Linux 文件租约。忙文件或检查失败会使整个版本
保留在已发布的名称下（尚未切换的会话通过绝对路径从它启动）；之后的
prune 在空闲后删除它。空闲的会立即删除，早期构建的空闲残留
（中止 commit 的 `.build-*`；`.tmp-*` 和 `.retired-*`，撤回版本的早期名称）也一样。

租约无法看到在探测前刚解析路径的打开或 exec：内核
稍后才将其计为读取者（`do_dentry_open`），没有时间界限。每次会话启动
都在共享安装锁下解析其版本，并在释放锁前持有 pin，因此
在 prune 命令持有独占锁时没有启动处于该窗口。剩下的是外部的
零散 exec，例如那时通过 ADB 运行 `current/bin/tgd`。如果它真的碰上，
效果正是探测所防止的失败：被删除的 inode 保持打开，只读重新挂载
失败，`vendor_ro()` 报告 `/vendor` 不是只读，重启会清除它。

忙版本会占用 `/vendor` 空间直到其程序结束（最晚一次重启）以及
下一次安装、finalize、回滚或卸载。空间不足的 commit 会删除空闲残留；
有有效 receipt 时它保留 `current` 及其待定回滚目标，并删除其他空闲
版本。如果当前安装没有可信的 receipt，它保留所有已发布版本；没有
当前版本时它可以删除它们。在 RAM 试用期间，空间不足的真实 commit 会被
拒绝；试用结束后可以重试（重启或 `tg dev push --undo`）。

卸载从停止会话之前起持有独占 `/vendor` 锁，直到 `current` 和运行树被移除。
正在启动的监督者持有共享锁，直到它持有 `session.lock`、清除了过期的
停止请求并解析了版本。因此卸载要么看到一个可停止的会话，要么在该启动读取 `current`
之前完成。仍在使用中的版本（之前的 `tg-usbd`、一个保持其版本打开且不停止的 init 服务，
因为停止会切断 USB 和 ADB）留在 `/vendor` 上；它不再运行且永远不会再次
启动，下一次安装会删除它。`current` 消失后，host 的下一次卸载会从
`/data/local/tmp/tinkerglass-tgd.<hex>` 运行残留版本自己的 `tgd` 副本
（从 `/vendor` 运行的较旧 `tgd` 会删除自己正在运行的二进制，打开的 inode 使 `/vendor`
保持可读写直到重启；在硬件上见过）。它的 prune 删除所有空闲版本；
仍存在的目录计为使用中。
boot 从不等待此锁：发生竞争时它让原厂 UI 继续运行，而不是
晚采样 BACK。在安装器可能正在 disarm 或卸载时，它不会重新植入已消耗的
触发器。安装器拥有该决策；如果它不重新 arm，host 可以显式恢复
boot 启动。手动会话准入可以等待。
它删除空闲版本并报告还有多少忙版本处于惰性状态（无 `current`、无 boot
rc）；一个不剩时它会移除 `/vendor/tinkerglass` 本身。没有 `current` 时 host 找不到
`tgd` 可运行，因此只有下一次安装会移除这样的版本。
在 RAM 试用中，同样的规则适用于其 tmpfs 内部；那里的忙版本在试用
结束时删除。启动和 boot 从不为了清理而重新挂载 `/vendor`。

### USB 模式

boot 启动会在 mod 接管 UI 后约 3 秒将眼镜置于 tinkerglass USB 模式
（`tg dev usb on|off`，默认开启；`tg dev usb switch` 立即进入）。
没有 boot 启动时 host 可以请求进入：
`tgd usb switch`（在会话的域中运行，像 `start`；Web 应用的 Install 步骤、
概览页上的 "DJI USB mode" 芯片和 PC Display 面板使用它；`tg install`、`tg start`
和 `tg boot on` 也会；`tg dev usb off` 永久关闭该模式）。真实安装将其作为自己的步骤之一，
在 commit 之后、会话开始之前（host/core 中的 `install()`，因此 `tg` 和 Web 应用
共享：`enterUsbMode`，它还会重启从 shell 启动的会话）。当没有 boot 执行过时，
tgd 先让 init 解析 `boot.rc`（函数和 `tg-usbd` 来自它；`boot.rc`
响应 ping 以表明已加载），并启动 init 服务 `tinkerglass_usbswitch`
（`tgd usb enter`）。它必须是 init 的：`sys.usb.config=none` 会停止 adbd，而 init 会杀死
adbd cgroup 中的所有进程，包括 ADB shell 的 setsid 子进程以及从它启动的会话
（第一次尝试来自分离的子进程，结果 USB 未绑定且眼镜黑屏）。服务
在 tgd 应答后约 3 秒切换，这会结束 host 的 ADB 连接。眼镜以同一 USB 设备
回来（相同 VID/PID；只有 bcdDevice 和接口不同），因此浏览器的访问权延续，
页面通过控制链路自行重连。该模式随后持续到眼镜重启。临时安装没有
`boot.rc`，因此无法切换。接口：

| 接口 | 功能 | 用途 |
|---|---|---|
| 0–1 | DJI 的 RNDIS | 眼镜的 USB 网络（192.168.60.2，由 DJI 自己的服务设置），与原厂一致 |
| 2 | DJI 的大容量存储 | SD 卡，与原厂一致 |
| 3 | DJI 的 bulk 通道，未改动 | Goggles 3 上未使用 |
| 4 | DJI 的 bulk 通道，未改动 | DUML（`/bulk/pc`） |
| 5–7 | `ffs.tgp5`–`ffs.tgp7`，占位符 | 无：没有端点，它们只保留编号 |
| 8 | ADB | 维护；无需 DUML 启用即可启动 |
| 9 | `ffs.tgc0`，link 0 | 控制链路的一个连接（见下文） |
| 10 | `ffs.tgc1`，link 1 | 相同 |

接口 0–4 是 DJI 原厂模式的接口，包括端点地址（DUML 保持 OUT 0x04 /
IN 0x85）。两个 link 接口相同（`ff/54/01`，相同字符串），不按
编号分配角色：host 认领编号最小的空闲接口，Web 应用只认领第一个，`tg screencast`
认领编号最大的空闲接口（因此它将第一个留给 Web 应用）。每个 USB 接口由一个程序持有，因此两个
程序可以同时连接（Web 应用和 eyepiece-pc）。值：`contract/device.json` `usb.*`。

- **端点预算。** 控制器有 11 个 IN 和 11 个 OUT 端点（硬件限制），而
  DJI 的原厂模式已使用其中大部分。DJI 在 3、5、6 和 7 上的 bulk 功能在 Goggles 3 上从不
  打开（只有 4，即 DUML 会；DJI Assistant 也只使用 4），但编号必须
  保留：DUML 必须保持接口 4，DJI Assistant 的 Windows 驱动按编号认领 3–7。
  因此 DJI 的功能留在 3，而我们的占位符（不消耗端点）占用 5–7。它们
  看起来像 DJI 的 bulk 接口（`ff/43/01`，"BULK Interface"）且不携带 MS OS 描述符，
  因此 Windows 永远不会在那里绑定 WinUSB。该布局使用 8 个 IN 和 7 个 OUT 端点。
- **RNDIS 是模式的一部分。** USB host 串流器（Cosmostreamer、Openstreamer）使用
  眼镜的 RNDIS 网络，并像原厂一样通过 UDP 端口 9003 接收实时画面。DJI 自己的
  服务配置 `rndis0`；host 取 192.168.60.1。
- **SD 卡行为与原厂一致。** 模式名（`sys.usb.config`）包含
  `mass_storage`，因为 DJI 的 `vold` 只有此时才将卡放入大容量存储功能
  （它在名称中搜索该词）。当 host 配置 USB 时，`vold` 从眼镜卸载卡
  并将其导出；当 host 离开时，眼镜收回它。因此在 PC 连接时
  眼镜没有卡（不能录制、没有相册），与 DJI 自己的模式完全一样。
- **Windows 无需驱动步骤即可绑定 WinUSB。** 我们的每个接口都是独立的单接口
  FunctionFS 功能（Windows 的复合驱动在多接口功能上会以代码 10 失败），
  携带 MS OS 描述符（`WINUSB` + `DeviceInterfaceGUID`）；该模式有自己的
  bcdDevice，因此 Windows 会请求它（接口集变化时就要新的：Windows 按 VID、PID 和
  bcdDevice 缓存描述符）。我们带端点的接口从不位于 3–7：DJI
  Assistant 的驱动认领那些编号。在此内核上，FunctionFS 的 MS OS 标志是第 4 位
  （第 3 位是 SuperSpeedPlus）。
- **谁做什么。** `tgd boot` 在每个 boot 关卡之后设置 `dji.tinkerglass.usb`；init
  （`boot.rc`）创建并挂载功能并启动 `tg-usbd`，后者只持有它们的
  `ep0`。它先写入占位符的描述符：它们没有端点文件，因此 `tgd`
  对 link 接口端点存在的检查也覆盖它们。端点存在后，
  `tgd` 像 DJI 切换自己的模式那样设置 `sys.usb.config=tinkerglass,rndis,mass_storage`，
  检查它是否绑定，否则恢复之前的模式。`boot.rc` 额外的 `none` 动作
  移除我们的 link（DJI 的移除 f1–f8，我们的移除 f9–f10），因此 DJI 的模式（DUML 启用）
  干净地恢复。
- **新布局需要重启。** init 保留它解析的 `boot.rc` 直到下次 boot。其
  setup 动作首先将 `dji.tinkerglass.usb_layout` 设为其模式名；当功能存在
  但该值不是此版本的模式时（没有重启的更新），`tgd` 拒绝
  切换。当该值与已安装的 `boot.rc` 设置的值不同时（0.5.0 之前没有），
  其状态报告 `usb.restart`，因此 host 较新的服务器能正确判断较旧的安装；
  Web 应用将其显示为 "Restart the goggles once"。跨布局更改回退后，
  较旧的 `tgd` 无法分辨：请断电一次。
- **`tg-usbd` 比会话更持久。** `tgd stop` 不碰它。如果它死亡，功能暂停
  （`no_disconnect`）；init 重启它，内核随后解绑 gadget，新的 `tg-usbd`
  重新绑定模式（约 2 秒没有 USB）。

### 控制链路

`core.link`（`tinkerglass_link`，由 `tgd` 随每个会话启动）用
[contract/tinkerglass-control.proto](../../contract/tinkerglass-control.proto) 的协议服务于两个 link
接口（小帧中的 protobuf，每次 bulk 传输一帧；眼镜上使用 nanopb，
[link.ts](../../host/core/src/link.ts) 下使用 ts-proto 生成的代码，eyepiece-pc 中使用 prost；`tg dev proto`
重新生成两者，而 `tg dev proto --ts-only` 仅使用 Node 重新生成 TypeScript）。
CI 检查生成的 TypeScript 与已提交文件一致。客户端用它做所有事情，
包括开发工具的 root shell；ADB 只承载 host 自己的服务器
（见下文）和 `tg adb`。

两种连接，相同的帧和相同的处理器（包括事件和流）：

- **会话的**：tinkerglass USB 模式的两个 link 接口，在会话运行期间；
  每个都是自己的连接。
- **host 自己的服务器**，通过 ADB：host 将其自身 bundle 的 `tinkerglass_link` 推送到临时文件夹（见上文），并
  在它保持打开的 ADB shell 中启动 `tinkerglass_link --socket <name>`（一个随机名称）
  （[adblink.ts](../../host/core/src/adblink.ts)）。服务器移除其他构建的 `host-*` 文件夹，
  在抽象 Unix socket `@<name>` 上监听，打印 `listening <name>`，并服务于连接的
  那一个客户端：`tg` 通过 `adb forward tcp:0 localabstract:<name>`（完成后再次移除），
  Web 应用通过 WebADB 自己的 socket 到 `localabstract:<name>`。当该客户端离开时、
  当 `limits.link_accept_ms` 内无人连接时，或其 shell 的
  stdin 关闭时（host 或其 adb 走了），它退出，因此永远不会被遗留；第二个客户端
  会被拒绝。不使用 stdin 和 stdout：Windows 的 `adb.exe` 将它们视为文本（其 stdin 在 0x1a 停止，
  stdout 将 LF 变为 CRLF），转发的 socket 不会。它每个客户端记录一行（其名称、
  `adb`、其协议）以及拒绝和错误。它不需要会话，并且在没有任何安装、安装损坏或
  较旧安装（0.1.1 到 0.3.0 将数据保存在 `/data/vendor/tinkerglass`：当它是唯一的树，
  或安装了 0.3.0 或更旧版本时（如降级或回退后），它读取该树）的情况下也能工作。需要会话的请求（`reload`、`power`、会应用的 `set_config`）
  在没有会话时回答 `CODE_NO_UI`。

版本精确匹配。`Welcome.protocol` 是服务器的协议，即
`Protocol` 枚举的最高值（0.1.1 到 0.4.0 为 `PROTOCOL_V1`，之后为 V2）。服务器对另一协议的
`Hello` 用其 `Welcome` 回答，然后带原因 `Closing`，不再服务其他内容。
没有 `Hello` 的连接（客户端在新服务器切换时保留了它，如版本切换中那样）
会收到一个告知其重连的 `Closing`，并且在它发送一个之前不被服务。
得到较旧协议的客户端不使用链路：Web 应用停留在 ADB 上，并且只提供更新，
直到更新的 tinkerglass 运行。较新的协议是错误（"update the app"）。
通过 ADB，服务器是 host 自己的，因此版本总是匹配。协议在不带兼容代码的情况下
变化：只有眼镜需要可更新，而不是服务旧客户端。

冻结规则：一旦带某协议的版本发布（`v*` 标签），其 schema 就冻结。之后对消息的
任何更改都需要新的 `Protocol` 值。`Hello`、`Welcome` 和 `Closing`
永不改变，因此每个版本都能对彼此说 "update"。`tg dev proto --check-bump`
将 schema（去除注释和空白）与最新的 `v*` 标签比较；CI 在获取标签后运行它，
没有标签时失败，本地则跳过并给出提示。

| 请求 | 作用 |
|---|---|
| `status` | 构建、应用以及 tgd 自己的状态（`TgdStatus`，会话的模式和健康在 `session.info` 中）：core.link 链接 tgd 的 `state.c`，并用与 `tgd status` 作为文本打印的同一函数填充它。全程有类型：`run/session` 和加载器的 `run/health` 作为 `SessionInfo` 和 `LoaderHealth`，mod 的类型和会话的模式作为枚举；面向人的文本（上次 boot 和崩溃）或来自其他程序的词（init 的原厂 UI 状态）则为文本 |
| `get_config` / `set_config` | mod 的设置，通过唯一的写入者（见下文）；带 `apply` 时，非 live 的更改会重新加载 UI |
| `read_file` / `write_file` | 会话可以读取的任何文件；可以写到除 `/system` 和 `/vendor` 以外的任何地方，仅整文件（写在其旁边，最后重命名）——除了防止事故之外没有任何限制：ADB 本来就是 root |
| `get_manifest` | 一个已安装 mod 的 `mod.json`，与安装所写的相同（`manifests/<id>.json`，紧凑，最多 `limits.mod_manifest_max`）：其设置、帮助、秘密、条件和任何后续字段，不含 bundle（eyepiece-pc、手机应用）；眼镜自己的代码改为读取基于行的 `settings` |
| `disk_usage` | 已挂载的块设备及其空间 |
| `reload` | 带 mod 的新 UI（`run/reload.req`） |
| `launch` | 一个应用，如同点击菜单启动它（见下文） |
| `power` | 重启，或像电源按钮那样关机：会话执行它，如同 `tgd power`（`run/power.req`；它先停止应用、hub 和链路，因此回答在链路关闭之前到达；没有会话运行时为 `CODE_NO_UI`） |
| `start`、`stop`、`boot`、`rollback`、`uninstall`、`leave_ram`、`usb`、`journal` | `tgd start`、`stop`、`arm`/`disarm`/`safe`、`rollback`、`uninstall [--purge]`、`leave-ram`、`usb on|off|switch`、`journal`（见下文） |
| `new_stage`、`commit`、`settle`、`revert`、`switch_version` | 安装：临时文件夹中的 stage、stage 自己的 `tgd commit`、带 receipt id 的 `tgd settle`/`revert`，以及用于运行中会话的 `run/switch.req` |
| `shell_exec`、`shell_open`/`input`/`resize`/`close` | 开发工具的 root shell（一次性命令和交互式 PTY，输出以 `ShellData` 事件流式传输）：供 Web root 终端、远程屏幕、文件拉取、`tg dev shell`/`snap`/`key`/`open`、`tg ui`、`tg logs --all` 和 `tg screencast --serve`/`--stop` 使用。每个 `shell_exec` 在自己的进程组和自己的线程中运行，因此接口继续应答（包括 Web 应用的状态轮询），其回答可能超过较早的回答；最多同时 `limits.link_shell_execs_max`（4）个（超过为 `CODE_BUSY`），在客户端选择的期限时连同其进程组被杀（`timeout_ms`，`CODE_TIMEOUT`，即使客户端没有读取其任何输出；0：无限制，如 `tg dev shell <cmd>` 发送的；host 的 helper 使用 `limits.link_shell_exec_ms`，60 秒，并稍微多等一会），或当客户端离开或再次说 Hello 时。回答在命令输出结束时到达：将子进程留在后台的命令会重定向其输出（`foo >/dev/null 2>&1 &`），否则回答会等待期限 |

客户端可以 `Subscribe` 事件：`status`（会话的运行文件或 tgd 的状态改变）、
`config`（mod 的设置改变，来自任何客户端或眼镜菜单）和 `log`（
从订阅时刻起 tinkerglass 日志的新行，`LogLines` 中的完整行；`tg
logs -f` 使用它）。事件指出改变了什么；客户端请求新状态。每个连接有自己的事件线程，因此停止
读取的客户端只阻塞自己的事件。会话的连接只在会话
运行时存在：客户端将 link 接口上的沉默视为"mod 未运行"。

**帧和连接。** 帧头携带通道：0 用于 protobuf 消息
（最多 16 KiB），1–255 用于在该连接上打开的流（原始字节，每帧最多
`limits.link_stream_chunk`，64 KiB）。每个连接 core.link 运行一个读取者（它读取
每个帧并将控制消息交给有界队列）、一个 worker（按顺序回答它们，
因此长请求（如 commit 运行 `tgd` 长达数分钟）会阻塞客户端的后续请求）、
一个事件线程、每个流一个 pump，以及一个独自写入端点的写入线程。发送者
在自己的缓冲区周围排队一个栈帧并等待其写入：没有复制，没有生产者
跨传输 I/O 持有锁，并且 pump 保持一个流帧在途，以便 host 流控
到达 mod。写入者在两个 FIFO 队列中保持帧完整，流帧在控制
帧之前，并且在连续 `limits.link_streams_max` 个流帧之后等待的控制帧（conn.c）；
每个 pump 最多排队一个帧，并且只在其流的最后一个帧
写入后才发送 `StreamClosed`，因此该事件跟随其流的每个帧，而 `StreamClose` 回答
可能超过其 pump 仍排队的那个帧，客户端会丢弃它（它在请求之前结束了流，
且通道不会立即重新分配）。停止连接会
中断写入者并丢弃队列，因此停止排空的传输无法阻塞
清理。新的 Hello 或客户端结束会结束连接的一切（其流、shell
和命令）。在 USB 上，客户端的结束只能通过拔出来知道：带着线缆离开的 host 程序
（关闭的标签页、被杀死的 `tg`）会留下其流，以及 mod 的状态，
直到该接口上的下一个 Hello。此逻辑中没有任何传输特定的内容：读取者和写入者接受
连接的两个文件描述符，无论它们由什么承载。

**流。** host 用 `StreamOpen{service}`（mod 的 id）打开到 mod 的字节流；
mod 在 `run/<mod>/stream.sock` 上监听（[tg_stream.h](../../device/sdk/tg_stream.h)），core.link
在那里连接（最多 `limits.link_stream_open_ms`，2 秒，因此满的 accept 队列不能阻塞
worker）并回答 `StreamOpened{channel}`。带 `pid`（客户端的 Launch 回答了它）时它
检查监听者的凭据（`SO_PEERCRED`）并拒绝另一个进程（`CODE_NOT_FOUND`）：
仍在监听的较旧实例在启动的实例启动期间永远不会接管流。字节双向按原样传输，在该
通道的帧中。流在 mod 关闭其端时、以及
连接结束时以 `StreamClose` 结束；core.link 从不等待 mod：它以非阻塞方式写入 mod 的 socket
（`limits.link_stream_buffer`，1 MiB 的 socket 缓冲区），并在其满时
丢弃流（`StreamClosed` "the mod stopped reading"），因此一个流永远不能阻塞
请求。每个连接最多 `limits.link_streams_max`（4）个；客户端在
读取者看到其连接结束时立即结束现有流。眼镜先发送流帧（视频永远不会等待
回答或事件；在连续 `limits.link_streams_max` 个流帧之后，等待的控制帧
继续）。host 保持一个帧在途，并在控制帧之前发送等待的流帧，因此
视频（PC Display）永远不会等待请求；请求最多等待 16 个流块（1 MiB）。
host 只关闭未读队列超过 `limits.link_stream_recv_max`（4 MiB）的流。客户端
持有一个连接并在其上打开所有流；第二个 link 接口供第二个
客户端使用（Web 应用和 eyepiece-pc 并排），而不是一个客户端的流。共享对
流几乎没有可测量的代价，除非同一连接承载繁重的控制流量（背靠背的文件
传输），而同时持有两个接口的客户端会将 Web 应用推到 ADB 上。
通过 ADB，流的工作方式相同，在 host 自己服务器的连接上。PC Display 和 Screen
Cast 以这种方式流式传输。

事件不是心跳：它们在变化时触发，而不是重复触发。因此 Web 应用在连接时
每 5 秒再次读取状态，而 WebUSB 的 `disconnect` 事件立即覆盖拔出的线缆。
连续两次读取失败（一次是暂时故障）会丢弃停止应答的控制链路并
通过 ADB 读取状态（当没有东西运行时其服务器也能工作）：在别处被停止或禁用的
会话随后显示为已停止，而不是最后一次见到的状态。ADB 传输会先重连。如果
两者都不应答，连接丢失：概览会说明并提供 Reconnect。眼镜
通过 USB 回来，或该按钮，会再次接上它们——如果 mod 应答则用链路，否则用 ADB。

状态还携带眼镜自己的电池（`tgd status`，因此 `tg status`、Web 应用的芯片
和每个链路客户端都能看到它）。其唯一来源是电池组的 MCU：dji_sys 大约每
两秒记录一次报告（`DUSS7F ... real_soc:97,bat_on_charge:0,...,temperature:250,...`），而 `tgd`
解析该日志的尾部——此构建上没有 `/sys/class/power_supply`，也没有电池服务。
会话的域和 ADB shell 都可以读取该日志（已测量）。

留给 ADB shell 的：只有推送和启动 host 自己的服务器（以及 `tg adb`）。每个
操作——读取、状态更改和开发工具（root 终端、`tg dev shell`、远程
屏幕、`tg dev snap`/`key`/`open`、`tg ui`、`tg logs --all`）——都通过两种传输上的控制
协议进行。Web 应用和 `tg` 使用相同的传输规则：先尝试 USB
link 接口（`tg` 用编号最小的空闲接口，Web 应用只用第一个），否则用 host 自己的服务器
回退到 ADB。
在 Web 应用中切换开发者模式停留在 USB 链路上，不切换到 ADB。`tg` 逐个接口打开
其 link 接口（Linux/macOS 上用 `node-usb`；Windows 上通过 `DeviceInterfaceGUID` 用
`koffi` + `winusb.dll`，接口编号最小的在前，避免 libusb 的整设备
打开）；`--adb` 或 `--serial=S` 强制使用 ADB，而读命令上的 `--pr`/`--bundle`
使用该 bundle 的服务器通过 ADB。当 `tg` 回退到 ADB 时，它使用本树的服务器（用
NDK 构建，并在 `device/` 和 `contract/` 未变时保留，否则使用此
commit 的 CI bundle）或 `--bundle`/`--pr`。

**回退规则。** 能工作的传输不被切换。当链路断开且没有操作
运行时，Web 应用按默认顺序再次连接——链路一次，然后用其自己的服务器 ADB——并保留
应答的那个；没有 ADB 时它继续寻找链路（mod 正在
重启）。Reconnect 做同样的事。只有一种情况跳过链路：此页面停止的会话连同其链路服务器一起
停止，因此没有可 Hello 的对象；页面直接转到 ADB，它
读取停止状态（Logs 和 More 标签页继续工作）。运行中的操作（install、start、stop）在
Web 应用和 `tg` 中都会自行重连：它尝试 USB 链路三次，然后回退到 ADB。
保持 enforcing 的 Goggles 3（host 的服务器无法切换 SELinux，见下文）会
立即被拒绝并给出原因，不会重试。

**被持有的链路。** Web 应用只认领第一个 link 接口，因此认领本身就会显示另一个标签页、另一个浏览器或
另一个程序中的持有者，而第二个接口留给
eyepiece-pc 或 `tg` 命令。被拒绝的认领会让页面停留在 ADB 上并给出原因（通常是谁
持有它），并且链路不会每两秒重试，因此页面永远不会在
传输之间切换；在对方放开后，Reconnect 是回来的方式。`tg` 取编号最小的空闲接口，
并在两者都被持有时说明可能的持有者。DJI Assistant 不认领任何接口。

被 Chrome 以 "an operation that changes interface state is in progress" 拒绝的认领不是
另一个程序：它是仍在进行中的状态更改——页面在丢失链路后自己的释放，
或片刻之前其 ADB 传输的关闭。那种情况会重试一两秒；只有
持续被拒绝的认领才报告为被持有的接口。Hello 失败的链路会关闭其
设备，因此该接口可供下次尝试使用，而不是看起来被认领。

头部跟踪不属于控制请求：PC Display 的位姿随其视频一起传输，在
其流中，在那里产生和使用。

### 变更：运行 tgd 的请求

`tgd` 仍然是 `/vendor` 和 boot 启动的唯一写入者。core.link 不写它们：对于
变更，它运行 `tgd <command>` 并用结果应答。同样的命令可以从裸
ADB shell（`tgd help`）运行，供调试眼镜的人使用。

**tgd 的命令行是纯文本。** 命令在 stdout 上为人们打印一行，并以
0（完成）、1（失败）、2（用法）或 3（部分完成：做了某事但未全部完成；该行说明
什么）退出。`tgd status` 打印 `name: value` 行。没有 JSON：host 改为从
core.link 获取有类型的数据（`status` 由 `tgd status` 打印的同一代码填充）。

**结果如何回到 host。** 服务器在子进程中运行 `tgd`（自己的会话，stdin
来自 `/dev/null`；`start` 和 `usb switch` 在会话的域中），并
读取其输出：

- 最后一行 stdout 成为 `Response.message`；退出 0 是 `CODE_OK`，其他任何是 `CODE_FAILED`
  （该行说明做了什么和没做什么）；
- 长命令（`commit`、`settle`、`revert`、`rollback`、`uninstall`）
  也将其日志行写入 stderr，服务器将每行作为 `Event.Progress` 发送，带
  请求的 id、步骤的文本和 `writing`（是否正在写入 `/vendor` 或 boot 触发器）；
  第一行指出命令（`tgd commit …`）；
- host 需要作为数据的内容，由服务器在命令后读取：commit 的结果
  （`Committed`：id、目录、回滚目标）来自 `tgd commit` 自己的最后一行，该行指出
  那次 commit 发布了什么（共享 receipt `state/install_id` 可能已经是第二次
  commit 的了）；回滚或 revert 前后的 `current`（`Rolled`）、卸载后留在
  `/vendor` 上的版本（`Uninstalled`）、USB 模式的文件和 `sys.usb.config`
  （`UsbState`）。

**结束链路的请求。** 有会话运行时的停止或 `boot never`，以及离开
运行中的 RAM 试用，会结束会话及其服务的连接（USB link 接口）。
在这样的连接上，服务器先回答 `CODE_ENDING`，在回答发送之后再运行 `tgd`；
然后 host 等待连接断开，重新连接（ADB，或在新会话运行后的链路）并
检查会话已停止。在会话的连接上对运行中的会话执行 revert 或卸载
回答 `CODE_NO_UI`：它们的结果（和进度）必须到达 host，因此
它先停止会话并通过 ADB 发送它们。host 自己的服务器（`--socket`，通过 ADB）
不是会话的：它在 `tgd` 完成后才回答。

**每个请求都有超时**，错误会指出请求：读 8 秒、写 10 秒、启动
30 秒、停止 40 秒、boot 20 秒、settle 60 秒、revert 90 秒、卸载 120 秒、USB 20 秒（
[link.ts](../../host/core/src/link.ts) 中的 `TIMEOUTS`）。commit 等待 10 分钟，远超任何测量值；
当超过或链路先断开时，其结果未确认（`CommitUnconfirmed`），而不是失败：
`tg` 说检查状态，应用保持 "may still be writing, do not switch off"
警告，直到一次状态读取显示 `/vendor` 再次只读。

**安装，逐步**（host/core 中的 `install()`，`tg` 和 Web 应用相同）：

1. 检查：状态、固件；
2. 准备：计划；无法就地切换的会话被停止；
3. 上传：`new_stage`，然后用 `write_file` 将每个文件写入 `<stage>/files/`。host 保持
   最多 8 个 12 KiB 的块在途（请求窗口），因此链路的往返不会
   决定速度（79 个文件、3.9 MB 的安装通过 USB 耗时 3.0 秒，约 1.3 MB/s）；
4. commit：stage 自己的 `tgd commit <stage> [--ram]` 写入 `/vendor`。这是危险的
   写入：进度行说 `writing`，`tg` 和应用在步骤结束前也这样说；
5. USB 模式：通过 ADB，真实安装将眼镜置于 tinkerglass USB 模式
   （`enterUsbMode`）；无法确认切换时，安装继续通过 ADB，并产生
   警告；
6. 启动：运行中的会话就地切换（`switch_version`；新的 `tgd` 接管，见上文），
   否则 `start`；
7. 健康：轮询状态直到新目录报告健康；
8. 完成：`settle`（旧版本删除，boot 启动按请求），或健康失败时
   `revert` 到上一版本。

**服务器中的 SELinux。** host 自己的服务器在带 `--socket` 启动且眼镜处于 enforcing 时
将 SELinux 切换为 permissive（通过 `/dev/mem`，如同 `tgd boot`；safety.md，
I8）。如果它保持 enforcing，它打印 `enforcing` 并以 3 退出，在监听之前，host
带原因拒绝该眼镜（`StaysEnforcing`）。Goggles N3 的服务器既不切换也不
拒绝（"两种布局，两个后端"）。

### mod 按安装是全有或全无

每个已安装 mod 都会被加载。选择 mod 发生在安装时，更新意味着用
相同选择重新安装，设置位于 `config/<id>.conf`（关闭的功能是设置，而不是
未加载的 mod）。测试过的配置就是已安装的配置，切换从不
写入 `/vendor`。

### 头部跟踪（IMU）

hub 中的一个提供者（见下文"共享硬件"），而非每个 mod 一个。已实现：PC Display 的
总线代码移入 `core.hub`，bridge 是 hub 的第一个客户端（它不再触碰
DJI 的总线）。已通过 host 测试；尚未在硬件上验证。

### 设置属于眼镜

所有可以在眼镜上设置的内容都在那里设置，因此每个设置只有一个位置，
没有需要同步的 Web 表单。Web 应用保留只有计算机能做的事：安装和
更新、上传（图片）、日志和报告、开发工具。在眼镜拥有
tinkerglass 设置应用之前，Web 应用针对 mod `config` 的表单仍作为后备。

### 眼镜上的 UI：设置为数据，应用为代码

| 内容 | 方式 | 原因 |
|---|---|---|
| 设置（开关、选项、数字） | **数据**：`mod.json` 中的 `config` schema，由 tinkerglass 设置应用（More 中的一个条目）渲染 | 每个 mod 统一的外观和摇杆模型；mod 无需运行任何东西即可显示其设置，因此损坏或崩溃的 mod 仍可被配置或关闭；CLI、应用和 agent 读取同一个 schema |
| 更丰富的内容（内容列表、实时视图、游戏、设置流程） | **代码，在应用自己的进程内**，使用 SDK 中的小型 UI 工具包（列表、文本、值、图片、对话框；绘制到应用平面上的缓冲区；字体来自 PC Display 文本代码） | 复杂 UI 需要真正的代码；在 `dji_glasses` 之外它无法冻结或崩溃原厂 UI |
| 对 DJI 自己屏幕的更改 | 只有 DJI 菜单中的条目（`core.menu`）和窄钩子（`background`） | 按 mod 修补 DJI 的 widget 对象会随每个固件损坏，并连累原厂 UI |

已实现：`device/lib/ui`（`tg_ui.h`；程序通过 `"use": ["ui"]` 选择启用）和
设置应用 `core.settings`（More → tinkerglass，在 N3 上为主菜单中的 tinkerglass，是 tinkerglass 在那里添加的唯一条目，或主界面按 LEFT：
core.display 的控制台键）。它是一个
带五个分类栏的控制台：Home（状态：卡片、每个声明了它的 mod 一行、设备和查看器、最近错误；在卡片或行上按 OK 切换 mod 的开关或启动
其应用：[mods.md](mods.md#home)）、Mods（每个 mod 一行；
其页面包含它的所有内容：先是按其 `kind` 的菜单条目，一个开关或启动其
应用的内容，然后是其 `page` 块要求的状​​态卡片、其设置，以及只读的仅由 Web 应用设置的字符串）、
Logs（tinkerglass.log 和 mod
声明的日志，使用 Atkinson Hyperlegible Mono 字体，带 INF/WRN/ERR 徽章，默认显示警告和错误；
三个下拉框选择日志、级别和 mod，Left/Right 在它们之间移动，在行上按 OK
完整显示它）、System（重启、停止直到重启、永久关机：会先询问的按钮）和
Info（只读，在一个屏幕上：版本、运行时间、CPU 负载（两次刷新之间所有核心忙碌的时间占比，
既非空闲也非等待 I/O，以及负载平均值）和 RAM（`MemAvailable`）；CPU 的
温度，即 SoC 监视器通道的中位数（`paths.soc_monitor`、`temp0`…，毫度；DJI
启动监视器并保持其运行，控制台只读取它，并在其 `start`
读取为 0 时不显示任何内容）；无线电和电池的温度以及风扇转速来自 DJI 的日志
（`tgc_dji_report`，最多回溯 1 MiB：每 1 到 6 秒一条报告，日志可增长 30 KB/s）；数据分区和 vendor 分区的空闲
空间。使用率条在 80 % 时变琥珀色，95 % 时变红；分区的还会
标记 Info 标签，因此只有它们在显示另一个分类时被读取。每个读数一个 `TG_ITEM_METER` 平铺项，
每个都是 `settings.c` 的 `INFO` 表中的一个函数和一行）。它打开在分类栏的最后分类。
Up/Down 停在两端。Right 或 OK 进入有行可选的分类（Home 没有
错误或没有菜单条目的 mod 时没有行），或当行隐藏在下方时进入 Info；在那里 Up/Down 一次滚动一行（
工具包的 `scroll` 模式：`sel` 是上方有多少行）；Left 或 Back 返回分类栏；分类栏上按
Back 关闭。Mods 列表按名称排序；行只打开其页面（Right 或 OK）；在页面上 Left/Right
调整字段或切换开关，Back 返回列表。
分类栏的 LIVE 页脚显示声明了 `footer` 的 mod。host 将
设置 schema 写入已安装版本（`settings`）。在 `mod.json` 中标记为 `"live"` 的设置
在变化时保存到 `config/<id>.conf`，其 mod 自己注意到变化，因此选项
（声音、背景、OSD 字体）立即被听到或看到。其他设置暂存到 Back 或
Apply 为止；只有具有此类设置的页面才有 Apply 栏。关闭时，如果暂存的写入需要它，控制台请求 UI
重新加载（`run/reload.req`，任何写入者都可以设置的标志）。此类变化后页面
启动的内容会随该重新加载而死，因此它转到下一个 UI：控制台在标志之前
给 tgd 留下自己的请求（`run/launch.after-*`，每行一个 id），
tgd 把这些请求连同重新加载一起接受，一旦新 UI 的加载器报告每个模块
已初始化并绘制了帧，就将每个 id 转为启动请求。即使如此，关闭开关也是立即
请求的：如果转交，其程序会再次将它打开，而重新加载只停止
可执行文件位于安装中的进程，而不是开关可能拥有的一切。
关闭时无法设置标志时，控制台撤回其请求。没有待定重新加载时，
开关或动作立即请求，应用在控制台的弹窗释放后请求（应用
打开自己的）；控制台在关闭前写入请求，以便在无法启动时说 "Not started"，
并且之后才将其重命名到位。System 作用于 tinkerglass 自身：重启眼镜、停止
mod 直到下次通电（`run/stop.req`），以及永久关闭 tinkerglass（kill
开关，`state/disabled`，然后同样的停止）。每个都在其请求写入后结束应用；会话
完成其余工作。无法写入的请求会使控制台保持打开并显示红色提示：停止失败的 Turn off
会说明并提供重试，标记失败的会停止 mod 并说明
它们仍会在通电时启动。

控制台按 inode、大小和修改时间缓存有界日志尾部。未变化的轮询
不会解析日志或重绘窗格。原厂 UI 药丸使用单独的 worker：它以契约的轮询间隔采样
状态文件，并检查其写入者仍然存活。只有可见药丸的变化才需要 UI 线程上的位图更新；
帧推送钩子不做徽章工作。

### 设置：一个 schema，一个写入者

已安装的 schema 是唯一知道设置的地方：其类型、选项、范围和
默认值。`config/<id>.conf` 只保存有人设置过的内容。每个读取者和写入者都经过
同一代码（[tgc.c](../../device/runtime/common/tgc.c)，`tgc_cfg_*`）：

- **读取**（mod、设置应用、链路、`tgd config get` 使用 `cfg_get`）：存储的
  值，依据 schema 检查，或默认值。未知选项（例如已移除的图片）
  或不是 1/0 的 bool 或不是数字的值读作默认值；数字保持在其范围内。mod
  不需要自己的默认值或回退，安装也不写配置文件。
- **写入**（设置应用、链路的 `set_config`、面向 ADB 客户端的 `tgd config set`）：
  仅给定键，以相同方式检查，在锁下与文件的其他行合并，
  并原子写入。两个客户端同时更改不同设置也都能成功。
- **感知变化**：加载器监视每个模块的配置文件和数据文件夹（每秒
  两次，所有模块共用一个线程），并调用模块可选的 `tg_mod_changed(what)`。`background`
  据此重绘，`sounds` 播放一次新选项；只在某件事发生时使用值的 mod
  到时只需调用 `cfg_get`。
应用在持有屏幕时位于前台（见下文）；BACK 总是让它退出，长按 BACK
可从任何位置关闭它。

### 共享硬件：核心中的一个所有者（hub）

有些硬件一次只能供一个用户使用：

| 资源 | 为什么不能直接共享 | hub 中的模型 |
|---|---|---|
| 头部 IMU 姿态 | MCU 上的一个开关；流发往一个总线地址（`test:3`）；第二个用户的"停止"会破坏第一个，遗忘的停止会淹没系统日志 | 共享流：第一个订阅者启动它，最后一个（或其死亡，当 socket 关闭时）停止它；100 Hz 扇出（**已实现**） |
| 屏幕（视频平面 + 其上隐藏或显示的 GUI） | 一个平面，一个 GUI 租约 | 独占的 "foreground" 授权；在应用退出或死亡时结束（尚未实现：仍为 `core.display` 的租约） |
| 按钮 | `EVIOCGRAB` 是独占的（在 enforcing 下对 `dji_services` 被拒绝；会话是 permissive） | 前台应用读取它们；core.display 的按键过滤器阻止隐藏的 UI 收到它们；如果应用不结束，BACK 结束授权（尚未实现） |

决策：这是**核心，不可扩展**。一个进程 `hub`，由 `tgd` 随每个会话启动和重启，
位于 `dji_glasses` 之外（崩溃永远不会拖垮 UI）。其提供者编译在内，每个在 SDK 中
有带版本的接口；mod 是通过 `run/` 中 Unix socket 的客户端。mod 提供的提供者会带回
mod 之间的冲突，而对安全重要的清理（停止 MCU 流、恢复 USB 模式）
会位于本仓库之外的代码中。新的提供者通过本仓库引入；如果出现核心无法
覆盖的需求，socket 协议以后可以接纳外部提供者。第一个提供者：IMU
（PC Display 的 `headtrack.c` 移入 hub 并成为其第一个客户端）。

已实现（`device/core/hub`，客户端接口 `device/sdk/tg_hub.h`；已通过 host 测试，尚未
在硬件上验证）：

- **生命周期。** `tgd` 在 `dji_glasses` 之后立即从解析出的版​​本目录启动
  `core/bin/tinkerglass_hub`，在其会话循环（`WNOHANG`）中注意到死亡并在 1 秒后重启，
  在它持续死亡时加倍到 60 秒。hub 死亡永远不会是 UI 崩溃；健康检查和
  尝试阶梯不查看它，没有 hub 的版本也能不带它运行。
  在会话结束时，`tgd` 在停止 UI 之前发送 SIGTERM，在原厂 UI 回来后再等最多
  5 秒，然后杀掉。hub 设置父死亡信号，因此不会比 `tgd` 活得更久，
  并持有 `run/hub/hub.lock`（一次一个 hub）。
- **协议。** 一个 `SOCK_SEQPACKET` socket，`run/hub/hub.sock`，每个包一条消息：固定
  16 字节头（magic、version、type、topic、status、seq），然后是负载，其大小按类型和版本
  固定并由双方检查。`HELLO` 指出客户端并携带其版本；另一版本得到
  `TG_HUB_E_VERSION` 以及同一固定头中的 hub 版本，然后 hub 关闭。`SUB`/`UNSUB` 按 topic；
  采样计入 `seq`，因此间隔表示慢客户端错过了什么；事件告知订阅者提供者何时无法启动或
  失败。一个线程和一个 `poll` 循环；客户端满的 socket 只让该客户端丢采样，绝不让
  其他人丢，且回复在一个消息槽中等待。最多 16 个客户端。
- **提供者。** 编译在内（`hub.h`）：提供者说明第一个订阅者和最后一个
  消失对其硬件意味着什么（`start`、`stop`），被轮询（`fd`、`readable`、`tick`），并
  必须在 `shutdown` 时让硬件停止；核心负责客户端、引用计数和
  扇出。独占资源（屏幕授权）会拒绝第二个订阅者。
- **IMU。** hub 从不加载 DJI 的总线框架。当 topic 有订阅者时，它运行一个
  helper，即再次运行 hub 二进制（`--imu-helper`，fork + exec），它以 `test:7` 加入总线，
  取得 `test:3`（或放弃：DJI 的 liveview 使用它），发送启动并把每个是单位四元数的包
  通过管道送给 hub。`test:3` 只在有人订阅时被持有。停止
  在流可能结束的每条路径上发出：最后一个取消订阅或客户端死亡（hub 关闭
  helper 的控制管道；helper 停止并退出）、hub 退出（有界等待，然后 SIGKILL
  和停止器）、hub 死亡（控制管道 EOF 和父死亡信号；helper 有
  自己的会话）、helper 死亡或未确认的停止（hub 运行停止器，
  `tinkerglass_hub -Z -f`），以及两者都死亡（helper 在第一次
  启动前写入 `run/hub/imu_on` 并在确认停止后移除它；下一次 hub 启动和 `tgd` 在会话结束时
  发现它时运行停止器）。只有两个固定负载曾到达
  `imu:2`（`mcu.h` 没有别的）。手工运行 `tinkerglass_hub -Z` 会发送停止，除非有 hub
  运行（该 hub 拥有流；来自外部的停止会破坏其客户端）；`-f` 无论如何都会发送。

### 背景

原厂 UI 在启动时加载一次其主界面图片（`/system/etc/extern_bitmap` 中的
`background_disconnect.jpg`），并用硬件 JPEG 解码器解码它。
mod `background` 插入 `open`/`openat` 并为它提供另一个文件。屏保的
图片保持 DJI 的：屏保存在眼镜被佩戴但空闲时更改图片，
固定图片会破坏这一点。

四种平静、暗色的预设（tinkerglass，品牌默认：等高线地图上的标记；
Aurora、Stars、Contours）、用户上传的图片和 DJI 的图片，可在眼镜上或
从 Web 应用中的图片选择（设置 `picture`）。预设是作为 mod 资源随附的
JPEG 文件（1920×1080 时每个 60–170 KB，总计约 0.4 MB，计入
bundle 的大小预算），从已安装文件提供。考虑过的选项：

| 选项 | 优点 | 缺点 |
|---|---|---|
| 在眼镜上按需绘制（第一版） | 任意数量预设只需约 30 KB 代码；只有选中的那个在 `data/` 中有一个文件 | 眼镜上要有 JPEG 编码器和生成器；浮点运算必须在眼镜和测试中产生相同字节；选择后的首次启动要等待绘制 |
| **bundle 中随附 JPEG 文件**（选中） | 无需保持精确的生成器或编码器，新预设就是一个文件；无需等待 | 占用 bundle 约 0.5 MB；每个新预设都会增大每次安装 |

实时：新背景立即显示，无需 UI 重新加载。mod 的 watcher 线程注意到
新选项或上传（每 0.5 秒），然后让
`core.display` 在 UI 线程上运行主位图的 `Reload`（`ui_post`，显示 API v2：
Embedded Wizard 状态只能在那里被触碰；`core.display` 在 UI 主循环的
`EwProcessSignals` 之后运行排队的函数）。原厂路径的 `stat` 也被重定向，因此
图像加载器的缓存键随图片变化。没有这些符号时（另一个固件），
选择会在下次 UI 启动后显示。

### 声音

蜂鸣器是 PWM 输出上的压电元件，由 `libapp_util.so` 中 DJI 的 `BuzzerManager` 拥有。
UI 按 WAV 名称请求声音（`buzzer_play`）；管理器将名称映射到音符列表，
并通过 `BuzzerManager::playBack(freq, duty %, ms)` 逐个音符播放。

设置控制台运行在独立进程中。每个按钮动作向
`core.display` 发送一个小数据报，后者在 UI 进程中调用 `buzzer_play`，即使在列表边界。
所有按键都请求 `2-ButtonAndSelectBox.wav`，与 DJI 菜单一样。
主界面快捷方式在控制台打开时发声。因此 sounds mod 选定的集合、
音量和静音在那里也适用；没有该 mod 时，DJI 播放原厂点击声。

mod `sounds` 插入 `buzzer_play`，并从自己的线程通过同一个
`playBack` 播放自己的音符列表，因此它不写任何原厂 UI 不写的内容，DJI 的静音
标志和蜂鸣器互斥锁仍然适用。考虑过的选项：在
`gs_buzzer_playback` 内更改音高（只有音高，每个声音相同，警告也是）、替换 `playEffect`（只看到
模式名，因此警告和点击无法区分）、自己写 PWM 文件
（无缝，但在 UI 的策略下我们自己的设备访问）。一个集合替换
导航点击声（移动、选择、返回）和连接提示音；警告、录音和每个
其他声音在任何选择中都保持其原厂模式。已知限制：`playBack` 在每个音符
周围关闭输出（约 6 ms），因此滑音和衰减由 8 ms 或更长的台阶组成。

音量：压电元件的响度遵循 PWM 占空比（基波幅度为
sin(π·duty)，在 50 % 时最响；原厂点击使用 8 %，即可能幅度的四分之一）。
`volume` 设置（10–200 %）按该幅度缩放 mod 播放的每个音符的占空比。
不是 100 % 时，"Original" 通过 mod 播放 DJI 自己的点击模式（`B_DI`、`B_DIDI`），
并按比例缩放；100 % 时是未改动的原厂路径。

应用于所有声音（`all`，默认开启）：DJI 播放器的每个音符都以 `gs_buzzer_playback(buzzer,
freq, duty, ms)` 结束，`SoundWithBuzzerPolicy::playBack` 通过 libapp_util 的 PLT 到达它，因此
preload 包装它。设置开启时，包装器将 DJI 音符的占空比按音量缩放，或者
对 "Off" 睡眠音符的长度而不发声（DJI 的时序、重复和停止保持
不变）。来自 mod 自己线程的音符已缩放，原样通过。关闭时，
除点击声外的一切都保持原厂音量和声音，即使 "Off" 时也是如此，因此低电量
永远不会静音。`dji_glasses` 中没有任何东西调用 libapp_util 的直接 PWM 辅助函数
（`gs_buzzer_warning`、`gs_buzzer_BatWarning`、`gs_buzzer_pairing*`）；每个声音都通过
`buzzer_play` 产生。

### 远程访问（人和 agent）

`tg dev snap`（GUI 平面的截图，缩放 1/2/4）和 `tg dev key`（来自
契约按键映射的 evdev 点击）使用与应用 Remote 面板（Developer mode）相同的 host-core 调用：
截图叠加了摇杆和 BACK。agent 循环是
`tg dev push` → `tg ui go …`/`set`/`expect`（`tg_ui` 写入的状态，docs/dev.md "Driving the UI"）
→ 仅在判断外观时使用 `--snap=ui.png`；对 DJI 自己的 UI 使用 `tg dev key … --snap`。截图跟随
UI 最后推送的缓冲区（其帧描述符的内存对象持有映射地址）；
视频平面不被捕获。

<a id="web-app-offline-one-version-at-a-time"></a>
### Web 应用：离线，一次一个版本

Web 应用是静态站点（SvelteKit，每个页面都预渲染；`/app` 仅在浏览器中
运行），其中包含同一构建的 mod bundle，每种眼镜型号一个
（Goggles 3 为 `static/bundle/tinkerglass.zip`，N3 为 `tinkerglass-zv300.zip`；由
`tg web` 和 CI 复制进来）。应用加载已连接眼镜对应的那个，每个计划都会拒绝为另一种型号
构建的 bundle。规则：**应用和 bundle 是一次部署的一对**；页面从不
安装另一次部署的 bundle，新应用从不遇到旧 bundle。

| 部分 | 位置 | 作用 |
|---|---|---|
| service worker | [offline.ts](../../host/web/src/lib/offline.ts)（入口 `src/service-worker`） | 将整个构建预缓存到每个版本一个缓存（`tinkerglass <base path> <version>`）：每个预渲染页面、SvelteKit 的哈希资源和版本文件、静态文件和 bundle；只从该缓存提供它们 |
| 页面侧 | [update.svelte.ts](../../host/web/src/lib/update.svelte.ts)、`UpdateNotice` | 注册 worker（仅生产构建），显示 "new version ready"，并在用户点击时切换 |
| 构建 | [vite.config.ts](../../host/web/vite.config.ts)、[site.ts](../../host/web/src/lib/site.ts) | bundle 的 sha256，编译进应用和 worker |
| manifest、图标 | [pwa.ts](../../host/web/src/lib/pwa.ts)、`routes/manifest.webmanifest`、`routes/icons/[file]` | 在构建时生成；预览获得自己的名称和颜色 |

为什么这一对不会分开：

- 构建的一切都 cache-first，它的任何内容都不走网络：页面、其代码和
  它获取的 bundle 都来自正在运行的版本的缓存。network-first 页面
  会把新页面与旧缓存混在一起。
- 新版本安装到自己的缓存中，绕过 HTTP 缓存获取，并且仅当
  每个文件都到达且 bundle 具有其构建时的哈希时（仍在提供旧
  zip 的 CDN 会使安装失败；浏览器稍后重试）。在此之前旧版本保留。
- 它只在页面请求时接管（用户的 Reload，在 `app.busy` 时禁用；其他
  标签页通过每个操作持有的共享 Web Lock 可见），或当没有标签页使用
  旧版本时。激活会删除同一基础路径的较旧缓存。
- 应用在使用前自己检查 bundle 的哈希，针对 worker 无法排除的情况
  （被另一个标签页在其下切换的标签页、被驱逐的缓存、完全没有 service worker）。

预览运行相同的 worker；每个预览有自己的源，因此其缓存、已安装
应用、USB 权限和存储的 ADB 密钥与生产的分离。`tg web`（vite dev）
不注册 worker，因此开发服务器始终提供工作树。

考虑过的：Workbox（为一个这里约 100 行的东西引入依赖和构建步骤）、仅 SVG
图标（Android 上的 Chrome 为已安装应用需要 PNG；改为在构建时绘制，不含
图像库）、静态 manifest（无法将预览命名为预览）。

### Web 应用：流程

每个屏幕一个主要操作（[routes/app](../../host/web/src/routes/app/+page.svelte)、
[app.svelte.ts](../../host/web/src/lib/app.svelte.ts)）：

1. **连接。** 一个按钮。眼镜处于 tinkerglass USB 模式且 mod 正在运行：在 link 接口上使用
   控制链路，不使用 ADB（状态、设置、上传、日志、内存和存储、
   重启都通过它；在眼镜上或由另一个客户端更改的设置通过
   其事件出现）。否则使用 ADB：通过 DUML 启用它时会先询问未测试的固件；
   眼镜重新枚举，应用接上它们（每秒轮询两次）。只有当浏览器
   需要 ADB 设备的新权限时，它才要求第二次点击。通过 ADB，应用
   在眼镜上运行自己的服务器（见上文），因此同样的请求有效。使用链路时，需要 ADB 的步骤
   （安装、停止、启动、开机启动、报告、开发者模式）会关闭
   链路并连接 ADB；之后当 mod 以 tinkerglass 模式运行时，应用释放 ADB 并重新打开
   链路。绝不同时使用两者。
2. **安装。** mod 显示为卡片，bundle 的默认项已勾选；Install（写入 `/vendor`，立即启动
   mod；始终是主要操作）或 "Just try it"（RAM 直到眼镜重启；在
   已安装版本上仅预览时可用）。boot 启动
   从不在这里打开：首次安装时关闭，已 arm 的更新时保持 arm。
   对于连接时未询问过的未测试固件，Install 询问一次。
3. **进度。** 步骤、环形进度和剩余时间（[progress.ts](../../host/web/src/lib/progress.ts)）：
   上传根据测得的每秒字节数估计（在此之前使用较早上传的速度）、运行中的会话停止后或按 `tgd`
   记录的原厂 UI 稳定等待（`ui_settle_s`）、
   根据眼镜时钟上改过的 UI 的年龄估计健康检查、往返的几秒；
   某个部分未知时显示 "estimating"。在早期报告时，应用切换到
   概览，状态卡片中有一个 "final health check" 框（剩余时间、进度条、之后
   按钮解锁、如果 mod 崩溃会发生什么；上面的状态行保持简短）；此后的失败
   连同回滚一起报告。实时设置在该窗口仍可编辑（mod 正在运行，配置写入
   不触碰任何 `/vendor` 文件）；所有会更改 `/vendor` 或重启 mod 的操作
   在检查、finalize 和 arming 完成前被锁定——并且看起来是锁定的；按下锁定的
   控件会使该框（以及重启的进度卡片）闪烁。
4. **概览。** 状态和芯片（连接、固件、版本、开机启动）、Restart/Stop，
   然后是 **Start automatically at power-on**：开关 arm 或 disarm boot 启动
   （`setBootStart`：`/cache` 触发器和状态，不重启），以及它自行让位时的规则
   （[bootstart.ts](../../host/core/src/bootstart.ts)，与 `tg boot on`
   打印的相同文本）、上次 boot 和失败启动计数器。标签页：Mods（设置、上传）、Logs
   （眼镜的日志、PC Display bridge 的日志、这台计算机的 USB/ADB 日志、报告）、More
   （暂停、开发者模式、卸载、断开连接）。

当已连接的眼镜运行未测试或未知的固件时，每个页面显示粘性
警告（[firmware.ts](../../host/web/src/lib/firmware.ts)）。保存需要重新加载的设置会
写入 `run/reload.req`（眼镜设置应用所做的：不经原厂 UI 的新 UI）
而不是完整重启。`tg web` 以虚构状态提供 `/app/?demo=<screen>` 用于设计工作
（[demo.ts](../../host/web/src/lib/demo.ts)；不在构建中）。

## Boot 启动

Boot 启动是**可选启用**的（`tg boot on`，或带 `--boot-start` 的安装），并按固件
提供（`contract/firmware.json`）。在 fw 01.00.1600 上，init 不从可写存储读取 rc 文件，因此
启动通过 DJI 的保存命令钩子进行：`tgd` 在
`/cache/upgrade_test` 中植入一条固定命令行，`upgrade_test` 在下次 boot 时运行它一次，它让 init 解析
`/vendor/tinkerglass/boot.rc`（`ctl.loadrc`）并设置在原厂 UI 的域中启动 `tgd boot` 的属性。
每次失败都以原厂 UI 结束。细节、关卡和恢复阶梯：
[safety.md](safety.md)。没有 boot 启动时，会话从 host（ADB shell）启动。

N3 使用相同的保存命令文件，配以 `/vendor/tg_boot.rc`：其 `tinkerglass_boot` 服务
在 `dji_services` 中预加载 `/vendor/tg_bootstrap.so` 启动原厂 `dji_glasses` 二进制；
启动器用 `/vendor/tg_tgd boot` 替换进程。从那里起是与 Goggles 3 相同的代码，
只是没有切换到 permissive 和 USB 模式。
