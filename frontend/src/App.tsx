import { useEffect, useReducer, useState } from 'react'
import { api, type Challenge, type Daily } from './api'
import Home, { type Mode } from './components/Home'
import Play from './components/Play'
import Result, { type Outcome } from './components/Result'
import { loadDaily, loadGame, reduce, saveBest, saveGame, type Game } from './game'

/** Shared practice links look like /?from=Banana&to=Moon */
const isShared = () => new URLSearchParams(window.location.search).has('from')

const outcomeOf = (game: Game): Outcome => ({
  start: game.start,
  target: game.target,
  won: game.status === 'won',
  route: game.path,
  seconds: ((game.endedAt ?? game.startedAt) - game.startedAt) / 1000,
  daily: game.daily ? { number: game.daily, moves: game.moves, standing: null } : null,
})

export default function App() {
  const [game, dispatch] = useReducer(reduce, null, loadGame)
  // Today's result, opened again from the home page.
  const [review, setReview] = useState<Outcome | null>(null)
  const [mode, setMode] = useState<Mode>(() => (isShared() ? 'practice' : 'daily'))

  useEffect(() => {
    saveGame(game)
    if (game?.status === 'won' && !game.daily) saveBest(game)
  }, [game])

  const screen = review ? 'review' : game?.status
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [screen])

  const practice = (challenge: Challenge) => {
    window.history.replaceState(null, '', '/')
    dispatch({ type: 'start', challenge, daily: null, now: Date.now() })
  }

  const playDaily = async ({ number, start, target }: Daily) => {
    const { elapsed } = await api.startDaily(number)
    const saved = loadDaily(number)
    if (saved) dispatch({ type: 'resume', game: saved })
    else dispatch({ type: 'start', challenge: { start, target }, daily: number, now: Date.now() - elapsed * 1000 })
  }

  const goHome = (next: Mode) => {
    setMode(next)
    setReview(null)
    dispatch({ type: 'leave' })
  }

  const outcome = review ?? (game && game.status !== 'playing' ? outcomeOf(game) : null)
  if (outcome) {
    return <Result outcome={outcome} onReplay={() => practice(outcome)} onHome={goHome} />
  }
  if (game) return <Play key={game.startedAt} game={game} dispatch={dispatch} />
  return (
    <Home
      mode={mode}
      onMode={setMode}
      onPractice={practice}
      onPlayDaily={playDaily}
      onReview={({ start, target, number, standing }) =>
        standing &&
        setReview({
          start,
          target,
          won: !standing.gaveUp,
          route: standing.route,
          seconds: standing.seconds,
          daily: { number, moves: [], standing },
        })
      }
    />
  )
}
