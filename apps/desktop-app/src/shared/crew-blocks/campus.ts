// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The campus, worked out from what the hub sent and nothing else: one building per Box in creation
// order around Crew HQ, each with a top seat and up to three floors of four. Pure: no Electron, no
// requests, no layout store. Replaces layout.ts, which goes with the flat town.

import { isOfTheFour } from './hires'
import { CHIEF_ID, HQ_KEY, type Snapshot, type SnapshotAgent, type StatusLook } from './types'

export const FLOOR_SEATS = 4
export const LOWER_FLOORS = 3
// The top floor seats one agent, each of the LOWER_FLOORS under it FLOOR_SEATS.
export const BUILDING_SEATS = 1 + LOWER_FLOORS * FLOOR_SEATS
const MAX_RINGS = 20

export type HqFloor = 'lobby' | 'mail' | 'lounge' | 'four' | 'chief'

// `floor` 0 is the top floor (one seat), 1..3 the floors under it; `index` is the seat on its floor.
export type Seat = { agentId: string; floor: number; index: number }

export type BuildingCounts = { waiting: number; error: number; working: number; total: number }

export type CampusBuilding = {
    key: string
    boxId: string
    label: string
    col: number
    row: number
    seats: Seat[]
    // Agents of this Box without a seat: they stay in the list, and couriers to them stop in the lobby.
    overflow: string[]
    counts: BuildingCounts
    // Names of this Box's agents who sit in Crew HQ (the four, when hired).
    inHq: string[]
}

export type HqBuilding = {
    key: typeof HQ_KEY
    // Bottom to top. 'four' only when at least one of the four is hired.
    floors: HqFloor[]
    chief: { agentId: typeof CHIEF_ID; status: StatusLook }
    // The four's seats on their floor, which stands `fourLevel` levels above the lobby (-1 when absent).
    four: { agentId: string; index: number }[]
    fourLevel: number
}

export type Campus = { hq: HqBuilding; buildings: CampusBuilding[]; ringCount: number }

export type CampusLabels = { untitledBox: string }

type CampusAgent = Pick<SnapshotAgent, 'id' | 'name' | 'boxId' | 'createdOrder' | 'status'> & { templateId?: string | null }

const PRIORITY: Record<StatusLook, number> = { waiting: 0, error: 1, working: 2, idle: 3, offline: 3 }

export function boxOrder(a: { createdAt: string | null; id: string }, b: { createdAt: string | null; id: string }): number {
    if (a.createdAt !== b.createdAt) {
        if (a.createdAt === null) return 1
        if (b.createdAt === null) return -1
        return a.createdAt < b.createdAt ? -1 : 1
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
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

// The oldest agent takes the top seat. The other seats go to agents that need you, then those in
// error, then those working, then the rest, each oldest first, so a waiting or failing agent is
// always drawn. Seated agents keep creation order on the floors, so seats don't jump around.
export function seatAgents(agents: CampusAgent[]): { seats: Seat[]; overflow: string[] } {
    if (agents.length === 0) return { seats: [], overflow: [] }
    const byAge = [...agents].sort((a, b) => a.createdOrder - b.createdOrder)
    const [top, ...rest] = byAge
    const room = BUILDING_SEATS - 1
    const chosen = new Set(
        [...rest]
            .sort((a, b) => PRIORITY[a.status] - PRIORITY[b.status] || a.createdOrder - b.createdOrder)
            .slice(0, room)
            .map((agent) => agent.id),
    )
    const seated = rest.filter((agent) => chosen.has(agent.id))
    const seats: Seat[] = [{ agentId: top.id, floor: 0, index: 0 }]
    seated.forEach((agent, i) => seats.push({ agentId: agent.id, floor: 1 + Math.floor(i / FLOOR_SEATS), index: i % FLOOR_SEATS }))
    return { seats, overflow: rest.filter((agent) => !chosen.has(agent.id)).map((agent) => agent.id) }
}

function countsOf(agents: CampusAgent[]): BuildingCounts {
    const counts: BuildingCounts = { waiting: 0, error: 0, working: 0, total: agents.length }
    for (const agent of agents) {
        if (agent.status === 'waiting') counts.waiting++
        else if (agent.status === 'error') counts.error++
        else if (agent.status === 'working') counts.working++
    }
    return counts
}

export function campusFrom(snapshot: Pick<Snapshot, 'boxes' | 'chief'> & { agents: CampusAgent[] }, labels: CampusLabels, fourIds?: readonly string[]): Campus {
    const boxes = [...snapshot.boxes].sort(boxOrder)
    const visible = new Set(boxes.map((box) => box.id))
    const agents = snapshot.agents.filter((agent) => visible.has(agent.boxId))
    const four = agents.filter((agent) => isOfTheFour(agent, fourIds)).sort((a, b) => a.createdOrder - b.createdOrder)
    const inHq = new Set(four.map((agent) => agent.id))

    const cells: { col: number; row: number }[] = []
    let ringCount = 0
    for (let k = 1; k <= MAX_RINGS && cells.length < boxes.length; k++) {
        cells.push(...ringCells(k))
        ringCount = k
    }

    const buildings: CampusBuilding[] = boxes.slice(0, cells.length).map((box, i) => {
        const own = agents.filter((agent) => agent.boxId === box.id)
        const here = own.filter((agent) => !inHq.has(agent.id))
        const { seats, overflow } = seatAgents(here)
        return {
            key: box.id,
            boxId: box.id,
            label: box.name?.trim() ? box.name : labels.untitledBox,
            ...cells[i],
            seats,
            overflow,
            counts: countsOf(own),
            inHq: own.filter((agent) => inHq.has(agent.id)).map((agent) => agent.name),
        }
    })

    const floors: HqFloor[] = ['lobby', 'mail', 'lounge', ...(four.length > 0 ? (['four'] as const) : []), 'chief']
    return {
        hq: {
            key: HQ_KEY,
            floors,
            chief: { agentId: CHIEF_ID, status: snapshot.chief.status },
            four: four.slice(0, FLOOR_SEATS).map((agent, index) => ({ agentId: agent.id, index })),
            fourLevel: floors.indexOf('four'),
        },
        buildings,
        ringCount,
    }
}
