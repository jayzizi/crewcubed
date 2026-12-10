// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The shapes Blocks passes between the main process, its window and (Build 2) our layout store.
// Only ids, names already on screen and grid cells: nothing here is written to the hub.

import type { CoworkerLook } from '@rerun/contracts'
import type { WindowState } from './motion'

export type { WindowState }

export type StatusLook = 'working' | 'waiting' | 'error' | 'idle' | 'offline'

export const STATUS_LOOKS: readonly StatusLook[] = ['working', 'waiting', 'error', 'idle', 'offline']

export type SnapshotBox = { id: string; name: string | null; createdAt: string | null }

// How an agent is drawn: its library picture as a cut-out, its uploaded picture flat in its seat,
// or its cube buddy drawn from `look` when it has neither (or its picture can't be read).
export type PictureKind = 'cutout' | 'upload' | 'buddy'

// `createdOrder`: the agent's place in the hub's list, which the hub sorts by creation date.
// `status`: the look already worked out from the agent list and the dock's live mood (looks.ts).
// `pictureUrl` (256 px, for the card) and `pictureTile` (128 px, for the 3D atlas) are data: URLs
// by the time the window gets them.
export type SnapshotAgent = {
    id: string
    name: string
    boxId: string
    createdOrder: number
    status: StatusLook
    disabled: boolean
    pictureUrl: string | null
    pictureTile: string | null
    pictureKind: PictureKind
    templateId: string | null
    look: CoworkerLook | null
}

export type Snapshot = {
    workspaceId: string
    boxes: SnapshotBox[]
    agents: SnapshotAgent[]
    chief: { status: StatusLook }
    // Requests waiting on a person across the workspace, from the conversations overview.
    pending: number
    fetchedAt: string
    // Why the town is empty or stale, for the line under it. null when all is well.
    note: 'signed-out' | 'no-workspace' | 'unreachable' | null
}

// The key of the centre building, Crew HQ, in a saved layout and in the town.
export const HQ_KEY = 'hq'

// The Chief of Staff's id in the town: the same one the dock data gives him.
export const CHIEF_ID = 'chief-of-staff'

export type BuildingTarget = string // a Box id, or HQ_KEY

export type SavedLayout = {
    schema: 1
    minReader: number
    buildings: Record<string, { col: number; row: number }>
    managers: Record<string, string>
    drawnIn: Record<string, BuildingTarget>
}

// One agent's place in a building. `homeBoxLabel`: the real Box of an agent shown in another
// building; null in its own.
export type Occupant = { agentId: string; name: string; look: StatusLook; pictureUrl: string | null; homeBoxLabel: string | null; chief: boolean }

// `floors`, top floor first: the top floor holds the manager alone (the Chief of Staff in Crew HQ),
// each floor under it up to FLOOR_SEATS agents. `more`: agents not drawn because the building is full.
export type Building = { key: string; label: string; col: number; row: number; hq: boolean; floors: Occupant[][]; more: number }

export type Town = { buildings: Building[]; readOnly: boolean }

// One agent calling another, read from the origin the hub records on the conversation it opened.
// `fromAgentId` is null when the hub names the caller without an id the town knows (the Chief, an
// agent since removed): its courier starts in Crew HQ's mail room.
export type Handoff = { key: string; fromAgentId: string | null; fromName: string | null; toAgentId: string; at: string }

export type WindowStatus = { state: WindowState; onBattery: boolean }

// The IPC the Blocks window gets from its preload, and nothing else.
export type CrewBlocksApi = {
    snapshot(): Promise<Snapshot | null>
    onSnapshot(callback: (snapshot: Snapshot | null) => void): () => void
    onHandoffs(callback: (handoffs: Handoff[]) => void): () => void
    onWindowStatus(callback: (status: WindowStatus) => void): () => void
    openAgent(agentId: string): void
    locale(): Promise<string>
}
