
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  DATA_COLUMNS,
  filterRecords,
  sortRecords,
  generateCsv,
} from '../src/utils/dataExplorer.js'


function createRecords() {
  return [
    {
      time: '2026-12-05T10:00:00',
      pm2_5: 9.0,
      pm10: 9.8,
      nitrogen_dioxide: 6.1,
      ozone: 30,
      temperature_2m: 21.4,
      relative_humidity_2m: 84,
      precipitation: 0,
      is_forecast: false,
    },
    {
      time: '2026-12-05T18:00:00',
      pm2_5: 12.5,
      pm10: 15,
      nitrogen_dioxide: 7,
      ozone: 35,
      temperature_2m: 25,
      relative_humidity_2m: 70,
      precipitation: 0.2,
      is_forecast: true,
    },
    {
      time: '2026-12-04T22:00:00',
      pm2_5: 18.3,
      pm10: 22.1,
      nitrogen_dioxide: 8,
      ozone: 28,
      temperature_2m: 20,
      relative_humidity_2m: 86,
      precipitation: 0,
      is_forecast: false,
    },
  ]
}

test('returns all records without filters', () => {
  const records = createRecords()

  assert.equal(filterRecords(records).length, 3)
})

test('filters historical records', () => {
  const result = filterRecords(
    createRecords(),
    '',
    'historical'
  )

  assert.equal(result.length, 2)
  assert.ok(result.every(record => !record.is_forecast))
})

test('filters forecast records', () => {
  const result = filterRecords(
    createRecords(),
    '',
    'forecast'
  )

  assert.equal(result.length, 1)
  assert.ok(result[0].is_forecast)
})

test('searches records by date', () => {
  const result = filterRecords(
    createRecords(),
    '2026-12-04'
  )

  assert.equal(result.length, 1)
})

test('combines search and data category filters', () => {
  const result = filterRecords(
    createRecords(),
    '2026-12-05',
    'historical'
  )

  assert.equal(result.length, 1)
  assert.equal(result[0].pm2_5, 9)
})

test('trims whitespace from search input', () => {
  const result = filterRecords(
    createRecords(),
    '  2026-12-05  '
  )

  assert.equal(result.length, 2)
})

test('returns an empty array for unmatched records', () => {
  const result = filterRecords(
    createRecords(),
    '1900-01-01'
  )

  assert.deepEqual(result, [])
})

test('handles an empty dataset', () => {
  assert.deepEqual(filterRecords([]), [])
})

test('sorts timestamps in ascending order', () => {
  const result = sortRecords(
    createRecords(),
    'time',
    'asc'
  )

  assert.equal(
    result[0].time,
    '2026-12-04T22:00:00'
  )
})

test('sorts timestamps in descending order', () => {
  const result = sortRecords(
    createRecords(),
    'time',
    'desc'
  )

  assert.equal(
    result[0].time,
    '2026-12-05T18:00:00'
  )
})

test('sorts pollutants in ascending order', () => {
  const result = sortRecords(
    createRecords(),
    'pm2_5',
    'asc'
  )

  assert.deepEqual(
    result.map(record => record.pm2_5),
    [9, 12.5, 18.3]
  )
})

test('sorts pollutants in descending order', () => {
  const result = sortRecords(
    createRecords(),
    'pm2_5',
    'desc'
  )

  assert.deepEqual(
    result.map(record => record.pm2_5),
    [18.3, 12.5, 9]
  )
})

test('places missing measurements last when ascending', () => {
  const records = createRecords()
  records[0].pm2_5 = null

  const result = sortRecords(
    records,
    'pm2_5',
    'asc'
  )

  assert.equal(result.at(-1).pm2_5, null)
})

test('places missing measurements last when descending', () => {
  const records = createRecords()
  records[0].pm2_5 = null

  const result = sortRecords(
    records,
    'pm2_5',
    'desc'
  )

  assert.equal(result.at(-1).pm2_5, null)
})

test('sorting does not mutate original records', () => {
  const records = createRecords()
  const original = structuredClone(records)

  sortRecords(records, 'pm2_5', 'desc')

  assert.deepEqual(records, original)
})

test('CSV includes all environmental column headers', () => {
  const csv = generateCsv(createRecords())

  const expected = [
    ...DATA_COLUMNS.map(column => column.key),
    'timezone',
  ].join(',')

  assert.equal(csv.split('\r\n')[0], expected)
})

test('CSV includes every provided record', () => {
  const csv = generateCsv(createRecords())

  assert.equal(csv.split('\r\n').length, 4)
})

test('CSV includes Kampala timezone information', () => {
  const csv = generateCsv(createRecords())

  assert.match(csv, /Africa\/Kampala/)
})

test('CSV preserves zero and false values', () => {
  const csv = generateCsv(createRecords())

  assert.ok(csv.includes('"0"'))
  assert.ok(csv.includes('"false"'))
})

test('CSV exports missing measurements as empty fields', () => {
  const records = createRecords()
  records[0].pm2_5 = null

  const csv = generateCsv(records)
  const firstRow = csv.split('\r\n')[1]

  assert.ok(
    firstRow.startsWith('"2026-12-05T10:00:00",,')
  )
})

test('CSV escapes quotation marks', () => {
  const csv = generateCsv([
    { time: 'Example "quoted" value' },
  ])

  assert.ok(
    csv.includes('"Example ""quoted"" value"')
  )
})

test('CSV protects against formula injection', () => {
  const csv = generateCsv([
    { time: '=1+1' },
  ])

  assert.ok(csv.includes(`"'=1+1"`))
})

test('empty CSV still includes headers', () => {
  const csv = generateCsv([])

  assert.equal(csv.split('\r\n').length, 1)
  assert.match(csv, /^time,pm2_5,pm10/)
})
