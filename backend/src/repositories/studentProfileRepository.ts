import type { Prisma, PrismaClient } from '../generated/prisma/client.ts'

const studentProfileSelect = {
  studentId: true,
  fullName: true,
  email: true,
  year: true,
  concentration: true,
  linkedIn: true,
  aboutMe: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.StudentSelect

type StudentRecord = Prisma.StudentGetPayload<{
  select: typeof studentProfileSelect
}>

export interface StudentProfileInput {
  fullName: string
  email: string
  year: string
  concentration: string
  linkedIn: string
  aboutMe: string
}

export interface SavedStudentProfile {
  studentId: string
  fullName: string | null
  email: string | null
  year: string | null
  concentration: string | null
  linkedIn: string | null
  aboutMe: string | null
  createdAt: Date
  updatedAt: Date
}

export interface StudentProfileRepository {
  findForStudent(): Promise<SavedStudentProfile | null>
  saveForStudent(input: StudentProfileInput): Promise<SavedStudentProfile>
}

function serializeProfile(profile: StudentRecord): SavedStudentProfile {
  return {
    studentId: profile.studentId,
    fullName: profile.fullName,
    email: profile.email,
    year: profile.year,
    concentration: profile.concentration,
    linkedIn: profile.linkedIn,
    aboutMe: profile.aboutMe,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  }
}

function normalizeInput(input: StudentProfileInput) {
  return {
    fullName: input.fullName.trim(),
    email: input.email.trim() || null,
    year: input.year.trim(),
    concentration: input.concentration.trim(),
    linkedIn: input.linkedIn.trim() || null,
    aboutMe: input.aboutMe.trim() || null,
  }
}

export function createStudentProfileRepository(
  prisma: PrismaClient,
  studentId: string,
): StudentProfileRepository {
  return {
    async findForStudent() {
      const profile = await prisma.student.findUnique({
        where: { studentId },
        select: studentProfileSelect,
      })

      return profile ? serializeProfile(profile) : null
    },

    async saveForStudent(input) {
      const data = normalizeInput(input)
      const profile = await prisma.student.upsert({
        where: { studentId },
        create: { studentId, ...data },
        update: data,
        select: studentProfileSelect,
      })

      return serializeProfile(profile)
    },
  }
}
