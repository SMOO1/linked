import { useCallback, useEffect, useRef, useState } from 'react'
import { api, messageOf, type Challenge, type Topic } from '../api'
import TopicPicker from './TopicPicker'

type Side = 'start' | 'target'

/** A shared link looks like /?from=Banana&to=Moon */
async function firstChallenge(): Promise<Challenge> {
  const params = new URLSearchParams(window.location.search)
  const from = params.get('from')
  const to = params.get('to')
  if (from && to && from !== to) {
    const [start, target] = await Promise.all([api.topic(from), api.topic(to)])
    if (start.title !== target.title) return { start, target }
  }
  return api.challenge()
}

export default function Home({ initial, onStart }: { initial: Challenge | null; onStart: (c: Challenge) => void }) {
  const [pair, setPair] = useState(initial)
  const [loading, setLoading] = useState(!initial)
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
    if (!initial) load(firstChallenge)
  }, [initial, load])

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
    <div className="on-color min-h-dvh bg-link text-white">
      <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 py-6 sm:px-10 sm:py-8">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-10">
          <h1 className="text-2xl font-extrabold underline decoration-find decoration-4 underline-offset-4">linked</h1>
          <p className="max-w-md text-balance">
            Get from one Wikipedia topic to the other using only the links in each article. Fewest clicks wins.
          </p>
        </header>

        <main className="flex grow flex-col justify-center py-10">
          <div aria-busy={loading} className={loading && pair ? 'opacity-60' : undefined}>
            {slot('start')}
            <Connector key={pair && `${pair.start.title}|${pair.target.title}`} />
            <div className="sm:pl-[28%]">{slot('target')}</div>
          </div>
        </main>

        <footer className="flex flex-wrap items-center gap-3">
          <button className="button button-main" disabled={!pair || loading} onClick={() => pair && onStart(pair)}>
            Start playing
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
      </div>
    </div>
  )
}

function TopicSlot({
  topic,
  side,
  editing,
  onEdit,
  onCancel,
  onChoose,
}: {
  topic: Topic | null
  side: Side
  editing: boolean
  onEdit: () => void
  onCancel: () => void
  onChoose: (title: string) => void
}) {
  const label = side === 'start' ? 'Start' : 'Finish'
  if (editing) return <TopicPicker label={label} onCancel={onCancel} onChoose={onChoose} />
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
          <button className="-my-2 py-2 font-semibold underline underline-offset-4 hover:text-find" onClick={onEdit}>
            {side === 'start' ? 'Change start' : 'Change finish'}
          </button>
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
