export interface Topic {
  title: string
  description: string | null
  extract: string | null
  thumbnail: string | null
}

export interface Challenge {
  start: Topic
  target: Topic
}

export interface Article {
  title: string
  html: string
}

async function get<T>(path: string, params: Record<string, string> = {}, signal?: AbortSignal): Promise<T> {
  const query = new URLSearchParams(params).toString()
  let response: Response
  try {
    response = await fetch(`/api/${path}${query && `?${query}`}`, { signal })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new Error("Can't reach the game server. Check your connection and try again.")
  }
  if (!response.ok) {
    const problem = await response.json().catch(() => null)
    throw new Error(problem?.detail ?? "The game server didn't respond. Try again in a moment.")
  }
  return response.json()
}

export const api = {
  challenge: () => get<Challenge>('challenge'),
  topic: (title: string) => get<Topic>('topic', { title }),
  search: (q: string, signal?: AbortSignal) => get<Topic[]>('search', { q }, signal),
  article: (title: string) => get<Article>('article', { title }),
  route: (from: string, to: string) => get<{ titles: string[] }>('route', { from, to }).then((r) => r.titles),
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))
