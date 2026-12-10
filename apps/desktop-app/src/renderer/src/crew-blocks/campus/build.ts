// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The 3D campus, built once and then updated by key: a building is rebuilt only when what it shows
// changed, a status change swaps shared materials, and everything removed is disposed. No DOM here
// (labels come from a `LabelMaker`), so the scene runs in Node tests without WebGL.

import { CELL, FLOOR_H, FOOT, type Point, type SceneBuilding, type SceneSpec } from '../../../../shared/crew-blocks/scene'
import type { DecorKind, OfficeTheme } from '../../../../shared/crew-blocks/themes'
import type { StatusLook } from '../../../../shared/crew-blocks/types'
import * as THREE from '../vendor/three.module.min.js'
import type { AtlasCell } from './atlas'

export type LabelStyle = 'sign' | 'hq-sign' | 'roof' | 'waiting' | 'error' | 'offline' | 'helipad' | 'count'
export type LabelMaker = (text: string, style: LabelStyle) => THREE.Texture

export type HqRoom = 'lobby' | 'mail' | 'lounge'

export type BuildingInfo = {
    // The sign: the Box's name, with "+N more" already worded when the building is full.
    sign: string
    theme: OfficeTheme
    worst: 'waiting' | 'error' | null
    // Crew HQ's rooms by level, from the lobby up; empty for a Box building.
    hqRooms: readonly HqRoom[]
}

export type AgentInfo = { status: StatusLook; buddyColour: number }

export type CampusModel = {
    scene: SceneSpec
    buildings: ReadonlyMap<string, BuildingInfo>
    agents: ReadonlyMap<string, AgentInfo>
    // The building each agent works in, seated or in its lobby: where its couriers start and end.
    buildingOf: ReadonlyMap<string, string>
    // Requests waiting on a person: one courier each in Crew HQ's lobby.
    pending: number
}

export type Picked = { kind: 'agent'; agentId: string; point: THREE.Vector3 } | { kind: 'building'; key: string }

type SceneStats = { geometries: number; materials: number; textures: number }

export type CampusScene = {
    root: THREE.Group
    update(model: CampusModel): boolean
    setPictures(pages: readonly THREE.Texture[], cells: ReadonlyMap<string, AtlasCell>): void
    faceCamera(camera: THREE.Camera): void
    // Moves each agent by its status offset this frame; null leaves it at its desk.
    animate(offset: StatusOffset | null): void
    // Working screens flicker: 0 is their usual glow, 1 the brightest.
    flicker(level: number): void
    pick(raycaster: THREE.Raycaster): Picked | null
    agentPoint(agentId: string): THREE.Vector3 | null
    stats(): SceneStats
    dispose(): void
}

type Disposable = { dispose(): void }

// Counts and frees what one part of the scene created.
export class Owned {
    geometries = new Set<THREE.BufferGeometry>()
    materials = new Set<THREE.Material>()
    textures = new Set<THREE.Texture>()
    // An instanced mesh holds its own GPU buffers (matrices, colours), freed only by its dispose().
    meshes = new Set<THREE.InstancedMesh>()

    geometry<T extends THREE.BufferGeometry>(item: T): T {
        this.geometries.add(item)
        return item
    }
    material<T extends THREE.Material>(item: T): T {
        this.materials.add(item)
        return item
    }
    texture<T extends THREE.Texture>(item: T): T {
        this.textures.add(item)
        return item
    }
    mesh(item: THREE.InstancedMesh): THREE.InstancedMesh {
        this.meshes.add(item)
        return item
    }
    dispose(): void {
        for (const set of [this.meshes, this.geometries, this.materials, this.textures] as Set<Disposable>[]) {
            for (const item of set) item.dispose()
            set.clear()
        }
    }
}

const FACE = 1.3
const NO_OFFSET: [number, number] = [0, 0]
type StatusOffset = (agentId: string, status: StatusLook) => [number, number] | null
const SEAT_SIZE = 1.05
const DESK_H = 0.42
const STATUS_LOOKS: readonly StatusLook[] = ['working', 'waiting', 'error', 'idle', 'offline']
const PANE: Record<StatusLook, [number, number]> = { working: [0xffe2a8, 0.7], idle: [0xffe7b8, 0.35], waiting: [0xff8a1f, 1.1], error: [0xe5484d, 1.1], offline: [0x111522, 0] }
const SCREEN: Record<StatusLook, [number, number]> = { working: [0x8fe3ff, 1.6], idle: [0x6c7da3, 0.5], waiting: [0xffb066, 1.4], error: [0xff4d4d, 1.6], offline: [0x000000, 0] }
const SIDES: readonly [number, number][] = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
]

// What every building shares: geometries by size, materials by colour, theme and status.
class Kit {
    owned = new Owned()
    private geometries = new Map<string, THREE.BufferGeometry>()
    private materials = new Map<string, THREE.Material>()
    panes: Record<StatusLook, THREE.MeshStandardMaterial>
    screens: Record<StatusLook, THREE.MeshStandardMaterial>
    marks: Partial<Record<StatusLook, THREE.SpriteMaterial>>

