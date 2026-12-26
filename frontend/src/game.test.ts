import { describe, expect, it } from 'vitest'
import { clicks, currentTitle, formatTime, reduce, type Action, type Game } from './game'

const topic = (title: string) => ({ title, description: null, extract: null, thumbnail: null })
const play = (...actions: Action[]) =>
  actions.reduce<Game | null>(reduce, reduce(null, {
    type: 'start',
    challenge: { start: topic('A'), target: topic('Z') },
    daily: null,
    now: 0,
  }))!
const visit = (title: string): Action => ({ type: 'visit', link: title, title, now: 5000 })

describe('game', () => {
  it('counts a click per page and wins on the target', () => {
    const game = play(visit('B'), visit('Z'))
    expect(game.status).toBe('won')
    expect(clicks(game)).toBe(2)
    expect(game.endedAt).toBe(5000)
  })

  it('counts going back as a click, and can go back repeatedly', () => {
    const game = play(visit('B'), visit('C'), { type: 'back' }, { type: 'back' })
    expect(game.path).toEqual(['A', 'B', 'C', 'B', 'A'])
    expect(clicks(game)).toBe(4)
  })

  it('records the link clicked, not where it redirected', () => {
    const game = play({ type: 'visit', link: 'JFK', title: 'John F. Kennedy', now: 1 }, { type: 'back' })
    expect(game.moves).toEqual(['JFK', null])
  })

  it('cannot go back past the start', () => {
    expect(clicks(play({ type: 'back' }))).toBe(0)
  })

  it('ignores a link that redirects to the current page', () => {
    expect(clicks(play(visit('A')))).toBe(0)
  })

  it('ignores moves once finished', () => {
    const game = play(visit('Z'), visit('B'), { type: 'back' })
    expect(currentTitle(game)).toBe('Z')
  })

  it('formats time', () => {
    expect(formatTime(65_900)).toBe('1:05')
  })
})
