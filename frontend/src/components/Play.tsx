import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type MouseEvent } from 'react'
import { api, messageOf, type Article } from '../api'
import { useNoFind } from '../useNoFind'
import { clicks, countClicks, currentTitle, formatTime, type Action, type Game } from '../game'

export default function Play({ game, dispatch }: { game: Game; dispatch: Dispatch<Action> }) {
  const [article, setArticle] = useState<Article | null>(null)
  const [pending, setPending] = useState<string | null>(null)
  const [failure, setFailure] = useState<{ message: string; retry: () => void } | null>(null)
  const busy = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const { covered, warning } = useNoFind()

  /** Loads a page, and only counts the move once it has arrived. */
  const open = useCallback(async (title: string, onLoaded: (article: Article) => void) => {
    if (busy.current) return
    busy.current = true
    setPending(title)
    setFailure(null)
    try {
      const next = await api.article(title)
      setArticle(next)
      onLoaded(next)
      window.scrollTo(0, 0)
      heading.current?.focus({ preventScroll: true })
    } catch (e) {
      setFailure({ message: messageOf(e), retry: () => open(title, onLoaded) })
    } finally {
      busy.current = false
      setPending(null)
    }
  }, [])

  const goBack = useCallback(() => {
    const previous = game.stack[game.stack.length - 2]
    if (previous) open(previous, () => dispatch({ type: 'back' }))
  }, [game.stack, open, dispatch])

  // Runs once: later pages are opened by clicks.
  const first = useRef(currentTitle(game))
  useEffect(() => {
    open(first.current, () => {})
  }, [open])

  // The browser's own back button would leave the game, so make it act like "Go back".
  useEffect(() => {
    if (!window.history.state?.playing) window.history.pushState({ playing: true }, '')
  }, [])
  useEffect(() => {
    const onPop = () => {
      window.history.pushState({ playing: true }, '')
      goBack()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [goBack])

  const onArticleClick = (event: MouseEvent) => {
    const link = (event.target as Element).closest('a')
    if (!link) return
    event.preventDefault()
    const title = link.dataset.wiki
    if (title) open(title, (next) => dispatch({ type: 'visit', link: title, title: next.title, now: Date.now() }))
  }

  const giveUp = () => {
    if (game.daily && !window.confirm("Give up on today's puzzle? You only get one attempt a day.")) return
    dispatch({ type: 'giveUp', now: Date.now() })
  }

  return (
    <div>
      <header className="on-color sticky top-0 z-10 bg-link shadow-[0_2px_0_var(--color-ink)] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 sm:px-6">
          <p className="font-semibold tabular-nums" aria-live="polite">
            {countClicks(clicks(game))}
          </p>
          <Timer startedAt={game.startedAt} />
          <div className="ml-auto flex gap-5">
            <button
              className="min-h-11 font-semibold underline underline-offset-4 disabled:no-underline disabled:opacity-50"
              disabled={game.stack.length < 2 || pending !== null}
              title="Going back counts as a click"
              onClick={goBack}
            >
              Go back
            </button>
            <button
              className="min-h-11 font-semibold underline underline-offset-4"
              onClick={giveUp}
            >
              Give up
            </button>
          </div>
        </div>
        <div className="bg-find text-ink">
          <p className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 text-xl leading-tight sm:px-6 sm:text-3xl">
            {game.target.thumbnail && (
              <img src={game.target.thumbnail} alt="" className="size-10 shrink-0 rounded-sm object-cover sm:size-12" />
            )}
            <span className="min-w-0 wrap-break-word">
              Looking for: <strong className="font-extrabold">{game.target.title}</strong>
            </span>
          </p>
        </div>
        <div className="h-1 overflow-hidden bg-find" role="status">
          {pending && (
            <>
              <span className="sr-only">Opening {pending}</span>
              <div className="loading-bar h-full w-1/3 bg-link" />
            </>
          )}
        </div>
        {warning && (
          <p role="alert" className="bg-ink px-4 py-2 text-center font-semibold text-white">
            Searching the page is off in linked. You'll have to spot the link yourself.
          </p>
        )}
      </header>

      <div className="mx-auto max-w-7xl gap-12 px-4 sm:px-6 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="border-b border-mist py-4 lg:sticky lg:top-33 lg:max-h-[calc(100dvh-8.25rem)] lg:self-start lg:overflow-y-auto lg:border-0 lg:py-8">
          <Trail game={game} />
          <details className="mt-3 lg:mt-8" open={window.innerWidth >= 1024}>
            <summary className="cursor-pointer py-1 font-semibold">What is {game.target.title}?</summary>
            {game.target.thumbnail && (
              <img src={game.target.thumbnail} alt="" className="mt-2 max-h-40 max-w-full rounded-sm" />
            )}
            <p className="mt-2 text-sm leading-relaxed">
              {game.target.extract ?? game.target.description ?? 'Wikipedia has no summary for this one.'}
            </p>
          </details>
        </aside>

        <main className="relative py-6 lg:py-8">
          {covered && (
            <button className="fixed inset-x-0 top-1/2 z-[5] mx-auto min-h-12 w-fit rounded-sm bg-link px-6 py-3 font-semibold text-white">
              Click to show the article
            </button>
          )}
          {failure && (
            <div role="alert" className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 bg-find px-4 py-3 font-semibold">
              {failure.message} That didn't count as a click.
              <button className="underline underline-offset-4" onClick={failure.retry}>
                Try again
              </button>
            </div>
          )}
          {article && (
            <article className={covered ? 'invisible' : pending ? 'opacity-50' : undefined}>
              <h1
                ref={heading}
                tabIndex={-1}
                className="mb-5 text-4xl leading-tight font-extrabold tracking-tight text-balance wrap-break-word outline-none sm:text-5xl"
              >
                {article.title}
              </h1>
              <ArticleBody html={article.html} path={game.path} onClick={onArticleClick} />
              <Credit title={article.title} />
            </article>
          )}
        </main>
      </div>
    </div>
  )
}

/** Separate so the timer and loading state never re-render a large article. */
function ArticleBody({ html, path, onClick }: { html: string; path: string[]; onClick: (e: MouseEvent) => void }) {
  const body = useRef<HTMLDivElement>(null)
  const content = useMemo(() => ({ __html: html }), [html])

  useEffect(() => {
    const seen = new Set(path)
    body.current?.querySelectorAll<HTMLAnchorElement>('a[data-wiki]').forEach((link) => {
      link.classList.toggle('visited', seen.has(link.dataset.wiki!))
    })
  }, [html, path])

  return <div ref={body} className="article flow-root max-w-[54rem]" onClick={onClick} dangerouslySetInnerHTML={content} />
}

function Trail({ game }: { game: Game }) {
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    list.current?.scrollTo({ left: list.current.scrollWidth })
  }, [game.path])

  return (
    <nav aria-label="Your route so far">
      <ol ref={list} className="flex gap-3 overflow-x-auto pb-1 whitespace-nowrap lg:block lg:whitespace-normal">
        {game.path.map((title, i) => {
          const here = i === game.path.length - 1
          return (
            <li
              key={i}
              aria-current={here ? 'page' : undefined}
              className="flex items-center gap-3 lg:relative lg:block lg:border-l-3 lg:border-visited lg:pb-3 lg:pl-4"
            >
              {i > 0 && <span aria-hidden className="h-[3px] w-5 bg-visited lg:hidden" />}
              <span className={here ? 'font-bold' : 'text-visited underline underline-offset-4'}>{title}</span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function Timer({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [])
  return (
    <p className="tabular-nums" role="timer">
      {formatTime(now - startedAt)}
    </p>
  )
}

function Credit({ title }: { title: string }) {
  const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`
  return (
    <p className="mt-12 max-w-[54rem] border-t border-mist pt-4 pb-8 text-sm">
      Adapted from{' '}
      <a className="underline" href={url} target="_blank" rel="noreferrer">
        “{title}” on Wikipedia
      </a>{' '}
      by its contributors, under{' '}
      <a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
        CC BY-SA 4.0
      </a>
      . Shortened and restyled for this game.
    </p>
  )
}
