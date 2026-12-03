import { useEffect, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router'
import scoreRing from '../assets/figma/match-score-ring.svg'
import scoreRingInner from '../assets/figma/match-score-ring-inner.svg'
import prepCheck from '../assets/figma/match-prep-check.svg'
import questionNumber from '../assets/figma/match-question-number.svg'
import { fetchCompanyBySlug } from '../api/companies.js'
import { fetchMatchingProfile } from '../api/matchingProfiles.js'
import {
  fetchRecommendationById,
  fetchRecommendations,
} from '../api/recommendations.js'
import { generatePreparationTasks } from '../utils/preparationTasks.js'
import './MatchDetails.css'

const LEGACY_PREPARATION_TASKS = [
  {
    id: 'summary',
    title: 'Review your match summary',
    description: 'Review the match details and note what interests you.',
  },
  {
    id: 'resume',
    title: 'Tailor your resume for this role',
    description: 'Highlight relevant skills and projects for this role.',
  },
  {
    id: 'questions',
    title: 'Practice your top interview questions',
    description: 'Prepare examples for the questions listed below.',
  },
  {
    id: 'research',
    title: 'Research the company',
    description: 'Review the company and note one thing that interests you.',
  },
]

const FACTOR_LABELS = {
  skills: 'Technical Skills',
  careerInterest: 'Career Interest',
  coursework: 'Coursework',
  experience: 'Experience',
}

const DEFAULT_QUESTIONS = [
  'Tell us about a project where you used your skills to solve a problem.',
  'How would you explain a technical result to someone outside your field?',
  'Describe a time you worked with others to solve a challenge.',
  'What do you hope to learn in this role?',
]

function getProfileId(profile) {
  return typeof profile?.profileId === 'string' && profile.profileId.trim()
    ? profile.profileId.trim()
    : null
}

function getPreparationStorageKey(profileId, recommendationId) {
  if (!profileId || !recommendationId) return null

  return `match-prep-${encodeURIComponent(profileId)}-${encodeURIComponent(recommendationId)}`
}

function getSavedCompletedTasks(profileId, recommendationId, tasks) {
  const result = {
    completedTasks: Object.fromEntries(
      tasks.map((task) => [task.id, false]),
    ),
    legacyTasks: [],
    needsMigration: false,
  }
  const storageKey = getPreparationStorageKey(profileId, recommendationId)
  if (!storageKey) return result

  try {
    const savedTasks = localStorage.getItem(storageKey)
    if (!savedTasks) return result

    const parsedTasks = JSON.parse(savedTasks)
    const legacyTaskIds = LEGACY_PREPARATION_TASKS.map(
      (task) => `legacy:${task.id}:${recommendationId}`,
    )

    if (
      Array.isArray(parsedTasks) &&
      parsedTasks.length === LEGACY_PREPARATION_TASKS.length &&
      parsedTasks.every((task) => typeof task === 'boolean')
    ) {
      parsedTasks.forEach((isComplete, index) => {
        result.completedTasks[legacyTaskIds[index]] = isComplete
      })
      result.legacyTasks = LEGACY_PREPARATION_TASKS.map((task, index) => ({
        ...task,
        id: legacyTaskIds[index],
        hint: 'Saved preparation activity',
      }))
      result.needsMigration = true
      return result
    }

    if (
      parsedTasks !== null &&
      typeof parsedTasks === 'object' &&
      !Array.isArray(parsedTasks)
    ) {
      for (const task of tasks) {
        result.completedTasks[task.id] = parsedTasks[task.id] === true
      }
      result.legacyTasks = LEGACY_PREPARATION_TASKS.flatMap((task, index) => {
        const id = legacyTaskIds[index]
        if (!(id in parsedTasks)) return []
        result.completedTasks[id] = parsedTasks[id] === true
        return [{ ...task, id, hint: 'Saved preparation activity' }]
      })
    }
  } catch {
    return result
  }

  return result
}

function isRecommendation(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    (typeof value.companySlug === 'string' ||
      typeof value.slug === 'string' ||
      typeof value.id === 'string' ||
      typeof value.companyId === 'string') &&
    (typeof value.companyName === 'string' ||
      typeof value.name === 'string' ||
      typeof value.title === 'string')
  )
}

