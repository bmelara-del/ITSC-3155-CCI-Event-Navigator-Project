import { useEffect, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router'
import scoreRing from '../assets/figma/match-score-ring.svg'
import scoreRingInner from '../assets/figma/match-score-ring-inner.svg'
import comparisonRowDivider from '../assets/figma/match-comparison-row-divider.svg'
import comparisonColumnDivider from '../assets/figma/match-comparison-column-divider.svg'
import prepCheck from '../assets/figma/match-prep-check.svg'
import questionNumber from '../assets/figma/match-question-number.svg'
import { fetchCompanyBySlug } from '../api/companies.js'
import { fetchMatchingProfile } from '../api/matchingProfiles.js'
import { fetchRecommendations } from '../api/recommendations.js'
import './MatchDetails.css'

const INITIAL_COMPLETED_TASKS = [true, true, false, false]

const FACTOR_LABELS = {
  skills: 'Skills alignment',
  careerInterest: 'Career interest',
  coursework: 'Coursework',
  experience: 'Experience',
}

const DEFAULT_QUESTIONS = [
  'Tell us about a project where you used your skills to solve a problem.',
  'How would you explain a technical result to someone outside your field?',
  'Describe a time you worked with others to solve a challenge.',
  'What do you hope to learn in this role?',
]

function getSavedCompletedTasks(storageKey, legacyStorageKey) {
  try {
    const savedTasks =
      localStorage.getItem(storageKey) ??
      (legacyStorageKey ? localStorage.getItem(legacyStorageKey) : null)
    return parseCompletedTasks(savedTasks) ?? INITIAL_COMPLETED_TASKS
  } catch {
    // Continue using the default checklist if saved data is unavailable.
  }

  return INITIAL_COMPLETED_TASKS
}

function parseCompletedTasks(savedTasks) {
  if (!savedTasks) return null

  try {
    const parsedTasks = JSON.parse(savedTasks)
    return Array.isArray(parsedTasks) &&
      parsedTasks.length === INITIAL_COMPLETED_TASKS.length &&
      parsedTasks.every((task) => typeof task === 'boolean')
      ? parsedTasks
      : null
  } catch {
    return null
  }
}

function isRecommendation(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    (typeof value.slug === 'string' ||
      typeof value.id === 'string' ||
      typeof value.companyId === 'string') &&
    typeof value.name === 'string'
  )
}

function getCompanySlug(value) {
  return value?.slug || value?.id || value?.companyId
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
    throw new Error('The selected role was not found for this company.')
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
  const earnedPercent =
    factor.earned === null || factor.weight === 0
      ? 0
      : (factor.earned / factor.weight) * 100

  return (
    <div className="match-details__metric">
      <div className="match-details__metric-heading">
        <h3>{FACTOR_LABELS[factor.name] ?? factor.name}</h3>
        <span>
          {factor.earned === null
            ? 'Unknown'
            : `${factor.earned} / ${factor.weight}`}
        </span>
      </div>
      <div className="match-details__metric-track" aria-hidden="true">
        <span style={{ width: `${earnedPercent}%` }} />
      </div>
      <p>{factor.detail}</p>
    </div>
  )
}

