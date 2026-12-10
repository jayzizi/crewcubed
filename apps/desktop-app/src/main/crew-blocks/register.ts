// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Wires Crew Campus into the app: the Window menu item, the window, its channels, and the reads that
// keep its town current. Called once from index.ts (a marked line).

import { session as electronSession, nativeImage, powerMonitor, type BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import { blocksStrings } from '../../shared/crew-blocks/strings'
import type { Snapshot, WindowState } from '../../shared/crew-blocks/types'
import { IPC_EVENTS } from '../../shared/ipc-channels'
import { currentServer, getMainWindow, showMainWindow } from '../main-window'
import { shellLocale } from '../messages'
import { partitionFor } from '../server'
import { hubGet, latestDockState, onDockState, readAgents, readBoxes, resolveWorkspace, snapshotFrom, withMoods, type HubFetcher, type ListedAgent } from './data'
import { HandoffTracker, readOverview } from './handoffs'
import { CREW_BLOCKS_EVENTS, registerBlocksIpc } from './ipc'
import { allowPictures, cachedPicture, forgetPictures, keptAsIs, loadPicture, type Resizer } from './pictures'
import { overviewClock, townClock } from './schedule'
import { createBlocksWindow, windowStateOf } from './window'

let window: BrowserWindow | null = null
let windowOrigin: string | null = null
let snapshot: Snapshot | null = null
let listed: ListedAgent[] = []
let workspaceId: string | null = null
let pending = 0
let timer: ReturnType<typeof setTimeout> | null = null
let readingTown = false
let readingOverview = false
let tracker = new HandoffTracker()
let town = townClock()
let overview = overviewClock()

const resize: Resizer = (dataUrl, px) => {
    const image = nativeImage.createFromDataURL(dataUrl)
    if (image.isEmpty()) return keptAsIs(dataUrl)
    return image.resize({ width: px, height: px, quality: 'best' }).toDataURL()
}

function live(): BrowserWindow | null {
    return window && !window.isDestroyed() ? window : null
}

function state(): WindowState {
    const current = live()
    return current ? windowStateOf(current) : 'hidden'
}

const READ_TIMEOUT_MS = 15_000

function fetcherFor(origin: string): HubFetcher {
    const session = electronSession.fromPartition(partitionFor(origin))
    return (url, init) => session.fetch(url, { ...init, headers: { ...init.headers, 'user-agent': session.getUserAgent() }, signal: AbortSignal.timeout(READ_TIMEOUT_MS) })
}

// The snapshot as the window gets it: picture addresses swapped for the data: URLs already loaded,
// null until then; an agent whose picture failed is drawn as its buddy.
function forWindow(current: Snapshot | null): Snapshot | null {
    if (!current) return null
    return {
        ...current,
        pending,
        agents: current.agents.map((agent) => {
            const sized = agent.pictureUrl ? cachedPicture(agent.pictureUrl) : null
            return { ...agent, pictureUrl: sized?.card256 ?? null, pictureTile: sized?.tile128 ?? null, pictureKind: sized ? agent.pictureKind : 'buddy' }
        }),
    }
}

let pushQueued = false

// Several changes in one tick (moods, then pending, then pictures) go out as one message.
function push(): void {
    if (pushQueued || !live()) return
    pushQueued = true
    setImmediate(() => {
        pushQueued = false
        live()?.webContents.send(CREW_BLOCKS_EVENTS.snapshot, forWindow(snapshot))
    })
}

function pushWindowStatus(): void {
    live()?.webContents.send(CREW_BLOCKS_EVENTS.windowStatus, { state: state(), onBattery: powerMonitor.isOnBatteryPower() })
}

function withNote(note: Snapshot['note']): false {
    snapshot = snapshot && note === 'unreachable' ? { ...snapshot, note } : { workspaceId: workspaceId ?? '', boxes: [], agents: [], chief: { status: 'idle' }, pending: 0, fetchedAt: new Date().toISOString(), note }
    push()
    return false
}

async function loadPictures(origin: string): Promise<void> {
    const addresses = (snapshot?.agents ?? []).map((agent) => agent.pictureUrl).filter((url): url is string => !!url)
    allowPictures(addresses)
    const session = electronSession.fromPartition(partitionFor(origin))
    const missing = addresses.filter((address) => !cachedPicture(address))
    if (missing.length === 0) return
    // The session's cookies go only to the hub itself, never to another picture host.
    const fetchPicture = (url: string) => session.fetch(url, { credentials: new URL(url).origin === origin ? 'include' : 'omit', signal: AbortSignal.timeout(READ_TIMEOUT_MS) })
    await Promise.all(missing.map((address) => loadPicture(address, fetchPicture, resize)))
    push()
}

async function readTownOnce(): Promise<boolean> {
    const origin = currentServer()
    if (!origin) return withNote('signed-out')
    // The main window moved to another server: this window still holds the old one's session.
    if (origin !== windowOrigin) {
        live()?.close()
        return false
    }
    const fetcher = fetcherFor(origin)
    const dock = latestDockState()
    const workspaces = await hubGet(fetcher, origin, '/api/v1/workspaces', null)
    if (workspaces.status === 'signed-out') return withNote('signed-out')
    if (workspaces.status === 'failed') return withNote('unreachable')
    // No dock data (a reload, a page of its own): keep the workspace already shown if it's still listed.
    const id = resolveWorkspace(dock?.workspaceKey ?? workspaceId, workspaces.body)
    if (!id) return withNote('no-workspace')
    if (id !== workspaceId) {
        forgetPictures()
        tracker = new HandoffTracker()
        pending = 0
    }
    workspaceId = id
    const [boxes, agents] = await Promise.all([hubGet(fetcher, origin, '/api/v1/boxes', id), hubGet(fetcher, origin, '/api/v1/agents', id)])
    if (boxes.status === 'signed-out' || agents.status === 'signed-out') return withNote('signed-out')
    if (boxes.status !== 'ok' || agents.status !== 'ok') return withNote('unreachable')
    listed = readAgents(agents.body)
    snapshot = snapshotFrom(id, readBoxes(boxes.body), listed, dock, origin, pending)
    push()
    void loadPictures(origin)
    return true
}

async function readOverviewOnce(): Promise<boolean> {
    const origin = currentServer()
    if (!origin || origin !== windowOrigin || !workspaceId) return false
    const answer = await hubGet(fetcherFor(origin), origin, '/api/v1/agents/conversations', workspaceId)
    if (answer.status !== 'ok') return false
    const { rows, pending: waiting } = readOverview(answer.body)
    const handoffs = tracker.next(rows, new Set(listed.map((agent) => agent.id)), Date.now())
    if (waiting !== pending) {
        pending = waiting
        push()
    }
    if (handoffs.length > 0) live()?.webContents.send(CREW_BLOCKS_EVENTS.handoffs, handoffs)
    return true
}

async function readTown(): Promise<void> {
    if (readingTown || !live()) return
    readingTown = true
    town.started(Date.now())
    try {
        town.finished(await readTownOnce())
    } catch {
        town.finished(false)
    } finally {
        readingTown = false
        schedule()
    }
}

async function readConversations(): Promise<void> {
    if (readingOverview || !live() || !workspaceId) return
    readingOverview = true
    overview.started(Date.now())
    try {
        overview.finished(await readOverviewOnce())
    } catch {
        overview.finished(false)
    } finally {
        readingOverview = false
        schedule()
    }
}

function schedule(): void {
    if (timer) clearTimeout(timer)
    timer = null
    const now = Date.now()
    if (!live() || state() === 'hidden') return
    if (town.due(state(), now)) return void readTown()
    if (workspaceId && overview.due(state(), now)) return void readConversations()
    const wait = Math.min(town.msUntilDue(now), workspaceId ? overview.msUntilDue(now) : Number.POSITIVE_INFINITY)
    timer = setTimeout(schedule, Math.max(wait, 250))
}

function onWindowChange(): void {
    pushWindowStatus()
    if (state() === 'front' && town.mayTrigger('front', Date.now())) return void readTown()
    schedule()
}

function onDock(): void {
    if (!live()) return
    const dock = latestDockState()
    // Another workspace, or none: read the town again. Same workspace: only the moods change.
    if (!dock || (dock.workspaceKey && dock.workspaceKey !== workspaceId) || !snapshot) return void readTown()
    snapshot = withMoods(snapshot, listed, dock)
    push()
    if (overview.mayTrigger(state(), Date.now())) void readConversations()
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
    if (origin !== windowOrigin) forgetPictures()
    window = created
    windowOrigin = origin
    town = townClock()
    overview = overviewClock()
    // A new window starts from nothing: never another server's or an earlier session's town.
    snapshot = null
    listed = []
    workspaceId = null
    pending = 0
    tracker = new HandoffTracker()
    // Crew Campus never keeps the app alive on its own (Windows and Linux quit when the last window closes).
    const main = getMainWindow()
    const closeWithMain = () => live()?.close()
    main?.once('closed', closeWithMain)
    for (const event of ['show', 'restore', 'hide', 'minimize', 'focus', 'blur'] as const) created.on(event as 'show', onWindowChange)
    created.on('closed', () => {
        if (main && !main.isDestroyed()) main.removeListener('closed', closeWithMain)
        if (timer) clearTimeout(timer)
        timer = null
        if (window === created) window = null
    })
}

// Called while Rerun builds its menu: on any failure the menu simply has no Crew Campus item.
export function crewBlocksMenuItems(): MenuItemConstructorOptions[] {
    try {
        return [{ type: 'separator' }, { id: 'crew-blocks', label: blocksStrings(shellLocale()).menu, accelerator: 'CmdOrCtrl+Shift+B', click: openCrewBlocks }]
    } catch {
        return []
    }
}

let registered = false

// Called from Rerun's start(): a failure here must never stop the main window from opening.
export function registerCrewBlocks(): void {
    if (registered) return
    registered = true
    try {
        wire()
    } catch (error) {
        console.error('[crew-campus] not available:', error)
    }
}

function wire(): void {
    registerBlocksIpc(() => live()?.webContents ?? null, {
        snapshot: () => forWindow(snapshot),
        locale: () => shellLocale(),
        showMain: () => showMainWindow(),
        openAgent: (agentId) => {
            showMainWindow()
            getMainWindow()?.webContents.send(IPC_EVENTS.coworkerDockOpen, agentId)
        },
    })
    onDockState(onDock)
    powerMonitor.on('on-battery', pushWindowStatus)
    powerMonitor.on('on-ac', pushWindowStatus)
}
