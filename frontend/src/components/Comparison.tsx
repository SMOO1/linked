import type { Standing } from '../api'
import { detailOf, headlineOf, rowsOf } from '../comparison'

/** How your clicks compare with everyone else's. A table, so it reads properly aloud too. */
export default function Comparison({ standing }: { standing: Standing }) {
  const rows = rowsOf(standing)
  const most = Math.max(...rows.map((row) => row.players))

  return (
    <>
      <h2 className="text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">{headlineOf(standing)}</h2>
      <p className="mt-2 text-lg">{detailOf(standing)}</p>
      <table className="mt-6 w-full max-w-2xl">
        <caption className="pb-2 text-left font-semibold">Clicks needed, by share of players</caption>
        <thead className="sr-only">
          <tr>
            <th>Clicks</th>
            <th>Players</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const share = Math.round((100 * row.players) / standing.players)
            const count = `${row.players.toLocaleString()} ${row.players === 1 ? 'player' : 'players'}`
            return (
              <tr key={row.label} title={count} className="group">
                <th scope="row" className="w-px py-[3px] pr-3 text-right font-normal whitespace-nowrap tabular-nums">
                  {row.label}
                </th>
                <td className="py-[3px]">
                  <div className="flex items-center gap-2">
                    <div
                      className={`h-5 min-w-[2px] rounded-r-sm ${row.you ? 'bg-find' : 'bg-white/45 group-hover:bg-white/70'}`}
                      style={{ width: `calc((100% - 9rem) * ${row.players / most})` }}
                    />
                    <span className={`whitespace-nowrap tabular-nums ${row.you ? 'font-bold' : ''}`}>
                      {share}%{row.you && ' (you)'}
                      <span className="sr-only">, {count}</span>
                    </span>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </>
  )
}
