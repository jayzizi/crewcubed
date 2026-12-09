// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { describe, expect, it } from 'vitest'
import { BUILDING_SEATS, ringCells } from '../src/shared/crew-blocks/campus'
import { buildTown, parseLayout, stackFloors } from '../src/shared/crew-blocks/layout'
import { CHIEF_ID, HQ_KEY, type Building, type Occupant, type SavedLayout, type Snapshot, type SnapshotAgent } from '../src/shared/crew-blocks/types'

function snapshot(boxes: string[], agents: [id: string, box: string, status?: SnapshotAgent['status']][]): Snapshot {
    return {
        workspaceId: '7',
        boxes: boxes.map((id, index) => ({ id, name: id === 'unnamed' ? null : id.toUpperCase(), createdAt: `2026-01-0${index + 1}T00:00:00Z` })),
        agents: agents.map(([id, boxId, status], index) => ({ id, name: id, boxId, createdOrder: index, status: status ?? 'idle', disabled: false, pictureUrl: null, pictureTile: null, pictureKind: 'buddy' as const, templateId: null, look: null })),
        chief: { status: 'idle' },
        pending: 0,
        fetchedAt: '2026-12-08T00:00:00Z',
        note: null,
    }
}

const ids = (building: Building) => building.floors.flat().map((o) => o.agentId)
const shape = (building: Building) => building.floors.map((floor) => floor.length)

const layout = (patch: Partial<SavedLayout>): SavedLayout => ({ schema: 1, minReader: 1, buildings: {}, managers: {}, drawnIn: {}, ...patch })

describe('ringCells', () => {
    it('walks ring 1 clockwise from the top', () => {
        expect(ringCells(1)).toEqual([
            { col: -1, row: -1 }, { col: 0, row: -1 }, { col: 1, row: -1 }, { col: 1, row: 0 },
            { col: 1, row: 1 }, { col: 0, row: 1 }, { col: -1, row: 1 }, { col: -1, row: 0 },
        ])
    })
    it('has 8k cells on ring k', () => {
        for (const k of [1, 2, 3, 7]) expect(new Set(ringCells(k).map((c) => `${c.col},${c.row}`)).size).toBe(8 * k)
    })
})

