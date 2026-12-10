// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What moves in the town, as numbers: couriers, the lobby, traffic and its signals, the helicopter
// and the agents' status motion. No three.js here, so every rule is tested in Node; `lifeView.ts`
// draws it. Every step takes `dt` in seconds, so a lower frame rate looks the same, only less smooth.

import { FLOOR_H, type Point, type SceneSpec } from '../../../../shared/crew-blocks/scene'
import { LOBBY_SPOTS, lobbySpot, routeFor, type RouteEnd, type Waypoint } from '../../../../shared/crew-blocks/routes'
import { VEHICLES_BY_TIER, type Tier } from '../../../../shared/crew-blocks/motion'
import { HQ_KEY, type StatusLook } from '../../../../shared/crew-blocks/types'

type Axis = 'ns' | 'ew'

export const MAX_COURIERS = 12
const UNIFORMS = 7
const SIGNAL_CYCLE_S = 14
const WALK_SPEED = 2.4
const RIDE_SPEED = 2
const CAR_SPEED = 5
const CAR_GAP = 1.7
// Cars (0.9 wide) keep within 1 of a street's line; couriers walk 1.2 from it.
const LANE = 0.5
// Cars stop this far before the line of the street they cross, behind its crosswalk.
const STOP_BACK = 2.3
const FLASH_S = 1.2

// North-south cars go for 6 s, then 1 s of all red, then east-west cars for 6 s, then 1 s of all red.
export function carGreen(axis: Axis, t: number): boolean {
    const phase = ((t % SIGNAL_CYCLE_S) + SIGNAL_CYCLE_S) % SIGNAL_CYCLE_S
    return axis === 'ns' ? phase < 6 : phase >= 7 && phase < 13
}

// Walking north-south crosses the east-west streets, so it goes while the north-south cars do.
export function walkOpen(walk: Axis, t: number): boolean {
    return carGreen(walk, t)
}

export function statusMotion(status: StatusLook, t: number, phase: number): [number, number] | null {
    if (status === 'waiting') return [0, Math.abs(Math.sin(t * 5 + phase)) * 0.18]
    if (status === 'error') return [Math.sin(t * 38 + phase) * 0.035, 0]
    return null
}

type CourierJob = { from: RouteEnd; to: RouteEnd; toAgentId: string }
export type CourierView = { id: number; at: Point; count: number; uniform: number }

type Courier = { id: number; pair: string; route: Waypoint[]; leg: number; crossing: boolean; held: boolean; at: [number, number, number]; count: number; uniform: number; toAgentId: string }

const endKey = (end: RouteEnd) => ('hq' in end ? 'hq:mail' : end.agentId)

export class Couriers {
    private active: Courier[] = []
    private queue = new Map<string, { job: CourierJob; count: number }>()
    private nextId = 1

    constructor(private scene: SceneSpec) {}

    setScene(scene: SceneSpec): void {
        this.scene = scene
    }

    // Answers the agents reached at once: with reduced motion, or when no path exists.
    add(job: CourierJob, reducedMotion: boolean): string[] {
        if (reducedMotion) return [job.toAgentId]
        const pair = `${endKey(job.from)}>${endKey(job.to)}`
        const walking = this.active.find((courier) => courier.pair === pair)
        if (walking) {
            walking.count++
            return []
        }
        const queued = this.queue.get(pair)
        if (queued) {
            queued.count++
            return []
        }
        if (this.active.length >= MAX_COURIERS) {
            this.queue.set(pair, { job, count: 1 })
            return []
        }
        return this.start(pair, job, 1) ? [] : [job.toAgentId]
    }

