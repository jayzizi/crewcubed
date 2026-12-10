import { hashUnit } from './look'

// Crew Cubed's cube agents, bundled so a coworker without a saved picture still wears one of them.
export const CUBES: readonly { name: string; image: number }[] = [
    { name: 'Chase', image: require('../../../assets/images/cubes/chase.png') },
    { name: 'Grace', image: require('../../../assets/images/cubes/grace.png') },
    { name: 'Leo', image: require('../../../assets/images/cubes/leo.png') },
    { name: 'Quinn', image: require('../../../assets/images/cubes/quinn.png') },
    { name: 'Faye', image: require('../../../assets/images/cubes/faye.png') },
    { name: 'Holly', image: require('../../../assets/images/cubes/holly.png') },
    { name: 'Dash', image: require('../../../assets/images/cubes/dash.png') },
    { name: 'Blaze', image: require('../../../assets/images/cubes/blaze.png') },
    { name: 'Milo', image: require('../../../assets/images/cubes/milo.png') },
    { name: 'Bolt', image: require('../../../assets/images/cubes/bolt.png') },
    { name: 'Judd', image: require('../../../assets/images/cubes/judd.png') },
    { name: 'Belle', image: require('../../../assets/images/cubes/belle.png') },
    { name: 'Sparky', image: require('../../../assets/images/cubes/sparky.png') },
    { name: 'Hue', image: require('../../../assets/images/cubes/hue.png') },
    { name: 'Winston', image: require('../../../assets/images/cubes/winston.png') },
    { name: 'Gizmo', image: require('../../../assets/images/cubes/gizmo.png') },
    { name: 'Sprocket', image: require('../../../assets/images/cubes/sprocket.png') },
    { name: 'Stanley', image: require('../../../assets/images/cubes/stanley.png') },
    { name: 'Atlas', image: require('../../../assets/images/cubes/atlas.png') },
    { name: 'Stella', image: require('../../../assets/images/cubes/stella.png') },
    { name: 'Penny', image: require('../../../assets/images/cubes/penny.png') },
    { name: 'Trek', image: require('../../../assets/images/cubes/trek.png') },
    { name: 'Tempo', image: require('../../../assets/images/cubes/tempo.png') },
    { name: 'Poppy', image: require('../../../assets/images/cubes/poppy.png') },
    { name: 'Morgan', image: require('../../../assets/images/cubes/morgan.png') },
    { name: 'Bishop', image: require('../../../assets/images/cubes/bishop.png') },
    { name: 'Ellie', image: require('../../../assets/images/cubes/ellie.png') },
    { name: 'Flick', image: require('../../../assets/images/cubes/flick.png') },
    { name: 'Goldie', image: require('../../../assets/images/cubes/goldie.png') },
    { name: 'Haven', image: require('../../../assets/images/cubes/haven.png') },
    { name: 'Roger', image: require('../../../assets/images/cubes/roger.png') },
    { name: 'Buck', image: require('../../../assets/images/cubes/buck.png') },
    { name: 'Page', image: require('../../../assets/images/cubes/page.png') },
    { name: 'Bobbi', image: require('../../../assets/images/cubes/bobbi.png') },
    { name: 'Rudy', image: require('../../../assets/images/cubes/rudy.png') },
    { name: 'Shay', image: require('../../../assets/images/cubes/shay.png') },
    { name: 'Sunny', image: require('../../../assets/images/cubes/sunny.png') },
    { name: 'Gem', image: require('../../../assets/images/cubes/gem.png') },
    { name: 'Biscuit', image: require('../../../assets/images/cubes/biscuit.png') },
    { name: 'Ivy', image: require('../../../assets/images/cubes/ivy.png') },
]

const CUBE_SALT = 7

export function cubeOf(agentId: string) {
    return CUBES[Math.floor(hashUnit(agentId, CUBE_SALT) * CUBES.length)]
}
