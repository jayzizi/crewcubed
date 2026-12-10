import chase from '../../../resources/crew-cubed/signin/chase.webp?inline'
import dash from '../../../resources/crew-cubed/signin/dash.webp?inline'
import grace from '../../../resources/crew-cubed/signin/grace.webp?inline'
import holly from '../../../resources/crew-cubed/signin/holly.webp?inline'
import leo from '../../../resources/crew-cubed/signin/leo.webp?inline'
import quinn from '../../../resources/crew-cubed/signin/quinn.webp?inline'

// [CREW-CUBED] Our cube agents around the hosted sign-in form, the same six the phone app's sign-in
// shows (apps/mobile/src/components/auth/AuthBoard.tsx). The page is Rerun Cloud's and its layout is
// not ours to rely on, so nothing of it is touched: the cubes sit on a layer of their own above it, in
// the side margins only, and never take a click.

export const SIGN_IN_PATHS = /^\/(auth|invite|login|sign-in|signin)(\/|$)/

// Where each cube sits: left or right margin, height as a fraction of the window, size against the largest.
export const SIGN_IN_CREW = [
    { image: holly, side: 'left', x: 0.1, y: 0.18, scale: 0.8 },
    { image: grace, side: 'left', x: 0.2, y: 0.48, scale: 0.92 },
    { image: leo, side: 'left', x: 0.09, y: 0.76, scale: 0.86 },
    { image: dash, side: 'right', x: 0.11, y: 0.2, scale: 0.88 },
    { image: chase, side: 'right', x: 0.21, y: 0.5, scale: 1 },
    { image: quinn, side: 'right', x: 0.1, y: 0.8, scale: 0.84 },
] as const

// Below this width the margins are too narrow for a cube beside the form.
export const SIGN_IN_MIN_WIDTH = 960
