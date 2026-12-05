import { ELVIA_BILLING_TIME_ZONE } from './capacity-tier'

const shortDayFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: ELVIA_BILLING_TIME_ZONE,
  day: 'numeric',
  month: 'short',
})
const hourFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: ELVIA_BILLING_TIME_ZONE,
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

export function formatTimestamp(timestamp: Date, today: Date) {
  const time = timeWithSecondsFormatter.format(timestamp)
  const date = calendarDateFormatter.format(timestamp)
  return date === calendarDateFormatter.format(today) ? time : `${date}, ${time}`
}

export function formatArchivedDataUpTo(timestamp: Date) {
  const boundary = Temporal.Instant.fromEpochMilliseconds(timestamp.getTime()).toZonedDateTimeISO(
    ELVIA_BILLING_TIME_ZONE,
  )
  if (!boundary.equals(boundary.startOfDay())) {
    return `${formatShortDay(timestamp)}, ${formatHour(timestamp)}`
  }
  // Midnight is the end of the previous day’s last reading, not a reading for the new day.
  return boundary.toPlainDate().subtract({ days: 1 }).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
  })
}

const monthLabel = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'long',
})

export function formatShortDay(timestamp: Date) {
  return shortDayFormatter.format(timestamp)
}

export function formatHour(timestamp: Date) {
  return hourFormatter.format(timestamp)
}

export function formatMonthLabel(month: Temporal.PlainYearMonth) {
  return monthLabel.format(new Date(`${month}-01T00:00:00Z`))
}
