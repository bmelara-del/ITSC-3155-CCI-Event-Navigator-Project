# Sprint 3 Report — CCI Career Navigator

> **Evidence date:** December 9, 2026  
> **Source baseline:** `main` at commit `df42bc3ac75e741f1269462457a64dc0cf64cf30`  
> **Repository:** [bmelara-del/ITSC-3155-CCI-Event-Navigator-Project](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project)

This document distinguishes Sprint 2 functionality from implementation completed during the later Sprint 3 work represented by the November 16–December 2, 2026 Git history. It does not infer live database behavior, deployed behavior, GitHub issue status, or team contributions that are not supported by the repository.

The repository snapshot itself establishes the implementation evidence; commands were rerun locally on December 9, 2026.

## 1. Sprint overview and objectives

### Sprint 3 scope evidenced by the repository

The work after the Sprint 2 baseline moved the project toward:

1. Database-backed recommendation API generation.
2. Frontend integration for recommendations.
3. Personalized, role-specific Match Details and preparation content.
4. A curated, structured employer and role catalog with matching metadata.
5. A unified personal-profile and matching-profile experience.
6. Automated tests and error states around each integration surface.
7. Security review and documentation of remaining production limitations.

### Sprint 2 baseline already present

The following functionality was established before or at the start of the later work:

- React/Vite frontend structure and responsive UI.
- Express 5 API and Prisma/PostgreSQL integration.
- Company list/detail API endpoints.
- Saved matching-profile GET/PUT API and UI.
- Initial match-scoring code and tests.
- Browser-local Match Preparation checklist and initial Match Details UI.
- PostgreSQL migrations and seed support.

Sprint 2 is documented in [SPRINT_2.md](SPRINT_2.md), [PROJECT_SCOPE.md](PROJECT_SCOPE.md), [ARCHITECTURE.md](ARCHITECTURE.md), and [README.md](README.md).

### Objectives in this report

- Separate implemented behavior from routes or components that remain prototypes.
- Identify backend-connected frontend pages.
- Record actual automated test and build results.
- Perform a McCumber's Cube review of the current repository.
- Identify only technical risks and challenges with repository evidence.
- Clearly mark manual, board, burndown, team, deployment, and live-database evidence that is not available.

## 2. Security analysis using McCumber's Cube

McCumber's Cube is used across the three dimensions:

- **Goals:** confidentiality, integrity, and availability.
- **States:** transmission, storage, and processing.
- **Human factors:** human/organizational, policy, and technology factors.

### Security findings summary

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🔴 CRITICAL | backend/src/config/developmentStudent.ts | 1-2 | All student operations use one fixed development identity and no authorization boundary exists | 10/10 |
| 2 | 🟠 HIGH | backend/src/app.ts | 12-29 | Browser CORS is limited to configured localhost origins, but API identity is not authenticated | 9/10 |
| 3 | 🟠 HIGH | backend/prisma/schema.prisma | 167-177 | Personal profile fields are stored at rest as application data without field-level protection or verified encryption | 8/10 |
| 4 | 🟠 HIGH | backend/src/server.ts | 13-19 | Database credential and network configuration depends on environment configuration with no deployment transport/TLS policy in source | 8/10 |
| 5 | 🟠 HIGH | frontend/src/pages/Profile.jsx | 12-53, 75-103 | Legacy personal profile PII can be retained in browser storage and synchronized to the API | 8/10 |
| 6 | 🟡 MEDIUM | backend/src/routes/matchingProfileRoutes.ts | 7-36 | Validation is present but request schema/field limits are not centralized across all routes | 8/10 |
| 7 | 🟡 MEDIUM | backend/src/app.ts | 58-73 | Error handling avoids internal detail in normal 500 responses, but operation logs and deployment logging need a formal policy | 8/10 |
| 8 | 🟡 MEDIUM | backend/prisma/seed.ts | 362-364 | Seed operations use `DATABASE_URL` and are environment-dependent, creating integrity risk if run against the wrong database | 9/10 |
| 9 | 🟡 MEDIUM | frontend/src/api/config.js | 1-3 | The default frontend endpoint is plain HTTP localhost | 8/10 |
| 10 | 🟡 MEDIUM | companies.json | 2-4 | Employer data is unverified research and could be misrepresented as a live job or employer-confirmed requirement | 10/10 |
| 11 | 🟡 MEDIUM | frontend/src/pages/MatchDetails.jsx | 77-83, 450-469 | Checklist state is browser-local and is not an availability-backed or server-authorized record | 9/10 |
| 12 | ⚪ LOW | Repository root | N/A | No license file is present in the reviewed HEAD, leaving reuse/distribution terms unspecified | 9/10 |

### Detailed McCumber's Cube security matrix