function getCompanySlug(value) {
  return value?.companySlug || value?.slug || value?.id || value?.companyId
}

function getStringList(value) {
  return Array.isArray(value)
    ? value.filter((item) => typeof item === 'string' && item.length > 0)
    : []
}

function getRecordNames(records, property) {
  return Array.isArray(records)
    ? records
        .map((record) => record?.[property])
        .filter((value) => typeof value === 'string' && value.length > 0)
    : []
}

function getApiRecommendation(
  company,
  preferredRoleName,
  preferredRoleId,
  currentMatch,
) {
  if (
    !company ||
    typeof company.companyId !== 'string' ||
    typeof company.slug !== 'string' ||
    typeof company.name !== 'string'
  ) {
    throw new Error('The company details response was invalid.')
  }

  const roles = Array.isArray(company.roles)
    ? company.roles.filter((role) => role && typeof role === 'object')
    : []
  const roleById = preferredRoleId
    ? roles.find((role) => role.roleId === preferredRoleId)
    : null

  if (preferredRoleId && !roleById) {
    return null
  }

  const primaryRole =
    roleById ||
    roles.find((role) => role.title === preferredRoleName) ||
    roles.find((role) => role.slug === preferredRoleName) ||
    roles.find((role) => role.isActive) ||
    roles[0] ||
    {}

  return {
    id: company.companyId,
    roleId: primaryRole.roleId,
    slug: company.slug,
    name: company.name,
    industry: company.industry,
    description: company.description,
    companyCareersUrl:
      currentMatch?.companyCareersUrl ?? company.careersUrl,
    companySourceUrl:
      currentMatch?.companySourceUrl ?? company.sourceUrl,
    companySourceType:
      currentMatch?.companySourceType ?? company.sourceType,
    companyVerificationStatus:
      currentMatch?.companyVerificationStatus ?? company.verificationStatus,
    companyLastVerifiedAt:
      currentMatch?.companyLastVerifiedAt ?? company.lastVerifiedAt,
    roles: roles
      .map((role) => role?.title)
      .filter((title) => typeof title === 'string' && title.length > 0),
    roleTitle: primaryRole.title,
    roleDescription: primaryRole.description,
    location: primaryRole.location,
    employmentType: primaryRole.employmentType,
    workArrangement: primaryRole.workArrangement,
    term: primaryRole.term,
    minimumExperienceLevel: primaryRole.minimumExperienceLevel?.label,
    sourceUrl: currentMatch?.sourceUrl ?? primaryRole.sourceUrl,
    sourceType: currentMatch?.sourceType ?? primaryRole.sourceType,
    sourcePage: currentMatch?.sourcePage ?? primaryRole.sourcePage,
    externalJobId: currentMatch?.externalJobId ?? primaryRole.externalJobId,
    verificationStatus:
      currentMatch?.verificationStatus ?? primaryRole.verificationStatus,
    lastVerifiedAt:
      currentMatch?.lastVerifiedAt ?? primaryRole.lastVerifiedAt,
    postingStatus:
      currentMatch?.postingStatus ?? primaryRole.postingStatus,
    matchingMode: currentMatch?.matchingMode ?? primaryRole.matchingMode,
    matchingDataNote:
      currentMatch?.matchingDataNote ?? primaryRole.matchingDataNote,
    skills: getRecordNames(primaryRole.skills, 'name'),
    coursework: getRecordNames(primaryRole.coursework, 'name'),
    careerInterests: getRecordNames(primaryRole.careerInterests, 'label'),
    score: currentMatch?.score ?? null,
    coveragePercent: currentMatch?.coveragePercent ?? null,
    factors: currentMatch?.factors ?? [],
    matchedSkills: currentMatch?.matchedSkills ?? [],
    missingSkills: currentMatch?.missingSkills ?? [],
    matchedCoursework: currentMatch?.matchedCoursework ?? null,
    missingCoursework: currentMatch?.missingCoursework ?? [],
    note: currentMatch?.note ?? null,
  }
}

