import { describe, expect, it } from 'vitest'

import { carGreen, Couriers, Flashes, Helicopter, lobbyCouriers, MAX_COURIERS, statusMotion, Traffic, walkOpen } from '../src/renderer/src/crew-blocks/campus/life'
import { campusFrom } from '../src/shared/crew-blocks/campus'
import { HELI_MAX_GAP_MS, HeliClock } from '../src/shared/crew-blocks/motion'
import { LOBBY_SPOTS } from '../src/shared/crew-blocks/routes'
import { sceneFrom, type SceneSpec } from '../src/shared/crew-blocks/scene'
import type { Snapshot } from '../src/shared/crew-blocks/types'

function town(boxes: number, perBox: number): SceneSpec {
    const snapshot: Pick<Snapshot, 'boxes' | 'chief'> & { agents: { id: string; name: string; boxId: string; createdOrder: number; status: 'idle' }[] } = {
        boxes: Array.from({ length: boxes }, (_, b) => ({ id: `b${b}`, name: `Box ${b}`, createdAt: `2026-01-01T00:00:${String(b).padStart(2, '0')}Z` })),
        agents: Array.from({ length: boxes * perBox }, (_, i) => ({ id: `a${i}`, name: `A${i}`, boxId: `b${i % boxes}`, createdOrder: i, status: 'idle' })),
        chief: { status: 'idle' },
    }
    return sceneFrom(campusFrom(snapshot, { untitledBox: 'Untitled Box' }))
}

const scene = town(9, 4)
const job = (from: number, to: number) => ({ from: { agentId: `a${from}`, buildingKey: `b${from % 9}` }, to: { agentId: `a${to}`, buildingKey: `b${to % 9}` }, toAgentId: `a${to}` })

describe('signals', () => {
    it('never gives both streets green, and walkers go with the cars beside them', () => {
        for (let t = 0; t < 28; t += 0.25) {
            expect(carGreen('ns', t) && carGreen('ew', t)).toBe(false)
            expect(walkOpen('ns', t)).toBe(carGreen('ns', t))
        }
        expect(carGreen('ns', 1)).toBe(true)
        expect(carGreen('ew', 8)).toBe(true)
        expect(carGreen('ns', 6.5) || carGreen('ew', 6.5)).toBe(false)
    })
})

describe('couriers', () => {
    it('walks at most 12 at once and merges hand-offs between the same two agents', () => {
        const couriers = new Couriers(scene)
        for (let i = 0; i < 20; i++) couriers.add(job(i, i + 1), false)
        couriers.add(job(0, 1), false)
        couriers.add(job(0, 1), false)
        couriers.add(job(15, 16), false)
        couriers.add(job(15, 16), false)
        const views = couriers.views()
        expect(views).toHaveLength(MAX_COURIERS)
        expect(views.find((courier) => courier.count === 3)).toBeTruthy()
    })

    it('delivers every hand-off: the queued ones start when a courier arrives', () => {
        const couriers = new Couriers(scene)
        for (let i = 0; i < 16; i++) couriers.add(job(i, i + 9), false)
        const reached: string[] = []
        for (let t = 0; t < 400 && couriers.busy; t += 0.1) reached.push(...couriers.step(0.1, t))
        expect(reached.sort()).toEqual(Array.from({ length: 16 }, (_, i) => `a${i + 9}`).sort())
    })

    it('moves nothing with reduced motion: the hand-off arrives at once', () => {
        const couriers = new Couriers(scene)
        expect(couriers.add(job(0, 5), true)).toEqual(['a5'])
        expect(couriers.views()).toEqual([])
    })

    it('waits for the walk signal before a crosswalk', () => {
        const couriers = new Couriers(scene)
        couriers.add(job(0, 4), false)
        let waited = false
        for (let t = 0; t < 120 && couriers.busy; t += 0.05) {
            const before = couriers.views()[0]?.at
            couriers.step(0.05, t)
            const after = couriers.views()[0]?.at
            if (before && after && before.every((v, k) => v === after[k])) waited = true
        }
        expect(waited).toBe(true)
        expect(couriers.busy).toBe(false)
    })

    it('delivers everyone at once when reduced motion turns on', () => {
        const couriers = new Couriers(scene)
        for (let i = 0; i < 14; i++) couriers.add(job(i, i + 9), false)
        expect(couriers.deliverAll().sort()).toEqual(Array.from({ length: 14 }, (_, i) => `a${i + 9}`).sort())
        expect(couriers.busy).toBe(false)
    })

    it('starts a Chief request in HQ\'s mail room', () => {
        const couriers = new Couriers(scene)
        couriers.add({ from: { hq: 'mail' }, to: { agentId: 'a3', buildingKey: 'b3' }, toAgentId: 'a3' }, false)
        expect(couriers.views()).toHaveLength(1)
    })
})

