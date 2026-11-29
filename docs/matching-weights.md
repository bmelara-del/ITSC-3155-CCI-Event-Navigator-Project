# Match scoring weights

Issue #6. The scoring code is in `backend/src/matching/scoreMatch.ts`. The factor breakdown it returns is meant to feed the "Why you matched" section on the Match Details page (issue #8).

Each student and role pair gets a score from 0 to 100 when at least one factor is known. The score is a relevance estimate, not a hiring probability or a statement of employer requirements. Dataset associations are provisional career-discovery signals.

| Factor | Points | How it is scored |
|---|---|---|
| Skills | 40 | Share of the role's listed matching skills the student has |
| Career interest | 25 | All or nothing: does the role list the student's interest |
| Coursework | 20 | Share of the role's associated courses the student has |
| Experience | 15 | Full if the student meets the role's minimum level, half if one level short, none if two or more short |

Notes:

- Names are compared after trimming spaces and ignoring case.
- Empty role skill/coursework/career-interest associations and a null minimum experience are unknown, not requirements that the student automatically satisfies. Unknown factors are omitted from both the earned points and the maximum possible points for that recommendation.
- The displayed score is normalized over known factors, so it remains on a 0-100 scale. `coveragePercent` reports the share of the total 40/25/20/15 weight represented by known factors. A role with no known factors has a null score and 0% coverage.
- A provisional association is not independently verified employer criteria. The UI labels provisional data accordingly. Posting status is separate from catalog visibility; an active catalog role does not imply applications are open.
- Every result also lists matched skills, missing skills, and missing coursework for explainability.
- The same input always gives the same score. Ties are sorted by role title.