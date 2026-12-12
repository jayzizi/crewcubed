// [CREW-CUBED] Rerun's desktop texts are renamed when they load (src/shared/crew-cubed-messages.ts).
import { describe, expect, it } from 'vitest'
import { LOCALES } from '@rerun/i18n'
import { desktopAppMessages } from '../src/shared/messages'

// The texts only: some of Rerun's keys are named after it (`server.notRerun`).
function texts(tree: unknown): string[] {
    if (typeof tree === 'string') return [tree]
    return tree !== null && typeof tree === 'object' ? Object.values(tree).flatMap(texts) : []
}

describe('desktop texts under the Crew Cubed name', () => {
    it('never name Rerun, in any language', () => {
        for (const locale of LOCALES) expect(texts(desktopAppMessages(locale, 'Crew Cubed')).filter(text => /rerun/i.test(text))).toEqual([])
    })

    it('say Crew Cubed where Rerun said Rerun Cloud and Rerun server', () => {
        const server = desktopAppMessages('en', 'Crew Cubed').server
        expect(server.useRerunCloud).toBe('Use Crew Cubed')
        expect(server.notRerun).toBe('This address is not a Crew Cubed server.')
        expect(server.invalid).toBe('Enter an address like app.crewcubed.com.')
    })

    it("use an organization's own name in its workspace", () => {
        expect(desktopAppMessages('en', 'Nordlys').server.description).toBe('Enter the address of the Nordlys server you use.')
    })
})
