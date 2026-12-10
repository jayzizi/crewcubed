import { hashedBuddyLook } from '@rerun/ui/iso-grid/buddy-look'
import { describe, expect, it } from 'vitest'

import { AtlasLayout, cellAt, PER_PAGE } from '../src/renderer/src/crew-blocks/campus/atlas'
import { campusView, needsYou } from '../src/renderer/src/crew-blocks/campus/model'
import { blocksStrings } from '../src/shared/crew-blocks/strings'
import { CHIEF_ID, HQ_KEY, type Snapshot, type SnapshotAgent } from '../src/shared/crew-blocks/types'

const strings = blocksStrings('en')
const agent = (id: string, boxId: string, createdOrder: number, extra: Partial<SnapshotAgent> = {}): SnapshotAgent => ({ id, name: id.toUpperCase(), boxId, createdOrder, status: 'idle', disabled: false, pictureUrl: null, pictureTile: null, pictureKind: 'buddy', templateId: null, look: null, ...extra })
const snap = (agents: SnapshotAgent[], boxes = [{ id: 'b', name: 'Sales', createdAt: '2026-01-01' }]): Snapshot => ({ workspaceId: '7', boxes, agents, chief: { status: 'working' }, pending: 0, fetchedAt: '', note: null })

describe('campusView', () => {
    it('lists Crew HQ with the Chief, then each Box by floor', () => {
        const view = campusView(snap([agent('a', 'b', 0), agent('c', 'b', 1), agent('d', 'b', 2)]), strings, 'chief.png')
        expect(view.buildings.map((b) => b.key)).toEqual([HQ_KEY, 'b'])
        expect(view.buildings[0].floors[0].agents.map((a) => a.id)).toEqual([CHIEF_ID])
        expect(view.buildings[1].floors.map((f) => [f.label, f.agents.map((a) => a.id)])).toEqual([
            ['Top floor', ['a']],
            ['Floor 1', ['c', 'd']],
        ])
    })

    it('words the sign of a full building and lists every agent', () => {
        const many = Array.from({ length: 16 }, (_, i) => agent(`a${i}`, 'b', i))
        const view = campusView(snap(many), strings, 'chief.png')
        expect(view.model.buildings.get('b')!.sign).toBe('Sales · +3 more')
        expect(view.buildings[1].floors.flatMap((f) => f.agents)).toHaveLength(16)
    })

    it('marks the building of an agent in error, and of one waiting', () => {
        const view = campusView(snap([agent('a', 'b', 0, { status: 'waiting' }), agent('c', 'x', 1, { status: 'error' })], [{ id: 'b', name: 'S', createdAt: '1' }, { id: 'x', name: 'X', createdAt: '2' }]), strings, 'chief.png')
        expect(view.model.buildings.get('b')!.worst).toBe('waiting')
        expect(view.model.buildings.get('x')!.worst).toBe('error')
    })

    it('tiles only agents with a picture, the Chief always', () => {
        const view = campusView(snap([agent('a', 'b', 0, { pictureTile: 'data:a', pictureKind: 'cutout' }), agent('c', 'b', 1, { pictureTile: 'data:c', pictureKind: 'upload' }), agent('d', 'b', 2)]), strings, 'chief.png')
        expect(view.tiles).toEqual([
            { agentId: CHIEF_ID, dataUrl: 'chief.png', flat: false },
            { agentId: 'a', dataUrl: 'data:a', flat: false },
            { agentId: 'c', dataUrl: 'data:c', flat: true },
        ])
    })

    it('puts agents that need you first, then errors, each oldest first', () => {
        const view = campusView(snap([agent('e1', 'b', 0, { status: 'error' }), agent('w2', 'b', 2, { status: 'waiting' }), agent('w1', 'b', 1, { status: 'waiting' }), agent('i', 'b', 3)]), strings, 'chief.png')
        expect(needsYou(view.agents.values()).map((a) => a.id)).toEqual(['w1', 'w2', 'e1'])
    })
})

describe('buddy colour', () => {
    it('is the main app\'s hashed colour when the agent has no look, and its own colour when it has one', () => {
        const view = campusView(snap([agent('plain', 'b', 0), agent('dressed', 'b', 1, { look: { eyes: 'dot', mouth: 'none', color: '#00b862' } as SnapshotAgent['look'] })]), strings, 'chief.png')
        expect(view.model.agents.get('plain')!.buddyColour).toBe(parseInt(hashedBuddyLook('plain').color.slice(1), 16))
        expect(view.model.agents.get('dressed')!.buddyColour).toBe(0x00b862)
    })
})

describe('AtlasLayout', () => {
    it('keeps a key in its cell and reuses freed cells', () => {
        const layout = new AtlasLayout()
        expect(layout.place(['a', 'b', 'c']).fresh).toEqual(['a', 'b', 'c'])
        const second = layout.place(['a', 'c', 'd'])
        expect(second.fresh).toEqual(['d'])
        expect(second.cells.get('d')).toEqual(cellAt(0, 1))
        expect(second.cells.get('c')).toEqual(cellAt(0, 2))
    })
    it('opens a second page past 256 tiles', () => {
        const layout = new AtlasLayout()
        layout.place(Array.from({ length: PER_PAGE + 1 }, (_, i) => `k${i}`))
        expect(layout.pages()).toBe(2)
    })
})
