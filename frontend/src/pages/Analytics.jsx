
import { useEffect, useState } from 'react'
import {
  Activity,
  Calendar,
  Wind,
  RefreshCw,
  AlertCircle,
} from 'lucide-react'

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'

import { api } from '../services/api'
import { formatValue } from '../utils/formatters'
import MetricCard from '../components/MetricCard'

function formatDate(value) {
  if (!value) return 'N/A'

  const date = new Date(
    `${String(value).slice(0, 10)}T00:00:00+03:00`
  )

  if (Number.isNaN(date.getTime())) return 'N/A'

  return date.toLocaleDateString('en-GB', {
    timeZone: 'Africa/Kampala',
    day: 'numeric',
    month: 'short',
  })
}

function sortByDate(records, key) {
  return [...records].sort((a, b) =>
    String(a[key]).localeCompare(String(b[key]))
  )
}

export default function Analytics({ refresh = 0 }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [period, setPeriod] = useState(30)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadAnalytics() {
      setLoading(true)
      setError(null)

      try {
        const [daily, weekly, worst] = await Promise.all([
          api.getDaily(period, controller.signal),
          api.getWeekly(12, controller.signal),
          api.getWorstDays(controller.signal),
        ])

        if (!controller.signal.aborted) {
          setData({
            daily: sortByDate(daily.records, 'day'),
            weekly: sortByDate(
              weekly.records,
              'week_start'
            ),
            worst: worst.records,
          })
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message)
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadAnalytics()

    return () => controller.abort()
  }, [period, retry, refresh])

  if (loading) {
    return (
      <section className="panel loading-state">
        <RefreshCw size={28} className="spinning" />
        <h3>Loading pollution analytics</h3>
        <p>Retrieving historical environmental summaries.</p>
      </section>
    )
  }

  if (error) {
    return (
      <section className="panel empty-state">
        <AlertCircle size={28} />
        <h2>Unable to load analytics</h2>
        <p>{error}</p>

        <button
          className="refresh-button"
          onClick={() => setRetry((value) => value + 1)}
        >
          <RefreshCw size={16} />
          Try again
        </button>
      </section>
    )
  }

  if (!data) return null

  const completeDays = data.daily.filter(
    (record) => record.is_complete_day === true
  )

  const validAverages = completeDays
    .map((record) => record.avg_pm2_5)
    .filter(
      (value) =>
        value !== null &&
        value !== undefined &&
        Number.isFinite(Number(value))
    )
    .map(Number)

  const highestPM25 = validAverages.length
    ? Math.max(...validAverages)
    : null

  const averagePM25 = validAverages.length
    ? validAverages.reduce((sum, value) => sum + value, 0) /
      validAverages.length
    : null

  return (
    <>
      <div className="panel-heading analytics-heading">
        <div>
          <h2>Historical pollution analysis</h2>
          <p>
            Explore daily and weekly environmental trends.
          </p>
        </div>

        <select
          className="filter-select"
          aria-label="Number of daily summaries"
          value={period}
          onChange={(event) =>
            setPeriod(Number(event.target.value))
          }
        >
          <option value={7}>Latest 7 days</option>
          <option value={14}>Latest 14 days</option>
          <option value={30}>Latest 30 days</option>
          <option value={90}>Latest 90 days</option>
        </select>
      </div>

      <div className="secondary-grid">
        <MetricCard
          title="Mean daily PM2.5"
          value={averagePM25}
          unit="µg/m³"
          icon={Wind}
          description="Mean of available complete-day averages"
        />

        <MetricCard
          title="Highest daily PM2.5"
          value={highestPM25}
          unit="µg/m³"
          icon={Activity}
          description="Highest average among selected complete days"
        />

        <MetricCard
          title="Complete days"
          value={completeDays.length}
          unit={`of ${data.daily.length}`}
          icon={Calendar}
          description="Days containing 24 hourly records"
          decimals={0}
        />
      </div>

      <section className="panel analytics-panel">
        <div className="panel-heading">
          <div>
            <h2>Daily particulate matter</h2>
            <p>Average daily PM2.5 and PM10 concentrations</p>
          </div>
        </div>

        {data.daily.length ? (
          <div className="chart-container">
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={data.daily}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                />

                <XAxis
                  dataKey="day"
                  tickFormatter={formatDate}
                  tick={{ fontSize: 12 }}
                  minTickGap={20}
                />

                <YAxis
                  tick={{ fontSize: 12 }}
                  unit=" µg/m³"
                  width={85}
                />

                <Tooltip
                  labelFormatter={formatDate}
                  formatter={(value) =>
                    `${formatValue(value)} µg/m³`
                  }
                />

                <Legend />

                <Bar
                  dataKey="avg_pm2_5"
                  name="PM2.5"
                  fill="#267762"
                  radius={[4, 4, 0, 0]}
                />

                <Bar
                  dataKey="avg_pm10"
                  name="PM10"
                  fill="#8eb8a6"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="empty-state">
            No daily summaries available.
          </p>
        )}

        <p className="chart-caption">
          Daily averages may include partial days.
          Missing measurements are not treated as zero.
        </p>
      </section>

      <section className="panel analytics-panel">
        <div className="panel-heading">
          <div>
            <h2>Weekly pollution trends</h2>
            <p>Aggregated historical particulate matter values</p>
          </div>
        </div>

        {data.weekly.length ? (
          <div className="chart-container">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={data.weekly}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                />

                <XAxis
                  dataKey="week_start"
                  tickFormatter={formatDate}
                  tick={{ fontSize: 12 }}
                />

                <YAxis
                  tick={{ fontSize: 12 }}
                  unit=" µg/m³"
                  width={85}
                />

                <Tooltip
                  labelFormatter={formatDate}
                  formatter={(value) =>
                    `${formatValue(value)} µg/m³`
                  }
                />

                <Legend />

                <Bar
                  dataKey="avg_pm2_5"
                  name="PM2.5"
                  fill="#267762"
                  radius={[4, 4, 0, 0]}
                />

                <Bar
                  dataKey="avg_pm10"
                  name="PM10"
                  fill="#8eb8a6"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="empty-state">
            No weekly summaries available.
          </p>
        )}

        <p className="chart-caption">
          Weekly summaries use available historical records
          and may represent incomplete weeks.
        </p>
      </section>

      <section className="panel analytics-panel">
        <div className="panel-heading">
          <div>
            <h2>Highest pollution days</h2>
            <p>Highest daily PM2.5 averages across stored history</p>
          </div>
        </div>

        {data.worst.length ? (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Date</th>
                  <th>Avg. PM2.5</th>
                  <th>Max. PM2.5</th>
                  <th>Rainfall</th>
                </tr>
              </thead>

              <tbody>
                {data.worst.slice(0, 10).map((record, index) => (
                  <tr key={record.day ?? index}>
                    <td>
                      <span className="rank-number">
                        {index + 1}
                      </span>
                    </td>

                    <td>{String(record.day).slice(0, 10)}</td>

                    <td>
                      <strong>
                        {formatValue(record.avg_pm2_5)}
                      </strong>
                      {' µg/m³'}
                    </td>

                    <td>
                      {formatValue(record.max_pm2_5)}
                      {' µg/m³'}
                    </td>

                    <td>
                      {formatValue(record.total_rain_mm)}
                      {' mm'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty-state">
            More complete historical days are needed
            to generate pollution rankings.
          </p>
        )}

        <p className="chart-caption">
          A complete day contains 24 hourly records,
          but individual pollutant measurements may still
          be missing.
        </p>
      </section>

      <section className="panel analytics-panel">
        <div className="panel-heading">
          <div>
            <h2>Data completeness</h2>
            <p>Hourly record coverage by day</p>
          </div>
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Hours recorded</th>
                <th>Coverage</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {[...data.daily].reverse().map((record) => {
                const hours = Number(record.hours_recorded)

                const coverage = Number.isFinite(hours)
                  ? Math.max(0, Math.min(100, hours / 24 * 100))
                  : 0

                return (
                  <tr key={record.day}>
                    <td>{String(record.day).slice(0, 10)}</td>

                    <td>
                      {formatValue(record.hours_recorded, 0)}
                      {' / 24'}
                    </td>

                    <td>
                      <div className="coverage-cell">
                        <div className="coverage-track">
                          <div
                            className="coverage-fill"
                            style={{ width: `${coverage}%` }}
                          />
                        </div>

                        <span>{coverage.toFixed(0)}%</span>
                      </div>
                    </td>

                    <td>
                      <span
                        className={
                          record.is_complete_day
                            ? 'table-status complete'
                            : 'table-status partial'
                        }
                      >
                        {record.is_complete_day
                          ? 'Complete'
                          : 'Partial'}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          {!data.daily.length && (
            <p className="empty-state">
              No coverage records available.
            </p>
          )}
        </div>
      </section>
    </>
  )
}
