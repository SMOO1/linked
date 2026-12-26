import { useEffect, useState } from 'react'

/** "Next puzzle in 5 h 12 min" */
export default function NextPuzzle({ at }: { at: string }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000)
    return () => clearInterval(id)
  }, [])
  const minutes = Math.ceil((Date.parse(at) - now) / 60_000)
  if (minutes <= 0) {
    return (
      <button className="underline underline-offset-4" onClick={() => window.location.reload()}>
        A new puzzle is out. Load it.
      </button>
    )
  }
  const hours = Math.floor(minutes / 60)
  return (
    <span>
      Next puzzle in {hours > 0 && `${hours} h `}
      {minutes % 60} min
    </span>
  )
}
