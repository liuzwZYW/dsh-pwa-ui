/**
 * Client half of the Window Controls Overlay bundle.
 *
 * DSH 0.3 already knows how to be a Windows titlebar app: once the document
 * carries `html[data-windows-titlebar]`, AppFrame keeps the top strip free for
 * the caption, makes it draggable, folds the collapsed sidebar into it, lifts
 * dialogs and floating panels below it and rounds the content card. The shell
 * only reads the caption height from `--dsh-windows-titlebar-height`, which a
 * browser cannot know and a desktop shell supplies.
 *
 * So this half does exactly three things, and only in a window that actually
 * owns a Window Controls Overlay:
 *   1. stamp `data-windows-titlebar` and publish the caption height measured
 *      from `env(titlebar-area-height)`;
 *   2. keep rows marked `data-window-drag` draggable and their interactive
 *      descendants clickable, and mirror the shell's macOS body-portal
 *      subtraction so a portalled surface (modal, menu, popover) opened over
 *      a drag row still receives the clicks on its own box (the shell's own
 *      gate is macOS-only). Only hit-testable boxes are subtracted: a
 *      pointer-events:none host or display:contents wrapper has no box of
 *      its own and must not punch a hole through the drag strip;
 *   3. keep the document's `<meta name="theme-color">` (owned by the shell's
 *      theme presenter, which normally sets it to the page background) on the
 *      caption fill while the overlay is active, so the browser paints the
 *      caption buttons' backdrop in the same colour as the app's caption band.
 *
 * The theme presenter sets its meta to the body background (white), not the
 * caption fill, and refreshes it whenever a stylesheet is installed or the
 * theme changes. So we adopt that one meta element and re-assert the caption
 * fill on every change; when the presenter has not mounted its meta yet we
 * create our own fallback and hand over once theirs appears. The fill is read
 * from a probe carrying `background: var(--dsw-specific-sidebar-fill)`, which
 * only resolves after the theme stylesheet is installed — so the assertion
 * keeps retrying until a colour is actually there, and re-reads it on every
 * theme/style change.
 *
 * Everything else — frame padding, card radius, the sidebar toggle seat,
 * dialog clearance — is the shell's layout. In a plain tab, and on browsers
 * without the overlay, the module stays inert and removes every trace.
 * @module @liuzw/dsh-pwa-ui/client
 */
