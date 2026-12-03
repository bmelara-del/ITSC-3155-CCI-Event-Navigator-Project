import { useState } from 'react'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import StudentProfile, { StudentProfilePanel } from './StudentProfile.jsx'

const savedProfile = {
  studentId: '00000000-0000-4000-8000-000000000001',
  fullName: 'Jordan Student',
  email: 'jordan@example.edu',
  year: 'Junior',
  concentration: 'Computer Science',
  linkedIn: 'https://www.linkedin.com/in/jordan-student',
  aboutMe: 'I enjoy building accessible web applications.',
  createdAt: '2026-12-02T18:00:00.000Z',
  updatedAt: '2026-12-02T19:00:00.000Z',
}

let profileStore
let saveCount

function installProfileApi({ getError = false } = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url, options = {}) => {
      if (options.method === 'PUT') {
        saveCount += 1
        profileStore = {
          ...profileStore,
          ...JSON.parse(options.body),
          studentId: savedProfile.studentId,
          createdAt: profileStore?.createdAt ?? savedProfile.createdAt,
          updatedAt: '2026-12-02T20:00:00.000Z',
        }
        return { ok: true, json: async () => profileStore }
      }

      if (getError) {
        return { ok: false, status: 503 }
      }
      return profileStore
        ? { ok: true, json: async () => profileStore }
        : { ok: false, status: 404 }
    }),
  )
}

function StudentProfileHarness({ initialProfile = null }) {
  const [profile, setProfile] = useState(initialProfile)
  return (
    <StudentProfilePanel
      profile={profile}
      onSaved={setProfile}
    />
  )
}

function renderStudentProfile() {
  return render(<StudentProfileHarness />)
}

async function fillRequiredFields(user, fullName = 'Jordan Student') {
  await user.type(screen.getByLabelText('Full Name'), fullName)
  await user.selectOptions(screen.getByLabelText('Year in School'), 'Junior')
  await user.selectOptions(
    screen.getByLabelText('Concentration'),
    'Computer Science',
  )
}

describe('StudentProfilePanel', () => {
  beforeEach(() => {
    cleanup()
    profileStore = null
    saveCount = 0
    installProfileApi()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the create profile form when no saved profile exists', () => {
    renderStudentProfile()

    expect(
      screen.getByRole('heading', { name: 'Create My Profile' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Full Name')).toBeRequired()
    expect(
      screen.getByRole('button', { name: 'Create Profile' }),
    ).toBeInTheDocument()
  })

  it('validates required fields, email, and LinkedIn URL', async () => {
    const user = userEvent.setup()
    renderStudentProfile()

    await user.click(screen.getByRole('button', { name: 'Create Profile' }))
    expect(screen.getByText('Enter your full name.')).toBeInTheDocument()
    expect(screen.getByText('Select your year in school.')).toBeInTheDocument()
    expect(screen.getByText('Select your concentration.')).toBeInTheDocument()

    await fillRequiredFields(user)
    await user.type(screen.getByLabelText('Email (optional)'), 'not-an-email')
    await user.type(
      screen.getByLabelText('LinkedIn (optional)'),
      'https://example.com/profile',
    )
    await user.click(screen.getByRole('button', { name: 'Create Profile' }))

    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid LinkedIn URL.')).toBeInTheDocument()
    expect(saveCount).toBe(0)
  })

  it('creates a personal profile through the API without storing a password', async () => {
    const user = userEvent.setup()
    renderStudentProfile()

    await fillRequiredFields(user)
    await user.type(
      screen.getByLabelText('Email (optional)'),
      'jordan@example.edu',
    )
    await user.type(
      screen.getByLabelText('LinkedIn (optional)'),
      'https://www.linkedin.com/in/jordan-student',
    )
    await user.type(
      screen.getByLabelText('About Me (optional)'),
      'I enjoy building accessible web applications.',
    )
    expect(screen.getByLabelText('Password (demo only)')).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Create Profile' }))

    expect(
      await screen.findByRole('heading', { name: 'Personal Profile' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Jordan Student')).toBeInTheDocument()
    expect(screen.getByText('jordan@example.edu')).toBeInTheDocument()
    expect(screen.getByText('Junior')).toBeInTheDocument()
    expect(screen.getByText('Computer Science')).toBeInTheDocument()
    expect(
      screen.getByRole('link', {
        name: 'https://www.linkedin.com/in/jordan-student',
      }),
    ).toHaveAttribute('href', 'https://www.linkedin.com/in/jordan-student')
    expect(
      screen.getByText('I enjoy building accessible web applications.'),
    ).toBeInTheDocument()
    expect(saveCount).toBe(1)
    expect(profileStore.fullName).toBe('Jordan Student')
    expect(JSON.stringify(profileStore)).not.toContain('password')
  })

  it('omits empty optional fields from the completed profile', async () => {
    const user = userEvent.setup()
    renderStudentProfile()

    await fillRequiredFields(user, 'Casey Student')
    await user.click(screen.getByRole('button', { name: 'Create Profile' }))

    expect(
      await screen.findByRole('heading', { name: 'Personal Profile' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Email (optional)')).not.toBeInTheDocument()
    expect(screen.queryByText('LinkedIn (optional)')).not.toBeInTheDocument()
    expect(screen.queryByText('About Me (optional)')).not.toBeInTheDocument()
  })

  it('prefills saved information when editing and persists updates', async () => {
    const user = userEvent.setup()
    render(
      <StudentProfileHarness
        initialProfile={{ ...savedProfile, fullName: 'Taylor Student' }}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Edit Profile' }))
    expect(screen.getByLabelText('Full Name')).toHaveValue('Taylor Student')
    await user.clear(screen.getByLabelText('Full Name'))
    await user.type(screen.getByLabelText('Full Name'), 'Taylor Updated')
    await user.click(screen.getByRole('button', { name: 'Save Profile' }))

    expect(await screen.findByText('Taylor Updated')).toBeInTheDocument()
    expect(profileStore.fullName).toBe('Taylor Updated')
    expect(saveCount).toBe(1)
  })

  it('loads the completed profile from the API on a direct load', async () => {
    profileStore = savedProfile
    const { unmount } = render(<StudentProfile />)

    expect(
      await screen.findByRole('heading', { name: 'Personal Profile' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Jordan Student')).toBeInTheDocument()

    unmount()
  })

  it('shows a retryable load error', async () => {
    installProfileApi({ getError: true })
    render(<StudentProfile />)

    expect(
      await screen.findByText('Your student profile could not be loaded.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' }))
      .toBeInTheDocument()
  })
})
