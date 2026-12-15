# dsh-pwa-ui

中文 | [English](README.en.md)

DeepSeek Harness（`dsh`）Web 插件：让**已安装**的 Web 应用拥有原生观感的窗口标题栏，基于
[Window Controls Overlay](https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/how-to/window-controls-overlay)
API。

它不另画一条标题栏。DSH **0.3** 起自带「Windows 标题栏模式」：只要 `html` 上有
`data-windows-titlebar`，顶部就留出一条标题条、可拖动、折叠侧边栏收进条内、弹窗与浮动面板自动让到下方、内容卡片圆角化——但标题条的高度（`--dsh-windows-titlebar-height`）只有桌面壳知道，浏览器无从测量。本插件补上这个高度，并让清单声明 overlay 入口，于是浏览器把窗口标题栏交给应用自己画。

![已安装应用的窗口：顶部条带就是窗口标题栏](assets/screenshot-1.png)

*截图为 0.2 布局；0.3 的条带与圆角内容卡片见下文「标题栏模式」。*

## 安装

```sh
dsh plugin --profile web add @liuzw/dsh-pwa-ui
```

要求 DSH **0.3.0-rc.1 及以上**。重启 `dsh web`（清单路由在启动时接管），然后在 Edge 或 Chrome 里把界面安装成应用：地址栏 → **安装**。应用窗口打开后，它的顶部条带就是标题栏。

不想安装也可以先看效果：Microsoft Edge DevTools → **应用程序 → 窗口控件叠加**（Window Controls Overlay）会把 `env(titlebar-area-height)` 模拟出来，插件同样会激活标题栏模式。

## 做了什么

| 半身 | 文件 | 职责 |
| --- | --- | --- |
| 主机 | `index.js` | 接管精确路由 `/manifest.webmanifest`，在自带的 manifest 之上把 `display_override: ["window-controls-overlay"]` 放在首位返回；其余字段（`name`、`short_name`、`start_url`、`scope`、`display`、`icons`）原样透传 `@deepseek-ai/dsh-web-frontend/dist/manifest.webmanifest`，只有读不到时才用内置副本兜底。路由声明 `auth: "anonymous"`：从 0.2.2 起路由默认要求认证，而清单与它取代的静态文件一样是公开的。 |
| 浏览器 | `client.js` | overlay 真正存在时在 `<html>` 上打 `data-windows-titlebar` 并把 `--dsh-windows-titlebar-height` 设成 `env(titlebar-area-height)`，同时补上拖拽规则，并接管页面既有的 `<meta name="theme-color">`，在主题或样式变化后持续把标题栏填色写回（退出 overlay 时还原）；卸载时全部回收。 |

### 标题栏模式

浏览器半身不做布局，布局是 DSH 0.3 自带的：`.frame` 顶部按 `--dsh-windows-titlebar-height` 留出条带并把它画成侧边栏底色，条带本身可拖动，折叠侧边栏的开关与「新会话」按钮浮在条带里，模态遮罩、浮动面板按 `--dsh-frame-overlay-top` / `--dsh-dockkit-float-top` 让位，内容区左上角切出 16px 圆角。插件只补两件事：

- **高度**：`env(titlebar-area-height)` 量出浏览器实际占用的条带，写进 `--dsh-windows-titlebar-height`；`geometrychange` 与窗口缩放会重测，全屏（环境值归零）时自动退出该模式，回到普通布局。
- **拖动**：shell 的 `-webkit-app-region` 规则只对 macOS 生效，这里把 `[data-window-drag]`（会话 header 等）恢复成拖拽把手，并按 shell 同一份名单把其中的后代控件（`button`、`a`、`[tabindex]`、`[role=tab]`、浮动手柄等）以及 `[data-window-drag-exclude]` 子树标成 `no-drag`，保证按钮可点。

标记在 React 挂载之前写入，所以 `AppFrame` 第一次渲染就已经看到它；不依赖任何 CSS-module 哈希类名。

## 要求

- DSH **0.3.0-rc.1+** 的 **web** profile（`dsh web`）。
- 支持 Window Controls Overlay 的浏览器并已安装该应用：Windows/macOS 上的 Edge 或 Chrome。必须是安装后的应用——普通浏览器标签页里 `env(titlebar-area-height)` 解析为 `0px`，插件不写任何标记、不预留空间、布局完全不变。

## 说明与已知耦合

- 零依赖、无构建步骤：包内就是原生 ES 模块，可从 npm 或直接从仓库安装。
- **标题栏 chrome 的背景**：浏览器用 `theme_color` 画窗口控制按钮背后的底色。插件已经把它对齐到应用自己标题条的填色（`--dsw-specific-sidebar-fill`：浅色 `#f9fafb`、深色 `#1b1b1c`）——清单里声明浅色默认值；DSH 0.3 的主题 presenter 会把页面背景色（白色）写进它自己的 `<meta name="theme-color">`，插件接管这个 meta，在主题切换与样式重装后把它重新对齐到标题栏填色——所以整条标题栏颜色一致。刷新时浏览器偶尔先画它自己那层，再被应用重绘覆盖，右上角仍可能出现一瞬色差；这正是
  [`::window-controls-overlay`](https://github.com/WICG/window-controls-overlay/issues/67)
  提案要解决的问题；插件已写入 `::window-controls-overlay { background: transparent }`
  （两种写法各为一条独立规则，避免未支持的形式连带作废另一条）——该提案尚未实现，当前浏览器会把它们当未知选择器丢弃，等它落地后即自动生效、无需再改插件。在那之前，这层背景由 `theme_color` 决定，插件已经把它对齐到标题栏填色。
- 插件对准的是前端自带的一小组钩子：`html[data-windows-titlebar]` 模式、`--dsh-windows-titlebar-height` 变量、`data-window-drag` 标记，以及 overlay 检测所用的 `env(titlebar-area-height)`。前端改版若动了这套约定，需要跟着复核。
- macOS 上同样可用（该模式按变量做前导让位），但没有在真实 macOS 窗口上验证。

## 许可

MIT
