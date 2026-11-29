export type EmploymentTypeCode =
  | 'FULL_TIME'
  | 'PART_TIME'
  | 'INTERNSHIP'
  | 'CO_OP'
  | 'CONTRACT'

export type WorkArrangementCode = 'ONSITE' | 'HYBRID' | 'REMOTE'

const EMPLOYMENT_TYPES: ReadonlySet<EmploymentTypeCode> = new Set([
  'FULL_TIME',
  'PART_TIME',
  'INTERNSHIP',
  'CO_OP',
  'CONTRACT',
])

const WORK_ARRANGEMENTS: ReadonlySet<WorkArrangementCode> = new Set([
  'ONSITE',
  'HYBRID',
  'REMOTE',
])

export interface EmployerJob {
  slug: string
  title: string
  description: string | null
  location: string | null
  employmentTypeCode: EmploymentTypeCode | null
  workArrangementCode: WorkArrangementCode | null
  term: string | null
  sourceUrl: string | null
  sourceType: string
  sourcePage: string | null
  externalJobId: string | null
  verificationStatus: string
  lastVerifiedAt: string | null
  postingStatus: string
  isActive: boolean
  matchingMode: string
  matchingDataNote: string | null
  skills: string[]
  coursework: string[]
  careerInterests: string[]
  minimumExperienceLevelCode: string | null
}

export interface EmployerCompany {
  slug: string
  name: string
  industry: string
  description: string | null
  website: string | null
  careersUrl: string | null
  sourceUrl: string | null
  sourceType: string
  verificationStatus: string
  lastVerifiedAt: string | null
  isActive: boolean
  jobs: EmployerJob[]
}

