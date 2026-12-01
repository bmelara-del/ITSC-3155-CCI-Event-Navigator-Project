# Match Details and personalized match explanations

Issue #34 completes the role-specific Match Details experience. The backend
matching algorithm is the single source of truth for recommendation scores and
factor explanations. The frontend displays those results; it does not calculate
a second overall score.

## Role-specific navigation and data loading

Each Recommendations card links to:

```text
/recommendations/:companySlug/details?roleId=:roleId
```

Both identifiers are URL-encoded. The company slug identifies the company, and
the role ID distinguishes roles at that company. The URL is sufficient for
direct navigation and refresh; Match Details does not depend on React Router
navigation state to identify the role.

Match Details loads the matching profile, company details, and the existing
recommendations response. The frontend selects the recommendation whose
`roleId` and `companySlug` match the URL. There is no separate
role-recommendation endpoint. A missing profile, unknown company or role, and
request failure are shown as separate page states; request failures can be
retried.

## Recommendations API response

`GET /api/recommendations` returns:

```json
{
  "recommendations": [
    {
      "roleId": "role-id",
      "title": "Software Engineer Intern",
      "companyId": "company-id",
      "companyName": "Example Company",
      "companySlug": "example-company",
      "score": 82,
      "coveragePercent": 100,
      "factors": [
        {
          "name": "skills",
          "weight": 40,
          "earned": 32,
          "detail": "4 of 5 skills matched."
        },
        {
          "name": "careerInterest",
          "weight": 25,
          "earned": 25,
          "detail": "Role fits the chosen career interest."
        },
        {
          "name": "coursework",
          "weight": 20,
          "earned": 10,
          "detail": "1 of 2 courses matched."
        },
        {
          "name": "experience",
          "weight": 15,
          "earned": 15,
          "detail": "Meets the minimum experience level."
        }
      ],
      "matchedSkills": ["typescript", "python", "java", "git"],
      "missingSkills": ["sql"],
      "matchedCoursework": ["data structures"],
      "missingCoursework": ["databases"],
      "note": "Career relevance estimate, not a hiring probability or employer-confirmed requirements.",
      "companyCareersUrl": null,
      "companySourceUrl": null,
      "companySourceType": null,
      "companyVerificationStatus": "unverified",
      "companyLastVerifiedAt": null,
      "sourceUrl": null,
      "sourceType": null,
      "sourcePage": null,
      "externalJobId": null,
      "verificationStatus": "unverified",
      "lastVerifiedAt": null,
      "postingStatus": "unknown",
      "matchingMode": "provisional",
      "matchingDataNote": null
    }
  ]
}
```

The actual response contains all four factors. Each factor has a `name`,
`weight`, `earned` points (or `null` when unknown), and a human-readable
`detail`. Company and role identifiers, source URLs, verification timestamps,
posting status, matching mode, and any matching-data note are also returned.
When no matching profile exists, the endpoint responds with `404`.

The matcher in `backend/src/matching/scoreMatch.ts` computes the score and
explanation fields. `backend/src/services/recommendationService.ts` associates
those results with role and company records; the recommendations route returns
the list as JSON. Match Details uses those returned score, factor, matched-item,
missing-item, and metadata values alongside the company details response.

## Scoring and unknown data

The four scoring factors total 100 possible points:

| Factor | Weight | Scoring |
|---|---:|---|
| Technical skills | 40 | Share of the role's curated skill associations present in the profile, scaled to 40 points. |
| Career interest | 25 | 25 points when the role lists the profile's career interest; otherwise 0. |
| Coursework | 20 | Share of the role's curated coursework associations present in the profile, scaled to 20 points. |
| Experience | 15 | 15 points when the profile meets the minimum level, 7.5 when one level below, and 0 when two or more levels below. |

Names are normalized for matching (Unicode normalization, trimming, collapsing
whitespace, and case-insensitive comparison). List matching is exact after
normalization; it is not semantic or fuzzy matching. Results are ordered by
score descending, with role title as the tie-breaker.

