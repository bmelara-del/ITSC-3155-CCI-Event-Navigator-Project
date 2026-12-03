import cors from 'cors'
import express, { type ErrorRequestHandler } from 'express'
import { createCompanyRouter } from './routes/companyRoutes.ts'
import type { CompanyRepository } from './repositories/companyRepository.ts'
import { createMatchingProfileRouter } from './routes/matchingProfileRoutes.ts'
import type { MatchingProfileRepository } from './repositories/matchingProfileRepository.ts'
import { createRecommendationRouter } from './routes/recommendationRoutes.ts'
import type { RecommendationService } from './services/recommendationService.ts'
import { createStudentProfileRouter } from './routes/studentProfileRoutes.ts'
import type { StudentProfileRepository } from './repositories/studentProfileRepository.ts'

const allowedOrigins = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
])

export function createApp(
  companyRepository: CompanyRepository,
  matchingProfileRepository?: MatchingProfileRepository,
  recommendationService?: RecommendationService,
  studentProfileRepository?: StudentProfileRepository,
) {
  const app = express()

  app.use(
    cors({
      origin(origin, callback) {
        callback(null, origin === undefined || allowedOrigins.has(origin))
      },
    }),
  )
  app.use(express.json())

  app.get('/api/health', (_request, response) => {
    response.status(200).json({ status: 'ok', message: 'Server is running' })
  })

  app.use('/api/companies', createCompanyRouter(companyRepository))
  if (matchingProfileRepository) {
    app.use(
      '/api/matching-profile',
      createMatchingProfileRouter(matchingProfileRepository),
    )
  }
  if (recommendationService) {
    app.use(
      '/api/recommendations',
      createRecommendationRouter(recommendationService),
    )
  }
  if (studentProfileRepository) {
    app.use(
      '/api/student-profile',
      createStudentProfileRouter(studentProfileRepository),
    )
  }

  const errorHandler: ErrorRequestHandler = (
    error,
    _request,
    response,
    next,
  ) => {
    if (response.headersSent) {
      next(error)
      return
    }

    console.error('Unhandled API error:', error)
    response.status(500).json({ error: 'Internal server error' })
  }

  app.use(errorHandler)

  return app
}