describe('buildTown', () => {
    it('draws Crew HQ alone with the Chief of Staff for an empty workspace', () => {
        const town = buildTown(snapshot([], []), null)
        expect(town.buildings).toHaveLength(1)
        expect(town.buildings[0]).toMatchObject({ key: HQ_KEY, hq: true, col: 0, row: 0, more: 0 })
        expect(ids(town.buildings[0])).toEqual([CHIEF_ID])
    })

    it('puts one Box next to Crew HQ with its first agent as manager', () => {
        const town = buildTown(snapshot(['sales'], [['a', 'sales'], ['b', 'sales']]), null)
        const sales = town.buildings[1]
        expect(sales).toMatchObject({ key: 'sales', label: 'SALES', col: -1, row: -1 })
        expect(sales.floors.map((floor) => floor.map((o) => o.agentId))).toEqual([['a'], ['b']])
    })

    it('fills ring 1, then ring 2, in Box creation order', () => {
        const boxes = Array.from({ length: 10 }, (_, i) => `b${i}`)
        const town = buildTown(snapshot(boxes, []), null)
        const cells = town.buildings.slice(1).map((b) => [b.col, b.row])
        expect(cells.slice(0, 8)).toEqual(ringCells(1).map((c) => [c.col, c.row]))
        expect(cells.slice(8)).toEqual(ringCells(2).slice(0, 2).map((c) => [c.col, c.row]))
    })

    it('draws an empty Box as a building with no floors', () => {
        const town = buildTown(snapshot(['ops'], []), null)
        expect(town.buildings[1].floors).toEqual([])
    })

    it('labels unnamed Boxes in creation order', () => {
        const town = buildTown(snapshot(['unnamed', 'x'], []), null, 1, { unnamedBoxLabel: (n) => `Box ${n}` })
        expect(town.buildings.map((b) => b.label)).toEqual(['Crew HQ', 'Box 1', 'X'])
    })

    it('handles 45 agents in 12 Boxes, every agent drawn or counted', () => {
        const boxes = Array.from({ length: 12 }, (_, i) => `box${i}`)
        const agents = Array.from({ length: 45 }, (_, i) => [`agent${i}`, boxes[i % 12]] as [string, string])
        const town = buildTown(snapshot(boxes, agents), null)
        const drawn = town.buildings.flatMap((b) => b.floors.flat().filter((o) => !o.chief).map((o) => o.agentId))
        const counted = town.buildings.reduce((sum, b) => sum + b.more, 0)
        expect(drawn.length + counted).toBe(45)
        expect(new Set(town.buildings.map((b) => `${b.col},${b.row}`)).size).toBe(13)
    })

    it('uses a saved cell, and the older Box wins a clash', () => {
        const town = buildTown(snapshot(['a', 'b'], []), layout({ buildings: { a: { col: 3, row: 2 }, b: { col: 3, row: 2 } } }))
        expect(town.buildings.find((x) => x.key === 'a')).toMatchObject({ col: 3, row: 2 })
        expect(town.buildings.find((x) => x.key === 'b')).toMatchObject({ col: -1, row: -1 })
    })

    it('never lets a Box take Crew HQ\'s cell or a cell off the grid', () => {
        const town = buildTown(snapshot(['a', 'b'], []), layout({ buildings: { a: { col: 0, row: 0 }, b: { col: 99, row: 0 } } }))
        expect(town.buildings.filter((x) => x.col === 0 && x.row === 0).map((x) => x.key)).toEqual([HQ_KEY])
        expect(town.buildings.every((x) => Math.abs(x.col) <= 20)).toBe(true)
    })

    it('keeps the cell of a Box this member can\'t see taken, and never draws it', () => {
        const town = buildTown(snapshot(['mine'], []), layout({ buildings: { hidden: { col: -1, row: -1 } } }))
        expect(town.buildings.map((x) => x.key)).toEqual([HQ_KEY, 'mine'])
        expect(town.buildings[1]).toMatchObject({ col: 0, row: -1 })
    })

    it('uses a saved manager only while that agent is drawn in that building', () => {
        const snap = snapshot(['s'], [['a', 's'], ['b', 's']])
        expect(buildTown(snap, layout({ managers: { s: 'b' } })).buildings[1].floors[0][0].agentId).toBe('b')
        expect(buildTown(snap, layout({ managers: { s: 'gone' } })).buildings[1].floors[0][0].agentId).toBe('a')
        const moved = buildTown(snap, layout({ managers: { s: 'b' }, drawnIn: { b: HQ_KEY } }))
        expect(ids(moved.buildings[1])).toEqual(['a'])
    })

    it('draws an agent in Crew HQ under the Chief of Staff, tagged with its own Box', () => {
        const town = buildTown(snapshot(['s'], [['a', 's'], ['b', 's']]), layout({ drawnIn: { b: HQ_KEY } }))
        expect(ids(town.buildings[0])).toEqual([CHIEF_ID, 'b'])
        expect(town.buildings[0].floors[1][0].homeBoxLabel).toBe('S')
        expect(town.buildings[1].floors[0][0].homeBoxLabel).toBeNull()
    })

    it('falls back to the own Box when the target can\'t be seen', () => {
        const town = buildTown(snapshot(['s'], [['a', 's']]), layout({ drawnIn: { a: 'hidden-box' } }))
        expect(ids(town.buildings[1])).toEqual(['a'])
    })

    it('makes the first agent of the Box manager even when an outsider is drawn in first', () => {
        const town = buildTown(snapshot(['s', 't'], [['x', 't'], ['a', 's']]), layout({ drawnIn: { x: 's' } }))
        expect(ids(town.buildings.find((b) => b.key === 's')!)).toEqual(['a', 'x'])
    })

    it('draws a layout from a newer reader as the default town, read-only', () => {
        const town = buildTown(snapshot(['a'], []), layout({ minReader: 2, buildings: { a: { col: 5, row: 5 } } }))
        expect(town.readOnly).toBe(true)
        expect(town.buildings[1]).toMatchObject({ col: -1, row: -1 })
    })
})

