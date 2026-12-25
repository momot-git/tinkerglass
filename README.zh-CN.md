[English](README.md) | [简体中文](README.zh-CN.md)

> [!NOTE]
> **中文镜像 fork。** 本仓库是 [tinkerglass](https://github.com/tinkerglass-org/tinkerglass) 的中文镜像 fork，会自动同步上游仓库，并应用已审核的中文翻译。如果模组使用中遇到问题，请到[原仓库提交 Issues](https://github.com/tinkerglass-org/tinkerglass/issues)。本镜像网站：https://tinkerglass-zh.pages.dev

<div align="center">

<a href="https://tinkerglass-zh.pages.dev">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.svg">
    <img alt="tinkerglass" src="docs/images/logo-light.svg" width="400">
  </picture>
</a>

### 适用于 DJI Goggles 3 的 Mod，从浏览器安装

[![Latest release](https://img.shields.io/github/v/release/tinkerglass-org/tinkerglass?color=0a7266&label=release)](https://github.com/tinkerglass-org/tinkerglass/releases/latest)
[![CI](https://img.shields.io/github/actions/workflow/status/tinkerglass-org/tinkerglass/ci.yml?branch=main&label=CI)](https://github.com/tinkerglass-org/tinkerglass/actions/workflows/ci.yml)
[![Firmware](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Ftinkerglass-org%2Ftinkerglass%2Fmain%2Fcontract%2Ffirmware.json&query=%24.latest&color=0b64a0&label=Goggles%203%20firmware)](contract/firmware.json)
[![License: AGPL-3.0-or-later](https://img.shields.io/badge/license-AGPL--3.0--or--later-informational)](LICENSE)
[![Discord](https://img.shields.io/badge/Discord-join%20us-5865F2?logo=discord&logoColor=white)](https://discord.gg/VDQUHDF6An)

**[网站](https://tinkerglass-zh.pages.dev)** &nbsp;·&nbsp;
**[打开应用](https://tinkerglass-zh.pages.dev/app/)** &nbsp;·&nbsp;
**[Discord](https://discord.gg/VDQUHDF6An)** &nbsp;·&nbsp;
**[编写 mod](docs/zh-CN/mods.md)**（[English](docs/mods.md)）

</div>

---

tinkerglass 通过 USB 在 DJI Goggles 3 上安装、配置并运行 mod，并在 DJI Goggles N3 上以实验性方式支持这些操作，后者仅限固件 `01.00.0900`。在 Chrome 或 Edge（桌面端或 Android）中打开 Web 应用，点击 **Install**，mod 就会出现在眼镜自带的菜单中。无需下载任何内容，也没有账户；原厂系统分区永远不会被修改；只需一次点击即可让眼镜恢复原状。

> [!WARNING]
> **实验性软件。** tinkerglass 处于早期开发阶段，与 DJI 无关联，也未经 DJI 授权或认可。已在固件 `01.00.1600` 上验证；使用风险自负。硬件验证状态见 [docs/safety.md](docs/zh-CN/safety.md)（[English](docs/safety.md)）。

<p align="center">
  <img src="docs/images/settings-on-goggles.png" alt="眼镜上显示在自带主界面（Aurora 背景）之上的 tinkerglass 设置" width="720">
  <br>
  <sub><i>More → tinkerglass：渲染在自带菜单之上的 mod 设置（使用 <code>tg dev snap</code> 截取）。</i></sub>
</p>

## 亮点

- **非破坏性的设备端运行时：** 一个 50 KB 的启动器/监管器（`tgd`）、preload 加载器和相互隔离的 mod 目录。`/system` 永远不会被写入，原厂文件保持不动。任何启动或健康检查失败时，tinkerglass 都会回滚到上一版本，或干净地回退到原厂菜单。
- **零安装 Web 应用：** 通过 WebUSB 连接，一键安装，并在总览中管理 mod。高级工具（终端、远程屏幕、原始状态）位于开发者模式之后。作为可安装的 PWA 离线工作。
- **可脚本化的 CLI（`tg`）：** 在终端中构建、推送仅驻留内存的试用版本、流式查看统一日志、检查状态，以及测试拉取请求。每条命令都支持 `--json`。

## Mod

Mod 是小型附加组件，用于为眼镜增加新功能（例如屏幕串流、自定义音效或模拟视频），并显示在眼镜自带的菜单中。

- **[`tinkerglass-mod` 主题](https://github.com/topics/tinkerglass-mod)：** GitHub 上的 mod。给你的仓库打上该主题即可被找到。
- **[`mods/`](mods/)：** 源码位于本仓库中的 mod。参见[编写 mod](docs/zh-CN/mods.md)（[English](docs/mods.md)）。

在每次构建中，请在安装前选择你需要的 mod：只有选中的 mod 会被安装，而预选项可能并不包含你需要的全部内容（例如，模拟视频在旧版安装界面中不会被预选）。

下文的 marketplace 说明仅适用于包含 marketplace 的 Web 应用构建。生产 Web 应用目前可能尚未包含它。

在 Web 应用中，从目录安装受信任的 mod：连接眼镜，选择一个 mod，然后点击 **Preview** 和 **Install**。

在 Web 应用中，要从仓库 URL 安装 mod，请打开开发者模式，然后打开 **Show and install untrusted mods**（仅本次页面会话有效）；不受信任的 mod 和 ZIP 文件也需要此设置。在刚连接的眼镜上，应用会打开安装界面，该界面没有开发者设置，并且在安装任何内容之前不会显示 **Cancel**。安装（或试用）一个首次选择——它总是包含核心组件；然后在总览中打开 **More**，打开 **Developer mode**，勾选 **Show and install untrusted mods**，再通过 **Mods** → **Add or remove mods** 返回。

该设置不会添加本地 checkout。checkout 必须放在 `mods-external/` 下，并由本地开发服务器（`pnpm tg web`）配合 Android NDK 构建；它只能在重启前试用。参见[本地 mod checkout](docs/zh-CN/dev.md#本地-mod-checkout)（[English](docs/dev.md#local-mod-checkouts)）。

当一个经过验证的证明显示 mod 是在 `tinkerglass-org` 组织中构建的，或由维护者证明时，该 mod 才被视为受信任。受信任并不能保证 mod 是安全的。

始终安装：核心组件（*More* 菜单集成、控制台、UI 隐藏租约、健康监控）。

## 快速开始

1. 打开眼镜电源（固件 `01.00.1600`），并通过 USB 连接。
2. 打开 [Web 应用](https://tinkerglass-zh.pages.dev/app/)（或在本地运行 `tg web`，见下文）。
3. 点击 **Connect**，选择你需要的 mod（见 [Mod](#mod)：预选项不会安装所有内容），然后点击 **Install**（或点击 **Try** 进行一次仅驻留内存的会话）。在包含 marketplace 的 Web 应用构建中，请先 **Preview** 所选内容。Web 应用使用配置好的 mod proxy。

`tg` CLI 已发布在 [npmjs.com](https://www.npmjs.com/package/tinkerglass) 上。每个版本都自带设备 bundle 和 Web 应用，因此只需要 [Node.js](https://nodejs.org) 24 或更高版本（自带 npm）以及用于与眼镜通信的 `adb`：

```sh
npm i -g tinkerglass            # 将 `tg` 放入 PATH（或免安装：npx tinkerglass <command>）

tg doctor                       # 检查本机工具和眼镜
tg adb                          # 打开 USB 上的 ADB（眼镜已开机并插好）
tg install                      # 安装此版本及其默认 mod
tg web                          # 在此版本对应的 http://localhost:5199/app/ 提供 Web 应用

npm i -g tinkerglass@latest     # 更新
```

在 Windows 上，眼镜的 *BULK Interface (Interface 4)* 需要安装一次 WinUSB 驱动（[Zadig](https://zadig.akeo.ie)）。
iPhone 和 iPad 无法连接：iOS 不支持 WebUSB。

## 社区与支持

- **[Discord](https://discord.gg/VDQUHDF6An)：** 提问、分享 mod 想法以及展示你的作品。
- **[Issues](https://github.com/tinkerglass-org/tinkerglass/issues)：** 报告 bug 和功能请求。附上 `tg logs` 输出和固件版本会很有帮助。
- **[Discussions](https://github.com/tinkerglass-org/tinkerglass/discussions)：** 长篇提问和提案。

代码托管在 [github.com/tinkerglass-org](https://github.com/tinkerglass-org)，镜像位于 [codeberg.org/tinkerglass](https://codeberg.org/tinkerglass)。

## 开发

```sh
pnpm install            # 需要 Node.js >= 24
pnpm tg doctor          # 检查本地工具（adb、Android NDK、gh）
pnpm tg web             # 构建平台并启动开发应用：http://localhost:5173/app/
pnpm tg dev push        # 构建工作树并推送到眼镜的 RAM
pnpm tg logs -f         # 持续查看设备、bridge 和内核的统一日志
pnpm tg dev test        # 运行 host 测试套件（tgd 安全性、安装流程、planner、DUML）
```

开发工作基于一个 checkout 并使用 [pnpm](https://pnpm.io)：`pnpm tg <command>` 运行本目录树中的 `tg` 副本；文档中写作 `tg`。
已安装的 `tg` 用于与眼镜通信（`tg status`、`install`、`config`、`logs` 等；`--pr=<n>` 需要 [GitHub CLI](https://cli.github.com)）。
哪些操作需要从源码构建（`tg dev build|pack|panel|proto|schema|test`、`tg web --build|--bundle|--base|--local-proxy`、带指定 mod 的 `tg dev push` 或 `tg install`）就需要一个 checkout；不带参数的 `tg dev push` 会尝试其自带的 bundle 并在 RAM 中运行。

文档：[开发与发布](docs/zh-CN/dev.md)（[English](docs/dev.md)） · [编写 mod](docs/zh-CN/mods.md)（[English](docs/mods.md)） · [架构](docs/zh-CN/architecture.md)（[English](docs/architecture.md)） · [安全与硬件状态](docs/zh-CN/safety.md)（[English](docs/safety.md)） · [Agent 指令](AGENTS.md)

欢迎提交拉取请求。每个 PR 都会由 CI 构建，`tg dev push --pr=<n>` 可在无需安装任何内容的情况下在其眼镜上试用对应的 bundle。

<details>
<summary><b>仓库结构</b></summary>

```text
contract/        设备路径、标签、限制和固件矩阵的唯一事实来源
device/sdk/      Mod SDK（tg.h）与共享硬件 hub 接口（tg_hub.h）
device/runtime/  tgd（启动器、监管器、安装器）、preload 加载器、init .rc
device/core/     core.display、core.menu、core.settings、core.hub
host/core/       Web 应用与 CLI 共用的 TypeScript 核心
host/cli/        tg CLI
host/web/        SvelteKit 静态 Web 应用
```

</details>

## 许可证

AGPL-3.0-or-later。基于 grom-labs 的 [toolya](https://toolya.dev) 和 [natartos](https://github.com/grom-labs/natartos)；见 [NOTICE](NOTICE)。与 DJI 无关联，也未经 DJI 授权或认可。
