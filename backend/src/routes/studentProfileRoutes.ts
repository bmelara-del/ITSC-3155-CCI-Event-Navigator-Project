import { Router } from 'express'
import type {
  StudentProfileInput,
  StudentProfileRepository,
} from '../repositories/studentProfileRepository.ts'

function isValidEmail(value: string): boolean {
  return !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}

function isValidLinkedInUrl(value: string): boolean {
  if (!value) {
    return true
  }

  try {
    const url = new URL(value.trim())
    return (
      ['http:', 'https:'].includes(url.protocol) &&
      /(^|\.)linkedin\.com$/i.test(url.hostname)
    )
  } catch {
    return false
  }
}

function isStudentProfileInput(value: unknown): value is StudentProfileInput {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }

  const profile = value as Record<string, unknown>

  return (
    typeof profile.fullName === 'string' &&
    profile.fullName.trim().length > 0 &&
    typeof profile.email === 'string' &&
    isValidEmail(profile.email) &&
    typeof profile.year === 'string' &&
    profile.year.trim().length > 0 &&
    typeof profile.concentration === 'string' &&
    profile.concentration.trim().length > 0 &&
    typeof profile.linkedIn === 'string' &&
    isValidLinkedInUrl(profile.linkedIn) &&
    typeof profile.aboutMe === 'string'
  )
}

export function createStudentProfileRouter(
  repository: StudentProfileRepository,
): Router {
  const router = Router()

  router.get('/', async (_request, response) => {
    const profile = await repository.findForStudent()

    if (!profile) {
      response.status(404).json({ error: 'Student profile not found' })
      return
    }

    response.json(profile)
  })

  router.put('/', async (request, response) => {
    if (!isStudentProfileInput(request.body)) {
      response.status(400).json({ error: 'Invalid student profile' })
      return
    }

    response.json(await repository.saveForStudent(request.body))
  })

  return router
}
