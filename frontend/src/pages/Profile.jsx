import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  fetchStudentProfile,
  saveStudentProfile,
} from '../api/studentProfiles.js'
import { fetchMatchingProfile } from '../api/matchingProfiles.js'
import { MatchingProfilePanel } from './MatchingProfile.jsx'
import { StudentProfilePanel } from './StudentProfile.jsx'
import './Profile.css'

const LEGACY_STUDENT_PROFILE_KEY = 'cci-career-navigator-student-profile'

const initialLoadState = {
  status: 'loading',
  profile: null,
  error: '',
}

function isCompleteStudentProfile(profile) {
  return (
    typeof profile?.fullName === 'string' &&
    profile.fullName.trim().length > 0 &&
    typeof profile.year === 'string' &&
    profile.year.trim().length > 0 &&
    typeof profile.concentration === 'string' &&
    profile.concentration.trim().length > 0
  )
}

function readLegacyStudentProfile() {
  try {
    const stored = window.localStorage.getItem(LEGACY_STUDENT_PROFILE_KEY)
    if (!stored) {
      return { profile: null, error: '' }
    }

    const profile = JSON.parse(stored)
    if (
      profile === null ||
      typeof profile !== 'object' ||
      typeof profile.fullName !== 'string' ||
      typeof profile.email !== 'string' ||
      typeof profile.year !== 'string' ||
      typeof profile.concentration !== 'string' ||
      typeof profile.linkedIn !== 'string' ||
      typeof profile.aboutMe !== 'string'
    ) {
      return {
        profile: null,
        error: 'Your saved browser profile could not be read.',
      }
    }

    return {
      profile: {
        fullName: profile.fullName,
        email: profile.email,
        year: profile.year,
        concentration: profile.concentration,
        linkedIn: profile.linkedIn,
        aboutMe: profile.aboutMe,
      },
      error: '',
    }
  } catch {
    return {
      profile: null,
      error: 'Your saved browser profile could not be read.',
    }
  }
}


async function loadStudentProfile(signal) {
  const legacy = readLegacyStudentProfile()

  function removeLegacyProfile() {
    try {
      window.localStorage.removeItem(LEGACY_STUDENT_PROFILE_KEY)
    } catch {
      // Storage may be unavailable, so cleanup should not interrupt profile loading.
    }
  }

  try {
    const profile = await fetchStudentProfile({ signal })

    if (isCompleteStudentProfile(profile)) {
      removeLegacyProfile()
      return { status: 'loaded', profile, error: '' }
    }

    if (legacy.error) {
      return {
        status: 'error',
        profile,
        error: legacy.error,
      }
    }

    if (!legacy.profile) {
      return { status: 'loaded', profile, error: '' }
    }

    try {
      const savedProfile = await saveStudentProfile(legacy.profile)
      removeLegacyProfile()
      return { status: 'loaded', profile: savedProfile, error: '' }
    } catch (error) {
      return {
        status: 'error',
        profile: legacy.profile,
        error:
          error instanceof Error
            ? `Your browser profile is available, but could not be synced: ${error.message}`
            : 'Your browser profile is available, but could not be synced.',
      }
    }
  } catch (error) {
    if (legacy.profile) {
      return {
        status: 'error',
        profile: legacy.profile,
        error:
          error instanceof Error
            ? `Your browser profile is available, but could not be loaded from the server: ${error.message}`
            : 'Your browser profile is available, but could not be loaded from the server.',
      }
    }

    throw error
  }
}

function getMatchingStatus(loadState) {
  if (loadState.status === 'loading') {
    return 'Checking'
  }
  if (loadState.status === 'error') {
    return 'Unavailable'
  }
  return loadState.profile ? 'Complete' : 'Not started'
}

