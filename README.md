<div align="center" id="top">
  <img width="200" src="images/logo.svg" alt="DG-Lab 2.0 Logo" />
</div>

<h1 align="center">DG-Lab 2.0 — VRChat OSC</h1>

<p align="center">
  <strong>触碰发生在虚拟世界，体感留在现实。</strong><br/>
  将 DG-Lab Coyote 电刺激设备通过 OSC 协议接入 VRChat：虚拟形象被触碰 → 设备实时输出。<br/><br/>
  <a href="#-快速上手">🚀 快速上手</a> ·
  <a href="#-核心特性">✨ 核心特性</a> ·
  <a href="#-配置说明">⚙️ 配置</a> ·
  <a href="#常见问题">❓ FAQ</a> ·
  <a href="#%EF%B8%8F-安全警告">🛡️ 安全</a>
</p>

<p align="center">
  <img alt="GitHub release" src="https://img.shields.io/github/v/release/a1175815821/DG-Lab-2.0-VRChat-OSC">
  <img alt="GitHub last commit" src="https://img.shields.io/github/last-commit/a1175815821/DG-Lab-2.0-VRChat-OSC">
  <img alt="GitHub stars" src="https://img.shields.io/github/stars/a1175815821/DG-Lab-2.0-VRChat-OSC?style=social">
  <img alt="GitHub license" src="https://img.shields.io/github/license/a1175815821/DG-Lab-2.0-VRChat-OSC?label=license">
</p>

<p align="center">
  <img src="images/page_overview.png" alt="总览页：OSC 链接状态、安全模式、实时信号监控" width="49%" />
  <img src="images/page_coyote.png" alt="Coyote 控制台：设备连接、OSC 地址、波形选择" width="49%" />
</p>

