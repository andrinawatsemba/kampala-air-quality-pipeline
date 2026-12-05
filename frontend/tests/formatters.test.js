
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  formatValue,
  parseKampalaTime,
  formatTime,
  getDataAge,
} from '../src/utils/formatters.js'


test('formats numerical measurements', () => {
  assert.equal(formatValue(9.123), '9.1')
})

test('supports custom decimal precision', () => {
  assert.equal(formatValue(84.6, 0), '85')
})

test('preserves zero values', () => {
  assert.equal(formatValue(0), '0.0')
})

test('formats numerical strings', () => {
  assert.equal(formatValue('21.4'), '21.4')
})

test('handles null measurements', () => {
  assert.equal(formatValue(null), 'N/A')
})

test('handles undefined measurements', () => {
  assert.equal(formatValue(undefined), 'N/A')
})

test('handles empty measurements', () => {
  assert.equal(formatValue(''), 'N/A')
})

test('handles invalid numerical values', () => {
  assert.equal(formatValue('invalid'), 'N/A')
})

test('handles infinite values', () => {
  assert.equal(formatValue(Infinity), 'N/A')
})

test('interprets timezone-naive timestamps as EAT', () => {
  const result = parseKampalaTime(
    '2026-12-05T10:00:00'
  )

  assert.equal(
    result.toISOString(),
    '2026-12-05T07:00:00.000Z'
  )
})

test('preserves explicit UTC timestamps', () => {
  const result = parseKampalaTime(
    '2026-12-05T07:00:00Z'
  )

  assert.equal(
    result.toISOString(),
    '2026-12-05T07:00:00.000Z'
  )
})

test('supports timestamps containing spaces', () => {
  const result = parseKampalaTime(
    '2026-12-05 10:00:00'
  )

  assert.equal(
    result.toISOString(),
    '2026-12-05T07:00:00.000Z'
  )
})

test('rejects invalid timestamps', () => {
  assert.equal(
    parseKampalaTime('invalid-date'),
    null
  )
})

test('handles missing timestamps', () => {
  assert.equal(parseKampalaTime(null), null)
})

test('formats timestamps using Kampala local time', () => {
  const result = formatTime(
    '2026-12-05T07:00:00Z'
  )

  assert.match(result, /10:00/)
  assert.match(result, /EAT$/)
})

test('handles unavailable formatted timestamps', () => {
  assert.equal(
    formatTime(null),
    'Unavailable'
  )
})

test('calculates environmental data age', (t) => {
  t.mock.method(
    Date,
    'now',
    () => Date.parse('2026-12-05T12:00:00Z')
  )

  const result = getDataAge(
    '2026-12-05T10:00:00'
  )

  assert.equal(result, 5)
})

test('handles unavailable data age', () => {
  assert.equal(getDataAge(null), null)
})
