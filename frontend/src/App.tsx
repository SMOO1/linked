import { useEffect, useReducer, useState } from 'react'
import type { Challenge } from './api'
import Home from './components/Home'
import Play from './components/Play'
import Result from './components/Result'
import { loadGame, reduce, saveBest, saveGame } from './game'

export default function App() {
  const [game, dispatch] = useReducer(reduce, null, loadGame)
  // Remembered so that leaving a game returns to the pair you were playing.
  const [pair, setPair] = useState<Challenge | null>(null)

  useEffect(() => {
    saveGame(game)
    if (game?.status === 'won') saveBest(game)
  }, [game])

  const status = game?.status
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [status])

  const start = (challenge: Challenge) => {
    window.history.replaceState(null, '', '/')
    setPair(challenge)
    dispatch({ type: 'start', challenge, now: Date.now() })
  }

  if (!game) return <Home initial={pair} onStart={start} />
  if (game.status === 'playing') return <Play key={game.startedAt} game={game} dispatch={dispatch} />
  return (
    <Result
      game={game}
      onReplay={() => start({ start: game.start, target: game.target })}
      onNew={() => {
        setPair(null)
        dispatch({ type: 'leave' })
      }}
    />
  )
}
