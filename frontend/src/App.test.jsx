import { render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App.jsx'

afterEach(() => {
  vi.unstubAllGlobals()
})

function RouteLocation() {
  const { pathname, search } = useLocation()
  return <output data-testid="route-location">{pathname}{search}</output>
}

describe('App profile routes', () => {
  it.each([
    ['/matching-profile', '/profile?tab=matching', 'matching'],
    [
      '/student-profile?tab=matching&source=legacy',
      '/profile?tab=matching&source=legacy',
      'matching',
    ],
    ['/student-profile', '/profile', 'personal'],
  ])('redirects %s to the unified profile route', async (entry, route, tab) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 404 })),
    )

    render(
      <MemoryRouter initialEntries={[entry]}>
        <App />
        <RouteLocation />
      </MemoryRouter>,
    )

    expect(await screen.findByTestId('route-location')).toHaveTextContent(route)
    expect(
      screen.getByRole('tab', { name: 'Personal Profile' }),
    ).toHaveAttribute('aria-selected', tab === 'personal' ? 'true' : 'false')
    expect(
      screen.getByRole('tab', { name: /Matching Profile/ }),
    ).toHaveAttribute('aria-selected', tab === 'matching' ? 'true' : 'false')
  })
})