function Profile() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const activeTab = tabParam === 'matching' ? 'matching' : 'personal'
  const [studentLoadState, setStudentLoadState] = useState(initialLoadState)
  const [matchingLoadState, setMatchingLoadState] = useState(initialLoadState)
  const [studentRetryCount, setStudentRetryCount] = useState(0)
  const [matchingRetryCount, setMatchingRetryCount] = useState(0)
  const tabRefs = useRef([])
  const matchingStatus = getMatchingStatus(matchingLoadState)
  const studentProfile = studentLoadState.profile
  const summaryName = studentProfile?.fullName?.trim() || 'Student Profile'
  const summaryDetails = [
    studentProfile?.year,
    studentProfile?.concentration,
    studentProfile?.email,
  ]
    .filter((value) => typeof value === 'string' && value.trim())
    .join(' · ')

  useEffect(() => {
    if (searchParams.has('tab') && tabParam !== 'matching') {
      const normalizedParams = new URLSearchParams(searchParams)
      normalizedParams.delete('tab')
      setSearchParams(normalizedParams, { replace: true })
    }
  }, [searchParams, setSearchParams, tabParam])

  useEffect(() => {
    let active = true
    const controller = new AbortController()

    loadStudentProfile(controller.signal)
      .then((loadState) => {
        if (active) {
          setStudentLoadState(loadState)
        }
      })
      .catch((error) => {
        if (active && error?.name !== 'AbortError') {
          setStudentLoadState({
            status: 'error',
            profile: null,
            error:
              error instanceof Error
                ? error.message
                : 'Your personal profile could not be loaded.',
          })
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [studentRetryCount])

  useEffect(() => {
    let active = true
    const controller = new AbortController()

    fetchMatchingProfile({ signal: controller.signal })
      .then((profile) => {
        if (active) {
          setMatchingLoadState({ status: 'loaded', profile, error: '' })
        }
      })
      .catch((error) => {
        if (active && error?.name !== 'AbortError') {
          setMatchingLoadState({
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
  }, [matchingRetryCount])

  function selectTab(tab) {
    const nextParams = new URLSearchParams(searchParams)
    if (tab === 'matching') {
      nextParams.set('tab', 'matching')
    } else {
      nextParams.delete('tab')
    }
    setSearchParams(nextParams, { replace: true })
  }

  function handleTabKeyDown(event, currentIndex) {
    let nextIndex
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % 2
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex + 1) % 2
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = 1
    } else {
      return
    }

    event.preventDefault()
    const tab = nextIndex === 0 ? 'personal' : 'matching'
    selectTab(tab)
    tabRefs.current[nextIndex]?.focus()
  }

  function retryStudentProfile() {
    setStudentLoadState(initialLoadState)
    setStudentRetryCount((count) => count + 1)
  }

  function retryMatchingProfile() {
    setMatchingLoadState(initialLoadState)
    setMatchingRetryCount((count) => count + 1)
  }

  return (
    <main className="profile-page">
      <header className="profile-page__header">
        <h1>My Profile</h1>
        <p>
          Keep your personal details and career-matching information together
          to support personalized recommendations.
        </p>
      </header>

      <section className="profile-summary" aria-label="Student summary">
        <div className="profile-summary__identity">
          <span className="profile-summary__icon" aria-hidden="true">
            👤
          </span>
          <div>
            <h2>{summaryName}</h2>
            <p>
              {studentLoadState.status === 'loading'
                ? 'Loading student details...'
                : summaryDetails || 'Complete your personal profile to add details.'}
            </p>
          </div>
        </div>
        <span
          className={`profile-summary__status profile-summary__status--${matchingStatus.toLowerCase().replace(' ', '-')}`}
          aria-label={`Matching profile status: ${matchingStatus}`}
        >
          Matching profile: {matchingStatus}
        </span>
      </section>

      <div
        className="profile-page__tabs"
        role="tablist"
        aria-label="Profile sections"
      >
        <button
          ref={(element) => {
            tabRefs.current[0] = element
          }}
          id="personal-profile-tab"
          className="profile-page__tab"
          type="button"
          role="tab"
          aria-selected={activeTab === 'personal'}
          aria-controls="personal-profile-panel"
          tabIndex={activeTab === 'personal' ? 0 : -1}
          onClick={() => selectTab('personal')}
          onKeyDown={(event) => handleTabKeyDown(event, 0)}
        >
          Personal Profile
        </button>
        <button
          ref={(element) => {
            tabRefs.current[1] = element
          }}
          id="matching-profile-tab"
          className="profile-page__tab"
          type="button"
          role="tab"
          aria-selected={activeTab === 'matching'}
          aria-controls="matching-profile-panel"
          tabIndex={activeTab === 'matching' ? 0 : -1}
          onClick={() => selectTab('matching')}
          onKeyDown={(event) => handleTabKeyDown(event, 1)}
        >
          Matching Profile{' '}
          <span className="profile-page__tab-status">{matchingStatus}</span>
        </button>
      </div>

      <section
        id="personal-profile-panel"
        className="profile-page__panel"
        role="tabpanel"
        aria-labelledby="personal-profile-tab"
        hidden={activeTab !== 'personal'}
        tabIndex={0}
      >
        <StudentProfilePanel
          {...studentLoadState}
          onRetry={retryStudentProfile}
          onSaved={(profile) => {
            setStudentLoadState({ status: 'loaded', profile, error: '' })
          }}
        />
      </section>

      <section
        id="matching-profile-panel"
        className="profile-page__panel"
        role="tabpanel"
        aria-labelledby="matching-profile-tab"
        hidden={activeTab !== 'matching'}
        tabIndex={0}
      >
        <div className="profile-page__matching-actions">
          <p>
            {matchingStatus === 'Complete'
              ? 'Your matching profile is ready for personalized recommendations.'
              : 'Complete this questionnaire to get personalized recommendations.'}
          </p>
          <Link to="/recommendations">View Recommendations</Link>
        </div>
        <MatchingProfilePanel
          loadState={matchingLoadState}
          onRetry={retryMatchingProfile}
          onSaved={(profile) => {
            setMatchingLoadState({ status: 'loaded', profile, error: '' })
          }}
          embedded
        />
      </section>
    </main>
  )
}

export default Profile
