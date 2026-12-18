# Changelog

## 2.0.5

- 修复 2.0.4 之后主界面顶部无法拖动窗口：2.0.4 按 shell 的 macOS 规则给所有
  `body` 子元素加 `no-drag`，但 app-region 命中是几何区域、不看 `pointer-events`
  和堆叠顺序，像会话管理的 overlay 根节点（`#dsh-session-manager-overlay-root`，
  常驻全屏 `pointer-events:none`）、侧栏宿主、图标 sprite 这类没有可点击盒子的
  宿主也会把整条拖拽标题栏扣掉。现在只有真正能接收点击的盒子参与 `no-drag`：
  拥有自身点击盒子的 `body` 子元素仍由 CSS 扣除；`pointer-events:none`、
  `display:contents`、隐藏或零尺寸的宿主跳过自身，由客户端用 MutationObserver
  追踪并给其中可命中的后代标记 `no-drag`，弹窗、菜单等浮层仍可点击。

## 2.0.4

- 修复设置弹窗等覆盖层（modal、菜单、浮层）的按钮点不动：弹窗右上角的
  “打开配置文件”和关闭按钮正好盖在底层拖拽行（插件管理页头 `pageHead`、
  会话 header 等 `data-window-drag`）上方，而 app-region 命中是几何区域、
  不看堆叠顺序，底层拖拽框仍把点击吞成窗口拖动，窗口较小（弹窗垂直居中后
  上移）时才会压到按钮，最大化后弹窗下移便“恢复”。现按 shell 的 macOS
  规则（ui-web base.css）补上 `body>:not(#root)` 与
  `body>[data-document-portal]>*` 的 `no-drag` 减法，让挂在 #root 之外的
  覆盖层从拖拽区域中扣除。

## 2.0.3

- 修复 2.0.0 起标题栏周边按钮点不动：恢复拖拽把手时，`no-drag` 规则漏了后代
  组合符（`[data-window-drag]:is(...)` 只匹配行元素本身），也没有处理 shell 的
  `[data-window-drag-exclude]` 排除标记，导致会话 header 操作按钮、右侧面板
  标签条（dockkit strip）里的下载/更多/折叠等按钮全部落在拖拽区里、收不到点击。
  现在按 shell 的 macOS 规则把 `[data-window-drag]` / `[data-window-drag-controls]`
  的交互后代、`[data-window-drag-exclude]` 子树与 `[data-window-drag-recall]`
  标为 `no-drag`，并在 `[inert]` 层级下取消拖拽。

## 2.0.2

- 2.0.1 的 theme-color 修复在真实窗口里没有效果：DSH 0.3 的主题 presenter
  自己持有一个 `meta[name="theme-color"]`，在每次主题应用和样式表安装后都把它
  重置为页面背景色（白色），而插件原先自建的 meta 在主题样式表尚未安装时就以
  空内容追加、并与 presenter 的 meta 互相竞争，浏览器最终取到白色。
  现在客户端改为接管 presenter 的那个 meta：等标题栏填色变量可用后写入，
  监听 head 的 meta 内容与样式变化、主题切换，每次被 presenter 改回后重新写回
  填色；overlay 失效或卸载时把 presenter 的值还原为页面背景色。

## 2.0.1

- The caption buttons' backdrop (painted by the browser) was white while the
  app's own caption strip is the sidebar fill (`--dsw-specific-sidebar-fill`,
  `#f9fafb` in light theme). The served manifest now declares
  `theme_color: "#f9fafb"` and the client keeps `<meta name="theme-color">` on
  the computed caption fill, updating it when the theme changes
  (`body[data-ds-dark-theme]`), so the strip is one colour edge to edge in
  both themes.

## 2.0.0

Adapted to DSH 0.3, which ships its own Windows titlebar mode.

- The client half now drives the shell instead of drawing the caption: it
  stamps `html[data-windows-titlebar]` and publishes the caption height from
  `env(titlebar-area-height)` as `--dsh-windows-titlebar-height`, which the
  shell's frame, sidebar toggle seat, modal masks and floating panels already
  read. Everything the plugin used to lay out by hand — the reserved strip,
  the toggle and "new session" seats, dialog clearance, the header insets, the
  sidebar brand row's negative margins — is now the shell's layout and was
  removed, along with every CSS-module hash hook (`_logoRow`, `_root`,
  `_collapsed`, `_headerBlank`, `_headerSessionless`, `_tabStrip`).
- The height is re-measured on `geometrychange` and window resize; fullscreen
  drops the environment to zero, which leaves the mode and restores plain
  layout.
- Host half: the manifest route declares `auth: "anonymous"` (routes default to
  required auth since 0.2.2) and the fallback manifest mirrors the 0.3 shipped
  one (`display: "standalone"`, PNG icons, `theme_color`).
- Requirements: `engines.dsh` and the `@deepseek-ai/dsh` peer now accept 0.3
  (`^0.3.0-rc.1`, `<0.4.0-0`); 0.2 is no longer supported.

## 1.0.2

- The caption band above the main column is draggable again on the sessionless
  and blank pages. The shell collapses the header row to no height there
  (`_headerBlank` sets `min-height: 0`, `_headerSessionless` drops the top
  padding) around an empty title row, so the row's drag box had no height and
  the band could not move the window. That collapsed state now takes the
  caption's height; the ordinary 76px header row is untouched.

## 1.0.1

Verification release for the npm Trusted Publisher. No functional change: the
tree is 1.0.0 plus this changelog and the version bump. Published by
`.github/workflows/publish.yml` through OIDC, with no token.

## 1.0.0

First release.

- Host half: `/manifest.webmanifest` is served with
  `display_override: ["window-controls-overlay"]` first, every other field of
  the shipped frontend manifest passed through, and an embedded copy as the
  fallback.
- Client half: the app's own `data-window-drag` rows (the sidebar brand row and
  the session header) become the overlay drag region, the app's controls stay
  clickable through the mirrored `no-drag` list, several restated paddings and
  the sidebar root's own `6px` box are cancelled on the brand row, and whichever
  surface owns the window's trailing edge is inset clear of the browser's
  caption chrome.
- `::window-controls-overlay { background: transparent }` ships as two
  independent rules for the still-open
  [WICG proposal](https://github.com/WICG/window-controls-overlay/issues/67);
  browsers drop them today and they take effect once one implements it.
