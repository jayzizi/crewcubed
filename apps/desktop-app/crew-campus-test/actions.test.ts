import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { stepsOf } from '../src/renderer/src/crew-blocks/FinishPanel'
import { labelsFrom, loadLabels } from '../src/renderer/src/crew-blocks/labels'
import { ACTIONS, actionsFor, destinationOf } from '../src/shared/crew-blocks/actions'
import { blocksStrings } from '../src/shared/crew-blocks/strings'

const english = (file: string) => JSON.parse(readFileSync(new URL(`../../../packages/i18n/messages/en/${file}.json`, import.meta.url), 'utf8')) as Record<string, unknown>
const at = (messages: unknown, path: string) => path.split('.').reduce<unknown>((node, part) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined), messages)
const strings = blocksStrings('en')
const labels = labelsFrom({})

describe('actions', () => {
    it('lists the menus of G10: four for an agent, two for a Box, New Box for the town', () => {
        expect(actionsFor('agent').map((action) => action.id)).toEqual(['renameAgent', 'duplicateAgent', 'moveAgent', 'deleteAgent'])
        expect(actionsFor('box').map((action) => action.id)).toEqual(['renameBox', 'deleteBox'])
        expect(actionsFor('town').map((action) => action.id)).toEqual(['newBox'])
    })

    it('names each action with a key the main app\'s English pack has, and the same words', () => {
        for (const action of ACTIONS) expect(at(english(action.label.file), action.label.path)).toBe(action.label.english)
        expect(labelsFrom({ builder: english('builder'), workspaceView: english('workspaceView') })).toEqual(labelsFrom({}))
    })

    it('says where to click for every action, and always ends with the greyed-out line', () => {
        for (const action of ACTIONS) {
            const steps = stepsOf({ action, name: 'Sales', agentId: null }, labels, strings)
            expect(steps[0]).toContain(action.steps === 'card' ? labels.card : labels[action.id])
            expect(steps.at(-1)).toBe(strings.steps.greyed)
        }
        const rename = ACTIONS.find((action) => action.id === 'renameBox')!
        expect(stepsOf({ action: rename, name: 'Sales', agentId: null }, labels, strings)[0]).toBe('In the main app, right-click Sales in the Coworkers list, then Rename.')
        const renameAgent = ACTIONS.find((action) => action.id === 'renameAgent')!
        expect(stepsOf({ action: renameAgent, name: 'Chase', agentId: 'chase' }, labels, strings)[0]).toBe('In the main app, right-click Chase in the Coworkers list, choose Coworker card, then click the name on the card.')
        const newBox = ACTIONS.find((action) => action.id === 'newBox')!
        expect(stepsOf({ action: newBox, name: '', agentId: null }, labels, strings)[0]).toBe('In the main app, use New Box at the top of the Coworkers list.')
        for (const action of ACTIONS) for (const sentence of stepsOf({ action, name: 'X', agentId: null }, labels, strings)) expect(sentence).not.toMatch(/[{}]/)
        const remove = ACTIONS.find((action) => action.id === 'deleteBox')!
        expect(stepsOf({ action: remove, name: 'Sales', agentId: null }, labels, strings)).toContain(strings.steps.deleteBox)
    })

    it('takes agent actions to the agent\'s chat and the rest to the main window', () => {
        expect(destinationOf(actionsFor('agent')[2], 'chase')).toEqual({ kind: 'agent', agentId: 'chase' })
        expect(destinationOf(actionsFor('box')[0], null)).toEqual({ kind: 'box' })
        expect(destinationOf(actionsFor('town')[0], null)).toEqual({ kind: 'box' })
    })
})

describe('labels', () => {
    it('falls back to English for a missing key', () => {
        expect(labelsFrom({ builder: { contextMenu: { rename: 'Renommer' } } })).toMatchObject({ renameAgent: 'Renommer', deleteAgent: 'Delete', newBox: 'New Box', openChat: 'Open chat', boxList: 'Coworkers' })
    })

    it('reads the person\'s language from the main app\'s packs, and English for an unknown one', async () => {
        const french = await loadLabels('fr-FR')
        expect(french.renameAgent).toBe(at(JSON.parse(readFileSync(new URL('../../../packages/i18n/messages/fr/builder.json', import.meta.url), 'utf8')), 'contextMenu.rename'))
        expect(await loadLabels('xx')).toEqual(labelsFrom({}))
        expect((await loadLabels('zh-TW')).newBox).toBeTruthy()
        expect(await loadLabels('zh-Hant-HK')).toEqual(await loadLabels('zh-TW'))
    })
})
