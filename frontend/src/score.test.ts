import { expect, it } from 'vitest'
import { scoreOf } from './score'

// ScoreTest.java checks the same values, so the two formulas can't drift apart.
it('uses clicks and time', () => {
  expect(scoreOf(1, 0)).toEqual({ clickPoints: 600, timePoints: 400 })
  expect(scoreOf(4, 180)).toEqual({ clickPoints: 368, timePoints: 200 })
  expect(scoreOf(10, 600)).toEqual({ clickPoints: 139, timePoints: 40 })
})