| Component | Security concern | Observed weakness or potential risk | Cube dimensions | Evidence and impact | Mitigation | Priority | Implementation or backlog status |
|---|---|---|---|---|---|---|---|
| Fixed development student identity | Broken access control / cross-user access | Every user, caller, or browser shares one student UUID. No authenticated subject is derived for profile operations. | Confidentiality, integrity; processing; technology and human factors | [developmentStudent.ts](backend/src/config/developmentStudent.ts:1-2), [server.ts](backend/src/server.ts:22-29), [studentProfileRoutes.ts](backend/src/routes/studentProfileRoutes.ts:55-72), [matchingProfileRoutes.ts](backend/src/routes/matchingProfileRoutes.ts:45-62). Any authorized HTTP caller can use the profile endpoints. | Implement authentication, derive identity server-side, add ownership checks, replace the fixed-ID fallback, and restrict profile routes. | 🔴 CRITICAL | **Backlog:** no authentication or authorization implementation is present. Development-only behavior is explicitly documented. |
| CORS configuration | API origin and network exposure | CORS permits configured localhost origins and no-origin callers. CORS is not a security boundary for non-browser API clients. | Confidentiality, integrity; transmission and processing; technology | [app.ts](backend/src/app.ts:12-29) lists allowed origins; routes are mounted in [app.ts](backend/src/app.ts:38-55). | Configure explicit production origins, require authentication, add TLS, and restrict network exposure by environment and firewall. | 🟠 HIGH | **Partially implemented:** localhost CORS exists. Production authentication/TLS policy is absent. |
| Database credentials | Secret exposure and database compromise | Credential handling is local environment-based. Deployment secret management and remote database TLS policies are not evidenced. | Confidentiality, integrity; storage and transmission; technology and policy | [server.ts](backend/src/server.ts:13-19) loads `DATABASE_URL`; [.env.example](backend/.env.example) contains placeholders; [.gitignore](backend/.gitignore:1-6) excludes `.env`. | Use deployment secret managers, rotate exposed credentials, restrict database networks, enforce TLS/certificate validation, and audit Git history. | 🟠 HIGH | **Partially implemented:** local secret exclusion and `.env.example` exist. Cloud/deployment controls are unverified. |
| Personal student profile PII | Unauthorized disclosure or modification; retention | Name, email, LinkedIn, year, concentration, and about-me text are stored as ordinary application fields. | Confidentiality, integrity; storage and processing; technology and human factors | [schema.prisma](backend/prisma/schema.prisma:167-177), [20261202194500_student_profiles/migration.sql](backend/prisma/migrations/20261202194500_student_profiles/migration.sql:21-28), [studentProfileRepository.ts](backend/src/repositories/studentProfileRepository.ts:75-93). | Minimize fields, add account authorization, define deletion/retention, use encrypted managed storage, add access auditing, and redact logs. | 🟠 HIGH | **Backlog:** database fields exist, but application-level access control and encryption/retention controls are absent. |
| Browser localStorage | PII disclosure and integrity of browser state | Legacy personal profile PII and Match Preparation completion state remain browser-local. | Confidentiality, integrity, availability; storage and processing; technology | [Profile.jsx](frontend/src/pages/Profile.jsx:12-53) parses a legacy profile; [Profile.jsx](frontend/src/pages/Profile.jsx:75-103) migrates it; [MatchDetails.jsx](frontend/src/pages/MatchDetails.jsx:77-83,450-469) persists checklist state. | Remove legacy PII after successful migration, document browser retention, clear it explicitly, and only persist sensitive state server-side with authorization. | 🟠 HIGH | **Partially implemented:** API migration exists, legacy profile cleanup is not complete, and preparation remains intentionally local. |
| Matching profile input | Invalid, malformed, or excessive input | Route validation is present, but payload limits and validation vary across route implementations. | Integrity, availability; processing; technology | [matchingProfileRoutes.ts](backend/src/routes/matchingProfileRoutes.ts:7-36) validates types and lengths; [matchingProfileRepository.ts](backend/src/repositories/matchingProfileRepository.ts:79-87) rejects unknown catalog choices. | Use centralized schemas, normalized names, explicit maximum request size, and consistent validation for every endpoint. | 🟡 MEDIUM | **Partially implemented:** matching-profile and student-profile routes include validation. A shared schema framework is not present. |
| Student profile input | Invalid email/LinkedIn and malformed PII | Email and LinkedIn validation exists, but malformed or oversized other fields are still dependent on route-level checks. | Integrity, confidentiality; processing and storage; technology | [studentProfileRoutes.ts](backend/src/routes/studentProfileRoutes.ts:7-45) validates required fields, email format, and LinkedIn host. | Add centralized server-side schemas and database constraints, enforce total field limits, and reject unexpected fields. | 🟡 MEDIUM | **Partially implemented:** route validation exists, but no authentication or complete schema model is present. |
| Error handling | Internal detail and log exposure | 500 responses are generic, while stack traces are logged server-side. Operational logs could expose sensitive details depending on deployment. | Confidentiality, integrity; processing and storage; policy and technology | [app.ts](backend/src/app.ts:58-73) contains generic JSON and server logging. Route handlers use generic 400/404 responses. | Centralize safe logging, assign correlation IDs, redact credentials and PII, and define log retention/access. | 🟡 MEDIUM | **Partially implemented:** generic HTTP responses exist. Log policy is not evidenced. |
| PostgreSQL and HTTP transport | Eavesdropping and credential/session interception | Frontend uses plain HTTP on localhost by default. The source does not evidence TLS for local PostgreSQL or deployed HTTPS. | Confidentiality, integrity; transmission; technology and policy | [config.js](frontend/src/api/config.js:1-3), [server.ts](backend/src/server.ts:13-19). | Require HTTPS in deployment, configure PostgreSQL TLS/`sslmode` and certificate verification for remote databases, and restrict listeners/firewalls. | 🟡 MEDIUM | **Backlog for deployed environments:** no production deployment configuration is evidenced. |
| Database migration and seed operations | Data loss, wrong environment, and integrity drift | Seed and migrations operate against `DATABASE_URL`; wrong-target operations could change or expose data. | Integrity, availability, confidentiality; storage and processing; policy | [seed.ts](backend/prisma/seed.ts:362-364), [TEAM_DATABASE_SETUP.md](TEAM_DATABASE_SETUP.md:230-234), [CONTRIBUTING.md](CONTRIBUTING.md:20-25). | Require approved targets, backups, target confirmation, restricted shared accounts, and migrations reviewed before deploy. | 🟡 MEDIUM | **Documented as controls:** destructive operations are discouraged. Cloud approval and execution are unverified. |
| Employer and role catalog | Data provenance and misleading claims | Employer records are curated research and can be interpreted as active or verified jobs. | Integrity; storage and processing; policy and human factors | [companies.json](companies.json:2-4), [companies.json](companies.json:49-58), [schema.prisma](backend/prisma/schema.prisma:32-35,56-61). The UI also labels provisional matches. | Preserve source URLs and verification state, keep “unverified” labels visible, and prevent unverified posting status from becoming a hiring claim. | 🟡 MEDIUM | **Partially implemented:** provenance/status fields exist and UI warnings are present. Independent verification is absent. |
| Match explanation and checklist state | Misinformation or inconsistent browser state | Scores and missing items are estimates; browser-only checklist state can become stale or be cleared. | Integrity, availability; processing and storage; human factors | [scoreMatch.ts](backend/src/matching/scoreMatch.ts:1-8,116-186), [matching-weights.md](docs/matching-weights.md), [preparationTasks.js](frontend/src/utils/preparationTasks.js), [MatchDetails.jsx](frontend/src/pages/MatchDetails.jsx). | Continue labeling scores as estimates, keep backend scoring authoritative, migrate non-sensitive progress server-side if cross-device persistence becomes required, and preserve stale-state handling. | 🟡 MEDIUM | **Partially implemented:** backend authority and warnings exist. Cross-device progress is not implemented. |
| Source and repository license | Unauthorized reuse or unclear distribution rights | No license file was found in the reviewed HEAD. | Integrity, availability; human/organizational factors | Repository root listing and Git HEAD contain no `LICENSE`, `COPYING`, or license declaration. | Add an approved license or explicit internal-use notice and set repository/privacy policy. | ⚪ LOW | **Backlog:** no license decision is evidenced. |

