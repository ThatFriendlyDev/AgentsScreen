/** Tiny bar sparkline of recent output activity. */
export function ActivityChart({
  data,
  bars = 34
}: {
  data: readonly number[]
  bars?: number
}): React.JSX.Element {
  const slice = data.slice(-bars)
  const padded = [...new Array(Math.max(0, bars - slice.length)).fill(0), ...slice]
  const max = Math.max(1, ...padded)
  const logMax = Math.log1p(max)
  return (
    <div className="activity-chart" aria-hidden="true">
      {padded.map((v, i) => (
        <span
          key={i}
          className="chart-bar"
          // Log scale so one big burst doesn't flatten every other bar.
          style={{
            height: `${Math.max(6, Math.round((Math.log1p(v) / logMax) * 100))}%`,
            opacity: v > 0 ? 1 : 0.28
          }}
        />
      ))}
    </div>
  )
}
