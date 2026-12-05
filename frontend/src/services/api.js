
const API_BASE = (
  import.meta.env?.VITE_API_URL || '/api'
).replace(/\/$/, '')

async function request(endpoint, params = {}, signal) {
  const query = new URLSearchParams(params).toString()

  const url = `${API_BASE}${endpoint}${query ? `?${query}` : ''}`

  let response

  try {
    response = await fetch(url, {
      signal,
      headers: {
        Accept: 'application/json',
      },
    })
  } catch (error) {
    if (error.name === 'AbortError') {
      throw error
    }

    throw new Error(
      'Unable to connect to the environmental data service',
      { cause: error }
    )
  }

  if (!response.ok) {
    throw new Error(
      `API request failed (${response.status})`
    )
  }

  return response.json()
}

export const api = {
  getInfo: (signal) =>
    request('/', {}, signal),

  getHealth: (signal) =>
    request('/health', {}, signal),

  getLatest: (signal) =>
    request('/air-quality/latest', {}, signal),

  getHourly: (
    limit = 72,
    includeForecast = true,
    signal
  ) =>
    request('/air-quality/hourly', {
      limit,
      include_forecast: includeForecast,
    }, signal),

  getDaily: (limit = 30, signal) =>
    request('/air-quality/daily', {
      limit,
    }, signal),

  getWeekly: (limit = 12, signal) =>
    request('/air-quality/weekly', {
      limit,
    }, signal),

  getWorstDays: (signal) =>
    request('/air-quality/worst-days', {}, signal),
}
