export const ELVIA_BILLING_TIME_ZONE = 'Europe/Oslo'
export const CAPACITY_PEAK_COUNT = 3

// Elvia residential tariff: the last tier starts above 100 kW.
const tierCutoffs: readonly { kw: number; above?: true }[] = [
  { kw: 2 },
  { kw: 5 },
  { kw: 10 },
  { kw: 15 },
  { kw: 20 },
  { kw: 25 },
  { kw: 50 },
  { kw: 75 },
  { kw: 100, above: true },
]
const whPerAverageKw = CAPACITY_PEAK_COUNT * 1_000

function billingDay(time: Date) {
  return Temporal.Instant.fromEpochMilliseconds(time.getTime())
    .toZonedDateTimeISO(ELVIA_BILLING_TIME_ZONE)
    .toPlainDate()
    .toString()
}

function cutoffTotalWh(cutoff: (typeof tierCutoffs)[number]) {
  return cutoff.kw * whPerAverageKw + (cutoff.above ? 1 : 0)
}

export type HourlyReading = {
  // Start of the metered hour as an absolute instant.
  start: Date
  // Non-negative whole watt-hours; use the most precise reading available.
  wattHours: number
}

export function calculateMonthlyCapacityTier(
  month: string, // YYYY-MM in Europe/Oslo
  readings: readonly HourlyReading[],
  candidateDay?: Date,
) {
  const dailyPeaks = new Map<string, HourlyReading>()
  let monthlyUsageWh = 0

  for (const reading of readings) {
    const day = billingDay(reading.start)
    if (day.slice(0, 7) !== month) continue
    monthlyUsageWh += reading.wattHours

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
  // Missing days can only add non-negative usage, so this tier is a lower bound.
  const index = tierCutoffs.findIndex((cutoff) => totalWh < cutoffTotalWh(cutoff))
  const tier = index === -1 ? tierCutoffs.length + 1 : index + 1
  const cutoff = tierCutoffs[index]
  const day = candidateDay && billingDay(candidateDay)
  // A new peak today replaces today's old peak; only the other days contribute here.
  const otherDaysWh = peaks
    .filter((peak) => !day || billingDay(peak.start) !== day)
    .slice(0, CAPACITY_PEAK_COUNT - 1)
    .reduce((total, peak) => total + peak.wattHours, 0)

  return {
    dailyPeaks,
    peaks,
    tier,
    monthlyUsageWh,
    candidateDayPeakWh: day ? (dailyPeaks.get(day)?.wattHours ?? null) : null,
    averageKw: peaks.length === CAPACITY_PEAK_COUNT ? totalWh / whPerAverageKw : null,
    nextTier: cutoff ? { ...cutoff, hourlyThresholdWh: cutoffTotalWh(cutoff) - otherDaysWh } : null,
  }
}
