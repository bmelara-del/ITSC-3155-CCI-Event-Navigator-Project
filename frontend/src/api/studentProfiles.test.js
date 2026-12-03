import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchStudentProfile, saveStudentProfile } from './studentProfiles.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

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

describe('fetchStudentProfile', () => {
  it('fetches the personal profile for the current student', async () => {
    const controller = new AbortController()
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => studentProfile,
    }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      fetchStudentProfile({ signal: controller.signal }),
    ).resolves.toEqual(studentProfile)
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3001/api/student-profile',
      { signal: controller.signal },
    )
  })

  it('returns null when the student does not exist yet', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 404 })),
    )

    await expect(fetchStudentProfile()).resolves.toBeNull()
  })

  it('rejects invalid responses and failed requests', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ ...studentProfile, studentId: 1 }),
      })),
    )
    await expect(fetchStudentProfile()).rejects.toThrow(
      'The student profile response was invalid.',
    )

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 503 })),
    )
    await expect(fetchStudentProfile()).rejects.toThrow(
      'Your student profile could not be loaded.',
    )
  })
})

describe('saveStudentProfile', () => {
  it('saves personal fields independently of the matching profile', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => studentProfile,
    }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      saveStudentProfile({
        fullName: 'Jordan Student',
        email: 'jordan@example.edu',
        year: 'Junior',
        concentration: 'Computer Science',
        linkedIn: '',
        aboutMe: '',
      }),
    ).resolves.toEqual(studentProfile)
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3001/api/student-profile',
      expect.objectContaining({ method: 'PUT' }),
    )
  })

  it('uses the backend validation error when a save is rejected', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 400,
        json: async () => ({ error: 'Invalid student profile' }),
      })),
    )

    await expect(saveStudentProfile({})).rejects.toThrow(
      'Invalid student profile',
    )
  })
})