## 3. Implementation progress and supporting evidence

### Fully implemented

#### Sprint 2 baseline

| Feature | Evidence | Status |
|---|---|---|
| Express/Prisma/PostgreSQL API | [server.ts](backend/src/server.ts), [app.ts](backend/src/app.ts), [schema.prisma](backend/prisma/schema.prisma) | Implemented for local development |
| Company list/detail API | [companyRoutes.ts](backend/src/routes/companyRoutes.ts), [companyRepository.ts](backend/src/repositories/companyRepository.ts) | Implemented and tested |
| Saved matching-profile create/read/update | [matchingProfileRoutes.ts](backend/src/routes/matchingProfileRoutes.ts), [matchingProfileRepository.ts](backend/src/repositories/matchingProfileRepository.ts) | Implemented for fixed development student |
| Matching questionnaire and saved-profile view | [MatchingProfile.jsx](frontend/src/pages/MatchingProfile.jsx), [SavedMatchingProfile.jsx](frontend/src/pages/SavedMatchingProfile.jsx) | Implemented |
| Initial Match Details and browser checklist | [MatchDetails.jsx](frontend/src/pages/MatchDetails.jsx) and [preparationTasks.js](frontend/src/utils/preparationTasks.js) | Implemented as Sprint 2/Sprint 3 work evolved |

Relevant Sprint 2 commits:

