import { expect, it } from 'vitest'
import type { Standing } from './api'
import { curveOf, detailOf, headlineOf, heightAt } from './standing'

const standing = (changes: Partial<Standing>): Standing => ({
  number: 1, gaveUp: false, clicks: 4, seconds: 60, route: [], score: 686, clickPoints: 368, timePoints: 318,
  players: 100, playersGaveUp: 10, beat: 77, averageScore: 500, spread: 120, averageClicks: 5.5, averageSeconds: 200,
  ...changes,
})

it('fits the curve to the players', () => {
  const curve = curveOf(standing({}))!
  expect(curve).toMatchObject({ mean: 500, spread: 120, estimated: false })
  expect(heightAt(curve, 500)).toBe(1)
  expect(heightAt(curve, 620)).toBeCloseTo(Math.exp(-0.5))
})

it('assumes a spread until enough people finish', () => {
  expect(curveOf(standing({ players: 6, playersGaveUp: 2, spread: 3 }))).toMatchObject({ spread: 150, estimated: true })
  expect(curveOf(standing({ averageScore: null }))).toBeNull()
})

it('keeps your score on the chart', () => {
  const curve = curveOf(standing({ score: 990, spread: 30 }))!
  expect(curve.to).toBeGreaterThanOrEqual(990)
})

it('describes your result', () => {
  expect(headlineOf(standing({}))).toBe('You did better than 77% of players')
  expect(headlineOf(standing({ gaveUp: true, score: null, beat: null }))).toBe('90% of players made it today')
  expect(headlineOf(standing({ players: 1, beat: null }))).toMatch(/first to finish/)
  expect(detailOf(standing({}))).toBe('100 players so far. On average they took 5.5 clicks and 3:20. 10 players gave up.')
})
