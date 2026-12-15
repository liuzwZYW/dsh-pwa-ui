# dsh-pwa-ui

[中文](README.md) | English

A DeepSeek Harness (`dsh`) web plugin that gives the installed web app a
native-feeling window title bar through the
[Window Controls Overlay](https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/how-to/window-controls-overlay)
API.

It never draws a second title bar. Since DSH **0.3** the shell ships a Windows
titlebar mode: once `html` carries `data-windows-titlebar`, it keeps a caption
strip above every column, makes it draggable, folds the collapsed sidebar into
it, lifts dialogs and floating panels below it and rounds the content card —
but the caption height (`--dsh-windows-titlebar-height`) is something only a
desktop shell knows; a browser cannot measure it. This plugin supplies that
height and lets the manifest opt into the overlay, so the browser hands the
title bar back to the app.

![An installed app window whose top strip is the window caption](assets/screenshot-1.png)

*The screenshot shows the 0.2 layout; the 0.3 strip and rounded content card are
described under "Titlebar mode".*

## Install

```sh
dsh plugin --profile web add @liuzw/dsh-pwa-ui
```

Requires DSH **0.3.0-rc.1 or newer**. Restart `dsh web` (the manifest route is
claimed at boot), then install the UI as an app from Edge or Chrome: address bar
→ **Install**. The installed window uses its own top strip as the caption.

You can preview it without installing: Microsoft Edge DevTools → **Application →
Window Controls Overlay** emulates `env(titlebar-area-height)`, and the plugin
activates the titlebar mode there too.

## What it does

| Half | File | Responsibility |
| --- | --- | --- |
| Host | `index.js` | Claims the exact route `/manifest.webmanifest` and answers with the shipped manifest plus `display_override: ["window-controls-overlay"]` first; every other field (`name`, `short_name`, `start_url`, `scope`, `display`, `icons`) is passed through from `@deepseek-ai/dsh-web-frontend/dist/manifest.webmanifest`, with a built-in copy only as a fallback. The route declares `auth: "anonymous"`: routes default to required auth since 0.2.2, and a manifest is public like the static file it replaced. |
| Browser | `client.js` | While an overlay actually exists, sets `data-windows-titlebar` on `<html>`, publishes `--dsh-windows-titlebar-height` from `env(titlebar-area-height)`, restores the drag rules and adopts the page's existing `<meta name="theme-color">`, re-asserting the caption fill after theme or style changes (restoring the presenter's value when the overlay goes away); removes every trace on disposal. |

### Titlebar mode

The browser half does no layout — the layout is DSH 0.3's own. `.frame` pads
its top by `--dsh-windows-titlebar-height` and paints that strip in the sidebar
fill, the strip itself drags, the collapsed-sidebar toggle and "new session"
float inside it, modal masks and floating panels step below it through
`--dsh-frame-overlay-top` / `--dsh-dockkit-float-top`, and the content card gets
a 16px top-left corner. The plugin adds only two things:

- **Height**: `env(titlebar-area-height)` measures the strip the browser
  reserves and writes it into `--dsh-windows-titlebar-height`; it re-measures on
  `geometrychange` and window resize, and leaves the mode (plain layout) when
  the environment drops to zero, as it does in fullscreen.
- **Dragging**: the shell's `-webkit-app-region` gate is macOS-only, so
  `[data-window-drag]` rows (the session header, for one) become drag handles
  again, while the shell's own `no-drag` list is applied to their interactive
  descendants (`button`, `a`, `[tabindex]`, `[role=tab]`, floating grips, …)
  and to `[data-window-drag-exclude]` subtrees, keeping the controls clickable.

The marker is written before React mounts, so `AppFrame`'s first render already
sees it, and no CSS-module hash class names are involved.

## Requirements

- The **web** profile (`dsh web`) on DSH **0.3.0-rc.1+**.
- A browser with Window Controls Overlay support and the app actually installed:
  Edge or Chrome on Windows/macOS. In a plain browser tab
  `env(titlebar-area-height)` resolves to `0px`, so the plugin writes nothing,
  reserves nothing and changes no layout.

## Notes and known coupling

- No dependencies, no build step: the package is plain ES modules, installable
  from npm or straight from the repository.
- **The caption chrome backdrop**: the browser paints the backdrop behind the
  caption buttons from `theme_color`. The plugin aligns it with the app's own
  caption fill (`--dsw-specific-sidebar-fill`: `#f9fafb` light, `#1b1b1c`
  dark) — the manifest declares the light default, and since DSH 0.3's theme
  presenter re-writes `<meta name="theme-color">` to the page background
  (white), the plugin adopts that meta and re-asserts the caption fill after
  every theme or stylesheet change — so the strip is one colour. On refresh the browser occasionally paints
  its own backdrop behind the caption buttons before the app repaints, which
  shows as a brief colour mismatch in the top-right corner. That is exactly what
  the [`::window-controls-overlay`](https://github.com/WICG/window-controls-overlay/issues/67)
  proposal addresses; the plugin already ships
  `::window-controls-overlay { background: transparent }` (two separate rules so
  an unsupported form cannot invalidate the other). The proposal is not
  implemented, so browsers drop them as unknown selectors today, and they will
  take effect automatically once it lands. Until then `theme_color` decides
  that backdrop, and the plugin already aligns it with the caption fill.
- The plugin targets a small set of frontend hooks: the
  `html[data-windows-titlebar]` mode, `--dsh-windows-titlebar-height`,
  `data-window-drag` and the `env(titlebar-area-height)` overlay signal. A
  frontend redesign that touches those conventions needs a compatibility pass.
- macOS works through the same variables, but it has not been verified on a real
  macOS window.

## License

MIT
