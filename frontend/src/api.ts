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

/** The link clicked, or null for "Go back". */
export type Move = string | null

export interface Article {
  title: string
  html: string
}

/** A finished daily attempt and how it compares with everyone else's. */
export interface Standing {
  number: number
  gaveUp: boolean
  clicks: number
  seconds: number
  route: string[]
  /** Null if you gave up, along with both parts of it. */
  score: number | null
  clickPoints: number | null
  timePoints: number | null
  /** Everyone who finished or gave up, including you. */
  players: number
  playersGaveUp: number
  /** Percent of other players you beat. Null if you gave up or nobody else has finished. */
  beat: number | null
  /** The averages and spread cover only players who made it. */
  averageScore: number | null
  spread: number
  averageClicks: number | null
  averageSeconds: number | null
}

export interface Daily extends Challenge {
  number: number
  nextAt: string
  /** Seconds since you started, or null if you haven't. */
  elapsed: number | null
  standing: Standing | null
}

function get<T>(path: string, params: Record<string, string> = {}, signal?: AbortSignal) {
  const query = new URLSearchParams(params).toString()
  return request<T>(path + (query && `?${query}`), { signal })
}

function post<T>(path: string, body: unknown = {}) {
  return request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api/${path}`, init)
  } catch (error) {
    if (init.signal?.aborted) throw error
    throw new Error("Can't reach the game server. Check your connection and try again.")
  }
  if (!response.ok) {
    const problem = await response.json().catch(() => null)
    throw new Error(problem?.detail ?? "The game server didn't respond. Try again in a moment.")
  }
  return response.json()
}

export const api = {
  daily: () => get<Daily>('daily'),
  startDaily: (number: number) => post<{ elapsed: number }>(`daily/${number}/start`),
  finishDaily: (number: number, moves: Move[], gaveUp: boolean) =>
    post<Standing>(`daily/${number}/finish`, { moves, gaveUp }),
  challenge: () => get<Challenge>('challenge'),
  topic: (title: string) => get<Topic>('topic', { title }),
  search: (q: string, signal?: AbortSignal) => get<Topic[]>('search', { q }, signal),
  article: (title: string) => get<Article>('article', { title }),
  route: (from: string, to: string) => get<{ titles: string[] }>('route', { from, to }).then((r) => r.titles),
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))
