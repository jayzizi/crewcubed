// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The 3D view: the WebGL renderer, the camera and its controls, picking, and the atlas of agent
// pictures. It draws only when something changed or moves, at the rate motion.ts allows.

import { useEffect, useRef, useState } from 'react'
import { cappedTier, frameRate, HeliClock, TrafficTier, type Tier } from '../../../shared/crew-blocks/motion'
import { cameraFit, FLOOR_H, type Point } from '../../../shared/crew-blocks/scene'
import { fnv1a } from '../../../shared/crew-blocks/themes'
import type { Handoff, WindowStatus } from '../../../shared/crew-blocks/types'
import { AtlasLayout, PAGE, PER_PAGE, PER_ROW, TILE, type AtlasCell } from './campus/atlas'
import { buildCampus, type CampusModel, type CampusScene, type LabelMaker, type LabelStyle, type Picked } from './campus/build'
import { Couriers, Flashes, Helicopter, helipad, lobbyCouriers, statusMotion, Traffic } from './campus/life'
import { buildLife } from './campus/lifeView'
import type { Tile } from './campus/model'
import * as THREE from './vendor/three.module.min.js'
import { OrbitControls } from './vendor/OrbitControls.js'

type Props = {
    model: CampusModel | null
    tiles: readonly Tile[]
    status: WindowStatus
    reducedMotion: boolean
    dark: boolean
    focus: { agentId: string; at: number } | null
    handoffs: readonly Handoff[]
    onPick(picked: Picked): void
    // 'none' when WebGL can't start; 'lost' when the GPU dropped the context, which may come back.
    onUnavailable(reason: 'none' | 'lost'): void
    onAvailable(): void
}

// Status badges take the theme's own colours. A canvas turns any CSS colour (oklch included) into
// the sRGB the label is drawn in.
function tokenColour(token: string, fallback: string): string {
    const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim()
    if (!value) return fallback
    const probe = document.createElement('canvas').getContext('2d')!
    probe.fillStyle = fallback
    probe.fillStyle = value
    return probe.fillStyle
}

const TOKEN_BG: Partial<Record<LabelStyle, [string, string]>> = { waiting: ['--attention', '#ff8a1f'], error: ['--destructive', '#e5484d'] }

const HOME = new THREE.Vector3(34, 32, 34).normalize()
const MIN_PICK_PX = 24
const LABEL: Record<LabelStyle, { bg: string; fg: string; w: number; h: number; size: number; round: number }> = {
    sign: { bg: '#ffffff', fg: '#14172b', w: 384, h: 72, size: 34, round: 14 },
    'hq-sign': { bg: '#4a35ec', fg: '#ffffff', w: 384, h: 72, size: 34, round: 14 },
    roof: { bg: '#14172b', fg: '#ffffff', w: 384, h: 128, size: 54, round: 14 },
    waiting: { bg: '#ff8a1f', fg: '#ffffff', w: 64, h: 64, size: 44, round: 32 },
    error: { bg: '#e5484d', fg: '#ffffff', w: 64, h: 64, size: 48, round: 32 },
    offline: { bg: '#3b4260', fg: '#ffffff', w: 64, h: 64, size: 30, round: 32 },
    helipad: { bg: '#2d3142', fg: '#ffffff', w: 64, h: 64, size: 44, round: 32 },
    count: { bg: '#14172b', fg: '#ffffff', w: 128, h: 64, size: 38, round: 20 },
}

const makeLabel: LabelMaker = (text, style) => {
    const look = LABEL[style]
    const canvas = document.createElement('canvas')
    canvas.width = look.w
    canvas.height = look.h
    const context = canvas.getContext('2d')!
    const token = TOKEN_BG[style]
    context.fillStyle = token ? tokenColour(...token) : look.bg
    context.beginPath()
    context.roundRect(2, 2, look.w - 4, look.h - 4, look.round)
    context.fill()
    context.fillStyle = look.fg
    context.font = `700 ${look.size}px system-ui, sans-serif`
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    let shown = text
    while (shown.length > 4 && context.measureText(shown).width > look.w - 24) shown = `${shown.slice(0, -2)}…`
    context.fillText(shown, look.w / 2, look.h / 2 + 2)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 4
    return texture
}

function tileKey(tile: Tile): string {
    return `${tile.agentId}:${tile.flat ? 'f' : 'c'}:${fnv1a(tile.dataUrl)}`
}

