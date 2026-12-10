// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The 3D view: the WebGL renderer, the camera and its controls, picking, and the atlas of agent
// pictures. It draws only when something changed or moves, at the rate motion.ts allows.

import { useEffect, useRef, useState } from 'react'
import { frameRate } from '../../../shared/crew-blocks/motion'
import { cameraFit } from '../../../shared/crew-blocks/scene'
import { fnv1a } from '../../../shared/crew-blocks/themes'
import type { WindowStatus } from '../../../shared/crew-blocks/types'
import { AtlasLayout, PAGE, PER_PAGE, PER_ROW, TILE, type AtlasCell } from './campus/atlas'
import { buildCampus, type CampusModel, type CampusScene, type LabelMaker, type LabelStyle, type Picked } from './campus/build'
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

    async draw(tiles: readonly Tile[]): Promise<Map<string, AtlasCell>> {
        const byKey = new Map(tiles.map((tile) => [tileKey(tile), tile]))
        const { cells, fresh } = this.layout.place([...byKey.keys()])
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
            fresh.map(async (key) => {
                const tile = byKey.get(key)!
                const cell = cells.get(key)!
                const image = new Image()
                image.src = tile.dataUrl
                try {
                    await image.decode()
                } catch {
                    return
                }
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
        const byAgent = new Map<string, AtlasCell>()
        for (const [key, cell] of cells) byAgent.set(byKey.get(key)!.agentId, cell)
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
    dispose(): void
}

declare global {
    interface Window {
        crewCampusDebug?: { memory(): { geometries: number; textures: number }; stats(): ReturnType<CampusScene['stats']> }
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
    let lastDraw = 0
    let flight: { fromTarget: THREE.Vector3; toTarget: THREE.Vector3; fromPos: THREE.Vector3; toPos: THREE.Vector3; t: number } | null = null
    let tileVersion = 0

    window.crewCampusDebug = { memory: () => renderer.info.memory, stats: () => campus.stats() }

    const fps = () => frameRate({ windowState: status.state, reducedMotion: reduced, onBattery: status.onBattery, moving: moving || !!flight, cityLife: false })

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
        if (dirty && (rate === 0 || now - lastDraw >= 1000 / rate - 2)) {
            campus.faceCamera(camera)
            renderer.render(scene, camera)
            lastDraw = now
            dirty = false
        }
        if (dirty || moving || flight) frame = requestAnimationFrame(loop)
    }

    function request(): void {
        dirty = true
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
            if (first || model.scene.bounds.max[0] !== edge) frameCampus(model)
            edge = model.scene.bounds.max[0]
            request()
        },
        setTiles(tiles) {
            const version = ++tileVersion
            void atlas.draw(tiles).then((cells) => {
                if (version !== tileVersion) return
                campus.setPictures(atlas.textures, cells)
                request()
            })
        },
        setStatus(next, nextReduced) {
            status = next
            reduced = nextReduced
            request()
        },
        setDark(dark) {
            scene.background = new THREE.Color(dark ? 0x0b1226 : 0xbfd6f2)
            request()
        },
        focus(agentId) {
            const point = campus.agentPoint(agentId)
            if (point) flyTo(point)
        },
        dispose() {
            if (frame) cancelAnimationFrame(frame)
            resize.disconnect()
            canvas.removeEventListener('pointerdown', onDown)
            canvas.removeEventListener('pointerup', onUp)
            canvas.removeEventListener('webglcontextlost', onLost)
            canvas.removeEventListener('webglcontextrestored', onRestored)
            controls.dispose()
            campus.dispose()
            atlas.dispose()
            renderer.dispose()
            delete window.crewCampusDebug
        },
    }
}

export function CampusCanvas({ model, tiles, status, reducedMotion, dark, focus, onPick, onUnavailable, onAvailable }: Props) {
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

    return (
        <div ref={host} className="campus-canvas">
            <canvas ref={canvas} aria-hidden="true" />
        </div>
    )
}
