// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The town, worked out from what the hub sent and a saved layout. Pure: no Electron, no requests.
// A saved layout only changes where things are drawn. An agent shown in another building keeps its
// own Box, rules, files and tools.

import { CHIEF_ID, HQ_KEY, type Building, type Occupant, type SavedLayout, type Snapshot, type SnapshotAgent, type Town } from './types'

// The layout format this build reads. A layout that asks for a newer reader is drawn as the default
// town, read-only.
export const READER_VERSION = 1
const GRID_LIMIT = 20
// The top floor seats one agent; each of the LOWER_FLOORS under it seats FLOOR_SEATS. A building
// holds at most 1 + LOWER_FLOORS * FLOOR_SEATS = 13 agents and counts the rest.
export const FLOOR_SEATS = 4
export const LOWER_FLOORS = 3
export const BUILDING_SEATS = 1 + LOWER_FLOORS * FLOOR_SEATS

const MAX_ID = 100
const MAX_ENTRIES = 2000

export type TownOptions = { unnamedBoxLabel?: (index: number) => string }

function emptyLayout(): SavedLayout {
    return { schema: 1, minReader: READER_VERSION, buildings: {}, managers: {}, drawnIn: {} }
}

const cellKey = (col: number, row: number) => `${col},${row}`

function inGrid(col: number, row: number): boolean {
    return Number.isInteger(col) && Number.isInteger(row) && Math.abs(col) <= GRID_LIMIT && Math.abs(row) <= GRID_LIMIT
}

// The cells of ring `k` around (0,0), clockwise on screen from the top: (-k,-k) is the cell drawn
// highest, columns grow towards the right of the screen and rows towards the left.
export function ringCells(k: number): { col: number; row: number }[] {
    if (k === 0) return [{ col: 0, row: 0 }]
    const cells: { col: number; row: number }[] = []
    for (let col = -k; col < k; col++) cells.push({ col, row: -k })
    for (let row = -k; row < k; row++) cells.push({ col: k, row })
    for (let col = k; col > -k; col--) cells.push({ col, row: k })
    for (let row = k; row > -k; row--) cells.push({ col: -k, row })
    return cells
}

function nextFreeCell(taken: Set<string>): { col: number; row: number } | null {
    for (let k = 1; k <= GRID_LIMIT; k++) {
        for (const cell of ringCells(k)) if (!taken.has(cellKey(cell.col, cell.row))) return cell
    }
    return null
}

