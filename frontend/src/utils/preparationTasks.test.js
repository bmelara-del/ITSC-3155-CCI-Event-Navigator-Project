import { describe, expect, it } from 'vitest'
import { generatePreparationTasks } from './preparationTasks.js'

describe('generatePreparationTasks', () => {
  it('creates deduplicated tasks from recommendation gaps, alignment, and sources', () => {
    const recommendation = {
      roleId: 'role-1',
      title: 'Data Engineer',
      missingSkills: ['Python', 'SQL', 'python'],
      missingCoursework: ['Databases', 'Distributed Systems'],
      factors: [
        { name: 'experience', weight: 15, earned: 0 },
        { name: 'careerInterest', weight: 25, earned: 25 },
      ],
      companyCareersUrl: 'https://example.com/careers',
      sourceUrl: 'https://example.com/careers',
      companySourceUrl: 'https://example.com/company',
    }

    const tasks = generatePreparationTasks(recommendation, {
      careerInterest: 'Software Engineering',
    })

    expect(tasks.map((task) => task.id)).toEqual([
      `skills:${encodeURIComponent(JSON.stringify(['python', 'sql']))}`,
      `coursework:${encodeURIComponent(JSON.stringify(['databases', 'distributed systems']))}`,
      'experience:role-1',
      `career-interest:role-1:${encodeURIComponent('software engineering')}`,
      'source:employer-careers:role-1',
      'source:company-source:role-1',
    ])
    expect(tasks.map((task) => task.title)).toEqual([
      'Practice the listed skill areas',
      'Review the suggested coursework topics',
      'Build experience relevant to the role',
      'Connect your career interest to the role',
      'Review the employer careers page',
      'Review the company source',
    ])
    expect(tasks[0].description).toContain('Python, SQL')
    expect(tasks[1].description).toContain('Databases, Distributed Systems')
    expect(tasks[3].description).toContain('Software Engineering')
    expect(tasks[4].url).toBe('https://example.com/careers')
    expect(tasks.every((task) => task.hint === 'Suggested preparation activity'))
  })

  it('keeps task IDs stable when gap data order or capitalization changes', () => {
    const first = generatePreparationTasks({
      roleId: 'role-1',
      missingSkills: ['Python', 'SQL'],
    })
    const second = generatePreparationTasks({
      roleId: 'role-1',
      missingSkills: ['sql', 'PYTHON', 'Python'],
    })

    expect(first[0].id).toBe(second[0].id)
  })

  it('offers general preparation when gap information is unavailable', () => {
    const tasks = generatePreparationTasks(
      {
        roleId: 'role-2',
        title: 'Software Developer',
        missingSkills: [],
        missingCoursework: [],
        factors: [
          { name: 'skills', weight: 40, earned: null },
          { name: 'coursework', weight: 20, earned: null },
          { name: 'experience', weight: 15, earned: null },
          { name: 'careerInterest', weight: 25, earned: null },
        ],
      },
      { careerInterest: 'Software Engineering' },
    )

    expect(tasks).toHaveLength(2)
    expect(tasks.map((task) => task.id)).toEqual([
      'general:example:role-2',
      'general:questions:role-2',
    ])
    expect(
      tasks.every(
        (task) =>
          !task.description.toLowerCase().includes('missing') &&
          !task.description.toLowerCase().includes('required'),
      ),
    ).toBe(true)
  })
})
