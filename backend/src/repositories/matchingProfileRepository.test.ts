import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Prisma, PrismaClient } from '../generated/prisma/client.ts'
import { createMatchingProfileRepository } from './matchingProfileRepository.ts'

const studentId = '00000000-0000-4000-8000-000000000001'
const createdAt = new Date('2026-12-02T18:00:00.000Z')
const updatedAt = new Date('2026-12-02T19:00:00.000Z')
const savedProfileRecord = {
  profileId: 'c0ffee00-0000-4000-8000-000000000010',
  createdAt,
  updatedAt,
  careerInterest: { label: 'Software Engineering' },
  experienceLevel: { label: 'Beginner / No internship' },
  skills: [{ skill: { name: 'Java' } }],
  coursework: [{ coursework: { name: 'Data Structures' } }],
}

test('findForStudent retrieves a matching profile by the configured student ID', async () => {
  let query: Prisma.MatchingProfileFindUniqueArgs | undefined
  const prisma = {
    matchingProfile: {
      async findUnique(args: Prisma.MatchingProfileFindUniqueArgs) {
        query = args
        return null
      },
    },
  } as unknown as PrismaClient

  const repository = createMatchingProfileRepository(prisma, studentId)

  assert.equal(await repository.findForStudent(), null)
  assert.deepEqual(query?.where, { studentId })
})

test('saveForStudent keeps repeated profile saves unique to the same student ID', async () => {
  let studentUpsert: Prisma.StudentUpsertArgs | undefined
  const matchingProfileUpserts: Prisma.MatchingProfileUpsertArgs[] = []
  const transaction = {
    student: {
      async upsert(args: Prisma.StudentUpsertArgs) {
        studentUpsert = args
        return { studentId }
      },
    },
    skill: {
      async upsert() {
        return { skillId: 'skill-1' }
      },
    },
    coursework: {
      async upsert() {
        return { courseworkId: 'coursework-1' }
      },
    },
    matchingProfile: {
      async upsert(args: Prisma.MatchingProfileUpsertArgs) {
        matchingProfileUpserts.push(args)
        return { profileId: savedProfileRecord.profileId }
      },
      async findUniqueOrThrow() {
        return savedProfileRecord
      },
    },
    matchingProfileSkill: {
      async deleteMany() {},
      async createMany() {},
    },
    matchingProfileCoursework: {
      async deleteMany() {},
      async createMany() {},
    },
  }
  const prisma = {
    careerInterest: {
      async findUnique() {
        return { careerInterestId: 'career-interest-1' }
      },
    },
    experienceLevel: {
      async findUnique() {
        return { experienceLevelId: 'experience-level-1' }
      },
    },
    async $transaction(
      callback: (client: typeof transaction) => Promise<unknown>,
    ) {
      return callback(transaction)
    },
  } as unknown as PrismaClient

  const repository = createMatchingProfileRepository(prisma, studentId)
  const inputWithUntrustedStudentId = {
    careerInterest: 'Software Engineering',
    skills: ['Java'],
    coursework: ['Data Structures'],
    experienceLevel: 'Beginner / No internship',
    studentId: '00000000-0000-4000-8000-000000000099',
  }
  const profile = await repository.saveForStudent(inputWithUntrustedStudentId)
  const updatedProfile = await repository.saveForStudent(inputWithUntrustedStudentId)

  assert.deepEqual(studentUpsert?.where, { studentId })
  assert.deepEqual(studentUpsert?.create, { studentId })
  assert.deepEqual(studentUpsert?.update, {})
  assert.equal(matchingProfileUpserts.length, 2)
  for (const upsert of matchingProfileUpserts) {
    assert.deepEqual(upsert.where, { studentId })
    assert.equal(upsert.create.studentId, studentId)
    assert.deepEqual(upsert.update, {
      careerInterestId: 'career-interest-1',
      experienceLevelId: 'experience-level-1',
    })
  }
  assert.deepEqual(profile, {
    profileId: savedProfileRecord.profileId,
    careerInterest: 'Software Engineering',
    skills: ['Java'],
    coursework: ['Data Structures'],
    experienceLevel: 'Beginner / No internship',
    createdAt,
    updatedAt,
  })
  assert.equal(updatedProfile.profileId, profile.profileId)
})
