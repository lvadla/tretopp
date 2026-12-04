import { Hono } from 'hono'
import { html, raw } from 'hono/html'
import {
  CAPACITY_PEAK_COUNT,
  ELVIA_BILLING_TIME_ZONE,
  calculateMonthlyCapacityTier,
  type HourlyReading,
} from './capacity-tier'
import { createElviaMonthReader } from './elvia-api'
import { parseElviaExport } from './elvia-export'

const app = new Hono()
const elviaToken = Bun.env.ELVIA_API_TOKEN?.trim()
const readElviaMonth = elviaToken ? createElviaMonthReader(elviaToken) : undefined
const exportPath = Bun.env.ELVIA_EXPORT
const months = exportPath
  ? parseElviaExport(await Bun.file(exportPath).text())
  : new Map<string, HourlyReading[]>()
const firstMonth = [...months.keys()].sort()[0]
const osloTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: ELVIA_BILLING_TIME_ZONE,
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})
const monthLabel = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'long',
})
const stylesheet = await Bun.file(new URL('../public/style.css', import.meta.url)).text()

app.get('/', async (c) => {
  const now = Temporal.Now.zonedDateTimeISO(ELVIA_BILLING_TIME_ZONE)
  const current = now.toPlainDate().toPlainYearMonth()
  const requested = c.req.query('month') ?? current.toString()
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(requested) || requested > current.toString()) {
    return c.text('Invalid month', 400)
  }
  const month = Temporal.PlainYearMonth.from(requested)
  const isCurrentMonth = requested === current.toString()
  const live = isCurrentMonth ? await readElviaMonth?.(now) : undefined
  const readings = live?.readings ?? months.get(requested) ?? []
  const status = calculateMonthlyCapacityTier(requested, readings, new Date(now.epochMilliseconds))
  const latestHour = readings.at(-1)?.start
  const previous =
    requested > (firstMonth ?? requested) ? month.subtract({ months: 1 }).toString() : null
  const next = requested < current.toString() ? month.add({ months: 1 }).toString() : null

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
              <h1>Tretopp / Elvia</h1>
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
                  </>
                )}
              </section>
              {readElviaMonth && next === null && !live && (
                <p class="source">
                  Elvia readings unavailable{latestHour ? '; showing export data.' : '.'}
                </p>
              )}
              {latestHour && (
                <>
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
                  <p class="source">
                    {live ? 'Elvia' : 'Export'} data through{' '}
                    {osloTime.format(new Date(+latestHour + 3_600_000))} Oslo time.
                  </p>
                </>
              )}
            </main>
          </body>
        </html>
      )}`,
  )
})

export default {
  hostname: '127.0.0.1',
  fetch: app.fetch,
}
