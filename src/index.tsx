import { Hono } from 'hono'
import { html, raw } from 'hono/html'
import {
  CAPACITY_PEAK_COUNT,
  ELVIA_BILLING_TIME_ZONE,
  calculateMonthlyCapacityTier,
  type HourlyReading,
} from './capacity-tier'
import { DailyPeaksChart } from './daily-peaks-chart'
import { createElviaMonthReader } from './elvia-api'
import { parseElviaExport } from './elvia-export'

const app = new Hono()
const elviaToken = Bun.env.ELVIA_API_TOKEN?.trim()
const readElviaMonth = elviaToken ? createElviaMonthReader(elviaToken) : undefined
const exportPath = Bun.env.ELVIA_EXPORT
const months = exportPath
  ? parseElviaExport(await Bun.file(exportPath).text())
  : new Map<string, HourlyReading[]>()
const firstExportMonth = [...months.keys()].sort()[0]
const osloTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: ELVIA_BILLING_TIME_ZONE,
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})
const timeWithSecondsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: ELVIA_BILLING_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})
const calendarDateFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: ELVIA_BILLING_TIME_ZONE,
  year: 'numeric',
  month: 'short',
  day: 'numeric',
})

function formatTimestamp(timestamp: Date, today: Date) {
  const time = timeWithSecondsFormatter.format(timestamp)
  const date = calendarDateFormatter.format(timestamp)
  return date === calendarDateFormatter.format(today) ? time : `${date}, ${time}`
}

const monthLabel = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'long',
})
const usageFormatter = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 })
const stylesheet = await Bun.file(new URL('../public/style.css', import.meta.url)).text()
const timestampAges = await Bun.file(new URL('../public/timestamp-ages.js', import.meta.url)).text()

app.get('/', async (c) => {
  const now = Temporal.Now.zonedDateTimeISO(ELVIA_BILLING_TIME_ZONE)
  const current = now.toPlainDate().toPlainYearMonth()
  const requested = c.req.query('month') ?? current.toString()
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(requested) || requested > current.toString()) {
    return c.text('Invalid month', 400)
  }
  const month = Temporal.PlainYearMonth.from(requested)
  const isCurrentMonth = requested === current.toString()
  // Elvia allows requests up to three years back; the oldest partial month is export-only.
  const firstApiMonth = readElviaMonth
    ? current.subtract({ years: 3 }).add({ months: 1 }).toString()
    : undefined
  const canReadApi = firstApiMonth !== undefined && requested >= firstApiMonth
  const apiMonth = canReadApi ? await readElviaMonth?.(month, now) : undefined
  const readings = apiMonth?.readings ?? months.get(requested) ?? []
  const status = calculateMonthlyCapacityTier(requested, readings, new Date(now.epochMilliseconds))
  const latestHour = readings.at(-1)?.start
  const readingsThrough = latestHour && new Date(+latestHour + 3_600_000)
  const renderedAt = new Date()
  const firstMonth = [firstExportMonth, firstApiMonth]
    .filter((month) => month !== undefined)
    .sort()[0]
  const previous =
    requested > (firstMonth ?? requested) ? month.subtract({ months: 1 }).toString() : null
  const next = isCurrentMonth ? null : month.add({ months: 1 }).toString()

  return c.html(
    html`<!doctype html>${(
        <html lang="en">
          <head>
            <meta charset="utf-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1" />
            <title>Tretopp</title>
            <style>{raw(stylesheet)}</style>
          </head>
          <body>
            <main>
              <dl class="freshness" aria-label="Timestamps in Oslo time">
                <dt>Page loaded:</dt>
                <dd>
                  <time datetime={renderedAt.toISOString()}>
                    {formatTimestamp(renderedAt, renderedAt)}
                  </time>
                  <span data-age="" />
                </dd>
                {apiMonth && (
                  <>
                    <dt>Data fetched:</dt>
                    <dd>
                      <time datetime={apiMonth.fetchedAt.toISOString()}>
                        {formatTimestamp(apiMonth.fetchedAt, renderedAt)}
                      </time>
                      <span data-age="" />
                    </dd>
                  </>
                )}
                {readingsThrough && (
                  <>
                    <dt>Data up to:</dt>
                    <dd>
                      <time datetime={readingsThrough.toISOString()}>
                        {formatTimestamp(readingsThrough, renderedAt)}
                      </time>
                      <span data-age="" />
                    </dd>
                  </>
                )}
              </dl>
              <h1>Tretopp</h1>
              <nav aria-label="Choose month">
                <span>{previous && <a href={`?month=${previous}`}>← Prev</a>}</span>
                <strong>{monthLabel.format(new Date(`${requested}-01T00:00:00Z`))}</strong>
                <span>
                  {next ? (
                    <a href={`?month=${next}`}>Next →</a>
                  ) : (
                    <span role="link" aria-disabled="true">
                      Next →
                    </span>
                  )}
                </span>
              </nav>
              <section aria-labelledby="capacity-fee">
                <h2 id="capacity-fee">Capacity tier{latestHour ? `: ${status.tier}` : ''}</h2>
                {!latestHour ? (
                  <p>No meter readings for this month.</p>
                ) : (
                  <>
                    <p>
                      Peak average:{' '}
                      {status.averageKw == null
                        ? `Fewer than ${CAPACITY_PEAK_COUNT} days`
                        : `${status.averageKw.toFixed(3)} kW`}
                      <br />
                      Today’s peak:{' '}
                      {!isCurrentMonth
                        ? '----'
                        : status.candidateDayPeakWh == null
                          ? 'No reading yet'
                          : `${(status.candidateDayPeakWh / 1_000).toFixed(3)} kW`}
                    </p>
                    {status.nextTier ? (
                      <>
                        <p>
                          <strong>Next tier: {status.tier + 1}</strong>
                        </p>
                        <p>
                          Next tier’s average: {status.nextTier.above ? 'above ' : ''}
                          {status.nextTier.kw.toFixed(2)} kW
                          <br />
                          Next tier’s threshold:{' '}
                          {(status.nextTier.hourlyThresholdWh / 1_000).toFixed(2)} kW
                        </p>
                      </>
                    ) : (
                      <p>Highest tier.</p>
                    )}
                    <p>Month usage: {usageFormatter.format(status.monthlyUsageWh / 1_000)} kWh</p>
                  </>
                )}
              </section>
              {canReadApi && !apiMonth && (
                <p class="source">
                  API data unavailable{latestHour ? '; showing export data.' : '.'}
                </p>
              )}
              {latestHour && (
                <>
                  <DailyPeaksChart
                    month={month}
                    dailyPeaks={status.dailyPeaks}
                    tierPeaks={status.peaks}
                  />
                  <table>
                    <caption>Peak hours · Oslo time</caption>
                    <thead>
                      <tr>
                        <th scope="col">Hour starts</th>
                        <th scope="col">kW</th>
                      </tr>
                    </thead>
                    <tbody>
                      {status.peaks.map((peak) => (
                        <tr>
                          <td>
                            <time datetime={peak.start.toISOString()}>
                              {osloTime.format(peak.start)}
                            </time>
                          </td>
                          <td>{(peak.wattHours / 1_000).toFixed(3)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </main>
            <script>{raw(timestampAges)}</script>
          </body>
        </html>
      )}`,
  )
})

export default {
  hostname: '127.0.0.1',
  fetch: app.fetch,
}