    constructor(label: LabelMaker) {
        this.panes = Object.fromEntries(STATUS_LOOKS.map((look) => [look, this.owned.material(new THREE.MeshStandardMaterial({ color: 0x3a3f52, emissive: PANE[look][0], emissiveIntensity: PANE[look][1], roughness: 0.9 }))])) as Record<StatusLook, THREE.MeshStandardMaterial>
        this.screens = Object.fromEntries(STATUS_LOOKS.map((look) => [look, this.owned.material(new THREE.MeshStandardMaterial({ color: 0x0b0e18, emissive: SCREEN[look][0], emissiveIntensity: SCREEN[look][1] }))])) as Record<StatusLook, THREE.MeshStandardMaterial>
        this.marks = {}
        for (const look of ['waiting', 'error', 'offline'] as const) {
            const map = this.owned.texture(label(look === 'waiting' ? '!' : look === 'error' ? '×' : 'zz', look))
            this.marks[look] = this.owned.material(new THREE.SpriteMaterial({ map, depthWrite: false }))
        }
    }

    box(w: number, h: number, d: number): THREE.BufferGeometry {
        return this.cached(`box:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}`, () => new THREE.BoxGeometry(w, h, d))
    }
    cylinder(top: number, bottom: number, h: number, segments = 16): THREE.BufferGeometry {
        return this.cached(`cyl:${top}:${bottom}:${h}:${segments}`, () => new THREE.CylinderGeometry(top, bottom, h, segments))
    }
    sphere(r: number): THREE.BufferGeometry {
        return this.cached(`sphere:${r}`, () => new THREE.SphereGeometry(r, 12, 8))
    }
    circle(r: number): THREE.BufferGeometry {
        return this.cached(`circle:${r.toFixed(3)}`, () => new THREE.CircleGeometry(r, 24))
    }
    plane(w: number, h: number): THREE.BufferGeometry {
        return this.cached(`plane:${w.toFixed(3)}:${h.toFixed(3)}`, () => new THREE.PlaneGeometry(w, h))
    }
    // A material by colour and finish; the same arguments give the same material.
    mat(color: number, finish: { roughness?: number; metalness?: number; emissive?: number; emissiveIntensity?: number; transparent?: boolean; opacity?: number } = {}): THREE.MeshStandardMaterial {
        const key = `mat:${color}:${JSON.stringify(finish)}`
        let found = this.materials.get(key) as THREE.MeshStandardMaterial | undefined
        if (!found) {
            found = this.owned.material(new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...finish, depthWrite: !finish.transparent }))
            this.materials.set(key, found)
        }
        return found
    }
    deskMat(theme: OfficeTheme): THREE.MeshStandardMaterial {
        const glass = theme.deskStyle === 'glass'
        return this.mat(theme.desk, { roughness: glass ? 0.1 : 0.5, metalness: theme.deskStyle === 'steel' ? 0.6 : 0, transparent: glass, opacity: glass ? 0.55 : 1 })
    }

    private cached(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
        let found = this.geometries.get(key)
        if (!found) {
            found = this.owned.geometry(make())
            this.geometries.set(key, found)
        }
        return found
    }
}

type SeatView = { agentId: string; point: THREE.Vector3; pane: THREE.Mesh; screen: THREE.Mesh; mark: THREE.Sprite }
type WallSide = { group: THREE.Group; normal: THREE.Vector3; centre: THREE.Vector3 }
type BuildingView = { key: string; signature: string; group: THREE.Group; owned: Owned; seats: SeatView[]; walls: WallSide[]; beacon: THREE.Mesh; sign: THREE.Sprite }

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
    const made = new THREE.Mesh(geometry, material)
    made.position.set(x, y, z)
    made.castShadow = true
    made.receiveShadow = true
    return made
}

