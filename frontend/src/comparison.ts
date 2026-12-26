import type { Standing } from './api'

export interface Row {
  label: string
  players: number
  you: boolean
}

const MAX_ROWS = 12

/** One row per click count with no gaps, long tails grouped, and people who gave up last. */
export function rowsOf({ counts, clicks, gaveUp, playersGaveUp }: Standing): Row[] {
  const rows: Row[] = []
  if (counts.length) {
    const first = counts[0].clicks
    const last = counts[counts.length - 1].clicks
    const cap = Math.min(last, first + MAX_ROWS - 1)
    for (let n = first; n <= cap; n++) {
      const grouped = n === cap && last > cap
      const matches = (value: number) => (grouped ? value >= n : value === n)
      rows.push({
        label: grouped ? `${n} or more` : String(n),
        players: counts.filter((c) => matches(c.clicks)).reduce((sum, c) => sum + c.players, 0),
        you: !gaveUp && matches(clicks),
      })
    }
  }
  if (playersGaveUp) rows.push({ label: 'Gave up', players: playersGaveUp, you: gaveUp })
  return rows
}

const people = (n: number) => `${n.toLocaleString()} ${n === 1 ? 'player' : 'players'}`

export function headlineOf({ gaveUp, beat, players, playersGaveUp }: Standing) {
  if (players === 1) return gaveUp ? "You're the first to try today's puzzle" : "You're the first to finish today's puzzle"
  if (gaveUp) return `${Math.round((100 * (players - playersGaveUp)) / players)}% of players made it today`
  if (!beat) return "You finished today's puzzle"
  return `You did better than ${beat}% of players`
}

export function detailOf({ gaveUp, players, tied, average }: Standing) {
  if (players === 1) return 'Come back later to see how everyone else did.'
  const parts = [`${people(players)} so far.`]
  if (average !== null) parts.push(`The average is ${average} clicks.`)
  if (!gaveUp && tied) parts.push(`You tied with ${people(tied)}.`)
  return parts.join(' ')
}
