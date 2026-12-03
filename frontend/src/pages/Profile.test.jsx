import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Profile from './Profile.jsx'

const studentProfile = {
  studentId: '00000000-0000-4000-8000-000000000001',
  fullName: 'Jordan Student',
  email: 'jordan@example.edu',
  year: 'Junior',
  concentration: 'Computer Science',
  linkedIn: null,
  aboutMe: null,
  createdAt: '2026-12-02T18:00:00.000Z',
  updatedAt: '2026-12-02T19:00:00.000Z',
}

const matchingProfile = {
  profileId: 'profile-1',
  careerInterest: 'Software Engineering',
  skills: ['Java', 'A very long skill name that should wrap without overflow'],
  coursework: ['Data Structures'],
  experienceLevel: 'Beginner / No internship',
  createdAt: '2026-12-02T18:00:00.000Z',
  updatedAt: '2026-12-02T19:00:00.000Z',
}

function installProfileApi({
  student = studentProfile,
  matching = matchingProfile,
  studentError = false,
} = {}) {
  let savedStudent = student
  let savedMatching = matching
  const fetchMock = vi.fn(async (url, options = {}) => {
    const isStudent = url.endsWith('/student-profile')
    const isWrite = options.method === 'PUT'

    if (isStudent) {
      if (isWrite) {
        savedStudent = {
          ...savedStudent,
          ...JSON.parse(options.body),
          studentId: studentProfile.studentId,
          createdAt: studentProfile.createdAt,
          updatedAt: '2026-12-02T20:00:00.000Z',
        }
        return { ok: true, json: async () => savedStudent }
      }

      if (studentError) {
        return { ok: false, status: 503 }
      }
      return savedStudent
        ? { ok: true, json: async () => savedStudent }
        : { ok: false, status: 404 }
    }

    if (url.endsWith('/matching-profile')) {
      if (isWrite) {
        savedMatching = {
          ...savedMatching,
          ...JSON.parse(options.body),
          profileId: savedMatching?.profileId ?? matchingProfile.profileId,
          createdAt:
            savedMatching?.createdAt ?? matchingProfile.createdAt,
          updatedAt: '2026-12-02T20:00:00.000Z',
        }
        return { ok: true, json: async () => savedMatching }
      }

      return savedMatching
        ? { ok: true, json: async () => savedMatching }
        : { ok: false, status: 404 }
    }

    throw new Error(`Unexpected request: ${url}`)
  })

  vi.stubGlobal('fetch', fetchMock)
  return {
    fetchMock,
    getStudent: () => savedStudent,
    getMatching: () => savedMatching,
  }
}

function RouteLocation() {
  const { pathname, search } = useLocation()
  return <output data-testid="route-location">{pathname}{search}</output>
}