export interface EmployerDataset {
  schemaVersion: number
  companies: EmployerCompany[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function fail(path: string, expected: string): never {
  throw new Error(`Invalid employer dataset at ${path}: expected ${expected}.`)
}

function requiredString(
  value: unknown,
  path: string,
  maxLength?: number,
): string {
  if (
    typeof value !== 'string' ||
    value.trim().length === 0 ||
    (maxLength !== undefined && value.length > maxLength)
  ) {
    fail(path, maxLength ? `a non-empty string up to ${maxLength} characters` : 'a non-empty string')
  }
  return value
}

function nullableString(
  value: unknown,
  path: string,
  maxLength?: number,
): string | null {
  if (value === null) return null
  return requiredString(value, path, maxLength)
}

function nullableDate(value: unknown, path: string): string | null {
  const date = nullableString(value, path)
  if (date !== null && Number.isNaN(Date.parse(date))) {
    fail(path, 'an ISO date or null')
  }
  return date
}

function stringList(value: unknown, path: string, maxLength: number): string[] {
  if (!Array.isArray(value)) fail(path, 'a list of strings')
  return value.map((item, index) =>
    requiredString(item, `${path}[${index}]`, maxLength),
  )
}

function optionalEnum<T extends string>(
  value: unknown,
  path: string,
  choices: ReadonlySet<T>,
): T | null {
  const code = nullableString(value, path)
  if (code === null) return null
  for (const choice of choices) {
    if (choice === code) return choice
  }
  fail(path, `one of ${[...choices].join(', ')} or null`)
}

function parseJob(value: unknown, path: string): EmployerJob {
  if (!isRecord(value)) fail(path, 'a job object')

  const skills = stringList(value.skills, `${path}.skills`, 120)
  const coursework = stringList(value.coursework, `${path}.coursework`, 180)
  const careerInterests = stringList(
    value.careerInterests,
    `${path}.careerInterests`,
    120,
  )
  const experienceCode = nullableString(
    value.minimumExperienceLevelCode,
    `${path}.minimumExperienceLevelCode`,
    80,
  )

  return {
    slug: requiredString(value.slug, `${path}.slug`, 120),
    title: requiredString(value.title, `${path}.title`, 200),
    description: nullableString(value.description, `${path}.description`),
    location: nullableString(value.location, `${path}.location`, 160),
    employmentTypeCode: optionalEnum(
      value.employmentTypeCode,
      `${path}.employmentTypeCode`,
      EMPLOYMENT_TYPES,
    ),
    workArrangementCode: optionalEnum(
      value.workArrangementCode,
      `${path}.workArrangementCode`,
      WORK_ARRANGEMENTS,
    ),
    term: nullableString(value.term, `${path}.term`, 80),
    sourceUrl: nullableString(value.sourceUrl, `${path}.sourceUrl`, 2048),
    sourceType: requiredString(value.sourceType, `${path}.sourceType`, 80),
    sourcePage: nullableString(value.sourcePage, `${path}.sourcePage`),
    externalJobId: nullableString(
      value.externalJobId,
      `${path}.externalJobId`,
      120,
    ),
    verificationStatus: requiredString(
      value.verificationStatus,
      `${path}.verificationStatus`,
      40,
    ),
    lastVerifiedAt: nullableDate(
      value.lastVerifiedAt,
      `${path}.lastVerifiedAt`,
    ),
    postingStatus: requiredString(
      value.postingStatus,
      `${path}.postingStatus`,
      40,
    ),
    isActive:
      typeof value.isActive === 'boolean'
        ? value.isActive
        : fail(`${path}.isActive`, 'a boolean'),
    matchingMode: requiredString(
      value.matchingMode,
      `${path}.matchingMode`,
      40,
    ),
    matchingDataNote: nullableString(
      value.matchingDataNote,
      `${path}.matchingDataNote`,
    ),
    skills,
    coursework,
    careerInterests,
    minimumExperienceLevelCode: experienceCode,
  }
}

function parseCompany(value: unknown, path: string): EmployerCompany {
  if (!isRecord(value)) fail(path, 'a company object')
  if (!Array.isArray(value.jobs)) fail(`${path}.jobs`, 'a list')

  const jobs = value.jobs.map((job, index) =>
    parseJob(job, `${path}.jobs[${index}]`),
  )
  const jobSlugs = new Set<string>()
  for (const job of jobs) {
    if (jobSlugs.has(job.slug)) {
      fail(`${path}.jobs`, `unique role slugs; duplicate ${job.slug}`)
    }
    jobSlugs.add(job.slug)
  }

  return {
    slug: requiredString(value.slug, `${path}.slug`, 120),
    name: requiredString(value.name, `${path}.name`, 200),
    industry: requiredString(value.industry, `${path}.industry`, 120),
    description: nullableString(value.description, `${path}.description`),
    website: nullableString(value.website, `${path}.website`, 2048),
    careersUrl: nullableString(value.careersUrl, `${path}.careersUrl`, 2048),
    sourceUrl: nullableString(value.sourceUrl, `${path}.sourceUrl`, 2048),
    sourceType: requiredString(value.sourceType, `${path}.sourceType`, 80),
    verificationStatus: requiredString(
      value.verificationStatus,
      `${path}.verificationStatus`,
      40,
    ),
    lastVerifiedAt: nullableDate(
      value.lastVerifiedAt,
      `${path}.lastVerifiedAt`,
    ),
    isActive:
      typeof value.isActive === 'boolean'
        ? value.isActive
        : fail(`${path}.isActive`, 'a boolean'),
    jobs,
  }
}

export function parseEmployerDataset(value: unknown): EmployerDataset {
  if (!isRecord(value)) fail('$', 'an object')
  if (value.schemaVersion !== 2) {
    fail('$.schemaVersion', '2')
  }
  if (!Array.isArray(value.companies) || value.companies.length === 0) {
    fail('$.companies', 'a non-empty list')
  }

  const companies = value.companies.map((company, index) =>
    parseCompany(company, `$.companies[${index}]`),
  )
  const companySlugs = new Set<string>()
  for (const company of companies) {
    if (companySlugs.has(company.slug)) {
      fail('$.companies', `unique company slugs; duplicate ${company.slug}`)
    }
    companySlugs.add(company.slug)
  }

  return { schemaVersion: 2, companies }
}
