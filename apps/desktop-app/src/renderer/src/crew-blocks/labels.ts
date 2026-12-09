// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The main app's own words for each action, in the person's language: read from Rerun's language
// packs, so a menu here says exactly what the main app's menu says.

import { matchLocale } from '@rerun/i18n'
import { ACTIONS, type Action, type ActionId } from '../../../shared/crew-blocks/actions'

type Messages = Record<string, unknown>

const OTHER_LABELS = {
    openChat: { file: 'builder', path: 'contextMenu.openChat', english: 'Open chat' },
    boxMore: { file: 'workspaceView', path: 'list.boxMore', english: 'Actions for {name}' },
    boxList: { file: 'workspaceView', path: 'list.label', english: 'Coworkers' },
    boardView: { file: 'workspaceView', path: 'switch.board', english: 'Board' },
    classicView: { file: 'workspaceView', path: 'switch.simple', english: 'Classic' },
} satisfies Record<string, Action['label']>

export type Labels = Record<ActionId | keyof typeof OTHER_LABELS, string>
type Files = { builder?: Messages; workspaceView?: Messages }

const PACKS = import.meta.glob<Messages>('../../../../../../packages/i18n/messages/*/{builder,workspaceView}.json', { import: 'default' })

function read(messages: Messages | undefined, path: string): string | null {
    let at: unknown = messages
    for (const part of path.split('.')) at = at && typeof at === 'object' ? (at as Messages)[part] : undefined
    return typeof at === 'string' && at.trim() ? at : null
}

export function labelsFrom(files: Files): Labels {
    const all: [string, Action['label']][] = [...ACTIONS.map((action): [string, Action['label']] => [action.id, action.label]), ...Object.entries(OTHER_LABELS)]
    return Object.fromEntries(all.map(([id, label]) => [id, read(files[label.file], label.path) ?? label.english])) as Labels
}

export async function loadLabels(locale: string): Promise<Labels> {
    const pack = matchLocale(locale)
    if (!pack) return labelsFrom({})
    const load = (file: keyof Files) => PACKS[`../../../../../../packages/i18n/messages/${pack}/${file}.json`]?.().catch(() => undefined)
    const [builder, workspaceView] = await Promise.all([load('builder'), load('workspaceView')])
    return labelsFrom({ builder, workspaceView })
}
