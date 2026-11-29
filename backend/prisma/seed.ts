import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'
import type { Prisma, PrismaClient } from '../src/generated/prisma/client.ts'
import { PrismaClient as PrismaClientConstructor } from '../src/generated/prisma/client.ts'
import {
  parseEmployerDataset,
  type EmployerCompany,
  type EmployerDataset,
  type EmployerJob,
} from './seedData.ts'

const careerInterests = [
  { code: 'software-engineering', label: 'Software Engineering' },
  { code: 'cybersecurity', label: 'Cybersecurity' },
  { code: 'data-science', label: 'Data Science' },
  { code: 'it-other', label: 'IT & Other' },
]

const experienceLevels = [
  {
    code: 'beginner-no-internship',
    label: 'Beginner / No internship',
    sortOrder: 1,
  },
  {
    code: 'project-or-work-experience',
    label: 'Some project or work experience',
    sortOrder: 2,
  },
  {
    code: 'previous-internship',
    label: 'Previous internship experience',
    sortOrder: 3,
  },
]

const courseworkNames = [
  'Introduction to Programming',
  'Data Structures',
  'Computer Networks',
  'Operating Systems',
  'Database Design',
  'Software Engineering',
  'Machine Learning',
  'Cybersecurity Fundamentals',
  'Cloud Computing',
]

const DEVELOPMENT_PLACEHOLDER_SLUGS = [
  'northwind-analytics',
  'company-a',
  'company-b',
  'company-c',
  'company-d',
  'company-e',
  'company-f',
  'company-g',
  'company-h',
  'company-i',
]

function normalizedName(name: string): string {
  return name.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ')
}

function validateCatalogReferences(dataset: EmployerDataset): void {
  const careerInterestLabels = new Set(
    careerInterests.map(({ label }) => label),
  )
  const experienceLevelCodes = new Set(
    experienceLevels.map(({ code }) => code),
  )
  const placeholderSlugs = new Set(DEVELOPMENT_PLACEHOLDER_SLUGS)

  for (const company of dataset.companies) {
    if (placeholderSlugs.has(company.slug)) {
      throw new Error(
        `Employer dataset cannot reuse development placeholder slug: ${company.slug}`,
      )
    }

    for (const job of company.jobs) {
      for (const interest of job.careerInterests) {
        if (!careerInterestLabels.has(interest)) {
          throw new Error(
            `Unknown career interest label in ${company.slug}/${job.slug}: ${interest}`,
          )
        }
      }

      if (
        job.minimumExperienceLevelCode !== null &&
        !experienceLevelCodes.has(job.minimumExperienceLevelCode)
      ) {
        throw new Error(
          `Unknown experience level code in ${company.slug}/${job.slug}: ${job.minimumExperienceLevelCode}`,
        )
      }
    }
  }
}

function toDate(value: string | null): Date | null {
  return value === null ? null : new Date(value)
}

async function reconcileRoleRelations(
  transaction: Prisma.TransactionClient,
  roleId: string,
  job: EmployerJob,
  skillIdByName: Map<string, string>,
  courseworkIdByName: Map<string, string>,
  careerInterestIdByLabel: Map<string, string>,
): Promise<void> {
  const skillIds = job.skills.map((name) => {
    const skillId = skillIdByName.get(normalizedName(name))
    if (!skillId) {
      throw new Error(`Seed skill was not created: ${name}`)
    }
    return skillId
  })

  const courseworkIds = job.coursework.map((name) => {
    const courseworkId = courseworkIdByName.get(normalizedName(name))
    if (!courseworkId) {
      throw new Error(`Seed coursework was not created: ${name}`)
    }
    return courseworkId
  })

  const careerInterestIds = job.careerInterests.map((label) => {
    const careerInterestId = careerInterestIdByLabel.get(label)
    if (!careerInterestId) {
      throw new Error(`Seed career interest was not created: ${label}`)
    }
    return careerInterestId
  })

  await transaction.roleSkill.deleteMany({ where: { roleId } })
  await transaction.roleCoursework.deleteMany({ where: { roleId } })
  await transaction.roleCareerInterest.deleteMany({ where: { roleId } })

  if (skillIds.length > 0) {
    await transaction.roleSkill.createMany({
      data: skillIds.map((skillId) => ({ roleId, skillId })),
    })
  }
  if (courseworkIds.length > 0) {
    await transaction.roleCoursework.createMany({
      data: courseworkIds.map((courseworkId) => ({ roleId, courseworkId })),
    })
  }
  if (careerInterestIds.length > 0) {
    await transaction.roleCareerInterest.createMany({
      data: careerInterestIds.map((careerInterestId) => ({
        roleId,
        careerInterestId,
      })),
    })
  }
}

