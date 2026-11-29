import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import type { PrismaClient } from '../src/generated/prisma/client.ts'
import { seedDataset } from './seed.ts'
import { parseEmployerDataset, type EmployerDataset } from './seedData.ts'

type Row = Record<string, unknown>

interface SeedStore {
  companies: Map<string, Row>
  roles: Map<string, Row>
  skills: Map<string, Row>
  coursework: Map<string, Row>
  careerInterests: Map<string, Row>
  experienceLevels: Map<string, Row>
  roleSkills: Row[]
  roleCoursework: Row[]
  roleCareerInterests: Row[]
}

function stringField(row: Row, field: string): string {
  const value = row[field]
  if (typeof value !== 'string') {
    throw new Error(`Expected ${field} to be a string in the seed test fake.`)
  }
  return value
}

function readDataset(value: unknown): EmployerDataset {
  return parseEmployerDataset(value)
}

async function loadProvidedDataset(): Promise<EmployerDataset> {
  const url = new URL('../../companies.json', import.meta.url)
  const text = await readFile(url, 'utf8')
  const parsed: unknown = JSON.parse(text)
  return readDataset(parsed)
}

function createSeedFake(): { prisma: PrismaClient; store: SeedStore } {
  const store: SeedStore = {
    companies: new Map(),
    roles: new Map(),
    skills: new Map(),
    coursework: new Map(),
    careerInterests: new Map(),
    experienceLevels: new Map(),
    roleSkills: [],
    roleCoursework: [],
    roleCareerInterests: [],
  }
  let nextId = 0
  const id = () => `seed-id-${++nextId}`

  store.companies.set('company-a', {
    companyId: 'legacy-company-id',
    slug: 'company-a',
    name: 'Company A',
    isActive: true,
  })
  store.roles.set('legacy-company-id:software-engineering', {
    roleId: 'legacy-role-id',
    companyId: 'legacy-company-id',
    slug: 'software-engineering',
    isActive: true,
  })

  function catalogDelegate(
    rows: Map<string, Row>,
    uniqueField: string,
    idField: string,
  ) {
    return {
      async upsert(args: { where: Row; create: Row; update: Row }) {
        const key = stringField(args.where, uniqueField)
        const existing = rows.get(key)
        if (existing) {
          Object.assign(existing, args.update)
          return existing
        }
        const created = { ...args.create, [idField]: id() }
        rows.set(key, created)
        return created
      },
    }
  }

  const tx = {
    careerInterest: catalogDelegate(
      store.careerInterests,
      'code',
      'careerInterestId',
    ),
    experienceLevel: catalogDelegate(
      store.experienceLevels,
      'code',
      'experienceLevelId',
    ),
    skill: catalogDelegate(store.skills, 'normalizedName', 'skillId'),
    coursework: catalogDelegate(
      store.coursework,
      'normalizedName',
      'courseworkId',
    ),
    company: {
      async upsert(args: { where: Row; create: Row; update: Row }) {
        const key = stringField(args.where, 'slug')
        const existing = store.companies.get(key)
        if (existing) {
          Object.assign(existing, args.update)
          return existing
        }
        const created = { ...args.create, companyId: id() }
        store.companies.set(key, created)
        return created
      },
      async findMany(args: { where: { slug: { in: string[] } } }) {
        return args.where.slug.in.flatMap((slug) => {
          const company = store.companies.get(slug)
          return company ? [{ companyId: company.companyId }] : []
        })
      },
      async updateMany(args: {
        where: { companyId: { in: string[] } }
        data: Row
      }) {
        const ids = new Set(args.where.companyId.in)
        for (const company of store.companies.values()) {
          if (typeof company.companyId === 'string' && ids.has(company.companyId)) {
            Object.assign(company, args.data)
          }
        }
      },
    },
    role: {
      async upsert(args: { where: Row; create: Row; update: Row }) {
        const compound = args.where.companyId_slug as Row
        const key = `${stringField(compound, 'companyId')}:${stringField(compound, 'slug')}`
        const existing = store.roles.get(key)
        if (existing) {
          Object.assign(existing, args.update)
          return existing
        }
        const created = { ...args.create, roleId: id() }
        store.roles.set(key, created)
        return created
      },
      async updateMany(args: {
        where: { companyId: { in: string[] } }
        data: Row
      }) {
        const ids = new Set(args.where.companyId.in)
        for (const role of store.roles.values()) {
          if (typeof role.companyId === 'string' && ids.has(role.companyId)) {
            Object.assign(role, args.data)
          }
        }
      },
    },
    roleSkill: {
      async deleteMany(args: { where: { roleId: string } }) {
        store.roleSkills = store.roleSkills.filter(
          (row) => row.roleId !== args.where.roleId,
        )
      },
      async createMany(args: { data: Row[] }) {
        store.roleSkills.push(...args.data)
      },
    },
    roleCoursework: {
      async deleteMany(args: { where: { roleId: string } }) {
        store.roleCoursework = store.roleCoursework.filter(
          (row) => row.roleId !== args.where.roleId,
        )
      },
      async createMany(args: { data: Row[] }) {
        store.roleCoursework.push(...args.data)
      },
    },
    roleCareerInterest: {
      async deleteMany(args: { where: { roleId: string } }) {
        store.roleCareerInterests = store.roleCareerInterests.filter(
          (row) => row.roleId !== args.where.roleId,
        )
      },
      async createMany(args: { data: Row[] }) {
        store.roleCareerInterests.push(...args.data)
      },
    },
    matchingProfile: {
      async updateMany() {
        throw new Error('Seed must not update matching profiles.')
      },
      async deleteMany() {
        throw new Error('Seed must not delete matching profiles.')
      },
    },
    matchingProfileSkill: {
      async deleteMany() {
        throw new Error('Seed must not delete saved profile skills.')
      },
    },
    matchingProfileCoursework: {
      async deleteMany() {
        throw new Error('Seed must not delete saved profile coursework.')
      },
    },
  }
  const prisma = {
    async $transaction<T>(callback: (transaction: unknown) => Promise<T>) {
      return callback(tx)
    },
  } as unknown as PrismaClient

  return { prisma, store }
}