    // Moves every courier and answers the agents reached in this step.
    step(dt: number, t: number): string[] {
        const reached: string[] = []
        for (const courier of this.active) {
            let budget = dt
            while (budget > 0 && courier.leg < courier.route.length) {
                const target = courier.route[courier.leg]
                courier.held = false
                if (target.waitFor && !courier.crossing) {
                    if (!walkOpen(target.waitFor, t)) {
                        courier.held = true
                        break
                    }
                    courier.crossing = true
                }
                const speed = target.rideElevator ? RIDE_SPEED : WALK_SPEED
                const gap = Math.hypot(target.at[0] - courier.at[0], target.at[1] - courier.at[1], target.at[2] - courier.at[2])
                const stride = speed * budget
                if (stride >= gap) {
                    courier.at = [...target.at]
                    budget -= gap / speed
                    courier.leg++
                    courier.crossing = false
                } else {
                    for (let k = 0; k < 3; k++) courier.at[k] += ((target.at[k] - courier.at[k]) * stride) / gap
                    budget = 0
                }
            }
            if (courier.leg >= courier.route.length) reached.push(courier.toAgentId)
        }
        this.active = this.active.filter((courier) => courier.leg < courier.route.length)
        for (const [pair, { job, count }] of this.queue) {
            if (this.active.length >= MAX_COURIERS) break
            this.queue.delete(pair)
            if (!this.start(pair, job, count)) reached.push(job.toAgentId)
        }
        return reached
    }

    // Couriers on a crosswalk right now: cars stop for them.
    crossing(): Point[] {
        return this.active.filter((courier) => courier.crossing).map((courier) => courier.at)
    }

    views(): CourierView[] {
        return this.active.map(({ id, at, count, uniform }) => ({ id, at, count, uniform }))
    }

    get busy(): boolean {
        return this.active.length > 0 || this.queue.size > 0
    }

    // Some courier is on the move, not held at a light: worth full smoothness.
    get walking(): boolean {
        return this.active.some((courier) => !courier.held)
    }

    // Reduced motion turned on: every courier walking or queued arrives now.
    deliverAll(): string[] {
        const reached = [...this.active.map((courier) => courier.toAgentId), ...[...this.queue.values()].map(({ job }) => job.toAgentId)]
        this.active = []
        this.queue.clear()
        return reached
    }

    private start(pair: string, job: CourierJob, count: number): boolean {
        const route = routeFor(this.scene, job.from, job.to)
        if (!route || route.length < 2) return false
        const id = this.nextId++
        this.active.push({ id, pair, route, leg: 1, crossing: false, held: false, at: [...route[0].at], count, uniform: id % UNIFORMS, toAgentId: job.toAgentId })
        return true
    }
}

export function lobbyCouriers(scene: SceneSpec, pending: number): Point[] {
    const spots: Point[] = []
    for (let i = 0; i < Math.min(pending, LOBBY_SPOTS); i++) {
        const spot = lobbySpot(scene, i)
        if (spot) spots.push(spot)
    }
    return spots
}

export type VehicleView = { at: Point; axis: Axis; dir: 1 | -1; kind: number }
type Vehicle = { axis: Axis; line: number; dir: 1 | -1; s: number; kind: number }

export class Traffic {
    private vehicles: Vehicle[] = []
    private tier: Tier = 0
    private edge = 0
    private lines: SceneSpec['streets'] = { x: [], z: [] }

    constructor(
        scene: SceneSpec,
        private readonly random: () => number,
    ) {
        this.setScene(scene)
    }

    setScene(scene: SceneSpec): void {
        const edge = scene.bounds.max[0]
        if (edge === this.edge) return
        this.edge = edge
        this.lines = scene.streets
        this.vehicles = []
        this.setTier(this.tier)
    }

    setTier(tier: Tier): void {
        this.tier = tier
        const want = VEHICLES_BY_TIER[tier]
        if (this.vehicles.length > want) this.vehicles.length = want
        while (this.vehicles.length < want) this.spawn()
    }

    step(dt: number, t: number, crossers: readonly Point[]): void {
        const moves = this.vehicles.map((car) => Math.min(CAR_SPEED * dt, Math.max(0, this.room(car, t, crossers))))
        this.vehicles.forEach((car, i) => {
            car.s += car.dir * moves[i]
            if (car.s * car.dir > this.edge) car.s = -this.edge * car.dir
        })
    }

    views(): VehicleView[] {
        return this.vehicles.map((car) => ({ at: this.position(car), axis: car.axis, dir: car.dir, kind: car.kind }))
    }

    // Cars keep to the right: each direction has its own lane beside the street's line.
    private position({ axis, line, dir, s }: Vehicle): Point {
        const across = line + dir * LANE * (axis === 'ns' ? -1 : 1)
        return axis === 'ns' ? [across, 0, s] : [s, 0, across]
    }

    get count(): number {
        return this.vehicles.length
    }

