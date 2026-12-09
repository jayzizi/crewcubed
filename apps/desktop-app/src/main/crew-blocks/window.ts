// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The Blocks window: one at a time, sandboxed, with its own preload, in the main window's session
// (only sessions prepared by prepareSession serve the rerun-shell:// pages). It never navigates.

import { app, BrowserWindow, shell } from 'electron'
import type { WindowState } from '../../shared/crew-blocks/types'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { prepareSession } from '../session'
import { partitionFor } from '../server'
import { LOCAL_ORIGIN } from '../url-policy'

const PRELOAD = join(import.meta.dirname, '../preload/crew-blocks.cjs')
const BOUNDS_FILE = () => join(app.getPath('userData'), 'crew-blocks-window.json')

type Bounds = { x?: number; y?: number; width: number; height: number }

function savedBounds(): Bounds {
    try {
        const raw = JSON.parse(readFileSync(BOUNDS_FILE(), 'utf8')) as Record<string, unknown>
        const n = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : undefined)
        const width = n(raw.width)
        const height = n(raw.height)
        if (width && height) return { x: n(raw.x), y: n(raw.y), width: Math.max(480, width), height: Math.max(360, height) }
    } catch {
        // No bounds saved yet.
    }
    return { width: 1100, height: 760 }
}

function saveBounds(window: BrowserWindow): void {
    try {
        writeFileSync(BOUNDS_FILE(), JSON.stringify(window.getNormalBounds()))
    } catch {
        // A read-only profile only loses the window's size.
    }
}

export function createBlocksWindow(origin: string, title: string): BrowserWindow {
    const partition = partitionFor(origin)
    prepareSession(partition, origin)
    const window = new BrowserWindow({
        ...savedBounds(),
        minWidth: 480,
        minHeight: 360,
        title,
        show: false,
        backgroundColor: '#00000000',
        webPreferences: { preload: PRELOAD, partition, sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false },
    })
    const contents = window.webContents
    contents.on('will-navigate', (event) => event.preventDefault())
    contents.setWindowOpenHandler(({ url }) => {
        if (/^https:\/\//.test(url)) void shell.openExternal(url)
        return { action: 'deny' }
    })
    window.on('close', () => saveBounds(window))
    window.once('ready-to-show', () => window.show())
    void window.loadURL(`${LOCAL_ORIGIN}/crew-blocks.html`)
    return window
}

export function windowStateOf(window: BrowserWindow): WindowState {
    if (!window.isVisible() || window.isMinimized()) return 'hidden'
    return window.isFocused() ? 'front' : 'behind'
}
