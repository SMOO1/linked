import type { Standing } from './api'
import { formatTime } from './game'

/** Below this many finishers, the real spread of scores says more about luck than about players. */
const ENOUGH = 5
const ASSUMED_SPREAD = 150
const NARROWEST = 25

export interface Curve {
  mean: number
  spread: number
  /** The spread is assumed because too few people have finished. */
  estimated: boolean
  /** Scores at the left and right edges. */
  from: number
  to: number
}

/** The normal curve for everyone who finished, or null if nobody has. */
export function curveOf({ averageScore, spread, players, playersGaveUp, score }: Standing): Curve | null {
  if (averageScore === null) return null
  const estimated = players - playersGaveUp < ENOUGH
  const width = estimated ? ASSUMED_SPREAD : Math.max(spread, NARROWEST)
  const you = score ?? averageScore
  return {
    mean: averageScore,
    spread: width,
    estimated,
    from: Math.max(0, Math.min(averageScore - 3.2 * width, you - width / 2)),
    to: Math.min(1000, Math.max(averageScore + 3.2 * width, you + width / 2)),
  }
}

/** Height of the curve at a score, from 0 to 1. */
export const heightAt = ({ mean, spread }: Curve, score: number) => Math.exp(-((score - mean) ** 2) / (2 * spread ** 2))

const people = (n: number) => `${n.toLocaleString()} ${n === 1 ? 'player' : 'players'}`

export function headlineOf({ gaveUp, beat, players, playersGaveUp }: Standing) {
  if (players === 1) return gaveUp ? "You're the first to try today's puzzle" : "You're the first to finish today's puzzle"
  if (gaveUp) return `${Math.round((100 * (players - playersGaveUp)) / players)}% of players made it today`
  if (!beat) return "You finished today's puzzle"
  return `You did better than ${beat}% of players`
}

export function detailOf({ players, playersGaveUp, averageClicks, averageSeconds }: Standing) {
  if (players === 1) return 'Come back later to see how everyone else did.'
  const parts = [`${people(players)} so far.`]
  if (averageClicks !== null && averageSeconds !== null) {
    parts.push(`On average they took ${averageClicks.toFixed(1)} clicks and ${formatTime(averageSeconds * 1000)}.`)
  }
  if (playersGaveUp) parts.push(`${people(playersGaveUp)} gave up.`)
  return parts.join(' ')
}
