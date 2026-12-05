import { capacityFeesForMonth } from './capacity-fees'
import { CAPACITY_PEAK_COUNT, type calculateMonthlyCapacityTier } from './capacity-tier'

const numberFormatter = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 })

function TierPrice({ fee }: { fee: number | undefined }) {
  return fee == null ? null : (
    <>
      {' '}
      <span class="tier-price">({numberFormatter.format(fee)} kr)</span>
    </>
  )
}

export function CapacitySummary({
  month,
  status,
  hasReadings,
  isCurrentMonth,
}: {
  month: string
  status: ReturnType<typeof calculateMonthlyCapacityTier>
  hasReadings: boolean
  isCurrentMonth: boolean
}) {
  const capacityFees = capacityFeesForMonth(month)
  return (
    <section aria-labelledby="capacity-fee">
      <h2 id="capacity-fee">
        Capacity tier{hasReadings ? `: ${status.tier}` : ''}
        {hasReadings && <TierPrice fee={capacityFees?.[status.tier - 1]} />}
      </h2>
      {!hasReadings ? (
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
                <TierPrice fee={capacityFees?.[status.tier]} />
              </p>
              <p>
                Next tier’s average: {status.nextTier.above ? 'above ' : ''}
                {status.nextTier.kw.toFixed(2)} kW
                <br />
                Next tier’s threshold: {(status.nextTier.hourlyThresholdWh / 1_000).toFixed(2)} kW
              </p>
            </>
          ) : (
            <p>Highest tier.</p>
          )}
          <p>Month usage: {numberFormatter.format(status.monthlyUsageWh / 1_000)} kWh</p>
        </>
      )}
    </section>
  )
}
