import { useEffect, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router'
import scoreRing from '../assets/figma/match-score-ring.svg'
import scoreRingInner from '../assets/figma/match-score-ring-inner.svg'
import prepCheck from '../assets/figma/match-prep-check.svg'
import questionNumber from '../assets/figma/match-question-number.svg'
import { fetchCompanyBySlug } from '../api/companies.js'
import { fetchMatchingProfile } from '../api/matchingProfiles.js'
import { fetchRecommendationById } from '../api/recommendations.js'
import { generatePreparationTasks } from '../utils/preparationTasks.js'
import './MatchDetails.css'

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
  if (!profileId) {
    return `match-prep-${recommendationId}`
  }

  return `match-prep-${encodeURIComponent(profileId)}-${encodeURIComponent(recommendationId)}`
}

function getSavedCompletedTasks(profileId, recommendationId, tasks) {
  const initialTasks = Object.fromEntries(
    tasks.map((task) => [task.id, false]),
  )

  try {
    const savedTasks = localStorage.getItem(
      getPreparationStorageKey(profileId, recommendationId),
    )
    if (savedTasks) {
      const parsedTasks = JSON.parse(savedTasks)

      if (
        parsedTasks !== null &&
        typeof parsedTasks === 'object' &&
        !Array.isArray(parsedTasks)
      ) {
        return Object.fromEntries(
          tasks.map((task) => [task.id, parsedTasks[task.id] === true]),
        )
      }
    }
  } catch {
    return initialTasks
  }

  return initialTasks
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
  selectedMatch,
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
    companyCareersUrl: company.careersUrl,
    companySourceUrl: company.sourceUrl,
    companySourceType: company.sourceType,
    companyVerificationStatus: company.verificationStatus,
    companyLastVerifiedAt: company.lastVerifiedAt,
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
    sourceUrl: primaryRole.sourceUrl,
    sourceType: primaryRole.sourceType,
    sourcePage: primaryRole.sourcePage,
    externalJobId: primaryRole.externalJobId,
    verificationStatus: primaryRole.verificationStatus,
    lastVerifiedAt: primaryRole.lastVerifiedAt,
    postingStatus: primaryRole.postingStatus,
    matchingMode: primaryRole.matchingMode,
    matchingDataNote: primaryRole.matchingDataNote,
    skills: getRecordNames(primaryRole.skills, 'name'),
    coursework: getRecordNames(primaryRole.coursework, 'name'),
    careerInterests: getRecordNames(primaryRole.careerInterests, 'label'),
    score: selectedMatch?.score ?? null,
    coveragePercent: selectedMatch?.coveragePercent ?? null,
    factors: selectedMatch?.factors ?? [],
    matchedSkills: selectedMatch?.matchedSkills ?? [],
    missingSkills: selectedMatch?.missingSkills ?? [],
    matchedCoursework: selectedMatch?.matchedCoursework ?? null,
    missingCoursework: selectedMatch?.missingCoursework ?? [],
    note: selectedMatch?.note ?? null,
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

function MatchDetails({
  matchingProfile: providedMatchingProfile,
} = {}) {
  const { companySlug } = useParams()
  const { state } = useLocation()
  const [searchParams] = useSearchParams()
  const requestedRoleId = searchParams.get('roleId')
  const providedProfile = providedMatchingProfile ?? state?.matchingProfile ?? null
  const stateRecommendation = isRecommendation(state?.recommendation)
    ? state.recommendation
    : null
  const effectiveRoleId =
    requestedRoleId ||
    (getCompanySlug(stateRecommendation) === companySlug
      ? stateRecommendation?.roleId
      : null)
  const [apiState, setApiState] = useState({
    slug: null,
    status: 'loading',
    recommendation: null,
    profile: providedProfile,
  })
  const matchingProfile = apiState.profile ?? {}
  const profileId = getProfileId(matchingProfile)
  const [retryCount, setRetryCount] = useState(0)
  const [taskState, setTaskState] = useState({
    recommendationId: null,
    profileId: null,
    completedTasks: {},
  })
  const apiStatus =
    apiState.slug === companySlug ? apiState.status : 'loading'
  const recommendation =
    apiStatus === 'loaded' ? apiState.recommendation : null
  const loadStatus = apiStatus
  const prepKey = recommendation
    ? recommendation.roleId || recommendation.id
    : null
  const prepStorageKey = prepKey
    ? getPreparationStorageKey(profileId, prepKey)
    : null
  const completedTasks =
    taskState.recommendationId === prepKey && taskState.profileId === profileId
      ? taskState.completedTasks
      : {}

  useEffect(() => {
    if (
      !prepKey ||
      !prepStorageKey ||
      taskState.recommendationId !== prepKey ||
      taskState.profileId !== profileId
    ) {
      return
    }

    try {
      localStorage.setItem(prepStorageKey, JSON.stringify(taskState.completedTasks))
    } catch {
      // Checklist progress will remain available for the current session.
    }
  }, [prepKey, prepStorageKey, profileId, taskState])

  useEffect(() => {
    const controller = new AbortController()

    async function loadDetails() {
      if (!effectiveRoleId) {
        try {
          const company = await fetchCompanyBySlug(companySlug, {
            signal: controller.signal,
          })
          if (controller.signal.aborted) return
          if (!company) {
            setApiState({
              slug: companySlug,
              status: 'not-found',
              recommendation: null,
              profile: providedMatchingProfile ?? state?.matchingProfile ?? null,
            })
            return
          }
          const nextRecommendation = getApiRecommendation(
            company,
            null,
            null,
            null,
          )
          const nextProfile =
            providedMatchingProfile ?? state?.matchingProfile ?? null
          const nextPrepKey = nextRecommendation
            ? nextRecommendation.roleId || nextRecommendation.id
            : null
          const nextTasks = nextRecommendation
            ? generatePreparationTasks(nextRecommendation, nextProfile ?? {})
            : []
          if (nextPrepKey) {
            const nextProfileId = getProfileId(nextProfile)
            setTaskState({
              recommendationId: nextPrepKey,
              profileId: nextProfileId,
              completedTasks: getSavedCompletedTasks(
                nextProfileId,
                nextPrepKey,
                nextTasks,
              ),
            })
          }
          setApiState({
            slug: companySlug,
            status: nextRecommendation ? 'loaded' : 'role-not-found',
            recommendation: nextRecommendation,
            profile: providedMatchingProfile ?? state?.matchingProfile ?? null,
          })
        } catch (error) {
          if (controller.signal.aborted) return
          setApiState({
            slug: companySlug,
            status: 'error',
            recommendation: null,
            profile: providedMatchingProfile ?? state?.matchingProfile ?? null,
            error: error instanceof Error ? error.message : 'The match details could not be loaded.',
          })
        }
        return
      }

      try {
        const [company, profile, apiMatch] = await Promise.all([
          fetchCompanyBySlug(companySlug, { signal: controller.signal }),
          fetchMatchingProfile({ signal: controller.signal }),
          fetchRecommendationById({
            roleId: effectiveRoleId,
            companySlug,
            signal: controller.signal,
          }),
        ])

        if (controller.signal.aborted) return

        if (!profile) {
          setApiState({
            slug: companySlug,
            status: 'missing-profile',
            recommendation: null,
            profile: null,
          })
          return
        }

        const match = apiMatch

        if (!company) {
          setApiState({
            slug: companySlug,
            status: 'not-found',
            recommendation: null,
            profile,
          })
          return
        }

        if (!match) {
          setApiState({
            slug: companySlug,
            status: 'role-not-found',
            recommendation: null,
            profile,
          })
          return
        }

        const nextRecommendation = getApiRecommendation(
          company,
          match.title,
          match.roleId,
          match,
        )

        if (!nextRecommendation) {
          setApiState({
            slug: companySlug,
            status: 'role-not-found',
            recommendation: null,
            profile,
          })
          return
        }

        const nextPrepKey = nextRecommendation.roleId || nextRecommendation.id
        const nextTasks = generatePreparationTasks(nextRecommendation, profile)
        const nextProfileId = getProfileId(profile)
        setTaskState({
          recommendationId: nextPrepKey,
          profileId: nextProfileId,
          completedTasks: getSavedCompletedTasks(
            nextProfileId,
            nextPrepKey,
            nextTasks,
          ),
        })
        setApiState({
          slug: companySlug,
          status: 'loaded',
          recommendation: nextRecommendation,
          profile,
        })
      } catch (error) {
        if (controller.signal.aborted) return
        setApiState({
          slug: companySlug,
          status: 'error',
          recommendation: null,
          profile: providedMatchingProfile ?? state?.matchingProfile ?? null,
          error:
            error instanceof Error
              ? error.message
              : 'The match details could not be loaded.',
        })
      }
    }

    loadDetails()

    return () => controller.abort()
  }, [
    companySlug,
    requestedRoleId,
    effectiveRoleId,
    retryCount,
    providedMatchingProfile,
    state?.matchingProfile,
  ])

  if (!recommendation) {
    const isLoading = loadStatus === 'loading'
    const hasError = loadStatus === 'error'
    const isRoleNotFound = loadStatus === 'role-not-found'
    const isMissingProfile = loadStatus === 'missing-profile'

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
                : isMissingProfile
                  ? 'Complete your Matching Profile first'
                : isRoleNotFound
                  ? 'Role not found'
                  : 'Company not found'}
          </h1>
          <p>
            {isLoading
              ? 'Looking up this company in the company directory.'
              : hasError
                ? 'We could not reach the company service. Check that the backend is running, then try again.'
                : isMissingProfile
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
                  recommendation: null,
                  profile: providedMatchingProfile ?? state?.matchingProfile ?? null,
                })
                setRetryCount((count) => count + 1)
              }}
            >
              Try again
            </button>
          ) : isMissingProfile ? (
            <Link to="/matching-profile">Complete Matching Profile</Link>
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
  const tasks = generatePreparationTasks(recommendation, matchingProfile)
  const completedCount = tasks.filter((task) => completedTasks[task.id]).length
  function toggleTask(taskId) {
    setTaskState((currentState) => {
      const currentTasks =
        currentState.recommendationId === prepKey &&
        currentState.profileId === profileId
          ? currentState.completedTasks
          : {}

      return {
        recommendationId: prepKey,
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
                  width: `${(completedCount / tasks.length) * 100}%`,
                }}
              />
            </div>
            <div className="match-details__task-list">
              {tasks.map((task) => {
                const taskId = `prep-${prepKey}-${task.id}`
                const isComplete = completedTasks[task.id]

                return (
                  <div className="match-details__task" key={task.id}>
                    <input
                      id={taskId}
                      type="checkbox"
                      checked={isComplete}
                      onChange={() => toggleTask(task.id)}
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
