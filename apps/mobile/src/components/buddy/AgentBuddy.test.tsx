import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import { AgentBuddy } from './AgentBuddy'
import { CUBES, cubeOf } from './cubes'
import { BuddyLooksProvider } from './looks'
import type { BuddyLook } from './look'

const PICTURE = 'https://app.crewcubed.com/coworker-images/cube-07.webp'
const looks = new Map<string, BuddyLook>([
    ['pictured', { eyes: 'heart', color: '#00b862', picture: PICTURE }],
    ['plain', { eyes: 'heart', color: '#00b862' }],
])
const wrapper = ({ children }: { children: ReactNode }) => <BuddyLooksProvider looks={looks}>{children}</BuddyLooksProvider>

describe('AgentBuddy', () => {
    it('shows the picture its coworker wears, as the web does', async () => {
        await render(<AgentBuddy agentId="pictured" size={40} mood="working" animated={false} />, { wrapper })

        expect(screen.getByTestId('coworker-picture')).toBeTruthy()
    })

    it('gives a coworker with no picture the cube agent its id picks', async () => {
        await render(<AgentBuddy agentId="plain" size={40} animated={false} />, { wrapper })

        expect(screen.getByTestId('coworker-picture-image').props.source).toEqual([cubeOf('plain').image])
    })

    it('falls back on its cube agent when the picture cannot be loaded', async () => {
        await render(<AgentBuddy agentId="pictured" size={40} animated={false} />, { wrapper })

        await act(async () => fireEvent(screen.getByTestId('coworker-picture-image'), 'error', { nativeEvent: { error: 'not found' } }))

        expect(screen.getByTestId('coworker-picture-image').props.source).toEqual([cubeOf('pictured').image])
    })

    it('picks the same cube for a coworker every time', () => {
        expect(cubeOf('agent-1')).toBe(cubeOf('agent-1'))
        expect(CUBES).toContain(cubeOf('agent-1'))
    })

    it('still draws the buddy for the widgets, which capture an SVG', async () => {
        await render(<AgentBuddy agentId="pictured" size={40} animated={false} svgRef={{ current: null }} />, { wrapper })

        expect(screen.queryByTestId('coworker-picture')).toBeNull()
    })
})