- `f297f1e0b8058c13da68fa25deb419719e46f8be` — saved matching profile with backend and tests.
- `30f4eb9775fda41a19e31d27d4f9294ef2f75df8` — Express company API.
- `26ad8095ed552ffdb91411354c616328f189795c` — initial Match Details company API connection.
- `5db209cfaad2de3fc26b6d1272e59d4a3dd2f57f` — match scoring and tests.
- `9ad7e9bf33513796bdc87d905f3d0dda355e4d5d` — persistent browser Match Preparation checklist.

#### Newly implemented or substantially extended in Sprint 3

| Feature | Evidence | Status |
|---|---|---|
| Database-backed recommendations API | [recommendationRepository.ts](backend/src/repositories/recommendationRepository.ts), [recommendationService.ts](backend/src/services/recommendationService.ts), [recommendationRoutes.ts](backend/src/routes/recommendationRoutes.ts) | Implemented |
| Recommendation scoring/ranking | [scoreMatch.ts](backend/src/matching/scoreMatch.ts) | Implemented; documented normalized exact matching |
| Recommendations frontend API integration | [recommendations.js](frontend/src/api/recommendations.js), [Recommendations.jsx](frontend/src/pages/Recommendations.jsx) | Implemented |
| Company catalog frontend API integration | [companies.js](frontend/src/api/companies.js), [ExploreCompanies.jsx](frontend/src/pages/ExploreCompanies.jsx), [CompanyDetails.jsx](frontend/src/pages/CompanyDetails.jsx) | Implemented |
| Role-specific Match Details | [MatchDetails.jsx](frontend/src/pages/MatchDetails.jsx), [matching-weights.md](docs/matching-weights.md) | Implemented |
| Deterministic preparation tasks | [preparationTasks.js](frontend/src/utils/preparationTasks.js) | Implemented |
| Personal student-profile API | [studentProfileRoutes.ts](backend/src/routes/studentProfileRoutes.ts), [studentProfileRepository.ts](backend/src/repositories/studentProfileRepository.ts) | Implemented for fixed development student |
| Unified personal/matching profile UI | [Profile.jsx](frontend/src/pages/Profile.jsx), [App.jsx](frontend/src/App.jsx) | Implemented |
| Curated employer dataset import | [companies.json](companies.json), [seedData.ts](backend/prisma/seedData.ts), [seed.ts](backend/prisma/seed.ts) | Implemented as a research catalog |

Sprint 3-relevant commits:

- `aaddbd0d387658488d1fc02aebe657fc5370d111` — database-backed recommendations API.
- `c4a1044e362f4ad236b404c5d7dae0e289548ad3` — Recommendations frontend API integration.
- `50a8a1d39385e8349b7999e43ce7d684e5a80740` — curated employer catalog and matching metadata.
- `25b6d9f11b2e4b307d752a431186d7920c1de48d` — Explore Companies relevant-skills styling.
- `a917d8ea7b04cdd90ddc8c5b887a879f2e792c29` — personalized Match Details and preparation.
- `7a7af7c6935b2261d83565e5c88c28ebf6843c23` — unified personal/matching profile.
- `fc3c862515efef6e94119977d4e61613125a9c96` — merge/integration commit for unified profile and Match Details.
- `df42bc3ac75e741f1269462457a64dc0cf64cf30` — merge commit into `main`.

### Partially implemented

| Feature | Evidence | Limitation |
|---|---|---|
| Authentication and accounts | [StudentProfile.jsx](frontend/src/pages/StudentProfile.jsx:227-248) explicitly disables password UI; [developmentStudent.ts](backend/src/config/developmentStudent.ts) uses one UUID | No login, sessions, authorization, or per-student isolation |
| Personal student profile | [studentProfileRoutes.ts](backend/src/routes/studentProfileRoutes.ts), [studentProfileRepository.ts](backend/src/repositories/studentProfileRepository.ts) | Single development student only |
| Match Preparation checklist | [MatchDetails.jsx](frontend/src/pages/MatchDetails.jsx:77-83,450-469) | Browser `localStorage`; no cross-device or server persistence |
| Employer catalog | [companies.json](companies.json) and seed/import code | Curated and unverified research; not live vacancy data |
| Shared cloud database | [TEAM_DATABASE_SETUP.md](TEAM_DATABASE_SETUP.md:166-178) describes an approved shared database | Repository evidence does not prove cloud setup or team-wide live verification |
| Production deployment | [config.js](frontend/src/api/config.js) defaults to localhost | No deployed environment evidence |
| Legacy profile migration | [Profile.jsx](frontend/src/pages/Profile.jsx:75-103) | Migration exists but legacy browser storage is still used as a source and fallback |

### Placeholder or sample data

The following files and concepts remain prototypes or illustrative:

- [frontend/src/data/companies.js](frontend/src/data/companies.js) — explicitly marked sample/placeholder company data.
- [frontend/src/data/recommendations.js](frontend/src/data/recommendations.js) — sample recommendation records.
- Generic interview questions in [MatchDetails.jsx](frontend/src/pages/MatchDetails.jsx) — demo questions, not employer-specific questions.
- Disabled demo password field in [StudentProfile.jsx](frontend/src/pages/StudentProfile.jsx:227-248).
- [companies.json](companies.json) — curated research marked unverified/provisional, not a live vacancy feed.
- Preparation tasks in [preparationTasks.js](frontend/src/utils/preparationTasks.js) — deterministic suggestions, not AI or employer instructions.

