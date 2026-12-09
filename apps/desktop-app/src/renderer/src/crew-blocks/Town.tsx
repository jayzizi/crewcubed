// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { useEffect, useMemo, useRef, useState, type PointerEvent, type WheelEvent } from 'react'
import type { Town as TownData } from '../../../shared/crew-blocks/types'
import type { BlocksStrings } from '../../../shared/crew-blocks/strings'
import { Building, BuildingLabel, buildingLevels } from './Building'
import { cellCentre, FLOOR_H, HALF_H, HALF_W } from './iso'

const MIN_ZOOM = 0.3
const MAX_ZOOM = 2.5
const MARGIN = 40

type View = { x: number; y: number; zoom: number }

function townBounds(town: TownData) {
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    for (const building of town.buildings) {
        const { x, y } = cellCentre(building.col, building.row)
        const levels = buildingLevels(building)
        minX = Math.min(minX, x - HALF_W)
        maxX = Math.max(maxX, x + HALF_W)
        minY = Math.min(minY, y - levels * FLOOR_H - HALF_H - 30)
        maxY = Math.max(maxY, y + HALF_H + 8)
    }
    return { minX, maxX, minY, maxY }
}

type Props = { town: TownData; strings: BlocksStrings; onOpen: (agentId: string) => void }

export function Town({ town, strings, onOpen }: Props) {
    const frame = useRef<HTMLDivElement>(null)
    const [size, setSize] = useState({ width: 800, height: 600 })
    const [view, setView] = useState<View | null>(null)
    const drag = useRef<{ x: number; y: number; view: View } | null>(null)
    const bounds = useMemo(() => townBounds(town), [town])

    useEffect(() => {
        const element = frame.current
        if (!element) return
        const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }))
        observer.observe(element)
        return () => observer.disconnect()
    }, [])

    const fitted: View = useMemo(() => {
        const width = bounds.maxX - bounds.minX + MARGIN * 2
        const height = bounds.maxY - bounds.minY + MARGIN * 2
        const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.min(size.width / width, size.height / height, 1.4)))
        return { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2, zoom }
    }, [bounds, size])
    const shown = view ?? fitted

    const zoomBy = (factor: number) => setView({ ...shown, zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, shown.zoom * factor)) })

    const onWheel = (event: WheelEvent) => {
        if (event.ctrlKey || event.metaKey) zoomBy(Math.exp(-event.deltaY / 200))
        else setView({ ...shown, x: shown.x + event.deltaX / shown.zoom, y: shown.y + event.deltaY / shown.zoom })
    }
    const onPointerDown = (event: PointerEvent) => {
        if ((event.target as Element).closest('[role="button"]')) return
        drag.current = { x: event.clientX, y: event.clientY, view: shown }
        ;(event.currentTarget as Element).setPointerCapture(event.pointerId)
    }
    const onPointerMove = (event: PointerEvent) => {
        const start = drag.current
        if (!start) return
        setView({ ...start.view, x: start.view.x - (event.clientX - start.x) / start.view.zoom, y: start.view.y - (event.clientY - start.y) / start.view.zoom })
    }
    const onPointerUp = () => {
        drag.current = null
    }

    const width = size.width / shown.zoom
    const height = size.height / shown.zoom
    const ordered = [...town.buildings].sort((a, b) => a.col + a.row - (b.col + b.row) || a.col - b.col)

    return (
        <div ref={frame} className="relative h-full w-full touch-none select-none overflow-hidden" onWheel={onWheel} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
            <svg width={size.width} height={size.height} viewBox={`${shown.x - width / 2} ${shown.y - height / 2} ${width} ${height}`} role="group" aria-label={strings.title}>
                {ordered.map((building) => (
                    <Building key={building.key} building={building} strings={strings} onOpen={onOpen} />
                ))}
                {ordered.map((building) => (
                    <BuildingLabel key={building.key} building={building} strings={strings} />
                ))}
            </svg>
            <div className="absolute bottom-3 right-3 flex gap-1">
                <button type="button" className="h-8 w-8 rounded-md border bg-card text-foreground shadow-sm" onClick={() => zoomBy(1.2)} aria-label="+">
                    +
                </button>
                <button type="button" className="h-8 w-8 rounded-md border bg-card text-foreground shadow-sm" onClick={() => zoomBy(1 / 1.2)} aria-label="−">
                    −
                </button>
                <button type="button" className="h-8 rounded-md border bg-card px-2 text-xs text-foreground shadow-sm" onClick={() => setView(null)}>
                    ⤢
                </button>
            </div>
        </div>
    )
}