    // How far the car may move before a red light, the car ahead or a person crossing.
    private room(car: Vehicle, t: number, crossers: readonly Point[]): number {
        let room = Infinity
        if (!carGreen(car.axis, t)) {
            for (const cross of car.axis === 'ns' ? this.lines.z : this.lines.x) {
                const ahead = (cross - car.dir * STOP_BACK - car.s) * car.dir
                if (ahead >= 0) room = Math.min(room, ahead)
            }
        }
        for (const other of this.vehicles) {
            if (other === car || other.axis !== car.axis || other.line !== car.line || other.dir !== car.dir) continue
            const gap = (other.s - car.s) * car.dir
            if (gap > 0) room = Math.min(room, gap - CAR_GAP)
        }
        const [carX, , carZ] = this.position(car)
        for (const person of crossers) {
            const beside = car.axis === 'ns' ? Math.abs(person[0] - carX) : Math.abs(person[2] - carZ)
            const ahead = ((car.axis === 'ns' ? person[2] : person[0]) - car.s) * car.dir
            if (beside < 1.4 && ahead > 0 && ahead < 3.5) room = Math.min(room, ahead - 1.2)
        }
        return room
    }

    private spawn(): void {
        const axis: Axis = this.vehicles.length % 2 === 0 ? 'ns' : 'ew'
        const lines = axis === 'ns' ? this.lines.x : this.lines.z
        if (lines.length === 0) return
        const line = lines[Math.floor(this.random() * lines.length)]
        const dir: 1 | -1 = this.random() < 0.5 ? 1 : -1
        let s = (this.random() * 2 - 1) * this.edge
        for (let tries = 0; tries < 8 && this.vehicles.some((car) => car.axis === axis && car.line === line && car.dir === dir && Math.abs(car.s - s) < CAR_GAP * 2); tries++) s = (this.random() * 2 - 1) * this.edge
        this.vehicles.push({ axis, line, dir, s, kind: Math.floor(this.random() * 5) })
    }
}

type HeliState = 'away' | 'landing' | 'parked' | 'leaving'
const HELI_S: Record<Exclude<HeliState, 'away'>, number> = { landing: 5, parked: 8, leaving: 5 }
const HELI_HEIGHT = 24

export class Helicopter {
    private state: HeliState = 'away'
    private elapsed = 0

    arrive(): void {
        if (this.state !== 'away') return
        this.state = 'landing'
        this.elapsed = 0
    }

    step(dt: number): void {
        if (this.state === 'away') return
        this.elapsed += dt
        if (this.elapsed < HELI_S[this.state]) return
        this.elapsed = 0
        this.state = this.state === 'landing' ? 'parked' : this.state === 'parked' ? 'leaving' : 'away'
    }

    leaveNow(): void {
        this.state = 'away'
        this.elapsed = 0
    }

    get flying(): boolean {
        return this.state !== 'away'
    }

    view(pad: Point): { at: Point; rotor: number } | null {
        if (this.state === 'away') return null
        const share = this.elapsed / HELI_S[this.state]
        const lift = this.state === 'landing' ? (1 - share) ** 2 : this.state === 'leaving' ? share ** 2 : 0
        const drift = this.state === 'leaving' ? share * 30 : this.state === 'landing' ? (1 - share) * -30 : 0
        return { at: [pad[0] + drift, pad[1] + lift * HELI_HEIGHT, pad[2] + drift * 0.4], rotor: this.state === 'parked' ? 0.4 : 1 }
    }
}

export function helipad(scene: SceneSpec): Point | null {
    const hq = scene.buildings.find((building) => building.key === HQ_KEY)
    return hq ? [hq.centre[0], hq.levels * FLOOR_H + 0.47, hq.centre[2]] : null
}

export class Flashes {
    private left = new Map<string, number>()

    add(agentIds: readonly string[]): void {
        for (const agentId of agentIds) this.left.set(agentId, FLASH_S)
    }

    step(dt: number): void {
        for (const [agentId, left] of this.left) {
            if (left - dt <= 0) this.left.delete(agentId)
            else this.left.set(agentId, left - dt)
        }
    }

    views(): { agentId: string; strength: number }[] {
        return [...this.left].map(([agentId, left]) => ({ agentId, strength: left / FLASH_S }))
    }

    clear(): void {
        this.left.clear()
    }

    get busy(): boolean {
        return this.left.size > 0
    }
}
