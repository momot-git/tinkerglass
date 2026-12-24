[English](../safety.md) | [简体中文](safety.md)

# 安全

眼镜没有恢复分区，也没有已知的重新刷写方法。"变砖"意味着它们不再启动。已知的
触发方式：写入 `/system`（dm-verity，带 `restart_on_corruption`）、损坏 `/vendor` 上
启动关键的文件（SELinux 策略、init `.rc`、启动时加载的库）、原始分区写入，或触碰
boot slot 或 bootloader。以下所有设计都围绕避免这些，以及始终回到原厂菜单。

## 不变式

| # | 不变式 | 由谁强制执行 |
|---|---|---|
| I1 | 我们只写入 `/vendor/tinkerglass/**`（包括固定的 `boot.rc`）、N3 上的 `/vendor/tg_*` 扁平文件、`/data/tinkerglass/**`（以及移除 `/data/vendor/tinkerglass/**`，0.3.0 及之前的版本曾在那里保存它），以及 `/cache/upgrade_test/` 中恰好两个 boot 触发文件。不更改任何原厂文件，因此无需备份或恢复。一个有界例外：network mod 仅在文件缺失时创建 `/data/misc/wifi/wifi_board_config.ini`（Wi-Fi 驱动加载时读取的文件；DJI 的 `dji_network` 尚未创建它），作为原厂 `/vendor/firmware/wifi_board_ww.ini` 的副本（`dji_network` 自己复制到那里的东西）；已存在的文件绝不会被替换或修改。 | `tgd commit` 只写入版本目录及其下的内容和 `boot.rc`；扁平安装只写入 `/vendor/tg_*` 和 `/data/tinkerglass/current`；index 路径经过验证；`boot.c` 只写入触发对；`mods/network` 的 `board_ini()`（用 `link()` 在缺失时创建，绝不覆盖已存在文件，绝不创建目录）；测试 |
| I2 | 我们的任何代码都不在 `init`、`dji_sys`、`dji_network`、`adbd`、`dji_upgrade` 中运行。 | 加载器在 `dji_glasses` 之外什么也不做；只有 `tgd` 和 N3 的 boot rc 设置 `LD_PRELOAD`，且只对 `dji_glasses`（N3 rc 只把 `/vendor/tg_bootstrap.so` 预加载到我们自己的服务，其构造函数取消设置它并变为 `/vendor/tg_tgd boot`）；应用得不到它；`core.display` 的 `read`/`ioctl` 拦截器在未初始化的进程中不活动（`dji_glasses` 的子进程可能继承 `LD_PRELOAD`）；boot 触发器是一条固定命令行，在 `start_dji_system` 的域中运行，只调用 `setprop` |
| I3 | 我们代码的每次失败都以原厂 `dji_glasses` 运行结束。 | `tgd` supervisor；测试 |
| I4 | 缺失或不可读的状态意味着 "not armed" / "paused"。 | `tgd boot`；测试 |
| I5 | 只有 commit、清理（`finalize`/`settle`）、回滚（`rollback`/`revert`）和卸载会以读写方式重新挂载 `/vendor`。它们在退出时检查只读重新挂载。core.link 为 host 运行这些 `tgd` 命令，本身既不写入 `/vendor` 也不写入 boot 触发器；其进度事件标记写入（`writing`），`tg` 和应用提示在它结束前不要关闭眼镜。Goggles N3 是例外：其 tgd 不写 `/vendor`；host 以读写方式重新挂载它，通过 dji_services 扁平写入其文件，逐个读回并比较，然后再以只读方式重新挂载，失败后同样如此。已验证写入后只读重新挂载失败只是警告（文件是完整的，下次通电时 `/vendor` 会再次以只读挂载）。 | `vendor_ro()`；core.link 的 `changes.c`（`run_tgd`）；N3 的 `vendorpush.ts`；测试 |
| I6 | 状态文件以原子方式写入（tmp、fsync、rename、fsync dir）。 | `tgc_write_atomic` |
| I7 | 闪存写入有界：环形日志 2 × 256 KiB、限速；没有逐帧文件。 | `tgc_log` |
| I8 | 唯一的内核内存写入通过 `/dev/mem` 清除 `selinux_state` 的 enforce 字节，仅在固件矩阵中其字具有预期签名的地址上。`tgd boot` 每次 boot 做一次，且只在每个 boot 关卡都通过后（kill switch、boot 模式、固件构建自安装以来未变、BACK 绕过、尝试阶梯）；被绕过或跳过的 boot 不写入任何东西。切换失败（没有地址匹配，`/dev/mem` 无法打开或映射）不启动会话，保留原厂 UI，并计为一次失败启动，因此尝试阶梯在重复失败后暂停 boot 启动（`last_boot`："skipped: SELinux switch failed"）。host 自己的控制服务器（`tinkerglass_link --socket`）在每次通过 ADB 启动、发现 SELinux 非 permissive 时写入同一字节，独立于这些关卡（BACK 绕过的设备在 host 连接时被切换；一旦 permissive，后续启动不写入任何东西，直到重启重置它）。Goggles N3 的构建没有这样的切换，在 enforcing 下服务。没有地址匹配时它不写入任何东西，打印 `enforcing` 并在监听前退出，host 以原因拒绝眼镜，不重试（仅 host 测试过）。这样的眼镜然后没有 host kill switch（`tg boot never`，状态和日志也被拒绝），而且不需要：`tgd boot` 使用相同地址切换，因此其切换以相同方式失败且不启动会话，尝试阶梯在重复失败后暂停 boot 启动；BACK 像在任何眼镜上一样绕过 boot。 | `tgd` 的 `selinux.c`，在 `session.c` 中关卡之后调用一次，以及由 `core.link` 在 `--socket` 时调用；地址来自 `contract/firmware.json`；测试 |
| I9 | 每个目录具有契约给定的模式和标签（`contract/device.json` 的 `tree`），无论它最初如何创建。tgd 在 commit 和每次启动时以 umask 022 创建并修复它们；host 代码不创建任何目录（core.link 在临时文件夹中创建上传暂存区）。树中的符号链接被拒绝，绝不跟随。 | `device/runtime/tgd/tree.c`；测试 |
| I11 | USB 模式仅通过 init 更改 gadget（`boot.rc` 对 `dji.tinkerglass.usb` 和 `sys.usb.config` 的动作），仅在每个 boot 关卡通过后的 boot 会话中（包括 BACK 绕过），且只在 `tg-usbd` 的端点存在之后；如果它未绑定，之前的模式会回来。DJI 的 function 保持链接且从不打开（没有它们的 `ep0`，没有 `bulk4` 访问），接口 0–4 保留 DJI 的原厂编号和端点；我们额外的 `none` 动作移除我们的链接（f9–f11），因此 DJI 自己的模式干净地回来。在重启前 init 保留它解析的 rc：跨越布局变更更新后，`tgd` 拒绝切换（rc 的 `dji.tinkerglass.usb_layout` 不同）并要求重启；跨越布局回退后旧版 `tgd` 无法判断，因此通电重启一次。 | `tgd` 的 `usb.c`、`boot.rc`，`tg dev build` 对 `boot.rc` 与契约的检查；通过 init 的切换在硬件上用之前的布局（`tinkerglass`）验证过；由 boot 启动进入 `tinkerglass,rndis,mass_storage` 也在硬件上验证过（见下方 USB 布局行） |
| I10 | MCU 头部姿态流只由 hub 的 IMU helper 和 stopper 切换，只使用两个固定负载，且流结束的每种方式都会发送停止（遗忘的停止会向 `/blackbox` 每包写入一次路由器错误：无界闪存写入）。 | `core.hub`（`mcu.h` 没有其他命令；helper 在取消订阅、hub 退出和 hub 死亡时停止；helper 死亡后由 hub 的 stopper 停止；`run/hub/imu_on` 标记在每次 hub 启动时和 `tgd` 在会话结束时检查）；测试 |
| I12 | O4 无线电仅在其 RAM 中更改，仅由 `analog` mod 的服务更改，且仅在无线电固件具有预期字的位置。那里添加的程序没有发射命令。离开 analog 的每种方式，包括画面崩溃和被杀死的服务，都用 DJI 固件重启无线电；断电重启也一样。 | `mods/analog/view/service.c`、`load.c`、`hook/hook.c`、`hook/cp_hook.c`；`mods/analog/test/service.test.ts` |

## 谁可以控制眼镜

控制链路的连接（USB 上的两个 link 接口、通过 ADB 的 host 自己的服务器）不
经过身份认证。它们提供 root shell、把代码暂存并 commit 到 `/vendor`，以及 boot
启动：任何声称拥有某个接口的 PC 都拥有眼镜。这就是产品模型（安装和
更新通过链路来自所有者插入的任何 PC），与 USB 上的 ADB 已经授予的信任相同。`Hello.role` 仅用于信息（日志）；没有任何东西依赖它。

## 恢复阶梯

| 级别 | 触发器 | 需要 | 结果 |
|---|---|---|---|
| 1 | `dji_glasses` 崩溃 | 无 | 重启；120 秒内 3 次崩溃 → 原厂菜单 |
| 2 | 启动始终未变健康（35 秒） | 无 | 原厂菜单；日志指出疑似模块 |
| 3 | 连续 2 次 boot 从未变健康：不健康、崩溃循环、挂起，或在健康检查前 35 秒内结束 boot 的任何情况（断电、关机、内核 panic）；来自 host 的停止、重启、关机或更新从不计入 | 无 | boot 启动暂停，直到重新 arm |
| 4 | 从通电起反复按 BACK，直到约 25 秒（原厂菜单约 10 秒起显示，`tgd boot` 在约 17–20 秒寻找 BACK，N3 上约 10–17 秒；在 enforcing 下它看到的是按键事件，而不是按住的键，因为策略阻止 `EVIOCGKEY` 且按键没有自动重复） | 眼镜 | 本次 boot 使用原厂菜单 |
| 5 | 应用：Stop、关闭开机启动、Uninstall；`tg boot never`（kill switch：根本不启动，从 host 发起也被拒绝，直到 `tg boot on` 或 `off`） | PC/手机 + USB | 原厂菜单 |

**健康** = 启动后 35 秒时，`tgd` 启动的 `dji_glasses` 仍在运行，且加载器
报告每个预期模块都已初始化。UI 推送的帧会被记录但不是必需的：屏幕关闭时（存在传感器）UI 可能不渲染。
一个 boot 会话在被 host 停止、重启、关机或更新之前，或在变健康之前，
都计为一次 boot 尝试。健康检查之后，`tgd` 能看到的一切都会自行回退；那些结束 boot 且
我们的代码已来不及注意的情况（panic、挂起、断电）不再推进阶梯。这样的失败
（见已知缺口）会循环而不会暂停 boot 启动，但每次 boot 运行的时间都足够在眼镜上关闭
tinkerglass（设置菜单）、通过应用，或在通电时按 BACK。

**疑似模块** = 进程死亡时其 `tg_mod_init` 正在运行的模块（面包屑），否则是
包含崩溃地址的库（尽力而为，由加载器的 signal handler 记录）。

## Boot 启动（可选启用）

在 fw 01.00.1600 上 init 不从可写存储读取 rc：它只解析 `/init.rc`、
`/init.environ.rc`、`/init.devtmpfs.rc` 和 `/system/etc/init`。但它确实会运行调用者控制的命令行：`product_debug_config` 在每次 boot 运行
`start_upgrade_test.sh -r`，`upgrade_test load_cmd` 读取
`/cache/upgrade_test/upgrade_info` 和 `UP_INFO_BLK_UP_TEST_SAVED_CMD`，删除两者，并以 root 在 `u:r:start_dji_system:s0` 中运行该
字符串。`tgd` 在那里植入恰好一条固定命令，编译进二进制，从不从文件读取：

```
/system/bin/setprop ctl.loadrc /vendor/tinkerglass/boot.rc; /system/bin/setprop dji.tinkerglass.boot 1; : upgrade_test
```

`ctl.loadrc` 让 init 在 RAM 中解析 `/vendor/tinkerglass/boot.rc`（同步地，在
属性服务线程；运行时加载的 `on property:` 动作匹配后续属性更改），
而 `dji.tinkerglass.boot=1` 启动 `tinkerglass_boot`。`tgd` 被标记为 `dji_services_exec`，因此 init 现有的
转换在 `u:r:dji_services:s0` 中运行它。每次失败（触发文件缺失或不匹配、
rc 缺失、二进制标签错误）都以 init 什么也不做结束：原厂 UI 运行。

`tgd boot` 不打扰原厂 UI，除非：已 arm、kill switch 关闭、`bootmode` 为 0（充电器 boot
不属于我们）、`/data/dji/amt/state` 不是 aging 模式、固件构建自安装以来未变、BACK 未按住、
失败的启动少于 2 次，然后切换到 permissive SELinux 成功（I8；失败后下次 boot 再试一次）。每个早期退出决定
*下一次* boot 发现什么，因为使用了触发器的 boot 已消耗它：绕过或早期错误后重试；disarm、kill switch、固件变更或尝试阶梯后什么都不做。
如果 boot 无法立即取得安装锁，它在本次 boot 让原厂继续运行。它不会等待超过 BACK 窗口，也不会与卸载竞争重新植入触发器。
除非安装器重新 arm 它，消耗的触发器保持缺失，直到 host 恢复 boot 启动。

在 Goggles N3 上，相同的两个文件携带相同的固定命令行，但使用
`/vendor/tg_boot.rc` 而不是 `/vendor/tinkerglass/boot.rc`：

```
/system/bin/setprop ctl.loadrc /vendor/tg_boot.rc; /system/bin/setprop dji.tinkerglass.boot 1; : upgrade_test
```