function formatWorkArrangement(value) {
  if (typeof value !== 'string' || value.length === 0) {
    return 'Work arrangement details coming soon'
  }

  return value
    .split(/[\s_-]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}

function MetricBar({ factor }) {
  const isUnknown = factor.earned === null
  const earnedPercent =
    isUnknown || factor.weight <= 0
      ? 0
      : Math.min(100, Math.max(0, (factor.earned / factor.weight) * 100))
  const pointsLabel = isUnknown
    ? `Unknown / ${factor.weight} pts`
    : `${factor.earned} / ${factor.weight} pts`

  return (
    <div
      className={`match-details__metric${isUnknown ? ' is-unknown' : ''}`}
    >
      <div className="match-details__metric-heading">
        <h3>{FACTOR_LABELS[factor.name] ?? factor.name}</h3>
        <span className="match-details__metric-points">{pointsLabel}</span>
      </div>
      <div
        className="match-details__metric-track"
        role="progressbar"
        aria-label={`${FACTOR_LABELS[factor.name] ?? factor.name} points`}
        aria-valuemin="0"
        aria-valuemax={factor.weight}
        {...(!isUnknown && { 'aria-valuenow': factor.earned })}
        aria-valuetext={
          isUnknown
            ? `Unknown; ${factor.detail}`
            : `${factor.earned} of ${factor.weight} points. ${factor.detail}`
        }
      >
        <span style={{ width: `${earnedPercent}%` }} />
      </div>
      <p>{factor.detail}</p>
    </div>
  )
}

function AssociationList({ title, items, emptyMessage, variant }) {
  return (
    <div className="match-details__association-group">
      <h4>{title}</h4>
      {items.length > 0 ? (
        <ul className="match-details__association-list">
          {items.map((item, index) => (
            <li
              className={`match-details__association-badge${variant ? ` is-${variant}` : ''}`}
              key={`${item}-${index}`}
            >
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="match-details__association-empty">{emptyMessage}</p>
      )}
    </div>
  )
}

function MatchDetails() {
  const { companySlug } = useParams()
  const { state } = useLocation()
  const [searchParams] = useSearchParams()
  const requestedRoleId = searchParams.get('roleId')
  const stateRecommendation = isRecommendation(state?.recommendation)
    ? state.recommendation
    : null
  const effectiveRoleId =
    requestedRoleId ||
    (getCompanySlug(stateRecommendation) === companySlug
      ? stateRecommendation?.roleId
      : null)
  const preferredRoleName =
    getCompanySlug(stateRecommendation) === companySlug
      ? stateRecommendation?.roleTitle ||
        stateRecommendation?.role?.title ||
        getStringList(stateRecommendation?.roles)[0]
      : null
  const [apiState, setApiState] = useState({
    slug: null,
    status: 'loading',
    company: null,
  })
  const [retryCount, setRetryCount] = useState(0)
  const [matchingProfileRetryCount, setMatchingProfileRetryCount] = useState(0)
  const [recommendationsRetryCount, setRecommendationsRetryCount] = useState(0)
  const [matchingProfileState, setMatchingProfileState] = useState({
    status: 'loading',
    profile: null,
    error: '',
  })
  const [recommendationsState, setRecommendationsState] = useState({
    status: 'loading',
    recommendations: [],
    error: '',
  })
  const [taskState, setTaskState] = useState({
    recommendationId: null,
    profileId: null,
    completedTasks: {},
  })
  const apiStatus =
    apiState.slug === companySlug ? apiState.status : 'loading'
  const matchingProfile = matchingProfileState.profile ?? {}
  const profileId = getProfileId(matchingProfile)
  const currentMatch =
    recommendationsState.status === 'loaded'
      ? recommendationsState.recommendations.find(
          (item) =>
            item.companySlug === companySlug &&
            (effectiveRoleId
              ? item.roleId === effectiveRoleId
              : preferredRoleName
                ? item.title === preferredRoleName
                : true),
        ) ?? null
      : null
  let recommendation = null
  let recommendationBuildError = null

  if (
    apiStatus === 'loaded' &&
    apiState.company &&
    matchingProfileState.status === 'loaded' &&
    matchingProfile &&
    recommendationsState.status === 'loaded'
  ) {
    try {
      if (currentMatch) {
        recommendation = getApiRecommendation(
          apiState.company,
          currentMatch.title,
          currentMatch.roleId,
          currentMatch,
        )
      } else if (!effectiveRoleId) {
        recommendation = getApiRecommendation(
          apiState.company,
          preferredRoleName,
          null,
          null,
        )
      }
    } catch (error) {
      recommendationBuildError = error
    }
  }

  const isMissingProfile =
    (matchingProfileState.status === 'loaded' && !matchingProfileState.profile) ||
    recommendationsState.status === 'no-profile'
  const loadStatus =
    apiStatus === 'error' ||
    matchingProfileState.status === 'error' ||
    recommendationsState.status === 'error' ||
    recommendationBuildError
      ? 'error'
      : apiStatus === 'not-found'
        ? 'not-found'
        : isMissingProfile
          ? 'missing-profile'
          : apiStatus !== 'loaded' ||
              matchingProfileState.status === 'loading' ||
              recommendationsState.status === 'loading'
            ? 'loading'
            : effectiveRoleId && !currentMatch
              ? 'role-not-found'
              : recommendation
                ? 'loaded'
                : 'not-found'
  const preparationRoleId = recommendation?.roleId || currentMatch?.roleId
  const preparationStorageKey = getPreparationStorageKey(
    profileId,
    preparationRoleId,
  )
  const generatedTasks =
    recommendation && preparationRoleId
      ? generatePreparationTasks(recommendation, matchingProfile)
      : []
  const savedPreparation = getSavedCompletedTasks(
    profileId,
    preparationRoleId,
    generatedTasks,
  )
  const tasks = [...generatedTasks, ...savedPreparation.legacyTasks]
  const completedTasks =
    taskState.recommendationId === preparationRoleId &&
    taskState.profileId === profileId
      ? taskState.completedTasks
      : savedPreparation.completedTasks

  useEffect(() => {
    if (!preparationStorageKey || !savedPreparation.needsMigration) return
    try {
      localStorage.setItem(
        preparationStorageKey,
        JSON.stringify(savedPreparation.completedTasks),
      )
    } catch {
      // Keep the original profile-owned data if storage is unavailable.
    }
  }, [preparationStorageKey, savedPreparation])

  useEffect(() => {
    if (
      !preparationStorageKey ||
      taskState.recommendationId !== preparationRoleId ||
      taskState.profileId !== profileId
    ) {
      return
    }

    try {
      localStorage.setItem(
        preparationStorageKey,
        JSON.stringify(taskState.completedTasks),
      )
    } catch {
      // Progress remains available for the current session.
    }
  }, [preparationStorageKey, preparationRoleId, profileId, taskState])

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    fetchCompanyBySlug(companySlug, { signal: controller.signal })
      .then((company) => {
        if (active) {
          setApiState({
            slug: companySlug,
            status: company ? 'loaded' : 'not-found',
            company,
          })
        }
      })
      .catch((error) => {
        if (active && error?.name !== 'AbortError') {
          setApiState({
            slug: companySlug,
            status: 'error',
            company: null,
          })
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [companySlug, retryCount])

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    fetchMatchingProfile({ signal: controller.signal })
      .then((profile) => {
        if (active) {
          setMatchingProfileState({ status: 'loaded', profile, error: '' })
        }
      })
      .catch((error) => {
        if (active && error?.name !== 'AbortError') {
          setMatchingProfileState({
            status: 'error',
            profile: null,
            error:
              error instanceof Error
                ? error.message
                : 'Your matching profile could not be loaded.',
          })
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [matchingProfileRetryCount])

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    const recommendationRequest = effectiveRoleId
      ? fetchRecommendationById({
          roleId: effectiveRoleId,
          companySlug,
          signal: controller.signal,
        }).then((match) => (match ? [match] : []))
      : fetchRecommendations({ signal: controller.signal })

    recommendationRequest
      .then((recommendationList) => {
        if (active) {
          setRecommendationsState({
            status: recommendationList === null ? 'no-profile' : 'loaded',
            recommendations: recommendationList ?? [],
            error: '',
          })
        }
      })
      .catch((error) => {
        if (active && error?.name !== 'AbortError') {
          setRecommendationsState({
            status: 'error',
            recommendations: [],
            error:
              error instanceof Error
                ? error.message
                : 'Your match details could not be refreshed.',
          })
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [companySlug, effectiveRoleId, recommendationsRetryCount])

  function retryMatchingProfile() {
    setMatchingProfileState({ status: 'loading', profile: null, error: '' })
    setMatchingProfileRetryCount((count) => count + 1)
  }

  function retryRecommendations() {
    setRecommendationsState({
      status: 'loading',
      recommendations: [],
      error: '',
    })
    setRecommendationsRetryCount((count) => count + 1)
  }

  if (!recommendation) {
    const isLoading = loadStatus === 'loading'
    const hasError = loadStatus === 'error'
    const isRoleNotFound = loadStatus === 'role-not-found'
    const isIncompleteProfile = loadStatus === 'missing-profile'
    const errorMessage =
      matchingProfileState.error ||
      recommendationsState.error ||
      recommendationBuildError?.message ||
      'The match details could not be loaded. Please try again.'

    return (
      <main className="match-details-page">
        <section
          className="match-details__not-found"
          role={hasError ? 'alert' : 'status'}
        >
          <h1>
            {isLoading
              ? 'Loading company details'
              : hasError
                ? apiStatus === 'error'
                  ? 'Company details are unavailable'
                  : 'Match details are unavailable'
                : isIncompleteProfile
                  ? 'Complete your Matching Profile first'
                : isRoleNotFound
                  ? 'Role not found'
                  : 'Company not found'}
          </h1>
          <p>
            {isLoading
              ? 'Looking up this company in the company directory.'
              : hasError
                ? apiStatus === 'error'
                  ? 'We could not reach the company service. Check that the backend is running, then try again.'
                  : errorMessage
                : isIncompleteProfile
                  ? 'Your profile is needed to calculate and explain this recommendation.'
                : isRoleNotFound
                  ? 'We could not find the selected role for this company. Check the URL or choose a recommendation.'
                  : 'We could not find a company with that identifier. Check the URL or choose a recommendation.'}
          </p>
          {hasError ? (
            <button
              type="button"
              onClick={() => {
                setApiState({
                  slug: companySlug,
                  status: 'loading',
                  company: null,
                })
                setMatchingProfileState({
                  status: 'loading',
                  profile: null,
                  error: '',
                })
                setRecommendationsState({
                  status: 'loading',
                  recommendations: [],
                  error: '',
                })
                setRetryCount((count) => count + 1)
                setMatchingProfileRetryCount((count) => count + 1)
                setRecommendationsRetryCount((count) => count + 1)
              }}
            >
              Try again
            </button>
          ) : isIncompleteProfile ? (
            <Link to="/profile?tab=matching">Complete Matching Profile</Link>
          ) : (
            !isLoading && <Link to="/recommendations">Back to Recommendations</Link>
          )}
        </section>
      </main>
    )
  }

  const companyName = recommendation.name
  const roleTitle =
    recommendation.roleTitle ||
    recommendation.role?.title ||
    getStringList(recommendation.roles)[0] ||
    'Role details coming soon'
  const location =
    recommendation.location ||
    recommendation.role?.location ||
    'Location details coming soon'
  const workArrangement = formatWorkArrangement(
    recommendation.workArrangement || recommendation.role?.workArrangement,
  )
  const employmentType = recommendation.employmentType
    ? formatWorkArrangement(recommendation.employmentType)
    : null
  const term = recommendation.term || recommendation.role?.term
  const scoreValue = recommendation.score ?? recommendation.matchPercent
  const score =
    Number.isFinite(scoreValue) && scoreValue >= 0 && scoreValue <= 100
      ? scoreValue
      : null
  const coveragePercent = recommendation.coveragePercent
  const factors = Array.isArray(recommendation.factors)
    ? recommendation.factors
    : []
  const isProvisional =
    recommendation.matchingMode === 'provisional' ||
    recommendation.verificationStatus !== 'verified'
  const matchedSkills = getStringList(recommendation.matchedSkills)
  const missingSkills = getStringList(recommendation.missingSkills)
  const matchedCoursework = getStringList(recommendation.matchedCoursework)
  const missingCoursework = getStringList(recommendation.missingCoursework)
  const roleCoursework = getStringList(recommendation.coursework)
  const roleCareerInterests = getStringList(recommendation.careerInterests)
  const skillFactor = factors.find((factor) => factor.name === 'skills')
  const courseworkFactor = factors.find((factor) => factor.name === 'coursework')
  const careerInterestFactor = factors.find(
    (factor) => factor.name === 'careerInterest',
  )
  const experienceFactor = factors.find(
    (factor) => factor.name === 'experience',
  )
  const questions = getStringList(
    recommendation.questionsToBeReadyFor,
  )
  const prepQuestions =
    questions.length > 0 ? questions : DEFAULT_QUESTIONS
  const companyInitial = companyName.trim().charAt(0).toUpperCase() || 'C'
  const completedCount = tasks.filter((task) => completedTasks[task.id]).length
  function toggleTask(taskId) {
    setTaskState((currentState) => {
      const currentTasks =
        currentState.recommendationId === preparationRoleId &&
        currentState.profileId === profileId
          ? currentState.completedTasks
          : completedTasks

      return {
        recommendationId: preparationRoleId,
        profileId,
        completedTasks: {
          ...currentTasks,
          [taskId]: !currentTasks[taskId],
        },
      }
    })
  }

  return (
    <main className="match-details-page">
      <div className="match-details__layout">
        <div className="match-details__primary">
          <header className="match-details__intro">
            <h1>Match Details and Prep</h1>
            <p>
              Review this company&apos;s details and get ready for your first
              conversation.
            </p>
          </header>

          {matchingProfileState.status === 'loading' && (
            <p className="match-details__prototype-note" role="status">
              Loading your matching profile.
            </p>
          )}
          {matchingProfileState.status === 'error' && (
            <p className="match-details__prototype-note" role="alert">
              {matchingProfileState.error}{' '}
              <button type="button" onClick={retryMatchingProfile}>
                Retry profile lookup
              </button>{' '}
              <Link to="/profile?tab=matching">Open Matching Profile</Link>
            </p>
          )}
          {matchingProfileState.status === 'loaded' &&
            !matchingProfileState.profile && (
              <p className="match-details__prototype-note" role="status">
                Complete your matching profile to personalize this preparation
                plan.{' '}
                <Link to="/profile?tab=matching">
                  Complete My Matching Profile
                </Link>
              </p>
            )}
          {recommendationsState.status === 'error' && (
            <p className="match-details__prototype-note" role="alert">
              {recommendationsState.error}{' '}
              <button type="button" onClick={retryRecommendations}>
                Retry match refresh
              </button>
            </p>
          )}

          <section
            className="match-details__company"
            aria-label="Selected recommendation"
          >
            <span className="match-details__company-initial" aria-hidden="true">
              {companyInitial}
            </span>
            <div className="match-details__company-copy">
              <h2>{companyName}</h2>
              <p>
                {[
                  roleTitle,
                  location,
                  employmentType,
                  workArrangement,
                  term,
                  recommendation.minimumExperienceLevel,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <p>
                Company verification:{' '}
                {recommendation.companyVerificationStatus || 'Not provided'} ·
                Role verification: {recommendation.verificationStatus || 'Not provided'} ·
                Posting status: {recommendation.postingStatus || 'Not provided'}
              </p>
              {recommendation.externalJobId && (
                <p>External job ID: {recommendation.externalJobId}</p>
              )}
            </div>
            <div
              className="match-details__score"
              role="img"
              aria-label={
                score === null
                  ? 'Match score unavailable; no matching score is available yet'
                  : `Match score: ${score}%`
              }
            >
              <img src={scoreRing} alt="" />
              <img src={scoreRingInner} alt="" />
              <span>{score === null ? 'N/A' : `${score}%`}</span>
            </div>
          </section>

          {isProvisional && (
            <p className="match-details__prototype-note" role="status">
              Provisional career match. Curated skills, coursework, and career
              interests are not employer-confirmed requirements. Catalog
              activity does not mean applications are open.
            </p>
          )}
          {recommendation.matchingDataNote && (
            <p className="match-details__prototype-note">
              {recommendation.matchingDataNote}
            </p>
          )}
          <p className="match-details__prototype-note">
            {recommendation.companyCareersUrl && (
              <a
                href={recommendation.companyCareersUrl}
                target="_blank"
                rel="noreferrer"
              >
                Employer careers site
              </a>
            )}
            {recommendation.companySourceUrl && (
              <>
                {recommendation.companyCareersUrl ? ' · ' : ''}
                <a
                  href={recommendation.companySourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Company source
                </a>
              </>
            )}
            {recommendation.sourceUrl && (
              <>
                {recommendation.companyCareersUrl ||
                recommendation.companySourceUrl
                  ? ' · '
                  : ''}
                <a
                  href={recommendation.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Role source
                </a>
              </>
            )}
          </p>

          <section
            className="match-details__record-descriptions"
            aria-label="Company and role descriptions"
          >
            <div>
              <h3>About {companyName}</h3>
              <p>
                {recommendation.description ||
                  'Company description is not available.'}
              </p>
            </div>
            <div>
              <h3>About this role</h3>
              <p>
                {recommendation.roleDescription ||
                  'Role description is not available.'}
              </p>
            </div>
          </section>

          <section
            className="match-details__why"
            aria-labelledby="match-details-why-heading"
          >
            <header className="match-details__section-heading">
              <h2 id="match-details-why-heading">Match Score Breakdown</h2>
              <p>
                {score === null
                  ? 'A personalized score is unavailable because no matching factors could be scored.'
                  : `Profile alignment score based on ${coveragePercent ?? 0}% of the matching-factor weights.`}
              </p>
              <p className="match-details__prototype-note">
                This score reflects profile alignment; it is not the probability
                of being hired.
              </p>
            </header>
            <div className="match-details__metrics">
              {factors.map((factor) => (
                <MetricBar key={factor.name} factor={factor} />
              ))}
              {factors.length === 0 && (
                <p>No scored matching factors were provided for this view.</p>
              )}
            </div>
          </section>

          <section
            className="match-details__explanations"
            aria-labelledby="match-details-explanations-heading"
          >
            <header className="match-details__explanations-heading">
              <h2 id="match-details-explanations-heading">
                Personalized Match Explanation
              </h2>
              <p>
                Skills, coursework, and career-interest associations are curated
                matching data, not verified employer requirements. Unavailable
                data does not mean a requirement is satisfied.
              </p>
            </header>
            <div className="match-details__explanation-grid">
              <article className="match-details__explanation">
                <h3>Career interest alignment</h3>
                <p className="match-details__explanation-context">
                  Your interest:{' '}
                  {matchingProfile.careerInterest || 'Not provided'}
                </p>
                <p className="match-details__explanation-context">
                  Curated role associations:{' '}
                  {roleCareerInterests.length > 0
                    ? roleCareerInterests.join(', ')
                    : 'Not available'}
                </p>
                <p className="match-details__explanation-result">
                  {careerInterestFactor?.detail ||
                    'Career-interest alignment is unavailable from the returned match data.'}
                </p>
              </article>
              <article className="match-details__explanation">
                <h3>Experience alignment</h3>
                <p className="match-details__explanation-context">
                  Your experience:{' '}
                  {matchingProfile.experienceLevel || 'Not provided'}
                </p>
                <p className="match-details__explanation-context">
                  Listed minimum:{' '}
                  {recommendation.minimumExperienceLevel || 'Not available'}
                </p>
                <p className="match-details__explanation-result">
                  {experienceFactor?.detail ||
                    'Experience alignment is unavailable from the returned match data.'}
                </p>
              </article>
              <article className="match-details__explanation match-details__explanation--coursework">
                <h3>Coursework</h3>
                <p className="match-details__explanation-context">
                  Curated role associations:{' '}
                  {roleCoursework.length > 0
                    ? roleCoursework.join(', ')
                    : 'Not available'}
                </p>
                <div className="match-details__coursework-grid">
                  <AssociationList
                    title="Matched coursework"
                    items={matchedCoursework}
                    emptyMessage={
                      recommendation.matchedCoursework === null ||
                      courseworkFactor?.earned === null ||
                      !courseworkFactor
                        ? 'Matched coursework is unavailable because curated coursework data was not available.'
                        : 'No matched coursework was identified.'
                    }
                  />
                  <AssociationList
                    title="Missing / suggested coursework"
                    items={missingCoursework}
                    variant="future"
                    emptyMessage={
                      courseworkFactor?.earned === null || !courseworkFactor
                        ? 'Curated coursework data is unavailable, so gaps cannot be assessed.'
                        : 'No missing coursework was identified among the curated matching associations.'
                    }
                  />
                </div>
              </article>
            </div>
          </section>
        </div>

        <aside className="match-details__secondary">
          <header className="match-details__prep-heading">
            <h2>Your prep plan</h2>
            <p>Steps to take before your intro call</p>
            <p className="match-details__prep-storage-note">
              Checklist progress is stored locally in this browser.
            </p>
          </header>

          <section
            className="match-details__prep-card"
            aria-label="Your prep checklist"
          >
            <p className="match-details__prep-progress-copy">
              {completedCount} of {tasks.length} steps complete
            </p>
            <div
              className="match-details__prep-progress"
              role="progressbar"
              aria-label="Prep plan progress"
              aria-valuemin="0"
              aria-valuemax={tasks.length}
              aria-valuenow={completedCount}
              aria-valuetext={`${completedCount} of ${tasks.length} steps complete`}
            >
              <span
                style={{
                  width: `${
                    tasks.length > 0 ? (completedCount / tasks.length) * 100 : 0
                  }%`,
                }}
              />
            </div>
            <div className="match-details__task-list">
              {tasks.map((task) => {
                const taskId = `prep-${preparationRoleId}-${task.id}`
                const isComplete = completedTasks[task.id]

                return (
                  <div className="match-details__task" key={task.id}>
                    <input
                      id={taskId}
                      type="checkbox"
                      checked={isComplete}
                      onChange={() => toggleTask(task.id)}
                      disabled={matchingProfileState.status === 'loading'}
                      aria-label={task.title}
                      aria-describedby={`${taskId}-description ${taskId}-hint`}
                    />
                    <label htmlFor={taskId}>
                      <span
                        className="match-details__checkbox"
                        aria-hidden="true"
                      >
                        {isComplete && <img src={prepCheck} alt="" />}
                      </span>
                      <span className="match-details__task-copy">
                        <span
                          className={
                            isComplete
                              ? 'match-details__task-title is-complete'
                              : 'match-details__task-title'
                          }
                        >
                          {task.title}
                        </span>
                        <span
                          className="match-details__task-description"
                          id={`${taskId}-description`}
                        >
                          {task.description}
                        </span>
                        <span
                          className="match-details__task-hint"
                          id={`${taskId}-hint`}
                        >
                          {task.hint}
                        </span>
                      </span>
                    </label>
                    {task.url && (
                      <a
                        className="match-details__task-link"
                        href={task.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {task.linkLabel}
                      </a>
                    )}
                  </div>
                )
              })}
            </div>
          </section>

          <section
            className="match-details__questions"
            aria-labelledby="match-details-questions-heading"
          >
            <h2 id="match-details-questions-heading">
              Questions to be ready for
            </h2>
            <p className="match-details__questions-note">
              General prep prompts; not generated from company match data.
            </p>
            <ol>
              {prepQuestions.map((question, index) => (
                <li key={question}>
                  <span
                    className="match-details__question-number"
                    aria-hidden="true"
                  >
                    <img src={questionNumber} alt="" />
                    <span>{index + 1}</span>
                  </span>
                  <span>{question}</span>
                </li>
              ))}
            </ol>
          </section>

          <section
            className="match-details__skills"
            aria-label="Personalized skill match"
          >
            <div>
              <h2>Matched skills</h2>
              <ul className="match-details__association-list">
                {matchedSkills.length > 0 ? (
                  matchedSkills.map((skill, index) => (
                    <li
                      className="match-details__association-badge"
                      key={`${skill}-${index}`}
                    >
                      {skill}
                    </li>
                  ))
                ) : (
                  <li className="match-details__skill-empty">
                    {skillFactor?.earned === null || !skillFactor
                      ? 'Curated skill data is unavailable.'
                      : 'No matched skills were identified.'}
                  </li>
                )}
              </ul>
            </div>
            <div>
              <h2>Missing skills / to develop</h2>
              <ul className="match-details__association-list">
                {missingSkills.length > 0 ? (
                  missingSkills.map((skill, index) => (
                    <li
                      className="match-details__association-badge is-future"
                      key={`${skill}-${index}`}
                    >
                      {skill}
                    </li>
                  ))
                ) : (
                  <li className="match-details__skill-empty">
                    {skillFactor?.earned === null || !skillFactor
                      ? 'Skill gaps cannot be assessed without curated skill data.'
                      : 'No skill gaps were identified among the curated matching associations.'}
                  </li>
                )}
              </ul>
            </div>
          </section>
        </aside>
      </div>
    </main>
  )
}

export default MatchDetails