// The atlas pages, drawn on canvases. A new or changed picture is drawn into its own cell only.
class Atlas {
    private layout = new AtlasLayout()
    private canvases: HTMLCanvasElement[] = []
    textures: THREE.CanvasTexture[] = []

    async draw(tiles: readonly Tile[], disposed: () => boolean): Promise<Map<string, AtlasCell>> {
        const byKey = new Map(tiles.map((tile) => [tileKey(tile), tile]))
        const { cells, fresh } = this.layout.place([...byKey.keys()])
        // `cells` is the layout's own map, which a newer draw may change while pictures decode.
        const byAgent = new Map([...byKey].map(([key, tile]) => [tile.agentId, cells.get(key)!]))
        const freshCells = fresh.map((key) => [key, byKey.get(key)!, cells.get(key)!] as const)
        while (this.canvases.length < this.layout.pages()) {
            const canvas = document.createElement('canvas')
            canvas.width = PAGE
            canvas.height = PAGE
            const texture = new THREE.CanvasTexture(canvas)
            texture.colorSpace = THREE.SRGBColorSpace
            this.canvases.push(canvas)
            this.textures.push(texture)
        }
        const touched = new Set<number>()
        await Promise.all(
            freshCells.map(async ([key, tile, cell]) => {
                const image = new Image()
                image.src = tile.dataUrl
                try {
                    await image.decode()
                } catch {
                    return
                }
                // A newer draw may have given this cell to another picture while this one decoded.
                if (disposed() || cells.get(key) !== cell) return
                const context = this.canvases[cell.page].getContext('2d')!
                const x = (cell.index % PER_ROW) * TILE
                const y = Math.floor((cell.index % PER_PAGE) / PER_ROW) * TILE
                context.clearRect(x, y, TILE, TILE)
                context.save()
                if (tile.flat) {
                    context.beginPath()
                    context.roundRect(x + 4, y + 4, TILE - 8, TILE - 8, 18)
                    context.fillStyle = '#ffffff'
                    context.fill()
                    context.beginPath()
                    context.roundRect(x + 10, y + 10, TILE - 20, TILE - 20, 14)
                    context.clip()
                    context.drawImage(image, x + 10, y + 10, TILE - 20, TILE - 20)
                } else {
                    context.drawImage(image, x, y, TILE, TILE)
                }
                context.restore()
                touched.add(cell.page)
            }),
        )
        for (const page of touched) this.textures[page].needsUpdate = true
        return byAgent
    }

    dispose(): void {
        for (const texture of this.textures) texture.dispose()
        this.textures = []
        this.canvases = []
    }
}

type Engine = {
    setModel(model: CampusModel | null): void
    setTiles(tiles: readonly Tile[]): void
    setStatus(status: WindowStatus, reducedMotion: boolean): void
    setDark(dark: boolean): void
    focus(agentId: string): void
    addHandoffs(handoffs: readonly Handoff[]): void
    dispose(): void
}

declare global {
    interface Window {
        crewCampusDebug?: { memory(): { geometries: number; textures: number }; stats(): ReturnType<CampusScene['stats']>; life(): { couriers: number; vehicles: number; tier: Tier } }
    }
}

