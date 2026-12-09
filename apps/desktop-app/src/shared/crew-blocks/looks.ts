// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// One rule for the look of an agent: the dock's live mood when the main window gave one, otherwise
// the status in the hub's agent list. A disabled agent is always offline.

import type { StatusLook } from './types'

export function lookOf(listStatus: string | null | undefined, dockMood: string | null | undefined, disabled: boolean): StatusLook {
    if (disabled) return 'offline'
    return fromWord(dockMood ?? listStatus)
}

function fromWord(word: string | null | undefined): StatusLook {
    switch (word) {
        case 'working':
            return 'working'
        case 'waiting':
        case 'waiting_human':
            return 'waiting'
        case 'error':
            return 'error'
        case 'asleep':
        case 'offline':
            return 'offline'
        default:
            return 'idle'
    }
}

// The Chief of Staff is only ever working or idle on Blocks.
export function chiefLookOf(dockMood: string | null | undefined): StatusLook {
    return dockMood === 'working' ? 'working' : 'idle'
}
