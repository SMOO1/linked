import { useEffect, useState } from 'react'

/**
 * Turns off "find in page". Shortcuts can be cancelled, but the browser's menu can't, so the
 * article is also hidden whenever the page loses focus, which is what opening the find bar does.
 */
export function useNoFind() {
  const [covered, setCovered] = useState(false)
  const [warning, setWarning] = useState(false)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      const find = (event.ctrlKey || event.metaKey) && !event.altKey && (key === 'f' || key === 'g')
      // Firefox also searches with "/" and "'".
      if (!find && key !== 'f3' && key !== '/' && key !== "'") return
      event.preventDefault()
      event.stopPropagation()
      setWarning(true)
      clearTimeout(timer)
      timer = setTimeout(() => setWarning(false), 4000)
    }
    const cover = () => setCovered(true)
    const uncover = () => setCovered(false)

    window.addEventListener('keydown', onKeyDown, { capture: true })
    window.addEventListener('blur', cover)
    window.addEventListener('focus', uncover)
    window.addEventListener('click', uncover)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', onKeyDown, { capture: true })
      window.removeEventListener('blur', cover)
      window.removeEventListener('focus', uncover)
      window.removeEventListener('click', uncover)
    }
  }, [])

  return { covered, warning }
}