The local-fixture files remain in the repository but are not the current source used by the API-backed Company, Recommendation, and Match Details flows.

### Frontend pages connected to backend APIs

| Route | Page | API connection |
|---|---|---|
| `/companies` | Explore Companies | `GET /api/companies` |
| `/companies/:companySlug` | Company Details | Slug lookup plus `GET /api/companies/:id` |
| `/profile?tab=matching` | Matching Profile tab | `GET/PUT /api/matching-profile` |
| `/recommendations` | Recommendations | `GET /api/matching-profile` plus `GET /api/recommendations` |
| `/recommendations/:companySlug/details?roleId=...` | Match Details | Company API, matching-profile API, and recommendation API |
| `/profile` | Personal Profile tab | `GET/PUT /api/student-profile` |
| `/` | Home | Static only |
| `/matching-profile` | Redirect | Redirects to `/profile?tab=matching` |
| `/student-profile` | Redirect | Redirects to `/profile` |

The API calls are implemented in [frontend/src/api](frontend/src/api).

## 4. Automated and manual testing results

### Verified automated results

The following results were obtained locally on December 9, 2026:

| Check | Command | Result |
|---|---|---|
| Backend tests | `cd backend && npm test` | 50 tests passed, 0 failed |
| Backend typecheck | `cd backend && npm run typecheck` | Passed |
| Frontend tests | `cd frontend && npm run test:run` | 13 test files passed; 104 tests passed |
| Frontend build | `cd frontend && npm run build` | Passed; 134 modules transformed |
| Frontend lint | `cd frontend && npm run lint` | Passed; no unresolved ESLint errors |

The backend test script is defined in [backend/package.json](backend/package.json). Test categories include:

- [seed.test.ts](backend/prisma/seed.test.ts) — dataset validation and repeatable reconciliation.
- [scoreMatch.test.ts](backend/src/matching/scoreMatch.test.ts) — weights, unknown factors, normalization, tie-breaking, and input validation.
- [companyRoutes.test.ts](backend/src/routes/companyRoutes.test.ts) — company list/detail responses and 404/database error behavior.
- [matchingProfileRoutes.test.ts](backend/src/routes/matchingProfileRoutes.test.ts) — matching-profile validation and fixed-development-identity behavior.
- [studentProfileRoutes.test.ts](backend/src/routes/studentProfileRoutes.test.ts) — personal-profile GET/PUT and validation.
- [recommendationRoutes.test.ts](backend/src/routes/recommendationRoutes.test.ts), [recommendationService.test.ts](backend/src/services/recommendationService.test.ts), and [recommendationRepository.test.ts](backend/src/repositories/recommendationRepository.test.ts) — recommendation retrieval/ranking behavior.
- [MatchDetails.test.jsx](frontend/src/pages/MatchDetails.test.jsx), [Recommendations.test.jsx](frontend/src/pages/Recommendations.test.jsx), [Profile.test.jsx](frontend/src/pages/Profile.test.jsx), and [preparationTasks.test.js](frontend/src/utils/preparationTasks.test.js) — frontend loading, API integration, retry, direct URL, profile, and checklist behavior.

### Not verified or not run

- `npm run db:test` requires a configured local database and was **not run** for this report.
- Live end-to-end browser testing against a running backend/PostgreSQL instance: **[SCREENSHOT PLACEHOLDER — insert evidence or verification command/result]**.
- Shared-cloud PostgreSQL connectivity by every teammate: **[MANUAL TEST PLACEHOLDER — insert each verified database operation]**.
- Deployed frontend/backend HTTP, HTTPS, authentication, and network testing: **[DEPLOYMENT PLACEHOLDER — no deployment evidence found]**.
- Manual usability or accessibility testing: **[MANUAL TEST PLACEHOLDER — record browser, assistive technology, and acceptance results]**.
- Penetration testing: **[MANUAL TEST PLACEHOLDER — no penetration-test evidence found]**.

## 5. Technical challenges and their resolutions