function decor(kit: Kit, kind: DecorKind, theme: OfficeTheme): THREE.Group {
    const group = new THREE.Group()
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => group.add(mesh(geometry, material, x, y, z))
    const dark = kit.mat(0x1b1f2c)
    if (kind === 'tv') {
        add(kit.box(0.95, 0.56, 0.04), dark, 0, 1.35, 0.02)
        add(kit.plane(0.88, 0.5), kit.mat(0x101426, { emissive: 0x3fa7ff, emissiveIntensity: 0.5 }), 0, 1.35, 0.045)
    } else if (kind === 'art') {
        add(kit.box(0.6, 0.44, 0.03), kit.mat(0x2b2f3d), 0, 1.45, 0.015)
        add(kit.box(0.52, 0.36, 0.01), kit.mat(theme.rug, { roughness: 1 }), 0, 1.45, 0.035)
    } else if (kind === 'shelf') {
        add(kit.box(0.8, 1.3, 0.26), kit.mat(0x6b4630), 0, 0.74, 0.13)
        const spines = [0xd2232a, 0x3fa7ff, 0xf3a53b, 0x22b8a0, 0xffffff, 0x4a35ec]
        for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) add(kit.box(0.09, 0.28, 0.18), kit.mat(spines[(row + i) % 6]), -0.3 + i * 0.12, 0.32 + row * 0.4, 0.17)
    } else if (kind === 'board') {
        add(kit.box(1.1, 0.66, 0.03), kit.mat(0xf7f7f9), 0, 1.35, 0.015)
        const notes = [0xffe066, 0x8fe3ff, 0xffa8c5, 0xb2f2bb]
        for (let i = 0; i < 4; i++) add(kit.box(0.16, 0.16, 0.01), kit.mat(notes[i]), -0.36 + i * 0.24, 1.42 + (i % 2) * 0.12, 0.035)
    } else if (kind === 'clock') {
        const face = mesh(kit.cylinder(0.17, 0.17, 0.04, 24), kit.mat(0xffffff), 0, 1.75, 0.02)
        face.rotation.x = Math.PI / 2
        group.add(face)
        add(kit.box(0.02, 0.12, 0.01), dark, 0, 1.79, 0.045)
    } else if (kind === 'neon') {
        const glow = kit.mat(theme.rug, { emissive: theme.rug, emissiveIntensity: 1.6 })
        add(kit.box(1, 0.06, 0.04), glow, 0, 1.85, 0.03)
        add(kit.box(0.06, 0.5, 0.04), glow, -0.47, 1.6, 0.03)
    } else {
        add(kit.box(0.55, 1.5, 0.4), kit.mat(0x15171f, { metalness: 0.5 }), 0, 0.84, 0.2)
        const led = kit.mat(0x2dff6a, { emissive: 0x2dff6a, emissiveIntensity: 1.5 })
        for (let i = 0; i < 9; i++) add(kit.box(0.04, 0.04, 0.01), led, -0.18 + (i % 3) * 0.1, 0.4 + Math.floor(i / 3) * 0.4, 0.405)
    }
    return group
}

function desk(kit: Kit, theme: OfficeTheme, group: THREE.Group, x: number, y: number, z: number): number {
    const top = kit.deskMat(theme)
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, px: number, py: number, pz: number) => group.add(mesh(geometry, material, x + px, y + py, z + pz))
    const s = SEAT_SIZE
    if (theme.deskStyle === 'round') {
        add(kit.cylinder(s * 0.42, s * 0.42, 0.05, 24), top, 0, DESK_H, 0)
        add(kit.cylinder(0.05, 0.12, DESK_H, 10), kit.mat(0x1b1f2c), 0, DESK_H / 2, 0)
        return DESK_H
    }
    if (theme.deskStyle === 'standing') {
        const h = DESK_H + 0.3
        add(kit.box(s * 0.9, 0.05, s * 0.4), top, 0, h, 0)
        for (const side of [-1, 1]) add(kit.box(0.06, h, 0.06), kit.mat(0x8a8f9c, { metalness: 0.6 }), side * s * 0.38, h / 2, 0)
        return h
    }
    if (theme.deskStyle === 'steel') {
        add(kit.box(s, 0.06, s * 0.42), top, 0, DESK_H, 0)
        for (const side of [-1, 1]) add(kit.box(0.05, DESK_H, s * 0.4), kit.mat(0x2b2f3d, { metalness: 0.6 }), side * s * 0.46, DESK_H / 2, 0)
        return DESK_H
    }
    if (theme.deskStyle === 'glass') {
        add(kit.box(s * 0.95, 0.04, s * 0.42), top, 0, DESK_H, 0)
        for (const side of [-1, 1]) for (const depth of [-1, 1]) add(kit.box(0.03, DESK_H, 0.03), kit.mat(0xd8dbe3, { metalness: 0.8 }), side * s * 0.44, DESK_H / 2, depth * s * 0.18)
        return DESK_H
    }
    add(kit.box(s * 0.95, 0.06, s * 0.42), top, 0, DESK_H, 0)
    add(kit.box(s * 0.3, DESK_H, s * 0.38), top, -s * 0.3, DESK_H / 2, 0)
    add(kit.box(0.04, DESK_H, s * 0.38), top, s * 0.44, DESK_H / 2, 0)
    return DESK_H
}

