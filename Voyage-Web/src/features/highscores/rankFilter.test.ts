import { describe, expect, it } from 'vitest'
import type { RankedCharacter } from '@/services/rankings'
import { filterRanked, jobsOf } from './rankFilter'

const c = (rank: number, name: string, job: string): RankedCharacter => ({ rank, name, level: 10, exp: 0, job, fame: 0, online: false })
const all = [c(1, 'Saurus', 'Thief'), c(2, 'Admin', 'Warrior'), c(3, 'Sauron', 'Warrior')]

describe('filterRanked', () => {
  it('matches a name in part and a job, keeping each rank', () => {
    expect(filterRanked(all, { query: 'SAUR', job: '' }).map((r) => r.rank)).toEqual([1, 3])
    expect(filterRanked(all, { query: '', job: 'Warrior' }).map((r) => r.name)).toEqual(['Admin', 'Sauron'])
    expect(filterRanked(all, { query: 'sauron', job: 'Thief' })).toEqual([])
  })
})

describe('jobsOf', () => {
  it('lists each job once, by name', () => {
    expect(jobsOf(all)).toEqual(['Thief', 'Warrior'])
  })
})
