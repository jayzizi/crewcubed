// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import type { Building as BuildingData, Occupant, StatusLook } from '../../../shared/crew-blocks/types'
import { fill, type BlocksStrings } from '../../../shared/crew-blocks/strings'
import { blockFaces, cellCentre, FLOOR_H, HALF_H, HALF_W } from './iso'
import chiefPicture from './chief.png'

const TOP_PICTURE = 46
const SEAT_PICTURE = 36

const LIGHT: Record<StatusLook, string> = {
    working: 'var(--brand)',
    waiting: 'var(--attention)',
    error: 'var(--destructive)',
    idle: 'var(--muted-foreground)',
    offline: 'transparent',
}

const SIGN: Record<StatusLook, string | null> = { working: null, waiting: '!', error: '×', idle: null, offline: 'zz' }

function initials(name: string): string {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]!.toUpperCase()).join('') || '?'
}

export function buildingLevels(building: BuildingData): number {
    return Math.max(1, building.floors.length)
}

// Where each agent of a floor stands, by the middle of its picture: one at the front corner on the
// top floor, two on each visible face below.
function seatsOf(count: number, x: number, base: number): { x: number; y: number }[] {
    const top = base - FLOOR_H
    if (count === 1) return [{ x, y: top + HALF_H + FLOOR_H / 2 }]
    const left = [0.34, 0.76].map((t) => ({ x: x - HALF_W + t * HALF_W, y: top + t * HALF_H + FLOOR_H / 2 }))
    const right = [0.24, 0.66].map((t) => ({ x: x + t * HALF_W, y: top + HALF_H - t * HALF_H + FLOOR_H / 2 }))
    return [...left, ...right].slice(0, count)
}

type SeatProps = { occupant: Occupant; at: { x: number; y: number }; size: number; strings: BlocksStrings; onOpen: (agentId: string) => void }

function Seat({ occupant, at, size, strings, onOpen }: SeatProps) {
    const picture = occupant.chief ? chiefPicture : occupant.pictureUrl
    const sign = SIGN[occupant.look]
    const name = occupant.chief ? strings.chief : occupant.name
    const label = `${name}, ${strings.look[occupant.look]}${occupant.homeBoxLabel ? `, ${fill(strings.from, { box: occupant.homeBoxLabel })}` : ''}`
    const open = () => onOpen(occupant.agentId)
    const half = size / 2
    return (
        <g className={`blocks-look-${occupant.look}`}>
            <ellipse className="blocks-light" cx={at.x} cy={at.y + half - 1} rx={half * 0.8} ry={3.5} fill={LIGHT[occupant.look]} opacity={0.8} />
            <g className="blocks-agent">
                {picture ? (
                    <image href={picture} x={at.x - half} y={at.y - half} width={size} height={size} preserveAspectRatio="xMidYMid meet" />
                ) : (
                    <g>
                        <rect x={at.x - half * 0.8} y={at.y - half * 0.8} width={size * 0.8} height={size * 0.8} rx={7} className="fill-secondary stroke-border" />
                        <text x={at.x} y={at.y + 4} textAnchor="middle" className="fill-foreground text-[11px] font-semibold">
                            {initials(name)}
                        </text>
                    </g>
                )}
            </g>
            {sign && (
                <g>
                    <circle cx={at.x + half * 0.7} cy={at.y - half * 0.7} r={8} fill={occupant.look === 'offline' ? 'var(--muted-foreground)' : LIGHT[occupant.look]} />
                    <text x={at.x + half * 0.7} y={at.y - half * 0.7 + 3.5} textAnchor="middle" className="fill-white text-[9px] font-bold">
                        {sign}
                    </text>
                </g>
            )}
            {occupant.homeBoxLabel && <circle cx={at.x - half * 0.7} cy={at.y - half * 0.7} r={4} className="fill-brand stroke-background" strokeWidth={1.5} />}
            <rect
                x={at.x - half}
                y={at.y - half}
                width={size}
                height={size}
                rx={6}
                fill="transparent"
                role="button"
                tabIndex={0}
                aria-label={fill(strings.open, { name: label })}
                className="blocks-seat cursor-pointer"
                onClick={open}
                onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        open()
                    }
                }}
            >
                <title>{label}</title>
            </rect>
        </g>
    )
}

type BuildingProps = { building: BuildingData; strings: BlocksStrings; onOpen: (agentId: string) => void }

export function Building({ building, strings, onOpen }: BuildingProps) {
    const { x, y } = cellCentre(building.col, building.row)
    const bottomUp = [...building.floors].reverse()
    const levels = buildingLevels(building)
    const roof = blockFaces(x, y - levels * FLOOR_H, 6)
    const label = building.hq ? strings.hq : building.label
    return (
        <g aria-label={label}>
            <polygon points={blockFaces(x, y, 0).ground} className="fill-border/60" />
            {Array.from({ length: levels }, (_, level) => {
                const faces = blockFaces(x, y - level * FLOOR_H, FLOOR_H)
                return (
                    <g key={`wall-${level}`}>
                        <polygon points={faces.left} className="fill-muted stroke-border" strokeWidth={1} />
                        <polygon points={faces.right} className="fill-card stroke-border" strokeWidth={1} />
                    </g>
                )
            })}
            <polygon points={roof.left} className={building.hq ? 'fill-brand/70' : 'fill-muted-foreground/40'} />
            <polygon points={roof.right} className={building.hq ? 'fill-brand/50' : 'fill-muted-foreground/25'} />
            <polygon points={roof.roof} className={building.hq ? 'fill-brand' : 'fill-muted-foreground/60'} />
            {bottomUp.map((floor, level) => {
                const isTop = level === bottomUp.length - 1
                const seats = seatsOf(isTop ? 1 : floor.length, x, y - level * FLOOR_H)
                return floor.map((occupant, index) => <Seat key={occupant.agentId} occupant={occupant} at={seats[index]} size={isTop ? TOP_PICTURE : SEAT_PICTURE} strings={strings} onOpen={onOpen} />)
            })}
        </g>
    )
}

// Drawn above every building, just over its roof, so a tall building behind never hides the name of one in front.
export function BuildingLabel({ building, strings }: { building: BuildingData; strings: BlocksStrings }) {
    const { x, y } = cellCentre(building.col, building.row)
    const name = building.hq ? strings.hq : building.label
    const label = building.more > 0 ? `${name} · ${fill(strings.more, { n: building.more })}` : name
    const roofTop = y - buildingLevels(building) * FLOOR_H - 6 - HALF_H
    return (
        <text x={x} y={roofTop - 8} textAnchor="middle" paintOrder="stroke" strokeWidth={4} className={`stroke-background text-[12px] ${building.hq ? 'fill-foreground font-semibold' : 'fill-foreground font-medium'}`}>
            {label}
        </text>
    )
}
