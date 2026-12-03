import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import MatchDetails from './MatchDetails.jsx'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

const recommendation = {
  id: 'company-b',
  name: 'Company B',
  industry: 'Financial Services',
  roles: ['Software Development'],
  skills: ['Python', 'SQL', 'Cloud'],
  location: 'Charlotte, NC',
  workArrangement: 'HYBRID',
  term: 'Spring 2027',
}

const matchingProfile = {
  profileId: 'profile-b',
  careerInterest: 'Software Engineering',
  skills: ['Java', 'SQL', 'Git'],
  coursework: ['Data Structures', 'Database Design'],
  experienceLevel: 'Beginner / No internship',
  createdAt: '2026-11-14T20:00:00.000Z',
  updatedAt: '2026-11-14T21:00:00.000Z',
}

function companyRecord(overrides = {}) {
  return {
    companyId: 'company-b-uuid',
    slug: 'company-b',
    name: 'Company B',
    industry: 'Financial Services',
    description: 'PostgreSQL company description.',
    roles: [
      {
        roleId: 'role-b-uuid',
        slug: 'software-development',
        title: 'Software Development',
        description: 'Build and maintain financial software.',
        location: 'Charlotte, NC',
        employmentType: 'INTERNSHIP',
        workArrangement: 'HYBRID',
        term: 'Spring 2027',
        minimumExperienceLevel: { label: 'Beginner / No internship' },
        isActive: true,
        skills: [{ name: 'Python' }, { name: 'SQL' }, { name: 'Cloud' }],
        coursework: [{ name: 'Database Design' }, { name: 'Machine Learning' }],
        careerInterests: [{ label: 'Software Engineering' }],
      },
    ],
    ...overrides,
  }
}

function currentRoleMatch(overrides = {}) {
  return {
    roleId: 'role-b-uuid',
    title: 'Software Development',
    companyId: 'company-b-uuid',
    companyName: 'Company B',
    companySlug: 'company-b',
    score: 82,
    coveragePercent: 80,
    factors: [
      {
        name: 'skills',
        weight: 40,
        earned: 32,
        detail: 'Current profile skills match.',
      },
    ],
    matchedSkills: ['Current profile skill'],
    missingSkills: ['Cloud'],
    missingCoursework: ['Machine Learning'],
    note: 'Current provisional match.',
    companyCareersUrl: null,
    companySourceUrl: null,
    companySourceType: 'user_provided_screenshot',
    companyVerificationStatus: 'unverified',
    companyLastVerifiedAt: null,
    sourceUrl: null,
    sourceType: 'user_provided_screenshot',
    sourcePage: null,
    externalJobId: null,
    verificationStatus: 'unverified',
    lastVerifiedAt: null,
    postingStatus: 'unknown',
    matchingMode: 'provisional',
    matchingDataNote: 'Current role associations are provisional.',
    ...overrides,
  }
}

function mockCompanyApi(...companies) {
  const responses = companies.flatMap((company) => [
    {
      ok: true,
      json: async () =>
        company
          ? [
              {
                companyId: company.companyId,
                slug: company.slug,
                name: company.name,
              },
            ]
          : [],
    },
    ...(company
      ? [
          {
            ok: true,
            status: 200,
            json: async () => company,
          },
        ]
      : []),
  ])
  const fetchMock = vi.fn().mockImplementation((url) => {
    if (url.endsWith('/matching-profile')) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => matchingProfile,
      })
    }

    if (url.endsWith('/recommendations')) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ recommendations: [] }),
      })
    }

    return Promise.resolve(responses.shift())
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function renderMatchDetails({
  id = recommendation.id,
  selectedRecommendation = recommendation,
  profile = matchingProfile,
  includeState = true,
  roleId,
} = {}) {
  const entry = {
    pathname: `/recommendations/${id}/details`,
    ...(roleId ? { search: `?roleId=${encodeURIComponent(roleId)}` } : {}),
    ...(includeState
      ? { state: { recommendation: selectedRecommendation, matchingProfile: profile } }
      : {}),
  }

  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route
          path="/recommendations/:companySlug/details"
          element={<MatchDetails />}
        />
      </Routes>
    </MemoryRouter>,
  )
}

function CompanySwitcher() {
  const navigate = useNavigate()

  return (
    <button
      type="button"
      onClick={() =>
        navigate('/recommendations/company-b/details?roleId=role-c-uuid', {
          state: {
            recommendation: {
              id: 'company-b',
              name: 'Company B',
              roles: ['Cloud Engineer'],
            },
            matchingProfile,
          },
        })
      }
    >
      Open Second Role
    </button>
  )
}