function hqRoom(kit: Kit, group: THREE.Group, room: HqRoom, wide: number, y: number): void {
    const put = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, yy: number, z: number) => group.add(mesh(geometry, material, x, y + yy, z))
    const plant = (x: number, z: number) => {
        put(kit.box(0.2, 0.3, 0.2), kit.mat(0xf0ece4), x, 0.23, z)
        put(kit.sphere(0.25), kit.mat(0x3f9a52), x, 0.55, z)
    }
    const sofa = kit.mat(0x5a6b8c, { roughness: 0.9 })
    if (room === 'lobby') {
        put(kit.box(1.6, 0.5, 0.45), kit.mat(0xffffff, { roughness: 0.3 }), -wide * 0.22, 0.33, wide * 0.12)
        put(kit.box(1.62, 0.05, 0.5), kit.mat(0x4a35ec), -wide * 0.22, 0.6, wide * 0.12)
        put(kit.box(0.9, 0.5, 0.03), kit.mat(0x4a35ec, { emissive: 0x4a35ec, emissiveIntensity: 0.5 }), -wide * 0.22, 1.4, -wide * 0.45)
        for (const x of [wide * 0.22, wide * 0.34]) put(kit.box(0.32, 0.28, 0.32), sofa, x, 0.22, wide * 0.3)
        plant(wide * 0.4, -wide * 0.1)
    } else if (room === 'mail') {
        for (const x of [-wide * 0.3, wide * 0.3]) {
            put(kit.box(1.1, 1.3, 0.3), kit.mat(0x8a8f9c, { metalness: 0.5 }), x, 0.73, -wide * 0.4)
            for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) put(kit.box(0.18, 0.16, 0.2), kit.mat([0xc08a52, 0xd9b45a, 0xfafafa][(i + row) % 3]), x - 0.4 + i * 0.26, 0.25 + row * 0.42, -wide * 0.37)
        }
        put(kit.box(wide * 0.6, 0.08, 0.4), kit.mat(0x2b2f3d), 0, 0.4, wide * 0.18)
        for (let i = 0; i < 5; i++) put(kit.box(0.18, 0.14, 0.18), kit.mat(0xc08a52), -wide * 0.24 + i * wide * 0.12, 0.51, wide * 0.18)
    } else {
        put(kit.box(wide * 0.5, 0.3, 0.45), sofa, 0, 0.23, -wide * 0.25)
        put(kit.box(wide * 0.5, 0.3, 0.12), sofa, 0, 0.45, -wide * 0.36)
        put(kit.cylinder(0.35, 0.35, 0.06, 20), kit.mat(0x6b4630), 0, 0.32, 0)
        plant(wide * 0.38, wide * 0.32)
        plant(-wide * 0.38, wide * 0.32)
    }
}

function signatureOf(building: SceneBuilding, info: BuildingInfo): string {
    return JSON.stringify([building.centre, building.levels, building.seats.map((seat) => [seat.agentId, seat.desk]), info.sign, info.theme.name, info.hqRooms])
}