| Challenge | Repository evidence | Resolution implemented | Remaining limitation |
|---|---|---|---|
| Separate Sprint 2 UI fixtures and database catalog | Initial UI used [frontend/src/data/companies.js](frontend/src/data/companies.js); current pages use [frontend/src/api/companies.js](frontend/src/api/companies.js) | Company pages now call PostgreSQL-backed company APIs | Seed and live catalog provenance remain research/verification limited |
| Recommendation contract did not exist initially | Sprint 2 architecture documented sample recommendations and no generic `/api/matches` | Added `/api/recommendations`, backend scoring, repository/service routing, and frontend validation | No authentication or multi-user result isolation |
| Slugs versus UUIDs | Company routes use UUID in [companyRoutes.ts](backend/src/routes/companyRoutes.ts); frontend routes use slugs | Company API helper fetches the list, resolves slug to UUID, and retrieves details | One additional list request is required for details |
| Unknown or missing matching data | [scoreMatch.ts](backend/src/matching/scoreMatch.ts) and [matching-weights.md](docs/matching-weights.md) | Unknown factors receive `earned: null`, are excluded from the denominator, and display coverage percentage | Exact normalization and curated associations do not infer semantic matches |
| Role-specific direct navigation | Match Details supports company slug and role ID | Card links include role ID; page reload fetches profile, company, and recommendations and resolves the matching role | There is no dedicated role-recommendation endpoint |
| Legacy browser checklist format | [MatchDetails.jsx](frontend/src/pages/MatchDetails.jsx) had old index-based arrays and company/role keys | Stable task IDs, profile/role-scoped keys, migration logic, and invalid-state handling were added | State remains browser-local |
| Legacy browser personal profile | [Profile.jsx](frontend/src/pages/Profile.jsx) | Existing browser profile is parsed and optionally uploaded to the API | API fallback still cannot provide real account isolation |
| Team database consistency | [TEAM_DATABASE_SETUP.md](TEAM_DATABASE_SETUP.md) | Migrations, local setup, seed, update, and troubleshooting procedures are documented | Shared-cloud proof and team execution evidence are placeholders |
| Employer claims | [companies.json](companies.json) contains unverified research | Provenance, verification status, posting status, matching mode, and warnings are stored/displayed | Active catalog rows do not prove that applications are open |
| Preventing internal API details from reaching clients | [app.ts](backend/src/app.ts:58-73) | 500 responses are generic and route-level 400/404 responses are descriptive | Deployment log handling and redaction policy are not documented |

## 6. Engineering decisions and rationale

| Decision | Rationale evidenced by the repository | Source |
|---|---|---|
| React 19, Vite, React Router | Current frontend implementation and test/setup conventions | [frontend/package.json](frontend/package.json), [App.jsx](frontend/src/App.jsx) |
| Express 5, Prisma 7, PostgreSQL | Relational matching catalogs and normalized join tables require a relational backend | [backend/package.json](backend/package.json), [schema.prisma](backend/prisma/schema.prisma) |
| Fixed development student UUID | Allows persistence without authentication; avoids fake account success while authentication is out of scope | [developmentStudent.ts](backend/src/config/developmentStudent.ts) |
| 40/25/20/15 match weights | Provides a documented, testable relevance estimate across skills, interest, coursework, and experience | [scoreMatch.ts](backend/src/matching/scoreMatch.ts), [matching-weights.md](docs/matching-weights.md) |
| Unknown factors are excluded | Prevents missing data from being interpreted as full or failed alignment | [scoreMatch.ts](backend/src/matching/scoreMatch.ts) |
| Backend is the match source of truth | Prevents the frontend from implementing a second, potentially divergent score formula | [recommendationService.ts](backend/src/services/recommendationService.ts), [matching-weights.md](docs/matching-weights.md) |
| Normalized exact matching | Keeps matching deterministic and testable; does not claim fuzzy or semantic inference | [scoreMatch.ts](backend/src/matching/scoreMatch.ts) |
| Role-specific URL using slug plus role ID | Direct navigation and refresh do not depend on React Router state | [matching-weights.md](docs/matching-weights.md), [MatchDetails.jsx](frontend/src/pages/MatchDetails.jsx) |
| Browser-local preparation progress | Cross-device synchronization and server persistence were not included in the current scope | [MatchDetails.jsx](frontend/src/pages/MatchDetails.jsx), [matching-weights.md](docs/matching-weights.md) |
| Deterministic preparation task generation | Tasks can be tested and remain stable without a separate AI/service dependency | [preparationTasks.js](frontend/src/utils/preparationTasks.js) |
| Separate personal and matching profile models | Personal account data and career-matching answers have different fields and lifecycle | [schema.prisma](backend/prisma/schema.prisma:166-236) |
| Explicit local fixture removal from active API pages | Avoids misleading database/UI state while preserving old prototypes for evidence | Current API imports and the remaining unused fixture files |
| Idempotent seed upserts and placeholder deactivation | Repeatable development setup and migration of the employer catalog | [seed.ts](backend/prisma/seed.ts) |
| Local `.env` and `.env.example` | Keeps PostgreSQL credentials outside Git while supporting teammates | [.gitignore](backend/.gitignore), [.env.example](backend/.env.example), [TEAM_DATABASE_SETUP.md](TEAM_DATABASE_SETUP.md) |

## 7. Sprint backlog and management

### Verified backlog evidence

The repository provides:

- Sprint 2 scope and known gaps in [PROJECT_SCOPE.md](PROJECT_SCOPE.md).
- Remaining Sprint 2 work in [README.md](README.md).
- Architecture limitations in [ARCHITECTURE.md](ARCHITECTURE.md).
- Database setup and update procedures in [TEAM_DATABASE_SETUP.md](TEAM_DATABASE_SETUP.md).
- Committed feature branches and pull requests represented by merge commits.

### Sprint backlog status

| Work item | Repository evidence | Verified status |
|---|---|---|
| Database-backed matching profile | GET/PUT routes and UI | Implemented |
| Company directory API/UI | API routes and frontend integration | Implemented |
| Recommendation API/UI | Service, repository, route, and frontend integration | Implemented |
| Match scoring | Four-factor backend implementation and tests | Implemented |
| Personalized Match Details | Role-specific API-backed UI | Implemented |
| Preparation checklist | Generated tasks and browser persistence | Partially implemented |
| Unified personal/matching profile | Profile tabs and student API | Implemented for development identity |
| Authentication/authorization | No implementation found | Outstanding |
| Shared cloud database verification | Setup documentation only | Outstanding/unverified |
| Production deployment | No deployment configuration/evidence | Outstanding |

**GitHub project-board status:** [PLACEHOLDER — replace with an exported board screenshot or verified issue/PR status. Do not infer status only from this report or commit history.]  
**Sprint issue assignment:** [PLACEHOLDER — link approved Sprint 3 GitHub issues and their acceptance criteria.]  
**Pull-request review evidence:** [PLACEHOLDER — insert merge review/screenshots and approval evidence.]

## 8. Burndown chart

The repository does not contain a daily remaining-story-point or task-count dataset. A burndown chart cannot be calculated from source code or commits alone without inventing scope and effort estimates.

**[BURNDOWN PLACEHOLDER — insert exported Sprint 3 burndown chart.]**

Required supporting data that must be collected before completing this section:

- Sprint start and end dates.
- Agreed backlog item count or story points.
- Daily remaining count or points.
- Scope-added and scope-removed events.
- Completion date for each backlog item.

No burndown values are claimed in this report.

## 9. Individual team contributions

The table below lists only authorship and implementation evidence directly visible in Git history. It does not claim issue assignment, review effort, sprint ownership, percentage of work, or effort hours that are not stored in the repository.

| Repository identity | Commit evidence | Verified contribution |
|---|---|---|
| Bryan Melara / `bmelara-del` | `f297f1e0b8058c13da68fa25deb419719e46f8be`, `aaddbd0d387658488d1fc02aebe657fc5370d111`, `c4a1044e362f4ad236b404c5d7dae0e289548ad3`, `50a8a1d39385e8349b7999e43ce7d684e5a80740`, `7a7af7c6935b2261d83565e5c88c28ebf6843c23` | Matching-profile implementation, recommendation backend/frontend integration, curated employer catalog work, and unified profile implementation |
| Vansh Pathak | `1adfda287be959d1452862faf4f5095dba0bdabe` | Explore Companies and Company Details frontend API integration |
| Musie / Musie Tilahun | `5db209cfaad2de3fc26b6d1272e59d4a3dd2f57f`, `82060a5e2af6aff2cb202a37d13011544b457b4c` | Match scoring implementation/tests and database setup documentation |
| NickLynch1016 | `9ad7e9bf33513796bdc87d905f3d0dda355e4d5d`, `c537e1052e8daf2c59bb116f86c7d35473a53303` | Match Details/preparation checklist implementation work |
| Other identities | Git merge commits and local agent-host checkpoint commits | Merge/automated session history is recorded, but no additional ownership should be inferred |

**Team-role summary:** [PLACEHOLDER — add roles and responsibilities from a verified team record.]  
**Sprint meeting contributions:** [PLACEHOLDER — add Scrum attendance/participation evidence.]  
**Code-review contributions:** [PLACEHOLDER — add verified PR review comments or approvals.]  
**Sprint 3 issue ownership:** [PLACEHOLDER — add issue ownership from the GitHub Project or issue list only after verification.]

## 10. Sprint reflection

### What worked

- The project has a consistent backend/API/repository/service structure.
- Match calculations are documented and tested in the backend rather than duplicated in the React UI.
- Unknown matching data is represented explicitly instead of being presented as a perfect or failed match.
- Frontend API clients include response validation and loading/error/retry states.
- Repeatable employer seeding and migration instructions support local setup.
- Comprehensive component tests cover the implemented integrations.

### What could improve

- Authentication and authorization must precede any real student-data use.
- Several documentation files describe an older fixture-based state, so source code is now the more reliable Sprint 3 evidence.
- Preparation progress and legacy profile data should be removed from browser storage or documented with stronger lifecycle controls.
- Employer verification status should not be confused with catalog activity or live availability.
- Shared database status and team-wide verification should be recorded as actual evidence, not setup instructions.
- A license or repository use policy is absent.

### Lessons learned

