import type { HourlyReading } from './capacity-tier'

const rowCount = 8
const minimumStepWh = 250
const cells = ' .:'
const maxDots = cells.length - 1

function peakCell(reading: HourlyReading, row: number, stepWh: number) {
  const level = Math.max(
    0,
    Math.min(maxDots, Math.round((reading.wattHours / stepWh - row) * maxDots)),
  )
  return level === 0 && row === 0 ? '.' : cells[level]
}

export function DailyPeaksChart({
  month,
  dailyPeaks,
  tierPeaks,
}: {
  month: Temporal.PlainYearMonth
  dailyPeaks: ReadonlyMap<string, HourlyReading>
  tierPeaks: readonly HourlyReading[]
}) {
  const counted = new Set(tierPeaks)
  const days = Array.from({ length: month.daysInMonth }, (_, i) =>
    month.toPlainDate({ day: i + 1 }),
  )
  const columns = days.map((day) => dailyPeaks.get(day.toString()))
  const maxWh = Math.max(0, ...Array.from(dailyPeaks.values(), (peak) => peak.wattHours))
  const stepWh = Math.max(
    minimumStepWh,
    Math.ceil(maxWh / (rowCount * minimumStepWh)) * minimumStepWh,
  )
  const tick = (level: number) => ((level * stepWh) / 1_000).toFixed(1)
  const dayLabels = [1, 10, 20, 30]
  const description = columns
    .flatMap((peak, index) =>
      peak
        ? [
            `Day ${index + 1}: ${peak.wattHours / 1_000} kW${counted.has(peak) ? ', counts toward tier' : ''}`,
          ]
        : [],
    )
    .join('; ')

  return (
    <figure class="daily-peaks">
      <figcaption>Daily peaks (kW)</figcaption>
      <div
        class="daily-peaks-grid"
        style={`--chart-days: ${days.length}`}
        role="img"
        aria-label={description}
      >
        {Array.from({ length: rowCount }, (_, i) => {
          const level = rowCount - i
          return (
            <>
              <span class="peak-axis">{level % 2 === 0 && tick(level)} |</span>
              {columns.map((peak) => (
                <span class={peak && !counted.has(peak) ? 'other-peak' : undefined}>
                  {peak && peakCell(peak, level - 1, stepWh)}
                </span>
              ))}
            </>
          )
        })}
        <span class="peak-axis">{tick(0)} +</span>
        {columns.map((peak) => (
          <span>{peak && counted.has(peak) ? '^' : '-'}</span>
        ))}
        <span />
        {days.map(({ day }) => (
          <span class="peak-day">{dayLabels.includes(day) && day}</span>
        ))}
      </div>
      <p class="source">^ Counts toward tier</p>
    </figure>
  )
}