function MatchDetails({ recommendation: providedRecommendation } = {}) {
  const { companySlug } = useParams()
  const { state } = useLocation()
  const [searchParams] = useSearchParams()
  const requestedRoleId = searchParams.get('roleId')
  const routeRecommendation = isRecommendation(state?.recommendation)
    ? state.recommendation
    : null
  const providedMatch =
    isRecommendation(providedRecommendation) &&
    getCompanySlug(providedRecommendation) === companySlug
      ? providedRecommendation
      : null
  const routeMatch =
    routeRecommendation &&
    getCompanySlug(routeRecommendation) === companySlug
      ? routeRecommendation
      : null
  const selectedRecommendation = providedMatch || routeMatch
  const preferredRoleId =
    selectedRecommendation?.roleId || requestedRoleId
  const preferredRoleName =
    selectedRecommendation?.roleTitle ||
    selectedRecommendation?.role?.title ||
    getStringList(selectedRecommendation?.roles)[0]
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
    preparationKey: null,
    completedTasks: INITIAL_COMPLETED_TASKS,
  })
  const apiStatus =
    apiState.slug === companySlug ? apiState.status : 'loading'
  const matchingProfile = matchingProfileState.profile ?? {}
  const currentMatch =
    recommendationsState.status === 'loaded'
      ? recommendationsState.recommendations.find(
          (item) =>
            item.companySlug === companySlug &&
            (preferredRoleId
              ? item.roleId === preferredRoleId
              : preferredRoleName
                ? item.title === preferredRoleName
                : true),
        )
      : null
  let recommendation = null
  let recommendationBuildError = null

  if (
    apiStatus === 'loaded' &&
    apiState.company &&
    recommendationsState.status !== 'loading'
  ) {
    try {
      recommendation = getApiRecommendation(
        apiState.company,
        preferredRoleName,
        preferredRoleId,
        currentMatch,
      )
    } catch (error) {
      recommendationBuildError = error
    }
  }

  const loadStatus =
    apiStatus === 'error' || recommendationBuildError
      ? 'error'
      : apiStatus === 'not-found'
        ? 'not-found'
        : apiStatus !== 'loaded' || recommendationsState.status === 'loading'
          ? 'loading'
          : 'loaded'
  const preparationRoleId =
    recommendation?.roleId || preferredRoleId || recommendation?.id
  const preparationStorageKey =
    matchingProfile.profileId && preparationRoleId
      ? `match-prep-${matchingProfile.profileId}-${preparationRoleId}`
      : null
  const legacyPreparationKey = recommendation
    ? `match-prep-${recommendation.id}`
    : null
  const taskContextKey =
    preparationStorageKey ||
    (recommendation ? `session-${preparationRoleId}` : null)
  const completedTasks =
    taskState.preparationKey === taskContextKey
      ? taskState.completedTasks
      : preparationStorageKey
        ? getSavedCompletedTasks(
            preparationStorageKey,
            legacyPreparationKey,
          )
        : INITIAL_COMPLETED_TASKS

  useEffect(() => {
    if (
      !preparationStorageKey ||
      taskState.preparationKey !== preparationStorageKey
    ) {
      return
    }

    try {
      localStorage.setItem(
        preparationStorageKey,
        JSON.stringify(taskState.completedTasks),
      )
    } catch {
      // Checklist progress will remain available for the current session.
    }
  }, [preparationStorageKey, taskState])

  useEffect(() => {
    if (!preparationStorageKey || !legacyPreparationKey) return

    try {
      if (localStorage.getItem(preparationStorageKey) === null) {
        const legacyTasks = localStorage.getItem(legacyPreparationKey)
        if (parseCompletedTasks(legacyTasks)) {
          localStorage.setItem(preparationStorageKey, legacyTasks)
          localStorage.removeItem(legacyPreparationKey)
        }
      }
    } catch {
      // Checklist progress remains available under its legacy key.
    }
  }, [preparationStorageKey, legacyPreparationKey])

  useEffect(() => {
    let active = true

    fetchCompanyBySlug(companySlug)
      .then((company) => {
        if (active) {
          setApiState({
            slug: companySlug,
            status: company ? 'loaded' : 'not-found',
            company,
          })
        }
      })
      .catch(() => {
        if (active) {
          setApiState({
            slug: companySlug,
            status: 'error',
            company: null,
          })
        }
      })

    return () => {
      active = false
    }
  }, [
    companySlug,
    preferredRoleId,
    preferredRoleName,
    retryCount,
  ])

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

    fetchRecommendations({ signal: controller.signal })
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
  }, [recommendationsRetryCount])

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
                ? 'Company details are unavailable'
                : 'Company not found'}
          </h1>
          <p>
            {isLoading
              ? 'Looking up this company in the company directory.'
              : hasError
                ? 'We could not reach the company service. Check that the backend is running, then try again.'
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
                setRetryCount((count) => count + 1)
              }}
            >
              Try again
            </button>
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
  const profileSkills = getStringList(matchingProfile.skills)
  const roleSkills = getStringList(
    recommendation.skillsToBuild ?? recommendation.skills,
  )
  const coursework = getStringList(matchingProfile.coursework)
  const roleCoursework = getStringList(recommendation.coursework)
  const roleCareerInterests = getStringList(recommendation.careerInterests)
  const questions = getStringList(
    recommendation.questionsToBeReadyFor,
  )
  const prepQuestions =
    questions.length > 0 ? questions : DEFAULT_QUESTIONS
  const roleTitlePhrase = roleTitle.toLowerCase()
  const companyInitial = companyName.trim().charAt(0).toUpperCase() || 'C'
  const tasks = [
    {
      title: 'Review your match summary',
      description:
        'Read through the company and role details and note the information that matters most to you.',
      hint: 'Done when you check it off',
    },
    {
      title: `Research ${companyName}`,
      description:
        'Skim the company mission, recent projects, and team page. Write down one thing that excites you.',
      hint: 'Suggested prep task',
    },
    {
      title: 'Tailor your resume for this role',
      description: `Highlight relevant skills and projects for ${roleTitlePhrase}.`,
      hint: 'Suggested prep task',
    },
    {
      title: 'Practice your top interview questions',
      description:
        'Review the prompts below and prepare examples from your experience.',
      hint: 'Suggested prep task',
    },
  ]
  const completedCount = completedTasks.filter(Boolean).length
  const comparisons = [
    {
      student: `Career interest: ${matchingProfile.careerInterest || 'Not provided'}`,
      company: [
        `Industry: ${recommendation.industry || 'Not provided'}`,
        `Career interests: ${roleCareerInterests.join(', ') || 'Not available'}`,
      ].join(' · '),
    },
    {
      student: `Skills selected: ${profileSkills.join(', ') || 'None selected'}`,
      company:       `Curated matching skills: ${getStringList(recommendation.skills).join(', ') || 'Not available'}`,
    },
    {
      student: `Coursework: ${coursework.join(', ') || 'None selected'}`,
      company: [
        `Related coursework: ${roleCoursework.join(', ') || 'Not available'}`,
        `Minimum experience: ${recommendation.minimumExperienceLevel || 'Unknown'}`,
      ].join(' · '),
    },
  ]

  function toggleTask(index) {
    setTaskState((currentState) => {
      const currentTasks =
        currentState.preparationKey === taskContextKey
          ? currentState.completedTasks
          : completedTasks

      return {
        preparationKey: taskContextKey,
        completedTasks: currentTasks.map((isComplete, taskIndex) =>
          taskIndex === index ? !isComplete : isComplete,
        ),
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
              <h2 id="match-details-why-heading">Why you matched</h2>
              <p>
                {score === null
                  ? 'A personalized score is unavailable because no matching factors could be scored.'
                  : `Provisional career relevance score based on ${coveragePercent ?? 0}% of the matching-factor weights.`}
              </p>
              <p className="match-details__prototype-note">
                {recommendation.note ||
                  'A relevance estimate is not a hiring probability.'}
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
            className="match-details__comparison"
            aria-label="Your profile compared with curated role associations"
          >
            <table>
              <thead>
                <tr>
                  <th scope="col">Your profile</th>
                  <th scope="col">Curated role associations</th>
                </tr>
              </thead>
              <tbody>
                {comparisons.map(({ student, company }) => (
                  <tr key={student}>
                    <td>{student}</td>
                    <td>{company}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <img
              className="match-details__comparison-row-divider"
              src={comparisonRowDivider}
              alt=""
              aria-hidden="true"
            />
            <span
              className="match-details__comparison-column-divider"
              aria-hidden="true"
            >
              <img src={comparisonColumnDivider} alt="" />
            </span>
          </section>
        </div>

        <aside className="match-details__secondary">
          <header className="match-details__prep-heading">
            <h2>Your prep plan</h2>
            <p>Steps to take before your intro call</p>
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
                  width: `${(completedCount / tasks.length) * 100}%`,
                }}
              />
            </div>
            <div className="match-details__task-list">
              {tasks.map((task, index) => {
                const taskId = `prep-${recommendation.id}-${index}`
                const isComplete = completedTasks[index]

                return (
                  <div className="match-details__task" key={task.title}>
                    <input
                      id={taskId}
                      type="checkbox"
                      checked={isComplete}
                      onChange={() => toggleTask(index)}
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
            aria-label="Skills to prepare"
          >
            <div>
              <h2>Skills you already have</h2>
              <ul>
                {profileSkills.length > 0 ? (
                  profileSkills.map((skill) => (
                    <li className="is-current" key={skill}>
                      {skill}
                    </li>
                  ))
                ) : (
                  <li className="match-details__skill-empty">
                    No skills selected
                  </li>
                )}
              </ul>
            </div>
            <div>
              <h2>Worth building before you apply</h2>
              <p className="match-details__skills-note">
                Role-listed skills; gaps are not calculated.
              </p>
              <ul>
                {roleSkills.length > 0 ? (
                  roleSkills.map((skill) => (
                    <li className="is-future" key={skill}>
                      {skill}
                    </li>
                  ))
                ) : (
                  <li className="match-details__skill-empty">
                    No role skills listed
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
