// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The Blocks window's channels. Every handler answers the Blocks window only: any other sender,
// the main window included, gets nothing.

import { ipcMain, type IpcMainInvokeEvent, type WebContents } from 'electron'
import { CREW_BLOCKS_IPC } from '../../shared/crew-blocks/channels'
import type { TakeMeThere } from '../../shared/crew-blocks/actions'
import type { Snapshot } from '../../shared/crew-blocks/types'

export { CREW_BLOCKS_EVENTS } from '../../shared/crew-blocks/channels'

export type BlocksIpcHandlers = {
    snapshot: () => Snapshot | null
    openAgent: (agentId: string) => void
    showMain: () => void
    locale: () => string
}

export function fromBlocks(sender: WebContents | null | undefined, blocks: WebContents | null): boolean {
    return !!sender && !!blocks && sender === blocks
}

const MAX_ID = 100

export function cleanAgentId(raw: unknown): string | null {
    return typeof raw === 'string' && raw.length > 0 && raw.length <= MAX_ID ? raw : null
}

export function cleanDestination(raw: unknown): TakeMeThere | null {
    if (!raw || typeof raw !== 'object') return null
    const { kind, agentId } = raw as { kind?: unknown; agentId?: unknown }
    if (kind === 'box') return { kind: 'box' }
    const id = cleanAgentId(agentId)
    return kind === 'agent' && id ? { kind: 'agent', agentId: id } : null
}

export function registerBlocksIpc(blocksContents: () => WebContents | null, handlers: BlocksIpcHandlers): void {
    const guard = (event: IpcMainInvokeEvent) => fromBlocks(event.sender, blocksContents())
    ipcMain.handle(CREW_BLOCKS_IPC.snapshot, (event) => (guard(event) ? handlers.snapshot() : null))
    ipcMain.handle(CREW_BLOCKS_IPC.locale, (event) => (guard(event) ? handlers.locale() : 'en'))
    ipcMain.handle(CREW_BLOCKS_IPC.openAgent, (event, raw: unknown) => {
        const agentId = cleanAgentId(raw)
        if (guard(event) && agentId) handlers.openAgent(agentId)
    })
    ipcMain.handle(CREW_BLOCKS_IPC.takeMeThere, (event, raw: unknown) => {
        const destination = cleanDestination(raw)
        if (!guard(event) || !destination) return
        if (destination.kind === 'agent') handlers.openAgent(destination.agentId)
        else handlers.showMain()
    })
}
