// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The path of one courier: from a desk down the elevator, along sidewalks, across streets only at
// crosswalks (each crossing waits for its walk signal), and up to the other desk. Pure.

import { CELL, FLOOR_H, WALK, type Point, type SceneBuilding, type SceneSpec } from './scene'
import { HQ_KEY } from './types'

export type Waypoint = { at: Point; rideElevator?: true; waitFor?: 'ns' | 'ew' }

// An agent (drawn at its desk, or in its building's lobby when it has no seat), or HQ's mail room.
export type RouteEnd = { agentId: string; buildingKey: string } | { hq: 'mail' }

type Located = { building: SceneBuilding; at: Point }

function locate(scene: SceneSpec, end: RouteEnd): Located | null {
    if ('hq' in end) {
        const hq = scene.buildings.find((b) => b.key === HQ_KEY)
        return hq ? { building: hq, at: [hq.centre[0] + 0.8, FLOOR_H, hq.centre[2] + 0.4] } : null
    }
    const building = scene.buildings.find((b) => b.key === end.buildingKey)
    if (!building) return null
    const seat = building.seats.find((s) => s.agentId === end.agentId)
    return { building, at: seat ? seat.desk : [building.centre[0], 0, building.centre[2] + 1] }
}

function elevatorLeg(building: SceneBuilding, fromY: number, toY: number): Waypoint[] {
    if (fromY === toY) return []
    const { x, z } = building.elevator
    return [{ at: [x, fromY, z] }, { at: [x, toY, z], rideElevator: true }]
}

function streetLeg(a: SceneBuilding, b: SceneBuilding): Waypoint[] {
    const path: Waypoint[] = []
    let col = a.col
    let row = a.row
    let x = a.centre[0]
    const south = (r: number) => r * CELL + WALK
    path.push({ at: [x, 0, south(row)] })

    if (b.col !== col) {
        const dir = Math.sign(b.col - col)
        path.push({ at: [col * CELL + dir * WALK, 0, south(row)] })
        while (col !== b.col) {
            path.push({ at: [(col + dir) * CELL - dir * WALK, 0, south(row)], waitFor: 'ew' })
            col += dir
            x = col * CELL + dir * WALK
            if (col !== b.col) path.push({ at: [x, 0, south(row)] })
        }
    }
    if (b.row !== row) {
        x = col * CELL + WALK
        path.push({ at: [x, 0, south(row)] })
        const dir = Math.sign(b.row - row)
        while (row !== b.row) {
            if (dir > 0) {
                path.push({ at: [x, 0, (row + 1) * CELL - WALK], waitFor: 'ns' })
                row += 1
                path.push({ at: [x, 0, south(row)] })
            } else {
                path.push({ at: [x, 0, row * CELL - WALK] })
                path.push({ at: [x, 0, south(row - 1)], waitFor: 'ns' })
                row -= 1
            }
        }
    }
    path.push({ at: [b.centre[0], 0, south(row)] })
    return path
}

function withoutRepeats(path: Waypoint[]): Waypoint[] {
    return path.filter((point, i) => i === 0 || point.at.some((v, k) => v !== path[i - 1].at[k]) || point.rideElevator)
}

export function routeFor(scene: SceneSpec, from: RouteEnd, to: RouteEnd): Waypoint[] | null {
    const start = locate(scene, from)
    const end = locate(scene, to)
    if (!start || !end) return null
    if (start.building === end.building) {
        return withoutRepeats([{ at: start.at }, ...elevatorLeg(start.building, start.at[1], end.at[1]), { at: end.at }])
    }
    return withoutRepeats([
        { at: start.at },
        ...elevatorLeg(start.building, start.at[1], 0),
        { at: start.building.door },
        ...streetLeg(start.building, end.building),
        { at: end.building.door },
        ...elevatorLeg(end.building, 0, end.at[1]),
        { at: end.at },
    ])
}

export const LOBBY_SPOTS = 8

// Where the i-th courier waiting on a pending request stands in Crew HQ's lobby, 0 <= i < LOBBY_SPOTS.
export function lobbySpot(scene: SceneSpec, i: number): Point | null {
    const hq = scene.buildings.find((b) => b.key === HQ_KEY)
    if (!hq || i < 0 || i >= LOBBY_SPOTS) return null
    return [hq.centre[0] - 1.35 + (i % 4) * 0.9, 0, hq.centre[2] + 0.9 + Math.floor(i / 4) * 0.7]
}
