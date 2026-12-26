import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { api, messageOf, type Challenge, type Daily, type Topic } from '../api'
import NextPuzzle from './NextPuzzle'
import TopicPicker from './TopicPicker'

export type Mode = 'daily' | 'practice'
type Side = 'start' | 'target'

interface Props {
  /** Null shows the main menu. */
  mode: Mode | null
  onMode: (mode: Mode | null) => void
  onPractice: (challenge: Challenge) => void
  onPlayDaily: (daily: Daily) => Promise<void>
  onReview: (daily: Daily) => void
}

/** The main menu, then the topics for the mode you pick. */
export default function Home({ mode, onMode, onPractice, onPlayDaily, onReview }: Props) {
  // Loaded on the menu so the topics are ready when you open the daily puzzle.
  const [daily, setDaily] = useState<Daily | null>(null)
  const [error, setError] = useState<string | null>(null)
  const loadDaily = useCallback(() => {
    setError(null)
    api.daily().then(setDaily, (e) => setError(messageOf(e)))
  }, [])
  useEffect(loadDaily, [loadDaily])

  // The browser's back button goes from the topics to the menu.
  useEffect(() => {
    const toMenu = () => onMode(null)
    window.addEventListener('popstate', toMenu)
    return () => window.removeEventListener('popstate', toMenu)
  }, [onMode])

  const enter = (next: Mode) => {
    window.history.pushState(null, '')
    window.scrollTo(0, 0)
    onMode(next)
  }

  return (
    <div className="on-color min-h-dvh bg-link text-white">
      <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 py-6 sm:px-10 sm:py-8">
        {mode === null ? (
          <Menu daily={daily} onEnter={enter} />
        ) : (
          <>
            <header className="flex items-center justify-between gap-6">
              <h1 className="text-2xl font-extrabold">{mode === 'daily' ? 'Daily puzzle' : 'Practice'}</h1>
              <button
                className="min-h-11 font-semibold underline underline-offset-4 hover:text-find"
                onClick={() => onMode(null)}
              >
                Main menu
              </button>
            </header>
            {mode === 'daily' ? (
              <DailyPanel daily={daily} loadError={error} onReload={loadDaily} onPlay={onPlayDaily} onReview={onReview} />
            ) : (
              <PracticePanel onStart={onPractice} />
            )}
          </>
        )}
      </div>
    </div>
  )
}

function Menu({ daily, onEnter }: { daily: Daily | null; onEnter: (mode: Mode) => void }) {
  const option = 'flex min-h-44 flex-col items-start rounded-sm p-6 text-left sm:p-8'
  const played = Boolean(daily?.standing)
  return (
    <main className="flex grow flex-col justify-center gap-10 py-6 sm:gap-14">
      <div>
        <h1 className="text-[clamp(5rem,21vw,15rem)] leading-[0.95] font-extrabold tracking-[-0.05em] underline decoration-find decoration-[0.06em] underline-offset-[0.1em]">
          linked
        </h1>
        <p className="mt-10 max-w-xl text-lg text-balance sm:mt-14 sm:text-xl">
          Get from one Wikipedia topic to another using only the links in each article. Fewer clicks and a faster time
          score higher.
        </p>
      </div>
      <nav aria-label="Game modes" className="grid gap-4 md:grid-cols-2">
        <button className={`${option} bg-find text-ink hover:bg-white`} onClick={() => onEnter('daily')}>
          <span className="text-3xl font-extrabold tracking-tight sm:text-4xl">Daily puzzle</span>
          <span className="mt-3 max-w-sm">
            {played
              ? "You've played today. See how you did against everyone else."
              : 'The same two topics for everyone, with one attempt. See how you did against all players.'}
          </span>
          {/* Keeps its space while loading, so nothing jumps. */}
          <span className="mt-auto min-h-6 pt-3 font-semibold">
            {daily && (played ? <NextPuzzle at={daily.nextAt} /> : `Puzzle #${daily.number}`)}
          </span>
        </button>
        <button className={`${option} border-2 border-white hover:bg-white hover:text-ink`} onClick={() => onEnter('practice')}>
          <span className="text-3xl font-extrabold tracking-tight sm:text-4xl">Practice</span>
          <span className="mt-3 max-w-sm">Random topics, or choose your own. Play as many as you like.</span>
        </button>
      </nav>
    </main>
  )
}

interface DailyPanelProps {
  daily: Daily | null
  loadError: string | null
  onReload: () => void
  onPlay: Props['onPlayDaily']
  onReview: Props['onReview']
}