function renderProfile(initialEntry = '/profile') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Profile />
      <RouteLocation />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  cleanup()
  window.localStorage.clear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Profile', () => {
  it('defaults to Personal Profile and loads each profile only once', async () => {
    const { fetchMock } = installProfileApi()
    renderProfile()

    expect(
      await screen.findByRole('heading', { name: 'Jordan Student' }),
    ).toBeInTheDocument()
    const personalTab = screen.getByRole('tab', { name: 'Personal Profile' })
    const matchingTab = await screen.findByRole('tab', {
      name: /Matching Profile Complete/,
    })
    expect(personalTab).toHaveAttribute('aria-selected', 'true')
    expect(matchingTab).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByText('Junior · Computer Science · jordan@example.edu'))
      .toBeInTheDocument()

    await userEvent.setup().click(matchingTab)
    const matchingPanel = screen.getByRole('tabpanel', {
      name: /Matching Profile Complete/,
    })
    expect(
      within(matchingPanel).getByRole('heading', {
        name: 'My Saved Matching Profile',
      }),
    ).toBeInTheDocument()
    expect(
      within(matchingPanel).getByText(
        'A very long skill name that should wrap without overflow',
      ),
    ).toHaveClass('saved-profile__skill')
    expect(
      within(matchingPanel).getByRole('link', {
        name: 'View Recommendations',
      }),
    ).toHaveAttribute('href', '/recommendations')

    expect(
      fetchMock.mock.calls.filter(([url, options]) =>
        url.endsWith('/student-profile') && options.method !== 'PUT',
      ),
    ).toHaveLength(1)
    expect(
      fetchMock.mock.calls.filter(([url, options]) =>
        url.endsWith('/matching-profile') && options.method !== 'PUT',
      ),
    ).toHaveLength(1)
  })

  it('supports arrow-key tab navigation and honors a matching-tab URL', async () => {
    installProfileApi()
    const user = userEvent.setup()
    renderProfile('/profile?tab=matching')

    const matchingTab = await screen.findByRole('tab', {
      name: /Matching Profile Complete/,
    })
    expect(matchingTab).toHaveAttribute('aria-selected', 'true')
    matchingTab.focus()
    await user.keyboard('{ArrowLeft}')

    const personalTab = screen.getByRole('tab', { name: 'Personal Profile' })
    expect(personalTab).toHaveFocus()
    expect(personalTab).toHaveAttribute('aria-selected', 'true')
  })

  it('shows independent loading states while each profile is fetched', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => {})),
    )
    const user = userEvent.setup()
    renderProfile()

    expect(
      screen.getByText('Loading your personal profile...'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: /Matching Profile Checking/ }))
    expect(
      screen.getByRole('heading', { name: 'Loading your matching profile' }),
    ).toBeInTheDocument()
  })

  it('updates and restores the selected tab through the URL', async () => {
    installProfileApi()
    const user = userEvent.setup()
    const { unmount } = renderProfile()

    await user.click(
      await screen.findByRole('tab', { name: /Matching Profile Complete/ }),
    )
    expect(screen.getByTestId('route-location')).toHaveTextContent(
      '/profile?tab=matching',
    )
    unmount()

    installProfileApi()
    renderProfile('/profile?tab=matching')
    expect(
      await screen.findByRole('tab', { name: /Matching Profile Complete/ }),
    ).toHaveAttribute('aria-selected', 'true')
  })

  it('defaults to the personal tab and removes invalid tab parameters', async () => {
    installProfileApi()
    renderProfile('/profile?tab=unknown&keep=yes')

    expect(
      screen.getByRole('tab', { name: 'Personal Profile' }),
    ).toHaveAttribute('aria-selected', 'true')
    await screen.findByRole('tab', { name: /Matching Profile Complete/ })
    expect(screen.getByTestId('route-location')).toHaveTextContent(
      '/profile?keep=yes',
    )
  })

  it('shows a create state and recommendation link when no matching profile exists', async () => {
    installProfileApi({ matching: null })
    renderProfile()

    await screen.findByRole('heading', { name: 'Jordan Student' })
    const matchingTab = screen.getByRole('tab', {
      name: /Matching Profile Not started/,
    })
    expect(
      screen.getByLabelText('Matching profile status: Not started'),
    ).toBeInTheDocument()
    await userEvent.setup().click(matchingTab)

    const matchingPanel = screen.getByRole('tabpanel', {
      name: /Matching Profile Not started/,
    })
    expect(
      within(matchingPanel).getByRole('heading', {
        name: 'Create My Matching Profile',
      }),
    ).toBeInTheDocument()
    expect(
      within(matchingPanel).getByRole('link', {
        name: 'View Recommendations',
      }),
    ).toBeInTheDocument()
  })

  it('shows create forms when neither profile has been completed', async () => {
    installProfileApi({ student: null, matching: null })
    const user = userEvent.setup()
    renderProfile()

    expect(
      await screen.findByRole('heading', { name: 'Create My Profile' }),
    ).toBeInTheDocument()
    await user.click(
      screen.getByRole('tab', { name: /Matching Profile Not started/ }),
    )
    expect(
      await screen.findByRole('heading', {
        name: 'Create My Matching Profile',
      }),
    ).toBeInTheDocument()
  })

  it('keeps matching-profile editing available without changing personal data', async () => {
    const api = installProfileApi()
    const user = userEvent.setup()
    renderProfile('/profile?tab=matching')

    await screen.findByRole('heading', { name: 'My Saved Matching Profile' })
    await user.click(screen.getByRole('button', { name: 'Edit My Profile' }))
    await screen.findByRole('heading', { name: 'Edit My Matching Profile' })
    await user.click(screen.getByRole('radio', { name: /Cybersecurity/ }))
    await user.click(screen.getByRole('button', { name: 'Save My Profile' }))

    expect(
      await screen.findByRole('heading', { name: 'My Saved Matching Profile' }),
    ).toBeInTheDocument()
    expect(api.getMatching().careerInterest).toBe('Cybersecurity')
    expect(api.getMatching().skills).toEqual(matchingProfile.skills)
    expect(api.getStudent()).toEqual(studentProfile)
    expect(
      api.fetchMock.mock.calls.some(
        ([url, options]) =>
          url.endsWith('/student-profile') && options.method === 'PUT',
      ),
    ).toBe(false)
  })

  it('keeps personal and matching profile updates independent', async () => {
    const api = installProfileApi()
    const user = userEvent.setup()
    renderProfile()

    await screen.findByRole('heading', { name: 'Jordan Student' })
    await user.click(screen.getByRole('button', { name: 'Edit Profile' }))
    const nameInput = screen.getByLabelText('Full Name')
    await user.clear(nameInput)
    await user.type(nameInput, 'Jordan Updated')
    await user.click(screen.getByRole('button', { name: 'Save Profile' }))

    expect(await screen.findByRole('heading', { name: 'Jordan Updated' }))
      .toBeInTheDocument()
    expect(screen.getByTestId('route-location')).toHaveTextContent('/profile')
    expect(api.getMatching()).toEqual(matchingProfile)
    expect(api.getStudent().fullName).toBe('Jordan Updated')
  })

  it('keeps the Matching Profile tab selected after saving the questionnaire', async () => {
    installProfileApi({ matching: null })
    const user = userEvent.setup()
    renderProfile('/profile?tab=matching')

    await screen.findByRole('heading', { name: 'Create My Matching Profile' })
    await user.click(screen.getByRole('radio', { name: /Software Engineering/ }))
    await user.click(
      screen.getByRole('radio', { name: /Beginner \/ No internship/ }),
    )
    await user.click(screen.getByRole('button', { name: 'Save My Profile' }))

    expect(
      await screen.findByRole('heading', { name: 'My Saved Matching Profile' }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('route-location')).toHaveTextContent(
      '/profile?tab=matching',
    )
  })

  it('imports an existing browser profile without discarding it on initial load', async () => {
    const legacyProfile = {
      fullName: 'Casey Legacy',
      email: 'casey@example.edu',
      year: 'Senior',
      concentration: 'Cybersecurity',
      linkedIn: '',
      aboutMe: 'Previously saved in this browser.',
    }
    window.localStorage.setItem(
      'cci-career-navigator-student-profile',
      JSON.stringify(legacyProfile),
    )
    const api = installProfileApi({ student: null })

    renderProfile()

    expect(
      await screen.findByRole('heading', { name: 'Casey Legacy' }),
    ).toBeInTheDocument()
    expect(api.getStudent().concentration).toBe('Cybersecurity')
    expect(window.localStorage.getItem('cci-career-navigator-student-profile'))
      .toContain('Casey Legacy')
  })

  it('keeps profile errors independent', async () => {
    installProfileApi({ studentError: true, matching: null })
    renderProfile()

    expect(
      await screen.findByRole('alert', {
        name: '',
      }),
    ).toHaveTextContent('Your student profile could not be loaded.')
    await userEvent.setup().click(
      screen.getByRole('tab', { name: /Matching Profile Not started/ }),
    )
    expect(
      screen.getByRole('heading', { name: 'Create My Matching Profile' }),
    ).toBeInTheDocument()
  })
})
