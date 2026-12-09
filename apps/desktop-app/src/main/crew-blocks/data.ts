// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What Crew Campus draws: the Boxes and agents the hub lists for the workspace the main window shows,
// read through the main window's own session, and the live moods the main window publishes for the
// coworker dock. Crew Campus only ever sends GET requests to the hub.

import { COWORKER_DOCK_FOREMAN_ID, parseCoworkerLook, type CoworkerDockState, type CoworkerLook } from '@rerun/contracts'
import { chiefLookOf, lookOf } from '../../shared/crew-blocks/looks'
import type { PictureKind, Snapshot, SnapshotAgent, SnapshotBox } from '../../shared/crew-blocks/types'
import { pictureAddress, pictureKindOf } from './pictures'

export type HubFetcher = (url: string, init: { method: 'GET'; headers: Record<string, string>; credentials: 'include' }) => Promise<Response>

export type HubAnswer = { status: 'ok'; body: unknown } | { status: 'signed-out' } | { status: 'failed' }

const WORKSPACE_HEADER = 'x-workspace-id'
const MAX_ITEMS = 500

// The one way Crew Campus talks to the hub. GET only, by construction: there is no other method here.
export async function hubGet(fetcher: HubFetcher, origin: string, path: string, workspaceId: string | null): Promise<HubAnswer> {
    if (!path.startsWith('/api/v1/')) return { status: 'failed' }
    const headers: Record<string, string> = { accept: 'application/json' }
    if (workspaceId) headers[WORKSPACE_HEADER] = workspaceId
    try {
        const response = await fetcher(`${origin}${path}`, { method: 'GET', headers, credentials: 'include' })
        if (response.status === 401) return { status: 'signed-out' }
        if (!response.ok) return { status: 'failed' }
        return { status: 'ok', body: await response.json() }
    } catch {
        return { status: 'failed' }
    }
}

const text = (value: unknown, max = 200): string | null => (typeof value === 'string' && value ? value.slice(0, max) : null)

export function readBoxes(body: unknown): SnapshotBox[] {
    if (!Array.isArray(body)) return []
    const boxes: SnapshotBox[] = []
    for (const raw of body.slice(0, MAX_ITEMS)) {
        if (!raw || typeof raw !== 'object') continue
        const { id, name, createdAt } = raw as Record<string, unknown>
        const boxId = text(id, 100)
        if (boxId) boxes.push({ id: boxId, name: text(name), createdAt: text(createdAt, 40) })
    }
    return boxes
}

export type ListedAgent = { id: string; name: string; boxId: string; status: string | null; disabled: boolean; picture: string | null; pictureKind: PictureKind; templateId: string | null; look: CoworkerLook | null }

function imageRef(value: unknown): { id: string | null; url: string | null } | null {
    if (!value || typeof value !== 'object') return null
    const { id, url } = value as Record<string, unknown>
    return { id: text(id, 64), url: text(url, 500) }
}

// Field by field, so a status or a look added to the hub after this build never hides an agent.
export function readAgents(body: unknown): ListedAgent[] {
    if (!Array.isArray(body)) return []
    const agents: ListedAgent[] = []
    for (const raw of body.slice(0, MAX_ITEMS)) {
        if (!raw || typeof raw !== 'object') continue
        const { id, name, spaceId, status, disabledAt, look, templateId } = raw as Record<string, unknown>
        const agentId = text(id, 100)
        const boxId = text(spaceId, 100)
        if (!agentId || !boxId) continue
        // The picture is read field by field: an eye or a colour added to the hub after this build
        // fails the whole look's schema, and must not take the picture with it.
        const fields = look && typeof look === 'object' ? (look as Record<string, unknown>) : {}
        const image = imageRef(fields.image)
        agents.push({
            id: agentId,
            name: text(name) ?? agentId,
            boxId,
            status: text(status, 40),
            disabled: disabledAt !== null && disabledAt !== undefined,
            picture: image?.url ?? null,
            pictureKind: pictureKindOf(image?.id ?? null, imageRef(fields.upload)?.id ?? null),
            templateId: text(templateId, 100),
            look: parseCoworkerLook(look),
        })
    }
    return agents
}

