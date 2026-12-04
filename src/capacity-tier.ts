export const ELVIA_BILLING_TIME_ZONE = 'Europe/Oslo'
export const CAPACITY_PEAK_COUNT = 3
export const CAPACITY_SURCHARGE_KR = 100

function billingDay(time: Date) {
  return Temporal.Instant.fromEpochMilliseconds(time.getTime())
    .toZonedDateTimeISO(ELVIA_BILLING_TIME_ZONE)
    .toPlainDate()
    .toString()
}

const higherTierTotalWh = CAPACITY_PEAK_COUNT * 2_000

export type HourlyReading = {
  // Start of the metered hour as an absolute instant.
  start: Date
  // Non-negative whole watt-hours; use the most precise reading available.
  wattHours: number
}

export function calculateMonthlyCapacityTier(
  month: string, // YYYY-MM in Europe/Oslo
  readings: readonly HourlyReading[],
) {
  const dailyPeaks = new Map<string, HourlyReading>()

  for (const reading of readings) {
    const day = billingDay(reading.start)
    if (day.slice(0, 7) !== month) continue

    const peak = dailyPeaks.get(day)
    if (
      !peak ||
      reading.wattHours > peak.wattHours ||
      (reading.wattHours === peak.wattHours && reading.start < peak.start)
    ) {
      dailyPeaks.set(day, reading)
    }
  }

  const peaks = [...dailyPeaks.values()]
    .sort((a, b) => b.wattHours - a.wattHours || +a.start - +b.start)
    .slice(0, CAPACITY_PEAK_COUNT)
  const totalWh = peaks.reduce((total, peak) => total + peak.wattHours, 0)
  const leadingWh = totalWh - (peaks[CAPACITY_PEAK_COUNT - 1]?.wattHours ?? 0)
  // Missing days can only add non-negative usage, so this is a lower bound.
  const higherTierLocked = totalWh >= higherTierTotalWh

  return {
    peaks,
    averageKw:
      peaks.length === CAPACITY_PEAK_COUNT ? totalWh / (CAPACITY_PEAK_COUNT * 1_000) : null,
    higherTierLocked,
    // A peak this large outside the leading days would lock in the increase.
    distinctDayTriggerWh: higherTierLocked ? null : higherTierTotalWh - leadingWh,
  }
}
