
import { useState } from 'react'
import {
  Thermometer,
  Droplets,
  CloudRain,
} from 'lucide-react'

import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'

import MetricCard from '../components/MetricCard'

import {
  formatValue,
  formatTime,
  parseKampalaTime,
} from '../utils/formatters'

const WEATHER_METRICS = [
  {
    key: 'temperature_2m',
    label: 'Temperature',
    unit: '°C',
    color: '#d97706',
  },
  {
    key: 'relative_humidity_2m',
    label: 'Relative humidity',
    unit: '%',
    color: '#0284c7',
  },
  {
    key: 'precipitation',
    label: 'Precipitation',
    unit: 'mm',
    color: '#267762',
  },
]

function WeatherChart({ records, metric }) {
  const chartData = records.map((record) => ({
    ...record,
    historical: record.is_forecast
      ? null
      : record[metric.key],
    forecast: record.is_forecast
      ? record[metric.key]
      : null,
  }))

  const isRainfall = metric.key === 'precipitation'

  const Chart = isRainfall ? BarChart : LineChart

  return (
    <section className="panel analytics-panel">
      <div className="panel-heading">
        <div>
          <h2>{metric.label} trends</h2>
          <p>Hourly {metric.label.toLowerCase()} ({metric.unit})</p>
        </div>
      </div>

      {chartData.length === 0 ? (
        <p className="empty-state">
          No weather records available.
        </p>
      ) : (
        <div className="chart-container">
          <ResponsiveContainer width="100%" height={300}>
            <Chart data={chartData}>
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
                minTickGap={40}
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

              <YAxis
                tick={{ fontSize: 12 }}
                unit={` ${metric.unit}`}
                width={65}
                domain={
                  metric.key === 'relative_humidity_2m'
                    ? [0, 100]
                    : ['auto', 'auto']
                }
              />

              <Tooltip
                labelFormatter={(value) =>
                  formatTime(new Date(value).toISOString())
                }
                formatter={(value) =>
                  `${formatValue(value)} ${metric.unit}`
                }
              />

              <Legend />

              {isRainfall ? (
                <>
                  <Bar
                    dataKey="historical"
                    name="Historical estimate"
                    fill={metric.color}
                    barSize={8}
                  />

                  <Bar
                    dataKey="forecast"
                    name="Forecast"
                    fill="#a3c8b9"
                    barSize={8}
                  />
                </>
              ) : (
                <>
                  <Line
                    type="linear"
                    dataKey="historical"
                    name="Historical estimate"
                    stroke={metric.color}
                    strokeWidth={2.5}
                    dot={false}
                    connectNulls={false}
                  />

                  <Line
                    type="linear"
                    dataKey="forecast"
                    name="Forecast"
                    stroke={metric.color}
                    strokeWidth={2.5}
                    strokeDasharray="6 4"
                    dot={false}
                    connectNulls={false}
                  />
                </>
              )}
            </Chart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  )
}

export default function Weather({ latest, records }) {
  const [includeForecast, setIncludeForecast] = useState(true)

  const weatherRecords = records
    .filter((record) =>
      includeForecast || !record.is_forecast
    )
    .map((record) => ({
      ...record,
      timestamp: parseKampalaTime(record.time)?.getTime(),
    }))
    .filter((record) => Number.isFinite(record.timestamp))
    .sort((a, b) => a.timestamp - b.timestamp)

  const historicalCount = weatherRecords.filter(
    (record) => !record.is_forecast
  ).length

  const forecastCount = weatherRecords.filter(
    (record) => record.is_forecast
  ).length

  return (
    <>
      <div className="panel-heading analytics-heading">
        <div>
          <h2>Weather overview</h2>
          <p>
            Atmospheric conditions and weather forecasts
            for Kampala.
          </p>
        </div>

        <label className="toggle-label">
          <input
            type="checkbox"
            checked={includeForecast}
            onChange={(event) =>
              setIncludeForecast(event.target.checked)
            }
          />
          Include forecasts
        </label>
      </div>

      <div className="secondary-grid">
        <MetricCard
          title="Temperature"
          value={latest.temperature_2m}
          unit="°C"
          icon={Thermometer}
          description="Latest historical temperature estimate"
        />

        <MetricCard
          title="Relative humidity"
          value={latest.relative_humidity_2m}
          unit="%"
          icon={Droplets}
          description="Latest atmospheric humidity estimate"
          decimals={0}
        />

        <MetricCard
          title="Precipitation"
          value={latest.precipitation}
          unit="mm"
          icon={CloudRain}
          description="Latest hourly precipitation estimate"
        />
      </div>

      <div className="weather-summary">
        <span>
          <strong>{historicalCount}</strong>
          {' historical records'}
        </span>

        <span>
          <strong>{forecastCount}</strong>
          {' forecast records'}
        </span>

        <span>
          <strong>{weatherRecords.length}</strong>
          {' total records'}
        </span>
      </div>

      {WEATHER_METRICS.map((metric) => (
        <WeatherChart
          key={metric.key}
          records={weatherRecords}
          metric={metric}
        />
      ))}

      <section className="panel analytics-panel">
        <div className="panel-heading">
          <div>
            <h2>Recent weather records</h2>
            <p>Latest 12 records in the selected dataset</p>
          </div>
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Time (EAT)</th>
                <th>Temperature</th>
                <th>Humidity</th>
                <th>Precipitation</th>
                <th>Data type</th>
              </tr>
            </thead>

            <tbody>
              {[...weatherRecords]
                .reverse()
                .slice(0, 12)
                .map((record) => (
                  <tr key={record.time}>
                    <td>{formatTime(record.time)}</td>

                    <td>
                      {formatValue(record.temperature_2m)}
                      {' °C'}
                    </td>

                    <td>
                      {formatValue(
                        record.relative_humidity_2m,
                        0
                      )}
                      {'%'}
                    </td>

                    <td>
                      {formatValue(record.precipitation)}
                      {' mm'}
                    </td>

                    <td>
                      <span
                        className={
                          record.is_forecast
                            ? 'table-status partial'
                            : 'table-status complete'
                        }
                      >
                        {record.is_forecast
                          ? 'Forecast'
                          : 'Historical'}
                      </span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>

          {!weatherRecords.length && (
            <p className="empty-state">
              No weather records available.
            </p>
          )}
        </div>
      </section>
    </>
  )
}