function createEngine(host: HTMLDivElement, canvas: HTMLCanvasElement, onPick: (picked: Picked) => void, onLostChange: (lost: boolean) => void): Engine {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.autoUpdate = false
    renderer.shadowMap.type = THREE.PCFSoftShadowMap

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 600)
    scene.add(new THREE.HemisphereLight(0xdfe9ff, 0x3a3f55, 1.1))
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.4)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    scene.add(sun, sun.target)

    const campus = buildCampus(makeLabel)
    scene.add(campus.root)
    const life = buildLife(makeLabel)
    scene.add(life.group)
    const atlas = new Atlas()
    const controls = new OrbitControls(camera, canvas)
    controls.enableDamping = true
    controls.minPolarAngle = 0.75
    controls.maxPolarAngle = 1.3
    controls.screenSpacePanning = false

    let status: WindowStatus = { state: 'front', onBattery: false }
    let reduced = false
    let edge = 0
    let dirty = true
    let moving = false
    let lost = false
    let frame = 0
    let timer = 0
    let lastDraw = 0
    let flight: { fromTarget: THREE.Vector3; toTarget: THREE.Vector3; fromPos: THREE.Vector3; toPos: THREE.Vector3; t: number } | null = null
    let tileVersion = 0
    let tileSignature = ''
    let disposed = false

    let town: CampusModel | null = null
    let couriers: Couriers | null = null
    let traffic: Traffic | null = null
    const heli = new Helicopter()
    const heliClock = new HeliClock(Math.random)
    const flashes = new Flashes()
    const trafficTier = new TrafficTier()
    let tier: Tier = 2
    let lifeT = 0
    let lastTick = 0
    let drawnSince = 0
    let measureFrom = 0
    let lobby: Point[] = []
    let smokeFrom: Point[] = []
    let pad: Point | null = null
    let animated = false
    let wasAnimated = false
    const phases = new Map<string, number>()
    const phaseOf = (agentId: string) => {
        let phase = phases.get(agentId)
        if (phase === undefined) phases.set(agentId, (phase = Math.random() * Math.PI * 2))
        return phase
    }

    window.crewCampusDebug = { memory: () => renderer.info.memory, stats: () => campus.stats(), life: () => ({ couriers: couriers?.views().length ?? 0, vehicles: traffic?.count ?? 0, tier }) }

    const busy = () => !!couriers?.busy || heli.flying
    const ambient = () => !reduced && ((traffic?.count ?? 0) > 0 || animated || smokeFrom.length > 0 || busy() || flashes.busy)
    const fps = () => frameRate({ windowState: status.state, reducedMotion: reduced, onBattery: status.onBattery, moving: moving || !!flight || !!couriers?.walking, cityLife: ambient() })

    function tickLife(dt: number, now: number): void {
        if (!town || !couriers || !traffic) return
        if (!reduced) lifeT += dt
        if (status.state === 'front') {
            heliClock.addFrontTime(dt * 1000)
            if (heliClock.takeVisit() && !reduced) heli.arrive()
            if (!measureFrom) measureFrom = now
            if (now - measureFrom >= 1000) {
                const measured = (drawnSince * 1000) / (now - measureFrom)
                tier = cappedTier(trafficTier.step(measured, fps() * 0.85, now), { onBattery: status.onBattery, lowPower: false, reducedMotion: reduced })
                drawnSince = 0
                measureFrom = now
            }
        }
        if (reduced) tier = 0
        traffic.setTier(tier)
        heli.step(dt)
        flashes.step(dt)
        if (!reduced) {
            flashes.add(couriers.step(dt, lifeT))
            traffic.step(dt, lifeT, couriers.crossing())
        }
        if (animated && !reduced) campus.animate((agentId, look) => statusMotion(look, lifeT, phaseOf(agentId)))
        else if (wasAnimated) campus.animate(null)
        wasAnimated = animated && !reduced
        campus.flicker(!reduced && status.state === 'front' ? (Math.sin(Math.floor(lifeT * 2) * 2.3) + 1) / 2 : 0)
        life.draw({
            t: lifeT,
            couriers: couriers.views(),
            lobby,
            vehicles: traffic.views(),
            heli: pad ? heli.view(pad) : null,
            flashes: flashes.views().flatMap(({ agentId, strength }) => {
                const point = campus.agentPoint(agentId)
                return point ? [{ at: point, strength }] : []
            }),
            smokeFrom: reduced ? [] : smokeFrom,
        })
    }

    function loop(now: number): void {
        frame = 0
        if (lost || status.state === 'hidden') return
        if (flight) {
            flight.t = Math.min(1, flight.t + 0.06)
            const ease = 1 - (1 - flight.t) ** 3
            controls.target.lerpVectors(flight.fromTarget, flight.toTarget, ease)
            camera.position.lerpVectors(flight.fromPos, flight.toPos, ease)
            if (flight.t >= 1) flight = null
            dirty = true
        }
        if (controls.update()) dirty = true
        const rate = fps()
        const living = rate > 0 && ambient()
        if ((dirty || living) && (rate === 0 || now - lastDraw >= 1000 / rate - 2)) {
            tickLife(lastTick ? Math.min(0.25, (now - lastTick) / 1000) : 0, now)
            lastTick = now
            campus.faceCamera(camera)
            renderer.render(scene, camera)
            lastDraw = now
            drawnSince++
            dirty = false
        }
        if (dirty || moving || flight) frame = requestAnimationFrame(loop)
        else if (living) {
            // Below 60 fps, sleep until the next frame is due instead of waking on every display refresh.
            const wait = 1000 / rate - (performance.now() - lastDraw) - 4
            if (rate < 60 && wait > 8) timer = window.setTimeout(() => {
                timer = 0
                frame = requestAnimationFrame(loop)
            }, wait)
            else frame = requestAnimationFrame(loop)
        } else lastTick = 0
    }

    function request(): void {
        if (disposed) return
        dirty = true
        if (timer) {
            clearTimeout(timer)
            timer = 0
        }
        if (!frame) frame = requestAnimationFrame(loop)
    }

    function fit(): void {
        const width = host.clientWidth || 1
        const height = host.clientHeight || 1
        camera.aspect = width / height
        camera.fov = width < 640 ? 52 : 38
        camera.updateProjectionMatrix()
        renderer.setSize(width, height, false)
    }

    function frameCampus(model: CampusModel): void {
        const { distance, target } = cameraFit(model.scene.bounds, camera.aspect, camera.fov)
        controls.target.set(target[0], Math.min(target[1], 3), target[2])
        camera.position.copy(controls.target).addScaledVector(HOME, distance)
        controls.maxDistance = distance * 1.6
        controls.minDistance = 4
        const size = model.scene.bounds.max[0] + 4
        Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, far: size * 4 })
        sun.shadow.camera.updateProjectionMatrix()
        sun.position.set(size * 0.7, size * 1.2, size * 0.45)
    }

    const resize = new ResizeObserver(() => {
        fit()
        request()
    })
    resize.observe(host)
    fit()

    controls.addEventListener('start', () => {
        moving = true
        flight = null
        request()
    })
    controls.addEventListener('end', () => {
        moving = false
        request()
    })
    controls.addEventListener('change', request)

    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    let down: [number, number] | null = null
    const onDown = (event: PointerEvent) => (down = [event.clientX, event.clientY])
    const onUp = (event: PointerEvent) => {
        if (!down || Math.hypot(event.clientX - down[0], event.clientY - down[1]) > 6) return
        const rect = canvas.getBoundingClientRect()
        pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
        raycaster.setFromCamera(pointer, camera)
        const picked = campus.pick(raycaster)
        if (!picked) return
        if (picked.kind === 'agent' && onScreenHeight(picked.point, rect.height) < MIN_PICK_PX) return flyTo(picked.point)
        onPick(picked)
    }
    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointerup', onUp)

    function onScreenHeight(point: THREE.Vector3, viewHeight: number): number {
        const top = point.clone().setY(point.y + 0.65).project(camera)
        const bottom = point.clone().setY(point.y - 0.65).project(camera)
        return (Math.abs(top.y - bottom.y) * viewHeight) / 2
    }

    function flyTo(point: THREE.Vector3): void {
        const direction = camera.position.clone().sub(controls.target).normalize()
        const toPos = point.clone().addScaledVector(direction, 9)
        if (reduced) {
            controls.target.copy(point)
            camera.position.copy(toPos)
            request()
            return
        }
        flight = { fromTarget: controls.target.clone(), toTarget: point.clone(), fromPos: camera.position.clone(), toPos, t: 0 }
        request()
    }

    const onLost = (event: Event) => {
        event.preventDefault()
        lost = true
        onLostChange(true)
    }
    const onRestored = () => onLostChange(false)
    canvas.addEventListener('webglcontextlost', onLost)
    canvas.addEventListener('webglcontextrestored', onRestored)

    return {
        setModel(model) {
            if (!model) return
            const first = edge === 0
            if (campus.update(model)) renderer.shadowMap.needsUpdate = true
            if (first || model.scene.bounds.max[0] !== edge) {
                frameCampus(model)
                life.setScene(model.scene)
            }
            edge = model.scene.bounds.max[0]
            town = model
            if (couriers) couriers.setScene(model.scene)
            else couriers = new Couriers(model.scene)
            if (traffic) traffic.setScene(model.scene)
            else traffic = new Traffic(model.scene, Math.random)
            lobby = lobbyCouriers(model.scene, model.pending)
            pad = helipad(model.scene)
            smokeFrom = model.scene.buildings.filter((building) => model.buildings.get(building.key)?.worst === 'error').map((building) => [building.centre[0], building.levels * FLOOR_H + 0.9, building.centre[2]] as Point)
            const seated = new Set(model.scene.buildings.flatMap((building) => building.seats.map((seat) => seat.agentId)))
            animated = [...seated].some((agentId) => {
                const look = model.agents.get(agentId)?.status
                return look === 'waiting' || look === 'error'
            })
            tickLife(0, performance.now())
            request()
        },
        setTiles(tiles) {
            // Every snapshot builds a new array; only a change of agent or picture is worth repainting.
            const signature = tiles.map(tileKey).join('|')
            if (signature === tileSignature) return
            tileSignature = signature
            const version = ++tileVersion
            void atlas.draw(tiles, () => disposed).then((cells) => {
                if (disposed || version !== tileVersion) return
                campus.setPictures(atlas.textures, cells)
                request()
            })
        },
        setStatus(next, nextReduced) {
            status = next
            if (nextReduced && !reduced) {
                couriers?.deliverAll()
                heli.leaveNow()
                flashes.clear()
            }
            reduced = nextReduced
            request()
        },
        setDark(dark) {
            scene.background = new THREE.Color(dark ? 0x0b1226 : 0xbfd6f2)
            request()
        },
        addHandoffs(handoffs) {
            if (!town || !couriers) return
            for (const handoff of handoffs) {
                const toBuilding = town.buildingOf.get(handoff.toAgentId)
                if (!toBuilding) continue
                const fromBuilding = handoff.fromAgentId ? town.buildingOf.get(handoff.fromAgentId) : undefined
                const from = handoff.fromAgentId && fromBuilding ? { agentId: handoff.fromAgentId, buildingKey: fromBuilding } : { hq: 'mail' as const }
                const reached = couriers.add({ from, to: { agentId: handoff.toAgentId, buildingKey: toBuilding }, toAgentId: handoff.toAgentId }, reduced)
                if (!reduced) flashes.add(reached)
            }
            request()
        },
        focus(agentId) {
            const point = campus.agentPoint(agentId)
            if (point) flyTo(point)
        },
        dispose() {
            disposed = true
            if (frame) cancelAnimationFrame(frame)
            if (timer) clearTimeout(timer)
            resize.disconnect()
            canvas.removeEventListener('pointerdown', onDown)
            canvas.removeEventListener('pointerup', onUp)
            canvas.removeEventListener('webglcontextlost', onLost)
            canvas.removeEventListener('webglcontextrestored', onRestored)
            controls.dispose()
            campus.dispose()
            life.dispose()
            atlas.dispose()
            renderer.dispose()
            delete window.crewCampusDebug
        },
    }
}

