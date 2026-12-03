import { API_BASE_URL } from './config.js'

const FACTOR_NAMES = new Set([
  'skills',
  'careerInterest',
  'coursework',
  'experience',
])

function isStringList(value) {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function isOptionalStringList(value) {
  return value === undefined || isStringList(value)
}

function isNullableString(value) {
  return value === null || typeof value === 'string'
}

function isNullableDate(value) {
  return (
    value === null ||
    (typeof value === 'string' && !Number.isNaN(Date.parse(value)))
  )
}

function isScoreFactor(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    FACTOR_NAMES.has(value.name) &&
    Number.isFinite(value.weight) &&
    (value.earned === null || Number.isFinite(value.earned)) &&
    typeof value.detail === 'string'
  )
}

function isRecommendation(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    typeof value.roleId === 'string' &&
    typeof value.title === 'string' &&
    typeof value.companyId === 'string' &&
    typeof value.companyName === 'string' &&
    typeof value.companySlug === 'string' &&
    (value.score === null ||
      (Number.isFinite(value.score) &&
        value.score >= 0 &&
        value.score <= 100)) &&
    Number.isFinite(value.coveragePercent) &&
    value.coveragePercent >= 0 &&
    value.coveragePercent <= 100 &&
    Array.isArray(value.factors) &&
    value.factors.every(isScoreFactor) &&
    isStringList(value.matchedSkills) &&
    isStringList(value.missingSkills) &&
    isOptionalStringList(value.matchedCoursework) &&
    isStringList(value.missingCoursework) &&
    typeof value.note === 'string' &&
    isNullableString(value.companyCareersUrl) &&
    isNullableString(value.companySourceUrl) &&
    isNullableString(value.companySourceType) &&
    typeof value.companyVerificationStatus === 'string' &&
    isNullableDate(value.companyLastVerifiedAt) &&
    isNullableString(value.sourceUrl) &&
    isNullableString(value.sourceType) &&
    isNullableString(value.sourcePage) &&
    isNullableString(value.externalJobId) &&
    typeof value.verificationStatus === 'string' &&
    isNullableDate(value.lastVerifiedAt) &&
    typeof value.postingStatus === 'string' &&
    typeof value.matchingMode === 'string' &&
    isNullableString(value.matchingDataNote)
  )
}

export async function fetchRecommendations({ signal } = {}) {
  const response = await fetch(`${API_BASE_URL}/recommendations`, {
    signal,
    cache: 'no-store',
  })

  if (response.status === 404) {
    return null
  }

  if (!response.ok) {
    throw new Error('Your recommendations could not be loaded.')
  }

  const result = await response.json()

  if (
    result === null ||
    typeof result !== 'object' ||
    !Array.isArray(result.recommendations) ||
    !result.recommendations.every(isRecommendation)
  ) {
    throw new Error('The recommendations response was invalid.')
  }

  return result.recommendations
}

export async function fetchRecommendationById(
  { roleId, companySlug, signal } = {},
) {
  if (
    typeof roleId !== 'string' ||
    roleId.length === 0 ||
    typeof companySlug !== 'string' ||
    companySlug.length === 0
  ) {
    return null
  }

  const recommendations = await fetchRecommendations({ signal })
  if (recommendations === null) {
    return null
  }

  return (
    recommendations.find(
      (recommendation) =>
        recommendation.roleId === roleId &&
        recommendation.companySlug === companySlug,
    ) ?? null
  )
}
