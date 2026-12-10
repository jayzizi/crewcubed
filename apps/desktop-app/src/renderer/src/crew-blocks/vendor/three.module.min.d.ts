// [CREW-CUBED] Crew Campus. Hand-written types for the vendored three.js r169: only what Crew Campus
// uses. crew-campus-test/vendor.test.ts checks that every value declared here exists in the module.

export const REVISION: string
export const DoubleSide: number
export const PCFSoftShadowMap: number
export const SRGBColorSpace: string

export class EventDispatcher {
    addEventListener(type: string, listener: (event: { type: string }) => void): void
    removeEventListener(type: string, listener: (event: { type: string }) => void): void
}

export class Vector2 {
    constructor(x?: number, y?: number)
    x: number
    y: number
    set(x: number, y: number): this
}

export class Vector3 {
    constructor(x?: number, y?: number, z?: number)
    x: number
    y: number
    z: number
    set(x: number, y: number, z: number): this
    setY(y: number): this
    copy(v: Vector3): this
    clone(): Vector3
    add(v: Vector3): this
    sub(v: Vector3): this
    subVectors(a: Vector3, b: Vector3): this
    addScaledVector(v: Vector3, s: number): this
    lerpVectors(a: Vector3, b: Vector3, t: number): this
    multiplyScalar(s: number): this
    normalize(): this
    dot(v: Vector3): number
    length(): number
    project(camera: Camera): this
    setScalar(s: number): this
}

export class Quaternion {
    setFromAxisAngle(axis: Vector3, angle: number): this
}

export class Matrix4 {
    makeTranslation(x: number, y: number, z: number): this
    makeRotationY(theta: number): this
    multiply(m: Matrix4): this
    compose(position: Vector3, quaternion: Quaternion, scale: Vector3): this
}

export class Color {
    constructor(color?: number)
    setHex(hex: number): this
}

export class Euler {
    x: number
    y: number
    z: number
}

export class Object3D extends EventDispatcher {
    position: Vector3
    rotation: Euler
    scale: Vector3
    visible: boolean
    castShadow: boolean
    receiveShadow: boolean
    frustumCulled: boolean
    renderOrder: number
    userData: Record<string, unknown>
    children: Object3D[]
    add(...objects: Object3D[]): this
    remove(...objects: Object3D[]): this
    clear(): this
}

export class Group extends Object3D {}

export class Scene extends Object3D {
    background: Color | null
}

export class BufferAttribute {
    needsUpdate: boolean
}

export class InstancedBufferAttribute extends BufferAttribute {
    constructor(array: Float32Array, itemSize: number)
}

export class BufferGeometry {
    setAttribute(name: string, attribute: BufferAttribute): this
    translate(x: number, y: number, z: number): this
    clone(): BufferGeometry
    dispose(): void
}

export class BoxGeometry extends BufferGeometry {
    constructor(width?: number, height?: number, depth?: number)
}
export class PlaneGeometry extends BufferGeometry {
    constructor(width?: number, height?: number)
}
export class CircleGeometry extends BufferGeometry {
    constructor(radius?: number, segments?: number)
}
export class SphereGeometry extends BufferGeometry {
    constructor(radius?: number, widthSegments?: number, heightSegments?: number)
}
export class CylinderGeometry extends BufferGeometry {
    constructor(radiusTop?: number, radiusBottom?: number, height?: number, radialSegments?: number)
}

export class Texture extends EventDispatcher {
    colorSpace: string
    anisotropy: number
    needsUpdate: boolean
    dispose(): void
}

export class CanvasTexture extends Texture {
    constructor(canvas: HTMLCanvasElement | OffscreenCanvas)
}

export type Shader = { vertexShader: string; fragmentShader: string }

export class Material extends EventDispatcher {
    transparent: boolean
    onBeforeCompile: (shader: Shader) => void
    dispose(): void
}

type MaterialOptions = {
    color?: number
    map?: Texture | null
    transparent?: boolean
    opacity?: number
    alphaTest?: number
    side?: number
    depthWrite?: boolean
    depthTest?: boolean
}

export class MeshBasicMaterial extends Material {
    constructor(options?: MaterialOptions)
}

export class MeshStandardMaterial extends Material {
    constructor(options?: MaterialOptions & { roughness?: number; metalness?: number; emissive?: number; emissiveIntensity?: number })
    emissiveIntensity: number
}

export class SpriteMaterial extends Material {
    constructor(options?: MaterialOptions)
}

export class Mesh extends Object3D {
    constructor(geometry?: BufferGeometry, material?: Material)
    geometry: BufferGeometry
    material: Material
}

export class InstancedMesh extends Mesh {
    constructor(geometry: BufferGeometry, material: Material, count: number)
    count: number
    instanceMatrix: BufferAttribute
    instanceColor: BufferAttribute | null
    setMatrixAt(index: number, matrix: Matrix4): void
    setColorAt(index: number, color: Color): void
    computeBoundingSphere(): void
    dispose(): this
}

export class Sprite extends Object3D {
    constructor(material?: SpriteMaterial)
    material: SpriteMaterial
}

export class Camera extends Object3D {}

export class PerspectiveCamera extends Camera {
    constructor(fov?: number, aspect?: number, near?: number, far?: number)
    fov: number
    aspect: number
    updateProjectionMatrix(): void
}

export class OrthographicCamera extends Camera {
    left: number
    right: number
    top: number
    bottom: number
    far: number
    updateProjectionMatrix(): void
}

export class Light extends Object3D {}

export class HemisphereLight extends Light {
    constructor(sky?: number, ground?: number, intensity?: number)
}

export class DirectionalLight extends Light {
    constructor(color?: number, intensity?: number)
    target: Object3D
    shadow: { mapSize: Vector2; camera: OrthographicCamera }
}

export type Intersection = { object: Object3D; point: Vector3; instanceId?: number; distance: number }

export class Raycaster {
    setFromCamera(pointer: Vector2, camera: Camera): void
    intersectObjects(objects: Object3D[], recursive?: boolean): Intersection[]
}

export class WebGLRenderer {
    constructor(options?: { canvas?: HTMLCanvasElement; antialias?: boolean; powerPreference?: 'default' | 'low-power' | 'high-performance' })
    shadowMap: { enabled: boolean; autoUpdate: boolean; needsUpdate: boolean; type: number }
    info: { memory: { geometries: number; textures: number }; render: { calls: number; triangles: number } }
    setPixelRatio(ratio: number): void
    setSize(width: number, height: number, updateStyle?: boolean): void
    render(scene: Scene, camera: Camera): void
    dispose(): void
}