describe('MatchDetails', () => {
  const renderExplanation = async ({ missingSkills, skillGapMessage }) => {
    const user = userEvent.setup()
    const factors = [
      {
        name: 'skills',
        weight: 40,
        earned: 20,
        detail: '1 of 2 skills matched.',
      },
      {
        name: 'careerInterest',
        weight: 25,
        earned: null,
        detail: 'No career-interest data is available; excluded from the score.',
      },
      {
        name: 'coursework',
        weight: 20,
        earned: 20,
        detail: '2 of 2 courses matched.',
      },
      {
        name: 'experience',
        weight: 15,
        earned: 0,
        detail: 'Below the minimum experience level by 2.',
      },
    ]

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.endsWith('/matching-profile')) {
          return {
            ok: true,
            json: async () => ({
              ...matchingProfile,
              profileId: 'profile-1',
              updatedAt: '2026-11-14T21:00:00.000Z',
            }),
          }
        }
        if (url.endsWith('/recommendations')) {
          return {
            ok: true,
            json: async () => ({
              recommendations: [
                {
                  roleId: 'role-b-uuid',
                  title: 'Software Development',
                  companyId: 'company-b-uuid',
                  companyName: 'Company B',
                  companySlug: 'company-b',
                  score: 53,
                  coveragePercent: 75,
                  factors,
                  matchedSkills: ['SQL'],
                  missingSkills,
                  matchedCoursework: ['Database Design', 'Machine Learning'],
                  missingCoursework: [],
                  note: 'Career relevance estimate, not a hiring probability.',
                  companyCareersUrl: null,
                  companySourceUrl: null,
                  companySourceType: 'test',
                  companyVerificationStatus: 'unverified',
                  companyLastVerifiedAt: null,
                  sourceUrl: null,
                  sourceType: null,
                  sourcePage: null,
                  externalJobId: null,
                  verificationStatus: 'unverified',
                  lastVerifiedAt: null,
                  postingStatus: 'unknown',
                  matchingMode: 'provisional',
                  matchingDataNote: null,
                },
              ],
            }),
          }
        }
        if (url.endsWith('/companies')) {
          return {
            ok: true,
            json: async () => [
              {
                companyId: 'company-b-uuid',
                slug: 'company-b',
                name: 'Company B',
              },
            ],
          }
        }
        if (url.endsWith('/companies/company-b-uuid')) {
          return {
            ok: true,
            status: 200,
            json: async () => companyRecord(),
          }
        }
        return { ok: false, status: 404, json: async () => ({}) }
      }),
    )

    renderMatchDetails({
      id: 'company-b',
      includeState: false,
      roleId: 'role-b-uuid',
    })

    expect(
      await screen.findByRole('heading', { name: 'Match Score Breakdown' }),
    ).toBeInTheDocument()
    if (missingSkills.length > 0) {
      expect(
        screen.getByRole('checkbox', {
          name: 'Practice the listed skill areas',
        }),
      ).toBeInTheDocument()
    }
    expect(
      screen.getByRole('checkbox', {
        name: 'Build experience relevant to the role',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('53%')).toBeInTheDocument()
    expect(screen.getByText('20 / 40 pts')).toBeInTheDocument()
    expect(screen.getByText('Unknown / 25 pts')).toBeInTheDocument()
    expect(screen.getByText('2 of 2 courses matched.')).toBeInTheDocument()
    expect(screen.getByText('SQL')).toBeInTheDocument()
    expect(screen.getByText(skillGapMessage)).toBeInTheDocument()
    if (missingSkills.length > 0) {
      expect(screen.getByText('Python')).toBeInTheDocument()
    }
    expect(screen.getByText('Database Design')).toBeInTheDocument()
    expect(screen.getByText('Machine Learning')).toBeInTheDocument()
    expect(
      screen.getByText(
        'No missing coursework was identified among the curated matching associations.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getAllByText(
        'No career-interest data is available; excluded from the score.',
      ),
    ).toHaveLength(2)
    expect(
      screen.getAllByText('Below the minimum experience level by 2.'),
    ).toHaveLength(2)
    expect(screen.getByText(/not the probability of being hired/i))
      .toBeInTheDocument()
    expect(
      screen.getByRole('progressbar', { name: 'Technical Skills points' }),
    ).toHaveAttribute('aria-valuenow', '20')
    expect(
      screen.getByRole('progressbar', { name: 'Career Interest points' }),
    ).not.toHaveAttribute('aria-valuenow')
    await user.click(
      screen.getByRole('checkbox', {
        name:
          missingSkills.length > 0
            ? 'Practice the listed skill areas'
            : 'Build experience relevant to the role',
      }),
    )
    await waitFor(() => {
      expect(
        Object.values(
          JSON.parse(
            localStorage.getItem('match-prep-profile-1-role-b-uuid'),
          ),
        ).some(Boolean),
      ).toBe(true)
    })
  }

  it.each([
    {
      description: 'with missing skills',
      missingSkills: ['Python'],
      skillGapMessage: 'Python',
    },
    {
      description: 'with no identified skill gaps',
      missingSkills: [],
      skillGapMessage:
        'No skill gaps were identified among the curated matching associations.',
    },
  ])('renders backend explanation data $description', renderExplanation)

  it('uses the current profile and fresh role match instead of stale route state', async () => {
    const updatedProfile = {
      ...matchingProfile,
      skills: ['Current profile skill'],
      updatedAt: '2026-12-02T21:00:00.000Z',
    }
    const latestMatch = currentRoleMatch()
    const company = companyRecord()
    const fetchMock = vi.fn(async (url) => {
      if (url.endsWith('/matching-profile')) {
        return { ok: true, status: 200, json: async () => updatedProfile }
      }

      if (url.endsWith('/recommendations')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ recommendations: [latestMatch] }),
        }
      }

      if (url.endsWith('/companies')) {
        return {
          ok: true,
          json: async () => [
            {
              companyId: company.companyId,
              slug: company.slug,
              name: company.name,
            },
          ],
        }
      }

      return {
        ok: true,
        status: 200,
        json: async () => company,
      }
    })
    vi.stubGlobal('fetch', fetchMock)
    renderMatchDetails({
      roleId: 'role-b-uuid',
      profile: { ...matchingProfile, skills: ['Stale profile skill'] },
    })

    expect(
      await screen.findByRole('heading', { name: 'Match Details and Prep' }),
    ).toBeInTheDocument()
    expect(screen.getByText('82%')).toBeInTheDocument()
    expect(
      screen.getByText('Current profile skill'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Stale profile skill')).not.toBeInTheDocument()
    expect(
      screen.getByText('Current role associations are provisional.'),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3001/api/matching-profile',
      expect.objectContaining({ cache: 'no-store' }),
    )
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3001/api/recommendations',
      expect.objectContaining({ cache: 'no-store' }),
    )
  })

  it('directs students without a matching profile to the questionnaire', async () => {
    const company = companyRecord()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.endsWith('/matching-profile')) {
          return { ok: false, status: 404 }
        }

        if (url.endsWith('/recommendations')) {
          return { ok: false, status: 404 }
        }
        if (url.endsWith('/companies')) {
          return {
            ok: true,
            json: async () => [
              {
                companyId: company.companyId,
                slug: company.slug,
                name: company.name,
              },
            ],
          }
        }

        return { ok: true, json: async () => company }
      }),
    )
    renderMatchDetails()

    expect(
      await screen.findByRole('link', {
        name: 'Complete Matching Profile',
      }),
    ).toHaveAttribute('href', '/profile?tab=matching')
  })

  it('renders company and role information from the company API', async () => {
    mockCompanyApi(companyRecord())
    renderMatchDetails()

    expect(
      await screen.findByRole('heading', { name: 'Match Details and Prep' }),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('heading', { name: 'Company B' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Software Development · Charlotte, NC · Internship · Hybrid · Spring 2027 · Beginner / No internship',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('PostgreSQL company description.')).toBeInTheDocument()
    expect(
      screen.getByText('Build and maintain financial software.'),
    ).toBeInTheDocument()
    expect(screen.getByText(/Curated role associations: Software Engineering/))
      .toBeInTheDocument()
    expect(
      screen.getByText(
        /Curated role associations: Database Design, Machine Learning/,
      ),
    )
      .toBeInTheDocument()
    expect(screen.getByText('N/A')).toBeInTheDocument()
    expect(
      screen.getByText(/Provisional career match/),
    ).toBeInTheDocument()
    expect(
      screen.getByText('No scored matching factors were provided for this view.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('region', { name: 'Personalized Match Explanation' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Skill gaps cannot be assessed without curated skill data.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Career-interest alignment is unavailable from the returned match data.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Questions to be ready for' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(6)
  })

  it('updates prep checklist completion and progress when tasks are checked', async () => {
    const user = userEvent.setup()
    const company = companyRecord()
    mockCompanyApi(company, company)
    const { unmount } = renderMatchDetails()

    expect(await screen.findByText('0 of 2 steps complete')).toBeInTheDocument()
    expect(
      await screen.findByRole('checkbox', { name: 'Prepare one relevant example' }),
    ).not.toBeChecked()
    expect(
      screen.getByText('Checklist progress is stored locally in this browser.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('checkbox', { name: 'Prepare questions about the role' }),
    ).not.toBeChecked()

    await user.click(
      screen.getByRole('checkbox', { name: 'Prepare one relevant example' }),
    )

    expect(screen.getByText('1 of 2 steps complete')).toBeInTheDocument()
    expect(
      screen.getByRole('progressbar', { name: 'Prep plan progress' }),
    ).toHaveAttribute('aria-valuenow', '1')
    expect(localStorage.getItem('match-prep-profile-b-role-b-uuid')).toBe(
      JSON.stringify({
        'general:example:role-b-uuid': true,
        'general:questions:role-b-uuid': false,
      }),
    )

    unmount()
    renderMatchDetails()
    expect(await screen.findByText('1 of 2 steps complete')).toBeInTheDocument()
    expect(
      screen.getByRole('checkbox', { name: 'Prepare one relevant example' }),
    ).toBeChecked()
  })

  it.each([
    '{invalid-json',
    '[true,false]',
    '{"general:example:role-b-uuid":"true"}',
  ])(
    'safely resets invalid or index-based saved checklist data: %s',
    async (savedValue) => {
      localStorage.setItem('match-prep-profile-b-role-b-uuid', savedValue)
      mockCompanyApi(companyRecord())
      renderMatchDetails()

      expect(
        await screen.findByText('0 of 2 steps complete'),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('checkbox', { name: 'Prepare one relevant example' }),
      ).not.toBeChecked()
      expect(
        localStorage.getItem('match-prep-profile-b-role-b-uuid'),
      ).toBe(savedValue)
    },
  )

  it('leaves company-only checklist progress unmigrated without clear ownership', async () => {
    const legacyValue = JSON.stringify([true, false, false, true])
    localStorage.setItem('match-prep-company-b-uuid', legacyValue)
    mockCompanyApi(companyRecord())
    renderMatchDetails()

    expect(await screen.findByText('0 of 2 steps complete')).toBeInTheDocument()
    expect(
      screen.getByRole('checkbox', { name: 'Prepare one relevant example' }),
    ).not.toBeChecked()
    expect(localStorage.getItem('match-prep-company-b-uuid')).toBe(legacyValue)
    expect(
      localStorage.getItem('match-prep-profile-b-role-b-uuid'),
    ).toBeNull()
  })

  it('scopes saved checklist completion to the matching profile', async () => {
    const user = userEvent.setup()
    const company = companyRecord()
    const profileA = { ...matchingProfile, profileId: 'profile-A' }
    const profileB = { ...matchingProfile, profileId: 'profile-B' }
    let profileRequestCount = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.endsWith('/matching-profile')) {
          profileRequestCount += 1
          return {
            ok: true,
            json: async () => (profileRequestCount === 1 ? profileA : profileB),
          }
        }
        if (url.endsWith('/recommendations')) {
          return { ok: true, json: async () => ({ recommendations: [] }) }
        }
        if (url.endsWith('/companies')) {
          return {
            ok: true,
            json: async () => [
              {
                companyId: company.companyId,
                slug: company.slug,
                name: company.name,
              },
            ],
          }
        }
        return { ok: true, json: async () => company }
      }),
    )
    const firstProfileView = renderMatchDetails()

    await user.click(
      await screen.findByRole('checkbox', { name: 'Prepare one relevant example' }),
    )
    firstProfileView.unmount()

    renderMatchDetails()
    expect(await screen.findByText('0 of 2 steps complete')).toBeInTheDocument()
    expect(
      screen.getByRole('checkbox', { name: 'Prepare one relevant example' }),
    ).not.toBeChecked()
    await user.click(
      screen.getByRole('checkbox', { name: 'Prepare questions about the role' }),
    )

    expect(localStorage.getItem('match-prep-profile-A-role-b-uuid')).toContain(
      '"general:example:role-b-uuid":true',
    )
    expect(localStorage.getItem('match-prep-profile-B-role-b-uuid')).toContain(
      '"general:questions:role-b-uuid":true',
    )
  })

  it('restores matching task IDs and ignores removed tasks in progress totals', async () => {
    const user = userEvent.setup()
    const companyWithoutSource = companyRecord()
    const companyWithSource = companyRecord({
      careersUrl: 'https://example.com/careers',
    })
    mockCompanyApi(
      companyWithoutSource,
      companyWithSource,
      companyWithoutSource,
    )
    const firstView = renderMatchDetails()

    await user.click(
      await screen.findByRole('checkbox', { name: 'Prepare one relevant example' }),
    )
    firstView.unmount()

    const secondView = renderMatchDetails({ includeState: false })
    expect(await screen.findByText('1 of 3 steps complete')).toBeInTheDocument()
    expect(
      screen.getByRole('checkbox', { name: 'Prepare one relevant example' }),
    ).toBeChecked()
    expect(
      screen.getByRole('checkbox', { name: 'Review the employer careers page' }),
    ).not.toBeChecked()
    await user.click(
      screen.getByRole('checkbox', { name: 'Review the employer careers page' }),
    )
    secondView.unmount()

    renderMatchDetails({ includeState: false })
    expect(await screen.findByText('1 of 2 steps complete')).toBeInTheDocument()
    expect(
      screen.queryByRole('checkbox', {
        name: 'Review the employer careers page',
      }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('progressbar', { name: 'Prep plan progress' }),
    ).toHaveAttribute('aria-valuemax', '2')
  })

  it('links suggested preparation tasks to available employer and source pages', async () => {
    const company = companyRecord({
      careersUrl: 'https://example.com/careers',
      sourceUrl: 'https://example.com/company',
      roles: companyRecord().roles.map((role) => ({
        ...role,
        sourceUrl: 'https://example.com/role',
      })),
    })
    mockCompanyApi(company)
    renderMatchDetails()

    expect(
      await screen.findByRole('link', { name: 'Employer careers page' }),
    ).toHaveAttribute('href', 'https://example.com/careers')
    const checklist = within(
      screen.getByRole('region', { name: 'Your prep checklist' }),
    )
    expect(checklist.getByRole('link', { name: 'Role source' })).toHaveAttribute(
      'href',
      'https://example.com/role',
    )
    expect(
      checklist.getByRole('link', { name: 'Company source' }),
    ).toHaveAttribute('href', 'https://example.com/company')
    expect(
      screen.getAllByText('Suggested preparation activity'),
    ).toHaveLength(5)
  })

  it('restores separate task progress when switching roles at one company', async () => {
    const user = userEvent.setup()
    const companyB = companyRecord({
      roles: [
        ...companyRecord().roles,
        {
          roleId: 'role-c-uuid',
          slug: 'cloud-engineer',
          title: 'Cloud Engineer',
          description: 'Build cloud infrastructure.',
          location: 'Raleigh, NC',
          employmentType: 'INTERNSHIP',
          workArrangement: 'REMOTE',
          term: 'Summer 2027',
          minimumExperienceLevel: { label: 'Beginner / No internship' },
          isActive: true,
          skills: [{ name: 'AWS' }],
          coursework: [],
          careerInterests: [],
        },
      ],
    })
    const companies = [companyB]
    localStorage.setItem(
      'match-prep-profile-b-role-b-uuid',
      JSON.stringify({
        'general:example:role-b-uuid': false,
        'general:questions:role-b-uuid': true,
      }),
    )
    localStorage.setItem(
      'match-prep-profile-b-role-c-uuid',
      JSON.stringify({
        'general:example:role-c-uuid': true,
        'general:questions:role-c-uuid': false,
      }),
    )
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.endsWith('/matching-profile')) {
          return {
            ok: true,
            json: async () => ({
              ...matchingProfile,
              updatedAt: '2026-11-14T21:00:00.000Z',
            }),
          }
        }
        if (url.endsWith('/recommendations')) {
          return {
            ok: true,
            json: async () => ({
              recommendations: companies.flatMap((company) =>
                company.roles.map((role) => ({
                  roleId: role.roleId,
                  title: role.title,
                  companyId: company.companyId,
                  companyName: company.name,
                  companySlug: company.slug,
                  score: 82,
                  coveragePercent: 100,
                  factors: [],
                  matchedSkills: [],
                  missingSkills: [],
                  matchedCoursework: [],
                  missingCoursework: [],
                  note: 'Career relevance estimate.',
                  companyCareersUrl: null,
                  companySourceUrl: null,
                  companySourceType: 'test',
                  companyVerificationStatus: 'unverified',
                  companyLastVerifiedAt: null,
                  sourceUrl: null,
                  sourceType: null,
                  sourcePage: null,
                  externalJobId: null,
                  verificationStatus: 'unverified',
                  lastVerifiedAt: null,
                  postingStatus: 'unknown',
                  matchingMode: 'provisional',
                  matchingDataNote: null,
                })),
              ),
            }),
          }
        }
        if (url.endsWith('/companies')) {
          return {
            ok: true,
            json: async () =>
              companies.map(({ companyId, slug, name }) => ({
                companyId,
                slug,
                name,
              })),
          }
        }

        const company = companies.find((item) =>
          url.endsWith(`/companies/${item.companyId}`),
        )
        return {
          ok: Boolean(company),
          status: company ? 200 : 404,
          json: async () => company,
        }
      }),
    )

    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: '/recommendations/company-b/details',
            search: '?roleId=role-b-uuid',
            state: { recommendation, matchingProfile },
          },
        ]}
      >
        <CompanySwitcher />
        <Routes>
          <Route
            path="/recommendations/:companySlug/details"
            element={<MatchDetails />}
          />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('1 of 2 steps complete')).toBeInTheDocument()
    expect(
      screen.getByRole('checkbox', { name: 'Prepare one relevant example' }),
    ).not.toBeChecked()
    expect(
      screen.getByRole('checkbox', { name: 'Prepare questions about the role' }),
    ).toBeChecked()

    await user.click(screen.getByRole('button', { name: 'Open Second Role' }))

    expect(await screen.findByText('1 of 2 steps complete')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Cloud Engineer · Raleigh, NC · Internship · Remote · Summer 2027 · Beginner / No internship',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('checkbox', { name: 'Prepare one relevant example' }),
    ).toBeChecked()
    expect(
      screen.getByRole('checkbox', { name: 'Prepare questions about the role' }),
    ).not.toBeChecked()
  })

  it('loads the selected company directly from PostgreSQL data', async () => {
    mockCompanyApi(
      companyRecord({
        companyId: 'company-c-uuid',
        slug: 'company-c',
        name: 'Company C',
        roles: [
          {
            title: 'Security Analyst',
            location: null,
            workArrangement: null,
            isActive: true,
            skills: [{ name: 'Linux' }, { name: 'Networking' }],
          },
        ],
      }),
    )

    renderMatchDetails({ id: 'company-c', includeState: false })

    expect(
      await screen.findByRole('heading', { name: 'Company C' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Security Analyst · Location details coming soon/))
      .toBeInTheDocument()
  })

  it('loads API company details when directly opening a company slug', async () => {
    const fetchMock = mockCompanyApi(
      companyRecord({
        name: 'API Company B',
        industry: 'Technology',
        roles: [
          {
            title: 'Backend Engineer',
            description: 'Build API services.',
            location: 'Raleigh, NC',
            workArrangement: 'REMOTE',
            term: 'Fall 2027',
            isActive: true,
            skills: [{ name: 'Kubernetes' }],
          },
        ],
      }),
    )

    renderMatchDetails({ id: 'company-b', includeState: false })

    expect(
      await screen.findByRole('heading', { name: 'API Company B' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Backend Engineer · Raleigh, NC · Remote · Fall 2027/))
      .toBeInTheDocument()
    expect(screen.getByText('Build API services.')).toBeInTheDocument()
    expect(
      screen.getByText('Curated skill data is unavailable.'),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'http://localhost:3001/api/companies',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3001/api/companies/company-b-uuid',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3001/api/matching-profile',
      expect.objectContaining({ cache: 'no-store' }),
    )
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3001/api/recommendations',
      expect.objectContaining({ cache: 'no-store' }),
    )
  })

  it('restores the selected role from the URL after a direct page load', async () => {
    const company = companyRecord({
      roles: [
        ...companyRecord().roles,
        {
          roleId: 'role-b-cloud',
          slug: 'cloud-engineer',
          title: 'Cloud Engineer',
          description: 'Build cloud infrastructure.',
          location: 'Raleigh, NC',
          employmentType: 'INTERNSHIP',
          workArrangement: 'REMOTE',
          term: 'Summer 2027',
          minimumExperienceLevel: { label: 'Some project or work experience' },
          isActive: true,
          verificationStatus: 'unverified',
          postingStatus: 'unknown',
          matchingMode: 'provisional',
          skills: [{ name: 'AWS' }],
          coursework: [],
          careerInterests: [],
        },
      ],
    })
    localStorage.setItem(
      'match-prep-profile-b-role-b-cloud',
      JSON.stringify([false, false, true, false]),
    )
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.endsWith('/matching-profile')) {
          return {
            ok: true,
            json: async () => ({
              ...matchingProfile,
              updatedAt: '2026-11-14T21:00:00.000Z',
            }),
          }
        }
        if (url.endsWith('/recommendations')) {
          return {
            ok: true,
            json: async () => ({
              recommendations: [
                {
                  roleId: 'role-b-cloud',
                  title: 'Cloud Engineer',
                  companyId: 'company-b-uuid',
                  companyName: 'Company B',
                  companySlug: 'company-b',
                  score: 82,
                  coveragePercent: 100,
                  factors: [],
                  matchedSkills: ['AWS'],
                  missingSkills: [],
                  matchedCoursework: [],
                  missingCoursework: [],
                  note: 'Career relevance estimate.',
                  companyCareersUrl: null,
                  companySourceUrl: null,
                  companySourceType: 'test',
                  companyVerificationStatus: 'unverified',
                  companyLastVerifiedAt: null,
                  sourceUrl: null,
                  sourceType: null,
                  sourcePage: null,
                  externalJobId: null,
                  verificationStatus: 'unverified',
                  lastVerifiedAt: null,
                  postingStatus: 'unknown',
                  matchingMode: 'provisional',
                  matchingDataNote: null,
                },
              ],
            }),
          }
        }
        if (url.endsWith('/companies')) {
          return {
            ok: true,
            json: async () => [
              {
                companyId: 'company-b-uuid',
                slug: 'company-b',
                name: 'Company B',
              },
            ],
          }
        }
        if (url.endsWith('/companies/company-b-uuid')) {
          return {
            ok: true,
            status: 200,
            json: async () => company,
          }
        }
        return { ok: false, status: 404, json: async () => ({}) }
      }),
    )

    renderMatchDetails({
      id: 'company-b',
      includeState: false,
      roleId: 'role-b-cloud',
    })

    expect(
      await screen.findByText(
        'Cloud Engineer · Raleigh, NC · Internship · Remote · Summer 2027 · Some project or work experience',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('Build cloud infrastructure.')).toBeInTheDocument()
    expect(
      screen.getByRole('checkbox', {
        name: 'Practice your top interview questions',
      }),
    ).toBeChecked()
    expect(
      screen.getByRole('img', { name: 'Match score: 82%' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Role verification: unverified/))
      .toBeInTheDocument()
    expect(await screen.findByText('1 of 6 steps complete')).toBeInTheDocument()
    expect(
      JSON.parse(
        localStorage.getItem('match-prep-profile-b-role-b-cloud'),
      )['legacy:questions:role-b-cloud'],
    ).toBe(true)
  })

  it('shows a useful not-found state for an invalid company slug', async () => {
    mockCompanyApi(null)

    renderMatchDetails({ id: 'unknown-company', includeState: false })

    expect(
      await screen.findByRole('heading', { name: 'Company not found' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Back to Recommendations' }),
    ).toHaveAttribute('href', '/recommendations')
  })

  it('shows a useful not-found state for an invalid role ID', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.endsWith('/matching-profile')) {
          return {
            ok: true,
            json: async () => ({
              ...matchingProfile,
              updatedAt: '2026-11-14T21:00:00.000Z',
            }),
          }
        }
        if (url.endsWith('/recommendations')) {
          return {
            ok: true,
            json: async () => ({ recommendations: [] }),
          }
        }
        if (url.endsWith('/companies')) {
          return {
            ok: true,
            json: async () => [
              {
                companyId: 'company-b-uuid',
                slug: 'company-b',
                name: 'Company B',
              },
            ],
          }
        }
        if (url.endsWith('/companies/company-b-uuid')) {
          return {
            ok: true,
            status: 200,
            json: async () => companyRecord(),
          }
        }
        return { ok: false, status: 404, json: async () => ({}) }
      }),
    )

    renderMatchDetails({
      id: 'company-b',
      includeState: false,
      roleId: 'invalid-role-id',
    })

    expect(
      await screen.findByRole('heading', { name: 'Role not found' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('img', { name: /Match score:/ }),
    ).not.toBeInTheDocument()
  })

  it('prompts students to complete a missing matching profile', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.endsWith('/matching-profile')) {
          return { ok: false, status: 404 }
        }
        if (url.endsWith('/recommendations')) {
          return {
            ok: true,
            json: async () => ({ recommendations: [] }),
          }
        }
        if (url.endsWith('/companies')) {
          return {
            ok: true,
            json: async () => [
              {
                companyId: 'company-b-uuid',
                slug: 'company-b',
                name: 'Company B',
              },
            ],
          }
        }
        if (url.endsWith('/companies/company-b-uuid')) {
          return {
            ok: true,
            status: 200,
            json: async () => companyRecord(),
          }
        }
        return { ok: false, status: 404, json: async () => ({}) }
      }),
    )

    renderMatchDetails({
      id: 'company-b',
      includeState: false,
      roleId: 'role-b-uuid',
    })

    expect(
      await screen.findByRole('heading', {
        name: 'Complete your Matching Profile first',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Complete Matching Profile' }),
    ).toHaveAttribute('href', '/profile?tab=matching')
  })

  it('shows a loading state while the company API responds', async () => {
    let resolveCompanyList
    const companyListResponse = new Promise((resolve) => {
      resolveCompanyList = resolve
    })
    vi.stubGlobal(
      'fetch',
      vi.fn((url) => {
        if (url.endsWith('/companies')) return companyListResponse
        if (url.endsWith('/matching-profile')) {
          return Promise.resolve({
            ok: true,
            json: async () => matchingProfile,
          })
        }
        if (url.endsWith('/recommendations')) {
          return Promise.resolve({
            ok: true,
            json: async () => ({ recommendations: [] }),
          })
        }
        return Promise.resolve({ ok: false, status: 404 })
      }),
    )

    renderMatchDetails({ id: 'unknown-company', includeState: false })

    expect(
      screen.getByRole('heading', { name: 'Loading company details' }),
    ).toBeInTheDocument()

    resolveCompanyList({
      ok: true,
      json: async () => [],
    })
    expect(
      await screen.findByRole('heading', { name: 'Company not found' }),
    ).toBeInTheDocument()
  })

  it('shows updated company data after a fresh API lookup', async () => {
    mockCompanyApi(
      companyRecord({
        name: 'Company B, First Version',
        description: 'First database version.',
      }),
      companyRecord({
        name: 'Company B, Updated Version',
        description: 'Updated database version.',
      }),
    )

    const firstRender = renderMatchDetails()
    expect(
      await screen.findByRole('heading', {
        name: 'Company B, First Version',
      }),
    ).toBeInTheDocument()
    firstRender.unmount()

    renderMatchDetails({ includeState: false })
    expect(
      await screen.findByRole('heading', {
        name: 'Company B, Updated Version',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('Updated database version.')).toBeInTheDocument()
  })

  it('shows an error state when the company API is unavailable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 500 }),
    )

    renderMatchDetails({ includeState: false })

    expect(
      await screen.findByRole('heading', {
        name: 'Company details are unavailable',
      }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' }))
      .toBeInTheDocument()
  })

  it('retries the API request and displays the recommendation after recovery', async () => {
    const user = userEvent.setup()
    let companyListRequestCount = 0
    const apiMatch = {
      roleId: 'role-b-uuid',
      title: 'Software Development',
      companyId: 'company-b-uuid',
      companyName: 'Company B',
      companySlug: 'company-b',
      score: 61,
      coveragePercent: 100,
      factors: [],
      matchedSkills: [],
      missingSkills: [],
      matchedCoursework: [],
      missingCoursework: [],
      note: 'Career relevance estimate.',
      companyCareersUrl: null,
      companySourceUrl: null,
      companySourceType: 'test',
      companyVerificationStatus: 'unverified',
      companyLastVerifiedAt: null,
      sourceUrl: null,
      sourceType: null,
      sourcePage: null,
      externalJobId: null,
      verificationStatus: 'unverified',
      lastVerifiedAt: null,
      postingStatus: 'unknown',
      matchingMode: 'provisional',
      matchingDataNote: null,
    }

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.endsWith('/matching-profile')) {
          return {
            ok: true,
            json: async () => ({
              ...matchingProfile,
              updatedAt: '2026-11-14T21:00:00.000Z',
            }),
          }
        }
        if (url.endsWith('/recommendations')) {
          return {
            ok: true,
            json: async () => ({ recommendations: [apiMatch] }),
          }
        }
        if (url.endsWith('/companies')) {
          companyListRequestCount += 1
          if (companyListRequestCount === 1) {
            return { ok: false, status: 500 }
          }
          return {
            ok: true,
            json: async () => [
              {
                companyId: 'company-b-uuid',
                slug: 'company-b',
                name: 'Company B',
              },
            ],
          }
        }
        if (url.endsWith('/companies/company-b-uuid')) {
          return {
            ok: true,
            status: 200,
            json: async () => companyRecord(),
          }
        }
        return { ok: false, status: 404, json: async () => ({}) }
      }),
    )

    renderMatchDetails({
      id: 'company-b',
      includeState: false,
      roleId: 'role-b-uuid',
    })

    expect(
      await screen.findByRole('heading', {
        name: 'Company details are unavailable',
      }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(
      await screen.findByText(
        'Software Development · Charlotte, NC · Internship · Hybrid · Spring 2027 · Beginner / No internship',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: 'Match score: 61%' }),
    ).toBeInTheDocument()
    expect(companyListRequestCount).toBe(2)
  })
})
