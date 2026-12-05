
import { useState } from 'react'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'

import {
  formatTime,
  parseKampalaTime,
} from '../utils/formatters'

const POLLUTANTS = [
  { label: 'PM2.5', value: 'pm2_5' },
  { label: 'PM10', value: 'pm10' },
  { label: 'NO₂', value: 'nitrogen_dioxide' },
  { label: 'O₃', value: 'ozone' },
]

export default function PollutionChart({ records }) {
  const [pollutant, setPollutant] = useState('pm2_5')

  const selected = POLLUTANTS.find(
    (item) => item.value === pollutant
  )

  const chartData = records
    .map((record) => ({
      ...record,
      timestamp: parseKampalaTime(record.time)?.getTime(),
      historical: record.is_forecast
        ? null
        : record[pollutant],
      forecast: record.is_forecast
        ? record[pollutant]
        : null,
    }))
    .filter((record) => Number.isFinite(record.timestamp))
    .sort((a, b) => a.timestamp - b.timestamp)

  return (
    <section className="panel chart-panel">
      <div className="panel-heading">
        <div>
          <h2>Pollution trends</h2>
          <p>Historical estimates and forecast concentrations</p>
        </div>

        <div className="pollutant-selector">
          {POLLUTANTS.map((item) => (
            <button
              key={item.value}
              className={
                pollutant === item.value ? 'selected' : ''
              }
              onClick={() => setPollutant(item.value)}
              aria-pressed={pollutant === item.value}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <p className="chart-unit">
        {selected.label} concentration (µg/m³)
      </p>

      {chartData.length === 0 ? (
        <p className="empty-state">
          No environmental records available.
        </p>
      ) : (
        <div className="chart-container">
          <ResponsiveContainer width="100%" height={320}>
            <LineChart
              data={chartData}
              margin={{
                top: 10,
                right: 15,
                left: 0,
                bottom: 10,
              }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#e2e8f0"
              />

              <XAxis
                dataKey="timestamp"
                type="number"
                scale="time"
                domain={['dataMin', 'dataMax']}
                minTickGap={35}
                tick={{ fontSize: 11 }}
                tickFormatter={(value) =>
                  new Date(value).toLocaleString('en-GB', {
                    timeZone: 'Africa/Kampala',
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                  })
                }
              />

              <YAxis tick={{ fontSize: 12 }} />

              <Tooltip
                labelFormatter={(value) =>
                  formatTime(new Date(value).toISOString())
                }
                formatter={(value) =>
                  `${Number(value).toFixed(1)} µg/m³`
                }
              />

              <Legend />

              <Line
                type="linear"
                dataKey="historical"
                name="Historical estimate"
                stroke="#0d9488"
                strokeWidth={2.5}
                dot={false}
                connectNulls={false}
              />

              <Line
                type="linear"
                dataKey="forecast"
                name="Forecast"
                stroke="#d97706"
                strokeWidth={2.5}
                strokeDasharray="6 4"
                dot={false}
                connectNulls={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  )
}
