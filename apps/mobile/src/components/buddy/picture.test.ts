import { pictureAddress } from './picture'

describe('pictureAddress', () => {
    it('keeps an address of the organization bucket as it is', () => {
        expect(pictureAddress('https://bucket.example.com/org/cube-07.png', 'https://app.crewcubed.com')).toBe('https://bucket.example.com/org/cube-07.png')
    })

    it('reads a base image from the server the phone talks to', () => {
        expect(pictureAddress('/coworker-images/cube-07.webp', 'https://app.crewcubed.com')).toBe('https://app.crewcubed.com/coworker-images/cube-07.webp')
        expect(pictureAddress('/coworker-images/cube-07.webp', 'https://app.crewcubed.com/')).toBe('https://app.crewcubed.com/coworker-images/cube-07.webp')
    })

    it('has no picture without a fetchable address', () => {
        expect(pictureAddress(undefined, 'https://app.crewcubed.com')).toBeNull()
        expect(pictureAddress('', 'https://app.crewcubed.com')).toBeNull()
        expect(pictureAddress('/somewhere-else/x.png', 'https://app.crewcubed.com')).toBeNull()
        expect(pictureAddress('javascript:alert(1)', 'https://app.crewcubed.com')).toBeNull()
    })
})