- A component or route is not sufficient evidence of completion; backend persistence, API integration, error handling, and test coverage must be checked together.
- Unknown-data semantics are important for match explanations and prevent misleading recommendations.
- Sprint documentation should be updated when routes, data sources, or profile architecture change.
- Security controls must be added to the backlog early, especially when PII is involved.

## 11. Outstanding tasks and next steps

### Must address before production use

1. Implement authentication and server-side authorization.
2. Remove or replace the fixed development student UUID.
3. Define PII retention, deletion, and encrypted-storage requirements.
4. Require HTTPS and remote PostgreSQL TLS/certificate verification.
5. Establish secret-management and credential-rotation procedures.
6. Verify and document shared/local database operations.
7. Define employer verification and data-review processes.
8. Decide whether preparation progress should migrate to PostgreSQL.
9. Add an approved repository license or use notice.

### Remaining scope improvements

1. Add dedicated route-level recommendation by role if Match Details gains independent API contracts.
2. Replace remaining local-fixture files or mark and isolate them as test-only.
3. Expand backend validation into centralized schemas.
4. Add server-side log redaction and retention policy.
5. Add live database integration tests against an approved test database.
6. Run database connectivity and destructive-migration safeguards in CI.
7. Add security headers, rate limiting, and API abuse protections where deployment architecture requires them.

### Verification placeholders

- [MANUAL TEST PLACEHOLDER — complete live browser workflow and attach screenshots.]
- [BOARD PLACEHOLDER — attach/export current GitHub Project status.]
- [DEPLOYMENT PLACEHOLDER — document environment, HTTPS, database host, and smoke-test evidence.]
- [TEAM DATABASE PLACEHOLDER — record verification performed by each authorized teammate.]
- [SPRINT DATES PLACEHOLDER — add approved Sprint 3 start/end and meeting dates.]

## 12. AI tool usage and attribution

### Repository AI/history evidence

The Git history includes automated Copilot/agent-host session checkpoint commits:

- Commit IDs beginning `49fed05`, `1b554f6`, `2e55d14`, and later session checkpoint commits contain “Agent host session” or “turn” messages.
- These commits appear in the repository history and are not ordinary human-authored implementation commits.

This report does not assign implementation ownership to these session artifacts.

### AI assistance for this report

This Sprint 3 report was prepared using repository inspection, Git history, source/test execution, and a read-only security review. No application source files were modified during the audit.

**Required attribution/placeholders:**

- [AI USE PLACEHOLDER — list any team-approved AI tool, model, and task used during implementation.]
- [PROMPT/EVIDENCE PLACEHOLDER — link or attach AI interaction records required by the course.]
- [HUMAN REVIEW PLACEHOLDER — identify the teammate who reviewed AI-generated code.]
- [COMPLIANCE PLACEHOLDER — confirm whether all AI-assisted changes meet course attribution policy.]

No AI-generated implementation should be represented as human-authored in the team-contribution table.

## 13. Supporting GitHub links

### Commits

- [`30f4eb9` — add Express company API endpoints](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project/commit/30f4eb9775fda41a19e31d27d4f9294ef2f75df8)
- [`1adfda2` — connect Explore Companies and Company Details to company API](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project/commit/1adfda287be959d1452862faf4f5095dba0bdabe)
- [`5db209c` — match scoring with tests](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project/commit/5db209cfaad2de3fc26b6d1272e59d4a3dd2f57f)
- [`f297f1e` — saved matching profile](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project/commit/f297f1e0b8058c13da68fa25deb419719e46f8be)
- [`aaddbd0` — database-backed recommendations API](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project/commit/aaddbd0d387658488d1fc02aebe657fc5370d111)
- [`c4a1044` — recommendations page API integration](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project/commit/c4a1044e362f4ad236b404c5d7dae0e289548ad3)
- [`50a8a1d` — real employer catalog data and metadata](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project/commit/50a8a1d39385e8349b7999e43ce7d684e5a80740)
- [`a917d8e` — personalized match details and preparation](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project/commit/a917d8ea7b04cdd90ddc8c5b887a879f2e792c29)
- [`7a7af7c` — unified personal and matching profile](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project/commit/7a7af7c6935b2261d83565e5c88c28ebf6843c23)
- [`df42bc3` — merge into `main`](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project/commit/df42bc3ac75e741f1269462457a64dc0cf64cf30)

### Pull requests/merges with repository evidence

- [PR #30 — company API pages](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project/pull/30)
- [PR #29 — recommendations API](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project/pull/29)
- [PR #35 — real employer catalog](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project/pull/35)
- [PR #36 — Match Details integration](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project/pull/36)
- [PR #38 — unified student profile](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project/pull/38)

### Repository references

- [Repository home](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project)
- [Project board placeholder](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project/projects) — **Do not use until the actual board/status is verified.**
- [Issues](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project/issues)
- [Pull requests](https://github.com/bmelara-del/ITSC-3155-CCI-Event-Navigator-Project/pulls)