window.__ModuleLoader__.load({
  id: '@liuzw/dsh-pwa-ui',
  factory() {
    /** Marker that switches on the shell's Windows titlebar layout. */
    const ACTIVE_ATTR = 'data-windows-titlebar'
    /** Caption height the shell's frame and floating layers read. */
    const HEIGHT_VAR = '--dsh-windows-titlebar-height'
    /** Fill the shell paints behind its caption and sidebar. */
    const CAPTION_FILL = 'var(--dsw-specific-sidebar-fill)'
    /** Marks the fallback meta this bundle created (the presenter's is unmarked). */
    const META_MARK = 'data-dsh-wco-meta'
    /** A body child with no clickable box of its own; the body rule skips it. */
    const DRAG_HOST_ATTR = 'data-dsh-wco-drag-host'
    /** A hit-testable descendant of such a host; it still subtracts itself. */
    const DRAG_SURFACE_ATTR = 'data-dsh-wco-drag-surface'
    const THEME_META_SELECTOR = 'meta[name="theme-color"]'
    const OVERLAY = typeof navigator === 'undefined' ? undefined : navigator.windowControlsOverlay

    /** Only the scope-specific additions; the band itself is the shell's. */
    const CSS = [
      /* Drag rows keep their role; the shell's own gate is macOS-only. */
      `html[${ACTIVE_ATTR}] [data-window-drag]{-webkit-app-region:drag;app-region:drag;}`,
      /* Controls inside a drag row must still receive clicks. Mirror the
         shell's macOS rules (ui-web base.css): excluded regions, the body
         recall flag and interactive descendants of every drag row. */
      `html[${ACTIVE_ATTR}] [data-window-drag-recall],`,
      `html[${ACTIVE_ATTR}] [data-window-drag-exclude],`,
      `html[${ACTIVE_ATTR}] [data-window-drag-exclude] *,`,
      /* A surface portalled beside #root (modal, menu, popover) is painted in
         front of the page, but app-region hit testing is geometry, not
         stacking: a drag row behind it would still swallow the click. The
         shell subtracts every body child on macOS (ui-web base.css); mirror it
         so dialogs opened over a drag header (the plugin manager's page head,
         the session header, a dockkit strip) stay clickable. But a body child
         that cannot take a click itself — pointer-events:none, display:
         contents, hidden or zero-sized — has no box to subtract, and its
         geometry is still its descendants' boxes: a persistent wrapper (the
         session manager's overlay root, a panel host, an icon sprite) would
         blank out the caption drag strip. Skip those hosts and subtract the
         hit-testable descendants the client marks instead. */
      `html[${ACTIVE_ATTR}] body>:not(#root):not([${DRAG_HOST_ATTR}]),`,
      `html[${ACTIVE_ATTR}] [${DRAG_SURFACE_ATTR}]{-webkit-app-region:no-drag;app-region:no-drag;}`,
      `html[${ACTIVE_ATTR}] :where([data-window-drag],[data-window-drag-controls]) :is(button,a,input,select,textarea,summary,[contenteditable="true"],[tabindex],[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"],[role="tooltip"],[role="button"],[role="link"],[role="tab"],[role="menuitem"],[role="menuitemcheckbox"],[role="menuitemradio"],[role="option"],[role="checkbox"],[role="radio"],[role="switch"],[role="slider"],[role="combobox"],[role="textbox"]),`,
      `html[${ACTIVE_ATTR}] header[data-dockkit-float-grip]>*{-webkit-app-region:no-drag;app-region:no-drag;}`,
      /* A drag row covered by an inert layer (an open modal) stops dragging. */
      `html[${ACTIVE_ATTR}] [inert],`,
      `html[${ACTIVE_ATTR}] [inert] *{-webkit-app-region:initial;app-region:initial;}`,
      /* Forward-compatible: the spec lets the caption region be painted, and a
         transparent backdrop keeps whatever the app draws there visible. */
      '::window-controls-overlay{background:transparent;}',
      'html::window-controls-overlay{background:transparent;}',
    ].join('')

    return {
      apply(ctx) {
        ctx.effect(() => {
          const root = document.documentElement
          const style = document.createElement('style')
          style.textContent = CSS
          document.head.append(style)
          /* A zero-height probe reads the caption height wherever the window
             owns the overlay; elsewhere the environment yields the 0 fallback. */
          const probe = document.createElement('div')
          probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:env(titlebar-area-height,0px);visibility:hidden;pointer-events:none;'
          ;(document.body ?? root).append(probe)
          /* Reads the shell's caption fill; needs the theme stylesheet to be
             installed before the computed background is anything but transparent. */
          const colorProbe = document.createElement('div')
          colorProbe.style.cssText = `position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;background:${CAPTION_FILL};`
          ;(document.body ?? root).append(colorProbe)

          /** A detached fallback meta we own, until the presenter's meta appears. */
          let ownMeta
          /** Whatever the presenter's meta held before we overwrote it. */
          let savedContent

          const readFill = () => {
            const fill = getComputedStyle(colorProbe).backgroundColor
            return fill === '' || fill === 'rgba(0, 0, 0, 0)' || fill === 'transparent' ? null : fill
          }
          const isActive = () => root.hasAttribute(ACTIVE_ATTR)

          /**
           * App-region hit testing subtracts rectangles and ignores stacking
           * and pointer-events. A body child that can take a click subtracts
           * its own box through CSS; one that cannot is a wrapper whose
           * hit-testable descendants must be subtracted instead, or its
           * transparent geometry would punch a hole through the drag strip.
           */
          const isHitTarget = (el) => {
            const style = getComputedStyle(el)
            if (
              style.display === 'none' ||
              style.display === 'contents' ||
              style.visibility !== 'visible' ||
              style.pointerEvents === 'none'
            ) {
              return false
            }
            const rect = el.getBoundingClientRect()
            return rect.width > 0 && rect.height > 0
          }
          const dragHosts = new Set()
          const dragSurfaces = new Set()
          const clearDragMarks = () => {
            for (const el of dragHosts) el.removeAttribute(DRAG_HOST_ATTR)
            for (const el of dragSurfaces) el.removeAttribute(DRAG_SURFACE_ATTR)
            dragHosts.clear()
            dragSurfaces.clear()
          }
          const syncDragSurfaces = () => {
            clearDragMarks()
            if (!isActive() || document.body === null) return
            for (const child of document.body.children) {
              if (child.id === 'root' || isHitTarget(child)) continue
              dragHosts.add(child)
              child.setAttribute(DRAG_HOST_ATTR, '')
              const stack = Array.from(child.children)
              while (stack.length > 0) {
                const node = stack.pop()
                if (isHitTarget(node)) {
                  dragSurfaces.add(node)
                  node.setAttribute(DRAG_SURFACE_ATTR, '')
                } else {
                  for (const inner of node.children) stack.push(inner)
                }
              }
            }
          }
          let dragFrame
          const scheduleDragSync = () => {
            if (dragFrame !== undefined) return
            dragFrame = requestAnimationFrame(() => {
              dragFrame = undefined
              syncDragSurfaces()
            })
          }
          const dragObserver = new MutationObserver((records) => {
            if (!isActive()) return
            for (const record of records) {
              const target = record.target
              if (target === document.body) {
                scheduleDragSync()
                return
              }
              if (target.nodeType !== Node.ELEMENT_NODE) continue
              if (target.parentNode === document.body) {
                scheduleDragSync()
                return
              }
              for (const host of dragHosts) {
                if (host.contains(target)) {
                  scheduleDragSync()
                  return
                }
              }
            }
          })
          dragObserver.observe(document.body ?? root, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['style', 'class', 'hidden'],
          })

          /**
           * The meta to assert on: the presenter's own element (first unmarked
           * theme-color meta in head) if it exists, otherwise our fallback.
           */
          const targetMeta = () => {
            const metas = document.head.querySelectorAll(THEME_META_SELECTOR)
            const presenter = Array.from(metas).find((m) => !m.hasAttribute(META_MARK))
            if (presenter !== undefined) {
              if (ownMeta !== undefined) {
                ownMeta.remove()
                ownMeta = undefined
              }
              return presenter
            }
            if (ownMeta === undefined || !ownMeta.isConnected) {
              ownMeta = document.createElement('meta')
              ownMeta.name = 'theme-color'
              ownMeta.setAttribute(META_MARK, '')
              document.head.append(ownMeta)
            }
            return ownMeta
          }

          /** Keep the caption fill on the theme-color meta while the overlay is active. */
          const assertThemeColor = () => {
            if (!isActive()) return
            const fill = readFill()
            if (fill === null) return
            const meta = targetMeta()
            if (!meta.hasAttribute(META_MARK) && savedContent === undefined) savedContent = meta.content
            if (meta.content !== fill) meta.content = fill
          }

          /** Hand the presenter's meta back its own value when the overlay is off. */
          const releaseThemeColor = () => {
            if (ownMeta !== undefined) {
              ownMeta.remove()
              ownMeta = undefined
            }
            if (savedContent !== undefined) {
              const metas = document.head.querySelectorAll(THEME_META_SELECTOR)
              const presenter = Array.from(metas).find((m) => !m.hasAttribute(META_MARK))
              if (presenter !== undefined) {
                presenter.content = getComputedStyle(document.body).backgroundColor
              }
              savedContent = undefined
            }
          }

          /* The presenter writes the body background into its meta on theme
             changes and style installs; re-assert right after every such write.
             Also catches our fallback being replaced by the presenter's meta. */
          let assertQueued = false
          const queueAssert = () => {
            if (assertQueued) return
            assertQueued = true
            queueMicrotask(() => {
              assertQueued = false
              if (isActive()) assertThemeColor()
              else releaseThemeColor()
            })
          }
          const headObserver = new MutationObserver(queueAssert)
          headObserver.observe(document.head, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['content', META_MARK],
          })
          const themeObserver = new MutationObserver(queueAssert)
          themeObserver.observe(document.body ?? root, { attributes: true, attributeFilter: ['data-ds-dark-theme', 'style'] })
          themeObserver.observe(root, { attributes: true, attributeFilter: ['data-platform', 'style'] })

          /* The theme stylesheet may install after our first pass; retry until
             the probe yields a colour, then rely on the observers above. */
          let retryTimer
          let retries = 0
          const retryThemeColor = () => {
            if (!isActive() || readFill() !== null || retries >= 40) return
            retries += 1
            retryTimer = setTimeout(() => {
              retryTimer = undefined
              if (isActive()) {
                assertThemeColor()
                retryThemeColor()
              }
            }, 100)
          }

          let frame
          const evaluate = () => {
            const height = probe.getBoundingClientRect().height
            if (height <= 0) {
              releaseThemeColor()
              root.removeAttribute(ACTIVE_ATTR)
              root.style.removeProperty(HEIGHT_VAR)
              syncDragSurfaces()
              return
            }
            root.style.setProperty(HEIGHT_VAR, `${height}px`)
            root.setAttribute(ACTIVE_ATTR, '')
            syncDragSurfaces()
            retries = 0
            assertThemeColor()
            retryThemeColor()
          }
          const schedule = () => {
            if (frame !== undefined) return
            frame = requestAnimationFrame(() => {
              frame = undefined
              evaluate()
            })
          }

          /* Set before React mounts, so the frame's first render already sees
             the mode; later geometry changes only re-measure the band. */
          evaluate()
          OVERLAY?.addEventListener('geometrychange', schedule)
          window.addEventListener('resize', schedule)

          return () => {
            if (frame !== undefined) cancelAnimationFrame(frame)
            if (dragFrame !== undefined) cancelAnimationFrame(dragFrame)
            if (retryTimer !== undefined) clearTimeout(retryTimer)
            OVERLAY?.removeEventListener('geometrychange', schedule)
            window.removeEventListener('resize', schedule)
            headObserver.disconnect()
            themeObserver.disconnect()
            dragObserver.disconnect()
            clearDragMarks()
            releaseThemeColor()
            probe.remove()
            colorProbe.remove()
            style.remove()
            root.removeAttribute(ACTIVE_ATTR)
            root.style.removeProperty(HEIGHT_VAR)
          }
        }, 'web-overlay-titlebar: window caption')
      },
    }
  },
})
