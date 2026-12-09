// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What a person may ask Crew Campus to change, and where it is finished: Crew Campus writes nothing,
// it names the main app's own action and takes the person there. Labels are the main app's own
// translations (`packages/i18n/messages/<locale>/<file>.json`); `english` is the fallback.

export type ActionId = 'renameAgent' | 'duplicateAgent' | 'moveAgent' | 'deleteAgent' | 'renameBox' | 'deleteBox' | 'newBox'
export type ActionTarget = 'agent' | 'box' | 'town'

export type Action = {
    id: ActionId
    target: ActionTarget
    label: { file: 'builder' | 'workspaceView'; path: string; english: string }
    // Which sentence of `strings.steps` says where to click. Classic's list has no agent Rename, so that one is board-only.
    steps: 'boardOrList' | 'boardOnly' | 'newBox'
}

export const ACTIONS: readonly Action[] = [
    { id: 'renameAgent', target: 'agent', label: { file: 'builder', path: 'contextMenu.rename', english: 'Rename' }, steps: 'boardOnly' },
    { id: 'duplicateAgent', target: 'agent', label: { file: 'builder', path: 'contextMenu.duplicate', english: 'Duplicate' }, steps: 'boardOrList' },
    { id: 'moveAgent', target: 'agent', label: { file: 'builder', path: 'contextMenu.moveToBox', english: 'Move to Box' }, steps: 'boardOrList' },
    { id: 'deleteAgent', target: 'agent', label: { file: 'builder', path: 'contextMenu.delete', english: 'Delete' }, steps: 'boardOrList' },
    { id: 'renameBox', target: 'box', label: { file: 'builder', path: 'contextMenu.rename', english: 'Rename' }, steps: 'boardOrList' },
    { id: 'deleteBox', target: 'box', label: { file: 'builder', path: 'contextMenu.delete', english: 'Delete' }, steps: 'boardOrList' },
    { id: 'newBox', target: 'town', label: { file: 'workspaceView', path: 'list.newBox', english: 'New Box' }, steps: 'newBox' },
]

export function actionsFor(target: ActionTarget): Action[] {
    return ACTIONS.filter((action) => action.target === target)
}

export type TakeMeThere = { kind: 'agent'; agentId: string } | { kind: 'box' }

export function destinationOf(action: Action, agentId: string | null): TakeMeThere {
    return action.target === 'agent' && agentId ? { kind: 'agent', agentId } : { kind: 'box' }
}
