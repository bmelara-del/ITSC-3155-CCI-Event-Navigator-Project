import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Prisma, PrismaClient } from '../generated/prisma/client.ts'
import { createStudentProfileRepository } from './studentProfileRepository.ts'

const studentId = '00000000-0000-4000-8000-000000000001'
const createdAt = new Date('2026-12-02T18:00:00.000Z')
const updatedAt = new Date('2026-12-02T19:00:00.000Z')

const studentRecord = {
  studentId,
  fullName: 'Jordan Student',
  email: 'jordan@example.edu',
  year: 'Junior',
  concentration: 'Computer Science',
  linkedIn: null,
  aboutMe: null,
  createdAt,
  updatedAt,
}

test('findForStudent retrieves only the configured student', async () => {
  let query: Prisma.StudentFindUniqueArgs | undefined
  const prisma = {
    student: {
      async findUnique(args: Prisma.StudentFindUniqueArgs) {
        query = args
        return studentRecord
      },
    },
  } as unknown as PrismaClient

  const repository = createStudentProfileRepository(prisma, studentId)

  assert.deepEqual(await repository.findForStudent(), studentRecord)
  assert.deepEqual(query?.where, { studentId })
})

test('saveForStudent upserts personal fields without changing matching data', async () => {
  let query: Prisma.StudentUpsertArgs | undefined
  const prisma = {
    student: {
      async upsert(args: Prisma.StudentUpsertArgs) {
        query = args
        return studentRecord
      },
    },
  } as unknown as PrismaClient

  const repository = createStudentProfileRepository(prisma, studentId)
  const inputWithUntrustedStudentId = {
    fullName: ' Jordan Student ',
    email: ' jordan@example.edu ',
    year: ' Junior ',
    concentration: ' Computer Science ',
    linkedIn: '',
    aboutMe: '',
    studentId: '00000000-0000-4000-8000-000000000099',
  }
  const savedProfile = await repository.saveForStudent({
    ...inputWithUntrustedStudentId,
  })

  assert.deepEqual(query?.where, { studentId })
  assert.equal(query?.create.studentId, studentId)
  assert.deepEqual(query?.update, {
    fullName: 'Jordan Student',
    email: 'jordan@example.edu',
    year: 'Junior',
    concentration: 'Computer Science',
    linkedIn: null,
    aboutMe: null,
  })
  assert.equal('matchingProfile' in (query?.update ?? {}), false)
  assert.deepEqual(savedProfile, studentRecord)
})
