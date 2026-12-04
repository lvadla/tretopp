import { Hono } from 'hono'
import { html } from 'hono/html'
import {
  CAPACITY_PEAK_COUNT,
  CAPACITY_SURCHARGE_KR,
  ELVIA_BILLING_TIME_ZONE,
  calculateMonthlyCapacityTier,
  type HourlyReading,
} from './capacity-tier'
import { parseElviaExport } from './elvia-export'

const app = new Hono()
const exportPath = Bun.env.ELVIA_EXPORT
const months = exportPath
  ? parseElviaExport(await Bun.file(exportPath).text())
  : new Map<string, HourlyReading[]>()
const firstMonth = [...months.keys()].sort()[0]
const surcharge = `+${CAPACITY_SURCHARGE_KR} kr`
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
const stylesheet = Bun.file(new URL('../public/style.css', import.meta.url))

app.get('/style.css', () => new Response(stylesheet))

app.get('/', (c) => {
  const current = Temporal.Now.plainDateISO(ELVIA_BILLING_TIME_ZONE).toPlainYearMonth()
  const requested = c.req.query('month') ?? current.toString()
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(requested) || requested > current.toString()) {
    return c.text('Invalid month', 400)
  }
  const month = Temporal.PlainYearMonth.from(requested)
  const readings = months.get(requested) ?? []
  const status = calculateMonthlyCapacityTier(requested, readings)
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
            <link rel="stylesheet" href="/style.css" />
          </head>
          <body>
            <main>
              <h1>Tretopp / Elvia</h1>
              <nav aria-label="Choose month">
                <span>{previous && <a href={`/?month=${previous}`}>← Prev</a>}</span>
                <strong>{monthLabel.format(new Date(`${requested}-01T00:00:00Z`))}</strong>
                <span>{next && <a href={`/?month=${next}`}>Next →</a>}</span>
              </nav>
              <section aria-labelledby="capacity-fee">
                <h2 id="capacity-fee">Elvia capacity fee</h2>
                {!latestHour ? (
                  <p>No meter readings for this month.</p>
                ) : (
                  <>
                    <p>
                      <strong>
                        {surcharge} {status.higherTierLocked ? 'locked in' : 'not triggered'}
                      </strong>
                    </p>
                    <p>
                      Peak average:{' '}
                      {status.averageKw == null
                        ? `Fewer than ${CAPACITY_PEAK_COUNT} days`
                        : `${status.averageKw.toFixed(3)} kW`}
                    </p>
                    {next === null && status.distinctDayTriggerWh !== null && (
                      <p>
                        A day outside the top {CAPACITY_PEAK_COUNT - 1} at{' '}
                        {(status.distinctDayTriggerWh / 1_000).toFixed(3)} kW would trigger{' '}
                        {surcharge}.
                      </p>
                    )}
                  </>
                )}
              </section>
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
                    Export data through {osloTime.format(new Date(+latestHour + 3_600_000))} Oslo
                    time. Not live.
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
