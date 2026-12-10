// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Where everything of the campus stands, in scene units (sizes from the approved mockup). Pure, so
// it is tested in Node without WebGL. x grows with the column, z with the row, y is up; a building's
// front faces +z.

import type { Campus, Seat } from './campus'
import { HQ_KEY } from './types'

export const CELL = 10
export const FOOT = 4.4
export const FLOOR_H = 2.5
// The sidewalk runs this far from a block's centre, between the building and the street.
export const WALK = CELL / 2 - 1.2

export type Point = readonly [number, number, number]

export type SceneSeat = Seat & { desk: Point }

export type SceneBuilding = {
    key: string
    col: number
    row: number
    centre: Point
    // Levels from the ground: 0 is the lobby.
    levels: number
    seats: SceneSeat[]
    elevator: { x: number; z: number }
    door: Point
    hq: boolean
}

export type Crosswalk = { at: Point; walk: 'ns' | 'ew' }

export type SceneSpec = {
    buildings: SceneBuilding[]
    // Lines along which streets run: x for the north-south ones, z for the east-west ones.
    streets: { x: number[]; z: number[] }
    crosswalks: Crosswalk[]
    bounds: { min: Point; max: Point }
}

const SEAT_X = [-1.35, -0.45, 0.45, 1.35]

// Seat floor `floor` of a building with `seatFloors` seat floors stands on level seatFloors - floor:
// the top seat on the highest level, the lobby under the lowest seat floor.
function deskOf(centre: Point, seatFloors: number, seat: Seat): Point {
    const x = seat.floor === 0 ? 0 : SEAT_X[seat.index]
    return [centre[0] + x, (seatFloors - seat.floor) * FLOOR_H, centre[2] + 0.4]
}

function placed(key: string, col: number, row: number, levels: number, seats: SceneSeat[], hq: boolean): SceneBuilding {
    const centre: Point = [col * CELL, 0, row * CELL]
    return {
        key,
        col,
        row,
        centre,
        levels,
        seats,
        elevator: { x: centre[0] - FOOT / 2 + 0.6, z: centre[2] - FOOT / 2 + 0.6 },
        door: [centre[0], 0, centre[2] + FOOT / 2 + 0.3],
        hq,
    }
}

export function sceneFrom(campus: Campus): SceneSpec {
    // HQ seats count floors from the top like every building: the Chief's floor is 0, the four's 1.
    const hqSeats: SceneSeat[] = [
        { agentId: campus.hq.chief.agentId, floor: 0, index: 0, desk: [0, (campus.hq.floors.length - 1) * FLOOR_H, 0.4] as Point },
        ...campus.hq.four.map((seat) => ({ ...seat, floor: 1, desk: [SEAT_X[seat.index], campus.hq.fourLevel * FLOOR_H, 0.4] as Point })),
    ]
    const buildings: SceneBuilding[] = [placed(HQ_KEY, 0, 0, campus.hq.floors.length, hqSeats, true)]

    for (const building of campus.buildings) {
        const seatFloors = building.seats.reduce((top, seat) => Math.max(top, seat.floor + 1), 0)
        const centre: Point = [building.col * CELL, 0, building.row * CELL]
        const seats = building.seats.map((seat) => ({ ...seat, desk: deskOf(centre, seatFloors, seat) }))
        buildings.push(placed(building.key, building.col, building.row, 1 + Math.max(seatFloors, 1), seats, false))
    }

    const reach = Math.max(1, campus.ringCount)
    const lines: number[] = []
    for (let k = -reach; k <= reach - 1; k++) lines.push((k + 0.5) * CELL)
    const crosswalks: Crosswalk[] = []
    for (const x of lines) for (const z of lines) crosswalks.push({ at: [x, 0, z - (CELL / 2 - WALK)], walk: 'ew' }, { at: [x - (CELL / 2 - WALK), 0, z], walk: 'ns' })

    const tallest = buildings.reduce((top, b) => Math.max(top, b.levels), 1) * FLOOR_H
    const edge = (reach + 0.5) * CELL
    return { buildings, streets: { x: lines, z: lines }, crosswalks, bounds: { min: [-edge, 0, -edge], max: [edge, tallest, edge] } }
}

// The camera distance that shows the whole bounds, with a 10% margin, for a vertical field of view
// of `fovDeg` and the window's aspect ratio (width / height).
export function cameraFit(bounds: SceneSpec['bounds'], aspect: number, fovDeg: number): { distance: number; target: Point } {
    const size = bounds.max.map((max, i) => max - bounds.min[i])
    const radius = Math.hypot(size[0], size[1], size[2]) / 2
    const vertical = (fovDeg * Math.PI) / 180
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * aspect)
    const narrowest = Math.min(vertical, horizontal)
    const target: Point = [(bounds.min[0] + bounds.max[0]) / 2, (bounds.min[1] + bounds.max[1]) / 2, (bounds.min[2] + bounds.max[2]) / 2]
    return { distance: (radius * 1.1) / Math.sin(narrowest / 2), target }
}