describe('traffic', () => {
    const seeded = () => {
        let seed = 7
        return () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    }

    it('stops every car at a red light: none crosses a red street line', () => {
        const traffic = new Traffic(scene, seeded())
        traffic.setTier(2)
        let t = 0
        for (let i = 0; i < 600; i++, t += 0.05) {
            const before = traffic.views()
            traffic.step(0.05, t, [])
            const after = traffic.views()
            after.forEach((car, k) => {
                if (carGreen(car.axis, t)) return
                const along = car.axis === 'ns' ? 2 : 0
                const lines = car.axis === 'ns' ? scene.streets.z : scene.streets.x
                const from = before[k].at[along]
                const to = car.at[along]
                if (Math.abs(to - from) > 1) return
                for (const line of lines) {
                    const stop = line - car.dir * 2.3
                    expect((from - stop) * car.dir <= 0 && (to - stop) * car.dir > 1e-9).toBe(false)
                }
            })
        }
    })

    it('keeps a gap behind the car ahead and stops for a person on the crosswalk', () => {
        const traffic = new Traffic(scene, seeded())
        traffic.setTier(1)
        const greenNs = 1
        const car = traffic.views().find((view) => view.axis === 'ns')!
        const person: [number, number, number] = [car.at[0], 0, car.at[2] + car.dir * 2]
        traffic.step(0.5, greenNs, [person])
        const moved = traffic.views().find((view) => view.at[0] === car.at[0] && view.axis === 'ns')!
        expect((moved.at[2] - car.at[2]) * car.dir).toBeLessThanOrEqual(0.8 + 1e-9)
    })

    it('never drives a car into a courier', () => {
        const couriers = new Couriers(scene)
        for (let i = 0; i < 12; i++) couriers.add(job(i, (i * 5 + 3) % 36), false)
        const traffic = new Traffic(scene, seeded())
        traffic.setTier(2)
        let t = 0
        for (let i = 0; i < 4000 && couriers.busy; i++, t += 0.05) {
            couriers.step(0.05, t)
            traffic.step(0.05, t, couriers.crossing())
            for (const car of traffic.views()) {
                for (const courier of couriers.views()) {
                    if (courier.at[1] > 0.1) continue
                    const [long, side] = car.axis === 'ns' ? [Math.abs(courier.at[2] - car.at[2]), Math.abs(courier.at[0] - car.at[0])] : [Math.abs(courier.at[0] - car.at[0]), Math.abs(courier.at[2] - car.at[2])]
                    expect(long < 0.8 + 0.11 && side < 0.45 + 0.15).toBe(false)
                }
            }
        }
    })

    it('follows the tier: 0, 6 or 18 cars', () => {
        const traffic = new Traffic(scene, seeded())
        expect(traffic.count).toBe(0)
        traffic.setTier(2)
        expect(traffic.count).toBe(18)
        traffic.setTier(1)
        expect(traffic.count).toBe(6)
    })
})

describe('the rest of town life', () => {
    it('puts one lobby courier per pending request, up to 8', () => {
        expect(lobbyCouriers(scene, 3)).toHaveLength(3)
        expect(lobbyCouriers(scene, 40)).toHaveLength(LOBBY_SPOTS)
    })

    it('lands the helicopter, parks it and flies it away', () => {
        const heli = new Helicopter()
        const pad: [number, number, number] = [0, 10, 0]
        expect(heli.view(pad)).toBeNull()
        heli.arrive()
        expect(heli.view(pad)!.at[1]).toBeGreaterThan(20)
        for (let i = 0; i < 55; i++) heli.step(0.1)
        expect(heli.view(pad)!.at).toEqual(pad)
        for (let i = 0; i < 140; i++) heli.step(0.1)
        expect(heli.flying).toBe(false)
        heli.arrive()
        heli.leaveNow()
        expect(heli.view(pad)).toBeNull()
    })

    it('comes at most once in two hours of front time', () => {
        const clock = new HeliClock(() => 0.5)
        clock.addFrontTime(HELI_MAX_GAP_MS)
        expect(clock.takeVisit()).toBe(true)
        expect(clock.takeVisit()).toBe(false)
    })

    it('hops waiting agents, shakes failing ones, leaves the rest still', () => {
        expect(statusMotion('waiting', 0.3, 0)![1]).toBeGreaterThan(0)
        expect(statusMotion('error', 0.01, 0)![0]).not.toBe(0)
        expect(statusMotion('working', 1, 0)).toBeNull()
    })

    it('lets a room flash fade', () => {
        const flashes = new Flashes()
        flashes.add(['a1'])
        flashes.step(0.6)
        expect(flashes.views()[0].strength).toBeCloseTo(0.5)
        flashes.step(1)
        expect(flashes.busy).toBe(false)
    })
})
