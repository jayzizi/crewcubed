import { describe, expect, it } from 'vitest'

import { themeFor, themeIndex, THEMES } from '../src/shared/crew-blocks/themes'

describe('themeFor', () => {
    it('gives the same Box the same office look every time', () => {
        expect(themeFor('box-42')).toBe(themeFor('box-42'))
        expect(themeIndex('box-42')).toBe(themeIndex('box-42'))
    })

    it('spreads Boxes over the looks', () => {
        const used = new Set(Array.from({ length: 60 }, (_, i) => themeIndex(`box-${i}`)))
        expect(used.size).toBeGreaterThan(THEMES.length / 2)
    })
})