function boxOrder(a: { createdAt: string | null; id: string }, b: { createdAt: string | null; id: string }): number {
    if (a.createdAt !== b.createdAt) {
        if (a.createdAt === null) return 1
        if (b.createdAt === null) return -1
        return a.createdAt < b.createdAt ? -1 : 1
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

// The top occupant alone on the top floor, the others four to a floor in creation order. When more
// want in than there are seats, waiting and error agents are seated first: they are never hidden.
export function stackFloors(occupants: Occupant[]): { floors: Occupant[][]; more: number } {
    if (occupants.length === 0) return { floors: [], more: 0 }
    const [top, ...rest] = occupants
    const seats = BUILDING_SEATS - 1
    let seated = rest
    if (rest.length > seats) {
        const urgent = new Set(rest.filter((o) => o.look === 'waiting' || o.look === 'error').slice(0, seats))
        const others = rest.filter((o) => !urgent.has(o)).slice(0, seats - urgent.size)
        const chosen = new Set([...urgent, ...others])
        seated = rest.filter((o) => chosen.has(o))
    }
    const floors: Occupant[][] = [[top]]
    for (let i = 0; i < seated.length; i += FLOOR_SEATS) floors.push(seated.slice(i, i + FLOOR_SEATS))
    return { floors, more: rest.length - seated.length }
}

export function buildTown(snapshot: Snapshot, saved: SavedLayout | null, readerVersion = READER_VERSION, options: TownOptions = {}): Town {
    const readOnly = saved !== null && saved.minReader > readerVersion
    const layout = saved && !readOnly ? saved : emptyLayout()
    const unnamed = options.unnamedBoxLabel ?? ((index: number) => `Box ${index}`)

    const boxes = [...snapshot.boxes].sort(boxOrder)
    const labels = new Map<string, string>()
    let unnamedCount = 0
    for (const box of boxes) labels.set(box.id, box.name?.trim() ? box.name : unnamed(++unnamedCount))
    const visible = new Set(boxes.map((box) => box.id))

    // Cells: Crew HQ's first, then saved cells in the creation order of their Box (a second Box on the
    // same cell loses it), then the cells of Boxes this member can't see, which stay taken.
    const taken = new Set<string>([cellKey(0, 0)])
    const cells = new Map<string, { col: number; row: number }>()
    for (const box of boxes) {
        const cell = layout.buildings[box.id]
        if (!cell || !inGrid(cell.col, cell.row) || taken.has(cellKey(cell.col, cell.row))) continue
        taken.add(cellKey(cell.col, cell.row))
        cells.set(box.id, { col: cell.col, row: cell.row })
    }
    for (const [boxId, cell] of Object.entries(layout.buildings)) {
        if (!visible.has(boxId) && inGrid(cell.col, cell.row)) taken.add(cellKey(cell.col, cell.row))
    }
    for (const box of boxes) {
        if (cells.has(box.id)) continue
        const cell = nextFreeCell(taken)
        if (!cell) continue
        taken.add(cellKey(cell.col, cell.row))
        cells.set(box.id, cell)
    }

    // Where each agent is drawn: its own Box unless the layout shows it in Crew HQ or another Box this
    // member can see. An agent whose own Box isn't in the list is not drawn.
    const agents = [...snapshot.agents].sort((a, b) => a.createdOrder - b.createdOrder)
    const drawnIn = new Map<string, SnapshotAgent[]>()
    for (const agent of agents) {
        if (!visible.has(agent.boxId)) continue
        const wanted = layout.drawnIn[agent.id]
        const target = wanted === HQ_KEY || (wanted !== undefined && visible.has(wanted)) ? wanted : agent.boxId
        drawnIn.set(target, [...(drawnIn.get(target) ?? []), agent])
    }

    const occupantOf = (agent: SnapshotAgent, building: string): Occupant => ({
        agentId: agent.id,
        name: agent.name,
        look: agent.status,
        pictureUrl: agent.pictureUrl,
        homeBoxLabel: agent.boxId === building ? null : (labels.get(agent.boxId) ?? null),
        chief: false,
    })

    const chief: Occupant = { agentId: CHIEF_ID, name: 'Chief of Staff', look: snapshot.chief.status, pictureUrl: null, homeBoxLabel: null, chief: true }
    const hq = stackFloors([chief, ...(drawnIn.get(HQ_KEY) ?? []).map((agent) => occupantOf(agent, HQ_KEY))])
    const buildings: Building[] = [{ key: HQ_KEY, label: 'Crew HQ', col: 0, row: 0, hq: true, ...hq }]

    for (const box of boxes) {
        const cell = cells.get(box.id)
        if (!cell) continue
        const inside = drawnIn.get(box.id) ?? []
        const savedManager = layout.managers[box.id]
        const manager = inside.find((agent) => agent.id === savedManager) ?? inside.find((agent) => agent.boxId === box.id) ?? inside[0]
        const ordered = manager ? [manager, ...inside.filter((agent) => agent !== manager)] : []
        const stacked = stackFloors(ordered.map((agent) => occupantOf(agent, box.id)))
        buildings.push({ key: box.id, label: labels.get(box.id) ?? box.id, ...cell, hq: false, ...stacked })
    }
    return { buildings, readOnly }
}

// A layout read from disk or the store, checked by hand (zod isn't a desktop dependency). Entries of
// the wrong shape are left out of what is drawn; null when it isn't a layout at all.
export function parseLayout(raw: unknown): SavedLayout | null {
    if (!raw || typeof raw !== 'object') return null
    const { schema, minReader, buildings, managers, drawnIn } = raw as Record<string, unknown>
    if (schema !== 1) return null
    const reader = typeof minReader === 'number' && Number.isInteger(minReader) && minReader >= 1 ? minReader : READER_VERSION
    const isId = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= MAX_ID
    const entries = (value: unknown) => (value && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value as object).slice(0, MAX_ENTRIES) : [])

    const layout = emptyLayout()
    layout.minReader = reader
    for (const [id, cell] of entries(buildings)) {
        if (!isId(id) || !cell || typeof cell !== 'object') continue
        const { col, row } = cell as Record<string, unknown>
        if (typeof col === 'number' && typeof row === 'number' && inGrid(col, row)) layout.buildings[id] = { col, row }
    }
    for (const [id, agentId] of entries(managers)) if (isId(id) && isId(agentId)) layout.managers[id] = agentId
    for (const [id, target] of entries(drawnIn)) if (isId(id) && isId(target)) layout.drawnIn[id] = target
    return layout
}
