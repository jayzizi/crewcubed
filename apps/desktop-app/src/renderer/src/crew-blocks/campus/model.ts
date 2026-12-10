// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// From a snapshot to what the window draws: the 3D model, the picture tiles and the list. Pure, so
// it is tested in Node.

import { hashedBuddyLook } from '@rerun/ui/iso-grid/buddy-look'
import { campusFrom, type Campus } from '../../../../shared/crew-blocks/campus'
import { LOBBY_SPOTS } from '../../../../shared/crew-blocks/routes'
import { sceneFrom } from '../../../../shared/crew-blocks/scene'
import { fill, type BlocksStrings } from '../../../../shared/crew-blocks/strings'
import { HQ_THEME, themeFor } from '../../../../shared/crew-blocks/themes'
import { CHIEF_ID, HQ_KEY, type Snapshot, type SnapshotAgent, type StatusLook } from '../../../../shared/crew-blocks/types'
import type { AgentInfo, BuildingInfo, CampusModel, HqRoom } from './build'

export type ListAgent = { id: string; name: string; status: StatusLook; picture: string | null; boxLabel: string; createdOrder: number }
type ListFloor = { label: string; agents: ListAgent[] }
export type ListBuilding = { key: string; label: string; floors: ListFloor[] }
// An agent's picture for the atlas; an upload is drawn flat, a cutout as it is.
export type Tile = { agentId: string; dataUrl: string; flat: boolean }
type CampusView = {
    campus: Campus
    model: CampusModel
    tiles: Tile[]
    buildings: ListBuilding[]
    agents: ReadonlyMap<string, ListAgent>
}

function buddyColour(agent: SnapshotAgent): number {
    const colour = agent.look?.color
    if (colour && /^#[0-9a-f]{6}$/i.test(colour)) return parseInt(colour.slice(1), 16)
    return parseInt(hashedBuddyLook(agent.id).color.slice(1), 16)
}

const HQ_ROOMS: Partial<Record<string, HqRoom>> = { lobby: 'lobby', mail: 'mail', lounge: 'lounge' }

export function campusView(snapshot: Snapshot, strings: BlocksStrings, chiefPicture: string): CampusView {
    const campus = campusFrom(snapshot, { untitledBox: strings.unnamedBox })
    const scene = sceneFrom(campus)
    const boxLabel = new Map(campus.buildings.map((building) => [building.boxId, building.label]))

    const buildings = new Map<string, BuildingInfo>()
    const lobbyFull = snapshot.pending - LOBBY_SPOTS
    buildings.set(HQ_KEY, { sign: lobbyFull > 0 ? `${strings.hq} · ${fill(strings.waitingMore, { n: lobbyFull })}` : strings.hq, theme: HQ_THEME, worst: null, hqRooms: campus.hq.floors.map((floor) => HQ_ROOMS[floor]).filter((room): room is HqRoom => !!room) })
    for (const building of campus.buildings) {
        const more = building.overflow.length
        buildings.set(building.key, {
            sign: more > 0 ? `${building.label} · ${fill(strings.more, { n: more })}` : building.label,
            theme: themeFor(building.boxId),
            worst: building.counts.error > 0 ? 'error' : building.counts.waiting > 0 ? 'waiting' : null,
            hqRooms: [],
        })
    }

    const agents = new Map<string, AgentInfo>([[CHIEF_ID, { status: snapshot.chief.status, buddyColour: 0x4a35ec }]])
    for (const agent of snapshot.agents) agents.set(agent.id, { status: agent.status, buddyColour: buddyColour(agent) })

    const tiles: Tile[] = [{ agentId: CHIEF_ID, dataUrl: chiefPicture, flat: false }]
    for (const agent of snapshot.agents) if (agent.pictureTile && agent.pictureKind !== 'buddy') tiles.push({ agentId: agent.id, dataUrl: agent.pictureTile, flat: agent.pictureKind === 'upload' })

    const listAgent = (agent: SnapshotAgent): ListAgent => ({ id: agent.id, name: agent.name, status: agent.status, picture: agent.pictureUrl, boxLabel: boxLabel.get(agent.boxId) ?? strings.unnamedBox, createdOrder: agent.createdOrder })
    const chief: ListAgent = { id: CHIEF_ID, name: strings.chief, status: snapshot.chief.status, picture: chiefPicture, boxLabel: strings.hq, createdOrder: -1 }
    const listed = new Map<string, ListAgent>([[CHIEF_ID, chief]])
    for (const agent of snapshot.agents) if (boxLabel.has(agent.boxId)) listed.set(agent.id, listAgent(agent))

    const pick = (ids: readonly string[]) => ids.map((id) => listed.get(id)).filter((agent): agent is ListAgent => !!agent)
    const floorLabel = (floor: number) => (floor === 0 ? strings.topFloor : fill(strings.floor, { n: floor }))
    const list: ListBuilding[] = [{ key: HQ_KEY, label: strings.hq, floors: [{ label: strings.chief, agents: [chief] }, ...(campus.hq.four.length > 0 ? [{ label: strings.coreCrew, agents: pick(campus.hq.four.map((seat) => seat.agentId)) }] : [])] }]
    for (const building of campus.buildings) {
        const floors: ListFloor[] = []
        const deepest = building.seats.reduce((top, seat) => Math.max(top, seat.floor), -1)
        for (let floor = 0; floor <= deepest; floor++) floors.push({ label: floorLabel(floor), agents: pick(building.seats.filter((seat) => seat.floor === floor).map((seat) => seat.agentId)) })
        if (building.overflow.length > 0) floors.push({ label: strings.notSeated, agents: pick(building.overflow) })
        list.push({ key: building.key, label: building.label, floors })
    }

    const buildingOf = new Map<string, string>([[CHIEF_ID, HQ_KEY], ...campus.hq.four.map((seat): [string, string] => [seat.agentId, HQ_KEY])])
    for (const building of campus.buildings) for (const agentId of [...building.seats.map((seat) => seat.agentId), ...building.overflow]) buildingOf.set(agentId, building.key)

    return { campus, model: { scene, buildings, agents, buildingOf, pending: snapshot.pending }, tiles, buildings: list, agents: listed }
}

export function needsYou(agents: Iterable<ListAgent>): ListAgent[] {
    const rank = (status: StatusLook) => (status === 'waiting' ? 0 : status === 'error' ? 1 : 2)
    return [...agents].filter((agent) => rank(agent.status) < 2).sort((a, b) => rank(a.status) - rank(b.status) || a.createdOrder - b.createdOrder)
}
