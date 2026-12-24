import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp, signedIn } from '../test/render-app'

afterEach(() => {
  vi.unstubAllGlobals()
})

const bubble = () => document.querySelector<HTMLElement>('[data-tab-bubble]')!

describe('bubble behind the active tab', () => {
  it('starts at the active tab without moving', async () => {
    renderApp('/account/invite', (path) => signedIn(path))
    await screen.findByRole('navigation', { name: 'Hauptnavigation' })
    expect(bubble()).toHaveAttribute('data-tab-bubble', '3')
    expect(bubble().style.animation).toBe('')
  })

  it('glides to the chosen tab, with the front edge ahead', async () => {
    renderApp('/', (path) => signedIn(path))
    const user = userEvent.setup()
    const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' })
    const element = bubble()

    await user.click(within(nav).getByRole('link', { name: 'Stats' }))
    // The same element has to stay, otherwise it would jump
    expect(bubble()).toBe(element)
    expect(element).toHaveAttribute('data-tab-bubble', '2')
    expect(element.style.transition).toMatch(/left 500ms.*right 240ms/)
    expect(element.style.animation).toContain('bubble-a')

    await user.click(within(nav).getByRole('link', { name: 'Freunde' }))
    expect(element).toHaveAttribute('data-tab-bubble', '1')
    expect(element.style.transition).toMatch(/left 240ms.*right 500ms/)
    expect(element.style.animation).toContain('bubble-b')
  })
})
