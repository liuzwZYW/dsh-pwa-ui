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
 * So this half does exactly two things, and only in a window that actually
 * owns a Window Controls Overlay:
 *   1. stamp `data-windows-titlebar` and publish the caption height measured
 *      from `env(titlebar-area-height)`;
 *   2. keep rows marked `data-window-drag` draggable and their interactive
 *      descendants clickable (the shell's own gate is macOS-only).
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
    const OVERLAY = typeof navigator === 'undefined' ? undefined : navigator.windowControlsOverlay

    /** Only the scope-specific additions; the band itself is the shell's. */
    const CSS = [
      /* Drag rows keep their role; the shell's own gate is macOS-only. */
      `html[${ACTIVE_ATTR}] [data-window-drag]{-webkit-app-region:drag;app-region:drag;}`,
      /* Controls inside a drag row must still receive clicks. */
      `html[${ACTIVE_ATTR}] [data-window-drag-recall],`,
      `html[${ACTIVE_ATTR}] [data-window-drag]:is(button,a,input,select,textarea,summary,[contenteditable="true"],[tabindex],[role="button"],[role="tab"],[role="tablist"],[role="menuitem"],[role="menu"],[role="dialog"],[role="listbox"],[role="option"],[role="switch"],[role="checkbox"],[role="radio"],[role="link"],[role="textbox"],header[data-dockkit-float-grip]>*){-webkit-app-region:no-drag;app-region:no-drag;}`,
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

          let frame
          const evaluate = () => {
            const height = probe.getBoundingClientRect().height
            if (height <= 0) {
              root.removeAttribute(ACTIVE_ATTR)
              root.style.removeProperty(HEIGHT_VAR)
              return
            }
            root.style.setProperty(HEIGHT_VAR, `${height}px`)
            root.setAttribute(ACTIVE_ATTR, '')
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
            OVERLAY?.removeEventListener('geometrychange', schedule)
            window.removeEventListener('resize', schedule)
            probe.remove()
            style.remove()
            root.removeAttribute(ACTIVE_ATTR)
            root.style.removeProperty(HEIGHT_VAR)
          }
        }, 'web-overlay-titlebar: window caption')
      },
    }
  },
})
