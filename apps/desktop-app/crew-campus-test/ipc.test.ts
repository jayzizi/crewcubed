// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import type { WebContents } from 'electron'
import { describe, expect, it } from 'vitest'
import { cleanAgentId, fromBlocks } from '../src/main/crew-blocks/ipc'

const contents = (id: number) => ({ id }) as unknown as WebContents

describe('Blocks IPC', () => {
    it('answers the Blocks window only', () => {
        const blocks = contents(1)
        expect(fromBlocks(blocks, blocks)).toBe(true)
        expect(fromBlocks(contents(2), blocks)).toBe(false)
        expect(fromBlocks(blocks, null)).toBe(false)
        expect(fromBlocks(null, blocks)).toBe(false)
    })
    it('takes plain, bounded agent ids', () => {
        expect(cleanAgentId('agent-1')).toBe('agent-1')
        for (const raw of ['', 'x'.repeat(101), 5, null, {}]) expect(cleanAgentId(raw)).toBeNull()
    })
})
