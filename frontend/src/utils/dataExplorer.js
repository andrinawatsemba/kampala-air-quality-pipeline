
export const DATA_COLUMNS = [
  { key: 'time', label: 'Time (EAT)' },
  { key: 'pm2_5', label: 'PM2.5 (µg/m³)' },
  { key: 'pm10', label: 'PM10 (µg/m³)' },
  { key: 'nitrogen_dioxide', label: 'NO₂ (µg/m³)' },
  { key: 'ozone', label: 'O₃ (µg/m³)' },
  { key: 'temperature_2m', label: 'Temperature (°C)' },
  { key: 'relative_humidity_2m', label: 'Humidity (%)' },
  { key: 'precipitation', label: 'Rainfall (mm)' },
  { key: 'is_forecast', label: 'Data type' },
]

export function filterRecords(
  records,
  search = '',
  dataType = 'all'
) {
  const query = search.trim().toLowerCase()

  return records.filter((record) => {
    const matchesType =
      dataType === 'all' ||
      (dataType === 'historical' && !record.is_forecast) ||
      (dataType === 'forecast' && record.is_forecast)

    const matchesSearch =
      !query ||
      String(record.time ?? '').toLowerCase().includes(query)

    return matchesType && matchesSearch
  })
}

export function sortRecords(
  records,
  key = 'time',
  direction = 'desc'
) {
  const multiplier = direction === 'asc' ? 1 : -1

  return [...records].sort((a, b) => {
    const first = a[key]
    const second = b[key]

    if (first == null && second == null) return 0
    if (first == null) return 1
    if (second == null) return -1

    if (key === 'time') {
      return (
        String(first).localeCompare(String(second)) *
        multiplier
      )
    }

    return (Number(first) - Number(second)) * multiplier
  })
}

function escapeCsv(value) {
  if (value === null || value === undefined) {
    return ''
  }

  let text = String(value)

  // Protect spreadsheet applications from formula injection.
  if (
    typeof value === 'string' &&
    /^[\s]*[=+\-@]/.test(text)
  ) {
    text = `'${text}`
  }

  return `"${text.replace(/"/g, '""')}"`
}

export function generateCsv(records) {
  const headers = [
    ...DATA_COLUMNS.map((column) => column.key),
    'timezone',
  ].join(',')

  const rows = records.map((record) =>
    [
      ...DATA_COLUMNS.map((column) =>
        escapeCsv(record[column.key])
      ),
      'Africa/Kampala',
    ].join(',')
  )

  return [headers, ...rows].join('\r\n')
}

export function downloadCsv(records) {
  const csv = generateCsv(records)

  const blob = new Blob(
    ['\uFEFF', csv],
    { type: 'text/csv;charset=utf-8;' }
  )

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  const date = new Date().toISOString().slice(0, 10)

  link.href = url
  link.download = `kampala_airwatch_${date}.csv`

  document.body.appendChild(link)
  link.click()
  link.remove()

  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
