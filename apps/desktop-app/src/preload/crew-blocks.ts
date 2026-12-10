// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The Blocks window's preload: `window.crewBlocks` and nothing else. It imports only `electron`
// and the channel names, so the bundler never shares a chunk with the app's own preload (a
// sandboxed preload can load nothing but `electron`).

import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { CREW_BLOCKS_EVENTS, CREW_BLOCKS_IPC } from '../shared/crew-blocks/channels'
import type { CrewBlocksApi, Handoff, Snapshot, WindowStatus } from '../shared/crew-blocks/types'

const api: CrewBlocksApi = {
    snapshot: () => ipcRenderer.invoke(CREW_BLOCKS_IPC.snapshot) as Promise<Snapshot | null>,
    onSnapshot: (callback) => {
        const listener = (_event: IpcRendererEvent, snapshot: Snapshot | null) => callback(snapshot)
        ipcRenderer.on(CREW_BLOCKS_EVENTS.snapshot, listener)
        return () => ipcRenderer.removeListener(CREW_BLOCKS_EVENTS.snapshot, listener)
    },
    onHandoffs: (callback) => {
        const listener = (_event: IpcRendererEvent, handoffs: Handoff[]) => callback(handoffs)
        ipcRenderer.on(CREW_BLOCKS_EVENTS.handoffs, listener)
        return () => ipcRenderer.removeListener(CREW_BLOCKS_EVENTS.handoffs, listener)
    },
    onWindowStatus: (callback) => {
        const listener = (_event: IpcRendererEvent, status: WindowStatus) => callback(status)
        ipcRenderer.on(CREW_BLOCKS_EVENTS.windowStatus, listener)
        return () => ipcRenderer.removeListener(CREW_BLOCKS_EVENTS.windowStatus, listener)
    },
    openAgent: (agentId) => void ipcRenderer.invoke(CREW_BLOCKS_IPC.openAgent, String(agentId)),
    takeMeThere: (destination) => void ipcRenderer.invoke(CREW_BLOCKS_IPC.takeMeThere, destination),
    locale: () => ipcRenderer.invoke(CREW_BLOCKS_IPC.locale) as Promise<string>,
}

contextBridge.exposeInMainWorld('crewBlocks', api)