An empty role association list is **unknown data**, not evidence that the
student satisfies every requirement. A null minimum experience level is also
unknown. For an unknown factor, the API returns `earned: null`, explains that
the factor is excluded, and does not include that weight in the score
denominator. Matched and missing arrays are empty when the relevant requirement
data is unavailable; an empty array must not be interpreted as a complete
match.

The overall score is the earned points divided by the maximum points for known
factors, expressed on a 0–100 scale and rounded to the nearest whole number.
`coveragePercent` is the share of the total factor weights represented by known
data. If all factors are unknown, `score` is `null` and coverage is 0%.
Match Details shows each factor's earned and maximum points, marks unknown
factors as unknown, and displays the returned coverage. It displays the
backend's overall score without recalculating it. This score measures profile
alignment; it is not the probability of being hired.

## Match explanations and verification

Match Details displays `matchedSkills`, `missingSkills`,
`matchedCoursework`, and `missingCoursework` from the recommendation response.
Missing items are suggestions to develop or review, not assertions that an
employer requires them. Career-interest and experience explanations use the
corresponding factor's returned `detail`, together with the profile interest
and role associations or experience levels. Unavailable data is labeled so it
is not presented as a satisfied requirement.

The UI also displays company and role verification status, posting status, and
provisional matching information. A provisional match or curated association
is not an employer-confirmed requirement. Catalog activity does not establish
that a job is currently open.

## Preparation tasks and progress

`frontend/src/utils/preparationTasks.js` deterministically generates suggested
activities from the recommendation:

- Missing skills produce a practice suggestion; missing coursework produces a
  review suggestion.
- An experience factor below its maximum produces a project or structured
  experience suggestion.
- A positive career-interest factor and available profile interest produce a
  reflection task connecting that interest to the role.
- When no skill, coursework, or experience gaps are identified, general
  example and question-preparation tasks are shown. They do not claim that
  unknown requirements are satisfied.
- Available employer-careers, role-source, and company-source URLs produce
  review tasks. Duplicate URLs are included only once.

Task IDs are deterministic and based on task type plus the relevant role or
gap identity. Skill and coursework gap identities are normalized and sorted,
so changing input order or capitalization does not change those task IDs.

Completed-task state is stored in this browser's `localStorage`, not on the
server. Keys are scoped by role ID and, when available, matching profile ID;
without a profile ID, the key is role-scoped. The stored value maps task IDs to
booleans. On load, only IDs for current tasks are restored, so removed tasks do
not count toward progress and new tasks start unchecked. Invalid JSON and
legacy index-based arrays are safely reset because their task identities cannot
be reliably recovered.

## Limitations

- Scores are profile-alignment estimates, not hiring probabilities, selection
  predictions, or statements of employer requirements.
- Matching associations and employer records may be provisional or
  unverified. A source URL or careers URL does not itself verify that a role is
  open or that its associations are employer-confirmed requirements.
- Skill, coursework, and career-interest matching uses curated associations
  and normalized exact matching; it does not infer related skills or courses.
- Preparation tasks are deterministic suggestions, not AI-generated advice or
  employer instructions.
- Checklist progress is browser-local. It is not synchronized across browsers
  or devices and may be lost if the browser's site data is cleared.

## Tests

From the repository root, run the backend suite:

```powershell
npm --prefix backend test
```

Run the frontend tests covering Match Details, role navigation, and preparation
task generation:

```powershell
npm --prefix frontend run test:run -- src/pages/MatchDetails.test.jsx src/pages/Recommendations.test.jsx src/utils/preparationTasks.test.js
```

The Match Details tests cover API-backed display and score breakdowns,
provisional and unknown data, direct URL loading, invalid roles, missing
profiles, retries, role-specific checklist progress, and corrupted or changing
task state. The preparation utility tests cover deterministic task generation,
stable IDs, deduplicated sources, and unknown-data fallback.
