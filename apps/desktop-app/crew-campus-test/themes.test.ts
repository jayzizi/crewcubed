import { describe, expect, it } from 'vitest'

import { themeFor, THEMES } from '../src/shared/crew-blocks/themes'

describe('themeFor', () => {
    it('gives the same Box the same office look every time', () => {
        expect(themeFor('box-42')).toBe(themeFor('box-42'))
    })

    it('spreads Boxes over the looks', () => {
        const used = new Set(Array.from({ length: 60 }, (_, i) => themeFor(`box-${i}`).name))
        expect(used.size).toBeGreaterThan(THEMES.length / 2)
    })
})
