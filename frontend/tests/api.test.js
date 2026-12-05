
import test from 'node:test'
import assert from 'node:assert/strict'

import { api } from '../src/services/api.js'


function mockResponse(t, data, status = 200) {
  return t.mock.method(
    globalThis,
    'fetch',
    async () => ({
      ok: status >= 200 && status < 300,
      status,
      json: async () => data,
    })
  )
}


test('retrieves API information', async (t) => {
  const fetchMock = mockResponse(t, {
    name: 'Kampala Air Quality API',
  })

  const result = await api.getInfo()

  assert.equal(
    result.name,
    'Kampala Air Quality API'
  )

  assert.equal(
    fetchMock.mock.calls[0].arguments[0],
    '/api/'
  )
})


test('retrieves database health status', async (t) => {
  const fetchMock = mockResponse(t, {
    status: 'healthy',
    database: 'connected',
  })

  const result = await api.getHealth()

  assert.equal(result.status, 'healthy')

  assert.equal(
    fetchMock.mock.calls[0].arguments[0],
    '/api/health'
  )
})


test('retrieves latest environmental estimate', async (t) => {
  const fetchMock = mockResponse(t, {
    pm2_5: 9,
    pm10: 9.8,
    is_forecast: false,
  })

  const result = await api.getLatest()

  assert.equal(result.pm2_5, 9)

  assert.equal(
    fetchMock.mock.calls[0].arguments[0],
    '/api/air-quality/latest'
  )
})


test('uses default hourly request parameters', async (t) => {
  const fetchMock = mockResponse(t, {
    count: 0,
    records: [],
  })

  await api.getHourly()

  assert.equal(
    fetchMock.mock.calls[0].arguments[0],
    '/api/air-quality/hourly?limit=72&include_forecast=true'
  )
})


test('supports custom hourly limits', async (t) => {
  const fetchMock = mockResponse(t, {
    records: [],
  })

  await api.getHourly(720, true)

  assert.equal(
    fetchMock.mock.calls[0].arguments[0],
    '/api/air-quality/hourly?limit=720&include_forecast=true'
  )
})


test('supports historical-only requests', async (t) => {
  const fetchMock = mockResponse(t, {
    records: [],
  })

  await api.getHourly(24, false)

  assert.equal(
    fetchMock.mock.calls[0].arguments[0],
    '/api/air-quality/hourly?limit=24&include_forecast=false'
  )
})


test('retrieves daily summaries', async (t) => {
  const fetchMock = mockResponse(t, {
    records: [],
  })

  await api.getDaily(30)

  assert.equal(
    fetchMock.mock.calls[0].arguments[0],
    '/api/air-quality/daily?limit=30'
  )
})


test('retrieves weekly summaries', async (t) => {
  const fetchMock = mockResponse(t, {
    records: [],
  })

  await api.getWeekly(12)

  assert.equal(
    fetchMock.mock.calls[0].arguments[0],
    '/api/air-quality/weekly?limit=12'
  )
})


test('retrieves highest pollution days', async (t) => {
  const fetchMock = mockResponse(t, {
    records: [],
  })

  await api.getWorstDays()

  assert.equal(
    fetchMock.mock.calls[0].arguments[0],
    '/api/air-quality/worst-days'
  )
})


test('sends JSON accept header', async (t) => {
  const fetchMock = mockResponse(t, {})

  await api.getHealth()

  const options =
    fetchMock.mock.calls[0].arguments[1]

  assert.equal(
    options.headers.Accept,
    'application/json'
  )
})


test('passes request cancellation signals', async (t) => {
  const fetchMock = mockResponse(t, {})

  const controller = new AbortController()

  await api.getHealth(controller.signal)

  const options =
    fetchMock.mock.calls[0].arguments[1]

  assert.equal(
    options.signal,
    controller.signal
  )
})


test('handles missing environmental records', async (t) => {
  mockResponse(t, {}, 404)

  await assert.rejects(
    api.getLatest(),
    /API request failed \(404\)/
  )
})


test('handles invalid request parameters', async (t) => {
  mockResponse(t, {}, 422)

  await assert.rejects(
    api.getHourly(-1),
    /API request failed \(422\)/
  )
})


test('handles unavailable database services', async (t) => {
  mockResponse(t, {}, 503)

  await assert.rejects(
    api.getHealth(),
    /API request failed \(503\)/
  )
})


test('handles network connection failures', async (t) => {
  t.mock.method(
    globalThis,
    'fetch',
    async () => {
      throw new TypeError('Failed to fetch')
    }
  )

  await assert.rejects(
    api.getHealth(),
    /Unable to connect to the environmental data service/
  )
})


test('preserves aborted request errors', async (t) => {
  t.mock.method(
    globalThis,
    'fetch',
    async () => {
      const error = new Error('Request aborted')

      error.name = 'AbortError'

      throw error
    }
  )

  await assert.rejects(
    api.getHealth(),
    { name: 'AbortError' }
  )
})


test('handles empty hourly datasets', async (t) => {
  mockResponse(t, {
    count: 0,
    records: [],
  })

  const result = await api.getHourly()

  assert.deepEqual(result, {
    count: 0,
    records: [],
  })
})


test('rejects malformed JSON responses', async (t) => {
  t.mock.method(
    globalThis,
    'fetch',
    async () => ({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('Invalid JSON')
      },
    })
  )

  await assert.rejects(
    api.getHealth(),
    SyntaxError
  )
})
