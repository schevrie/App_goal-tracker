import { describe, expect, it } from 'vitest'
import { carry } from './model'
import { achievedDreams, activeDreams, areaLabel, dreamSummary, fromStored, LIFE_AREAS, mergeDreams, type Data, type Dream } from './types'

describe('life areas', () => {
  it('has the six Plan of Action areas', () => {
    expect(LIFE_AREAS.map((a) => a.label)).toEqual([
      'Family & Home',
      'Financial & Career',
      'Mental & Educational',
      'Physical & Health',
      'Social & Cultural',
      'Spiritual & Ethical',
    ])
    expect(areaLabel(undefined)).toBe('No area')
  })

  it('keeps the area when an item is carried to the next week', () => {
    const c = carry({ id: 'a', title: 'Run 10k', type: 'needle', hours: 3, status: 'partial', area: 'physical' })
    expect(c.area).toBe('physical')
    expect(c.carriedFrom).toBe('a')
  })

  it('loads data saved before dreams existed, with existing goals uncategorized', () => {
    const old = {
      version: 1,
      settings: { needleTarget: 0.6, defaultFocusHours: 20, goals: [{ id: 'g', name: 'Speak up', active: true }], lastBackup: null },
      weeks: {},
      checkins: {},
      meetings: [],
    } as unknown as Partial<Data>
    const d = fromStored(old)
    expect(d.dreams).toEqual([])
    expect(d.settings.goals[0].area).toBeUndefined()
  })

  it('round-trips dreams and areas through a backup file', () => {
    const d = fromStored({ dreams: [{ id: 'x', title: 'See the northern lights', area: 'social', achieved: false }] })
    expect(fromStored(JSON.parse(JSON.stringify(d)))).toEqual(d)
  })
})

describe('adding dreams from a file', () => {
  it('skips titles already on the list and drops unknown areas', () => {
    const current = [{ id: '1', title: 'Move back to Wallis', area: 'financial' as const, achieved: false }]
    const merged = mergeDreams(current, [
      { id: 'a', title: ' move back to wallis ', area: 'family', achieved: false },
      { id: 'b', title: 'Reach 100 km on the bike', area: 'physical', achieved: false, added: '2026-11-15' },
      { id: 'c', title: 'Something', area: 'nonsense' as never, achieved: false },
    ])
    expect(merged.map((d) => d.title)).toEqual(['Move back to Wallis', 'Reach 100 km on the bike', 'Something'])
    expect(merged[1].added).toBe('2026-11-15')
    expect(merged[2].area).toBeNull()
    // Importing the same file twice adds nothing.
    expect(mergeDreams(merged, merged)).toHaveLength(3)
  })
})

describe('dream list views', () => {
  const ds: Dream[] = [
    { id: '1', title: 'Bike 100 km', area: 'physical', achieved: false, added: '2026-11-15' },
    { id: '2', title: 'New job', area: 'financial', achieved: false, added: '2026-11-20' },
    { id: '3', title: 'Old job', area: 'financial', achieved: false, added: '2026-11-10' },
    { id: '4', title: 'Read a book', area: 'social', achieved: true, added: '2026-11-15', achievedOn: '2026-12-01' },
    { id: '5', title: 'Ski trip', area: 'physical', achieved: true, achievedOn: '2026-12-05' },
    { id: '6', title: 'Untagged', area: null, achieved: false },
  ]

  it('lists active dreams by area, then oldest first, untagged last', () => {
    expect(activeDreams(ds).map((d) => d.id)).toEqual(['3', '2', '1', '6'])
  })

  it('lists achieved dreams newest first', () => {
    expect(achievedDreams(ds).map((d) => d.id)).toEqual(['5', '4'])
  })

  it('counts pending and achieved per area', () => {
    const s = Object.fromEntries(dreamSummary(ds).map((a) => [a.id, [a.pending, a.achieved]]))
    expect(s).toEqual({ family: [0, 0], financial: [2, 0], mental: [0, 0], physical: [1, 1], social: [0, 1], spiritual: [0, 0] })
  })
})
