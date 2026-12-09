// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Draws what `life.ts` moves. Everything that repeats is one instanced mesh with a fixed capacity,
// so a frame only rewrites matrices and colours. Nothing here casts a shadow: shadows are drawn
// only when the town changes.

import { LOBBY_SPOTS } from '../../../../shared/crew-blocks/routes'
import type { Point, SceneSpec } from '../../../../shared/crew-blocks/scene'
import * as THREE from '../vendor/three.module.min.js'
import { Owned, type LabelMaker } from './build'
import { carGreen, MAX_COURIERS, type CourierView, type VehicleView } from './life'

const UNIFORM_COLOURS = [0x7b4a2a, 0xd23b2e, 0x2f5fd0, 0x2e8b57, 0x6a3fb5, 0xf28c28, 0x1f9aa6]
const CAR_COLOURS = [0xe8e8ea, 0x2b2f3d, 0xc8372d, 0x3f7bd9, 0xf2c14e]
const GREEN = new THREE.Color(0x3ddc84)
const RED = new THREE.Color(0xff4d4d)
const PEOPLE = MAX_COURIERS + LOBBY_SPOTS
const MAX_CARS = 18
const MAX_SMOKE = 120
const MAX_FLASHES = 12

type LifeFrame = {
    t: number
    couriers: readonly CourierView[]
    lobby: readonly Point[]
    vehicles: readonly VehicleView[]
    heli: { at: Point; rotor: number } | null
    flashes: readonly { at: THREE.Vector3; strength: number }[]
    smokeFrom: readonly Point[]
}

type LifeView = {
    group: THREE.Group
    setScene(scene: SceneSpec): void
    draw(frame: LifeFrame): void
    stats(): { geometries: number; materials: number; textures: number }
    dispose(): void
}

