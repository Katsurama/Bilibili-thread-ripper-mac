<div align="center">

<img src="https://raw.githubusercontent.com/MrTangLuyao/Bilibili-thread-ripper/main/icons/icon-128.png" width="112" alt="线程撕裂者图标">

# BTR Desktop for macOS（非官方）
**源项目：[Bilibili 线程撕裂者](https://github.com/MrTangLuyao/Bilibili-thread-ripper)**

**基于[Bilibili 线程撕裂者桌面版](https://github.com/MrTangLuyao/Bilibili-thread-ripper-desktop) 的 macOS 移植，适用于官方哔哩哔哩 macOS 客户端**

把[线程撕裂者](https://github.com/MrTangLuyao/Bilibili-thread-ripper)带到官方 macOS 客户端里：视频多线程下载，直播多节点竞速<br>
原本的播放器、字幕、弹幕和快捷键都保留

[![平台](https://img.shields.io/badge/%E5%B9%B3%E5%8F%B0-macOS-555555?style=flat-square&logo=apple)](#-安装) [![版本](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FKatsurama%2FBilibili-thread-ripper-mac%2Fmain%2Fmac-version.json&query=%24.version&label=%E7%89%88%E6%9C%AC&style=flat-square&color=fb7299)](#-最近更新) [![Win 版](https://img.shields.io/badge/Win%20%E7%89%88-BTR%20Desktop-0078d4?style=flat-square&logo=windows)](https://github.com/MrTangLuyao/Bilibili-thread-ripper-desktop) [![源项目](https://img.shields.io/badge/%E6%BA%90%E9%A1%B9%E7%9B%AE-%E6%B2%B9%E7%8C%B4%E8%84%9A%E6%9C%AC-fb7299?style=flat-square)](https://github.com/MrTangLuyao/Bilibili-thread-ripper) [![Stars](https://img.shields.io/github/stars/Katsurama/Bilibili-thread-ripper-mac?style=flat-square&color=f5b301)](https://github.com/Katsurama/Bilibili-thread-ripper-mac/stargazers) [![许可证](https://img.shields.io/github/license/Katsurama/Bilibili-thread-ripper-mac?label=%E8%AE%B8%E5%8F%AF%E8%AF%81&style=flat-square&color=3b82f6)](LICENSE) [![GitHub Sponsors](https://img.shields.io/badge/GitHub%20Sponsors-%E6%94%AF%E6%8C%81%E4%BD%9C%E8%80%85-ea4aaa?style=flat-square&logo=githubsponsors&logoColor=white)](https://github.com/sponsors/Katsurama) [![爱发电](https://img.shields.io/badge/%E7%88%B1%E5%8F%91%E7%94%B5-%E6%94%AF%E6%8C%81%E4%BD%9C%E8%80%85-946ce6?style=flat-square)](https://afdian.com/a/katsurama) [![Discord](https://img.shields.io/badge/Discord-%E5%8A%A0%E5%85%A5%E4%BA%A4%E6%B5%81-5865F2?style=flat-square&logo=discord&logoColor=white)](https://discord.gg/VUne62RvrJ)

[**安装**](#-安装) · [最近更新](#-最近更新) · [设置](#️-设置) · [直播加速](#-直播加速实验性) · [更新](#-更新) · [卸载](#-卸载) · [常见问题](#-常见问题) · 💬 [Discord](https://discord.gg/VUne62RvrJ)

<a href="https://www.bilibili.com/video/BV1chxT6xEr7"><img src="docs/images/video-cover.jpg" alt="在哔哩哔哩观看 BTR Desktop for macOS 介绍视频" width="72%"></a>

[▶ 在 B 站看介绍视频](https://www.bilibili.com/video/BV1chxT6xEr7)（2 分 50 秒）

<sub>已在 macOS 27.2（Apple M4）、官方客户端 **1.20.0**、BTR Desktop **2026.11.15.1-d1** 实测</sub>

</div>

> [!WARNING]
> 这是社区做的**非官方**移植，不是原作者发布的版本。原作者明确表示不会做 macOS 版，**请不要把这里的问题报到原仓库**，有问题请在本仓库的 Issues 里反馈，也可以来 [Discord](https://discord.gg/VUne62RvrJ) 交流。
> 作者能力有限，可能不会长期维护此项目。

> [!NOTE]
> 和 Win 版一样，这里用的是网页版的“兼容模式”，也只支持这一种：只接管视频下载，播放仍由客户端自己负责，所以效果可能不如网页版，但相比原生依旧提升明显。

> [!NOTE] 
>本项目是非官方、实验性质的开源项目。它不会绕过会员、登录、区域、清晰度、审核状态、数字版权保护或媒体签名限制。

> [!IMPORTANT]
> 本脚本是针对海外用户优化的，对于中国大陆用户优化有限，如果你在中国大陆，你应该优先检查自身的网络情况。

> [!TIP]
> 如果 BTR 帮到了你，欢迎分享给同样在海外看 B 站的朋友，也可以给项目点个 Star ⭐，让更多人看到它。

> [!TIP]
> 其他平台的项目项目：
>
> | 名字 | 适用平台 | 作者 | 链接 |
> | --- | --- | --- | --- |
> | BiliFast | iOS | KaiC5504 | [GitHub](https://github.com/KaiC5504/BiliFast) |
> | MyTVB-Speed-Boost | Android TV | nitansde | [GitHub](https://github.com/nitansde/MyTVB-Speed-Boost) |
> | PiliPlus 海外加速版 | Android、iOS、Windows、macOS、Linux | lemonteaau | [GitHub](https://github.com/lemonteaau/PiliPlus) |
> | PiliPlus-BTR | Android、iOS | nishuodedui1145-del | [GitHub](https://github.com/nishuodedui1145-del/PiliPlus) |
>
> 它们由社区独立维护，效果不做保证。

## ✨ 它能做什么

| | |
| --- | --- |
| 🎬 **原生客户端不变** | 播放器、字幕、弹幕和快捷键都保留，BTR 只接管视频下载 |
| ⚡ **多线程、多节点下载** | 一段视频拆成多块，同时从多个 CDN 节点下载；线程数可以自动调节，CDN 可以选大陆、海外或自己勾选 |
| 📺 **番剧、电影也加速** | 普通视频和番剧、电影都能接管；带 DRM 的和只能试看的交回客户端自己下载 |
| 🛟 **出问题自动退回** | 坏节点自动停用；某一段下载失败就交回客户端的播放器重新下载，不会卡住视频 |
| 📡 **直播加速（实验性）** | 直播分片从多个节点竞速下载，并提前预取下一片，减少卡顿和转圈。默认关闭，在设置里打开 |
| 🩺 **一键复制诊断信息** | 遇到问题时点一下，就能把排查需要的信息贴到 issue 里，里面没有下载地址和账号信息 |
| 🔄 **客户端里更新和卸载** | 设置页里检查更新、一键卸载，确认后在“终端”里完成，结束后自动重新打开客户端 |
| ↩️ **随时一键还原** | 安装前备份官方客户端会被改动的几个文件（约 70 MB），卸载时原样还原，连官方签名一起，不动账号和数据 |
| 🧰 **只用系统自带工具** | `python3`、`git` 和 `codesign`，不需要安装 Node.js |

<p align="center"><img src="docs/images/system-settings.gif" alt="macOS 客户端设置页里的 BTR Desktop for macOS" width="49%"> <img src="docs/images/player-settings.gif" alt="macOS 客户端播放器设置里的线程撕裂者 CDN 和并发线程" width="49%"></p>

<p align="center"><sub>左：客户端设置页里的 BTR 设置　右：播放器“更多播放设置”里的 CDN 和线程数<br>动图录于旧版本：新版设置页里没有“显示错误”“Debug 模式”，播放器菜单里的 BTR 设置收成了一行“线程撕裂者”，点开才展开</sub></p>

## 🆕 最近更新

**2026.12.9.3**（内置 BTR Desktop 2026.11.15.1-d1，共用核心与直播模块同步网页版 **2026.12.9.1**）

- **同步网页版 2026.12.9.1**：诊断信息多了“平滑切换清晰度”一行。这个功能只在网页版的全接管模式里起作用，客户端用起来没有变化
- **直播加速**：在直播间清晰度菜单的 BTR 开关上按空格，不会再让视频暂停；在客户端设置里关掉直播加速后，已经打开的直播间不再一直监听页面变化
- **诊断信息和统计**：视频出错时，诊断信息会记下这次错误；“接管方式”不再被误标成改过；BTR 统计信息换视频后从新视频开始计算速度和节点，滚动条也换成了细的
- **分片缓存**：缓存里没有的分片，不再白白占用一块内存

**2026.12.3.2**（内置 BTR Desktop 2026.11.15.1-d1，共用核心与直播模块同步网页版 **2026.12.1.1**）

- **同步网页版 2026.12.1.1**：
  - **回拖进度条内存分片缓存**：在 `range-core.js` / `native-range-transport.js` 按文件名与字节区间缓存已下载的媒体分片（单视频上限 256 MB，LRU 淘汰，切视频自动清空）。当往回拖动超过约 20 秒触发客户端播放器清空缓冲时，已看过的区间直接从内存拼回、0 网络流量重下，且不污染播放器码率估算
  - **接管点播时自动关闭客户端 P2P（NC / RP）**：接管播放器内核时关闭内置 `setUseNC(false)` 与 `setUseP2P(false)`（停止加速或销毁时恢复原策略），避免海外直连 PCDN 节点超时拖慢预缓冲，并让所有分片均经过 BTR 加速与分片缓存
  - **直播模块与诊断更新**：`live-core.js` / `live-hook.js` 同步网页版 `2026.12.1.1`（1 秒滚动速度统计、识别 `native-hls`、跳过 `/web-cut/` 与 VOD 回放清单）；诊断报告新增 `peer loading` 与 `memory` 字段
- **macOS 稳定性与诊断修复**：切视频或销毁播放器时清空残留轨道信息（避免误接管）、修复直播加速异步注入开关竞态、点播与直播诊断报告附带 macOS 移植版本号，以及安装脚本改为字面量进程检查并容错残缺备份目录

**2026.12.1.1**

- **备份从约 400 MB 缩到约 70 MB**：安装时只重新签名客户端外层，里面的框架和辅助程序保持官方签名、一个字节都不动，所以备份只需要会被改动的四个文件（`app.asar`、`Info.plist`、主程序和外层的签名记录）。卸载时把它们放回去，客户端就是官方原版，官方签名也一起回来
- **旧备份自动换掉**：之前做的整包备份会在下次安装或更新时用来把客户端还原成官方原版，然后换成小备份，不用手动处理

## 📡 直播加速（实验性）

还在实验阶段，默认关闭。直播代码移植自[网页版](https://github.com/MrTangLuyao/Bilibili-thread-ripper)：直播分片同时从多个直播节点竞速下载，某个节点变慢就换，并提前把下一片下好。

<p align="center"><img src="docs/images/live-acceleration.gif" alt="直播间清晰度菜单里的 BTR 直播加速开关和加速状态" width="70%"></p>

1. 在 **设置 → BTR Desktop for macOS** 打开 **直播加速（实验性）**
2. 打开任意直播间，把鼠标移到画面右下角的清晰度（例如“1080P 原画”）上，菜单最上面一行就是 **BTR 直播加速** 开关，默认开着

**怎么看有没有在加速**

- 清晰度文字前面有粉色的 **BTR** 标签：正在加速；灰色：开着但最近没有接管分片；关掉后标签不显示
- 清晰度菜单里开关下面会显示实时状态，例如“加速中 · 已接管 183 个分片 · 0.69 MB/s · 5/5 个节点可用”

直播是主播推一点、你才能下一点，所以显示的速度基本等于这个直播的码率，不会像点播那样很高。直播加速的作用是减少卡顿和转圈，不是让速度数字变大。

在直播间里关掉开关，会记住到下次；在设置里关掉“直播加速（实验性）”，已经开着的直播间也会马上停止。只支持 fMP4 格式的直播流，其他格式自动交给客户端原来的方式播放。

## 📦 安装

**准备**

- 官方哔哩哔哩 macOS 客户端，放在“应用程序”文件夹里（`/Applications` 或 `~/Applications`）
- 命令行开发者工具（提供 `git` 和 `python3`）。没装过的话，第一次运行 `git` 时系统会弹窗提示安装，也可以先运行 `xcode-select --install`
- 给“终端”打开 **系统设置 → 隐私与安全性 → App 管理** 权限，然后重开终端。安装、更新、卸载都要修改客户端，客户端里的更新和卸载按钮也是交给系统自带的“终端”来完成的

**安装**

1. **完全退出客户端**（⌘Q）
2. 在“终端”里运行下面两行（第一次安装和以后手动更新都用它们）：

   ```bash
   [ -d ~/btr-mac ] || git clone --depth 1 https://github.com/Katsurama/Bilibili-thread-ripper-mac.git ~/btr-mac
   bash ~/btr-mac/install-mac.sh
   ```

3. **从程序坞或启动台**打开客户端，在 **设置 → BTR Desktop for macOS** 里调整

脚本每次都会先拉取本仓库的最新代码再安装，内容可以直接查看 [install-mac.sh](install-mac.sh)。第一次安装会把官方客户端里会被改动的几个文件（`app.asar`、`Info.plist`、主程序和外层的签名记录，约 70 MB）备份到 `~/Library/Application Support/BTR-Mac/backup/`，卸载时用它们还原。

> [!TIP]
> 改过名字或放在两个“应用程序”目录（`/Applications`、`~/Applications`）子文件夹里也没关系，脚本会用 Spotlight 找到；放在别的路径的话，用 `BTR_APP=/path/to/哔哩哔哩.app bash ~/btr-mac/install-mac.sh` 指定。

> [!IMPORTANT]
> 装着 BTR 的时候请保留 `~/btr-mac`：客户端里的更新和卸载按钮会用到里面的脚本。

## ⚙️ 设置

设置都放在客户端自己的界面里，没有 Win 版的悬浮球；设置项和 Win 版相同，只多了一个“直播加速（实验性）”。设置页标题下面会显示 macOS 移植的版本、基于的 BTR Desktop 版本、问题反馈说明和原项目的 MIT 许可证。有三个入口，设置互相同步：

| 入口 | 可以调整 |
| --- | --- |
| **设置** 最上面的“BTR Desktop for macOS”（右侧目录里叫“BTR for macOS”） | 全部设置、恢复默认，以及检查更新、卸载 |
| 播放器 **齿轮 → 更多播放设置 → 线程撕裂者**（点一下展开） | 加速开关、CDN、线程数、统计信息、复制诊断信息 |
| 直播间画面右下角的 **清晰度菜单** | 直播加速的开关、当前的加速状态、复制诊断信息 |

| 设置 | 默认 | 说明 |
| --- | --- | --- |
| 启用多线程加速 | 开 | 关掉后完全交给客户端自己下载 |
| CDN 模式 | 大陆 CDN | 也可以选海外或自定义（勾选节点，或手动添加 B 站的视频服务器） |
| 自动线程数 | 开 | BTR 自动选择需要的线程数 |
| 并发线程 | 8 | 关掉“自动线程数”后才生效，一般推荐 8 到 32，不够流畅再往上加 |
| 直播加速（实验性） | 关 | 打开后，直播间的清晰度菜单里会多一个开关，可以随时关掉。关着时不会往直播间注入任何代码，详见[直播加速](#-直播加速实验性) |
| 自动检查 BTR 更新 | 开 | 每 30 分钟检查一次，有新版本时在这个设置页里显示，不会弹窗 |

自定义 CDN、坏节点自动停用等功能的说明请看 [Win 版的设置说明](https://github.com/MrTangLuyao/Bilibili-thread-ripper-desktop#️-设置)。

### 怎么确认 BTR 在工作

播放视频时在播放器 **齿轮 → 更多播放设置 → 线程撕裂者** 里点 **复制诊断信息**，贴到任意文本框里，看开头的 Summary：

```text
engine        compat (setting compat)
threads       12 (auto)
requests      98: 39 ok, 0 failed, 59 cancelled
nodes         3 healthy, 10 untested
```

`engine` 一行是 `compat` 就是 BTR 在下载；是 `native` 说明这个视频交给了客户端自己下载。遇到问题时，把复制的全部内容贴到 issue 里，里面没有下载地址和账号信息。

## 🔄 更新

在 **设置 → BTR Desktop for macOS** 点 **检查 BTR 更新**（打开“自动检查 BTR 更新”时，有新版本也会直接显示在这里）。它检查本仓库的新版本（BTR 的代码已经内置在本仓库里，原项目的更新会由本仓库合并后一起发布），有更新时点 **更新到 …** 并确认：会先打开“终端”，然后客户端自动关闭，终端里完成更新后重新打开客户端；失败时终端窗口停留并显示错误。

也可以 ⌘Q 退出客户端后在终端更新：

```bash
bash ~/btr-mac/install-mac.sh update
```

更新会保留客户端的设置和热更新状态，不会清空账号和官方客户端数据。

> [!IMPORTANT]
> 本仓库的提交历史在 2026 年 10 月 22 日整理过一次。在这之前下载过的话，客户端里的更新和 `install-mac.sh update` 都拉不到新版本，会一直停在旧版本，需要重新下载一次，见[重新下载](#-重新下载)。

### 官方客户端更新以后

官方客户端平时的热更新不会去掉 BTR。如果重新下载官方安装包覆盖安装，BTR 会被覆盖，⌘Q 退出客户端后再运行一次安装命令即可（macOS 版没有 Win 版那样的后台监视提醒）。

## 🧹 卸载

在 **设置 → BTR Desktop for macOS** 点红色的 **卸载 BTR** 并确认，或者 ⌘Q 退出客户端后在终端运行：

```bash
bash ~/btr-mac/install-mac.sh uninstall
```

卸载会把安装前备份的原版文件放回去，恢复官方客户端（包括官方原签名），不删除账号、缓存和个人设置，然后清理 BTR 留下的东西：

- `~/Library/Application Support/BTR-Mac` 里的备份、BTR 源码和日志
- 客户端缓存（`~/Library/Application Support/bilibili/resource`）里带 BTR 的客户端副本，换回官方版本

卸载只删除 BTR 自己创建的文件：删除前会确认客户端确实是哔哩哔哩、数据目录确实是 BTR 的，不会动到别的应用和你自己的文件。安装脚本所在的 `~/btr-mac` 不会自动删除，不再需要的话自己删除即可：

```bash
rm -rf ~/btr-mac
```

## 🔁 重新下载

**2026 年 10 月 22 日之前下载过本仓库的用户请看这里。**

本仓库的提交历史在 2026 年 10 月 22 日整理过一次，之前下载的 `~/btr-mac` 和 GitHub 上的对不上，更新时会提示“安装脚本更新失败，继续使用当前版本”。⌘Q 退出客户端后，在终端里重新下载并安装（不会动客户端的账号和设置，也不用先卸载）：

```bash
rm -rf ~/btr-mac
```

```bash
git clone --depth 1 https://github.com/Katsurama/Bilibili-thread-ripper-mac.git ~/btr-mac
```

```bash
bash ~/btr-mac/install-mac.sh
```

`~/btr-mac` 里只有安装脚本，删掉它不影响已经装好的 BTR，重新下载后客户端里的更新就恢复正常了。

## ❓ 常见问题

<details>
<summary><b>设置里找不到“BTR Desktop for macOS”</b></summary>

1. 先看 BTR 有没有装上：在终端运行 `bash ~/btr-mac/install-mac.sh status`，输出里的 `installed` 是 `null` 就说明没装上，重新安装一次。
2. 装上了还是找不到的话，一般是客户端自己还没更新界面。官方客户端刚安装时用的是旧界面，打开后会自动下载新界面，BTR 的设置项要在新界面里才有。到客户端的 **设置 → 关于哔哩哔哩** 点 **检查更新**（或者多开关几次客户端），出现“重启升级”时点它，重启后就能看到了。

</details>

<details>
<summary><b>更新后设置变回了默认，或者点了“重启升级”后客户端卡住不动</b></summary>

2026.10.11.8 之前的版本会这样。卡住的话先按 ⌥⌘Esc 强制退出，再从程序坞打开客户端；然后按 ⌘Q 退出，在终端运行 `bash ~/btr-mac/install-mac.sh update` 更新到最新版。更新之后就不会再出现了。

</details>

<details>
<summary><b>在客户端里点了更新，客户端关掉后没有再打开</b></summary>

2026.10.11.4 之前的版本会这样，按上一条在终端里更新一次就好。新版本更新时会弹出“终端”窗口显示进度；如果更新失败，窗口不会关，可以在里面看到出错信息，完整日志在 `~/Library/Application Support/BTR-Mac/maintain.log`。

</details>

<details>
<summary><b>直播间的清晰度菜单里没有 BTR 开关</b></summary>

先确认 **设置 → BTR Desktop for macOS** 里打开了“直播加速（实验性）”。打开之后，已经开着的直播间会马上出现开关，不需要重开。

</details>

<details>
<summary><b>开了直播加速，速度只有零点几 MB/s</b></summary>

这是正常的，见上面的[直播加速](#-直播加速实验性)：直播的速度由主播推流的码率决定，看标签是不是粉色、分片数有没有在增加，就能确认在加速。

</details>

<details>
<summary><b>提示没有权限修改客户端</b></summary>

打开 **系统设置 → 隐私与安全性 → App 管理**，允许“终端”（以及你正在用的其他终端），然后重开终端再运行。

</details>

## ⚠️ 注意事项

- **只从本仓库安装和更新**：本仓库的地址是 `https://github.com/Katsurama/Bilibili-thread-ripper-mac`（2026 年 10 月 22 日从旧用户名迁移过来）。更新时脚本会从 `~/btr-mac` 记录的地址下载代码并在你的电脑上运行，所以这个地址必须是本仓库。可以在终端运行 `git -C ~/btr-mac remote get-url origin` 确认；显示的不是上面的地址，就按[重新下载](#-重新下载)重新安装。更新到 2026.10.22.6 及以后的版本时，脚本会自动把旧地址改成新地址。
- 本地签名只签客户端外层（主程序），里面的框架和辅助程序保持官方签名；但外层签名换了，macOS 不再认为这是哔哩哔哩官方签名的应用。备份里保留了外层的原版文件，随时可以还原。
- 官方客户端会根据 `Resources/app-update.yml` 判断自己是否被重新安装，判断为重装就会恢复默认设置并重新下载热更新。安装、更新和卸载时脚本会同步这条记录（`~/Library/Application Support/bilibili/resource/.appInfo`），避免设置被重置。
- 欢迎在 Issues 里补充其他 macOS / 客户端版本的测试结果（`bash ~/btr-mac/install-mac.sh status` 可以看到客户端和 BTR 的版本）。

## ☕ 支持作者

---

<div align="center">
<table width="100%"><tr><td align="center">
<br>
<h1>☕ 喜欢 BTR？请我喝杯咖啡吧</h1>
如果它帮到了你，你的支持会让我继续维护下去 ❤️
<br><br>
<a href="https://github.com/sponsors/Katsurama"><img src="https://img.shields.io/badge/%F0%9F%92%96%20%E5%96%9C%E6%AC%A2%E8%BF%99%E4%B8%AA%E9%A1%B9%E7%9B%AE%EF%BC%9F-%E5%9C%A8%20GitHub%20Sponsors%20%E6%94%AF%E6%8C%81%E6%88%91%20%E2%86%92-ea4aaa?style=for-the-badge&labelColor=3b1d2e&logo=githubsponsors&logoColor=white" alt="在 GitHub Sponsors 支持我" height="80"></a><br><br>
<a href="https://afdian.com/a/katsurama"><img src="https://img.shields.io/badge/%E2%98%95%20%E5%96%9C%E6%AC%A2%E8%BF%99%E4%B8%AA%E9%A1%B9%E7%9B%AE%EF%BC%9F-%E5%9C%A8%E7%88%B1%E5%8F%91%E7%94%B5%E6%94%AF%E6%8C%81%E6%88%91%20%E2%86%92-946ce6?style=for-the-badge&labelColor=2d2640" alt="在爱发电支持我" height="80"></a><br><br>
或者用微信扫码赞赏
<br>
<img src="docs/images/wechat-reward.jpg" alt="微信赞赏码" width="300"><br><br>
<sub>这是移植版，原项目作者是 <a href="https://github.com/MrTangLuyao">LouieTang</a>，也欢迎支持原作者</sub>
<br><br>
</td></tr></table>
</div>

---

### 💖 赞助者

**特别鸣谢**：虚位以待

**感谢名单**：虚位以待，成为第一位支持者 ☕

## 📄 致谢与许可

- Win 版 BTR Desktop（接到客户端播放器上的代码和设置界面）：[MrTangLuyao/Bilibili-thread-ripper-desktop](https://github.com/MrTangLuyao/Bilibili-thread-ripper-desktop)，作者 LouieTang，MIT 许可证；图标同样来自原项目
- 源项目（下载内核、兼容模式和直播加速模块）：[MrTangLuyao/Bilibili-thread-ripper](https://github.com/MrTangLuyao/Bilibili-thread-ripper)（网页版油猴脚本），版权归 Bilibili-thread-ripper contributors，MIT 许可证，全文见 [desktop/LICENSE-Bilibili-thread-ripper](desktop/LICENSE-Bilibili-thread-ripper)
- `btr_mac.py` 的 ASAR 读写和注入方式移植自原仓库的 `tools/asar.cjs` 与 `tools/client-package.cjs`

本仓库同样以 [MIT 开源协议](LICENSE) 发布。
