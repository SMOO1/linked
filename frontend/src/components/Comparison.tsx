import type { Standing } from '../api'
import { curveOf, detailOf, headlineOf, heightAt, type Curve } from '../standing'

/** Where your score falls on the normal curve of everyone's scores. */
export default function Comparison({ standing }: { standing: Standing }) {
  const curve = curveOf(standing)
  return (
    <>
      <h2 className="text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">{headlineOf(standing)}</h2>
      <p className="mt-2 max-w-2xl text-lg">{detailOf(standing)}</p>
      {curve && <BellCurve curve={curve} you={standing.score} />}
    </>
  )
}

const STEPS = 120

function BellCurve({ curve, you }: { curve: Curve; you: number | null }) {
  const { from, to, mean, estimated } = curve
  const x = (score: number) => ((score - from) / (to - from)) * 100
  const y = (score: number) => 100 - heightAt(curve, score) * 100
  /** The outline between two scores, as SVG points. */
  const line = (start: number, end: number) =>
    Array.from({ length: STEPS + 1 }, (_, i) => {
      const score = start + ((end - start) * i) / STEPS
      return `${x(score).toFixed(2)},${y(score).toFixed(2)}`
    }).join(' ')
  const area = (start: number, end: number) => `${x(start)},100 ${line(start, end)} ${x(end)},100`
  // Labels stay inside the chart near its edges.
  const inside = (percent: number) => ({ left: `${percent}%`, transform: `translateX(-${Math.min(100, Math.max(0, percent))}%)` })

  const average = Math.round(mean)
  return (
    <figure className="mt-8 max-w-2xl">
      <div
        role="img"
        aria-label={`Bell curve of scores. The average is ${average}.${you === null ? '' : ` You scored ${you}.`}`}
      >
        <div className="relative h-8 font-bold text-find">
          {you !== null && (
            <span className="absolute whitespace-nowrap" style={inside(x(you))}>
              You: {you}
            </span>
          )}
        </div>
        <div className="relative h-52 border-b-2 border-white/60">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <polygon points={area(from, to)} className="fill-white/10" />
            {you !== null && <polygon points={area(from, you)} className="fill-white/25" />}
            <line
              x1={x(mean)}
              x2={x(mean)}
              y1="0"
              y2="100"
              className="stroke-white/60"
              strokeDasharray="5 5"
              vectorEffect="non-scaling-stroke"
            />
            <polyline
              points={line(from, to)}
              fill="none"
              stroke="white"
              strokeWidth="2.5"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {you !== null && (
            <>
              <div className="absolute inset-y-0 w-[3px] -translate-x-1/2 bg-find" style={{ left: `${x(you)}%` }} />
              <div
                className="absolute size-4 -translate-1/2 rounded-full border-2 border-visited bg-find"
                style={{ left: `${x(you)}%`, top: `${y(you)}%` }}
              />
            </>
          )}
        </div>
        <div className="relative mt-2 h-6 tabular-nums">
          <span className="absolute whitespace-nowrap" style={inside(x(mean))}>
            Average: {average}
          </span>
        </div>
      </div>
      <figcaption className="mt-2 text-sm">
        {estimated
          ? 'Higher scores are to the right. This is a rough curve until five people have finished.'
          : "Higher scores are to the right. The curve is drawn from everyone's average and spread."}
      </figcaption>
    </figure>
  )
}