export function buildLife(label: LabelMaker): LifeView {
    const owned = new Owned()
    const group = new THREE.Group()
    const matrix = new THREE.Matrix4()
    const colour = new THREE.Color()
    const at = new THREE.Vector3()
    const turn = new THREE.Quaternion()
    const still = new THREE.Quaternion()
    const one = new THREE.Vector3(1, 1, 1)
    const puff = new THREE.Vector3()
    const up = new THREE.Vector3(0, 1, 0)

    const instanced = (geometry: THREE.BufferGeometry, material: THREE.Material, capacity: number, coloured = false) => {
        const many = owned.mesh(new THREE.InstancedMesh(owned.geometry(geometry), owned.material(material), capacity))
        many.count = 0
        many.frustumCulled = false
        if (coloured) for (let i = 0; i < capacity; i++) many.setColorAt(i, colour.setHex(0xffffff))
        group.add(many)
        return many
    }

    const bodies = instanced(new THREE.BoxGeometry(0.3, 0.5, 0.22).translate(0, 0.25, 0), new THREE.MeshStandardMaterial({ roughness: 0.7 }), PEOPLE, true)
    const heads = instanced(new THREE.SphereGeometry(0.13, 10, 8).translate(0, 0.64, 0), new THREE.MeshStandardMaterial({ color: 0xf1c7a1, roughness: 0.8 }), PEOPLE)
    const parcels = instanced(new THREE.BoxGeometry(0.22, 0.16, 0.18).translate(0, 0.3, 0.2), new THREE.MeshStandardMaterial({ color: 0xc89b62, roughness: 0.9 }), PEOPLE)
    const cars = instanced(new THREE.BoxGeometry(0.9, 0.45, 1.6).translate(0, 0.32, 0), new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.2 }), MAX_CARS, true)
    const cabins = instanced(new THREE.BoxGeometry(0.75, 0.32, 0.8).translate(0, 0.7, -0.1), new THREE.MeshStandardMaterial({ color: 0x9cc7e8, roughness: 0.2 }), MAX_CARS)
    const smoke = instanced(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshStandardMaterial({ color: 0x6b6f7a, roughness: 1, transparent: true, opacity: 0.6, depthWrite: false }), MAX_SMOKE)
    const signalMaterial = owned.material(new THREE.MeshBasicMaterial({ color: 0xffffff }))
    let lamps: THREE.InstancedMesh | null = null
    let lampAxes: ('ns' | 'ew')[] = []
    let lampsShown = ''

    const heli = new THREE.Group()
    heli.visible = false
    const heliBody = new THREE.Mesh(owned.geometry(new THREE.SphereGeometry(0.7, 14, 10)), owned.material(new THREE.MeshStandardMaterial({ color: 0x4a35ec, roughness: 0.4 })))
    heliBody.scale.set(1, 0.8, 1.5)
    heliBody.position.y = 0.6
    const tail = new THREE.Mesh(owned.geometry(new THREE.BoxGeometry(0.15, 0.15, 1.6)), owned.material(new THREE.MeshStandardMaterial({ color: 0x2b2f3d })))
    tail.position.set(0, 0.75, -1.5)
    const rotor = new THREE.Mesh(owned.geometry(new THREE.BoxGeometry(3.2, 0.04, 0.16)), tail.material)
    rotor.position.y = 1.25
    heli.add(heliBody, tail, rotor)
    group.add(heli)

    const countMaterials = new Map<number, THREE.SpriteMaterial>()
    const counts: THREE.Sprite[] = []
    // Counts past 9 share one "×9+" label, so the cache stays at eight labels.
    const countFor = (n: number) => {
        const shown = Math.min(n, 10)
        let found = countMaterials.get(shown)
        if (!found) {
            found = owned.material(new THREE.SpriteMaterial({ map: owned.texture(label(shown > 9 ? '×9+' : `×${shown}`, 'count')), depthWrite: false }))
            countMaterials.set(shown, found)
        }
        return found
    }
    const glow = owned.material(new THREE.SpriteMaterial({ color: 0xffe27a, transparent: true, opacity: 0.7, depthWrite: false }))
    const flashes: THREE.Sprite[] = []
    for (let i = 0; i < MAX_FLASHES; i++) {
        const sprite = new THREE.Sprite(glow)
        sprite.visible = false
        flashes.push(sprite)
        group.add(sprite)
    }

    function setScene(scene: SceneSpec): void {
        if (lamps) {
            group.remove(lamps)
            owned.geometries.delete(lamps.geometry)
            owned.meshes.delete(lamps)
            lamps.geometry.dispose()
            lamps.dispose()
        }
        const places: [number, number, 'ns' | 'ew'][] = []
        for (const x of scene.streets.x) for (const z of scene.streets.z) places.push([x - 1.6, z - 1.6, 'ns'], [x + 1.6, z + 1.6, 'ew'])
        lamps = owned.mesh(new THREE.InstancedMesh(owned.geometry(new THREE.SphereGeometry(0.16, 8, 6)), signalMaterial, Math.max(1, places.length)))
        lamps.count = places.length
        lampAxes = places.map((place) => place[2])
        places.forEach(([x, z], i) => {
            lamps!.setMatrixAt(i, matrix.makeTranslation(x, 1.7, z))
            lamps!.setColorAt(i, RED)
        })
        group.add(lamps)
        lampsShown = ''
    }

    function drawPeople(couriers: readonly CourierView[], lobby: readonly Point[]): void {
        let n = 0
        const place = (point: Point, uniform: number) => {
            matrix.compose(at.set(point[0], point[1], point[2]), still, one)
            bodies.setMatrixAt(n, matrix)
            heads.setMatrixAt(n, matrix)
            parcels.setMatrixAt(n, matrix)
            bodies.setColorAt(n, colour.setHex(UNIFORM_COLOURS[uniform % UNIFORM_COLOURS.length]))
            n++
        }
        couriers.forEach((courier) => place(courier.at, courier.uniform))
        const carrying = n
        lobby.forEach((spot, i) => place(spot, i))
        for (const many of [bodies, heads, parcels]) {
            many.count = many === parcels ? carrying : n
            many.instanceMatrix.needsUpdate = true
        }
        if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true

        const merged = couriers.filter((courier) => courier.count > 1)
        while (counts.length < merged.length) {
            const sprite = new THREE.Sprite(countFor(2))
            sprite.scale.set(0.9, 0.45, 1)
            counts.push(sprite)
            group.add(sprite)
        }
        counts.forEach((sprite, i) => {
            const courier = merged[i]
            sprite.visible = !!courier
            if (!courier) return
            sprite.material = countFor(courier.count)
            sprite.position.set(courier.at[0], courier.at[1] + 1.1, courier.at[2])
        })
    }

    function drawCars(vehicles: readonly VehicleView[]): void {
        vehicles.forEach((car, i) => {
            turn.setFromAxisAngle(up, car.axis === 'ns' ? (car.dir > 0 ? 0 : Math.PI) : car.dir > 0 ? Math.PI / 2 : -Math.PI / 2)
            matrix.compose(at.set(car.at[0], car.at[1], car.at[2]), turn, one)
            cars.setMatrixAt(i, matrix)
            cabins.setMatrixAt(i, matrix)
            cars.setColorAt(i, colour.setHex(CAR_COLOURS[car.kind % CAR_COLOURS.length]))
        })
        for (const many of [cars, cabins]) {
            many.count = vehicles.length
            many.instanceMatrix.needsUpdate = true
        }
        if (cars.instanceColor) cars.instanceColor.needsUpdate = true
    }

    function drawSignals(t: number): void {
        if (!lamps) return
        const greenNs = carGreen('ns', t)
        const greenEw = carGreen('ew', t)
        const shown = `${greenNs}:${greenEw}`
        if (shown === lampsShown) return
        lampsShown = shown
        lampAxes.forEach((axis, i) => lamps!.setColorAt(i, (axis === 'ns' ? greenNs : greenEw) ? GREEN : RED))
        if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true
    }

    function drawSmoke(from: readonly Point[], t: number): void {
        let n = 0
        for (const roof of from) {
            for (let k = 0; k < 3 && n < MAX_SMOKE; k++) {
                const rise = (t * 0.5 + k / 3) % 1
                const size = 0.6 + rise * 1.2
                matrix.compose(at.set(roof[0] + Math.sin(t + k) * 0.2, roof[1] + rise * 2.4, roof[2]), still, puff.set(size, size, size))
                smoke.setMatrixAt(n++, matrix)
            }
        }
        smoke.count = n
        smoke.instanceMatrix.needsUpdate = true
    }

    return {
        group,
        setScene,
        draw(frame) {
            drawPeople(frame.couriers, frame.lobby)
            drawCars(frame.vehicles)
            drawSignals(frame.t)
            drawSmoke(frame.smokeFrom, frame.t)
            heli.visible = !!frame.heli
            if (frame.heli) {
                heli.position.set(frame.heli.at[0], frame.heli.at[1], frame.heli.at[2])
                rotor.rotation.y = (frame.t * 18 * frame.heli.rotor) % (Math.PI * 2)
            }
            flashes.forEach((sprite, i) => {
                const flash = frame.flashes[i]
                sprite.visible = !!flash
                if (!flash) return
                sprite.position.copy(flash.at)
                const size = 1.4 + flash.strength * 1.2
                sprite.scale.set(size, size, 1)
            })
        },
        stats() {
            return { geometries: owned.geometries.size, materials: owned.materials.size, textures: owned.textures.size }
        },
        dispose() {
            owned.dispose()
            countMaterials.clear()
            group.clear()
        },
    }
}
