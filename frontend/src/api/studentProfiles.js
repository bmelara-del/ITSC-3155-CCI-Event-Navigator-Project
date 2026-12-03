import { API_BASE_URL } from './config.js'

function isStudentProfile(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    typeof value.studentId === 'string' &&
    (value.fullName === null || typeof value.fullName === 'string') &&
    (value.email === null || typeof value.email === 'string') &&
    (value.year === null || typeof value.year === 'string') &&
    (value.concentration === null || typeof value.concentration === 'string') &&
    (value.linkedIn === null || typeof value.linkedIn === 'string') &&
    (value.aboutMe === null || typeof value.aboutMe === 'string') &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  )
}

export async function fetchStudentProfile({ signal } = {}) {
  const response = await fetch(`${API_BASE_URL}/student-profile`, { signal })

  if (response.status === 404) {
    return null
  }

  if (!response.ok) {
    throw new Error('Your student profile could not be loaded.')
  }

  const profile = await response.json()

  if (!isStudentProfile(profile)) {
    throw new Error('The student profile response was invalid.')
  }

  return profile
}

export async function saveStudentProfile(profile) {
  const response = await fetch(`${API_BASE_URL}/student-profile`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile),
  })

  if (!response.ok) {
    if (response.status === 400) {
      const body = await response.json()
      throw new Error(
        typeof body.error === 'string'
          ? body.error
          : 'Please check your personal profile information.',
      )
    }

    throw new Error('Your student profile could not be saved.')
  }

  const savedProfile = await response.json()

  if (!isStudentProfile(savedProfile)) {
    throw new Error('The saved student profile response was invalid.')
  }

  return savedProfile
}
