import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import * as THREE from '../src/renderer/src/crew-blocks/vendor/three.module.min.js'

const declared = (file: string) => [...readFileSync(new URL(`../src/renderer/src/crew-blocks/vendor/${file}`, import.meta.url), 'utf8').matchAll(/^export (?:class|const) (\w+)/gm)].map((match) => match[1])

describe('vendored three.js', () => {
    it('is release 169', () => {
        expect(THREE.REVISION).toBe('169')
    })

    it('exports every value its hand-written types declare', () => {
        const module = THREE as unknown as Record<string, unknown>
        const missing = declared('three.module.min.d.ts').filter((name) => module[name] === undefined)
        expect(missing).toEqual([])
    })

    it('has OrbitControls reading the vendored module, and nothing else', async () => {
        const source = readFileSync(new URL('../src/renderer/src/crew-blocks/vendor/OrbitControls.js', import.meta.url), 'utf8')
        expect(source).not.toMatch(/from 'three'/)
        expect([...source.matchAll(/^\} from '([^']+)'/gm)].map((match) => match[1])).toEqual(['./three.module.min.js'])
        const controls = (await import('../src/renderer/src/crew-blocks/vendor/OrbitControls.js')) as Record<string, unknown>
        expect(declared('OrbitControls.d.ts').filter((name) => controls[name] === undefined)).toEqual([])
    })
})