// The workspace the dock data names, as the id the hub wants in its workspace header. The dock's
// key is the workspace's id (spike S2); a key that isn't one is matched against the list, and a
// member of a single workspace needs no key at all.
export function resolveWorkspace(dockKey: string | null | undefined, workspaces: unknown): string | null {
    const list = Array.isArray(workspaces) ? workspaces.filter((w): w is Record<string, unknown> => !!w && typeof w === 'object' && typeof (w as Record<string, unknown>).id === 'number') : []
    if (dockKey) {
        const byId = list.find((w) => String(w.id) === dockKey)
        if (byId) return String(byId.id)
        const byName = list.find((w) => w.name === dockKey || w.slug === dockKey)
        if (byName) return String(byName.id)
        if (/^\d+$/.test(dockKey) && list.length === 0) return dockKey
    }
    return list.length === 1 ? String(list[0].id) : null
}

// The snapshot, with the dock's live moods merged in. Picture addresses are absolute and still
// http(s): the main process swaps them for data: URLs before they reach the window.
export function snapshotFrom(workspaceId: string, boxes: SnapshotBox[], agents: ListedAgent[], dock: CoworkerDockState, hubOrigin: string, pending: number, now = new Date()): Snapshot {
    const moods = new Map((dock?.coworkers ?? []).map((coworker) => [coworker.id, coworker.mood as string]))
    const shown: SnapshotAgent[] = agents.map((agent, index) => ({
        id: agent.id,
        name: agent.name,
        boxId: agent.boxId,
        createdOrder: index,
        status: lookOf(agent.status, moods.get(agent.id), agent.disabled),
        disabled: agent.disabled,
        pictureUrl: pictureAddress(agent.picture, hubOrigin),
        pictureTile: null,
        pictureKind: agent.pictureKind,
        templateId: agent.templateId,
        look: agent.look,
    }))
    return { workspaceId, boxes, agents: shown, chief: { status: chiefLookOf(moods.get(COWORKER_DOCK_FOREMAN_ID)) }, pending, fetchedAt: now.toISOString(), note: null }
}

export function withMoods(snapshot: Snapshot, agents: ListedAgent[], dock: CoworkerDockState): Snapshot {
    const moods = new Map((dock?.coworkers ?? []).map((coworker) => [coworker.id, coworker.mood as string]))
    const byId = new Map(agents.map((agent) => [agent.id, agent]))
    return {
        ...snapshot,
        agents: snapshot.agents.map((agent) => ({ ...agent, status: lookOf(byId.get(agent.id)?.status, moods.get(agent.id), agent.disabled) })),
        chief: { status: chiefLookOf(moods.get(COWORKER_DOCK_FOREMAN_ID)) },
    }
}

// The dock data, as the main window last published it. Called from coworker-dock.ts (a marked line)
// on every publication, and with null when the main window shows no workspace any more.
let dockState: CoworkerDockState = null
const dockListeners = new Set<(state: CoworkerDockState) => void>()

// Runs inside Rerun's publish(): it only stores the state, and Crew Campus reacts on a later tick, so
// its work (or a throw) never delays or breaks the dock.
let notifying = false
export function crewBlocksDockState(state: CoworkerDockState): void {
    dockState = state
    if (notifying || dockListeners.size === 0) return
    notifying = true
    setImmediate(() => {
        notifying = false
        for (const listener of dockListeners) {
            try {
                listener(dockState)
            } catch {
                // A Crew Campus failure stays in Crew Campus.
            }
        }
    })
}

export function latestDockState(): CoworkerDockState {
    return dockState
}

export function onDockState(listener: (state: CoworkerDockState) => void): () => void {
    dockListeners.add(listener)
    return () => dockListeners.delete(listener)
}
