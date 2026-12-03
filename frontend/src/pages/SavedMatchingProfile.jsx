import { Link } from 'react-router'
import './SavedMatchingProfile.css'

function formatUpdatedAt(value) {
  const updatedAt = new Date(value)

  if (Number.isNaN(updatedAt.getTime())) {
    return 'Timestamp unavailable'
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(updatedAt)
}

function ProfileValue({ label, children }) {
  return (
    <div className="saved-profile__value">
      <h3>{label}</h3>
      <p>{children}</p>
    </div>
  )
}

function SavedMatchingProfile({
  profile,
  onEdit,
  successMessage,
  embedded = false,
  showRecommendations = true,
}) {
  return (
    <section
      className={`saved-profile${embedded ? ' saved-profile--embedded' : ''}`}
    >
      <header className="saved-profile__intro">
        <h2>My Saved Matching Profile</h2>
        <p>Review the questionnaire answers saved to your profile.</p>
      </header>

      {successMessage && (
        <p className="saved-profile__success" role="status">
          {successMessage}
        </p>
      )}

      <section className="saved-profile__card" aria-labelledby="profile-overview">
        <div className="saved-profile__card-heading">
          <div>
            <h2 id="profile-overview">Profile Overview</h2>
            <p>Last saved {formatUpdatedAt(profile.updatedAt)}</p>
          </div>
        </div>

        <div className="saved-profile__grid">
          <ProfileValue label="Career interests">
            {profile.careerInterest || 'Not provided'}
          </ProfileValue>
          <ProfileValue label="Key skills">
            {profile.skills.length > 0 ? (
              <span className="saved-profile__skills" aria-label="Profile skills">
                {profile.skills.map((skill) => (
                  <span className="saved-profile__skill" key={skill}>
                    {skill}
                  </span>
                ))}
              </span>
            ) : (
              'No skills selected'
            )}
          </ProfileValue>
          <ProfileValue label="Relevant coursework">
            {profile.coursework.length > 0
              ? profile.coursework.join(', ')
              : 'No coursework selected'}
          </ProfileValue>
          <ProfileValue label="Experience level">
            {profile.experienceLevel || 'Not provided'}
          </ProfileValue>
          <ProfileValue label="Work preferences">
            Not collected in the current questionnaire
          </ProfileValue>
        </div>

        <div className="saved-profile__actions">
          <button type="button" onClick={onEdit}>
            Edit My Profile
          </button>
          {showRecommendations && (
            <Link to="/recommendations">View Recommendations</Link>
          )}
        </div>
      </section>
    </section>
  )
}

export default SavedMatchingProfile