function DailyPanel({ daily, loadError, onReload, onPlay, onReview }: DailyPanelProps) {
  const [startError, setStartError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const error = startError ?? loadError

  const play = async () => {
    if (!daily) return
    setStarting(true)
    setStartError(null)
    try {
      await onPlay(daily)
    } catch (e) {
      setStartError(messageOf(e))
      setStarting(false)
    }
  }

  return (
    <>
      <Pair pair={daily} busy={!daily && !error} slot={(side) => <TopicSlot topic={daily?.[side] ?? null} side={side} />} />
      <footer className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {daily?.standing ? (
          <button className="button button-main" onClick={() => onReview(daily)}>
            See how you did
          </button>
        ) : daily ? (
          <button className="button button-main button-large" disabled={starting} onClick={play}>
            {daily.elapsed === null ? 'Begin' : 'Continue'}
          </button>
        ) : (
          error && (
            <button className="button button-main" onClick={onReload}>
              Try again
            </button>
          )
        )}
        {error ? (
          <p role="alert" className="font-semibold text-find">
            {error}
          </p>
        ) : (
          daily && (
            <p>
              {daily.standing ? (
                <NextPuzzle at={daily.nextAt} />
              ) : daily.elapsed === null ? (
                'You have one attempt. The clock starts when you begin.'
              ) : (
                'The clock is still running.'
              )}
            </p>
          )
        )}
      </footer>
    </>
  )
}

/** Shared practice links look like /?from=Banana&to=Moon */
async function firstPractice(): Promise<Challenge> {
  const params = new URLSearchParams(window.location.search)
  const from = params.get('from')
  const to = params.get('to')
  if (from && to) {
    const [start, target] = await Promise.all([api.topic(from), api.topic(to)])
    if (start.title !== target.title) return { start, target }
  }
  return api.challenge()
}

function PracticePanel({ onStart }: { onStart: (challenge: Challenge) => void }) {
  const [pair, setPair] = useState<Challenge | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Side | null>(null)
  const latest = useRef(0)

  const load = useCallback(async (request: () => Promise<Challenge>) => {
    const id = ++latest.current
    setLoading(true)
    setError(null)
    try {
      const next = await request()
      if (id === latest.current) setPair(next)
    } catch (e) {
      if (id === latest.current) setError(messageOf(e))
    } finally {
      if (id === latest.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load(firstPractice)
  }, [load])

  const choose = (side: Side, title: string) => {
    if (!pair) return
    setEditing(null)
    load(async () => {
      const topic = await api.topic(title)
      const next = { ...pair, [side]: topic }
      if (next.start.title === next.target.title) throw new Error('Pick two different topics.')
      return next
    })
  }

  const slot = (side: Side) => (
    <TopicSlot
      topic={pair?.[side] ?? null}
      side={side}
      editing={editing === side}
      onEdit={() => setEditing(side)}
      onCancel={() => setEditing(null)}
      onChoose={(title) => choose(side, title)}
    />
  )

  return (
    <>
      <Pair pair={pair} busy={loading} slot={slot} />
      <footer className="flex flex-wrap items-center gap-3">
        <button
          className="button button-main button-large"
          disabled={!pair || loading}
          onClick={() => pair && onStart(pair)}
        >
          Begin
        </button>
        <button
          className="button button-quiet"
          disabled={loading}
          onClick={() => {
            setEditing(null)
            load(api.challenge)
          }}
        >
          New topics
        </button>
        <p role="alert" className="font-semibold text-find">
          {error}
        </p>
      </footer>
    </>
  )
}

function Pair({ pair, busy, slot }: { pair: Challenge | null; busy: boolean; slot: (side: Side) => ReactNode }) {
  return (
    <main className="flex grow flex-col justify-center py-10">
      <div aria-busy={busy} className={busy && pair ? 'opacity-60' : undefined}>
        {slot('start')}
        <Connector key={pair && `${pair.start.title}|${pair.target.title}`} />
        <div className="sm:pl-[28%]">{slot('target')}</div>
      </div>
    </main>
  )
}

function TopicSlot({
  topic,
  side,
  editing = false,
  onEdit,
  onCancel,
  onChoose,
}: {
  topic: Topic | null
  side: Side
  editing?: boolean
  onEdit?: () => void
  onCancel?: () => void
  onChoose?: (title: string) => void
}) {
  const label = side === 'start' ? 'Start' : 'Finish'
  if (editing && onCancel && onChoose) return <TopicPicker label={label} onCancel={onCancel} onChoose={onChoose} />
  if (!topic) {
    return (
      <div className="min-h-32" aria-hidden>
        <div className="h-16 w-3/5 bg-white/15 sm:h-20" />
      </div>
    )
  }
  return (
    <section className="flex min-h-32 items-start gap-4 sm:gap-6">
      {topic.thumbnail && (
        <img
          src={topic.thumbnail}
          alt=""
          className="mt-1 size-20 shrink-0 rounded-sm bg-white object-cover sm:size-28"
        />
      )}
      <div className="min-w-0">
        <h2 className="text-[clamp(2.25rem,7vw,5.25rem)] leading-[1.02] font-extrabold tracking-[-0.03em] wrap-break-word underline decoration-[0.055em] underline-offset-[0.12em]">
          <span className="sr-only">{label}: </span>
          {topic.title}
        </h2>
        <p className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span>{topic.description}</span>
          {onEdit && (
            <button className="-my-2 py-2 font-semibold underline underline-offset-4 hover:text-find" onClick={onEdit}>
              {side === 'start' ? 'Change start' : 'Change finish'}
            </button>
          )}
        </p>
      </div>
    </section>
  )
}

function Connector() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="connector my-3 h-16 w-1/2 sm:my-4 sm:ml-[8%] sm:h-24 sm:w-[24%]"
    >
      <path
        d="M2 2 C 2 90, 98 10, 98 98"
        fill="none"
        stroke="var(--color-find)"
        strokeWidth="4"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
