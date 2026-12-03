import {
  rankRoles,
  type MatchResult,
  type StudentProfileInput,
} from '../matching/scoreMatch.ts'
import type { MatchingProfileRepository } from '../repositories/matchingProfileRepository.ts'
import type { RecommendationRepository } from '../repositories/recommendationRepository.ts'

export interface RecommendedRole {
  roleId: string
  title: string
  companyId: string
  companyName: string
  companySlug: string
  companyCareersUrl: string | null
  companySourceUrl: string | null
  companySourceType: string | null
  companyVerificationStatus: string
  companyLastVerifiedAt: Date | null
  score: number | null
  coveragePercent: number
  factors: MatchResult['factors']
  matchedSkills: string[]
  missingSkills: string[]
  matchedCoursework: string[]
  missingCoursework: string[]
  note: string
  sourceUrl: string | null
  sourceType: string | null
  sourcePage: string | null
  externalJobId: string | null
  verificationStatus: string
  lastVerifiedAt: Date | null
  postingStatus: string
  matchingMode: string
  matchingDataNote: string | null
}

export type RecommendationServiceResult =
  | { status: 'missing-profile' }
  | { status: 'found'; recommendations: RecommendedRole[] }

export interface RecommendationService {
  getRecommendations(): Promise<RecommendationServiceResult>
}

export function createRecommendationService(
  matchingProfileRepository: MatchingProfileRepository,
  recommendationRepository: RecommendationRepository,
): RecommendationService {
  return {
    async getRecommendations() {
      const profile = await matchingProfileRepository.findForStudent()

      if (!profile) {
        return { status: 'missing-profile' }
      }

      const student: StudentProfileInput = {
        careerInterest: profile.careerInterest,
        skills: profile.skills,
        coursework: profile.coursework,
        experienceLevel: profile.experienceLevel,
      }
      const roles = await recommendationRepository.listActiveRoles()
      const rolesById = new Map(roles.map((role) => [role.roleId, role]))

      const recommendations = rankRoles(student, roles).map((match) => {
        const role = rolesById.get(match.roleId)

        if (!role) {
          throw new Error(
            `Ranked role ${match.roleId} was not returned by the recommendation repository.`,
          )
        }

        return {
          roleId: match.roleId,
          title: match.title,
          companyId: role.company.companyId,
          companyName: role.company.name,
          companySlug: role.company.slug,
          companyCareersUrl: role.company.careersUrl,
          companySourceUrl: role.company.sourceUrl,
          companySourceType: role.company.sourceType,
          companyVerificationStatus: role.company.verificationStatus,
          companyLastVerifiedAt: role.company.lastVerifiedAt,
          score: match.score,
          coveragePercent: match.coveragePercent,
          factors: match.factors,
          matchedSkills: match.matchedSkills,
          missingSkills: match.missingSkills,
          matchedCoursework: match.matchedCoursework,
          missingCoursework: match.missingCoursework,
          note: match.note,
          sourceUrl: role.sourceUrl,
          sourceType: role.sourceType,
          sourcePage: role.sourcePage,
          externalJobId: role.externalJobId,
          verificationStatus: role.verificationStatus,
          lastVerifiedAt: role.lastVerifiedAt,
          postingStatus: role.postingStatus,
          matchingMode: role.matchingMode,
          matchingDataNote: role.matchingDataNote,
        }
      })

      return { status: 'found', recommendations }
    },
  }
}
