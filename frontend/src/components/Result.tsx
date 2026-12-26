import { useState } from 'react'
import { api, messageOf } from '../api'
import { challengeUrl, clicks, countClicks, formatTime, loadBest, type Game } from '../game'

export default function Result({ game, onReplay, onNew }: { game: Game; onReplay: () => void; onNew: () => void }) {
  // Read once on arrival, before this result is saved, so it means "best before this game".
  const [previousBest] = useState(() => loadBest(game))
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null)
  const won = game.status === 'won'
  const count = clicks(game)
  const url = challengeUrl(game)

  const copy = async () => {
    const text = won
      ? `I linked ${game.start.title} to ${game.target.title} in ${countClicks(count)}. Can you beat it?\n${url}`
      : `Can you link ${game.start.title} to ${game.target.title}?\n${url}`
    try {
      await navigator.clipboard.writeText(text)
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
            ? `You linked ${game.start.title} to ${game.target.title} in ${countClicks(count)}`
            : `You stopped after ${countClicks(count)}, still looking for ${game.target.title}`}
        </h1>
        <p className="mt-5 text-lg">
          Time {formatTime((game.endedAt ?? game.startedAt) - game.startedAt)}.{' '}
          {won && previousBest !== null && count < previousBest && `New best, down from ${previousBest}.`}
          {previousBest !== null && !(won && count < previousBest) && `Your best on this pair is ${countClicks(previousBest)}.`}
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button className="button button-main" onClick={onNew}>
            New topics
          </button>
          <button className="button button-quiet" onClick={onReplay}>
            Play this pair again
          </button>
          <button className="button button-quiet" onClick={copy}>
            {copied === 'yes' ? 'Copied' : 'Copy challenge link'}
          </button>
        </div>
        {copied === 'failed' && (
          <p role="status" className="mt-3">
            Your browser blocked copying. Here's the link: <span className="select-all">{url}</span>
          </p>
        )}

        <div className="mt-14 grid gap-12 md:grid-cols-2">
          <section>
            <h2 className="mb-4 text-xl font-bold">Your route</h2>
            <Route titles={game.path} target={game.target.title} />
          </section>
          <ShortRoute game={game} />
        </div>
      </main>
    </div>
  )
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

function ShortRoute({ game }: { game: Game }) {
  const [state, setState] = useState<'idle' | 'searching' | { titles: string[] } | { error: string }>('idle')
  const count = clicks(game)

  // Nothing can beat a single click.
  if (game.status === 'won' && count === 1) return null

  const search = async () => {
    setState('searching')
    try {
      setState({ titles: await api.route(game.start.title, game.target.title) })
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
          <Route titles={state.titles} target={game.target.title} />
        ) : (
          <p className="max-w-sm">We didn't find one of three clicks or fewer. This was a hard pair.</p>
        )
      ) : (
        <>
          <p className="mb-4 max-w-sm">
            {typeof state === 'object'
              ? state.error
              : 'We can look for a way to do it in three clicks or fewer. Skip this if you want to play the pair again.'}
          </p>
          <button className="button button-quiet" disabled={state === 'searching'} onClick={search}>
            {state === 'searching' ? 'Looking for a route' : 'Show a short route'}
          </button>
        </>
      )}
    </section>
  )
}
