function getStringList(value) {
  if (!Array.isArray(value)) return []

  const seen = new Set()
  return value
    .filter((item) => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => {
      if (!item) return false

      const normalized = item.toLowerCase()
      if (seen.has(normalized)) return false
      seen.add(normalized)
      return true
    })
}

function getFactor(recommendation, name) {
  return Array.isArray(recommendation?.factors)
    ? recommendation.factors.find((factor) => factor?.name === name)
    : null
}

function encodeIdentity(value) {
  return encodeURIComponent(value.toLowerCase())
}

function getRoleIdentity(recommendation) {
  return (
    recommendation?.roleId ||
    recommendation?.id ||
    recommendation?.slug ||
    recommendation?.roleTitle ||
    recommendation?.title ||
    'role'
  )
}

function getRoleTitle(recommendation) {
  return recommendation?.roleTitle || recommendation?.title || 'this role'
}

function createTask(id, title, description, url = null, linkLabel = null) {
  return {
    id,
    title,
    description,
    hint: 'Suggested preparation activity',
    ...(url ? { url, linkLabel } : {}),
  }
}

function addSourceTasks(tasks, recommendation, roleIdentity) {
  const sources = [
    {
      type: 'employer-careers',
      url: recommendation?.companyCareersUrl,
      title: 'Review the employer careers page',
      description:
        'Check the employer careers page for current role information and application details.',
      linkLabel: 'Employer careers page',
    },
    {
      type: 'role-source',
      url: recommendation?.sourceUrl,
      title: 'Review the role source',
      description:
        'Review the available role source and note any details you want to clarify.',
      linkLabel: 'Role source',
    },
    {
      type: 'company-source',
      url: recommendation?.companySourceUrl,
      title: 'Review the company source',
      description:
        'Use this source to learn more about the company and note questions for your conversation.',
      linkLabel: 'Company source',
    },
  ]
  const seenUrls = new Set()

  for (const source of sources) {
    if (typeof source.url !== 'string' || source.url.trim().length === 0) {
      continue
    }

    const url = source.url.trim()
    if (seenUrls.has(url)) continue
    seenUrls.add(url)
    tasks.push(
      createTask(
        `source:${source.type}:${roleIdentity}`,
        source.title,
        source.description,
        url,
        source.linkLabel,
      ),
    )
  }
}

export function generatePreparationTasks(recommendation, profile = {}) {
  const roleIdentity = getRoleIdentity(recommendation)
  const roleTitle = getRoleTitle(recommendation)
  const tasks = []
  const missingSkills = getStringList(recommendation?.missingSkills)
  const missingCoursework = getStringList(recommendation?.missingCoursework)

  if (missingSkills.length > 0) {
    const stableSkills = missingSkills
      .map((skill) => skill.toLowerCase())
      .sort()
    tasks.push(
      createTask(
        `skills:${encodeIdentity(JSON.stringify(stableSkills))}`,
        'Practice the listed skill areas',
        `Choose a small project or exercise to practice these curated matching associations: ${missingSkills.join(', ')}.`,
      ),
    )
  }

  if (missingCoursework.length > 0) {
    const stableCoursework = missingCoursework
      .map((course) => course.toLowerCase())
      .sort()
    tasks.push(
      createTask(
        `coursework:${encodeIdentity(JSON.stringify(stableCoursework))}`,
        'Review the suggested coursework topics',
        `Refresh topics from these curated matching associations: ${missingCoursework.join(', ')}.`,
      ),
    )
  }

  const experienceFactor = getFactor(recommendation, 'experience')
  const hasExperienceGap = Boolean(
    experienceFactor &&
    Number.isFinite(experienceFactor.earned) &&
    Number.isFinite(experienceFactor.weight) &&
    experienceFactor.earned < experienceFactor.weight,
  )
  if (hasExperienceGap) {
    tasks.push(
      createTask(
        `experience:${roleIdentity}`,
        'Build experience relevant to the role',
        `Identify a project or structured opportunity where you can practice work related to ${roleTitle}, then prepare a concise example of what you learned.`,
      ),
    )
  }

  const careerInterestFactor = getFactor(recommendation, 'careerInterest')
  const careerInterest =
    typeof profile?.careerInterest === 'string'
      ? profile.careerInterest.trim()
      : ''
  if (careerInterestFactor?.earned > 0 && careerInterest) {
    tasks.push(
      createTask(
        `career-interest:${roleIdentity}:${encodeIdentity(careerInterest)}`,
        'Connect your career interest to the role',
        `Consider how your interest in ${careerInterest} connects to ${roleTitle} and what you would like to learn or contribute.`,
      ),
    )
  }

  if (
    missingSkills.length === 0 &&
    missingCoursework.length === 0 &&
    !hasExperienceGap
  ) {
    tasks.push(
      createTask(
        `general:example:${roleIdentity}`,
        'Prepare one relevant example',
        `Choose a project, course, or work example related to ${roleTitle} and note your contribution and what you learned.`,
      ),
      createTask(
        `general:questions:${roleIdentity}`,
        'Prepare questions about the role',
        "Write down questions about the role's work, team, or learning opportunities.",
      ),
    )
  }

  addSourceTasks(tasks, recommendation, roleIdentity)
  return tasks
}
