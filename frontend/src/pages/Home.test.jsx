import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ExploreCompanies from './ExploreCompanies.jsx'
import Home from './Home.jsx'
import Profile from './Profile.jsx'

afterEach(() => {
  vi.unstubAllGlobals()
})

function renderHome() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/companies" element={<ExploreCompanies />} />
        <Route path="/profile" element={<Profile />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Home opportunity cards', () => {
  it('links Explore Companies to the existing companies page', async () => {
    const user = userEvent.setup()
    renderHome()

    await user.click(screen.getByRole('link', { name: 'Explore Companies' }))

    expect(
      screen.getByRole('heading', { name: 'Explore Companies' }),
    ).toBeInTheDocument()
  })

  it('links Get Matched to the questionnaire, not recommendations', async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 404 })),
    )
    renderHome()

    const getMatched = screen.getByRole('link', { name: 'Get Matched' })
    expect(getMatched).toHaveAttribute(
      'href',
      '/profile?tab=matching',
    )
    await user.click(getMatched)

    expect(
      await screen.findByRole('heading', { name: 'Create My Matching Profile' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Recommended Companies' }),
    ).not.toBeInTheDocument()
  })

  it('links Get Started to the Personal Profile tab', async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 404 })),
    )
    renderHome()

    await user.click(screen.getByRole('link', { name: 'Get Started' }))

    expect(screen.getByRole('heading', { name: 'Create My Profile' }))
      .toBeInTheDocument()
    expect(
      screen.getByText('Manage your personal information.'),
    ).toBeInTheDocument()
  })
})