init 启动 `tinkerglass_boot`，一个 `disabled` 的一次性服务，运行 `/system/bin/dji_glasses`，
带 `LD_PRELOAD=/vendor/tg_bootstrap.so` 和 `TG_TG_BOOT` 标记。我们自己的程序在那里被
标记为 `vendor_file`，因此 init 无法在此域中自己启动它们。bootstrap 构造函数
仅在存在标记时动作，取消设置它和 `LD_PRELOAD`，并用
`/vendor/tg_tgd boot` 在 `u:r:dji_services:s0` 中替换进程。关卡、触发器和监督随后
与上面相同，只是没有切换 SELinux 的东西。触发器可能在 init 已启动原厂 UI 之前到达：`tgd` 最多等待 60 秒，若没有到达
则不计数启动而退出。来自 host 的 `tgd arm` 和 `disarm` 通过 `dji_services` 命令通道运行。
不修补任何原厂库。

这两个文件是派生状态：`/cache` 会被原厂 clean-log 路径、出厂/aging
脚本、挂载失败时的 `fs_mgr` 以及可能被 OTA 清除。`tgd boot` 在触碰 UI 之前植入它们
（因此启动期间的崩溃会重试一次），手动 `tgd start` 在 armed 时修复被清空的
`/cache`，`tg boot off`、`tg uninstall` 和不含 `boot_rc` 的 commit 都会移除
它们。kill switch 保留已 arm 的触发器：下次 boot 仍运行它并启动 `tgd boot`，
后者在触碰 UI 前退出且不植入任何东西（原厂读取器已消耗
文件），因此再下一次 boot 就是普通原厂。这让新硬件上的首次 boot 能证明
交接而不接管原厂 UI。

`tg boot never` 就是那个 kill switch（`tgd safe on`，在停止运行中的会话后）；`tg boot
on` 和 `tg boot off` 以某种顺序结束它，其中任何中间步骤都不会
允许超过最终状态：`off` 在 kill switch 解除前先 disarm（移除触发器）；
`on` 只在 arming 前一刻解除它（tgd 在它开启时拒绝 arm），并在 arming 失败时放回。
tgd 自身不变：`arm`、`disarm` 和 `safe on|off` 是它的命令。

同一个 tag 也携带 DJI 自己的保存命令（upgrade_test 重启后的恢复）。当
原厂读取器会在下次 boot 运行不是我们的命令时（该 tag 命名一个大小，
块包含带标记的那么多字节，且不是我们的负载），`tgd` 既不覆盖
也不移除它：`tgd arm` 拒绝（"power-cycle once"），会话启动跳过植入并记录
它，那次 boot 属于 DJI。缺失或损坏的触发对不运行任何东西，只是被替换。

已知缺口：被中断的充电器 boot 可能丢失触发器。在 USB 上关机时，设备
启动到充电器模式，原厂读取器在约 5 秒时消耗触发器，`tgd boot`
在几毫秒后再次植入；在那个窗口内通电会留下后续 boot 为原厂，
直到 host 会话（`tg arm`、`tg start`）再次植入它。安全，但 boot 启动会静默
停止。另外：设备曾在安装重启 UI 两次且间隔不到两秒后约两分钟发生 panic
（`hung_task`，一百多次记录的 boot 中唯一一次 panic）：DJI
的守护进程在 `optee_open_session` 中挂起，始于原厂 `dji_glasses` 在启动后 1.5 秒被 SIGKILL 后的 10 秒。
未复现，原因未证实。boot 中那么晚的 panic 不会暂停
boot 启动（见健康）。`tgd` 从不停止启动不足
15 秒的 `dji_glasses`（原厂或我们的）（`ui_settle_s`）：它会等待，有序关机除外。进程内 mod 需要
重启：`LD_PRELOAD` 只在 exec 时读取，而触发器在原厂 UI 启动后约 11 秒运行。如果 `tgd` 自身在停止
原厂 UI 后死亡，本次 boot 没有任何东西重启原厂 UI（如果发生在
健康检查前，计数器在后续 boot 捕获它；更晚，则是我们的代码已来不及注意的失败，见健康）；用 `tgd stop` 停止会话，绝不要用 `setprop ctl.stop tinkerglass`（init 杀死整个
进程组，UI 会一直停止直到重启）。rc 失败不会让设备循环：服务
不是 `critical`，语法错误被跳过，缺失或标签错误的 `tgd` 只是
不被启动。唯一可能阻止 boot 的写入是在 rw 窗口期间损坏 `/vendor`
（first-stage init 从 `/vendor/etc/selinux` 加载 SELinux 策略），这就是为什么 rw 窗口
保持短且经过验证。

## 已验证与尚未验证

硬件结果基于 fw 01.00.1600。`contract/firmware.json` 还列出 01.00.0900 和
01.00.1500 为未测试：ADB 和 SELinux 值（所有固件共用一组）据报告
在那里工作；tinkerglass 的任何东西在这些固件上未验证，boot 启动关闭。

在 Goggles N3（`zv300`）上，结果基于 fw `01.00.0900`（build 29024）：enforcing 扁平
后端、boot 启动和 root ADB 在那里已在一台设备上验证（见下方行）。测试者在
更多同固件设备上安装并运行了 mod；其他 N3 固件未测试。

