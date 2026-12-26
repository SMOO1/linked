import type { Challenge, Move } from './api'
import { scoreOf, total } from './score'

export interface Game extends Challenge {
  /** The puzzle number, or null for a practice game. */
  daily: number | null
  status: 'playing' | 'won' | 'gaveUp'
  /** Every page seen, in order, including ones returned to. Each entry after the first cost a click. */
  path: string[]
  /** Pages "Go back" can return to. The last entry is the current page. */
  stack: string[]
  /** What was clicked at each step. The server replays these to check a daily result. */
  moves: Move[]
  startedAt: number
  endedAt: number | null
}

export type Action =
  | { type: 'start'; challenge: Challenge; daily: number | null; now: number }
  | { type: 'resume'; game: Game }
  | { type: 'visit'; link: string; title: string; now: number }
  | { type: 'back' }
  | { type: 'giveUp'; now: number }
  | { type: 'leave' }

export const clicks = (game: Game) => game.path.length - 1
export const currentTitle = (game: Game) => game.path[game.path.length - 1]

export function reduce(game: Game | null, action: Action): Game | null {
  if (action.type === 'start') {
    const { start, target } = action.challenge
    return {
      start,
      target,
      daily: action.daily,
      status: 'playing',
      path: [start.title],
      stack: [start.title],
      moves: [],
      startedAt: action.now,
      endedAt: null,
    }
  }
  if (action.type === 'resume') return action.game
  if (action.type === 'leave') return null
  if (!game || game.status !== 'playing') return game

  switch (action.type) {
    case 'visit': {
      // A redirect can lead back to the page you're on. That isn't a move.
      if (action.title === currentTitle(game)) return game
      const won = action.title === game.target.title
      return {
        ...game,
        path: [...game.path, action.title],
        stack: [...game.stack, action.title],
        moves: [...game.moves, action.link],
        status: won ? 'won' : 'playing',
        endedAt: won ? action.now : null,
      }
    }
    case 'back': {
      if (game.stack.length < 2) return game
      const stack = game.stack.slice(0, -1)
      return { ...game, stack, path: [...game.path, stack[stack.length - 1]], moves: [...game.moves, null] }
    }
    case 'giveUp':
      return { ...game, status: 'gaveUp', endedAt: action.now }
  }
}

export function formatTime(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export const secondsOf = (game: Game) => Math.floor(((game.endedAt ?? game.startedAt) - game.startedAt) / 1000)

export const countClicks = (n: number) => `${n} ${n === 1 ? 'click' : 'clicks'}`

export function challengeUrl({ start, target }: Challenge) {
  const url = new URL(window.location.origin)
  url.searchParams.set('from', start.title)
  url.searchParams.set('to', target.title)
  return url.toString()
}

// Storage can be unavailable (private windows, blocked cookies). The game works without it.
function read<T>(storage: () => Storage, key: string): T | null {
  try {
    return JSON.parse(storage().getItem(key) ?? 'null')
  } catch {
    return null
  }
}
function write(storage: () => Storage, key: string, value: unknown) {
  try {
    storage().setItem(key, JSON.stringify(value))
  } catch {
    // Nothing to do: the game just won't be remembered.
  }
}

const session = () => window.sessionStorage
const local = () => window.localStorage

export const loadGame = () => read<Game>(session, 'linked:game:2')
export function saveGame(game: Game | null) {
  write(session, 'linked:game:2', game)
  // The daily puzzle is one attempt, so it also has to survive closing the tab.
  if (game?.daily) write(local, 'linked:daily', game)
}
export function loadDaily(number: number) {
  const game = read<Game>(local, 'linked:daily')
  return game?.daily === number ? game : null
}

const bestKey = (c: Challenge) => `linked:best-score:${JSON.stringify([c.start.title, c.target.title])}`
export const loadBest = (c: Challenge) => read<number>(local, bestKey(c))
export function saveBest(game: Game) {
  const best = loadBest(game)
  const score = total(scoreOf(clicks(game), secondsOf(game)))
  if (best === null || score > best) write(local, bestKey(game), score)
}
