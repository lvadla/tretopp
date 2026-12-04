const relativeTime = new Intl.RelativeTimeFormat('en', { style: 'short' })
const ages = [...document.querySelectorAll('[data-age]')].map((element) => ({
  element,
  timestamp: Date.parse(element.previousElementSibling.dateTime),
}))

function describeAge(seconds) {
  if (seconds < 60) {
    const step = 5
    const bucket = Math.floor(seconds / step) * step
    const text = bucket ? `~${relativeTime.format(-bucket, 'second')}` : 'just now'
    return { text, delay: step * 1_000 }
  }
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return { text: relativeTime.format(-minutes, 'minute'), delay: 15_000 }
  const hours = Math.floor(minutes / 60)
  const text =
    hours < 24
      ? relativeTime.format(-hours, 'hour')
      : relativeTime.format(-Math.floor(hours / 24), 'day')
  return { text, delay: 60_000 }
}

function updateAges() {
  const now = Date.now()
  let nextUpdate = Infinity
  for (const { element, timestamp } of ages) {
    const seconds = Math.max(0, Math.floor((now - timestamp) / 1_000))
    const { text, delay } = describeAge(seconds)
    const label = `(${text.replace(/\b(sec|min)\./g, '$1')})`
    if (element.textContent !== label) element.textContent = label
    nextUpdate = Math.min(nextUpdate, delay)
  }
  setTimeout(updateAges, nextUpdate)
}

if (ages.length) updateAges()
