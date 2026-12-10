import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import { AgentBuddy } from './AgentBuddy'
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

    it('draws the buddy of a coworker with no picture', async () => {
        await render(<AgentBuddy agentId="plain" size={40} animated={false} />, { wrapper })

        expect(screen.queryByTestId('coworker-picture')).toBeNull()
    })

    it('falls back on the buddy when the picture cannot be loaded', async () => {
        await render(<AgentBuddy agentId="pictured" size={40} animated={false} />, { wrapper })

        await act(async () => fireEvent(screen.getByTestId('coworker-picture-image'), 'error', { nativeEvent: { error: 'not found' } }))

        expect(screen.queryByTestId('coworker-picture')).toBeNull()
    })

    it('draws the buddy for a look being tried on', async () => {
        await render(<AgentBuddy agentId="pictured" size={40} animated={false} look={{ eyes: 'round' }} />, { wrapper })

        expect(screen.queryByTestId('coworker-picture')).toBeNull()
    })
})
