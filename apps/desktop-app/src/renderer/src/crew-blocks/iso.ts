// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Isometric maths for Blocks. TILE_W, TILE_H and isoPosition are copied from Rerun's
// packages/ui/src/iso-grid/iso.ts on purpose: a later Rerun change there can't move our town.

export const TILE_W = 56
export const TILE_H = 28

export function isoPosition(col: number, row: number) {
    return { left: (col - row) * (TILE_W / 2), top: (col + row) * (TILE_H / 2) }
}

// One grid cell of Blocks is several of Rerun's tiles wide, so neighbouring buildings keep a wide
// street between them and a tall building behind hides less of the one in front.
export const CELL_SCALE = 8
// A building's footprint, as half the width and half the height of its roof diamond.
export const HALF_W = 84
export const HALF_H = 42
export const FLOOR_H = 56

export function cellCentre(col: number, row: number) {
    const { left, top } = isoPosition(col, row)
    return { x: left * CELL_SCALE, y: top * CELL_SCALE }
}

const pts = (points: [number, number][]) => points.map(([x, y]) => `${x},${y}`).join(' ')

// The three visible faces of a block standing on the diamond centred at (x, base), `height` tall.
export function blockFaces(x: number, base: number, height: number) {
    const top = base - height
    return {
        left: pts([[x - HALF_W, top], [x, top + HALF_H], [x, base + HALF_H], [x - HALF_W, base]]),
        right: pts([[x, top + HALF_H], [x + HALF_W, top], [x + HALF_W, base], [x, base + HALF_H]]),
        roof: pts([[x, top - HALF_H], [x + HALF_W, top], [x, top + HALF_H], [x - HALF_W, top]]),
        ground: pts([[x, base - HALF_H], [x + HALF_W, base], [x, base + HALF_H], [x - HALF_W, base]]),
    }
}
