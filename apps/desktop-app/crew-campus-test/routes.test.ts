import { describe, expect, it } from 'vitest'

import { campusFrom } from '../src/shared/crew-blocks/campus'
import { lobbySpot, LOBBY_SPOTS, routeFor, type Waypoint } from '../src/shared/crew-blocks/routes'
import { CELL, sceneFrom, type SceneSpec } from '../src/shared/crew-blocks/scene'

const scene = sceneFrom(
    campusFrom(
        {
            boxes: Array.from({ length: 9 }, (_, i) => ({ id: `b${i}`, name: `B${i}`, createdAt: `2026-01-0${i + 1}T00:00:00Z` })),
            agents: Array.from({ length: 9 * 15 }, (_, i) => ({ id: `a${i}`, name: `A${i}`, boxId: `b${i % 9}`, createdOrder: i, status: 'idle' as const })),
            chief: { status: 'idle' },
        },
        { untitledBox: 'Untitled Box' },
    ),
)

const onStreet = (spec: SceneSpec, x: number, z: number) => spec.streets.x.some((line) => Math.abs(x - line) < 0.01) || spec.streets.z.some((line) => Math.abs(z - line) < 0.01)

// The crossing leg passes over one of the scene's crosswalks for its direction.
function atCrosswalk(from: readonly number[], to: readonly number[], walk: 'ns' | 'ew') {
    const mid = [(from[0] + to[0]) / 2, (from[2] + to[2]) / 2]
    return scene.crosswalks.some((c) => c.walk === walk && Math.abs(c.at[0] - mid[0]) < 0.01 && Math.abs(c.at[2] - mid[1]) < 0.01)
}

// Every leg that changes block crosses exactly one street line, and only on a step marked with the signal it waits for.
function checkCrossings(path: Waypoint[]) {
    for (let i = 1; i < path.length; i++) {
        const [x0, , z0] = path[i - 1].at
        const [x1, , z1] = path[i].at
        const crossesX = scene.streets.x.some((line) => (x0 - line) * (x1 - line) < 0)
        const crossesZ = scene.streets.z.some((line) => (z0 - line) * (z1 - line) < 0)
        if (crossesX) expect(path[i].waitFor).toBe('ew')
        if (crossesZ) expect(path[i].waitFor).toBe('ns')
        if (crossesX || crossesZ) expect(atCrosswalk(path[i - 1].at, path[i].at, path[i].waitFor!)).toBe(true)
        expect(crossesX && crossesZ).toBe(false)
    }
}

describe('routeFor', () => {
    it('uses only the elevator inside one building', () => {
        const path = routeFor(scene, { agentId: 'a0', buildingKey: 'b0' }, { agentId: 'a9', buildingKey: 'b0' })!
        expect(path.some((p) => p.waitFor)).toBe(false)
        expect(path.some((p) => p.rideElevator)).toBe(true)
    })

    it('crosses streets only on a walk signal, between any two buildings', () => {
        for (const [from, to] of [
            ['b0', 'b4'],
            ['b4', 'b0'],
            ['b1', 'b8'],
            ['b8', 'b3'],
        ]) {
            const path = routeFor(scene, { agentId: `a${from.slice(1)}`, buildingKey: from }, { agentId: `a${to.slice(1)}`, buildingKey: to })!
            expect(path.length).toBeGreaterThan(4)
            checkCrossings(path)
            for (const point of path) expect(onStreet(scene, point.at[0], point.at[2]) && !point.waitFor).toBe(false)
        }
    })

    it('starts a courier from Crew HQ in its mail room', () => {
        const path = routeFor(scene, { hq: 'mail' }, { agentId: 'a3', buildingKey: 'b3' })!
        expect(Math.abs(path[0].at[0])).toBeLessThan(CELL / 2)
        expect(path[0].at[1]).toBeGreaterThan(0)
        checkCrossings(path)
    })

    it('ends in the lobby for an agent without a seat', () => {
        const path = routeFor(scene, { agentId: 'a0', buildingKey: 'b0' }, { agentId: 'a126', buildingKey: 'b0' })!
        expect(path.at(-1)!.at[1]).toBe(0)
    })

    it('gives no route to a building that is not drawn', () => {
        expect(routeFor(scene, { agentId: 'a0', buildingKey: 'b0' }, { agentId: 'x', buildingKey: 'gone' })).toBeNull()
    })
})

describe('lobbySpot', () => {
    it('has eight distinct spots inside Crew HQ', () => {
        const spots = Array.from({ length: LOBBY_SPOTS }, (_, i) => lobbySpot(scene, i)!)
        expect(new Set(spots.map((s) => s.join())).size).toBe(LOBBY_SPOTS)
        for (const [x, , z] of spots) expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThan(2.2)
        expect(lobbySpot(scene, LOBBY_SPOTS)).toBeNull()
    })
})