> 🇬🇧 **English**: Hook a DG-Lab Coyote e-stim device to your VRChat avatar via OSC — when your avatar gets touched in-game, the device responds in real life. Download the Windows release, run `osc-toys.exe`, and configure everything (device connection, OSC addresses, waveforms, intensity) in the built-in WebUI. See [Quick Start (English)](#quick-start-english) below.

---

## 📖 目录

- [项目一览](#-项目一览)
- [快速上手](#-快速上手)
- [核心特性](#-核心特性)
- [配置说明](#-配置说明)
- [架构说明](#-架构说明)
- [常见问题](#常见问题)
- [安全警告](#%EF%B8%8F-安全警告)
- [更新日志](#-更新日志)
- [支持项目](#-支持项目)
- [致谢](#-致谢)
- [许可证](#-许可证)

## 👀 项目一览

**一句话**：运行一个本地 Web 服务（FastAPI + Next.js），监听 VRChat 发出的 avatar 参数（如耳朵触摸探针 `EarLDis` / `EarRDis`），把数值实时映射为 DG-Lab Coyote 的输出强度，形成「虚拟形象被触碰 → 现实身体受电击」的反馈闭环。

**适合谁**：拥有带 `VRCContactReceiver`（Proximity 类型，输出 Float）参数形象的 VRChat 玩家 + 一台 DG-Lab Coyote 设备 + Windows 电脑。

**为什么选这个版本**（基于 [Sakura0721/osc-toys](https://github.com/Sakura0721/osc-toys) 二次开发，修复核心 Bug 并大幅增强）：

- 🪄 **开箱即用**：Release 下载解压即玩，内置新手引导（连接设备 → OSC 地址 → 波形 → 强度）
- 🛡️ **安全模式默认开启**：输出上限限制在 50%，关闭需二次确认
- 🎯 **OSC 地址一键获取**：自动读取 VRC 本地配置，实时追踪当前穿戴的 avatar
- 📈 **实时信号监控**：原始值 / 均值 / 映射输出 + 消息历史，信号问题一眼定位
- 🌊 **波形可视化**：23 种波形中文名 + Canvas 静态预览，不连设备也能选
- 🧪 **质量保障**：96 个单元测试，CI 自动构建 + 冒烟测试后才发布

## 🚀 快速上手

### 方式一：使用 Release（推荐，3 步开始）

**1. 下载** → [Releases 页面](https://github.com/a1175815821/DG-Lab-2.0-VRChat-OSC/releases) 下载 `release_windows_x64.zip`，**解压到任意目录**（保持 zip 内目录结构完整）

**2. 运行** → 双击 `osc-toys.exe`，桌面窗口自动打开（本机 38080 端口；若被占用请先关闭占用程序）

**3. 配置** → 在 WebUI 中：

- **总览页**：查看 OSC 链接状态（黄=等待信号，绿=已收到）
- **Coyote 页**：填写设备 UID（留空自动扫描）→「连接并启动」；指示灯白色（配对模式）时无法连接，请先退出配对
- **OSC 地址**：点「自动获取」从 VRC 本地配置读取，或手动填写 Float 参数路径
- **侧边栏**：调整 A/B 通道强度上限（0–200，**建议从 30–50 开始**）
- **Patterns**：选择波形（无需连接设备即可预览）

**VRChat 侧只需两件事**：设置中**启用 OSC**；切换到目标 Avatar **至少一次**（才会生成本地 OSC 配置）。

> ⚠️ **安全第一**：电刺激设备输出强烈，请勿在腰部以上使用，保持安全模式开启，强度从低到高逐步调整。详见[安全警告](#%EF%B8%8F-安全警告)。

### 方式二：从源码运行

<details>
<summary>展开查看（依赖 Python 3.11+、Node.js 16+）</summary>

```bash
# 后端
git clone https://github.com/a1175815821/DG-Lab-2.0-VRChat-OSC.git
cd DG-Lab-2.0-VRChat-OSC
pip install -r requirements.txt
pip install -r requirements-dev.txt        # 跑单元测试才需要（TestClient 依赖 httpx）

# 前端（必须先 export，main.py 依赖 frontend/out）
cd frontend
npm install
npm run build
npm run export
cd ..

# 启动
python main.py
```

</details>

### 方式三：自行打包 exe

<details>
<summary>展开查看</summary>

```bash
pip install -r requirements-build.txt        # PyInstaller
python -m PyInstaller build_local.spec --noconfirm
# 产物：dist/osc-toys.exe（约 29 MB）
# 运行时需要与 exe 同级的 frontend/out、data/、settings.yaml
```

CI（`.github/workflows/release-exe.yaml`）走的就是这套流程：跑单元测试 → 构建前端 →
PyInstaller 打包 → 校验体积与内嵌前端 → 启动 exe 冒烟测试接口 → 打 zip 并发布。

</details>

### Quick Start (English)

1. Download `release_windows_x64.zip` from the [Releases page](https://github.com/a1175815821/DG-Lab-2.0-VRChat-OSC/releases) and extract it (keep the folder structure intact).
2. Run `osc-toys.exe` — a desktop window opens on `http://127.0.0.1:38080`.
3. In the WebUI (Chinese): connect your Coyote on the **Coyote** page (leave UID blank to auto-scan), click **自动获取** to fetch OSC addresses from your local VRChat config, pick a waveform, and start from low intensity (30–50).
4. In VRChat: enable OSC in settings and switch to your target avatar at least once. The avatar parameter must be a **Float** (e.g. `VRCContactReceiver` Proximity probes like `/avatar/parameters/EarLDis`).

> ⚠️ E-stim safety: never use above the waist, keep safe mode on, and increase intensity gradually. See [Safety](#%EF%B8%8F-安全警告).

## ✨ 核心特性

- **OSC 监听独立于设备连接**：应用启动即监听，没有设备也能测试 VRChat 信号；OSC 地址热更新，不重建 UDP socket
- **信号映射平滑线性插值**：`start_limit → 0`、`min_limit → min_power`、`max_limit → 满档` 三段式映射，修复上游只有两档输出的问题；NaN/Inf 信号拦截，杜绝强度冻结与瞬间拉满
- **强度范围对齐官方 0–200**：滑块与数字直输，强度倍增器可配置（默认 1.0，滑块与输出 1:1）
- **OSC 地址自动获取**：读取 `%USERPROFILE%\AppData\LocalLow\VRChat\VRChat\OSC\` 下的 avatar 配置，仅列 Float 参数，实时追踪当前穿戴 avatar（监听 `/avatar/change`）
- **实时监控（SSE）**：`/api/coyote/osc_stream` 推送原始值/滑动平均/映射比例，20 条消息历史，A/B 通道三色活跃指示
- **安全体系**：安全模式后端强制（上限 100）、关闭时启动二次确认、断线即归零断开、退出时优雅停机（功率归零 + 断开蓝牙）、拒绝监听所有网卡
- **全中文 WebUI**：深浅色主题切换、新手引导、侧边栏随时调强度、蓝牙扫描进度指示、API 错误可见反馈
- **工程质量**：聚合状态接口减少轮询、96 个单元测试、CI 构建 + 冒烟测试 + 体积校验

> 完整的逐版本修复列表（含每个 Bug 的实测复现路径）见 [CHANGELOG.md](CHANGELOG.md)。

## ⚙️ 配置说明

大部分配置可在 WebUI 中修改并自动持久化到 `settings.yaml`。首次运行时程序会从内置默认配置释放一份到 exe 同目录。关键字段：

| 字段 | 默认值 | 说明 |
|---|---|---|
| `coyote_uid` | `""` | 设备蓝牙地址，留空自动扫描名为 `D-LAB ESTIM01` 的设备 |
| `coyote_addr_a` | `/avatar/parameters/EarLDis` | 通道 A 绑定的 OSC 参数地址（值需为 0–1 浮点） |
| `coyote_addr_b` | `/avatar/parameters/EarRDis` | 通道 B 绑定的 OSC 参数地址 |
| `coyote_max_power_a/b` | `50` | 信号满档时设备输出强度上限（0–200）。侧边栏调节此项 |
| `coyote_multiplier` | `1.0` | 强度倍增。`power = min(200, max_power × mapped × multiplier)`。默认 1.0 使滑块与输出 1:1；一般无需改 |
| `coyote_safe_mode` | `true` | 安全模式，限制最大输出为 100（约 50%）。**强烈建议保持开启** |
| `start_limit` | `0.05` | 信号低于此值时完全断电 |
| `min_limit` | `0.2` | 信号低于此值时保持 `min_power` |
| `max_limit` | `0.8` | 信号高于此值时输出满档 |
| `min_power` | `0.5` | 最小功率比例 |
| `window_size` | `0.1` | 滑动窗口平均滤波时长（秒），影响响应平滑度 |
| `vrc_host` | `127.0.0.1` | VRChat 客户端 OSC 主机 |
| `vrc_osc_port` | `9001` | VRChat OSC 端口 |
| `coyote_scan_timeout` | `10` | 蓝牙扫描时长（秒） |
| `coyote_connect_retries` | `3` | 连接失败重试次数。最坏连接耗时 = 扫描 + 重试次数 × `coyote_connect_timeout`，前端倒计时按该预算显示 |

> 界面上的设置（OSC 地址、强度上限、安全模式、波形）修改后立即生效并自动持久化；手改 `settings.yaml` 只在**程序启动时读取一次**，改完必须重启。

### 信号映射曲线

```
              ▲
              │                max_limit (0.8)
          1.0 │               xx───────
              │              xx
              │             xx
              │            xx
              │           xx
              │          xx
    min_power │   ┌─────xx
       (0.5)  │   │       min_limit (0.2)
              │   │
              └───┴──────────────────────────►
              start_limit (0.05)
```

- 信号 `< start_limit`：输出 0（断电）
- 信号 `< min_limit`：输出 `min_power * max_power`
- 信号 `≥ max_limit`：输出 `1.0 * max_power`
- 中间区域：线性插值

## 🏗️ 架构说明

```
┌─────────────┐   OSC (UDP 9001)   ┌──────────────────┐   BLE   ┌──────────────┐
│  VRChat     │ ─────────────────► │  本程序 (FastAPI) │ ──────► │  DG-Lab      │
│  Avatar     │                    │  + Next.js WebUI │         │  Coyote      │
└─────────────┘                    └──────────────────┘         └──────────────┘
                                          │
                                          │ 读取
                                          ▼
                                  ┌──────────────────┐
                                  │  VRC 本地 OSC    │
                                  │  json 配置目录   │
                                  └──────────────────┘
```

### 后端（Python）

- `main.py` — FastAPI 入口，启动 uvicorn（端口 38080）+ pywebview 桌面窗口；应用启动时即启动 OSC 监听
- `common/paths.py` — 资源路径解析，区分 `BASE_DIR`（只读资源）和 `USER_DATA_DIR`（用户配置）
- `routers/coyote.py` — Coyote 设备控制 API、OSC 信号处理、聚合状态接口
- `routers/osc_server.py` — VRC OSC 地址配置 API（支持热更新）
- `routers/vrc_osc.py` — 读取 VRC 本地 OSC json，提供 avatar 参数列表
- `toys/estim/coyote/dg_interface.py` — 基于 bleak 的蓝牙通信实现
- `settings.py` / `settings.yaml` — 配置模型与持久化

### 前端（Next.js + MUI）

- `src/pages/_app.js` — 主题与 ColorModeContext Provider
- `src/contexts/color-mode-context.js` — 深浅色模式 Context
- `src/contexts/onboarding-context.js` — 新手指南 Context
- `src/components/pattern-preview.js` — Canvas 静态波形预览组件
- `src/sections/coyote/` — Coyote 控制台各卡片（status/address/pattern）
- `src/sections/overview/` — 总览页（coyote/vrc/osc-status/safe-mode）
- `src/features/onboarding/` — 引导式新手引导（欢迎页、步骤指示器）
- `src/theme/` — MUI 主题，支持 light/dark 双模式
- `src/layouts/dashboard/` — 侧边栏（含强度调节）、顶栏（含主题切换按钮）

## 常见问题

**Q: 程序连不上 Coyote？**
A: 确保设备指示灯不是白色（白色为配对模式）。尝试重启程序、重启电脑蓝牙、将设备靠近电脑。信号干扰多时连接质量会下降。自动扫描失败可在 UID 输入框填入设备的实际 MAC 地址（格式如 `C9:9F:E4:2E:31:60`）跳过自动搜索。

**Q: Auto Fetch 拉不到参数？**
A: 请先在 VRChat 中切换到目标 avatar 至少一次，让 VRC 生成 OSC 配置 json。同时确认 VRChat 设置中 OSC 已启用。

**Q: 改了 `settings.yaml` 没生效？**
A: `settings.yaml` 只在程序**启动时读取一次**，改完必须重启程序才会生效（运行中没有任何热加载机制）。界面上的设置修改后立即生效并自动持久化，无需重启。打包版 exe 的 settings.yaml 位于 exe 同目录。

**Q: 深色模式不跟随系统？**
A: 首次访问会跟随系统，之后以手动选择为准（保存在 localStorage）。清除浏览器/应用缓存可重置。

**Q: 强度变化有延迟？**
A: 默认 `window_size = 0.1` 秒更新一次。可减小该值提升响应速度，但太小会导致设备处理不过来反而延迟。建议在 0.05–0.1 之间寻找平衡。

**Q: 侧边栏调了强度但体感不对 / 一碰就很强？**
A: 确认 `settings.yaml` 中 `coyote_multiplier` 为 `1.0`（默认）。旧版本默认 6.0 会导致滑块过早顶满。强度上限建议从 30–50 开始。

**Q: 程序窗口标题或品牌名不一致？**
A: 当前产品名为 **DG-Lab 2.0 — VRChat OSC**（基于 osc-toys 二次开发）。请以本仓库 README 与 Releases 为准。

**Q: 端口 38080 打不开 / 白屏？**
A: 检查是否被其他程序占用；杀毒软件是否拦截；源码运行时是否已执行 `npm run export` 生成 `frontend/out`。

**Q: 双击 exe 没有任何窗口，38080 也没监听？**
A: 先确认压缩包解压后目录结构完整 —— `osc-toys.exe` 必须与 `frontend/`、`data/`、`settings.yaml` 同级。
`data/estim/` 里是波形数据，如果被清理掉，v3.2.0 起会跳过缺失文件并回退到内置的「默认」波形。
另外可临时设置环境变量 `OSC_TOYS_LOG_LEVEL=DEBUG` 重新运行，看控制台输出定位原因。

**Q: 打包版 exe 启动后 settings.yaml 在哪？**
A: 在 exe 同目录。首次运行时会从 exe 内部释放默认配置到外部，之后修改的配置都会保存到这个文件。

## 🛡️ 安全警告

> 电刺激设备非常强大，软硬件故障可能导致突然或剧烈的电击。

- **不要在腰部以上使用，尤其不要跨胸部使用**
- 不要在意识不清的状态下使用
- 设备工作时不要移动或接触电极
- 不要在未经明确同意的情况下对他人使用
- 始终保持安全模式开启（限制上限 100），除非你完全清楚后果
- 关闭安全模式后启动设备会有二次确认弹窗，请谨慎操作
- 使用前请确保强度从低值开始逐步调整（默认上限 50，建议先确认 OSC 信号再提高）

详见 `toys/estim/coyote/dg_interface.py` 文件头部的完整免责声明。

## 📜 更新日志

当前版本 **v3.5.0**：修复 OSC 归零与窗口末尾信号、零强度恢复、波形跳帧，以及设备连接状态、UID 回填、错误提示和回车保存。

完整的逐版本更新记录（v1.0 → v3.5.0，含每个修复的实测复现路径）见 **[CHANGELOG.md](CHANGELOG.md)**。

## ⭐ 支持项目

如果这个项目帮到了你，或者你觉得「虚拟→现实」的联动很酷，**欢迎点一个 Star ⭐**——这是对独立开发者最直接的支持，也是项目继续更新的动力。

也欢迎提交 [Issue](https://github.com/a1175815821/DG-Lab-2.0-VRChat-OSC/issues) 反馈 Bug、[PR](https://github.com/a1175815821/DG-Lab-2.0-VRChat-OSC/pulls) 参与开发。

[![Star History Chart](https://api.star-history.com/svg?repos=a1175815821/DG-Lab-2.0-VRChat-OSC&type=Date)](https://star-history.com/#a1175815821/DG-Lab-2.0-VRChat-OSC&Date)

## 🙏 致谢

本项目基于 [Sakura0721/osc-toys](https://github.com/Sakura0721/osc-toys) 二次开发，原项目又基于：

- [GIFT (GameInterfaceForToys)](https://github.com/MinLL/GameInterfaceForToys) by [@MinLL](https://github.com/MinLL)
- [@inertaert](https://github.com/inertaert) 的 Coyote 通信代码
- [@rezreal](https://github.com/rezreal/coyote) 的字节编码实现

感谢上述作者的开源贡献。

## 许可证

[GNU General Public License v3](LICENSE)

本项目基于 GPLv3 协议开源。原项目 `Sakura0721/osc-toys` 的 LICENSE 文件即为 GPLv3，根据协议要求，本衍生项目继续以 GPLv3 发布。
