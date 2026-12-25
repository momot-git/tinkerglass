// Simplified Chinese translations for this UI area (keyed by English source).
const zh: Record<string, string> = {
  // firmware.ts
  "Support for the {platform} is experimental.": "对 {platform} 的支持尚属实验性。",
  "Untested firmware {version}": "未测试的固件 {version}",
  "Unknown firmware": "未知固件",
  "Do not update to 01.00.1700 yet — it is not supported.": "请暂时不要更新到 01.00.1700 — 目前尚不支持。",
  "tinkerglass is tested on firmware {version} only. Mods may crash the goggles' menu (it comes back by itself) or not work at all.": "tinkerglass 仅在固件 {version} 上测试过。模组可能导致眼镜菜单崩溃（菜单会自行恢复），也可能完全无法工作。",
  "tinkerglass is tested on firmware {version} only. Mods may crash the goggles' menu (it comes back by itself) or not work at all. Updating the goggles to {version} with DJI Fly is the safe choice.":
    "tinkerglass 仅在固件 {version} 上测试过。Mod 可能导致眼镜菜单崩溃（菜单会自行恢复）或完全无法使用。使用 DJI Fly 将眼镜更新到 {version} 是更安全的选择。",
  "tinkerglass has no fully tested firmware for the {platform} yet. Mods may crash the goggles' menu (it comes back by itself) or not work at all.":
    "tinkerglass 目前还没有针对 {platform} 经过完整测试的固件。Mod 可能导致眼镜菜单崩溃（菜单会自行恢复）或完全无法使用。",

  // progress.ts
  "Check the goggles": "检查眼镜",
  "Prepare": "准备",
  "Upload the mods": "上传 Mod",
  "Install": "安装",
  "Start the mods": "启动 Mod",
  "Check the mods stay up": "检查 Mod 是否保持运行",
  "{done} of {total} · {rate}/s": "{done} / {total} · {rate}/s",
  "{done} of {total} · measuring speed…": "{done} / {total} · 正在测速…",
  "the goggles' menu just restarted: {seconds} s to settle": "眼镜菜单刚刚重启：需要 {seconds} 秒稳定",
  "finishing up": "正在收尾",
  "the mods are running · final check in {seconds} s": "Mod 正在运行 · {seconds} 秒后进行最终检查",
  "the goggles' menu is starting with the mods": "眼镜菜单正在随 Mod 一起启动",
  "{step} is taking longer than expected": "{step} 耗时比预期更长",
  "{seconds} s": "{seconds} 秒",
  "{minutes} min {seconds} s": "{minutes} 分 {seconds} 秒",
  "{minutes} min": "{minutes} 分钟",

  // mod-catalog.ts
  "latest": "最新",
  "installed": "已安装",
  "v{version} (local)": "v{version}（本地）",
  "Local checkout": "本地检出",
  "The connected goggles have an invalid firmware version.": "已连接的眼镜固件版本无效。",
  "End of Life": "已停止维护",
  "Alpha": "内测版",
  "Beta": "公测版",
  "Stable": "稳定版",

  // mod-details.ts
  "This repository is not in the marketplace catalog.": "此仓库不在商店目录中。",
  "This release is not in the marketplace catalog.": "此版本不在商店目录中。",
  "No compatible release is available.": "没有可用的兼容版本。",
  "Remote": "远程",
  "This local checkout is not available on this server.": "此服务器上没有该本地检出。",
  "Local mod details are missing from the current bundle.": "当前包中缺少本地 Mod 的详细信息。",
  "This mod is not installed on the connected goggles.": "已连接的眼镜上没有安装此 Mod。",
  "No metadata is available for this installed mod.": "没有此已安装 Mod 的元数据。",
  "Installed": "已安装",
  "Invalid mod repository.": "Mod 仓库无效。",
  "Invalid release tag.": "发布标签无效。",
  "Invalid mod ID.": "Mod ID 无效。",
  "Invalid archive digest.": "归档摘要无效。",
  "Invalid local mod directory.": "本地 Mod 目录无效。",

  // mod-proxy.ts
  "Enter one repository URL at a time.": "一次只能输入一个仓库 URL。",
  "This repository is already selected.": "此仓库已被选中。",
  "Connect goggles with a known firmware version before adding a repository.": "请先连接固件版本已知的眼镜，再添加仓库。",
  "marketplace: yanked: {reason}": "marketplace：已撤回：{reason}",
  "marketplace: yanked": "marketplace：已撤回",
  "No non-yanked variants are compatible with the connected goggles and SDK.": "没有被撤回且与当前眼镜和 SDK 兼容的变体。",
  "The latest release has no mod this version of tinkerglass can read (an older or newer release format).": "最新发布中没有此版本 tinkerglass 可读取的 Mod（发布格式过旧或过新）。",
  "{id}: marketplace catalog changed; select a variant explicitly": "{id}：商店目录已变更；请明确选择一个变体",

  // attestation-view.ts
  "Build provenance": "构建来源证明",
  "SBOM (SPDX)": "SBOM (SPDX)",
  "SBOM (CycloneDX)": "SBOM (CycloneDX)",
  "Maintainer vouch": "维护者担保",
  "Attestation": "证明",
  "Where and how this archive was built.": "此归档的构建位置和方式。",
  "Someone vouched for this archive; who could not be verified.": "有人为该归档作了担保，但无法验证担保者身份。",
  "A repository's workflow vouched for this archive on behalf of its maintainers.": "仓库的工作流代表其维护者为该归档作了担保。",
  "A person signed in with their own account and vouched for this archive.": "个人使用自己的账号登录并为该归档作了担保。",
  "GitHub-hosted runner": "GitHub 托管运行器",
  "Self-hosted runner": "自托管运行器",
  "GitHub Actions workflow": "GitHub Actions 工作流",

  // theme.ts
  "System": "跟随系统",
  "Light": "浅色",
  "Dark": "深色",

  // pwa.ts
  "tinkerglass development (unstable)": "tinkerglass 开发版（不稳定）",
  "tinkerglass preview{pr} (unchecked code)": "tinkerglass 预览版{pr}（未审查的代码）",
  "Install and manage mods on DJI Goggles 3 over USB.": "通过 USB 在 DJI Goggles 3 上安装和管理 Mod。",

  // json-highlight.ts
  "Cannot display non-JSON data": "无法显示非 JSON 数据",

  // webadb.ts
  "WebUSB is not available in this browser (use Chrome or Edge)": "此浏览器不支持 WebUSB（请使用 Chrome 或 Edge）",
  "The goggles' ADB is in use by another program; close it, then Connect again:\n- DJI Assistant 2 (on a PC) or DJI Fly (on an Android phone)\n- An adb server: run `adb kill-server` (Android Studio and scrcpy start one)\n- Another tab or window with tinkerglass":
    "眼镜的 ADB 正被另一个程序占用；请先关闭它，然后重新连接：\n- DJI Assistant 2（PC 上）或 DJI Fly（Android 手机上）\n- adb 服务：运行 `adb kill-server`（Android Studio 和 scrcpy 会启动一个）\n- 另一个打开了 tinkerglass 的标签页或窗口",
  "The goggles' ADB did not answer; unplug the goggles, plug them in again, then Connect": "眼镜的 ADB 没有响应；请拔下再重新插入眼镜，然后点击连接",
  "the connected goggles are not in ADB mode": "已连接的眼镜未处于 ADB 模式",
  "no goggles in ADB mode": "没有处于 ADB 模式的眼镜",
  "the goggles left USB while connecting": "连接时眼镜断开了 USB",
  "the goggles' server": "眼镜上的服务",
  "{what} ended{detail}": "{what}已结束{detail}",
  "{what} was not ready within {seconds} s{detail}": "{what}在 {seconds} 秒内未就绪{detail}",
  "{what} ended before it was ready{detail}": "{what}在就绪前结束{detail}",
  "{what}: cannot open its socket: {error}": "{what}：无法打开其套接字：{error}",
  "{what}: {error}": "{what}：{error}",
  "{what} closed the connection": "{what}关闭了连接",
  "file exceeds size limit": "文件超出大小限制",
  "the goggles did not come back over USB": "眼镜没有通过 USB 重新出现",

  // demo.ts
  "Connecting": "正在连接",
  "Installing": "正在安装",
  "Updating": "正在更新",
  "Installing tinkerglass": "正在安装 tinkerglass",
  "Updating to {version}": "正在更新到 {version}",
  "The mods started, but stopped before their final check (most likely pcdisplay). The previous version is back.": "Mod 已启动，但在最终检查前停止了（很可能是 pcdisplay）。已恢复上一个版本。",
  "Both link interfaces of the goggles are in use": "眼镜的两个链路接口都在使用中",
  "The goggles' ADB is in use by another program; close it, then Connect again:\n- An adb server: run `adb kill-server` (Android Studio and scrcpy start one)\n- Another tab or window with tinkerglass":
    "眼镜的 ADB 正被另一个程序占用；请先关闭它，然后重新连接：\n- adb 服务：运行 `adb kill-server`（Android Studio 和 scrcpy 会启动一个）\n- 另一个打开了 tinkerglass 的标签页或窗口",
};
export default zh;
