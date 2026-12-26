import { useCallback, useEffect, useState } from 'react'
import { api, messageOf, type Challenge, type Move, type Standing } from '../api'
import { challengeUrl, countClicks, formatTime, loadBest } from '../game'
import { scoreOf, total } from '../score'
import type { Mode } from './Home'
import Comparison from './Comparison'

export interface Outcome extends Challenge {
  won: boolean
  /** Every page visited, in order. */
  route: string[]
  seconds: number
  /** Standing is null until the server has checked the result. */
  daily: { number: number; moves: Move[]; standing: Standing | null } | null
}

interface Props {
  outcome: Outcome
  onReplay: () => void
  /** Null goes to the main menu. */
  onHome: (mode: Mode | null) => void
}

export default function Result({ outcome, onReplay, onHome }: Props) {
  const { start, target, won, route, seconds, daily } = outcome
  const count = route.length - 1
  // Read once on arrival, before this result is saved, so it means "best before this game".
  const [previousBest] = useState(() => (daily ? null : loadBest(outcome)))
  const { standing, error, retry } = useStanding(outcome)
  // The server times and scores the daily puzzle, so wait for it unless it can't answer.
  const local = won && (!daily || error) ? scoreOf(count, seconds) : null
  const points = standing?.score != null ? { clickPoints: standing.clickPoints!, timePoints: standing.timePoints! } : local
  const score = points && total(points)
  const time = formatTime((standing?.seconds ?? seconds) * 1000)
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null)

  const url = daily ? window.location.origin : challengeUrl(outcome)
  const share = () => {
    const result = `${score} points (${countClicks(count)}, ${time})`
    if (!daily) {
      return won
        ? `I linked ${start.title} to ${target.title} for ${result}. Can you beat it?`
        : `Can you link ${start.title} to ${target.title}?`
    }
    const beat = standing?.beat ? `\nBetter than ${standing.beat}% of players` : ''
    return `linked #${daily.number}: ${start.title} to ${target.title}\n${won ? result + beat : 'I gave up. Can you do it?'}`
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${share()}\n${url}`)
      setCopied('yes')
    } catch {
      setCopied('failed')
    }
  }

  return (
    <div className="on-color min-h-dvh bg-visited text-white">
      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-10 sm:py-16">
        <h1 className="max-w-4xl text-[clamp(2.25rem,6vw,4.5rem)] leading-[1.04] font-extrabold tracking-[-0.03em] text-balance wrap-break-word">
          {won
            ? `You linked ${start.title} to ${target.title} in ${countClicks(count)}`
            : `You stopped after ${countClicks(count)}, still looking for ${target.title}`}
        </h1>
        {points ? (
          <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3">
            <p className="bg-find px-4 py-2 text-3xl font-extrabold text-ink tabular-nums sm:text-4xl">{score} points</p>
            <p className="text-lg tabular-nums">
              {points.clickPoints} of 600 for {countClicks(count)}
              <br />
              {points.timePoints} of 400 for a time of {time}
            </p>
          </div>
        ) : (
          !won && <p className="mt-5 text-lg">Time {time}. No score this time.</p>
        )}
        {previousBest !== null && (
          <p className="mt-4 text-lg">
            {score !== null && score > previousBest
              ? `New best, up from ${previousBest}.`
              : `Your best on this pair is ${previousBest} points.`}
          </p>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button className="button button-main" disabled={daily !== null && !standing && !error} onClick={daily ? copy : () => onHome('practice')}>
            {daily ? (copied === 'yes' ? 'Copied' : 'Copy your result') : 'New topics'}
          </button>
          {daily ? (
            <button className="button button-quiet" onClick={() => onHome('practice')}>
              Practice with other topics
            </button>
          ) : (
            <>
              <button className="button button-quiet" onClick={onReplay}>
                Play this pair again
              </button>
              <button className="button button-quiet" onClick={copy}>
                {copied === 'yes' ? 'Copied' : 'Copy challenge link'}
              </button>
            </>
          )}
          <button className="button button-quiet" onClick={() => onHome(null)}>
            Main menu
          </button>
        </div>
        {copied === 'failed' && (
          <p role="status" className="mt-3">
            Your browser blocked copying. Here's the link: <span className="select-all">{url}</span>
          </p>
        )}

        {daily && (
          <section className="mt-14" aria-live="polite">
            {standing ? (
              <Comparison standing={standing} />
            ) : error ? (
              <>
                <h2 className="text-xl font-bold">Your result isn't ranked yet</h2>
                <p className="mt-2 mb-4 max-w-lg">{error}</p>
                <button className="button button-quiet" onClick={retry}>
                  Try again
                </button>
              </>
            ) : (
              <p>Comparing you with everyone else who played today.</p>
            )}
          </section>
        )}

        <div className="mt-14 grid gap-12 md:grid-cols-2">
          <section>
            <h2 className="mb-4 text-xl font-bold">Your route</h2>
            <Route titles={route} target={target.title} />
          </section>
          <ShortRoute outcome={outcome} />
        </div>
      </main>
    </div>
  )
}

/** Sends a finished daily game to be checked and ranked. Sending it twice is harmless. */
function useStanding({ daily, won }: Outcome) {
  const [standing, setStanding] = useState(daily?.standing ?? null)
  const [error, setError] = useState<string | null>(null)

  const send = useCallback(async () => {
    if (!daily) return
    setError(null)
    try {
      setStanding(await api.finishDaily(daily.number, daily.moves, !won))
    } catch (e) {
      setError(messageOf(e))
    }
    // An outcome never changes once it's on screen.
  }, [])

  useEffect(() => {
    if (!daily?.standing) send()
  }, [send])

  return { standing, error, retry: send }
}

function Route({ titles, target }: { titles: string[]; target: string }) {
  return (
    <ol className="text-lg">
      {titles.map((title, i) => (
        <li key={i} className="border-l-3 border-white/50 pb-4 pl-5 leading-tight last:pb-0">
          <span className={title === target ? 'bg-find px-1.5 py-0.5 font-bold text-ink' : 'underline underline-offset-4'}>
            {title}
          </span>
        </li>
      ))}
    </ol>
  )
}

function ShortRoute({ outcome }: { outcome: Outcome }) {
  const { start, target, won, route } = outcome
  const [state, setState] = useState<'idle' | 'searching' | { titles: string[] } | { error: string }>('idle')

  // Nothing can beat a single click.
  if (won && route.length === 2) return null

  const search = async () => {
    setState('searching')
    try {
      setState({ titles: await api.route(start.title, target.title) })
    } catch (e) {
      setState({ error: messageOf(e) })
    }
  }

  return (
    <section aria-live="polite">
      <h2 className="mb-4 text-xl font-bold">
        {typeof state === 'object' && 'titles' in state && state.titles.length
          ? `A route in ${countClicks(state.titles.length - 1)}`
          : 'Is there a short route?'}
      </h2>
      {typeof state === 'object' && 'titles' in state ? (
        state.titles.length ? (
          <Route titles={state.titles} target={target.title} />
        ) : (
          <p className="max-w-sm">We didn't find one of three clicks or fewer. This was a hard pair.</p>
        )
      ) : (
        <>
          <p className="mb-4 max-w-sm">
            {typeof state === 'object' ? state.error : 'We can look for a way to do it in three clicks or fewer.'}
          </p>
          <button className="button button-quiet" disabled={state === 'searching'} onClick={search}>
            {state === 'searching' ? 'Looking for a route' : 'Show a short route'}
          </button>
        </>
      )}
    </section>
  )
}
