import type { HourlyReading } from './capacity-tier'

const meterValuesUrl = 'https://elvia.azure-api.net/customer/metervalues/api/v1/metervalues'

type MeterValue = {
  startTime: string
  endTime: string
  value: number | null
  uom: string
  production: boolean
}

type MeterValuesResponse = {
  meteringpoints: {
    meteringPointId: string
    metervalue: { resolutionMinutes: number; timeSeries: MeterValue[] }
  }[]
}

export async function fetchElviaMeterValues(token: string, start: Date, end: Date) {
  const url = new URL(meterValuesUrl)
  url.searchParams.set('startTime', start.toISOString())
  url.searchParams.set('endTime', end.toISOString())

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error(`Elvia MeterValue API returned HTTP ${response.status}.`)

  const data = (await response.json()) as MeterValuesResponse
  if (data.meteringpoints?.length !== 1) {
    throw new Error('Expected this Elvia token to select one metering point.')
  }
  const values = data.meteringpoints[0].metervalue
  if (!Array.isArray(values?.timeSeries)) throw new Error('Elvia returned no meter value series.')
  return values
}

type LiveMonth = {
  readings: HourlyReading[]
  fetchedAt: Date
}

export function createElviaMonthReader(token: string) {
  let cache:
    | {
        monthStart: number
        retryAt: number
        result?: LiveMonth
        pending?: Promise<LiveMonth | undefined>
      }
    | undefined

  return async (now: Temporal.ZonedDateTime) => {
    const start = now.with({ day: 1 }).startOfDay()
    const end = now.round({ smallestUnit: 'hour', roundingMode: 'floor' })
    if (end.epochMilliseconds <= start.epochMilliseconds) return undefined

    const entry =
      cache?.monthStart === start.epochMilliseconds
        ? cache
        : (cache = { monthStart: start.epochMilliseconds, retryAt: 0 })
    if (entry.pending) return entry.pending
    if (now.epochMilliseconds < entry.retryAt) return entry.result

    entry.retryAt = now.epochMilliseconds + 15 * 60_000
    entry.pending = fetchElviaMeterValues(
      token,
      new Date(start.epochMilliseconds),
      new Date(end.epochMilliseconds),
    )
      .then((data) => {
        if (data.resolutionMinutes !== 60) throw new Error('Expected hourly Elvia readings.')
        const readings = data.timeSeries.flatMap((row) => {
          if (row.production || row.value == null) return []
          const start = new Date(row.startTime)
          if (row.uom !== 'kWh' || !Number.isFinite(row.value) || row.value < 0 || isNaN(+start)) {
            throw new Error('Elvia returned an invalid hourly reading.')
          }
          return [{ start, wattHours: Math.round(row.value * 1_000) }]
        })
        readings.sort((a, b) => +a.start - +b.start)
        return (entry.result = { readings, fetchedAt: new Date() })
      })
      .catch(() => entry.result)
      .finally(() => {
        delete entry.pending
      })
    return entry.pending
  }
}