| 项目 | 状态 |
|---|---|
| tgd 安装事务、boot 决策、supervisor、回退、RAM 安装、目录树 | host 测试（`device/runtime/tgd/test`、`host/core/test`） |
| TS planner ↔ C index 解析器 | host 测试 |
| Schema 3 平台 / 固件兼容性关卡 | host 测试过，包括在设备操作前拒绝；使用构建的固定平台目标，不是设备检测；在硬件上**尚未验证** |
| 安装之间保留本地 mod ZIP 中声明的截图 | host 测试过；在硬件上**尚未验证** |
| 通过 DUML 启用 ADB（`tg adb`） | **已在硬件上验证** |
| 在握手 `id=` 既不是 `zv902` 也不是 `zv300`，或缺失的设备上拒绝启用 ADB（应用中的询问，`tg adb --accept-unknown-device`） | host 测试过（`host/core/test/usb.test.ts`，使用假 USB 设备）。已识别的 Goggles N3 不被询问：**已在硬件上验证**（一台设备，fw `01.00.0900`，2026-12-19，Linux 上的 Web 应用）。询问本身**未在硬件上验证**：O4 Air Unit 没有给出完整握手回答，因此连接在它之前停止，未发送任何 ADB 命令。Goggles 3 被识别且不被询问，将其回答 id 改为未知 id 后它被拒绝并关闭：**已在硬件上验证**（一台设备，fw `01.00.1600`，2026-12-23，在 Linux 上）：BACK 绕过启动后的 `tg adb` 不问问题就启用了 ADB；拒绝一直运行到握手 |
| SELinux 模式检测及 host 通过 busybox `devmem` 的 permissive 切换 | **已在硬件上验证**（enforcing 时读取模式被拒绝：那个拒绝就是 "enforcing" 的样子） |
| host 的服务器在服务前通过 `/dev/mem` 切换 SELinux（`device/core/link/link.c` 中的 `selinux_permissive`） | 用假内存 host 测试过（`device/core/link/test`）；**已在硬件上验证**（2026-12-20，v0.5.0-dev-fe44ba45，fw 10.00.67.17）：BACK 绕过的 boot 后，Web 应用通过 ADB 的首次连接切换了它，读取了停止的安装并启动了 mod |
| `tgd boot` 的 permissive 切换（I8） | **已在硬件上验证**（正常 boot 在改过的 UI 前切换；充电器 boot 和 BACK 绕过 boot 不写入任何东西并保持 enforcing）；对假 `/dev/mem` host 测试过 |
| RAM 安装：tgd 挂载 tmpfs，为 tmpfs 文件打标签，空挂载点创建一次 | **已在硬件上验证** |
| 降级（开发者模式：当站点的 bundle 比已安装版本旧时安装它；与更新相同的事务，旧版 `tgd` 运行 commit） | 提供选项 host 测试过（`host/core/test/plan.test.ts`）。**已在硬件上验证**（fw 01.00.1600，2026-12-09）：0.3.1 → 0.3.0 且相同 mod，35 秒时健康，`/vendor` 只读，更改的设置保留。未测试：失败的降级及其回滚，以及向下跨越 0.3.0，此时 `/data/tinkerglass` 中的设置会被将其保存在 `/data/vendor` 的版本保持不可读 |
| 在已有安装上尝试开发站点更新 | 对 RAM 目标、boot 状态和不重新挂载 `/vendor` host 测试过；重启后恢复的安装和 Web UI 在硬件上**尚未验证** |
| 会话：健康、停止、重启、崩溃回退 | **已在硬件上验证** |
| `/vendor` 上的真实安装：原子交换、标签、之后 `/vendor` 只读、`/vendor` 其他方面与原始字节相同 | **已在硬件上验证** |
| 在 `/vendor` 上有可执行文件运行时原地切换 | **在更早的 lease-probe 构建上已在硬件上验证**：旧可执行文件留在其发布路径，`/vendor` 以只读重新挂载。 |
| 对运行中版本的同内容重装 | **已在硬件上验证**（2026-12-07，stack 构建 v0.3.0-c02ab090）：40 秒时健康，`/vendor` 只读，boot 启动 armed。该构建将旧版本撤到 `.retired-*` 而不是删除它们；立即删除空闲版本及此类残留**尚未在硬件上验证** |
| 在早期 `tgd` 安装的版本上首次安装此设计 | 对撤回版本的构建**已在硬件上验证**（2026-12-07）：之前的版本被重命名为 `.retired-*` 项，`/vendor` 以只读重新挂载。立即删除**尚未验证** |
| 安装期间 `/vendor` 重新挂载，以及与其并行运行 `tg` 命令 | **已在硬件上验证**（2026-12-07）：只有两行 `EXT4-fs (mmcblk0p15): re-mounted` 内核日志（安装后的 finalize），没有 umount；两个并行 `tg status --json` 和一次 `tg config` 都以 0 退出且无锁错误。整个运行期间 SELinux 为 permissive，因此 enforcing 下的安装锁**未测试**；回滚和 revert 在硬件上**未测试** |
| 删除空闲版本和残留、保留忙碌可执行文件或仅有映射的版本、低空间（在 RAM 尝试期间拒绝）、满 RAM 尝试、在有忙碌版本时卸载 | 仅 host 测试；测试模拟空闲空间、tmpfs 及其底层。**尚未在硬件上验证。** 已接受的竞态（外部 exec 在 lease probe 前解析路径）未测试 |
| 单个安装回执（交换失败留下 current 未知，在未 settle 的更新上 commit 保留其回滚目标）、感知回执的低空间清理、pre-swap 失败时保留 boot rc、相同回执同步失败、拒绝损坏的回滚索引、在并发 commit 中固定切换目标 | **仅 host 测试**，未在硬件上验证。上面的重装结果早于这些更改。 |
| 上传隔离和首次安装清理、安装前拒绝不兼容 bundle、相同重试保留回滚、健康绑定到已加载目录、过期 `settle`/`revert`、boot 设置和只读失败 | 仅 host 测试，包括针对之前协议的两种 host/bundle 配对。**尚未在硬件上验证。** |
| 会话准入与卸载竞争；boot 跳过有竞争的安装锁而不等待迟到的 BACK 窗口 | 仅 host 测试。来自 boot 域的共享锁定、跳过及随后的触发器状态**尚未在硬件上验证**。 |
| `dji_services` 中的 mod 和 host 会话 | **已在硬件上验证**，在 enforcing 下（会话变为 permissive 之前） |
| Boot 启动：运行时 rc 的 `ctl.loadrc`、其 `on property:` 动作、`dji_services` 中的 `tgd boot` | **已在硬件上验证**（kill-switch boot；接管 UI 的 boot，2026-12-06） |
| `tg boot on\|off\|never`（arm、disarm 和 kill switch 的顺序） | host 测试过（`host/core/test/install.test.ts`，针对 host `tgd`）；在硬件上**尚未验证** |
| 标签跨重启持久、没有东西自行启动 | `/data/vendor` 中的旧树在一台设备上**没有**保留它们（01.00.1600：每次 boot 被重新标记为 `vendor_data_file`，boot 启动回退到原厂 UI），但在另一台 01.00.1600 设备上保留了（原因未知）；`/data/tinkerglass` 保留它们：**已在硬件上验证**（01.00.1600，2026-12-08：一个 0.3.0 树由 commit 移动，然后通电重启自行启动了平台） |
| 从 host 会话执行 `tg reboot` / `tg shutdown`（hub、link 和应用先停止；`sys.powerctl reboot`，或如电源键的 SysMode level 6） | **已在硬件上验证**（2026-12-01）：重启后约 20 秒回到 USB；像原厂关机一样关机（在 USB 上进入充电器模式），正常按下后重新开机。不使用内核关机（`sys.powerctl shutdown`）：电源 MCU 随后忽略按钮直到按住 30 秒 |
| 通过控制链路重启/关机，Web 应用的唯一方式（core.link 的 `power` 写入与 `tgd power` 相同的 `run/power.req`） | host 测试过（`device/core/link/test`）；在硬件上**尚未验证** |
| host 通过 ADB 的控制服务器（`tinkerglass_link --socket`：`tg` 中 `adb forward`，应用中 WebADB 的 socket；一个客户端；随其客户端、其 shell 或 `limits.link_accept_ms` 后结束；其他构建的副本在启动时移除；抽象 socket 没有权限或对端检查：第一个连接的本地进程就是该客户端，正如通过 ADB 的 root 已经能做所有这些） | host 测试过（`device/core/link/test`）；用 `tg`**已在硬件上验证**（状态、配置、网络、日志、doctor；当 adb 客户端被杀时服务器结束，无人连接时也结束），SELinux permissive；Windows `adb.exe`（platform-tools 34.0.5）在 wine 下连接 Linux adb 服务器：shell、forward 以及每个字节值的往返完全相同。Web 应用的 socket **已在硬件上验证**（2026-12-20，v0.5.0-dev-fe44ba45：BACK 绕过 boot 后连接、状态、启动；从页面停止后它立即转到 ADB，启动后再回到链路）。**尚未验证**：真实 Windows PC 上的 `tg` |
| 从设置 System 页面重启/关机（写入相同的 `run/power.req`） | host 测试过（`device/core/settings/test`）；在硬件上**尚未验证** |
| Boot 时的绕过键 | **已在硬件上验证**（通电时点击 BACK：本次 boot 使用原厂菜单；手工测试，记录于 2026-12-01） |
| UI 停止或崩溃循环时启用 ADB | **尚未测试**（预期有效：处理程序在 `dji_network` 中运行） |
| core.display detour、GUI 隐藏租约、`EVIOCGRAB` 阻止 | **已在硬件上验证** |
| 显示的 GUI 覆盖在应用画面上时抑制背景（仅图层不透明度；可见性和按键焦点不受影响） | **已在硬件上验证**：背景消失，流期间显示 OSD，之后菜单和 BACK 有效；单元 host 测试过（`device/core/display/test/bgsupp.test.ts`） |
| core.display 中的按键过滤器 | host 测试过（`device/core/display/test`）；在硬件上**尚未验证** |
| core.display 的 `double_tap` 设置（libapp_util 的两个 Real View 开关上的 GOT 过滤器） | host 测试过（`device/core/display/test/doubletap.test.ts`）；**已在硬件上验证**直到 DJI 的开关（2026-12-11，RAM 会话，点击作为 `test:7` 总线消息发送）：两个槽都被修补，开启时点击到达 DJI 的开关，关闭时被丢弃，设置从 `tg config` 和控制台实时更改，在 PC Display 租约期间和控制台打开时也是如此。Real View 本身未打开（当接近传感器报告眼镜不在头上时 DJI 拒绝），因此设置关闭时关闭已打开 Real View 的点击在硬件上**尚未验证** |
| core.menu：来自 manifest 的条目，以 fork/exec 启动应用 | **已在硬件上验证** |
| core.display：在 Goggles N3 上清除 DJI 飞行教程遗留未设置的指针，该指针导致某些启动后几秒内 UI 崩溃（`device/core/display/tutorial.h`） | host 测试过（`device/core/display/test/tutorial.test.ts`）；在 Goggles N3 上**已在硬件上验证**（fw `01.00.0900`，2026-12-19）：一个把崩溃中看到的值（0x78）写入指针的试验构建立即被清除，UI 在两次启动中保持运行；真实构建的 11 次启动无崩溃，每次指针碰巧为零 |
| core.menu：我们的图标在 Goggles N3 主菜单中缩小到原厂图标大小，裁掉了两侧 | host 测试过（`device/core/menu/test/launch.test.ts`）。在 Goggles N3 上**已在硬件上验证**（fw `01.00.0900`，2026-12-19）：整个图标显示，选中和未选中都如此。Goggles 3 保持图标原样 |
| core.menu：liveview 期间可用条目（没有从 Wireless Streaming 复制的启用出口） | 在 liveview 外**已在硬件上验证**（条目打开控制台）；liveview 期间**尚未验证** |
| UI 工具包和设置应用（在视频平面自绘帧、按钮、截图、保存、重新加载） | **已在硬件上验证** |
| Popup 模式（设置卡片由 UI 自身通过 core.display 绘制，周围是实时 GUI，BACK 关闭它；每帧只复制并重绘变化的部分） | 在 enforcing 下**已在硬件上验证**；帧协议（`tg_popup.h`：变化区域、seqlock）host 测试过（`device/core/display/test`） |
| 控制台按键（core.display：主屏上的 LEFT，以根焦点是其 `DuOSDView` 为条件，通过启动请求打开控制台；DJI 菜单、抽屉、快捷栏和对话框中的 LEFT 原样通过）及 popup 从右边缘滑入 | 按键过滤器和滑动 host 测试过（`device/core/display/test`），其请求的 `TG_LAUNCHED_BY` host 测试过（`device/core/menu/test`）；在硬件上**尚未验证**：LEFT 在原厂主屏上无事可做、DJI 每个菜单/面板/对话框中的关卡、`console_key` 设置实时关闭它、以及滑动外观 |
| 从 Web 应用通过 `run/reload.req` 应用的设置 | host 测试过；在硬件上**尚未验证** |
| 来自控制台、tgd、core.link 和 `tg dev open` 的启动请求（`device/sdk/tg_request.h`：每个一个文件，通过重命名认领）；需要重新加载的更改后控制台启动的应用（`run/launch.after-*`，新 UI 运行时交给它） | host 测试过（`device/core/menu/test`、`device/core/settings/test`、`device/core/link/test`、`device/runtime/tgd/test`）；`tg dev open pcdisplay` 和控制台的 Apps 开关（Screen Cast、Network）在 permissive 会话中**已在硬件上验证**（2026-12-07）；来自 core.link、重新加载后启动的应用、或在 enforcing 下**尚未验证**（SELinux：core.menu 重命名 `run/menu/` 中它未创建的文件） |
| tinkerglass 控制台（用 `tg dev open core.settings` 打开的 core.settings）：带状态药丸和 LIVE 页脚的 Home、Apps、Settings、mod 设置实时切换并由 `tg config` 确认 | **已在硬件上验证**（2026-12-07，permissive 会话）；之后设置改回。需要重新加载的更改、Logs 和物理按键路径 More > tinkerglass **尚未验证** |
| 控制台的 Mods 列表（Apps 和 Settings 合并：每个 mod 一个页面，先是其开关或应用、其状态、其设置、只读字符串），以及 Network mod 在其上的失败读数 | host 测试过（`device/core/settings/test`、`mods/network/test`，帧在 host 渲染）；在硬件上**尚未验证** |
| Home 的卡片和行启动 mod：OK 切换其开关或打开其应用 | host 测试过（`device/core/settings/test`）；针对 Screen Cast 的卡片（打开再关闭）**已在硬件上验证**（2026-12-23，Goggles 3）。Network 的卡片以及打开应用的行**尚未验证** |
| 从控制台启动 PC Display：`tg dev open pcdisplay` 启动桥接，core.display 隐藏 GUI 平面，BACK 结束它（桥接日志 "Back clicked"，GUI 平面恢复，回到 Home） | **已在硬件上验证**（2026-12-07，permissive 会话）；没有连接 PC，因此状态药丸的 Ready、Serving 再回到 Ready **尚未验证** |
| 加载器健康报告：仅在首帧及 10/20/30 秒写入，中间不写（闪存磨损） | **已在硬件上验证**（2026-12-07）：启动后每秒轮询 `run/health` 60 秒，显示在首帧（约 7 秒）以及 10、20、30 秒变化，之后 40 秒窗口内无变化 |
| PC Display：桥接、硬件解码、显示输出、BACK 退出，也包括在 enforcing 下 | 使用 eyepiece-pc 0.3 **已在硬件上验证**；enforcing 下的实时捕获到眼镜流式传输和头部追踪**尚未测试** |
| Marketplace 已安装发布元数据 | 用本地构建的 fixture 发布和合成 GitHub 元数据**已在硬件上验证**；按需下载路径在硬件上**尚未验证** |
| Marketplace 安装和迁移 | host 事务测试，并用本地构建的 fixture 归档和合成 GitHub 元数据**已在硬件上验证**；未针对真实 GitHub 发布测试 |
| Marketplace 选择和更新预览 | host 测试过；审查警告和控件在模拟计划下用浏览器测试过；在眼镜上只读，**尚未在硬件上验证**；预览不授权也不执行安装 |
| CLI 临时 marketplace 计划和安装 | 预览和绑定目标的确认 host 测试过；在硬件上**尚未验证** |
| 来自本地开发 bundle 的 Marketplace 计划 | 平台提取和选择 host 测试过；在硬件上**尚未验证** |
| 合并本地 checkout、移除和远程发布的统一目录计划 | host 测试过；仅当选中 checkout 时才临时安装；在硬件上**尚未验证** |
| 升级到 schema 3 的本地 mod | manifest 和发布/预览选择 host 测试过；在硬件上**尚未验证** |
| 带 marketplace mod 的本地开发临时安装 | 使用旧的基于缓存的路径**已在硬件上验证**；按需代理下载、显式选择的发布和保留的 ZIP mod 经 host 测试但**尚未在硬件上验证** |
| Web 应用：从临时安装转为持久安装（结束时把 try 作为计划第一步，然后安装审查过的计划） | 在硬件上**尚未验证** |
| 临时安装计划之间保留无面板的本地 mod | host 测试过；在硬件上**尚未验证** |
| 本地开发临时安装替换旧 mod | **已在硬件上验证**：预览并两次应用全部三个本地替换，检查会话健康，撤销临时安装并重启原来的持久安装 |
| Marketplace Web 面板 | 五个独立面板都在模拟眼镜下用浏览器测试过；Screen Cast H.264 播放和 PC Display 流式传输使用合成视频；面板桥接、浏览器首选项、重启确认和打包 host 测试过；作为完整 marketplace 安装在硬件上**尚未验证** |
| 外部 Network 和 Screen Cast 面板 | 面板构建和 Screen Cast 传输 host 测试过。Screen Cast 0.4.0 H.264 面板：在硬件上（2026-12-12），两次启动在等待 INFO 时超时，尽管桥接报告正在流式传输；重试后显示了视频。后续启动成功。原因尚未确定。Network 面板在硬件上**尚未验证** |
| 已安装面板加载和本地实时重载 | 沙箱 iframe 重载和恢复在模拟眼镜下用浏览器测试过；在硬件上**尚未验证** |
| 通过环境凭据的认证 CLI mod 下载 | 模拟测试过；**尚未**用私有 GitHub 仓库验证 |
| 本地 ZIP mod 安装、保留文件和面板 | host 测试过；在眼镜上**尚未验证** |
| Mod 代理和 marketplace 下载 | 针对打桩的 GitHub host 测试过（`host/proxy/test`）；**尚未**用真实私有仓库、部署的 HTTPS 浏览器或硬件验证；代理凭据使可访问的发布对每个代理用户可用 |
| Background mod：上传的图片 | **已在硬件上验证** |
| 面板文件读取和 Background 原厂图片 Web 预览 | 桥接 host 测试过；在硬件上**尚未验证**。面板无需确认即可读取设备文件 |
| Background 预设（由 mod 提供的随附 JPEG）、实时刷新 | host 测试过（`mods/background/test`）；在硬件上**尚未验证** |
| OSD Fonts（`osd_fonts`）：Betaflight/INAV 叠加层的自有图集（`font`、`icons`） | 使用发送 Betaflight OSD 的飞行器**已在硬件上验证**：文字和符号图层在眼镜上合成，它们之间以及切回 DJI 的实时切换；INAV 画布**尚未验证**；合成和损坏的包 host 测试过（`mods/osd_fonts/test`） |
| OSD Fonts（`osd_fonts`）：从图集获取眼镜四种 OSD 文字字形的字形（`goggles_font`） | 随附图集作为独立库**已在硬件上验证**（保留 DJI 间距，图标和其他字体不受影响，`dji` 不提供任何东西）；图集检查 host 测试过（`mods/osd_fonts/test`）；恢复沙箱面板、从应用上传以及两部分在同一 UI 中激活**尚未在硬件上验证** |
| Aircraft List（`aircraft_list`）：通过让列表的 `At` 对隐藏行返回 NULL 来隐藏 DJI Select Aircraft 列表中的行，无线电组跳过它；DJI 的表、行数、选择（`OnGet`/`OnSetToSetUavType`）、配对和遥控器开关不变，其他 mod 添加的行（`analog` 的 ANALOG）保留；无线电标记所在的行（`OnGet` 的答案，`analog` 开启时为 ANALOG）在隐藏时仍出现在列表中 | 视图 host 测试过（`mods/aircraft_list/test`）；偏移和类型来自 01.00.1600 dump 和原厂 UI 自己的启动日志。与 `analog` 一起**已在硬件上验证**（RAM 会话，隐藏若干类型）：ANALOG 行存在，表中的某飞行器在索引 7 显示为第二行，切换到其类型（141），无线电标记在正确的行上，ANALOG 启动了 analog；因此无线电组跨跳过的行保留表索引。更早的机制（包装 `Size`、`At` 和选择，重新编号行）也验证过，但让 `analog` 拒绝安装。用 `OnGet` 而非 DJI 的选中索引（+0x230）保留标记行也**已在硬件上验证**：`analog` 开启时，选中后被隐藏的飞行器从列表消失，只有 ANALOG 携带标记。当所有飞行器隐藏且标记在 ANALOG 上时列表为空（没有瓷砖可供 ANALOG 复制）；现在 DJI 的选中行会保留（host 测试过，且**已在硬件上验证**：列表显示该飞行器和 ANALOG）。 |
| Sounds mod（集合、带预览的实时设置、音量滑块） | **已在硬件上验证**；每个音量步进的响度尚未由人耳判断 |
| 通过 core.display 和 DJI 蜂鸣器播放器（包括主屏快捷方式）的设置控制台按键声音 | host 测试过；在硬件上**尚未验证**，包括在 sounds mod 禁用、静音或更改设置时 |
| Sounds mod：Apply to all sounds（包装 `gs_buzzer_playback`：每个蜂鸣器音符的音量和 Off） | **已在硬件上验证**：包装器就位（libapp_util 的 GOT 槽指向 `sounds.so`），并且凭听觉录音点击声跟随音量，Off 时静音 |
| Analog（`analog`）：在眼镜上加载无线电、画面（NTSC、彩色）、搜索、换频道、离开到 O4 再回来、录制、Album、无信号消息 | 在实验台上**已在硬件上验证**（2026-12-08，R6 上一个发射器）：一个 O4 Pro air unit 在 analog 之后连接。自那以后文件移到数据树：在那里只验证了启动和画面 |
| Analog：四个天线中最优者、缓慢的 DC 校正 | 在实验台上**已在硬件上验证**（2026-12-08）：120 次启动和换频道，24 次增益变化和 60 秒画面无丢样，1043 次天线变化；针对运行中的 O4 飞行器更改后再次 60 次启动、24 次增益变化和 60 秒；host 测试过（`mods/analog/test/antenna.test.ts`） |
| Analog：飞行中 | 一次靠近飞手的短飞行（2026-12-08，一块电池）：画面良好 |
| Analog：O4 飞行器仍开机时从 O4 切到 analog | **已在硬件上验证**（2026-12-08）：12/12 次无线电启动未与飞行器建立连接；5/5 次从运行中的 O4 画面切换需要一次无线电启动，约 5 秒；从菜单手动操作也如此 |
| Analog：无屏保；analog 开启且无 O4 飞行器时 UI 启动；画面暂停时无线电保持离开 O4 频道 | **已在硬件上验证**（2026-12-08，通过 USB）：强制屏保关闭 3/3，启动 5/5，暂停 6/6；连续 24 个 analog 会话；3/3 次会话停止后原厂无线电及其服务仍在运行。开着 O4 Pro 时，手工切到那里再切回以及频道列表。未在无连接线时重复 |
| Analog：在其飞行器已 arm 时拒绝离开 O4 | **已在硬件上验证**（2026-12-08，O4 Pro 在地面 arm）：arm 时 ANALOG 拒绝，disarm 后接受；服务自身的拒绝用模拟飞行器测试过。尚未在飞行中测试，也未用其他飞行器测试 |
| Analog：在面板绘制前写入行、面板设为相机速率 | 在实验台上**已在硬件上验证**（2026-12-08，一个 NTSC 相机）：从相机到眼睛约 27 ms（43 次闪烁），之前约 42 ms（2 次闪烁）；从录制启动 12/12 一次设置成功；实时超过 100 秒无需再设置；手动切到 O4 再回来。相机冷启动和飞行：**尚未测试** |
| Analog：面板设为相机速率时的 Album | 视频后面板停住，眼镜最终重启（2/2，发现于 2026-12-08）。自面板以 DJI 的模式归还后：4/4 个视频，媒体服务保持运行 |
| Analog：按一次更改可节省的量调整增益、在衰落前切换天线、无线电程序中更短的等待 | 在实验台上**已在硬件上验证**（2026-12-08，一个发射器，穿过房间并挥动）：148 秒内 7 次增益变化，30 分钟无无线电重启；host 测试过（`mods/analog/test/gain.test.ts`、`antenna.test.ts`）。飞行：**尚未测试** |
| Analog：10 MHz 下增益变化无间隙（保持的搜索发送到状态 1），之后重新学习 DC 偏移 | 在 10 MHz 下**已在硬件上验证**（2026-12-09）：实验台上 2138 次增益变化（340 次逐次，1798 次每秒 10 次），无无线电 assert，无丢样；一次户外飞行（两块电池）：增益在墙后表现更好。重新学习偏移在那次飞行中运行，未单独测量；host 测试过（`mods/analog/test/offset.test.ts`） |
| Analog：PAL，面板 50 Hz | 只在眼镜上用合成信号（2026-12-08）：启动 8/8，PAL 和 NTSC 之间显示时切换 11/11。用 PAL 相机：**尚未测试** |
| Analog：弱 burst 的 NTSC 彩色 | 用一个实验台发射器在 R2 上**已在硬件上验证**。三秒捕获中解码器在 99.99% 的行上接受了 burst。 |
| Analog：弱 burst 的 PAL 彩色、PAL 行梳状滤波 | 仅合成信号（2026-12-08）：在眼镜上解码占用场的 20 ms 中的 12 ms。用 PAL 相机：**尚未测试** |
| Analog：点击滤波器（解调视频的单样尖峰） | Host 和 Arm 参考对比通过。在眼镜上，融合解码器在保存的 NTSC 捕获上重现了之前滤波器的像素，并使用了更少 CPU。其对实时弱画面的影响尚未用匹配的场检查。 |
| Analog：20 MHz 接收（设置 `bandwidth`，默认 20 MHz） | 在实验台上**已在硬件上验证**（2026-12-08，R2）：强链接下 411 秒单画面无中断；在 -70 dB 下 20 MHz 配对平均在 4/4 个交错窗口中的颗粒比 10 MHz 少；从数字启动 10/10 无需重试。合并全部四个接收器和两个天线（2026-12-09）：0 % 采样丢失，无线电核心约每样 41 周期中的 37 周期。早期构建在 20 MHz 下飞过两次（2026-12-09）；此构建飞行中：**尚未测试** |
| Analog：增益变化无间隙（强制搜索状态 1），两种带宽 | **已在硬件上验证**：10 MHz 340 次变化和 1798 次变化的压力无失败。20 MHz 四接收器：每次变化都应用且 0 采样丢失，但 L1C 停滞进入 assert，无线电大约每 500 至 1000 次变化重启一次（压力为每 100 ms 一次变化，2026-12-09：在第 256、467、995 和 1598 次变化后）；迄今飞行中增益约每分钟变化一次。在变化前写入接收器组没有帮助；改为搜索自己的两个接收器则不流式传输。飞行中：**尚未测试** |
| Analog：削波立即降低增益（每步 9 dB，削波时每 16 ms 再次降低，然后 0.25 秒不升高） | host 测试过（`mods/analog/test/gain_test.c`：一架四轴从远处到 2 m 用半秒，削波 2 ms，之前 126 ms）。在此更改前的一次飞行中见过（2026-12-10）：从远处回到眼镜，2 到 3 m 时整个画面瞬间是噪点。在眼镜上和飞行中：**尚未测试** |
| Analog：无线电自行跟随电平，在所有天线模式下（由 hook 写入无线电芯片的增益寄存器） | host 测试过（`mods/analog/test/fastgain_test.c`）并在实验台上**已在硬件上验证**（2026-12-12，一个发射器）：四个、两个和一个天线在 10 和 20 MHz 下，各自在 20 秒内强制 74 至 81 次过载，无无线电重启且最多 0.03 % 采样丢失；早期构建连续 12600 次寄存器写入。让一个芯片看似死亡：眼镜半秒后再次选择增益。总线也属于 L1 核心：hook 只在搜索被保持时写入，那时它不发送任何东西。飞行中（2026-12-12，四个天线 20 MHz，有信号约 9 分钟，-22 至 -90 dB）：约 5800 次增益变化，无无线电重启，10 秒内最多 0.04 % 采样丢失，眼镜从不需要接管。之后 O4（2026-12-12，一次，眼镜不重启）：O4 飞行器连接，analog 立即回来。与其他发射器同时在空中：**尚未测试** |
| Analog：搜索只在上次接收器、带宽或天线模式变化后准备的窗口中保持 | 在实验台上**已在硬件上验证**（2026-12-12）：无线电启动后的首次流，四个天线 10/10 且无丢样（六个在 20 MHz，四个在 10 MHz）；之前 20 MHz 下 3/3 运行缺少一个或两个无线电芯片 |
| Analog：0x732f0000 处的环形缓冲，6 个子帧（原厂自己的 dump 在 20 MHz 达到 0x732effff） | **已在硬件上验证**（2026-12-09）：我们的 dump 停止后，原厂在 20 MHz 用 16 位 I/Q 重写 0x73200000..0x732effff，在旧环前 448 KiB 内；0x732f0000..0x733bffff 未变。移动后：四天线捕获无插入，20 MHz 四天线画面无丢样。在 20 MHz 下使用更短环（3 ms 而非 4）的 Best one 和 Two combined：实验台上画面无丢样；移动时切换天线：**尚未测试** |
| Analog：合并全部四个天线（设置 `antennas`，默认 All four：dump 引擎的四个天线 8 位 I/Q，在眼镜上合并，增益最高 +35 dB） | Host 测试过：`mods/analog/test/mrc4_test.c`（模拟 FM：四个等天线 +5.5 至 +5.9 dB，四个中的两个 +2.9 dB，三个弱或缺失时不丢失），以及在 qemu-aarch64 中针对普通循环的 NEON 构建（相同的相位字节）。在实验台上**已在硬件上验证**（2026-12-09）：10 和 20 MHz 无丢样，无线电核心约每样 41 周期中的 27 和 35 周期，眼镜 CPU 与两个天线时相同；画面在两堵墙后清晰，带过去两次，在 -75 dB 信号上增益达到 +35 dB。在增益模型知道 8 位舍入之前，画面在 +3 dB 下保持了一分钟（已修复）。直到环移到原厂 20 MHz dump 之外（见下），响亮的 16 位插入每 4 ms 撕裂行；移动后 350 ms 捕获在任何天线上都有平坦包络且无相位跳变（2026-12-09）。它在弱链路上胜过一个或两个天线：**尚未测量**。飞行中：**尚未测试** |
| Analog：合并两个天线（设置 `antennas`，Two combined） | Host 测试过：`mods/analog/test/pair_test.c`（模拟 FM：两个等天线 +2.4 至 +2.9 dB，第二个弱或缺失时不丢失）和 `ph8x2_asm.c`（hook 的汇编对 qemu 中的 C）。在实验台上**已在硬件上验证**（2026-12-09）：10 和 20 MHz 无丢样，路径模式对齐后 100 % 帧中两个天线，强链接和两堵墙后画面清晰。它在弱链路上胜过一个天线：**尚未测量**。飞行中：**尚未测试** |
| Analog：快捷栏上的按键声音 | **已在硬件上验证**（2026-12-12，fw 01.00.1600，RAM 安装，与其它待定更改同一构建）：栏打开时和按其他键时能听到 |
| Analog：天线移动到一个路径模式（无线电 RAM 中的校准表和结果副本） | **已在硬件上验证**（2026-12-09）：天线 1 从模式 3 强制到 2 立即与天线 2 形成干净的配对，2+0 和 1+3 如模式预测的那样错开；四个都对齐时画面保持清晰。仅 RAM，无线电启动会带回校准。离开 analog 后模式仍移动时的 O4：**尚未测试** |
| Analog：无线电 USB 传输以 32 KiB（池条目指向空闲无线电 RAM）和 hook 任务栈（DTCM）上的帧 | **已在硬件上验证**（2026-12-09）：原始流高达 123 MB/s 无丢失，从 DTCM 复制便宜 3.5 倍；补丁后 O4 正常连接。跨无线电启动补丁随 hook 消失 |
| Analog：设置 `bandwidth`、`antennas`、`click_filter`、`temporal_filter` | host 测试过（`mods/analog/test/settings.test.ts`：读取文件带默认值，并且每个过滤开关关闭其过滤器）。用 `tg config` 为另一个带宽或天线设置重启：**已在硬件上验证**（2026-12-09）。控制台行：在眼镜上**尚未测试** |
| Analog：`picture_shape`（整个面板 16:9） | host 测试过（`picture.test.ts`：两种宽度、普通 C 和 NEON、图片校验和、4:3 取自缩放器在它有第二种宽度之前；`settings.test.ts`）。在实验台上**已在硬件上验证**（2026-12-12，NTSC，一个发射器，四个天线 20 MHz）：用 `tg config` 和控制台来回切换，面板的平面 1920x1080 或 1440x1080；一次录制、其在 Album 中的播放、切到 O4 再回来；从行到达到面板 16:9 下 1.8 至 2.0 ms，4:3 下 1.9 至 2.0 ms（不含 pacer 余量），空闲 CPU 12–15 % 和 14 %。飞行控制器在 16:9 的 OSD 目测正常（2026-12-13）。发送 16:9 的 BetaFPV Air 相机比例正确（2026-12-13，由 #136 报告者），切换形状在第二副眼镜上重复（2026-12-13）。**尚未测试：** 16:9 画面上的接收 HUD、PAL、飞行 |
| Analog：`click_filter=Phase impulses`、`channel_filter`、`steady_black` | host 测试过（`despike.test.ts`、`combine.test.ts`、`settings.test.ts`；NEON 代码对 qemu-aarch64 中的普通 C），并在录像上离线测量（`mods/analog/FM-CLICKS.md`）。在硬件上验证（2026-12-11，20 MHz，四个天线，-82 至 -88 dB）：比旧路径噪声更少，所有新设置开启时四个核心空闲 12.5% -> 9.5%。10 MHz 最佳天线：**未验证**；那里 `Phase impulses` 离线测量同步头噪声高约 17%，在实验台上比 `Single samples` 显示更多点。控制台行：**尚未测试** |
| Analog：`sync_flywheel`、`hold_lost_lines`、无线电暂停时的场奇偶性 | host 测试过（`mods/analog/test/sync.test.ts`：衰落、发射器重启、带跳过场计数的无线电暂停、运行时切换设置、噪声中启动；`settings.test.ts`）；查看器在暂停时的奇偶性（`view.c`）在添加暂停的解码回放中离线测量，非 host 测试，在录像和合成信号上离线测量（`mods/analog/SYNC.md`）。硬件上的一次实验台测试（2026-12-11）：-82 dB 下无场跳变（旧路径：120 场中 2-5 次）；在恒定 -88 dB 下当天的飞轮锁定噪声并剪切画面。修复（周期限制、0.13 秒后放弃锁定）当晚在 -86 dB 于硬件上验证：画面稳定无撕裂，对比旧路径和无飞轮时的场跳变和撕裂行。发射器重启和飞行：**尚未在硬件上验证**。在 -88 dB 下 `hold_lost_lines` 配合 FM 设置比旧路径更好。控制台行：**尚未测试** |
| Analog："No video signal" 在半数行的同步在连续两秒准时到达时消失，也在发射器测得有噪声的地方（`view/video.h`、`analog.status` 中的 `lines`）；这样一个秒计为一次 `link`，画面第一秒除外 | host 测试过（`mods/analog/test/video.test.ts`）并在录像上离线测量：噪声中和裸载波上最多 8 % 的行准时，距离边缘 80 至 95 %。**已在硬件上验证**（2026-12-13，fw 01.00.1600，RAM 安装，NTSC，四个天线 20 MHz）：发射器关闭时提示出现，打开时消失，低至 -82 dB 有 96 至 98 % 的行准时（10 MHz 强信号 98 %），低至 -86 dB 的弱画面无提示；关开电源在第二副眼镜上也如此。故障本身（发射器测得 8 至 17 % 噪声）、仅靠行判断的 `link`、第一秒例外、PAL：**尚未在硬件上测试** |
| Analog：`cp_offload`：无线电的第二个核心（CP）合并四个天线（`hook/cp_hook.c`，仅在其空闲任务的字是预期值时加载到空闲 ITCM；离开 analog 重新加载 DJI 固件） | host 测试过（`mods/analog/test/cp_mrc4.test.ts`、`combine.test.ts`）。**已在硬件上验证**（2026-12-13，fw 01.00.1600，RAM 安装，NTSC，20 MHz）：无采样丢失，无线电每样 40.6 周期中的 30.1，USB 6.1；有画面时四个核心 33 % 空闲，关闭时 15 %；从行到达到面板 2.0 对 1.7 ms（不含 pacer 余量，在无线电内），从帧的最后一个样到 USB 上最后一字节 0.46 对 0.28 ms；在距离边缘（-88 dB，各四轮）噪声相同，8.0 对 8.0 %；切到 O4 再回来。早期构建运行 80 分钟无丢失。**尚未测试：** 10 MHz、PAL、飞行、CP hook 不启动时眼镜上的合并回退路径 |
| Analog：在距离边缘、其他发射器旁边 | **尚未测试** |
| Analog：analog 开启时忽略 DJI 相机视图的双击 | host 测试过（`mods/analog/test/entry_test.c`）。它防止的崩溃在硬件上见过两次（2026-12-09）：analog 中一次点击留下角落灰色，下一次中止 `dji_media_server`，后者此后每次重启都中止直到断电重启。**已在硬件上验证**（2026-12-09）：analog 中双击无作用，DJI 相机视图在 O4 模式打开并工作，切回 analog 后再次被忽略。 |
| Analog：DJI 相机视图开启时被请求 | host 测试过（`mods/analog/test/entry_test.c`）。该 bug 在硬件上见过（2026-12-09）：视图的管线持有 GUI 平面，画面四次启动失败且屏幕保持黑。现在入口 worker 用双击自己的切换关闭视图，最多等待 8 秒 VstManager 的 OFF，再等 1.5 秒，然后启动服务；持续开启的视图以消息拒绝 analog。**已在硬件上验证**（2026-12-09）：O4 模式下虚拟 liveview 开启时，Select Aircraft > Analog 在 0.3 秒内将其关闭，画面 2 秒后启动，无屏幕拒绝，无 `dji_media_server` 中止；紧接着的双击被忽略。拒绝路径（持续开启的视图）无法强制：**未测试** |
| Analog：在 Select Aircraft 中离开 analog 去飞行器，不经 DJI 的 "switch aircraft?" 对话框（对话框自己的 commit，用一个从未显示的框发送；飞行器之间的对话框保留） | host 测试过（`mods/analog/test/aircraft_switch_test.c`）。**已在硬件上验证**（2026-12-09，permissive 会话，R2 上的 analog 相机）：ANALOG 到 O4 Air Unit Pro 和 ANALOG 到 O4 Air Unit 直接到 DJI 的 "Switching..."，无对话框，无线电回到数字且 DJI 切换跟随，菜单自行关闭；O4 Air Unit 到 O4 Air Unit Pro 无 analog 仍会询问（已取消）。Analog 到 O4 Air Unit Lite 和 O4 Air Unit Pro，连续多次切换：两者再次连接无需配对（2026-12-19，#264） |
| Analog：服务（崩溃、挂起、任意时刻停止、被杀死的服务）、频道列表、Select Aircraft 行、解码器对 burst 的掩蔽 | host 测试过（`mods/analog/test`） |
| Analog：ANALOG 行及其按下，另一个 mod 包装列表（`aircraft_list`）：对照第一个定义的 `Size`、`At` 和 setter 检查，并链接通过它们，模板瓷砖是第一个列出的 | host 测试过（`mods/analog/test/aircraft_switch_test.c`）；与 `aircraft_list` 一起**已在硬件上验证**（RAM 会话，隐藏若干类型）：ANALOG 行存在，跳过隐藏行的列表按表索引切换到按下的飞行器，ANALOG 启动了 analog |
| Analog：在跟随 20 MHz 的 10 MHz 流之前再次加载无线电（搜索，带宽设为 10 MHz），以及第一次两个频道都没有结果的搜索立即结束并在新鲜无线电上重试 | host 测试过（`mods/analog/test/service_test.c`）。在实验台上**已在硬件上验证**（2026-12-10，通过 USB）：从 20 MHz 画面搜索耗时 13 秒（2/2；之前 18 秒，2/2，有一次 45 秒：无采样扫描、无线电启动、第二次扫描）；从 10 MHz 画面 9 秒无无线电启动（2/2）；用 `tg config` 从 20 变为 10 MHz 的 3/3 次变化再次启动无线电并无中断地流式传输。那些运行前发射器已关闭，因此画面本身未评判。无线电启动后四个天线的首次 10 MHz 流有时以两倍速率运行并因环丢失一半采样（此更改前也是如此）：见下一行。无采样搜索的提前结束：在眼镜上**未测试**（未强制） |
| Analog：首 150 ms 丢失超过四分之一采样的流会再启动一次 | 在实验台上**已在硬件上验证**（2026-12-10，通过 USB，发射器关闭）：20 到 10 MHz 后四个天线的首次流以两倍场速率丢失一半采样达数分钟（已复现，2026-12-09 也如此）；重启后 4 次切换中 3 次再次启动，全部 4 次以 66 字段/秒无丢失流式传输；20 MHz 启动从未再次启动。无线电中的原因未知。画面本身：**尚未评判** |
| Analog：频道页面只在 analog 模式下自行搜索；O4 模式下只有第一次进入时搜索，因此之后打开它绝不会断开已连接的 O4 飞行器 | host 测试过（`mods/analog/test/channels.test.ts`）；在眼镜上**尚未测试** |
| Analog：无线电加载 O4 Air Unit Pro 的镜像（`za530_pro`）以及该集合的空 `cp_nvram` 和 `share_info`，无论 DJI 服务上次设置了什么飞行器，并且 analog 开启时 DJI 的服务保持关闭（它会把无线电的 `cp_nvram`、配对写回当前类型） | **已在硬件上验证**（2026-12-10/11，眼镜为 `za530_pro`）：强制 DJI 默认集合 `wa520` 反而得到 issue #99 的字并被拒绝；另一个类型的真实 `cp_nvram`（`wa520`）让 `radio_park` 失败如 Analog > Mini 4 Pro > Analog 后报告的那样，空的那个不会；服务关闭时 hook 就绪、调谐并流式传输 3 秒无丢样，R5 上发射器的电平与有服务时相同（各两次运行），`/cali` 中的 `cp_nvram` 未被写入。用户走完了没有服务的完整会话（2026-12-11）：画面、录制、Album、频道列表、Avata 2 > Analog、之后的 O4 Air Unit Pro，报告工作，未逐项检查。期间没有东西重启服务：init 在 boot 和 `dji.sdrs_agent_service=1` 时启动它，DJI 的脚本中只有生产脚本设置它。飞行：**尚未测试** |
| Analog：DJI 用于其遥控器的 2.4 GHz 模块（nRF52810，`dji_gfsk_agent`）在 analog 开启时关闭：服务停止，然后芯片的复位引脚保持且其放大器关闭；离开时服务再次启动，或在被杀死的服务之后的下一个服务启动（改过的 UI 也没了时，断电重启即可，与无线电相同）。不在眼镜启动后一分钟内，那时 DJI 更新器询问模块版本 | host 测试过（`mods/analog/test/gfsk_test.c`、`service_test.c`）。**已在硬件上验证**（2026-12-12，通过 USB，无遥控器或飞行器连接）：analog 中服务停止，引脚保持一分钟以上，采样与之前相同；离开后、`kill -9` 服务后（下一个服务让模块保持关闭）以及 analog 开启时 `tg stop` 后，服务运行且引脚在 3 秒内恢复，芯片再次应答并跳频；DJI 更新器没有向模块询问任何东西。在开着 O4 Pro 时从 analog 到 O4 Air Unit Pro、回来再切到 O4（2026-12-12，RAM 安装并带另一个小 analog 更改）：两次都在模块服务回来后 5 秒连接，无需再次配对。重启的服务丢失 DJI 的 ham 设置并取国家的区域（CE 而非 FCC），直到 UI 在飞行器连接时发送设置：那之后 5 秒内再次 FCC，两次都如此。最后开着 analog 的 boot 启动（`/vendor` 安装）：analog 在通电后 29 秒取得无线电，更新器在约 16 秒获得模块版本，模块在 60 秒被静音，更新器之后的检查未发现要做的事。用 DJI 遥控器（2026-12-13，由 #137 报告者）：analog 开启时其链接断开、2.4 GHz 载波随之消失，在飞行器和 Air Unit 模式下再次连接，仍保持配对。analog 后重新配对遥控器，以及 analog 期间 DJI 固件更新或 DJI 应用连接（此时模块无法应答更新器；先离开 analog）：**尚未测试** |
| Analog：OSD 只保留眼镜自己的部分（除非接收 HUD 显示其电池，否则为电池、录制和 SD 卡、安全框、中心十字和辅助线）；其余无论飞行器类型选择了什么，都以不透明度 0 绘制，并在 analog 结束时归还 | **已在硬件上验证**（2026-12-11，在 analog 前选择 Avata 2）：高度、距离、速度、飞行模式和无飞行器图标消失，留下眼镜的电池、录制时间和十字；离开到 O4 Air Unit Pro 带回 DJI 的 OSD（用户所见） |
| Analog：录制持续时长与飞行一样长。我们的 NTSC 录制在开始时通过 DJI 自己 RecordManager 的客户端设置 DJI 的录制器为 60000/1001（`media_recorder_set_param`，按下时，启动前）；worker 在录制器再次空闲且无待启动时归还它读取的速率（每秒 50），发现残留 59.94 的会话（崩溃）在第一轮归还。我们的录制停止后，其 DJI_nnnn.MOV 原地获得偶帧时间（`stts` 增量和时长；没有 box 改变大小）：只有自启动以来和上次重定时后写入的文件，只有当帧持续按下之间时间的整数字段且在 1 秒内，否则文件保持 DJI 写入的样子 | host 测试过（`mods/analog/test/movtime_test.c`、`entry_test.c`：重写、拒绝、文件选择、速率决定）。**已在硬件上验证**（2026-12-11，一个 NTSC 相机，画面中有秒表，RAM 安装）：之前，文件中 495.8 秒对应秒表 466.7 秒（+6.3 %，Album 2:08 对应 2:00）；设置速率后，DJI 自己的文件 +0.11 % 且 Album 随它；两者都用时，文件中 163.16 秒对应秒表 163.17 秒，Album 在 0.1 % 内。间隔 1.4 秒的两次录制各重定时一次；离开到 O4 飞行器 3 秒内归还 DJI 的速率，analog 再次设置它。**未测试**：PAL、飞行、满卡、分成多个文件的录制。按下时设置速率并在录制后归还：**已在硬件上验证**（2026-12-11）：启动前 20 ms 设置，停止后 0.9 秒归还 DJI 的，41 秒文件每帧间隔 33.37 ms；analog 开启且无录制时 `tg stop` 和 `tg start` 让 DJI 的速率保持原样。analog 录制期间结束会话（`tg stop`、卸载）可能留下 59.94 直到下次带此 mod 的会话或重启：期间 O4 录制短约 17 % |
| Analog：analog 开启时 DJI 对最后一个背景片段的询问（`media_recorder_get_param`，掩码 0x10，录制器 1）从第一次回复起就应答；它的每个其他调用通过，在 analog 外、询问中暂停 10 秒后以及失败后也通过 | host 测试过（`mods/analog/test/clip_poll.test.ts`）。在实验台上**已在硬件上验证**（2026-12-12，存储八个片段，无发射器，三次各 20 秒）：一个询问到达服务，媒体服务从四个核心的 9.3 % -> 2.7 %，空闲 15.5 % -> 23 %。其中在 analog 中两次录制（45 秒和 11 秒，通过 mod 自己的录制调用启动）：每帧解码，29.97 fps，长度正确，无更多询问。离开 analog 后 DJI 的询问再次通过，回到 analog 再来一次然后没有。由用户在发射器发射时：从快捷栏在 analog 录制，切到 O4 Air Unit Pro，在那里录制再回到 analog，两个文件都能在 Album 中播放。之后 O4 飞行的背景片段：**尚未测试** |
| Analog：在 Status 菜单命名频道列表的行上按 OK（由 DJI 的 "connecting" 通知创建的 analog 行）通过启动请求打开 Analog FPV 频道列表；该行的列表项获得激活槽，其他行和项保持原厂 | **已在硬件上验证**（RAM 会话，analog 开启）：在该行按 OK 打开频道列表，BACK 返回 Status 菜单，Calibrate 行和 Switch 按钮与之前一样工作，analog 关闭时原厂行什么也不做。analog 中该行只能作为菜单的第一个焦点到达：方向键跳过它，无论有无此更改 |
| Analog：接收 HUD（`view/hud.c`，通过 core.display 的 overlay 卡片） | host 测试过（`mods/analog/test/hud.test.ts`、`device/core/display/test/popup.test.ts`）：设置、在用天线及其条、根据最后一秒准时行和持续低电平的颜色、停滞的流、来自日志的眼镜电池（截断的行、NUL 字节、日志重新开始、无新报告）、屏幕上和右侧栏中每个位置避开 DJI 的录制时间和 "No video signal"、每个电平一个文件、DJI 隐藏视图的去和回（`bgsupp.test.ts`）、只发布变化的像素、移动时新帧文件而关闭时没有、无需等待的停止。**已在硬件上验证**（2026-12-13，fw 01.00.1600，RAM 安装，NTSC，20 MHz）：全部四个、两个和最佳天线各自显示在用的天线；NO SIG 随 "No video signal" 消息出现和消失，并低至 -86 dB 保持消失；-80 dB 时琥珀色；在快捷栏下隐藏并返回；切到 O4 再回来；从行到面板 2.0 ms，有无 HUD 空闲 CPU 14 %。条在顶部居中时（2026-12-14，NTSC，全部四个）：避开 "No video signal" 消息，其中的眼镜电池和 DJI 图标被隐藏，关闭 HUD 时回来；右侧栏中部在 DJI 录制时间下方。在电平需要持续低 2 秒之前的按准时行着色：墙后绿色、琥珀色、红色、琥珀色、绿色无闪烁，-10 dB 绿色。用那条规则：-76 至 -79 dB 且 98 % 行准时为琥珀色，-72 再次绿色，画面在 -88 破裂时红色。DJI 电池在快捷栏下立即回来，HUD 返回时消失；无信号时右侧栏底部避开 "No video signal" 消息。HUD 第一版：在 DJI 菜单、Album 和控制台下隐藏，录制时每秒五次重绘花费 1.4 点空闲 CPU 且无延迟。**尚未测试**：干净画面上测得有噪声的发射器（闪烁只在模拟中复现）、停滞的流、值缺失时 DJI 电池回来、有画面时右侧栏顶部和底部、画面期间 DJI 消息覆盖右侧栏底部、PAL、与屏幕一样宽的 picture、飞行 |
| 截图（`tg dev snap`）和按键（`tg dev key`） | **已在硬件上验证** |
| `tg ui`：`tg_ui` 写入的状态（`run/ui.state`）只在新 host 请求（`run/ui.state.req`）存在时写入，按键逐个确认，我们的应用没有屏幕或按键不属于 `tg ui` 后没有按键，标为危险的行和对话框上拒绝 OK，跨 USB 断开时的按下 | 针对为 host 构建的控制台 host 测试过（`device/core/settings/test/uistate.test.ts`、`uidrive.test.ts`）；**已在硬件上验证**（2026-12-09，permissive RAM 会话，在请求文件存在之前）：导航、滑块、选择、带 expect 的脚本、在 "Reboot goggles" 上的拒绝、关闭。请求文件、选择器、Logs 药丸、对话框和硬件上的 USB 断开**尚未验证** |
| PC Display 和 Screen Cast 共享的视频接口锁；Screen Cast 桥接只在它是活动的 Screen Cast 桥接时向持有者发信号（pid、启动时间和二进制通过 pidfd 检查，然后通过它发信号；没有 pidfd 则不发送，桥接说 "close it first"，日志指出 pidfd 错误） | 随视频接口移除（PC Display 和 Screen Cast 在控制链路上流式传输；Screen Cast 自己通过 `bridge.lock` 的接管保留） |
| 同一把锁，permissive（#59），RAM 推送 `feat/screencast-usb` a5e4fc0（O3 Air Unit 连接） | **已在硬件上验证**：第一个 `tg screencast` 被杀（`kill -9`，其桥接仍在运行），第二个替换了该桥接（桥接日志按 pid 和启动时间命名它）并以 44.7 fps 直播 liveview；cast 期间从菜单启动 PC Display 在显示眼镜 UI 时等待（`tg dev snap`），只在 cast 结束时取走接口，Back 结束它。该构建可以在没有 pidfd 时回退到 `kill()`；仅 pidfd 的接管（内核 5.4.123 有 pidfd）只 host 测试过，需要硬件复查 |
| 在 stack 构建 v0.3.0-c02ab090 上通过 USB 的 Screen Cast（permissive，#59；USB liveview，无飞行器连接）：12 秒的 `tg screencast --source=liveview` | **已在硬件上验证**（2026-12-07）：44.7 fps，1920x1080 H.264，`ffprobe` 解码 492 帧 |
| 同一构建：用 `kill -9` 杀死 `tg screencast`（其桥接仍在运行），然后第二个 `tg screencast` | **已在硬件上验证**（2026-12-07）：第二个 cast 替换了第一个桥接（新的桥接 pid，旧的消失）并以 44.6 fps 播放，解码 484 帧。替换来自启动（core.menu 替换同一条目的运行实例），因此桥接自己的 pidfd 接管（`take_interface`）未运行且其日志行未见到：该路径在硬件上**尚未验证**。第一个存活时第二个 `tg screencast` 被 host 拒绝（"video interface is in use by another program"） |
| 同一构建：cast 期间从菜单停止 | **已在硬件上验证**（2026-12-07）：Apps 显示 Screen Cast 开启及 LIVE "Casting"；桥接记录 `session ended: stopped`，CLI 打印 "the goggles ended the cast: the bridge was stopped"，开关关闭且无桥接进程留下。CLI 的退出码未捕获 |
| Screen Cast，liveview 源（`--source=liveview`）：桥接通过 DJI 的客户端库订阅 DJI 的媒体数据通道 `zv900_app_liveview_chn`（从 `/system/lib64` dlopen，只读）并转发 H.264 访问单元 | **已在硬件上验证**（RAM 推送，SELinux enforcing，桥接无拒绝）：20 秒运行得到 947 帧、44.7 fps、3.3 至 3.8 Mbit/s，`ffprobe` 读取 High profile、level 5.2、1920x1080，解码帧与 `tg dev snap` 匹配；桥接使用约 13 MB 且无可见 CPU。浏览器面板的 WebCodecs 播放器在 Linux 上的 Chrome 中针对已安装构建运行并显示直播流；连接飞行器（O3 Air Unit）时以 49.9 fps 和 20.0 Mbit/s 显示实时视频。DJI 客户端调用的结构布局只在此固件（01.00.1600）上找到；其他固件可能改变它们。**未验证**：长时间运行，以及 DJI 自己的手机应用共享开启时同一通道的第二个 PC 侧消费者 |
| Screen Cast，drone 源（`--source=drone`）：桥接通过 DJI 的客户端库订阅媒体数据通道 `zv900_liveview_pigeon_chn`（绘制 OSD 之前的相机画面）并原始转发解码的 NV12 帧 | **已在硬件上验证**（RAM 推送，SELinux enforcing，桥接无拒绝，O3 Air Unit 连接）：1440x1080 NV12 帧（stride 1536），解码帧显示相机画面，无 OSD 或菜单（O3 Air Unit 和 O4 Air Unit）；源提供约 50 fps；USB 2.0（480M）传输 1440x1080 为 9 至 10 fps（168 至 187 Mbit/s，回调到写入约 150 ms）和 720x540 为 27 至 29 fps（125 Mbit/s，约 30 ms）。桥接的 CPU 使用未测量。连接飞行器时 `liveview_wlvdec_chn` 没有给出帧。**未验证**：浏览器面板的 NV12 视图；飞行器关闭时第二通道的行为；未尝试硬件编码器路径，因此它只携带原始帧 |
| 上述运行之后对 Screen Cast 和 PC Display 的更改（审查修复）：接管的 SIGKILL 只到达收到 SIGTERM 的持有者；同一流稍后的 HELO 得到自己的 INFO，另一个流的 HELO 看到其 INFO 和原因，早先会话的 QUIT 被稍后的 HELO 读取时被忽略；drone 源的第一帧保留给 INFO；部分发送后不再有记录；Web 应用拒绝一个页面中的第二个视频管道；桥接沉默或 USB 写入失败的 cast 以失败结束；`tg screencast` 选择眼镜（或 `--serial`），在 cast 中途 USB 失败或输出未写出时以非零退出；锁绝不再命名死持有者，不能写其名字的持有者放手，接管最多等待一秒仍在命名自己的持有者；没有就绪标记的桥接归还接口；NV12 速率是平均值，最多一帧突发（任意 N 个周期内 N+1 帧）；drone 源首帧等待期间停止会跳过回退通道；STAT 的间隔在读取计数器时结束；Web 面板离开时放弃待处理的启动 | host 测试过（随后还有 `device/lib/usbvideo/test` 和 `host/core/test/link-video.test.ts`，两者随视频接口移除；`mods/screencast/test`、`host/cli/test/screencast-sink.test.ts`）；在硬件上**尚未验证**。未 host 测试（没有 harness）：drone 回退通道以空队列启动并丢弃早先订阅的帧；PC Display 在任何线程前重置过期的 3D 时序，保留 GUI 直到获得视频接口（无法打开的 `-1` 桥接退出），并限制其停止时的最后写入 |
| Network mod（`mods/network`），热点（`mode=ap`）：作为 `wifi` 的 hostapd、dnsmasq、持有者进程、状态文件 | **已在硬件上验证**（RAM 推送，SELinux enforcing，会话无拒绝）：`tg network` 保存并读回设置，并在接触眼镜之前拒绝短密码、频道 14、未知模式、名称中的引号和未知标志；`tg config network` 隐藏密码。More → Network 启动热点（WPA2，频道 11，802.11n）；手机加入，从 dnsmasq 获得 192.168.4.53，无默认路由，并 ping 通 192.168.4.1。再次 More → Network 将其关闭：没有 hostapd、dnsmasq 或持有者留下，无状态文件，`wlan0` down |
| Network mod，加入（`mode=join`）：作为 `wifi` 的 wpa_supplicant、以程序自身为其脚本的 busybox udhcpc | 在 WPA2 家庭网络上**已在硬件上验证**：More → Network 约 8 秒内通过 DHCP 获得地址，无默认路由添加，双向 ping；`network status --json` 为 up；已加入时 `network up ap` 被拒绝（退出 1），普通 `network up` 无变化（`changed=0`）；`network down` 未留下 wpa_supplicant、udhcpc 或持有者且 `wlan0` down；第二次 `down` 说已 down；模式关闭时 `up` 退出 3 且不触碰任何东西。同样 `wifi*.c` 代码的早期运行：错误密码在 20 秒后结束启动，无任何东西仍在运行；启动中再次选择菜单条目以及关联期间和 DHCP 期间的 SIGTERM 未留下守护进程且 `wlan0` down；`dji_network` 保持其 pid 和启动时间 |
| Network mod：DJI 自己的 Wi-Fi（不是我们的 hostapd 或 wpa_supplicant）运行时拒绝；CLI 契约（`up`、`down`、`down --holder`、`status`、`toggle`、持有者、状态文件、僵尸持有者、死亡持有者的接口）；通过失败启动记录的守护进程；DHCP 租约续期 | host 测试过（`mods/network/test/network.test.ts`）；硬件运行期间未开启 DJI 的 Wi-Fi。网络面板只经 `svelte-check` 检查；在浏览器中针对真实眼镜**尚未测试**。`usb-ethernet` 链接未实现 |
| Network mod，上述硬件运行之后的更改 | 针对热点**已在硬件上验证**（permissive（#59），RAM 推送包含此分支的 `feat/network-band` 构建，眼镜自己的 Wi-Fi 关闭）：hostapd 和 dnsmasq 启动，其 socket 在运行目录的 `sockets/` 中，`network signal` 不再触碰 DJI 的 `/data/misc/wifi/sockets`（其 mtime 未变）；`down --holder` 用错误启动时间保持链接，用正确启动时间将其关闭且无残留。**尚未在硬件上测试**：join、DHCP 租约续期（租约一半时 `udhcpc -r`，耗尽时丢弃链接）、启动命令在 SIGTERM 时停止 |
| Network mod，硬件上看到的限制 | 在 SELinux enforcing 下（#59 之前），从 ADB shell（`su`）运行 `network status` 将状态读为 down，因为它看不到持有者。热点（`mode=ap`）也被 Pixel 6 Pro 加入（WPA2，频道 11），获得地址并 ping 通眼镜 |
| 在 #59 构建上的 Network mod（RAM 推送 `feat/network-band`，v0.3.0-ff06e2a4，SELinux permissive（#59）），从 ADB shell（`su`）作为程序运行 | **已在硬件上验证**：2.4 GHz 频道 6 热点在 0.8 秒内启动（包括驱动加载）；Pixel 6 Pro 加入（WPA2，2437 MHz），获得 192.168.4.79 并 ping 通 192.168.4.1。从 ADB shell 的 `status --json` 将链接读为 up。加入 WPA2 家庭网络：3 至 6 秒内通过 DHCP 获得地址，无默认路由。`network down` 未留下 hostapd、wpa_supplicant、dnsmasq、udhcpc 或持有者，无状态文件，`wlan0` down。在 join 的第 1 秒和第 3 秒向 `up` 发送 SIGTERM 结束它（"stopped while the link came up"），同样无残留。未运行：热点启动期间的 SIGTERM（它在一秒内完成） |
| Network 频段、5 GHz 热点、国家和 `network signal`（RAM 推送 `feat/network-band`，v0.3.0-ff06e2a4，SELinux permissive（#59）） | **已在硬件上验证**：在家庭网络上以 `band=auto`（5240 MHz）、`5low`（5240 MHz；`freq_list` 和 `scan_freq` 5180 至 5240，`bgscan=""`）和 `24`（2422 MHz，O3 上行频段的 `band_warning`）加入。加入期间 `network signal`：-21 至 -33 dBm，链接速度 200 至 433 Mbit/s。只在频道 157 看到且 `band=5low` 的网络在 26 秒后被拒绝："\"…\" is only on channel 157 (5785 MHz), which band=5low does not allow …"，无东西仍在运行。修复前在只在频道 6 看到的较弱网络上的首次尝试给出通用 "not connected" 消息，其扫描结果只包含带内频道；wpa_supplicant 在其上次扫描运行时对扫描请求回答 FAIL-BUSY（手工所见），因此查找扫描现在在 FAIL-BUSY 上重试。较弱网络未再尝试。热点 `channel_5g=36`、`country=US`、`band=5low`：`hw_mode=a`，0.3 秒启动，Pixel 6 Pro 以 5180 MHz（802.11ac）加入并 ping 通眼镜。在任何东西运行前拒绝：`channel_5g=36` 无国家，以及 `channel_5g=36` 配 `band=24`（消息命名 `channel_5g` 和 `band`）。**限制**：ap 模式下 `network signal`（带或不带 `--peer`）给出 `rssi_dbm: null`，"no signal reading"：此驱动上 hostapd 的 `all_sta` 没有 `signal=`，`/proc/net/wireless` 没有 AP 行。未测试：加入时漫游出频段（仅 host 测试过）；浏览器中的面板 |
| Network mod，上述所有硬件运行之后的更改（审查修复：设置重启在状态锁下交给新的 `up`，失败的 `up` 后面的 `up` 失败，取消的 `down` 不改变任何东西，持有者的交接绝不回滚它不拥有的链接，pidfile 保留直到守护进程消失，僵尸不是无线电所有者，`state=`/`wpa_state=` 逐行匹配，未报告频率使带频段 join 失败，租约续期只在记录时计数且受租约限制，续期时检查前缀，续期后重新发布地址，每次加载读一次配置） | host 测试过（`mods/network/test/network.test.ts`）；在硬件上**尚未验证** |
| Network mod，后来审查修复：从匿名 `O_TMPFILE` 链接板卡 INI（需要内核和 `/data` 文件系统支持），持有者直接从抽象地址轮询 wpa_supplicant 的控制 socket，命令输出通过管道，`nak` 丢弃地址，在加入宽限后没有关联或（带频段）频率的 join 被丢弃，`down` 重置它不得不杀死的持有者的接口，取消的交接在无状态锁时应答 | host 测试过（`mods/network/test/network.test.ts`）；在硬件上**尚未验证** |
| Network mod，join，在 stack 构建 v0.3.0-c02ab090 上（permissive，#59；此分支在 fb450cc 加上 stack 的 Home 行） | **已在硬件上验证**（2026-12-07）：在保存的 WPA2 join 上 `tg dev open network` 从 `starting` 到 `up` 并通过 DHCP 获得地址，笔记本 ping 它两次；Home 药丸变灰、变绿，然后在 Apps 开关关闭网络后再次变灰，`down` 将状态留为 `down` 且无地址。那次运行未检查，因此上面两行保留其状态：租约续期和 NAK、AP 丢失和重关联、`O_TMPFILE` 板卡 INI、单独抽象 socket 轮询，以及持有者 SIGKILL 后的 `down` |
| Network `up` 等待者拒绝其取消尝试的替换；WebADB 重连和控制链路回退都不能在密码面板后切换眼镜；丢弃的重连释放其 USB 传输；`tg adb --serial` 要求在 USB 选择和 ADB 重连时使用相同序列号 | 用 dry-run 链接和假 USB 设备 host 测试过；在硬件上**尚未验证** |
| Screen Cast 通过网络 mod 的热点（`mode=ap`）：从桥接执行 `network up` | **已在硬件上验证**（RAM 推送，SELinux enforcing）：More → Screen Cast 通过 `network up` 在 0.36 秒内启动热点（`changed=1`，`network.state` up，桥接在 TCP 47800 和 UDP 47801 上监听），Linux PC 看到它在发信标（频道 6，WPA2）。首次运行被截断（测试的 PC 崩溃，原因未确定）；第二次运行是下一行。 |
| Screen Cast 通过网络 mod，第二次硬件运行（RAM 推送 PR 分支，SELinux enforcing，会话无拒绝；眼镜自己的 Wi-Fi 关闭） | **已在硬件上验证**：在加入的 WPA2 5 GHz 网络上，Screen Cast 通过 `--host` 和 `--discover`（1.1 秒，地址扫描）：liveview 1920x1080 H.264 44.7 fps，2.5 至 4.7 Mbit/s，0 丢帧，解码帧是 DJI 空闲屏幕；链接已 up 时再次选择菜单条目只停止桥接（`changed=0`），然后 More → Network 关闭链接。链接 down 时 Screen Cast 将其启动，第二次按下再次关闭。未测试：通过热点流式传输（手机上没有说该协议的应用） |
| 拆分前：Screen Cast 自己的 Wi-Fi 热点，与 `mods/network/src/wifi*.c` 相同的代码 | **已在硬件上验证**（RAM 推送，SELinux enforcing，ADB shell 之外无拒绝；Linux PC）：驱动加载后不到 0.5 秒启动，PC 获得 192.168.4.80 且无默认路由；`tg screencast --discover`（广播）和 `--host=192.168.4.1` 流式传输：无飞行器 30 fps、2.4 Mbit/s、20 秒内 618 和 637 帧；连接 O3 Air Unit 时 liveview 50 fps、20 Mbit/s，drone 源 `--scale=4`（360x270 NV12）30 fps、35 Mbit/s、0 丢帧；录像用 ffmpeg 解码。停止（再次选择菜单条目）未留下 hostapd、dnsmasq 或桥接，`wlan0` down 且无地址 |
| 拆分前：通过加入网络的 Screen Cast（与 `mods/network/src/wifi*.c` 相同代码） | 在 WPA2 家庭网络（TP-Link Deco，5 GHz）上**已在硬件上验证**：`--discover` 和 `--host=` 流式传输（20 秒：601 和 635 帧，均可解码）。发现：眼镜的 sprdwl 芯片休眠时错过广播（桥接超过一分钟完全收不到帧；`iw ... power_save off` 无变化），因此 `tg screencast --discover` 回退到询问 PC 的 /22 的每个地址：约 1.1 秒找到眼镜，3/3 次 |
| 拆分前：在 Wi-Fi 启动期间停止 Screen Cast | **已在硬件上验证**：启动后 0.2 秒和 1 秒再次选择菜单条目在 Wi-Fi 启动时停止桥接；关联和 DHCP 期间的 SIGTERM 分别在 0.3 和 0.5 秒结束它；每次没有 hostapd、wpa_supplicant、dnsmasq、udhcpc 或桥接留下且 `wlan0` down |
| Screen Cast 侧的网络 mod CLI 契约：只有 `network status`（链接、其持有者、仍在启动的链接） | host 测试过（`mods/screencast/test/net_ask.test.ts`，针对为 host 构建的网络程序） |
| 0.3.0 之前：Screen Cast 只释放它启动的链接（`down --holder`），permissive（#59），RAM 推送包含此分支的 `feat/network-band` 构建，热点 | **已在硬件上验证**：More → Screen Cast 启动热点；在 shell 执行 `network down` 和新的 `network up ap` 后，再次选择菜单条目停止桥接并保留新链接（桥接记录其链接不再是它启动的那个）；链接由桥接自己启动时，第二次按下将其关闭且无 hostapd、dnsmasq 或桥接留下。此运行未尝试通过热点流式传输 |
| 通过网络 mod 的 Screen Cast，那些硬件运行之后的更改：实时监听器变化、更改地址检测、链接交接时取消、将截断的录制报告为失败；Network mod 的授权结束（`network status` 持有者）结束会话、有序停止时 DONE、启动请求总是 USB 且只有菜单点击（`TG_LAUNCHED_BY=menu`）才服务网络或停止桥接、忽略替换者 SIGTERM 的 USB 桥接被 SIGKILL、桥接日志的共享轮转和每分钟行配额（I7） | 用假源、host 网络程序和回环 socket 的 Host 测试；此 stack 在硬件上**尚未验证**。来自 `core.menu` 的 `TG_LAUNCHED_BY`（点击与启动请求）未 host 测试：`core.menu` 只在 `dji_glasses` 内运行。 |
| Network mod 0.3.0：Screen Cast 读取 `network status`，从不启动或停止链接。开关启动保存的 Mode（`ap` 或 `join`，默认 `ap`；存储的 `off` 读作 `ap`，band `auto` 读作 `both`）。 | 用 dry-run 无线电的 Host 测试（`mods/network/test`，Screen Cast 的 `net_ask.test.ts`）；在硬件上**尚未验证**。描述 Screen Cast 启动链接的硬件行早于此更改。默认设置下第一次按下启动带公共密码的热点；面板会警告。 |
| 默认开启 5 GHz 热点，频道 36；单次切换回 2.4 GHz；保存的国家或固定 `US` 回退 | 在硬件上**尚未验证**：新默认和迁移 host 测试过。之前手动 `country=US`、频道 36 的热点已在上面验证。频道 36 至 48 在某些地区是低功率、仅室内。用户负责当地规则：在 Web 面板或 `tg network --country=CC` 设置实际国家，或关闭 **5 GHz hotspot**。 |
| Home 显示 Network 启动失败的原因，且不会用旧错误覆盖之后的链接 | 在硬件上**尚未验证**。Host 测试覆盖缺失的 join 名称、DJI Wi-Fi 占用无线电，以及无法将链接交给持有者。如果运行目录本身无法写入，则没有 Home 文件；程序仍在 stderr 报告失败。 |
| Network 拒绝不可读或过大的设置；丢失保存的设置结束运行中的链接，而不是打开默认热点 | 用 dry-run 链接 host 测试过。在硬件上**尚未验证。** |
| 通过网络 mod 的 Screen Cast，在 stack 构建 v0.3.0-c02ab090 上（permissive，#59；加入 WPA2 家庭网络，liveview，无飞行器连接） | **已在硬件上验证**（2026-12-07）：在 Apps 点击 Screen Cast 以网络模式启动桥接（TCP 47800，发现 UDP 47801）；`tg screencast --discover --source=liveview` 在 1.1 秒内连接，44.7 fps，解码 442 帧 1920x1080。UDP 广播在此 Wi-Fi 上无应答，地址扫描（1022 个地址）找到眼镜，因此广播应答在此**尚未验证**（AP 广播过滤或桥接监听器：未调查）。cast 必须先在眼镜上启动：之前 `--discover` 找不到桥接。桥接记录 PC 连接和 `session ended: the PC quit`，并继续监听直到停止 |
| `tg screencast --serve` 和 `--stop`（桥接的 `--network` 和 `--stop` 启动参数）：从 PC 启动和结束网络 cast，无链接时绝不回退到 USB | **已在硬件上验证**（2026-12-09，在 stack 构建 v0.3.0-e9acc3d3 上 RAM 推送 `screencast` 和 `network`，加入 WPA2 家庭网络，liveview，无飞行器连接）：Network 开启时，`--serve` 在 0.9 秒内以网络模式启动桥接（TCP 47800，发现 UDP 47801）；`tg screencast --discover` cast 14 秒 48 fps，解码 606 帧 1920x1080；`--stop` 结束桥接（`stopped the Screen Cast bridge`），第二次说没有运行；Network 关闭时，`--serve` 失败并说 `the network mod has no link to give`，不留桥接、状态文件或 USB 声明。请求路径也 host 测试过（`mods/screencast/test/bridge.test.ts`、`host/cli/test/serve.test.ts`） |
| 同一构建：网络 cast 后从菜单停止 | **已在硬件上验证**（2026-12-07）：点击运行中的条目记录 `stopping`，开关关闭且无桥接进程留下；Apps 开关随后关闭网络 |
| Hub：`tgd` 下的生命周期、IMU 扇出、每条退出路径上的 MCU 停止（I10） | 用假 MCU host 测试过（`device/core/hub/test`）；在硬件上**尚未验证** |
| 在 permissive 会话中从 ADB shell（`su`）访问 Hub socket | **已在硬件上验证**（enforcing 下 `su` 可能无法连接） |
| 通过 hub 的 PC Display 头部追踪 | 在 PC Display checkout 中 host 测试过；在硬件上**尚未验证** |
| 硬件上的 Web 应用（连接、安装、远程、PC Display 面板） | **尚未测试** |
| 在 host 会话中 `tgd usb switch`（`boot.rc` 的 `ctl.loadrc` 和从会话域切换；页面重连无需重新选择设备） | 从 init 服务（`tinkerglass_usbswitch`）**已在硬件上验证**：从会话域 `ctl.loadrc` 加载 `boot.rc` 和功能设置可用，模式约 0.2 秒绑定，ADB 在其中回来。首次尝试从 ADB shell 的分离子进程挂起眼镜（init 的 `stop adbd` 在 `none` 和 `tinkerglass` 之间杀死 adbd 的整个 cgroup：USB 未绑定，屏幕黑直到断电重启，未同步的 boot 触发器丢失）。从 shell 启动的会话也随 adbd 死亡，因此 host 在启动会话前切换，或之后再次启动它 |
| boot 启动时的 USB 模式（然后是控制 0/1 和视频，现在是两个 link 接口；无 DUML 的 ADB）、BACK 绕过保留原厂 USB、`tg stop`/安装保留 USB、`tg-usbd` 重启 | 在 enforcing 下**已在硬件上验证**（fw 01.00.1600，Windows 11 host）。macOS host（26.6，Apple M4；2026-12-19，fw 01.00.1600，RAM 安装，#264）已测试：`tg adb`、`tg dev push`、`tg status` 和 `tg logs`，无需驱动步骤。Linux host：**尚未测试** |
| 带 RNDIS 和 SD 卡的 USB 布局（`tinkerglass,rndis,mass_storage`，bcdDevice 0x0541：RNDIS 0–1，mass storage 2，DJI bulk 3，DUML 4，无端点占位 5–7，ADB 8，控制 0/1 在 9/10，视频在 11） | 在同一点布局的手动 RAM 测试中**已在硬件上验证**（Linux host）：gadget 以 0 端点 FunctionFS 占位绑定，ADB 回来，SD 卡作为 14.8 GB exFAT 驱动器到达 PC，`rndis0` 在 192.168.60.2 上 up 且 PC 上有 `rndis_host` 接口，接口 0–4 与原厂相同（含端点）。通过 `tgd`/`tg-usbd`/`boot.rc`**已在硬件上验证**（2026-12-16，Linux host）：从不重启的之前布局更新后 Web 应用显示 "Restart the goggles once"；重启后 boot 启动进入模式（bcdDevice 0x0541，按此顺序的十二个接口，tg-usbd 的占位描述符被接受），SD 卡作为 14.8 GB 驱动器到达 PC 且 RNDIS 接口出现。Windows（9–11 上的 WinUSB，3–7 上的 DJI Assistant 驱动）、Cosmostreamer 类型直播、PC Display / Screen Cast 和 Web 应用重连**尚未测试** |
| 两个相同的 link 接口代替控制 0/1 和视频（bcdDevice 0x0542，接口 9–10，`ff/54/01`；其余十一个接口如上）；host 声明最低空闲的一个，Web 应用只声明第一个（在别处持有：它留在 ADB 上） | host 测试过（`host/cli/test/bootrc.test.ts`、`host/core/test/link-claim.test.ts`、`host/cli/test/usblink.test.ts`、`host/web/test/app-usb.test.ts`）；在硬件上**尚未验证** |
| 控制链路上的流（`StreamOpen`，频道 1–255，`tg_stream.h`）：双向字节、任一方向关闭、mod 停止读取而请求仍被应答时流被丢弃、新 Hello 或客户端结束时流结束；通过流的 PC Display 和 Screen Cast | host 测试过（`device/core/link/test/link.test.ts`、`host/core/test/link-stream.test.ts`、`mods/screencast/test`、`mods/pcdisplay/test`）；Screen Cast 用 `tg screencast`**已在硬件上验证**（2026-12-20，v0.5.0-dev-fe44ba45）：通过流的画面，以及查看器不声不响关闭后下一个连接立即得到服务。在硬件上**尚未验证**：PC Display（eyepiece-pc 仍说协议 1）、浏览器查看器、吞吐量和眼镜的 socket 缓冲区（`wmem_max` 限制 `limits.link_stream_buffer`） |
| 来自静态分析的修复：`osd_fonts` 合成将图标像素保留在单元网格之外、桥接监听器检查 `socket()`、`pcdisplay_bridge -Z` 在运行 hub 前丢弃 `LD_PRELOAD`、`tgd` 跳过空白字符的 index 行 | 仅 host 测试（`mods/osd_fonts/test`、`mods/pcdisplay/test`、`device/runtime/tgd/test`；面板的拒绝处理器没有测试）；在硬件上**尚未验证** |
| permissive 切换（`tgd boot` 和 host） | 只覆盖内核的检查：init 的属性服务保持 enforcing，因此 shell 不能更改 USB 模式或其他受保护属性 |
| 共享动态 UI 调色板（`core.settings` 1.4.0，SDK 1.2.0，`<run>/ui/palette`） | host 测试过（`device/core/settings/test/settings.test.ts`）。在 Goggles 3 上**已在硬件上验证**（fw `01.00.1600`，RAM 安装独立 `themes` mod）：控制台和 DJI 原厂菜单之间实时切换，`--undo` 干净恢复。持久安装/卸载以及存在调色板时重启：**尚未测试** |
| 主题形状（`core.settings` 1.5.0，SDK 1.4.0，版本 2 `<run>/ui/palette` 中的 `tg_style`）：斜角、直角角落、标题带、复选框、轨道条、半透明卡片；16 个 `enum` 选项 | host 测试过（`device/core/settings/test/settings.test.ts`、`device/core/link/test/link.test.ts`）；在 Goggles 3 上**已在硬件上验证**（`ro.dji.build.version` 10.00.67.17，RAM 安装，permissive 会话，2026-12-17），配合 themes mod 0.2.0：深色和浅色变体的 14 个主题、从 `tg config` 依次 34 次主题更改、每个控制台标签页和 mod 页面、16 个选项的列表、一个危险问题（无标题带）、一个日志详情、无样式主题移除样式、一个滑块、一个开关以及其他 mod 的选择，以及控制链路（控制 1：`GetSchema` 给出 16 个选项，`SetConfig` 设置选项 13 至 16）；会话保持健康，日志无警告或错误。**尚未验证**：持久安装、enforcing 会话 |
| 跨 `RTLD_LOCAL` 库的符号查找（SDK 1.6.0，[tg_sym.h](../../device/sdk/tg_sym.h) 中的 `tg_sym` / `tg_sym_next`）：由 core.menu 和 core.display 使用 | host 测试过（`device/sdk/test/sym.test.ts`：`dlopen(RTLD_NOLOAD)` 和原始 `DT_GNU_HASH`/`DT_HASH` 符号查找，针对以 `RTLD_LOCAL` 打开的库）；通过下面 N3 行中的 core.menu 和 core.display **已在 Goggles N3 硬件上验证**（一台设备，fw `01.00.0900`）。在 Goggles 3 上 `dlsym(RTLD_DEFAULT/RTLD_NEXT)` 仍然优先应答，与之前路径相同 |
| Goggles N3（`zv300`）通过 `dji_blackbox` DUML 命令的 root ADB | 在一台 Goggles N3 上**已在硬件上验证**（fw `01.00.0900`，build 29024）：ADB shell 为 root（`u:r:su:s0`）。Goggles 3 路径不变（host 测试）。2026-12-18，fw `01.00.0900`，从 Linux 用 `tg adb`：有现成脚本和无脚本（约 8 秒写入，逐字节是预期脚本）。2026-12-20，相同眼镜和固件，从 Linux 用 `tg adb`：脚本现在是 `/data/dji/tg-adb.sh`；在另一个工具只退出 0 的 `boot-adb.sh` 存在时，之前的版本停留在原厂 USB，这个版本在重启后写自己的脚本、切换到 ADB 并保持另一个文件不变；连续六次更多切换全部被注意到。在 Windows 上测试者的眼镜上用 Web 应用，那里之前没有工具开启过 ADB，以及 Goggles 3 也在 USB 上时用 `tg adb`。**未测试**：硬件上被截断的写入（仅 host 测试）、在浏览器中选择两副眼镜之一 |
| Goggles 3 在 N3 工作之后（每种安装布局一个后端，`tgd` 和会话代码与 N3 共享） | **已在硬件上验证**（fw `01.00.1600`，2026-12-20，9 个 mod，用 `tg`）：从 2026-12-15 的构建持久更新、`tg reboot` 后 mod 自行启动、RAM try 及其撤销、再两次更新、回滚、卸载和干净安装；mod 和设置保持不变 |
| Goggles N3 enforcing 扁平后端（`vendor_flat` 安装/卸载、`/vendor/tg_*` 两域推送、`/data/tinkerglass/current`、扁平状态/会话、CLI/Web 运行器） | host 测试过（`host/core/test/flat*.test.ts`）并在使用之前 boot 钩子的一台 Goggles N3 上**已在硬件上验证**（fw `01.00.0900`，build 29024）：安装和 `tg start --full` 健康 3/3，tinkerglass 行和控制台，冷 boot 重启核心和 analog mod 健康 3/3，真实重启后 `/vendor` 只读。boot 钩子现在是用 `/vendor/tg_boot.rc` 和 `/vendor/tg_bootstrap.so` 的 `/cache` 触发器；测试了什么见 boot 启动行，从 Web 应用安装和卸载见下面的行。**未测试**：其他 N3 固件 |
| Goggles N3：从应用更新、mod 面板、通过扁平后端（`host/core/src/flatbackend.ts`）的设置和日志 | host 测试过（`host/core/test/backend.test.ts`、`flat-installed.test.ts`）并在一台 Goggles N3 上**已在硬件上验证**（fw `01.00.0900`，2026-12-18）：从 Web 应用更新 Background、其面板、用 `tg config` 实时更改 `picture`（不到 0.5 秒，无需重新加载）和 `tg logs`；之后还有安装和从应用上传图片 |
| Goggles N3：安装、回到上一版本、移除旧文件、卸载（`host/core/src/flatinstall.ts`） | host 测试过（`host/core/test/flatinstall.test.ts`：更新中每次单点更改时连接丢失、无法启动的版本、损坏的上一版本、卸载先移除触发器并保持 DJI 文件不变）。回到上一版本**已在硬件上验证**（2026-12-18，fw 0900：启动丢失的更新回退并运行），保留一个 mod 的更新也验证了；在两个文件之间杀掉 host 而中断的更新（原厂菜单保留，通电不启动任何东西，再次安装修复它）以及移除旧文件也验证了。卸载也验证了（`/vendor` 中没有我们的东西，无触发器）。PR #240 之前的构建修补了 DJI 的 `gps.default.so`：先用其中一个构建卸载。 |
| Goggles N3：为扁平布局构建的 `tgd`（`TG_FLAT`）从 `/vendor/tg_boot.rc` 和 `/vendor/tg_bootstrap.so` 运行会话和通电启动：Goggles 3 的 boot 关卡、BACK 绕过、kill switch、尝试阶梯和监督，SELinux 保持 enforcing，以及等待触发器之后到来的原厂 UI | host 测试过（`device/runtime/tgd/test/tgd-flat.test.ts`、`host/core/test/flat-tgd.test.ts`）。在一台 Goggles N3 上**已在硬件上验证**（fw `01.00.0900`，2026-12-20，带 analog、Background 和 screen-off mod）：从其之前的 shell 启动器更新、重新加载、启动、停止、`tg boot on`、`off` 和 `never`、kill switch 拒绝启动、连续三次崩溃后原厂 UI 回来、`tg reboot` 后 mod 自行启动（`tgd` 在通电后 10 至 14 秒运行）、通电时点击 BACK（本次 boot 原厂菜单，下次触发器植入；整个启动期间按住 BACK 不被看到，与 Goggles 3 相同）以及充电器 boot（跳过，触发器再次植入）。USB 连接时快速关机再开机丢失过触发器一次（已知缺口）。**未测试**：失败 boot 启动后的暂停（host 测试过；在硬件上用之前的启动器验证过） |
| Goggles N3：通过会话的 `tg reboot` 和 `tg shutdown` | host 测试过（`device/runtime/tgd/test/tgd-flat.test.ts`）。在一台 Goggles N3 上**已在硬件上验证**（fw `01.00.0900`，2026-12-20）：重启后 16 秒回到 USB；`tg shutdown` 后，仍通过 shell 启动器，它们保持关闭直到按电源键。Settings 应用的两个按钮尚未确认 |
| Goggles N3：host 自己的服务器（`tinkerglass_link --socket`）在 SELinux enforcing 下服务：状态、设置、文件、日志、停止、重新加载、kill switch；通过 `dji_services` 安装、卸载、启动和通电启动 | 用真实 `tgd` 和服务器 host 测试过，没有已知 `selinux_state`（`host/core/test/flat-tgd.test.ts`）。在一台 Goggles N3 上**已在硬件上验证**（fw `01.00.0900`，2026-12-20，用 `tg`，analog、Background 和 screen-off mod）：从控制协议之前的构建更新、重新加载、启动、停止、`tg boot on`、`off` 和 `never`、kill switch 拒绝启动、连续三次崩溃后原厂 UI 回来、`tg reboot` 后 mod 自行启动、卸载后 `/vendor` 不留任何东西并保留设置、其后的干净安装。用 Web 应用（Chrome，Windows）：状态、一个设置、重启、日志、保留三个 mod 的更新；然后通电时点击 BACK（本次 boot 原厂菜单，开机启动仍开启）。在 Windows 上安装需要接口 4 上的 WinUSB，DJI Assistant 将其绑定到 `libusb0`；ADB、状态和设置在无它时工作 |
| 另一个 mod 活跃时的安装拒绝，以及只读诊断扫描（`tg diagnostics`、`/app/diagnostics`） | host 测试过（`host/core/test/other-mods.test.ts`、`diagnostics.test.ts`、`flatinstall.test.ts`、`install.test.ts`）。通过 ADB 用 `tg` 的扫描在 Goggles 3 上**已在硬件上验证**（fw `01.00.1600`，2026-12-22，permissive）：完整归档，另一个 mod 留下的空目录报告为警告。enforcing 下的扫描、Goggles N3 上、以及从 Web 应用、`--full-blackbox`、从诊断页面卸载和用真实其他 mod 的拒绝：在硬件上**尚未验证** |
| Goggles 3 同时带控制协议和 N3 后端 | **已在硬件上验证**（fw `01.00.1600`，2026-12-20，用 `tg`）：通过 ADB 更新、boot 设置、启动、回滚、设置不变、`tg reboot` 后 mod 自行启动；在 USB 链路上的状态、重新加载、boot 设置、日志和 shell，旁边连接一台 Goggles N3。用 Web 应用（Chrome，Windows，USB 链路）：状态、一个设置、添加一个 mod 的 RAM try、从其 try 安装，之后开机启动再次开启。此构建未测试：重启结束的 try |
| 按平台契约和构建目标（`--platform=zv300`、按平台的 mod 契约值、按镜像的 `cflags`/`ldflags`） | host 测试过（`host/core/test/platform.test.ts`）；被硬件验证过的 N3 安装和 analog 构建使用 |
| `tg_ui_detail` 和 `tg_ui_dialog` 在文本中保留 `\n`（`device/lib/ui/draw.c`：换行结束行，空行为段落） | **未 host 测试**：`device/lib/ui/test` 中没有覆盖换行的测试。在 Goggles 3 上**已在硬件上验证**（2026-12-18，fw 01.00.1600，RAM 安装），通过带换行的 mod 详情视图和确认对话框，在 UI 更改从该 mod 拆分出之前。`core.settings` 的消息不使用换行，因此其屏幕不变，无换行的文本绘制与之前相同 |
| Info 分类（`core.settings` 1.8.0，SDK 1.7.0 `TG_ITEM_METER`）：版本、运行时间、CPU 负载、可用 RAM、CPU 和电池温度（只读：DJI 运行的 SoC 监控器，其 `start` 未写入；DJI 日志中的电池报告）、data 和 vendor 分区的空闲空间，每项一行只读；Home 的标题不含它们 | host 测试过（`device/core/settings/test/settings.test.ts`、`uidrive.test.ts`）；在 Goggles 3 上**已在硬件上验证**（`ro.dji.build.version` 10.00.67.17，RAM 安装核心并保留已安装 mod，2026-12-17）：通过 `tg ui` 和截图看到 Info 标签页和 Home；会话稳定后 CPU 25–36 % 繁忙，450 MB RAM 中约 95 MB 可用（启动后立即为 89 %）；CPU 49–53 °C 跨五个通道（中位数 51 °C），电池 25 °C，`tgd status` 仍通过共享的 `tgc_battery` 报告电池；用八个读数和更早的七个临时行滚动：OK 只在有隐藏行时进入 Info，Down 停在最后一行，Up 停在第一行，Back 返回栏；会话健康，settings 无警告或错误。**尚未验证**：持久安装、分区 80 % 或 95 %（琥珀色和红色条）、Goggles N3。双列页面、RF 温度和风扇速度（均来自 DJI 日志）在那个运行之后加入：host 测试过并在 Goggles 3 上**已在硬件上验证**（fw `01.00.1600`，2026-12-23，临时安装核心并保留已安装 mod）：一屏上全部十个读数，多次刷新稳定，`tgd status` 仍有电池，settings 无警告或错误 |
