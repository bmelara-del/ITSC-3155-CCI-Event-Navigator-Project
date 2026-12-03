import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import { createApp } from '../app.ts'
import type { CompanyRepository } from '../repositories/companyRepository.ts'
import type {
  SavedStudentProfile,
  StudentProfileInput,
  StudentProfileRepository,
} from '../repositories/studentProfileRepository.ts'
import type { MatchingProfileRepository } from '../repositories/matchingProfileRepository.ts'

const createdAt = new Date('2026-12-02T18:00:00.000Z')
const updatedAt = new Date('2026-12-02T19:00:00.000Z')

const savedProfile: SavedStudentProfile = {
  studentId: '00000000-0000-4000-8000-000000000001',
  fullName: 'Jordan Student',
  email: 'jordan@example.edu',
  year: 'Junior',
  concentration: 'Computer Science',
  linkedIn: null,
  aboutMe: null,
  createdAt,
  updatedAt,
}

const input: StudentProfileInput = {
  fullName: 'Jordan Student',
  email: 'jordan@example.edu',
  year: 'Junior',
  concentration: 'Computer Science',
  linkedIn: '',
  aboutMe: '',
}

const companyRepository: CompanyRepository = {
  list: async () => [],
  findById: async () => null,
}

async function startServer(
  repository: StudentProfileRepository,
  matchingProfileRepository?: MatchingProfileRepository,
) {
  const server = createApp(
    companyRepository,
    matchingProfileRepository,
    undefined,
    repository,
  ).listen(0, '127.0.0.1')
  await once(server, 'listening')

  const address = server.address()

  if (!address || typeof address === 'string') {
    throw new Error('The test server did not bind to a TCP address.')
  }

  return {
    url: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      }),
  }
}

function createRepository(
  overrides: Partial<StudentProfileRepository> = {},
): StudentProfileRepository {
  return {
    findForStudent: async () => savedProfile,
    saveForStudent: async () => savedProfile,
    ...overrides,
  }
}

test('GET /api/student-profile returns the current student profile', async () => {
  const server = await startServer(createRepository())

  try {
    const response = await fetch(`${server.url}/api/student-profile`)

    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), {
      ...savedProfile,
      createdAt: createdAt.toISOString(),
      updatedAt: updatedAt.toISOString(),
    })
  } finally {
    await server.close()
  }
})

test('GET /api/student-profile returns 404 when no student exists', async () => {
  const server = await startServer(
    createRepository({ findForStudent: async () => null }),
  )

  try {
    const response = await fetch(`${server.url}/api/student-profile`)

    assert.equal(response.status, 404)
    assert.deepEqual(await response.json(), {
      error: 'Student profile not found',
    })
  } finally {
    await server.close()
  }
})

test('GET /api/student-profile does not accept a client-selected profile ID', async () => {
  const server = await startServer(createRepository())

  try {
    const response = await fetch(
      `${server.url}/api/student-profile/00000000-0000-4000-8000-000000000099`,
    )

    assert.equal(response.status, 404)
  } finally {
    await server.close()
  }
})

test('a student profile can exist without a matching profile', async () => {
  const matchingProfileRepository: MatchingProfileRepository = {
    findForStudent: async () => null,
    saveForStudent: async () => {
      throw new Error('No matching profile save is expected in this test.')
    },
  }
  const server = await startServer(
    createRepository(),
    matchingProfileRepository,
  )

  try {
    const personalResponse = await fetch(`${server.url}/api/student-profile`)
    const matchingResponse = await fetch(`${server.url}/api/matching-profile`)

    assert.equal(personalResponse.status, 200)
    assert.equal(matchingResponse.status, 404)
    assert.deepEqual(await matchingResponse.json(), {
      error: 'Matching profile not found',
    })
  } finally {
    await server.close()
  }
})

test('PUT /api/student-profile creates or updates the current student profile', async () => {
  let receivedInput: StudentProfileInput | undefined
  const server = await startServer(
    createRepository({
      saveForStudent: async (profileInput) => {
        receivedInput = profileInput
        return savedProfile
      },
    }),
  )

  try {
    const response = await fetch(`${server.url}/api/student-profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })

    assert.equal(response.status, 200)
    assert.deepEqual(receivedInput, input)
    assert.deepEqual(await response.json(), {
      ...savedProfile,
      createdAt: createdAt.toISOString(),
      updatedAt: updatedAt.toISOString(),
    })
  } finally {
    await server.close()
  }
})

test('PUT /api/student-profile rejects invalid profile data', async () => {
  let saveCalled = false
  const server = await startServer(
    createRepository({
      saveForStudent: async () => {
        saveCalled = true
        return savedProfile
      },
    }),
  )

  try {
    for (const invalidInput of [
      { ...input, fullName: ' ' },
      { ...input, email: 'not-an-email' },
      { ...input, linkedIn: 'https://example.com/profile' },
    ]) {
      const response = await fetch(`${server.url}/api/student-profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invalidInput),
      })

      assert.equal(response.status, 400)
      assert.deepEqual(await response.json(), {
        error: 'Invalid student profile',
      })
    }

    assert.equal(saveCalled, false)
  } finally {
    await server.close()
  }
})
