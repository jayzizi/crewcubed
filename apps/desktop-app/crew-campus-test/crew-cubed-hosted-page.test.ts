import { describe, expect, it } from 'vitest'
import { hostedPageScript } from '../src/main/crew-cubed/hosted-page-script'
import { rerunTextPatterns } from '../src/main/crew-cubed/rerun-text'
import { SIGN_IN_CREW, SIGN_IN_PATHS } from '../src/main/crew-cubed/signin-board'

describe('Crew Cubed additions to the hosted pages', () => {
    it('is a script the page can run', () => {
        expect(() => new Function(hostedPageScript())).not.toThrow()
    })

    it('carries the six cube agents inside it, so nothing is fetched', () => {
        expect(SIGN_IN_CREW).toHaveLength(6)
        for (const cube of SIGN_IN_CREW) expect(cube.image).toMatch(/^data:image\/webp;base64,/)
    })

    it('shows the cubes on the sign-in pages only', () => {
        for (const path of ['/auth', '/auth/code', '/invite/abc', '/login']) expect(SIGN_IN_PATHS.test(path)).toBe(true)
        for (const path of ['/', '/settings', '/authors', '/c/123']) expect(SIGN_IN_PATHS.test(path)).toBe(false)
    })
})

describe('Rerun named in the hosted desktop texts', () => {
    const patterns = rerunTextPatterns().map((source) => new RegExp(source))
    const named = (text: string) => patterns.some((pattern) => pattern.test(text))

    it('knows the texts seen in Preferences', () => {
        for (const text of ['Rerun starts with your Mac, in the menu bar.', 'In Rerun', 'Rerun 0.11.0', 'Open in Rerun']) expect(named(text)).toBe(true)
    })

    it('leaves any other text alone', () => {
        for (const text of ['Rerun', 'Rerun the last job', 'Ask Rerun support about it', 'In Rerun we trust']) expect(named(text)).toBe(false)
    })
})
