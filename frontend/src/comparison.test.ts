import { expect, it } from 'vitest'
import type { Standing } from './api'
import { detailOf, headlineOf, rowsOf } from './comparison'

const standing = (changes: Partial<Standing>): Standing => ({
  number: 1, gaveUp: false, clicks: 4, seconds: 60, route: [], players: 10, playersGaveUp: 2,
  beat: 77, tied: 1, average: 4.5, counts: [{ clicks: 3, players: 1 }, { clicks: 4, players: 2 }, { clicks: 6, players: 5 }],
  ...changes,
})

it('fills gaps and marks your row', () => {
  expect(rowsOf(standing({}))).toEqual([
    { label: '3', players: 1, you: false },
    { label: '4', players: 2, you: true },
    { label: '5', players: 0, you: false },
    { label: '6', players: 5, you: false },
    { label: 'Gave up', players: 2, you: false },
  ])
})

it('groups a long tail', () => {
  const rows = rowsOf(standing({ clicks: 90, counts: [{ clicks: 2, players: 1 }, { clicks: 40, players: 3 }, { clicks: 90, players: 1 }], playersGaveUp: 0 }))
  expect(rows).toHaveLength(12)
  expect(rows[11]).toEqual({ label: '13 or more', players: 4, you: true })
})

it('describes your result', () => {
  expect(headlineOf(standing({}))).toBe('You did better than 77% of players')
  expect(headlineOf(standing({ gaveUp: true, beat: null }))).toBe('80% of players made it today')
  expect(headlineOf(standing({ players: 1, beat: null }))).toMatch(/first to finish/)
  expect(detailOf(standing({}))).toBe('10 players so far. The average is 4.5 clicks. You tied with 1 player.')
})
