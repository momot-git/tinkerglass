// Simplified Chinese translations for this UI area (keyed by English source).
const zh: Record<string, string> = {
  // Connect.svelte
  "Get started": "开始使用",
  "One more click": "再点击一次",
  "Connecting…": "正在连接…",
  "Connect your goggles": "连接你的眼镜",
  "Disconnected": "已断开连接",
  "This page let go of the USB connection, nothing else. Nothing on the goggles changed: the mods, start at power-on and every setting are as they were. Other programs (adb, tg, eyepiece-pc) can use the connection now. Connect again any time.":
    "本页面只释放了 USB 连接，除此之外没有做任何事。眼镜上的内容没有任何改变：模组、开机自启动和所有设置都保持原样。其他程序（adb、tg、eyepiece-pc）现在可以使用该连接了。你可以随时重新连接。",
  "No device chosen": "未选择设备",
  "Goggles not in the list? Check that they are switched on and the USB cable is plugged in, then try again.":
    "列表中找不到眼镜？请确认眼镜已开机且 USB 线缆已插好，然后重试。",
  "The goggles restarted their USB connection in a new mode. {action} below and choose them in the list once more (they may show up under a different name).":
    "眼镜以新模式重启了 USB 连接。请在下方{action}，并在列表中再次选择它们（它们可能以另一个名称出现）。",
  "Tap": "轻触",
  "Click": "点击",
  "Switch the goggles on and wait for their menu.": "打开眼镜并等待其菜单出现。",
  "Plug them into this {device} with a USB-C cable.": "使用 USB-C 线缆将它们连接到这台{device}。",
  "phone": "手机",
  "computer": "电脑",
  "{action} Connect and choose the goggles in the list.": "{action}“连接”，然后在列表中选择眼镜。",
  "Choose the goggles": "选择眼镜",
  "Connect": "连接",
  "Unlocking the goggles' USB access": "正在解锁眼镜的 USB 访问",
  "Waiting for the goggles to reconnect": "正在等待眼镜重新连接",
  "Reading what's on the goggles": "正在读取眼镜上的内容",
  "Windows: the goggles don't show up in the list": "Windows：列表中不显示眼镜",
  "Install the WinUSB driver once: open": "安装一次 WinUSB 驱动：打开",
  ", Options → List All Devices, choose": "，进入 Options → List All Devices，选择",
  "(USB ID 2CA3 0020 04), WinUSB, Install or Replace Driver. Only interface 4 is needed. Then replug the goggles and reload this page.":
    "（USB ID 2CA3 0020 04），选择 WinUSB，点击 Install or Replace Driver。只需要接口 4。然后重新插入眼镜并刷新本页面。",
  "Still missing after Connect? Close other programs that use the goggles, e.g. a running":
    "连接后仍然找不到？请关闭正在使用眼镜的其他程序，例如正在运行的",
  "on Windows only one program can use them at a time.": "在 Windows 上同一时间只能有一个程序使用它。",
  "Linux: permission denied or goggles don't connect": "Linux：权限被拒绝或眼镜无法连接",
  "Run these two commands, then replug the goggles:": "运行以下两条命令，然后重新插入眼镜：",
  "What does connecting do?": "连接会做什么？",
  "It turns on the goggles' developer access over USB (ADB), the way DJI's own tools do, and reads what is installed. Nothing on the goggles changes until you {action} Install. A restart of the goggles turns the access off again.":
    "它会像 DJI 自己的工具那样，通过 USB (ADB) 开启眼镜的开发者访问，并读取已安装的内容。在你{action}“安装”之前，眼镜上的任何内容都不会改变。重启眼镜会再次关闭该访问。",
  "tap": "轻触",
  "click": "点击",
  "Having trouble connecting, or want to collect logs and check for other mods?":
    "连接遇到问题，或者想收集日志并检查其他模组？",
  "Run diagnostics": "运行诊断",
  "Details": "详情",

  // Install.svelte
  "Support for these goggles is experimental.": "对这些眼镜的支持仍属实验性。",
  'There is no "Try" on them: an install stays until you uninstall it. If the new version does not start, the previous one comes back by itself.':
    "这些眼镜不支持“试用”：安装后会一直保留，直到你卸载。如果新版本无法启动，会自动恢复上一个版本。",
  "Your mods": "你的模组",
  "Ready to install": "准备安装",
  "Choose your mods": "选择你的模组",
  "Install tinkerglass": "安装 tinkerglass",
  "This development build may be unstable.": "此开发构建可能不稳定。",
  "This is a preview of unreviewed code.": "这是未经审核的代码预览。",
  '"Try" runs it until the goggles restart; nothing stays on them.':
    "“试用”会运行它直到眼镜重启；不会在眼镜上留下任何内容。",
  "The goggles' menu restarts once with the new choice. Your settings stay.":
    "眼镜菜单会按新的选择重启一次。你的设置会保留。",
  "The mods start right away and appear in the goggles' menu. They run until you switch the goggles off; you can make them start by themselves afterwards.":
    "模组会立即启动并出现在眼镜菜单中。它们会一直运行到你关闭眼镜；之后你可以让它们自行启动。",
  "Mods": "模组",
  "Recommended": "推荐",
  "Required by {mod}: installed with it.": "{mod} 需要此模组：将随它一起安装。",
  "Requires platform / firmware: {list}.": "需要平台 / 固件：{list}。",
  "Tested on firmware {versions} only.": "仅在固件 {versions} 上测试过。",
  "{count} chosen alpha mod is not listed while Developer mode is off, and is installed with the rest.":
    "已选中 {count} 个 alpha 模组，在开发者模式关闭时不会列出，但会随其余模组一起安装。",
  "{count} chosen alpha mods are not listed while Developer mode is off, and are installed with the rest.":
    "已选中 {count} 个 alpha 模组，在开发者模式关闭时不会列出，但会随其余模组一起安装。",
  "Install {count} mod": "安装 {count} 个模组",
  "Install {count} mods": "安装 {count} 个模组",
  "Install": "安装",
  "Cancel": "取消",
  "Just try it (until restart)": "仅试用（重启前有效）",
  "{selected} of {total} selected. The display and menu services come with every install.":
    "已选择 {selected}/{total}。显示和菜单服务会随每次安装一起安装。",
  "Connection details": "连接详情",
  "alpha": "内测版",
  "beta": "测试版",
  "eol": "已停止维护",

  // Overview.svelte
  "Mods are running": "模组运行中",
  "Mods are starting": "模组正在启动",
  "Mods are paused": "模组已暂停",
  "Mods are stopped": "模组已停止",
  "Lost the goggles": "已失去眼镜连接",
  "The page lost its connection to the goggles (the cable, the USB port, or another program took them over). This page picks them up again by itself once they are back. If the goggles were switched off and on, click Reconnect.":
    "本页面与眼镜的连接已丢失（可能是线缆、USB 端口，或另一个程序占用了眼镜）。眼镜恢复后，本页面会自动重新连接。如果眼镜被关机再开机，请点击“重新连接”。",
  "Find them in the goggles' menu until the goggles restart (this is a try).":
    "在眼镜菜单中找到它们；眼镜重启后即失效（这是一次试用）。",
  "Find them in the goggles' menu, now and after every power-on.":
    "立即在眼镜菜单中找到它们，并且每次开机后都会出现。",
  "Find them in the goggles' menu until you switch the goggles off.":
    "在眼镜菜单中找到它们，直到你关闭眼镜。",
  "The goggles' menu is restarting with the mods.": "眼镜菜单正在随模组一起重启。",
  "Start at power-on is set to never": "开机自启动已设为从不",
  "no mods start, here or at power-on.": "不会启动任何模组，无论在此处还是开机时。",
  "The goggles show their normal menu. Start the mods to use them.":
    "眼镜显示其正常菜单。启动模组即可使用它们。",
  "Reconnect": "重新连接",
  "Resume mods": "恢复模组",
  "Start mods": "启动模组",
  "Restart": "重启",
  "Stop": "停止",
  "The goggles' USB control link is in use by another tab, browser window or program (eyepiece-pc, a tg command), so this page uses ADB. Close the other one, then":
    "眼镜的 USB 控制链路正被另一个标签页、浏览器窗口或程序（eyepiece-pc、tg 命令）占用，因此本页面改用 ADB。请关闭另一方，然后",
  "Firmware {version}": "固件 {version}",
  "unknown": "未知",
  "Firmware {version} · untested": "固件 {version} · 未测试",
  " · try": " · 试用",
  "Ends the temporary install now, as a restart would: the stock UI comes back and the installed version on the goggles is current again.":
    "立即结束临时安装，效果如同重启：原生界面恢复，眼镜上已安装的版本重新成为当前版本。",
  "End try": "结束试用",
  "The goggles' own battery: {soc} %, charging, {temp} °C (the pack's MCU report)":
    "眼镜自带电池：{soc}%，充电中，{temp} °C（电池包的 MCU 报告）",
  "The goggles' own battery: {soc} %, {temp} °C (the pack's MCU report)":
    "眼镜自带电池：{soc}%，{temp} °C（电池包的 MCU 报告）",
  "{soc} % · charging": "{soc}% · 充电中",
  "{soc} %": "{soc}%",
  "SD card: {free} free of {total}": "SD 卡：{free} 可用，共 {total}",
  "SD {free} free": "SD 卡 {free} 可用",
  "No answer right now: the cable, this computer's USB port or another program on it. Nothing on the goggles changes.":
    "目前没有响应：可能是线缆、这台电脑的 USB 端口，或电脑上的另一个程序。眼镜上的内容不会改变。",
  "Over the control link: no ADB in use": "通过控制链路：未使用 ADB",
  "Over ADB": "通过 ADB",
  "USB · no answer": "USB · 无响应",
  "Lets go of USB/ADB so other programs can use the goggles. Nothing on them changes.":
    "释放 USB/ADB，让其他程序可以使用眼镜。眼镜上的内容不会改变。",
  "Disconnect": "断开连接",
  "PC apps (eyepiece-pc, the PC Display panel) need the tinkerglass USB mode. A power-on start enters it by itself; this does it now, until the goggles restart.":
    "PC 应用（eyepiece-pc、PC Display 面板）需要 tinkerglass USB 模式。开机自启动时会自动进入该模式；此按钮会立即切换，直到眼镜重启。",
  "DJI USB mode": "DJI USB 模式",
  "Switch for PC apps": "为 PC 应用切换",
  "This update changed the USB layout; the goggles still run the previous USB rules until they restart.":
    "此次更新改变了 USB 布局；在眼镜重启之前，它仍会运行之前的 USB 规则。",
  "Restart the goggles once to use the new USB mode": "重启眼镜一次以使用新的 USB 模式",
  "The mods stopped after a crash.": "模组在崩溃后已停止。",
  "Most likely cause:": "最可能的原因：",
  "Reinstall without it": "不安装它并重新安装",
  "Dismiss": "忽略",
  "Update available: {from} → {to}": "有可用更新：{from} → {to}",
  "Update available": "有可用更新",
  "Review the update and choose a permanent install or a try.": "查看更新，并选择永久安装或试用。",
  "Review the update before it is installed.": "在安装之前查看更新。",
  "Review update": "查看更新",
  "tinkerglass' core": "tinkerglass 核心组件",
  "Not in this version any more:": "此版本不再包含：",
  "Not in this version any more, so the update removes it:": "此版本不再包含，因此更新时会将其移除：",
  "Try runs this version until the goggles restart; the installed version comes back afterwards. A persistent update replaces the installed version and keeps start at power-on.":
    "试用会运行此版本直到眼镜重启；之后会恢复已安装的版本。永久更新会替换已安装的版本，并保留开机自启动。",
  "Try runs this version until the goggles restart; the installed version comes back afterwards. A persistent update replaces the installed version.":
    "试用会运行此版本直到眼镜重启；之后会恢复已安装的版本。永久更新会替换已安装的版本。",
  "Update permanently": "永久更新",
  "Try until restart": "试用直到重启",
  "Everything is installed anew, as one piece. Your settings and start at power-on stay as they are.":
    "所有内容都会作为一个整体重新安装。你的设置和开机自启动保持不变。",
  "Everything is installed anew, as one piece. Your settings stay as they are.":
    "所有内容都会作为一个整体重新安装。你的设置保持不变。",
  "Update": "更新",
  "This site has an older version: {from} → {to}": "此站点提供较旧的版本：{from} → {to}",
  "Not in this version:": "此版本不包含：",
  "It is left out; its settings stay on the goggles.": "它会被略过；其设置仍保留在眼镜上。",
  "Developer mode only. Installed like an update (a new version directory, checked and switched as a whole). A permanent downgrade that fails its health check is rolled back to the installed version. A try until restart returns to the installed version after restart. Newer settings that the older version does not know are ignored.":
    "仅限开发者模式。安装方式与更新相同（使用新的版本目录，整体校验并切换）。永久降级如果未通过健康检查，会回滚到已安装的版本。试用直到重启会在重启后恢复到已安装的版本。较旧版本不认识的新设置会被忽略。",
  "Review downgrade": "查看降级",
  "Downgrade permanently": "永久降级",
  "Logs": "日志",
  "More": "更多",
  "Installed mod metadata: {error}": "已安装模组的元数据：{error}",
  "Installed mods": "已安装的模组",
  "{version} · incompatible": "{version} · 不兼容",
  "Unsaved changes": "未保存的更改",
  "Add or remove mods": "添加或移除模组",
  "No mods installed yet": "尚未安装任何模组",
  "Only the core services are installed. Add a mod to see it here.":
    "当前只安装了核心服务。添加一个模组即可在此看到它。",
  "Developer mode": "开发者模式",
  "A root terminal, the goggles' screen with remote buttons, raw status, experimental mods.":
    "root 终端、带远程按键的眼镜屏幕、原始状态、实验性模组。",
  "On": "开",
  "Off": "关",
  "Uninstall": "卸载",
  "Removes tinkerglass from the goggles and brings back their normal menu. Settings and pictures stay unless you remove them too.":
    "从眼镜上移除 tinkerglass 并恢复其正常菜单。除非你同时移除设置和图片，否则它们会保留。",
  "Uninstall…": "卸载…",
  "Uninstall, keep settings": "卸载，保留设置",
  "Uninstall and remove settings": "卸载并移除设置",

  // SystemStats.svelte
  "RAM": "内存",
  "{available} available of {total}": "{available} 可用，共 {total}",
  "SD card": "SD 卡",
  "Recordings and media": "录像与媒体",
  "{free} free of {total}": "{free} 可用，共 {total}",
  "Memory and storage": "内存与存储",
  "tinkerglass: {size}": "tinkerglass：{size}",
  "Everything else: {size}": "其他所有内容：{size}",
  "In use: {size}": "已使用：{size}",
  "Settings and data of DJI and the mods": "DJI 与模组的设置和数据",
  "Radio firmware, drivers and mods": "无线电固件、驱动和模组",
  "DJI's software, read-only and always nearly full": "DJI 的软件，只读且几乎总是接近占满",
  "Scratch space for firmware updates": "固件更新用的暂存空间",
  "DJI's flight and system logs": "DJI 的飞行与系统日志",
  "Staged firmware updates": "暂存的固件更新",
  "Radio calibration": "无线电校准",
  "Factory data of these goggles": "这些眼镜的出厂数据",
  "Internal recordings": "内部录像",

  // DeviceDialog.svelte
  "This device is not recognized": "无法识别此设备",
  "It identifies itself as": "它自称是",
  ", which is not a model tinkerglass knows.": "，但这不是 tinkerglass 认识的型号。",
  "It did not say which model it is.": "它没有说明自己是什么型号。",
  "If you continue, it is treated as": "如果继续，它将被当作",
  " and gets the command that turns on developer access there. On another device nobody has tested what that does.":
    "，并会收到开启该设备开发者访问的命令。在其他设备上，没有人测试过这样做会有什么后果。",
  "The safe choice:": "安全的选择：",
  "stop here and check that you picked your goggles, not a drone or a controller.":
    "请在此停止，并确认你选择的是眼镜，而不是无人机或遥控器。",
  "So far only the device's identity was read; nothing was changed.":
    "目前只读取了设备身份；没有做任何更改。",
  "Stop here": "在此停止",
  "Continue anyway": "仍然继续",

  // FirmwareDialog.svelte
  "Firmware {version} is not tested": "固件 {version} 未经过测试",
  "This firmware could not be identified": "无法识别此固件",
  "tinkerglass is tested on firmware": "tinkerglass 仅在固件",
  " only. On other versions the mods can crash the goggles' menu (it comes back by itself), and parts may not work.":
    "上经过测试。在其他版本上，模组可能导致眼镜菜单崩溃（它会自行恢复），部分功能也可能无法使用。",
  "update the goggles to {version} with DJI Fly, then come back.":
    "请使用 DJI Fly 将眼镜更新到 {version}，然后再回来。",
  "Note:": "注意：",
  "do not update to firmware 01.00.1700 with DJI Fly or DJI Assistant 2 — it is not supported yet.":
    "请勿使用 DJI Fly 或 DJI Assistant 2 更新到固件 01.00.1700 — 目前尚不支持。",
  "use firmware {version}, then come back.": "请使用固件 {version}，然后再回来。",
  "tinkerglass has no fully tested firmware for the": "tinkerglass 尚未针对",
  " yet. Mods can crash the goggles' menu (it comes back by itself), and parts may not work.":
    "提供经过完整测试的固件。模组可能导致眼镜菜单崩溃（它会自行恢复），部分功能也可能无法使用。",
  "Continuing only turns on the goggles' developer access over USB; nothing else changes until you install.":
    "继续只会通过 USB 开启眼镜的开发者访问；在你安装之前，其他内容不会改变。",
  "If the mods misbehave, switching the goggles off and on again brings back their normal menu.":
    "如果模组运行异常，将眼镜关机再开机即可恢复其正常菜单。",
  "Install anyway": "仍然安装",

  // BootStart.svelte
  "Temporary install": "临时安装",
  "It runs until the goggles restart. Install it to keep it; then it can also start at power-on.":
    "它会一直运行到眼镜重启。安装以保留它；之后它也可以开机自启动。",
  "Install to keep it": "安装以保留",
  "Start at power-on": "开机自启动",
  "Not possible on firmware {version}: start the mods from this app after each power-on.":
    "固件 {version} 不支持此功能：每次开机后请从此应用启动模组。",
  "On: {what}": "已开启：{what}",
  "Turned itself off. It stays off until you turn it on again.":
    "已自动关闭。在你再次开启之前，它会保持关闭。",
  "Off: after a power-off the goggles start as usual, without mods, until you start them here.":
    "已关闭：关机后眼镜会照常启动而不加载模组，直到你在此处启动它们。",
  "Start automatically at power-on": "开机时自动启动",
  "It turned itself off: {reason}.": "已自动关闭：{reason}。",
  "Turn it on again when you have checked that the mods run fine.":
    "确认模组运行正常后，请再次开启。",
  "Turn on again": "再次开启",
  "Last boot": "上次启动",
  "Failed starts": "失败的启动",
  "of {max} before it pauses": "连续失败 {max} 次后暂停",
  "Hide the details": "隐藏详情",
  "When does it turn itself off?": "什么时候会自动关闭？",
  "the mods start by themselves at every normal power-on, about 20 s in, after the stock menu.":
    "模组会在每次正常开机后约 20 秒、原生菜单出现后自动启动。",
  "Skipped for one boot only": "仅跳过这一次启动",
  "you tap BACK repeatedly in the first ~25 s after power-on": "开机后约 25 秒内反复按下 BACK",
  "the goggles start in charging mode (switched off on USB)": "眼镜进入充电模式（通过 USB 关机）",
  "DJI is about to test a firmware update": "DJI 即将测试固件更新",
  "Turned off until you switch it on again here": "在你再次在此处开启之前保持关闭",
  "two starts in a row failed to run 35 s without trouble (a crash, a hang, or a power cut or switch-off in that time)":
    "连续两次启动未能在 35 秒内正常运行（崩溃、卡死，或在此期间断电或关机）",
  "three starts in a row failed to run 35 s without trouble (a crash, a hang, or a power cut or switch-off in that time)":
    "连续三次启动未能在 35 秒内正常运行（崩溃、卡死，或在此期间断电或关机）",
  "four starts in a row failed to run 35 s without trouble (a crash, a hang, or a power cut or switch-off in that time)":
    "连续四次启动未能在 35 秒内正常运行（崩溃、卡死，或在此期间断电或关机）",
  "DJI updated the goggles' firmware": "DJI 更新了眼镜固件",
  "DJI cleared the goggles' cache": "DJI 清除了眼镜缓存",
  "two starts in a row didn't run 35 s without trouble": "连续两次启动未能在 35 秒内正常运行",
  "three starts in a row didn't run 35 s without trouble": "连续三次启动未能在 35 秒内正常运行",
  "four starts in a row didn't run 35 s without trouble": "连续四次启动未能在 35 秒内正常运行",
  "the goggles' firmware changed since the install": "安装后眼镜固件发生了变化",
  "the boot trigger is missing (DJI cleared the cache or updated the goggles)":
    "启动触发器缺失（DJI 清除了缓存或更新了眼镜）",
  "Started fine": "启动正常",
  "Skipped: BACK at power-on": "已跳过：开机时按下 BACK",
  "Skipped: the firmware changed": "已跳过：固件已变化",
  "Paused after starts that went wrong": "多次启动失败后已暂停",
  "Failed, boot start paused": "启动失败，开机自启动已暂停",

  // RiskDialog.svelte
  "Before you continue": "继续之前",
  "tinkerglass is free, open-source software that modifies your goggles.":
    "tinkerglass 是一款修改眼镜的自由开源软件。",
  "No guarantees": "不作任何保证",
  "tinkerglass is free software, provided as is, without warranty of any kind (AGPL-3.0). It is tested on the supported firmware, but not on every pair of goggles.":
    "tinkerglass 是自由软件，按“原样”提供，不附带任何形式的担保（AGPL-3.0）。它已在受支持的固件上经过测试，但并未覆盖每一副眼镜。",
  "May affect DJI's warranty": "可能影响 DJI 保修",
  "DJI may refuse warranty or repair for goggles that were modified. Uninstalling removes tinkerglass from the goggles.":
    "对于经过修改的眼镜，DJI 可能拒绝保修或维修。卸载会将 tinkerglass 从眼镜上移除。",
  "Can brick goggles": "可能导致眼镜变砖",
  "Unlikely: tinkerglass keeps to its own files, falls back to the stock menu when something fails, and tapping BACK repeatedly from power-on (until about 25 s in) starts the goggles stock. Still, we cannot rule out a failure that stops them from starting.":
    "可能性很低：tinkerglass 只使用自己的文件，出错时会回退到原生菜单，并且在开机时（约 25 秒内）反复按 BACK 可以以原生模式启动眼镜。尽管如此，我们无法排除某种故障导致眼镜无法启动的可能。",
  "Uninstall other mods": "卸载其他模组",
  "Other mods and modification tools can conflict with tinkerglass. Remove them with their own uninstallers first, so the goggles start from their stock state.":
    "其他模组和修改工具可能与 tinkerglass 冲突。请先用它们自带的卸载程序移除，让眼镜从原生状态启动。",
  "Test on the ground": "先在地面测试",
  "Try tinkerglass and every new mod on the bench before you fly with them. A problem on the ground is harmless; in the air it is not.":
    "在使用 tinkerglass 和每个新模组飞行之前，先在地面测试它们。在地面上的问题无害；在空中则不然。",
  "This is a development build. Not a developer? Please use the tested release on":
    "这是开发构建。如果你不是开发者，请使用经过测试的发布版本：",
  "Continuing enables developer access and a temporary helper until the goggles restart. Nothing is installed yet.":
    "继续会开启开发者访问并在眼镜重启前启用一个临时辅助程序。此时尚未安装任何内容。",
  "I understand, continue": "我了解，继续",

  // Working.svelte
  "Making sure the mods stay up": "正在确认模组保持运行",
  "about {left} left": "剩余约 {left}",
  "estimating…": "估算中…",
  "The buttons unlock when this is done. If a mod crashes before then,":
    "完成后按钮才会解锁。如果在此之前有模组崩溃，",
  "the previous version comes back by itself.": "会自动恢复上一个版本。",
  "the goggles go back to their normal menu.": "眼镜会回到正常菜单。",
  "Progress": "进度",
  "Working": "处理中",
  "Writing to the goggles now.": "正在写入眼镜。",
  "Do not unplug them or switch them off until this step ends.":
    "在此步骤结束前，请勿拔掉或关闭眼镜。",
  "Keep the goggles plugged in. Their screen goes dark for a moment while the menu restarts.":
    "请保持眼镜连接。菜单重启时屏幕会短暂变黑。",
  "It goes on by itself; the details below say what the goggles do.":
    "它会自行继续；下面的详情说明眼镜正在做什么。",
  "Hide details": "隐藏详情",
  "Show details": "显示详情",
  "Trying": "正在试用",
  "Updating": "正在更新",
  "Downgrading": "正在降级",
  "Installing": "正在安装",
  "Restarting": "正在重启",
  "Applying": "正在应用",
  "Check the goggles": "检查眼镜",
  "Prepare": "准备",
  "Upload the mods": "上传模组",
  "Start the mods": "启动模组",
  "Check the mods stay up": "检查模组是否保持运行",

  // MultiSelect.svelte
  "{count} selected": "已选择 {count} 项",

  // InstallSpace.svelte
  "Install size": "安装大小",
  "{free} free on the goggles": "眼镜上有 {free} 可用",
  "{size} on {mount}": "{mount} 上有 {size}",
  "{size} on {mount}, {free} free": "{mount} 上有 {size}，{free} 可用",
  "Install size unavailable for this selection.": "此选择无法获取安装大小。",
  "Goggles not in the list? Check that they are switched on and connected with a suitable USB data cable (see below), then try again.": "列表中没有眼镜？请确认眼镜已开机并使用合适的 USB 数据线连接（见下方），然后再试一次。",
  "USB cable: USB-A to USB-C is the safest choice": "USB 线缆：USB-A 转 USB-C 是最稳妥的选择",
  "USB-C ports can take either role, so over a USB-C to USB-C cable the goggles may become the USB host, with this {device} as the device. Then they don't show up in the list. A USB-A to USB-C data cable (not a charge-only one) avoids that: the USB-A end is always the host.": "USB-C 接口可以扮演任一角色，因此使用 USB-C 对 USB-C 线缆时，眼镜可能成为 USB 主机，而这台{device}成为设备。这时眼镜不会出现在列表中。使用 USB-A 转 USB-C 数据线（不要用仅充电线）可以避免此问题：USB-A 端始终是主机。",
  "Connect its USB-A plug to the phone through a USB-C (OTG) adapter with a USB-A socket.": "通过带 USB-A 接口的 USB-C（OTG）转接头，将线缆的 USB-A 插头连接到手机。",
  "Only USB-C ports on this computer? Plug the cable's USB-A end into a USB-C adapter with a USB-A socket.": "这台电脑只有 USB-C 接口？请将线缆的 USB-A 端插入带 USB-A 接口的 USB-C 转接头。",
  "Only have a USB-C to USB-C cable? Turn on": "只有 USB-C 对 USB-C 线缆？请打开",
  "in the goggles under Settings → About, and turn it off again before you fly.": "（在眼镜的 设置 → 关于 中），并在飞行前再次关闭。",
  "The Goggles 3 port is USB 2.0, so a faster cable (USB 3, 5 Gbit/s or more) makes no difference.": "Goggles 3 的接口是 USB 2.0，因此更快的线缆（USB 3，5 Gbit/s 或更高）不会带来差别。",
  "If the new version does not start, the previous one comes back by itself.": "如果新版本无法启动，会自动恢复到上一个版本。",
  "Installing replaces the version on the goggles;": "安装会替换眼镜上的版本；",
  "installs the release again.": "会重新安装正式版。",
  "The mods start right away and appear in the goggles' menu. Until you turn on start at power-on in the overview, a restart brings back the stock goggles.": "模组会立即启动并出现在眼镜菜单中。在概览中开启开机自启动之前，重启会回到原版眼镜。",
  "Check that the mods run as expected, then turn this on.": "确认模组按预期运行后，再打开此开关。",
};
export default zh;
