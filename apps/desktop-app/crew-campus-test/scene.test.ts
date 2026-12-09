import { describe, expect, it } from 'vitest'

import { campusFrom } from '../src/shared/crew-blocks/campus'
import { ringCells } from '../src/shared/crew-blocks/layout'
import { cameraFit, CELL, FOOT, sceneFrom } from '../src/shared/crew-blocks/scene'
import { HQ_KEY } from '../src/shared/crew-blocks/types'

const campusOf = (boxCount: number) =>
    campusFrom(
        {
            boxes: Array.from({ length: boxCount }, (_, i) => ({ id: `b${i}`, name: `B${i}`, createdAt: `2026-01-01T00:00:${String(i).padStart(2, '0')}Z` })),
            agents: Array.from({ length: boxCount * 3 }, (_, i) => ({ id: `a${i}`, name: `A${i}`, boxId: `b${i % boxCount}`, createdOrder: i, status: 'idle' as const })),
            chief: { status: 'idle' },
        },
        { untitledBox: 'Untitled Box' },
    )

describe('ring cells', () => {
    it('gives ring k 8k cells', () => {
        for (const k of [1, 2, 3, 4]) expect(ringCells(k)).toHaveLength(8 * k)
    })
})

describe('sceneFrom', () => {
    it.each([1, 8, 9, 24, 40])('places %i Boxes without two buildings on one spot', (count) => {
        const scene = sceneFrom(campusOf(count))
        expect(scene.buildings).toHaveLength(count + 1)
        const spots = new Set(scene.buildings.map((b) => `${b.col},${b.row}`))
        expect(spots.size).toBe(count + 1)
        for (const b of scene.buildings) for (const other of scene.buildings) if (b !== other) expect(Math.max(Math.abs(b.centre[0] - other.centre[0]), Math.abs(b.centre[2] - other.centre[2]))).toBeGreaterThanOrEqual(CELL)
    })

    it('keeps every desk inside its building', () => {
        for (const b of sceneFrom(campusOf(9)).buildings) {
            for (const seat of b.seats) {
                expect(Math.abs(seat.desk[0] - b.centre[0])).toBeLessThan(FOOT / 2)
                expect(Math.abs(seat.desk[2] - b.centre[2])).toBeLessThan(FOOT / 2)
            }
        }
    })

    it('puts HQ at the centre with the Chief on its top floor', () => {
        const hq = sceneFrom(campusOf(2)).buildings.find((b) => b.key === HQ_KEY)!
        expect(hq.centre).toEqual([0, 0, 0])
        expect(hq.seats.at(-1)!.desk[1]).toBe((hq.levels - 1) * 2.5)
    })

    it('fits the camera around the whole campus', () => {
        const { bounds } = sceneFrom(campusOf(24))
        for (const aspect of [0.6, 1, 2]) {
            const { distance, target } = cameraFit(bounds, aspect, 40)
            const radius = Math.hypot(bounds.max[0] - bounds.min[0], bounds.max[1] - bounds.min[1], bounds.max[2] - bounds.min[2]) / 2
            expect(distance).toBeGreaterThan(radius)
            expect(target[0]).toBeCloseTo(0)
        }
    })
})
