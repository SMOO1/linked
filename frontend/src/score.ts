export interface Score {
  clickPoints: number
  timePoints: number
}

/** The same formula as Score.java, which ranks the daily puzzle. */
export function scoreOf(clicks: number, seconds: number): Score {
  return {
    clickPoints: Math.round(600 * 0.85 ** Math.max(0, clicks - 1)),
    timePoints: Math.round(400 * 0.5 ** (Math.max(0, seconds) / 180)),
  }
}

export const total = ({ clickPoints, timePoints }: Score) => clickPoints + timePoints
