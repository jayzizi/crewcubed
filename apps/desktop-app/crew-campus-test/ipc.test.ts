// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import type { WebContents } from 'electron'
import { describe, expect, it, vi } from 'vitest'
import { CREW_BLOCKS_IPC } from '../src/shared/crew-blocks/channels'
import { cleanAgentId, cleanDestination, fromBlocks, registerBlocksIpc } from '../src/main/crew-blocks/ipc'

const handlers = vi.hoisted(() => new Map<string, (event: { sender: unknown }, ...args: unknown[]) => unknown>())
vi.mock('electron', () => ({ ipcMain: { handle: (channel: string, handler: (event: { sender: unknown }, ...args: unknown[]) => unknown) => handlers.set(channel, handler) } }))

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
    it('sends a person only to an agent\'s chat or the main window', () => {
        expect(cleanDestination({ kind: 'agent', agentId: 'chase' })).toEqual({ kind: 'agent', agentId: 'chase' })
        expect(cleanDestination({ kind: 'box', agentId: 'ignored' })).toEqual({ kind: 'box' })
        for (const raw of [null, 'box', { kind: 'agent' }, { kind: 'agent', agentId: 'x'.repeat(101) }, { kind: 'agent', agentId: 7 }, { kind: 'delete', agentId: 'chase' }, { kind: 'url', href: 'https://example.com' }]) expect(cleanDestination(raw)).toBeNull()
    })
    it('takes a person there only when the Blocks window asks', () => {
        const blocks = contents(1)
        const openAgent = vi.fn()
        const showMain = vi.fn()
        registerBlocksIpc(() => blocks, { snapshot: () => null, locale: () => 'en', openAgent, showMain })
        const takeMeThere = handlers.get(CREW_BLOCKS_IPC.takeMeThere)!
        takeMeThere({ sender: contents(2) }, { kind: 'agent', agentId: 'chase' })
        takeMeThere({ sender: contents(2) }, { kind: 'box' })
        takeMeThere({ sender: blocks }, { kind: 'url', href: 'https://example.com' })
        expect(openAgent).not.toHaveBeenCalled()
        expect(showMain).not.toHaveBeenCalled()
        takeMeThere({ sender: blocks }, { kind: 'agent', agentId: 'chase' })
        takeMeThere({ sender: blocks }, { kind: 'box' })
        expect(openAgent).toHaveBeenCalledWith('chase')
        expect(showMain).toHaveBeenCalledOnce()
    })
})
