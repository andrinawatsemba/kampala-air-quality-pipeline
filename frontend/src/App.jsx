
import { useEffect, useState } from 'react'

import {
  MapPin,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Info,
} from 'lucide-react'

import Sidebar from './components/Sidebar'
import Overview from './pages/Overview'
import Analytics from './pages/Analytics'
import Weather from './pages/Weather'
import DataExplorer from './pages/DataExplorer'

import { api } from './services/api'

import {
  formatTime,
  getDataAge,
} from './utils/formatters'

import './App.css'

const PAGE_TITLES = {
  overview: 'Air quality overview',
  analytics: 'Pollution analytics',
  weather: 'Weather conditions',
  data: 'Data explorer',
}

export default function App() {
  const [activePage, setActivePage] = useState('overview')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadData() {
      setLoading(true)
      setError(null)

      try {
        const [health, latest, hourly] = await Promise.all([
          api.getHealth(controller.signal),
          api.getLatest(controller.signal),
          api.getHourly(72, true, controller.signal),
        ])

        if (!controller.signal.aborted) {
          setData({
            health,
            latest,
            records: hourly.records,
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

    loadData()

    return () => controller.abort()
  }, [refresh])

  const age = getDataAge(data?.latest?.time)

  const fresh =
    age !== null &&
    age >= 0 &&
    age <= 6

  function renderPage() {
    switch (activePage) {
      case 'overview':
        return (
          <Overview
            latest={data.latest}
            records={data.records}
          />
        )

      case 'analytics':
        return <Analytics refresh={refresh} />

      case 'weather':
        return (
          <Weather
            latest={data.latest}
            records={data.records}
          />
        )

      case 'data':
        return <DataExplorer refresh={refresh} />

      default:
        return null
    }
  }

  return (
    <div className="app-layout">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
      />

      <main className="main-content">
        <header className="topbar">
          <div>
            <div className="location">
              <MapPin size={15} />
              Kampala, Uganda
            </div>

            <h1>{PAGE_TITLES[activePage]}</h1>
          </div>

          <button
            className="refresh-button"
            onClick={() =>
              setRefresh((value) => value + 1)
            }
            disabled={loading}
          >
            <RefreshCw
              size={17}
              className={loading ? 'spinning' : ''}
            />

            {loading ? 'Refreshing...' : 'Refresh data'}
          </button>
        </header>

        {loading && !data && (
          <div className="panel loading-state">
            <RefreshCw
              className="spinning"
              size={30}
            />

            <h3>Loading environmental data</h3>

            <p>
              Connecting to the AirWatch backend...
            </p>
          </div>
        )}

        {error && (
          <div className="error-banner" role="alert">
            <AlertCircle size={22} />

            <div>
              <strong>
                Unable to refresh environmental data
              </strong>

              <p>{error}</p>

              <p>
                Check that the FastAPI backend is running.
                {data && ' Previously loaded data is shown below.'}
              </p>
            </div>
          </div>
        )}

        {data && (
          <>
            <div className="system-bar">
              <div className="system-status">
                {error ? (
                  <AlertCircle size={17} />
                ) : (
                  <CheckCircle2 size={17} />
                )}

                <span>
                  {error
                    ? 'Connection interrupted'
                    : 'API and database connected'}
                </span>
              </div>

              <span>
                Updated: {formatTime(data.latest.time)}
              </span>

              <span
                className={fresh ? 'fresh' : 'stale'}
              >
                {age === null
                  ? 'Data age unavailable'
                  : `Data age: ${age.toFixed(1)} hours`}
              </span>
            </div>

            {renderPage()}

            <div className="information-note">
              <Info size={20} />

              <p>
                Environmental values are model-derived
                estimates from Open-Meteo, not direct
                ground-station measurements. Forecasts
                may change as models are updated.
              </p>
            </div>
          </>
        )}

        <footer className="footer">
          Kampala AirWatch · Environmental Monitoring Platform
        </footer>
      </main>
    </div>
  )
}