function buildBuilding(kit: Kit, label: LabelMaker, building: SceneBuilding, info: BuildingInfo, statusOf: (agentId: string) => StatusLook): BuildingView {
    const owned = new Owned()
    const group = new THREE.Group()
    group.position.set(building.centre[0], 0, building.centre[2])
    const theme = info.theme
    const hue = building.hq ? 0x4a35ec : theme.wall
    const facadeMat = kit.mat(hue, { roughness: 0.35, metalness: 0.25 })
    const wallMat = kit.mat(theme.wall, { roughness: 0.9 })
    const floorMat = kit.mat(theme.floor, { roughness: 0.75 })
    const rugMat = kit.mat(theme.rug, { roughness: 1 })
    const trim = kit.mat(0xf4f5fa, { roughness: 0.7 })
    const walls: WallSide[] = SIDES.map(([nx, nz]) => {
        const side = new THREE.Group()
        group.add(side)
        return { group: side, normal: new THREE.Vector3(nx, 0, nz), centre: new THREE.Vector3(building.centre[0] + (nx * FOOT) / 2, 0, building.centre[2] + (nz * FOOT) / 2) }
    })

    group.add(mesh(kit.box(FOOT + 0.4, 0.25, FOOT + 0.4), kit.mat(0x2b2f3d, { roughness: 0.3, metalness: 0.4 }), 0, 0.125, 0))
    group.add(mesh(kit.box(1, 0.6, 0.05), kit.mat(0xffe7b8, { emissive: 0xffd98a, emissiveIntensity: 0.6 }), 0, 0.55, FOOT / 2 + 0.03))

    const seatFloors = new Set(building.seats.map((seat) => Math.round(seat.desk[1] / FLOOR_H)))
    for (let level = 0; level < building.levels; level++) {
        const y = level * FLOOR_H
        const top = level === building.levels - 1
        const wide = top && level > 0 && (building.hq || building.levels > 2) ? FOOT * 0.82 : FOOT
        group.add(mesh(kit.box(wide, 0.08, wide), floorMat, 0, y + 0.29, 0))
        group.add(mesh(kit.box(wide * 0.46, 0.01, wide * 0.3), rugMat, 0, y + 0.335, wide * 0.05))
        SIDES.forEach(([nx, nz], index) => {
            const t = 0.08
            const h = FLOOR_H - 0.08
            const outer = mesh(kit.box(nz ? wide : t, h, nz ? t : wide), facadeMat, (nx * (wide - t)) / 2, y + 0.33 + h / 2, (nz * (wide - t)) / 2)
            const inner = mesh(kit.box(nz ? wide - 2 * t : 0.02, h, nz ? 0.02 : wide - 2 * t), wallMat, nx * (wide / 2 - t - 0.011), y + 0.33 + h / 2, nz * (wide / 2 - t - 0.011))
            const piece = decor(kit, theme.decor[(index + level) % theme.decor.length], theme)
            const reach = wide / 2 - t - 0.025
            const across = (index % 2 ? 0.3 : -0.3) * wide
            piece.position.set(nx ? nx * reach : across, y + 0.33, nz ? nz * reach : across)
            piece.rotation.y = Math.atan2(-nx, -nz)
            walls[index].group.add(outer, inner, piece)
        })
        group.add(mesh(kit.box(wide + 0.08, 0.1, wide + 0.08), trim, 0, y + FLOOR_H + 0.29, 0))
        const room = info.hqRooms[level]
        if (room && !seatFloors.has(level)) hqRoom(kit, group, room, wide, y + 0.29)
    }

    const seats: SeatView[] = []
    for (const seat of building.seats) {
        const x = seat.desk[0] - building.centre[0]
        const z = seat.desk[2] - building.centre[2]
        const y = seat.desk[1] + 0.33
        const status = statusOf(seat.agentId)
        const pane = mesh(kit.circle(SEAT_SIZE * 0.55), kit.panes[status], x, y + 0.01, z)
        pane.rotation.x = -Math.PI / 2
        group.add(pane)
        const deskH = desk(kit, theme, group, x, y, z - 0.45)
        group.add(mesh(kit.box(SEAT_SIZE * 0.3, SEAT_SIZE * 0.2, 0.03), kit.mat(0x1b1f2c), x + SEAT_SIZE * 0.3, y + deskH + 0.15, z - 0.6))
        const screen = mesh(kit.plane(SEAT_SIZE * 0.32, SEAT_SIZE * 0.18), kit.screens[status], x + SEAT_SIZE * 0.3, y + deskH + 0.15, z - 0.584)
        group.add(screen)
        const mark = new THREE.Sprite(kit.marks[status] ?? kit.marks.waiting)
        mark.visible = !!kit.marks[status]
        mark.position.set(x + 0.4, y + FACE + 0.05, z)
        mark.scale.setScalar(0.34)
        mark.renderOrder = 3
        group.add(mark)
        seats.push({ agentId: seat.agentId, point: new THREE.Vector3(seat.desk[0], y, seat.desk[2]), pane, screen, mark })
    }

    const shaftH = building.levels * FLOOR_H
    const ex = building.elevator.x - building.centre[0]
    const ez = building.elevator.z - building.centre[2]
    const shaft = mesh(kit.box(0.78, shaftH, 0.78), kit.mat(0xcfe6ff, { roughness: 0.05, transparent: true, opacity: 0.18 }), ex, shaftH / 2 + 0.25, ez)
    shaft.renderOrder = 2
    shaft.castShadow = false
    group.add(shaft)
    group.add(mesh(kit.box(0.64, 1.05, 0.64), kit.mat(0xd9b45a, { metalness: 0.7, roughness: 0.3, transparent: true, opacity: 0.5 }), ex, 0.85, ez))

    const roofY = building.levels * FLOOR_H + 0.29
    const roofWide = building.levels > 1 ? FOOT * 0.82 + 0.1 : FOOT + 0.1
    group.add(mesh(kit.box(roofWide, 0.18, roofWide), building.hq ? kit.mat(0x4a35ec, { emissive: 0x2a1aa0, emissiveIntensity: 0.3 }) : trim, 0, roofY + 0.09, 0))
    const above = roofY + 0.18
    let beaconAt: Point = [0.7, above + 0.35, 0.7]
    if (building.hq) {
        group.add(mesh(kit.cylinder(1.1, 1.1, 0.08, 32), kit.mat(0x2d3142), 0, above + 0.04, 0))
        const pad = new THREE.Mesh(kit.circle(0.6), owned.material(new THREE.MeshBasicMaterial({ map: owned.texture(label('H', 'helipad')) })))
        pad.rotation.x = -Math.PI / 2
        pad.position.set(0, above + 0.09, 0)
        group.add(pad)
        group.add(mesh(kit.cylinder(0.04, 0.12, 2.2, 8), trim, FOOT * 0.3, above + 1.1, -FOOT * 0.3))
        beaconAt = [FOOT * 0.3, above + 2.25, -FOOT * 0.3]
    } else {
        group.add(mesh(kit.cylinder(0.03, 0.06, 1.8, 8), kit.mat(0xb8bcc8), -0.8, above + 0.9, -0.8))
    }
    const beacon = mesh(kit.sphere(0.2), beaconMat(kit, info.worst), ...beaconAt)
    group.add(beacon)

    const signMap = owned.texture(label(info.sign, building.hq ? 'hq-sign' : 'sign'))
    const sign = new THREE.Sprite(owned.material(new THREE.SpriteMaterial({ map: signMap, depthTest: false })))
    sign.position.set(0, above + (building.hq ? 3 : 2.2), 0)
    sign.scale.set(3.8, 0.72, 1)
    sign.renderOrder = 10
    sign.userData = { buildingKey: building.key }
    group.add(sign)

    return { key: building.key, signature: '', group, owned, seats, walls, beacon, sign }
}

