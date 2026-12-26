import { useEffect, useId, useState, type FormEvent } from 'react'
import { api, messageOf, type Topic } from '../api'

export default function TopicPicker({
  label,
  onChoose,
  onCancel,
}: {
  label: string
  onChoose: (title: string) => void
  onCancel: () => void
}) {
  const id = useId()
  const [text, setText] = useState('')
  const [results, setResults] = useState<Topic[]>([])
  const [note, setNote] = useState('')
  const query = text.trim()

  useEffect(() => {
    if (!query) {
      setResults([])
      setNote('')
      return
    }
    const abort = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const found = await api.search(query, abort.signal)
        setResults(found)
        setNote(found.length ? '' : 'No article starts with that. Check the spelling.')
      } catch (e) {
        if (!abort.signal.aborted) setNote(messageOf(e))
      }
    }, 250)
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [query])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    // Prefer what was typed over the first suggestion, in case the list is a keystroke behind.
    const match = results.find((r) => r.title.toLowerCase() === query.toLowerCase()) ?? results[0]
    if (match) onChoose(match.title)
  }

  return (
    <form onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && onCancel()} className="min-h-32 max-w-xl">
      <label htmlFor={id} className="font-semibold">
        {label === 'Start' ? 'Start from which topic?' : 'Finish at which topic?'}
      </label>
      <div className="mt-2 flex gap-3">
        <input
          id={id}
          autoFocus
          autoComplete="off"
          maxLength={255}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search Wikipedia topics"
          className="min-h-12 min-w-0 grow rounded-sm bg-white px-4 text-lg text-ink placeholder:text-ink/60"
        />
        <button type="button" className="button button-quiet" onClick={onCancel}>
          Cancel
        </button>
      </div>
      <p role="status" className="mt-2 empty:hidden">
        {note}
      </p>
      {results.length > 0 && (
        <ul className="mt-2 divide-y divide-mist rounded-sm bg-white text-ink">
          {results.map((topic) => (
            <li key={topic.title}>
              <button
                type="button"
                onClick={() => onChoose(topic.title)}
                className="w-full px-4 py-2.5 text-left hover:bg-mist focus-visible:outline-offset-[-3px]"
              >
                <span className="font-semibold text-link underline underline-offset-2">{topic.title}</span>
                {topic.description && <span className="ml-3 text-sm">{topic.description}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}
