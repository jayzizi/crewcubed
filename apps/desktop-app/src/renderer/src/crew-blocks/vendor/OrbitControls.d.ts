// [CREW-CUBED] Crew Campus. Hand-written types for the vendored OrbitControls: only what Crew Campus uses.

import type { Camera, EventDispatcher, Vector3 } from './three.module.min.js'

export class OrbitControls extends EventDispatcher {
    constructor(object: Camera, domElement?: HTMLElement)
    target: Vector3
    enableDamping: boolean
    minPolarAngle: number
    maxPolarAngle: number
    minDistance: number
    maxDistance: number
    screenSpacePanning: boolean
    update(deltaTime?: number | null): boolean
    dispose(): void
}