function beaconMat(kit: Kit, worst: BuildingInfo['worst']): THREE.Material {
    if (worst === 'error') return kit.mat(0x333333, { emissive: 0xe5484d, emissiveIntensity: 3 })
    if (worst === 'waiting') return kit.mat(0x333333, { emissive: 0xff8a1f, emissiveIntensity: 3 })
    return kit.mat(0x333333, { emissive: 0xff8a1f, emissiveIntensity: 0 })
}

// Ground, streets, crosswalks, lamps and trees: rebuilt only when the town's size changes.
function buildGround(kit: Kit, spec: SceneSpec): { group: THREE.Group; owned: Owned } {
    const owned = new Owned()
    const group = new THREE.Group()
    const edge = spec.bounds.max[0]
    const span = edge * 2
    group.add(mesh(kit.box(span, 1.2, span), kit.mat(0x3a3f4d, { roughness: 0.95 }), 0, -0.6, 0))
    group.add(mesh(kit.box(span + 0.6, 3, span + 0.6), kit.mat(0x6b5a48, { roughness: 1 }), 0, -2.7, 0))

    const reach = Math.round(edge / CELL - 0.5)
    const walk = kit.mat(0xc9ccd6, { roughness: 0.9 })
    const plaza = kit.mat(0xd9d4ee)
    const lawn = kit.mat(0x6fbf73)
    for (let col = -reach; col <= reach; col++) {
        for (let row = -reach; row <= reach; row++) {
            const hq = col === 0 && row === 0
            group.add(mesh(kit.box(CELL - 2.6, 0.25, CELL - 2.6), hq ? plaza : walk, col * CELL, 0.125, row * CELL))
            if (hq) group.add(mesh(kit.box(CELL - 4, 0.06, CELL - 4), lawn, 0, 0.28, (CELL - 4) / 2 + FOOT / 2 > CELL / 2 ? 0 : 0))
        }
    }

    const matrix = new THREE.Matrix4()
    const turn = new THREE.Matrix4().makeRotationY(Math.PI / 2)
    const instanced = (geometry: THREE.BufferGeometry, material: THREE.Material, places: readonly (readonly [number, number, number, boolean])[]) => {
        const many = owned.mesh(new THREE.InstancedMesh(geometry, material, Math.max(1, places.length)))
        many.count = places.length
        places.forEach(([x, y, z, rotated], i) => {
            matrix.makeTranslation(x, y, z)
            if (rotated) matrix.multiply(turn)
            many.setMatrixAt(i, matrix)
        })
        many.receiveShadow = true
        group.add(many)
        return many
    }

    const lanes: [number, number, number, boolean][] = []
    for (const line of spec.streets.x) for (let s = -reach * 6; s <= reach * 6; s++) lanes.push([line, 0.02, s * 1.6, false], [s * 1.6, 0.02, line, true])
    instanced(kit.box(0.12, 0.02, 0.7), kit.mat(0xf2e6b8, { roughness: 0.6 }), lanes)

    const stripes: [number, number, number, boolean][] = []
    for (const crossing of spec.crosswalks) {
        for (let k = -2; k <= 2; k++) {
            if (crossing.walk === 'ew') stripes.push([crossing.at[0] + k * 0.48, 0.015, crossing.at[2], false])
            else stripes.push([crossing.at[0], 0.015, crossing.at[2] + k * 0.48, true])
        }
    }
    instanced(kit.box(0.26, 0.025, 0.5), kit.mat(0xf4f4f0, { roughness: 0.6 }), stripes)

    const poles: [number, number, number, boolean][] = []
    const bulbs: [number, number, number, boolean][] = []
    const trunks: [number, number, number, boolean][] = []
    const crowns: [number, number, number, boolean][] = []
    for (let col = -reach; col <= reach; col++) {
        for (let row = -reach; row <= reach; row++) {
            for (const [dx, dz] of SIDES.map(([a, b]) => [a || b, b || -a])) {
                const x = col * CELL + dx * (CELL / 2 - 2)
                const z = row * CELL + dz * (CELL / 2 - 2)
                poles.push([x, 1, z, false])
                bulbs.push([x, 1.85, z, false])
                if ((col * 7 + row * 3 + dx + dz * 2 + 20) % 3 === 0 || (col === 0 && row === 0)) {
                    const tx = col * CELL + dx * (CELL / 2 - 2.4) + dz * 0.4
                    const tz = row * CELL + dz * (CELL / 2 - 2.4)
                    trunks.push([tx, 0.55, tz, false])
                    crowns.push([tx, 1.15, tz, false])
                }
            }
        }
    }
    instanced(kit.box(0.12, 1.6, 0.12), kit.mat(0x2b2f3d), poles)
    instanced(kit.sphere(0.18), kit.mat(0xfff1c2, { emissive: 0xffd27a, emissiveIntensity: 0.4 }), bulbs)
    instanced(kit.box(0.15, 0.6, 0.15), kit.mat(0x6b4630), trunks)
    instanced(kit.sphere(0.5), kit.mat(0x4fa35a), crowns)
    return { group, owned }
}

