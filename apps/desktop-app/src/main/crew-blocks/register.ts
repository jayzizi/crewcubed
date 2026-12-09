// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Wires Blocks into the app: the Window menu item, the window, its channels, and the reads that
// keep its town current. Called once from index.ts (a marked line).

import { session as electronSession, type BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import { blocksStrings } from '../../shared/crew-blocks/strings'
import type { Snapshot } from '../../shared/crew-blocks/types'
import { IPC_EVENTS } from '../../shared/ipc-channels'
import { currentServer, getMainWindow, showMainWindow } from '../main-window'
import { shellLocale } from '../messages'
import { partitionFor } from '../server'
import { hubGet, latestDockState, onDockState, readAgents, readBoxes, resolveWorkspace, snapshotFrom, withMoods, type HubFetcher, type ListedAgent } from './data'
import { CREW_BLOCKS_EVENTS, registerBlocksIpc } from './ipc'
import { allowPictures, cachedPicture, forgetPictures, loadPicture } from './pictures'
import { createBlocksWindow } from './window'

// The hub's agent list does housekeeping on each read: it is read when the window opens, when the
// workspace changes, and once a minute while the window is visible. Without dock data (spike S1
// failed, or the main window publishes none) moods come from the list, read every 30 s.
const LIST_EVERY_MS = 60_000
const LIST_EVERY_WITHOUT_DOCK_MS = 30_000

let window: BrowserWindow | null = null
let windowOrigin: string | null = null
let snapshot: Snapshot | null = null
let listed: ListedAgent[] = []
let workspaceId: string | null = null
let timer: ReturnType<typeof setTimeout> | null = null
let reading = false

function live(): BrowserWindow | null {
    return window && !window.isDestroyed() ? window : null
}

function fetcherFor(origin: string): HubFetcher {
    const session = electronSession.fromPartition(partitionFor(origin))
    return (url, init) => session.fetch(url, { ...init, headers: { ...init.headers, 'user-agent': session.getUserAgent() } })
}

// The snapshot as the window gets it: picture addresses swapped for the data: URLs already loaded,
// null until then.
function forWindow(current: Snapshot | null): Snapshot | null {
    if (!current) return null
    return { ...current, agents: current.agents.map((agent) => ({ ...agent, pictureUrl: agent.pictureUrl ? cachedPicture(agent.pictureUrl) : null })) }
}

function push(): void {
    live()?.webContents.send(CREW_BLOCKS_EVENTS.snapshot, forWindow(snapshot))
}

function withNote(note: Snapshot['note']): void {
    snapshot = snapshot && note === 'unreachable' ? { ...snapshot, note } : { workspaceId: workspaceId ?? '', boxes: [], agents: [], chief: { status: 'idle' }, fetchedAt: new Date().toISOString(), note }
    push()
}

async function loadPictures(origin: string): Promise<void> {
    const addresses = (snapshot?.agents ?? []).map((agent) => agent.pictureUrl).filter((url): url is string => !!url)
    allowPictures(addresses)
    const session = electronSession.fromPartition(partitionFor(origin))
    const missing = addresses.filter((address) => !cachedPicture(address))
    if (missing.length === 0) return
    await Promise.all(missing.map((address) => loadPicture(address, (url) => session.fetch(url, { credentials: 'include' }))))
    push()
}

async function read(): Promise<void> {
    if (reading || !live()) return
    reading = true
    try {
        const origin = currentServer()
        if (!origin) return withNote('signed-out')
        // The main window moved to another server: this window still holds the old one's session.
        if (origin !== windowOrigin) return void live()?.close()
        const fetcher = fetcherFor(origin)
        const dock = latestDockState()
        const workspaces = await hubGet(fetcher, origin, '/api/v1/workspaces', null)
        if (workspaces.status === 'signed-out') return withNote('signed-out')
        if (workspaces.status === 'failed') return withNote('unreachable')
        // No dock data (a reload, a page of its own): keep the workspace already shown if it's still listed.
        const id = resolveWorkspace(dock?.workspaceKey ?? workspaceId, workspaces.body)
        if (!id) return withNote('no-workspace')
        if (id !== workspaceId) forgetPictures()
        workspaceId = id
        const [boxes, agents] = await Promise.all([hubGet(fetcher, origin, '/api/v1/boxes', id), hubGet(fetcher, origin, '/api/v1/agents', id)])
        if (boxes.status === 'signed-out' || agents.status === 'signed-out') return withNote('signed-out')
        if (boxes.status !== 'ok' || agents.status !== 'ok') return withNote('unreachable')
        listed = readAgents(agents.body)
        snapshot = snapshotFrom(id, readBoxes(boxes.body), listed, dock, origin)
        push()
        void loadPictures(origin)
    } finally {
        reading = false
        schedule()
    }
}

function schedule(): void {
    if (timer) clearTimeout(timer)
    timer = null
    const current = live()
    if (!current) return
    if (!current.isVisible() || current.isMinimized()) return
    timer = setTimeout(() => void read(), latestDockState() ? LIST_EVERY_MS : LIST_EVERY_WITHOUT_DOCK_MS)
}

function onDock(): void {
    if (!live()) return
    const dock = latestDockState()
    // Another workspace, or none: read again. Same workspace: only the moods change, no request.
    if (!dock || (dock.workspaceKey && dock.workspaceKey !== workspaceId) || !snapshot) return void read()
    snapshot = withMoods(snapshot, listed, dock)
    push()
}

export function openCrewBlocks(): void {
    const existing = live()
    if (existing) {
        if (existing.isMinimized()) existing.restore()
        existing.show()
        existing.focus()
        return
    }
    const origin = currentServer()
    if (!origin) return
    const strings = blocksStrings(shellLocale())
    const created = createBlocksWindow(origin, strings.title)
    window = created
    windowOrigin = origin
    created.on('show', () => void read())
    created.on('restore', () => void read())
    created.on('hide', schedule)
    created.on('minimize', schedule)
    created.on('closed', () => {
        if (timer) clearTimeout(timer)
        timer = null
        if (window === created) window = null
    })
}

export function crewBlocksMenuItems(): MenuItemConstructorOptions[] {
    return [{ type: 'separator' }, { id: 'crew-blocks', label: blocksStrings(shellLocale()).menu, accelerator: 'CmdOrCtrl+Shift+B', click: openCrewBlocks }]
}

let registered = false

export function registerCrewBlocks(): void {
    if (registered) return
    registered = true
    registerBlocksIpc(() => live()?.webContents ?? null, {
        snapshot: () => forWindow(snapshot),
        locale: () => shellLocale(),
        openAgent: (agentId) => {
            showMainWindow()
            getMainWindow()?.webContents.send(IPC_EVENTS.coworkerDockOpen, agentId)
        },
    })
    onDockState(onDock)
}
