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
  expect(result.higherTierLocked).toBe(false)
  expect(result.distinctDayTriggerWh).toBe(1_700)
})

test('locks in at exactly 2 kW, not at an average that merely rounds to it', () => {
  const firstTwo = [
    hour('2026-11-01T12:00:00Z', 2_400),
    hour('2026-11-02T12:00:00Z', 1_900),
  ]
  const justBelow = calculateMonthlyCapacityTier('2026-11', [
    ...firstTwo, hour('2026-11-03T12:00:00Z', 1_699),
  ])
  expect(justBelow.higherTierLocked).toBe(false)

  const atCutoff = calculateMonthlyCapacityTier('2026-11', [
    ...firstTwo,
    hour('2026-11-03T12:00:00Z', 1_700),
    hour('2026-11-04T12:00:00Z', 100),
  ])
  expect(atCutoff.averageKw).toBe(2)
  expect(atCutoff.higherTierLocked).toBe(true)
  expect(atCutoff.distinctDayTriggerWh).toBeNull()
})

test('with fewer than three days, the average is unavailable but the increase can already be locked', () => {
  const first = hour('2026-11-01T12:00:00Z', 3_800)
  expect(calculateMonthlyCapacityTier('2026-11', [first])).toMatchObject({
    averageKw: null,
    higherTierLocked: false,
    distinctDayTriggerWh: 2_200,
  })
  expect(calculateMonthlyCapacityTier('2026-11', [
    first, hour('2026-11-02T12:00:00Z', 2_200),
  ])).toMatchObject({
    averageKw: null,
    higherTierLocked: true,
    distinctDayTriggerWh: null,
  })
})