const ATLAS_VERTEX = `attribute vec3 atlasCell;
`

// A plane per agent picture, one instanced mesh per atlas page; each instance reads its own cell.
function atlasMaterial(page: THREE.Texture, owned: Owned): THREE.MeshBasicMaterial {
    const material = owned.material(new THREE.MeshBasicMaterial({ map: page, transparent: true, alphaTest: 0.05, side: THREE.DoubleSide }))
    material.onBeforeCompile = (shader) => {
        shader.vertexShader = ATLAS_VERTEX + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvMapUv = atlasCell.xy + uv * atlasCell.z;')
    }
    return material
}

export function buildCampus(label: LabelMaker): CampusScene {
    const root = new THREE.Group()
    const kit = new Kit(label)
    const views = new Map<string, BuildingView>()
    let ground: { group: THREE.Group; owned: Owned; edge: number } | null = null
    let model: CampusModel | null = null
    let pictures: { pages: readonly THREE.Texture[]; cells: ReadonlyMap<string, AtlasCell> } = { pages: [], cells: new Map() }
    const people = { group: new THREE.Group(), owned: new Owned(), meshes: [] as { mesh: THREE.InstancedMesh; agents: string[] }[] }
    root.add(people.group)
    const faceGeometry = kit.owned.geometry(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0))
    const buddyGeometry = kit.box(0.55, 0.55, 0.55)
    let yaw = 0

    const statusOf = (agentId: string): StatusLook => model?.agents.get(agentId)?.status ?? 'idle'
    const seatPoints = () => [...views.values()].flatMap((view) => view.seats)
    let seatOf = new Map<string, SeatView>()
    let offsetNow: StatusOffset | null = null
    let offsetLast = new Set<string>()
    const matrix = new THREE.Matrix4()
    const rotation = new THREE.Quaternion()
    const yAxis = new THREE.Vector3(0, 1, 0)
    const place = new THREE.Vector3()
    const size = new THREE.Vector3()

    function placePeople(): void {
        for (const { mesh: many } of people.meshes) people.group.remove(many)
        people.meshes = []
        people.owned.dispose()
        const seats = seatPoints()
        seatOf = new Map(seats.map((seat) => [seat.agentId, seat]))
        const byPage = new Map<number, typeof seats>()
        const buddies: typeof seats = []
        for (const seat of seats) {
            const cell = pictures.cells.get(seat.agentId)
            if (cell && pictures.pages[cell.page]) byPage.set(cell.page, [...(byPage.get(cell.page) ?? []), seat])
            else buddies.push(seat)
        }
        for (const [page, onPage] of byPage) {
            const geometry = people.owned.geometry(faceGeometry.clone())
            const cells = new Float32Array(onPage.length * 3)
            onPage.forEach((seat, i) => {
                const cell = pictures.cells.get(seat.agentId)!
                cells.set([cell.u, cell.v, cell.size], i * 3)
            })
            geometry.setAttribute('atlasCell', new THREE.InstancedBufferAttribute(cells, 3))
            const many = people.owned.mesh(new THREE.InstancedMesh(geometry, atlasMaterial(pictures.pages[page], people.owned), onPage.length))
            people.meshes.push({ mesh: many, agents: onPage.map((seat) => seat.agentId) })
        }
        if (buddies.length > 0) {
            const many = people.owned.mesh(new THREE.InstancedMesh(buddyGeometry, people.owned.material(new THREE.MeshStandardMaterial({ roughness: 0.6 })), buddies.length))
            const colour = new THREE.Color()
            buddies.forEach((seat, i) => many.setColorAt(i, colour.setHex(model?.agents.get(seat.agentId)?.buddyColour ?? 0x7d8cff)))
            people.meshes.push({ mesh: many, agents: buddies.map((seat) => seat.agentId) })
        }
        // Pictures turn to face the camera, and shadows are drawn only when the town changes.
        for (const { mesh: many } of people.meshes) people.group.add(many)
        orientPeople()
    }

    // `onlyMoved` rewrites just the agents moving now or last frame: the per-frame path of status motion.
    function orientPeople(onlyMoved = false): void {
        rotation.setFromAxisAngle(yAxis, yaw)
        const movedNow = new Set<string>()
        for (const { mesh: many, agents } of people.meshes) {
            const cube = many.geometry === buddyGeometry
            const scale = cube ? 1 : FACE
            size.set(scale, scale, scale)
            let touched = false
            agents.forEach((agentId, i) => {
                const offset = offsetNow?.(agentId, statusOf(agentId)) ?? null
                if (offset) movedNow.add(agentId)
                if (onlyMoved && !offset && !offsetLast.has(agentId)) return
                const point = seatOf.get(agentId)!.point
                const [dx, dy] = offset ?? NO_OFFSET
                matrix.compose(place.set(point.x + dx, point.y + dy + (cube ? 0.3 : 0.05), point.z), rotation, size)
                many.setMatrixAt(i, matrix)
                touched = true
            })
            if (!touched) continue
            many.instanceMatrix.needsUpdate = true
            if (!onlyMoved) many.computeBoundingSphere()
        }
        offsetLast = movedNow
    }

    // Answers whether anything was built or removed, so the caller knows to redraw shadows.
    function update(next: CampusModel): boolean {
        model = next
        const edge = next.scene.bounds.max[0]
        let groundMoved = false
        if (!ground || ground.edge !== edge) {
            groundMoved = true
            if (ground) {
                root.remove(ground.group)
                ground.owned.dispose()
            }
            ground = { ...buildGround(kit, next.scene), edge }
            root.add(ground.group)
        }
        const keep = new Set<string>()
        let peopleMoved = false
        for (const building of next.scene.buildings) {
            const info = next.buildings.get(building.key)
            if (!info) continue
            keep.add(building.key)
            const signature = signatureOf(building, info)
            const old = views.get(building.key)
            if (old && old.signature === signature) {
                old.beacon.material = beaconMat(kit, info.worst)
                for (const seat of old.seats) {
                    const status = statusOf(seat.agentId)
                    seat.pane.material = kit.panes[status]
                    seat.screen.material = kit.screens[status]
                    seat.mark.visible = !!kit.marks[status]
                    if (kit.marks[status]) seat.mark.material = kit.marks[status]
                }
                continue
            }
            if (old) {
                root.remove(old.group)
                old.owned.dispose()
            }
            const view = buildBuilding(kit, label, building, info, statusOf)
            view.signature = signature
            views.set(building.key, view)
            root.add(view.group)
            peopleMoved = true
        }
        for (const [key, view] of views) {
            if (keep.has(key)) continue
            root.remove(view.group)
            view.owned.dispose()
            views.delete(key)
            peopleMoved = true
        }
        if (peopleMoved) placePeople()
        else for (const { mesh: many, agents } of people.meshes) if (many.instanceColor) updateBuddyColours(many, agents)
        return groundMoved || peopleMoved
    }

    function updateBuddyColours(many: THREE.InstancedMesh, agents: string[]): void {
        const colour = new THREE.Color()
        agents.forEach((agentId, i) => many.setColorAt(i, colour.setHex(model?.agents.get(agentId)?.buddyColour ?? 0x7d8cff)))
        if (many.instanceColor) many.instanceColor.needsUpdate = true
    }

    const toCamera = new THREE.Vector3()
    function faceCamera(camera: THREE.Camera): void {
        for (const view of views.values()) {
            for (const side of view.walls) {
                toCamera.subVectors(camera.position, side.centre)
                toCamera.y = 0
                side.group.visible = toCamera.normalize().dot(side.normal) < 0.25
            }
        }
        const nextYaw = Math.atan2(camera.position.x, camera.position.z)
        if (Math.abs(nextYaw - yaw) > 0.01) {
            yaw = nextYaw
            orientPeople()
        }
    }

    function pick(raycaster: THREE.Raycaster): Picked | null {
        const targets: THREE.Object3D[] = people.meshes.map(({ mesh: many }) => many)
        for (const view of views.values()) {
            targets.push(view.sign)
            for (const side of view.walls) if (side.group.visible) targets.push(side.group)
        }
        const hit = raycaster.intersectObjects(targets, true).find((found) => found.object.visible)
        if (!hit) return null
        const owner = people.meshes.find(({ mesh: many }) => many === hit.object)
        if (owner && hit.instanceId !== undefined) {
            const agentId = owner.agents[hit.instanceId]
            return { kind: 'agent', agentId, point: agentPoint(agentId) ?? hit.point }
        }
        const key = (hit.object.userData as { buildingKey?: string }).buildingKey
        return key ? { kind: 'building', key } : null
    }

    function agentPoint(agentId: string): THREE.Vector3 | null {
        const seat = seatOf.get(agentId)
        return seat ? seat.point.clone().setY(seat.point.y + FACE / 2) : null
    }

    function stats(): SceneStats {
        const all = [kit.owned, people.owned, ...(ground ? [ground.owned] : []), ...[...views.values()].map((view) => view.owned)]
        return {
            geometries: all.reduce((sum, owned) => sum + owned.geometries.size, 0),
            materials: all.reduce((sum, owned) => sum + owned.materials.size, 0),
            textures: all.reduce((sum, owned) => sum + owned.textures.size, 0),
        }
    }

    function dispose(): void {
        for (const view of views.values()) view.owned.dispose()
        views.clear()
        ground?.owned.dispose()
        ground = null
        people.owned.dispose()
        people.meshes = []
        kit.owned.dispose()
        root.clear()
    }

    return {
        root,
        update,
        setPictures(pages, cells) {
            pictures = { pages, cells }
            placePeople()
        },
        faceCamera,
        animate(offset) {
            if (!offset && offsetLast.size === 0) return
            offsetNow = offset
            orientPeople(true)
        },
        flicker(level) {
            kit.screens.working.emissiveIntensity = SCREEN.working[1] * (0.7 + 0.3 * level)
        },
        pick,
        agentPoint,
        stats,
        dispose,
    }
}