describe('stackFloors', () => {
    const occupant = (i: number, look: Occupant['look'] = 'idle'): Occupant => ({ agentId: `o${i}`, name: `o${i}`, look, pictureUrl: null, homeBoxLabel: null, chief: false })
    const many = (n: number, looks: Record<number, Occupant['look']> = {}) => Array.from({ length: n }, (_, i) => occupant(i, looks[i]))
    const town = (n: number) => buildTown({ workspaceId: '7', boxes: [{ id: 's', name: 'S', createdAt: null }], agents: Array.from({ length: n }, (_, i) => ({ id: `a${i}`, name: `a${i}`, boxId: 's', createdOrder: i, status: 'idle' as const, disabled: false, pictureUrl: null, pictureTile: null, pictureKind: 'buddy' as const, templateId: null, look: null })), chief: { status: 'idle' }, pending: 0, fetchedAt: '', note: null }, null).buildings[1]

    it('seats one on the top floor and four on each floor under it', () => {
        expect(shape(town(1))).toEqual([1])
        expect(shape(town(2))).toEqual([1, 1])
        expect(shape(town(5))).toEqual([1, 4])
        expect(shape(town(6))).toEqual([1, 4, 1])
        expect(shape(town(13))).toEqual([1, 4, 4, 4])
    })
    it('holds 13 at most and counts the rest', () => {
        expect(BUILDING_SEATS).toBe(13)
        const full = town(20)
        expect(shape(full)).toEqual([1, 4, 4, 4])
        expect(full.more).toBe(7)
    })
    it('never leaves out a waiting or error agent', () => {
        const stacked = stackFloors(many(20, { 15: 'error', 19: 'waiting' }))
        const seated = stacked.floors.flat().map((o) => o.agentId)
        expect(seated).toHaveLength(13)
        expect(seated).toContain('o15')
        expect(seated).toContain('o19')
        expect(seated.slice(0, 1)).toEqual(['o0'])
        expect(stacked.more).toBe(7)
    })
    it('seats the Chief of Staff alone on top of Crew HQ', () => {
        const hq = buildTown({ workspaceId: '7', boxes: [{ id: 's', name: 'S', createdAt: null }], agents: [{ id: 'a', name: 'a', boxId: 's', createdOrder: 0, status: 'idle', disabled: false, pictureUrl: null, pictureTile: null, pictureKind: 'buddy' as const, templateId: null, look: null }], chief: { status: 'working' }, pending: 0, fetchedAt: '', note: null }, layout({ drawnIn: { a: HQ_KEY } })).buildings[0]
        expect(hq.floors.map((floor) => floor.map((o) => o.agentId))).toEqual([[CHIEF_ID], ['a']])
    })
})

describe('parseLayout', () => {
    it('refuses what is not a layout', () => {
        for (const raw of [null, 'x', 5, [], { schema: 2 }]) expect(parseLayout(raw)).toBeNull()
    })
    it('keeps well-formed entries and drops the rest', () => {
        const parsed = parseLayout({ schema: 1, minReader: 1, buildings: { a: { col: 1, row: 2 }, b: { col: 1.5, row: 0 }, c: { col: 50, row: 0 }, d: 'x' }, managers: { a: 'm', b: 7 }, drawnIn: { z: HQ_KEY, y: '' }, extra: true })
        expect(parsed).toEqual({ schema: 1, minReader: 1, buildings: { a: { col: 1, row: 2 } }, managers: { a: 'm' }, drawnIn: { z: HQ_KEY } })
    })
    it('keeps entries for Boxes and agents this member can\'t see', () => {
        expect(parseLayout({ schema: 1, buildings: { unknown: { col: 4, row: 4 } } })?.buildings.unknown).toEqual({ col: 4, row: 4 })
    })
})
