import { describe, expect, it } from 'vitest'

import { buildCampus, type LabelMaker } from '../src/renderer/src/crew-blocks/campus/build'
import { campusView } from '../src/renderer/src/crew-blocks/campus/model'
import { blocksStrings } from '../src/shared/crew-blocks/strings'
import type { Snapshot, SnapshotAgent, StatusLook } from '../src/shared/crew-blocks/types'
import * as THREE from '../src/renderer/src/crew-blocks/vendor/three.module.min.js'

const strings = blocksStrings('en')
const label: LabelMaker = () => new THREE.Texture()
const STATUSES: StatusLook[] = ['working', 'waiting', 'error', 'idle', 'offline']

function snapshot(boxes: number, perBox: number, shift = 0): Snapshot {
    const agents: SnapshotAgent[] = []
    for (let b = 0; b < boxes; b++)
        for (let i = 0; i < perBox; i++)
            agents.push({ id: `a${b}-${i}`, name: `A${b}-${i}`, boxId: `b${b}`, createdOrder: agents.length, status: STATUSES[(i + shift) % 5], disabled: false, pictureUrl: null, pictureTile: null, pictureKind: 'buddy', templateId: null, look: null })
    return { workspaceId: '7', boxes: Array.from({ length: boxes }, (_, b) => ({ id: `b${b}`, name: `Box ${b}`, createdAt: `2026-01-01T00:00:${String(b).padStart(2, '0')}Z` })), agents, chief: { status: 'working' }, pending: 0, fetchedAt: '', note: null }
}

const modelOf = (s: Snapshot) => campusView(s, strings, 'chief.png').model

describe('the 3D campus', () => {
    it('draws one building per Box plus Crew HQ', () => {
        const campus = buildCampus(label)
        campus.update(modelOf(snapshot(9, 5)))
        const signs: string[] = []
        for (const child of campus.root.children) for (const part of child.children) if (typeof part.userData.buildingKey === 'string') signs.push(part.userData.buildingKey)
        expect(signs.sort()).toEqual(['b0', 'b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8', 'hq'].sort())
        campus.dispose()
    })

    it('frees what it built: counts return to baseline after 100 updates', () => {
        const campus = buildCampus(label)
        const small = modelOf(snapshot(3, 4))
        const large = modelOf(snapshot(12, 14))
        // Shared materials (one per status, theme and beacon colour) are made the first time they are
        // needed and kept: the warm-up meets every one the loop will.
        for (let shift = 0; shift < 5; shift++) campus.update(modelOf(snapshot(3, 4, shift)))
        campus.update(large)
        campus.update(small)
        const baseline = campus.stats()
        for (let i = 0; i < 100; i++) {
            campus.update(i % 3 === 0 ? large : modelOf(snapshot(3, 4, i)))
            campus.update(small)
        }
        expect(campus.stats()).toEqual(baseline)
        campus.dispose()
        expect(campus.stats()).toEqual({ geometries: 0, materials: 0, textures: 0 })
    })

    it('changes only materials when only statuses change', () => {
        const campus = buildCampus(label)
        campus.update(modelOf(snapshot(4, 6)))
        const before = campus.stats()
        const groups = [...campus.root.children]
        expect(campus.update(modelOf(snapshot(4, 6, 2)))).toBe(false)
        expect(campus.stats()).toEqual(before)
        expect(campus.root.children.filter((child) => groups.includes(child)).length).toBe(groups.length)
        campus.dispose()
    })
})