test('parses the supplied five-company, six-role dataset', async () => {
  const dataset = await loadProvidedDataset()
  const roleCount = dataset.companies.reduce(
    (count, company) => count + company.jobs.length,
    0,
  )

  assert.equal(dataset.schemaVersion, 2)
  assert.equal(dataset.companies.length, 5)
  assert.equal(roleCount, 6)
  assert.deepEqual(
    dataset.companies.map((company) => company.name),
    ['Bank of America', 'Wells Fargo', "Lowe's", 'IBM', 'Honeywell Technologies'],
  )
  assert.ok(
    dataset.companies.every((company) =>
      company.jobs.every(
        (job) =>
          job.verificationStatus === 'unverified' &&
          job.lastVerifiedAt === null &&
          job.minimumExperienceLevelCode === null,
      ),
    ),
  )
})

test('rejects duplicate stable company slugs before writing', () => {
  const company = {
    name: 'Example',
    industry: 'Technology',
    description: null,
    website: null,
    careersUrl: null,
    sourceUrl: null,
    sourceType: 'test',
    verificationStatus: 'unverified',
    lastVerifiedAt: null,
    isActive: true,
    jobs: [],
  }

  assert.throws(
    () =>
      parseEmployerDataset({
        schemaVersion: 2,
        companies: [
          { ...company, slug: 'duplicate' },
          { ...company, slug: 'duplicate' },
        ],
      }),
    /duplicate duplicate/,
  )
})

test('upserts and reconciles repeatably while only deactivating known placeholders', async () => {
  const dataset = await loadProvidedDataset()
  const { prisma, store } = createSeedFake()
  const profileRecord = {
    profileId: 'saved-profile-id',
    careerInterestId: 'saved-interest-id',
    experienceLevelId: 'saved-experience-id',
  }
  const savedProfileSnapshot = { ...profileRecord }

  await seedDataset(prisma, dataset)
  const companyIds = new Map(
    [...store.companies].map(([slug, company]) => [
      slug,
      company.companyId,
    ]),
  )
  const roleIds = new Map(
    [...store.roles].map(([key, role]) => [key, role.roleId]),
  )
  const firstCounts = [
    store.companies.size,
    store.roles.size,
    store.skills.size,
    store.coursework.size,
    store.roleSkills.length,
    store.roleCoursework.length,
    store.roleCareerInterests.length,
  ]

  assert.equal(store.companies.get('company-a')?.isActive, false)
  assert.equal(
    store.roles.get('legacy-company-id:software-engineering')?.isActive,
    false,
  )
  assert.equal(store.companies.size, 6)
  assert.equal(store.roles.size, 7)
  assert.equal(
    store.roleSkills.length,
    dataset.companies.flatMap((company) => company.jobs).reduce(
      (count, job) => count + job.skills.length,
      0,
    ),
  )
  assert.equal(
    store.roleCoursework.length,
    dataset.companies.flatMap((company) => company.jobs).reduce(
      (count, job) => count + job.coursework.length,
      0,
    ),
  )
  assert.equal(
    store.roleCareerInterests.length,
    dataset.companies.flatMap((company) => company.jobs).reduce(
      (count, job) => count + job.careerInterests.length,
      0,
    ),
  )

  const firstCompany = dataset.companies[0]
  const firstJob = firstCompany.jobs[0]
  const firstCompanyId = store.companies.get(firstCompany.slug)?.companyId
  assert.equal(typeof firstCompanyId, 'string')
  const firstRole = store.roles.get(`${firstCompanyId}:${firstJob.slug}`)
  assert.ok(firstRole)
  const firstRoleId = stringField(firstRole, 'roleId')
  const actualFirstJobSkills = store.roleSkills
    .filter((row) => row.roleId === firstRoleId)
    .map((row) => {
      const skill = [...store.skills.values()].find(
        (candidate) => candidate.skillId === row.skillId,
      )
      if (!skill) throw new Error('Expected seeded skill relation.')
      return skill.name
    })
    .sort()
  assert.deepEqual(actualFirstJobSkills, [...firstJob.skills].sort())

  const changedDataset: EmployerDataset = {
    ...dataset,
    companies: dataset.companies.map((company, index) =>
      index === 0 ? { ...company, name: `${company.name} Updated` } : company,
    ),
  }
  await seedDataset(prisma, changedDataset)
  await seedDataset(prisma, changedDataset)

  assert.deepEqual(
    [
      store.companies.size,
      store.roles.size,
      store.skills.size,
      store.coursework.size,
      store.roleSkills.length,
      store.roleCoursework.length,
      store.roleCareerInterests.length,
    ],
    firstCounts,
  )
  assert.equal(
    store.companies.get(dataset.companies[0].slug)?.name,
    `${dataset.companies[0].name} Updated`,
  )
  assert.equal(
    store.companies.get(dataset.companies[0].slug)?.companyId,
    companyIds.get(dataset.companies[0].slug),
  )
  assert.deepEqual(
    new Map([...store.roles].map(([key, role]) => [key, role.roleId])),
    roleIds,
  )
  assert.equal(store.companies.get('company-a')?.isActive, false)
  assert.equal(
    store.roles.get('legacy-company-id:software-engineering')?.isActive,
    false,
  )
  assert.deepEqual(profileRecord, savedProfileSnapshot)
})