export async function seedDataset(
  prisma: PrismaClient,
  dataset: EmployerDataset,
): Promise<void> {
  validateCatalogReferences(dataset)

  await prisma.$transaction(async (transaction) => {
    const careerInterestIdByLabel = new Map<string, string>()
    for (const interest of careerInterests) {
      const saved = await transaction.careerInterest.upsert({
        where: { code: interest.code },
        update: {},
        create: interest,
      })
      careerInterestIdByLabel.set(saved.label, saved.careerInterestId)
    }

    const experienceLevelIdByCode = new Map<string, string>()
    for (const level of experienceLevels) {
      const saved = await transaction.experienceLevel.upsert({
        where: { code: level.code },
        update: {},
        create: level,
      })
      experienceLevelIdByCode.set(saved.code, saved.experienceLevelId)
    }

    const skillNames = new Map<string, string>()
    for (const company of dataset.companies) {
      for (const job of company.jobs) {
        for (const name of job.skills) {
          skillNames.set(normalizedName(name), name)
        }
      }
    }

    const skillIdByName = new Map<string, string>()
    for (const [normalized, name] of skillNames) {
      const saved = await transaction.skill.upsert({
        where: { normalizedName: normalized },
        update: {},
        create: { name, normalizedName: normalized },
      })
      skillIdByName.set(normalized, saved.skillId)
    }

    const datasetCoursework = new Map<string, string>()
    for (const company of dataset.companies) {
      for (const job of company.jobs) {
        for (const name of job.coursework) {
          datasetCoursework.set(normalizedName(name), name)
        }
      }
    }
    for (const name of courseworkNames) {
      datasetCoursework.set(normalizedName(name), name)
    }

    const courseworkIdByName = new Map<string, string>()
    for (const [normalized, name] of datasetCoursework) {
      const saved = await transaction.coursework.upsert({
        where: { normalizedName: normalized },
        update: {},
        create: { name, normalizedName: normalized },
      })
      courseworkIdByName.set(normalized, saved.courseworkId)
    }

    for (const companyData of dataset.companies) {
      const company = await upsertCompany(transaction, companyData)

      for (const job of companyData.jobs) {
        const minimumExperienceLevelId =
          job.minimumExperienceLevelCode === null
            ? null
            : experienceLevelIdByCode.get(job.minimumExperienceLevelCode)

        if (
          job.minimumExperienceLevelCode !== null &&
          !minimumExperienceLevelId
        ) {
          throw new Error(
            `Seed experience level was not created: ${job.minimumExperienceLevelCode}`,
          )
        }

        const role = await transaction.role.upsert({
          where: {
            companyId_slug: { companyId: company.companyId, slug: job.slug },
          },
          update: roleUpdateData(job, minimumExperienceLevelId ?? null),
          create: {
            companyId: company.companyId,
            slug: job.slug,
            ...roleUpdateData(job, minimumExperienceLevelId ?? null),
          },
        })

        await reconcileRoleRelations(
          transaction,
          role.roleId,
          job,
          skillIdByName,
          courseworkIdByName,
          careerInterestIdByLabel,
        )
      }
    }

    const placeholders = await transaction.company.findMany({
      where: { slug: { in: DEVELOPMENT_PLACEHOLDER_SLUGS } },
      select: { companyId: true },
    })
    const placeholderCompanyIds = placeholders.map(
      ({ companyId }) => companyId,
    )

    if (placeholderCompanyIds.length > 0) {
      await transaction.role.updateMany({
        where: { companyId: { in: placeholderCompanyIds } },
        data: { isActive: false },
      })
      await transaction.company.updateMany({
        where: { companyId: { in: placeholderCompanyIds } },
        data: { isActive: false },
      })
    }
  })
}

function companyUpdateData(company: EmployerCompany) {
  return {
    name: company.name,
    industry: company.industry,
    description: company.description,
    website: company.website,
    careersUrl: company.careersUrl,
    sourceUrl: company.sourceUrl,
    sourceType: company.sourceType,
    verificationStatus: company.verificationStatus,
    lastVerifiedAt: toDate(company.lastVerifiedAt),
    isActive: company.isActive,
  }
}

function roleUpdateData(
  job: EmployerJob,
  minimumExperienceLevelId: string | null,
) {
  return {
    title: job.title,
    description: job.description,
    location: job.location,
    employmentType: job.employmentTypeCode,
    workArrangement: job.workArrangementCode,
    term: job.term,
    sourceUrl: job.sourceUrl,
    sourceType: job.sourceType,
    sourcePage: job.sourcePage,
    externalJobId: job.externalJobId,
    verificationStatus: job.verificationStatus,
    lastVerifiedAt: toDate(job.lastVerifiedAt),
    postingStatus: job.postingStatus,
    matchingMode: job.matchingMode,
    matchingDataNote: job.matchingDataNote,
    minimumExperienceLevelId,
    isActive: job.isActive,
  }
}

async function upsertCompany(
  transaction: Prisma.TransactionClient,
  company: EmployerCompany,
) {
  return transaction.company.upsert({
    where: { slug: company.slug },
    update: companyUpdateData(company),
    create: {
      slug: company.slug,
      ...companyUpdateData(company),
    },
  })
}

async function loadDataset(): Promise<EmployerDataset> {
  const datasetUrl = new URL('../../companies.json', import.meta.url)
  const contents = await readFile(datasetUrl, 'utf8')
  const parsed: unknown = JSON.parse(contents)
  const dataset = parseEmployerDataset(parsed)
  validateCatalogReferences(dataset)
  return dataset
}

async function seed(): Promise<void> {
  const dataset = await loadDataset()
  const pool = new Pool({ connectionString: process.env.DATABASE_URL })
  const adapter = new PrismaPg(pool)
  const prisma = new PrismaClientConstructor({ adapter })

  try {
    await seedDataset(prisma, dataset)
    console.info(
      `Seeded ${dataset.companies.length} employers and ${dataset.companies.reduce((count, company) => count + company.jobs.length, 0)} curated roles.`,
    )
  } finally {
    await prisma.$disconnect()
    await pool.end()
  }
}

const invokedPath = process.argv[1]
if (
  invokedPath &&
  resolve(invokedPath) === fileURLToPath(import.meta.url)
) {
  seed().catch((error: unknown) => {
    console.error('Development seed failed.', error)
    process.exitCode = 1
  })
}
