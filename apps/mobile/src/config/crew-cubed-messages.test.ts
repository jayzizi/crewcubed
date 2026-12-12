// [CREW-CUBED] The texts Crew Cubed adds reach every pack, without touching packages/i18n.
import { LOCALES } from '@rerun/i18n'

import { CREW_CUBED_MESSAGES } from '@/config/crew-cubed-messages'
import { messagesFor } from '@/i18n/messages'

describe('Crew Cubed texts', () => {
    it.each(LOCALES)('reach the %s pack', locale => {
        const messages = messagesFor(locale)
        expect(messages.mobileCoworker.look.cubeHint).toBe(CREW_CUBED_MESSAGES[locale].mobileCoworker.look.cubeHint)
        expect(messages.mobileCoworker.look.openWeb).toBe(CREW_CUBED_MESSAGES[locale].mobileCoworker.look.openWeb)
        expect(messages.mobileSettings.preferences.sourceCode).toBe(CREW_CUBED_MESSAGES[locale].mobileSettings.preferences.sourceCode)
    })

    it("keep Rerun's own texts of the same groups", () => {
        expect(messagesFor('en').mobileSettings.preferences.terms).toBe('Terms of Service')
    })
})