export function CampusCanvas({ model, tiles, status, reducedMotion, dark, focus, handoffs, onPick, onUnavailable, onAvailable }: Props) {
    const host = useRef<HTMLDivElement>(null)
    const canvas = useRef<HTMLCanvasElement>(null)
    const engine = useRef<Engine | null>(null)
    const pick = useRef(onPick)
    pick.current = onPick
    // Bumped when a lost context comes back: the town is built again from the latest snapshot.
    const [generation, setGeneration] = useState(0)

    useEffect(() => {
        if (!host.current || !canvas.current) return
        const onLostChange = (lost: boolean) => {
            if (!lost) {
                setGeneration((n) => n + 1)
                onAvailable()
            } else onUnavailable('lost')
        }
        try {
            engine.current = createEngine(host.current, canvas.current, (picked) => pick.current(picked), onLostChange)
        } catch {
            onUnavailable('none')
            return
        }
        return () => {
            engine.current?.dispose()
            engine.current = null
        }
    }, [generation, onUnavailable, onAvailable])

    useEffect(() => engine.current?.setModel(model), [model, generation])
    useEffect(() => engine.current?.setTiles(tiles), [tiles, generation])
    useEffect(() => engine.current?.setStatus(status, reducedMotion), [status, reducedMotion, generation])
    useEffect(() => engine.current?.setDark(dark), [dark, generation])
    useEffect(() => void (focus && engine.current?.focus(focus.agentId)), [focus])
    useEffect(() => engine.current?.addHandoffs(handoffs), [handoffs])

    return (
        <div ref={host} className="campus-canvas">
            <canvas ref={canvas} aria-hidden="true" />
        </div>
    )
}
