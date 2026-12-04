import { ELVIA_BILLING_TIME_ZONE, type HourlyReading } from './capacity-tier'

type Consumption = { Value: number | null } | null

type ExportMonth = {
  Year: number
  Month: number
  Days: { Day: number; Hours: { Hour: number; Id: string; Consumption: Consumption }[] }[]
  MaxHours?: { Id: string; Consumption: Consumption }[]
}

export function parseElviaExport(json: string): Map<string, HourlyReading[]> {
  const data = JSON.parse(json.replace(/^\uFEFF/, '')) as { Years: { Months: ExportMonth[] }[] }
  const months = new Map<string, HourlyReading[]>()

  for (const { Months } of data.Years) {
    for (const { Year, Month, Days, MaxHours } of Months) {
      // Elvia reports the selected peaks at higher precision than its hourly series.
      const exactPeaks = new Map(MaxHours?.map((peak) => [peak.Id, peak.Consumption?.Value]))
      const readings = Days.flatMap(({ Day, Hours }) =>
        Hours.flatMap(({ Id, Hour, Consumption }) => {
          const value = exactPeaks.get(Id) ?? Consumption?.Value
          if (value == null) return []

          const local = new Temporal.PlainDateTime(Year, Month, Day, Hour)
          const zoned = local.toZonedDateTime(ELVIA_BILLING_TIME_ZONE)
          // The export can include a placeholder for the skipped spring hour.
          if (!zoned.toPlainDateTime().equals(local)) return []
          return [
            { start: new Date(zoned.epochMilliseconds), wattHours: Math.round(value * 1_000) },
          ]
        }),
      )
      if (readings.length) {
        readings.sort((a, b) => +a.start - +b.start)
        months.set(`${Year}-${String(Month).padStart(2, '0')}`, readings)
      }
    }
  }

  return months
}
