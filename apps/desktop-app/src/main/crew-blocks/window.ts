// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Crew Campus inside the main window: one sandboxed view with its own preload, in the main window's
// session (only sessions prepared by prepareSession serve the rerun-shell:// pages), laid over the
// chat area right of the Coworkers sidebar and below the title bar strip. It never navigates.
// Design: biz-in-a-box docs/egm/2026-12-10-crew-campus-in-main-window.md.

import { shell, WebContentsView, type BrowserWindow, type WebContents } from 'electron'
import type { WindowState } from '../../shared/crew-blocks/types'
import { join } from 'node:path'
import { shellPlatform } from '../identity'
import { TITLE_BAR_HEIGHT } from '../main-window'
import { prepareSession } from '../session'
import { partitionFor } from '../server'
import { LOCAL_ORIGIN } from '../url-policy'

const PRELOAD = join(import.meta.dirname, '../preload/crew-blocks.cjs')

// A world of our own: the page's scripts can neither see nor change what the probe reads.
const PROBE_WORLD = 1717

// Reads layout only: the right edge of the sidebar column, the parent of a visible `aside` that holds
// a `nav` and starts at the page's left edge (Rerun's SimpleSidebar). 0 when there is none.
export const SIDEBAR_PROBE = `(() => {
    for (const aside of document.querySelectorAll('aside')) {
        if (!aside.querySelector('nav')) continue
        const column = aside.parentElement || aside
        const box = column.getBoundingClientRect()
        if (box.width > 0 && box.height > 0 && box.left <= 1) return box.right
    }
    return 0
})()`

// The probe's answer in CSS pixels, made safe: a finite number from 0 to the page's width, else 0.
export function sidebarEdge(answer: unknown, pageWidth: number): number {
    return typeof answer === 'number' && Number.isFinite(answer) && answer > 0 && answer < pageWidth ? answer : 0
}

export type CampusBounds = { x: number; y: number; width: number; height: number }

// Where the view goes in the main window's content area, in window pixels.
export function campusBounds(content: { width: number; height: number }, sidebarCss: number, zoom: number, top: number): CampusBounds {
    const x = Math.min(Math.round(sidebarCss * zoom), Math.max(0, content.width - 1))
    return { x, y: top, width: Math.max(1, content.width - x), height: Math.max(1, content.height - top) }
}

export type CampusView = {
    readonly contents: WebContents
    readonly main: BrowserWindow
    shown: () => boolean
    show: () => void
    hide: () => void
    state: () => WindowState
    destroy: () => void
}

export function createCampusView(main: BrowserWindow, origin: string, onChange: () => void): CampusView {
    const partition = partitionFor(origin)
    prepareSession(partition, origin)
    const view = new WebContentsView({ webPreferences: { preload: PRELOAD, partition, sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false } })
    const contents = view.webContents
    contents.on('will-navigate', (event) => event.preventDefault())
    contents.setWindowOpenHandler(({ url }) => {
        if (/^https:\/\//.test(url)) void shell.openExternal(url)
        return { action: 'deny' }
    })
    void contents.loadURL(`${LOCAL_ORIGIN}/crew-blocks.html`)

    let shown = false
    let destroyed = false
    let placing = 0

    const top = () => (main.isFullScreen() ? 0 : TITLE_BAR_HEIGHT[shellPlatform()])

    async function place(): Promise<void> {
        if (!shown || destroyed || main.isDestroyed()) return
        const ticket = ++placing
        const host = main.webContents
        const [width, height] = main.getContentSize()
        const zoom = host.getZoomFactor()
        // Placed at once from the last edge, then corrected when the probe answers.
        let answer: unknown = 0
        try {
            answer = await host.executeJavaScriptInIsolatedWorld(PROBE_WORLD, [{ code: SIDEBAR_PROBE }])
        } catch {
            answer = 0
        }
        if (ticket !== placing || !shown || destroyed || main.isDestroyed()) return
        view.setBounds(campusBounds({ width, height }, sidebarEdge(answer, width / zoom), zoom, top()))
    }

    // Any click in the main page hides Crew Campus first; the click then does what it always does.
    const onInput = (_event: unknown, input: Electron.InputEvent) => {
        if (shown && input.type === 'mouseDown') hide()
    }
    const onLayout = () => void place()
    const onWindow = () => onChange()
    const layoutEvents = ['resize', 'enter-full-screen', 'leave-full-screen'] as const
    const windowEvents = ['show', 'hide', 'minimize', 'restore', 'focus', 'blur'] as const
    main.webContents.on('input-event', onInput)
    main.webContents.on('did-finish-load', onLayout)
    for (const name of layoutEvents) main.on(name as 'resize', onLayout)
    for (const name of windowEvents) main.on(name as 'show', onWindow)

    function show(): void {
        if (destroyed || main.isDestroyed()) return
        // Re-added each time, so it sits above any view added since (Rerun's in-app browser included).
        if (shown) main.contentView.removeChildView(view)
        main.contentView.addChildView(view)
        shown = true
        const [width, height] = main.getContentSize()
        view.setBounds(campusBounds({ width, height }, 0, 1, top()))
        void place()
        contents.focus()
        onChange()
    }

    function hide(): void {
        if (!shown || destroyed) return
        shown = false
        if (!main.isDestroyed()) {
            main.contentView.removeChildView(view)
            main.webContents.focus()
        }
        onChange()
    }

    function state(): WindowState {
        if (!shown || destroyed || main.isDestroyed() || !main.isVisible() || main.isMinimized()) return 'hidden'
        return main.isFocused() ? 'front' : 'behind'
    }

    function destroy(): void {
        if (destroyed) return
        const wasShown = shown
        shown = false
        destroyed = true
        if (!main.isDestroyed()) {
            main.webContents.off('input-event', onInput)
            main.webContents.off('did-finish-load', onLayout)
            for (const name of layoutEvents) main.off(name as 'resize', onLayout)
            for (const name of windowEvents) main.off(name as 'show', onWindow)
            if (wasShown) main.contentView.removeChildView(view)
        }
        if (!contents.isDestroyed()) contents.close()
    }

    return { contents, main, shown: () => shown && !destroyed, show, hide, state, destroy }
}
