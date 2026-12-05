
export function formatValue(value, decimals = 1) {
  if (
    value === null ||
    value === undefined ||
    value === ''
  ) {
    return 'N/A'
  }

  const number = Number(value)

  return Number.isFinite(number)
    ? number.toFixed(decimals)
    : 'N/A'
}

export function parseKampalaTime(value) {
  if (!value) return null

  const normalized = value.replace(' ', 'T')

  const hasTimezone =
    /(?:Z|[+-]\d{2}:\d{2})$/i.test(normalized)

  const date = new Date(
    hasTimezone
      ? normalized
      : `${normalized}+03:00`
  )

  return Number.isNaN(date.getTime())
    ? null
    : date
}

export function formatTime(value) {
  const date = parseKampalaTime(value)

  if (!date) return 'Unavailable'

  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Kampala',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date) + ' EAT'
}

export function getDataAge(value) {
  const date = parseKampalaTime(value)

  if (!date) return null

  return (
    (Date.now() - date.getTime()) /
    3600000
  )
}
