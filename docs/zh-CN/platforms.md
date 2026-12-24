[English](../platforms.md) | [简体中文](platforms.md)

# 平台兼容性

在选择 bundle 或声明 mod 支持的固件时，请使用检测到的平台 ID。[固件契约](../../contract/firmware.json)决定当前构建支持哪些平台。O4 一列描述针对 **air unit** 的[拟议支持](https://github.com/oxyp1e/tinkerglass/blob/54580352ef7a42bbf03ff796253b9d0e5a184f7e/contract/firmware.json)。将眼镜与 O4 飞行器配对不会改变其平台。

| 特性 | Goggles 3（`zv902`） | Goggles N3（`zv300`） | O4 Air Unit（`za530`，拟议） |
|---|---|---|---|
| 固件 | 支持 `01.00.1600` | 支持 `01.00.0900` | 拟议支持 `01.00.0400`，当前构建中不存在 |
| Mod 接口 | 眼镜菜单与 Web 应用 | 眼镜菜单与 Web 应用 | 无界面服务，无眼镜菜单 |
| Wi-Fi 与蓝牙 | 两者均有 | 在测试设备上 mod 均无法使用 | 未验证 |
| 显示 | 每眼 1920 × 1080，最高 100 Hz | 单块 1920 × 1080 LCD，最高 60 Hz | 无本地显示 |
| 视频输出 | 共享 UI 使用 2048 字节 NV12 stride（1920 像素） | VOP 0，256 字节行对齐，2048 字节 NV12 stride（1920 像素） | 无眼镜视频平面 |
| 声音 | 压电蜂鸣器 | 压电蜂鸣器，未观察到扬声器或耳机输出 | 未验证 |
| 头部追踪 | 经由 hub 的 MCU 姿态流 | 存在 M7 MCU，独立头部追踪未验证 | 无头显 |
| 会话期间的 SELinux | Permissive | Enforcing | 拟议独立的域策略 |
| 持久安装 | `/vendor/tinkerglass` 下的带版本目录 | 扁平的 vendor 文件与 `/data/tinkerglass/current` | 拟议安装 |
| 重启前试用 | 可用 | 不可用 | 拟议 RAM 会话 |
| 开机启动 | 可选 | 可选，安装后默认关闭 | 不可用 |
| tinkerglass USB 模式 | 可用 | 不可用 | 未验证 |

## 移植 mod

- 除了固件范围，还要检查 mod 的依赖。需要 Wi-Fi 热点的网络 mod 不能把 N3 的 USB 网络接口当作直接替代品。
- 对于显示缓冲区，请按**字节**计算 stride。在 N3 上，384 像素的 ARGB8888 行占用 1536 字节，已经对齐。336 像素的行占用 1344 字节，需要填充到 1536 字节。
- 将安装和会话决策保留在 [host 后端](../../host/core/src/backend.ts) 中。利用其能力判断是否提供临时安装或 USB 模式。

## 参考资料

[架构指南](architecture.md)描述两种眼镜布局。
关于测试的局限见[硬件验证](safety.md)，
关于 stride 见 [UI 实现](../../device/lib/ui/ui.c)，关于显示细节见 DJI 的
[Goggles 3](https://www.dji.com/goggles-3/specs) 与
[Goggles N3](https://www.dji.com/goggles-n3/specs) 规格，关于某台 N3 的观察见
[OpenN3Display v0.4.2 硬件说明](https://github.com/nitinbngowda/OpenN3Display/blob/v0.4.2/docs/HARDWARE_AND_HEADTRACKING.md)。
