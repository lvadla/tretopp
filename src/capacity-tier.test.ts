import { expect, test } from 'bun:test'
import { calculateMonthlyCapacityTier, type HourlyReading } from './capacity-tier'

function hour(start: string, wattHours: number): HourlyReading {
  return { start: new Date(start), wattHours }
}

test('uses only the highest hour per Oslo day and filters by Oslo month', () => {
  const peaks = [
    hour('2026-10-31T23:00:00Z', 2_400), // Nov 1, midnight in Oslo
    hour('2026-11-01T23:00:00Z', 1_900), // Nov 2, midnight in Oslo
    hour('2026-11-03T18:00:00Z', 1_600),
  ]
  const result = calculateMonthlyCapacityTier('2026-11', [
    hour('2026-10-31T22:00:00Z', 9_000),
    hour('2026-11-01T20:00:00Z', 2_100),
    hour('2026-11-30T23:00:00Z', 9_000),
    ...peaks,
  ])

  expect(result.peaks).toEqual(peaks)
  expect(result.monthlyUsageWh).toBe(8_000)
  expect(result.tier).toBe(1)
  expect(result.nextTier).toEqual({ kw: 2, hourlyThresholdWh: 1_700 })
})

test('reaches tier 2 at exactly 2 kW, not at an average that merely rounds to it', () => {
  const firstTwo = [hour('2026-11-01T12:00:00Z', 2_400), hour('2026-11-02T12:00:00Z', 1_900)]
  const justBelow = calculateMonthlyCapacityTier('2026-11', [
    ...firstTwo,
    hour('2026-11-03T12:00:00Z', 1_699),
  ])
  expect(justBelow.tier).toBe(1)

  const atCutoff = calculateMonthlyCapacityTier('2026-11', [
    ...firstTwo,
    hour('2026-11-03T12:00:00Z', 1_700),
    hour('2026-11-04T12:00:00Z', 100),
  ])
  expect(atCutoff.averageKw).toBe(2)
  expect(atCutoff.tier).toBe(2)
  expect(atCutoff.nextTier).toEqual({ kw: 5, hourlyThresholdWh: 10_700 })
})

test('with fewer than three days, the average is unavailable but a tier can already be reached', () => {
  const first = hour('2026-11-01T12:00:00Z', 3_800)
  expect(calculateMonthlyCapacityTier('2026-11', [first])).toMatchObject({
    averageKw: null,
    tier: 1,
    nextTier: { kw: 2, hourlyThresholdWh: 2_200 },
  })
  expect(
    calculateMonthlyCapacityTier('2026-11', [first, hour('2026-11-02T12:00:00Z', 2_200)]),
  ).toMatchObject({
    averageKw: null,
    tier: 2,
    nextTier: { kw: 5, hourlyThresholdWh: 9_000 },
  })
})

test('the next-tier hour replaces an existing peak on the same day', () => {
  const today = new Date('2026-11-03T20:00:00Z')
  const todayPeak = hour('2026-11-03T12:00:00Z', 3_500)
  const readings = [
    hour('2026-11-01T12:00:00Z', 2_500),
    hour('2026-11-02T12:00:00Z', 2_400),
    todayPeak,
    hour('2026-11-03T13:00:00Z', 1_200),
  ]
  const before = calculateMonthlyCapacityTier('2026-11', readings, today)
  expect(before.candidateDayPeakWh).toBe(todayPeak.wattHours)
  expect(before.nextTier).toEqual({
    kw: 5,
    hourlyThresholdWh: 10_100,
  })
  const higher = calculateMonthlyCapacityTier(
    '2026-11',
    [...readings, { start: today, wattHours: 10_100 }],
    today,
  )
  expect(higher.tier).toBe(3)
  expect(higher.nextTier?.kw).toBe(10)
})

test('the highest tier starts above 100 kW and has no next tier', () => {
  const peaks = [1, 2, 3].map((day) => hour(`2026-11-0${day}T12:00:00Z`, 100_000))
  const at100 = calculateMonthlyCapacityTier('2026-11', peaks)
  expect(at100.tier).toBe(9)
  expect(at100.nextTier).toEqual({ kw: 100, above: true, hourlyThresholdWh: 100_001 })
  const above100 = calculateMonthlyCapacityTier('2026-11', [
    ...peaks,
    hour('2026-11-04T12:00:00Z', 100_001),
  ])
  expect(above100.tier).toBe(10)
  expect(above100.nextTier).toBeNull()
})
