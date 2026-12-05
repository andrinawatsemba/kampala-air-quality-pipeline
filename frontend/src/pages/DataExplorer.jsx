
import { useEffect, useState, useMemo } from 'react'

import {
  Database,
  Download,
  Search,
  RefreshCw,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
} from 'lucide-react'

import { api } from '../services/api'

import {
  formatValue,
  formatTime,
} from '../utils/formatters'

import {
  DATA_COLUMNS,
  filterRecords,
  sortRecords,
  downloadCsv,
} from '../utils/dataExplorer'

const PAGE_SIZE = 15

export default function DataExplorer({ refresh = 0 }) {
  const [records, setRecords] = useState([])
  const [limit, setLimit] = useState(72)
  const [dataType, setDataType] = useState('all')
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState('time')
  const [sortDirection, setSortDirection] = useState('desc')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadRecords() {
      setLoading(true)
      setError(null)

      try {
        const response = await api.getHourly(
          limit,
          true,
          controller.signal
        )

        if (!controller.signal.aborted) {
          setRecords(response.records ?? [])
          setPage(1)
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

    loadRecords()

    return () => controller.abort()
  }, [limit, refresh, retry])

  const filteredRecords = useMemo(() => {
    const filtered = filterRecords(
      records,
      search,
      dataType
    )

    return sortRecords(
      filtered,
      sortKey,
      sortDirection
    )
  }, [
    records,
    search,
    dataType,
    sortKey,
    sortDirection,
  ])

  const totalPages = Math.max(
    1,
    Math.ceil(filteredRecords.length / PAGE_SIZE)
  )

  const currentPage = Math.min(page, totalPages)

  const startIndex = (currentPage - 1) * PAGE_SIZE

  const visibleRecords = filteredRecords.slice(
    startIndex,
    startIndex + PAGE_SIZE
  )

  const historicalCount = records.filter(
    (record) => !record.is_forecast
  ).length

  const forecastCount = records.filter(
    (record) => record.is_forecast
  ).length

  function handleSort(key) {
    if (sortKey === key) {
      setSortDirection((direction) =>
        direction === 'asc' ? 'desc' : 'asc'
      )
    } else {
      setSortKey(key)
      setSortDirection('desc')
    }

    setPage(1)
  }

  function resetFilters() {
    setSearch('')
    setDataType('all')
    setSortKey('time')
    setSortDirection('desc')
    setPage(1)
  }

  function renderCell(record, key) {
    if (key === 'time') {
      return formatTime(record.time)
    }

    if (key === 'is_forecast') {
      return (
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
      )
    }

    return formatValue(
      record[key],
      key === 'relative_humidity_2m' ? 0 : 1
    )
  }

  return (
    <>
      <div className="panel-heading analytics-heading">
        <div>
          <h2>Explore environmental data</h2>
          <p>
            Browse, filter and export hourly
            environmental estimates.
          </p>
        </div>

        <button
          className="download-button"
          disabled={
            loading ||
            Boolean(error) ||
            !filteredRecords.length
          }
          onClick={() => downloadCsv(filteredRecords)}
        >
          <Download size={17} />
          Export CSV
        </button>
      </div>

      <div className="explorer-stats">
        <div className="explorer-stat">
          <span>Total loaded records</span>
          <strong>{records.length}</strong>
        </div>

        <div className="explorer-stat">
          <span>Historical records</span>
          <strong>{historicalCount}</strong>
        </div>

        <div className="explorer-stat">
          <span>Forecast records</span>
          <strong>{forecastCount}</strong>
        </div>

        <div className="explorer-stat">
          <span>Matching records</span>
          <strong>{filteredRecords.length}</strong>
        </div>
      </div>

      <section className="panel analytics-panel">
        <div className="panel-heading">
          <div>
            <h2>Environmental dataset</h2>
            <p>
              Search by date or select a data category.
            </p>
          </div>

          <Database size={23} color="#267762" />
        </div>

        <div className="explorer-toolbar">
          <label className="search-field">
            <Search size={18} />

            <input
              type="search"
              placeholder="Search date: YYYY-MM-DD"
              aria-label="Search records by date"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
            />
          </label>

          <select
            className="filter-select"
            aria-label="Number of records to retrieve"
            value={limit}
            onChange={(event) => {
              setLimit(Number(event.target.value))
              setPage(1)
            }}
          >
            <option value={24}>24 records</option>
            <option value={48}>48 records</option>
            <option value={72}>72 records</option>
            <option value={168}>168 records</option>
            <option value={336}>336 records</option>
            <option value={720}>720 records</option>
          </select>

          <select
            className="filter-select"
            aria-label="Filter by data type"
            value={dataType}
            onChange={(event) => {
              setDataType(event.target.value)
              setPage(1)
            }}
          >
            <option value="all">All data types</option>
            <option value="historical">
              Historical only
            </option>
            <option value="forecast">
              Forecast only
            </option>
          </select>

          <button
            className="refresh-button"
            onClick={resetFilters}
          >
            Reset filters
          </button>
        </div>

        {loading ? (
          <div className="loading-state">
            <RefreshCw
              size={28}
              className="spinning"
            />

            <h3>Loading environmental records</h3>
            <p>Retrieving data from the backend.</p>
          </div>
        ) : error ? (
          <div className="empty-state">
            <AlertCircle size={28} />

            <h2>Unable to load records</h2>
            <p>{error}</p>

            <button
              className="refresh-button"
              onClick={() => setRetry((value) => value + 1)}
            >
              Try again
            </button>
          </div>
        ) : !filteredRecords.length ? (
          <div className="empty-state">
            <Database size={28} />

            <h2>No matching records</h2>

            <p>
              Try a different date or data category.
            </p>

            <button
              className="refresh-button"
              onClick={resetFilters}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className="table-wrapper">
              <table className="data-table explorer-table">
                <thead>
                  <tr>
                    {DATA_COLUMNS.map((column) => (
                      <th
                        key={column.key}
                        aria-sort={
                          sortKey === column.key
                            ? sortDirection === 'asc'
                              ? 'ascending'
                              : 'descending'
                            : 'none'
                        }
                      >
                        <button
                          className="sort-button"
                          onClick={() => handleSort(column.key)}
                        >
                          {column.label}

                          {sortKey === column.key ? (
                            <span>
                              {sortDirection === 'asc'
                                ? '↑'
                                : '↓'}
                            </span>
                          ) : (
                            <ArrowUpDown size={12} />
                          )}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {visibleRecords.map((record) => (
                    <tr key={record.time}>
                      {DATA_COLUMNS.map((column) => (
                        <td key={column.key}>
                          {renderCell(record, column.key)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination">
              <p>
                Showing {startIndex + 1}–
                {Math.min(
                  startIndex + PAGE_SIZE,
                  filteredRecords.length
                )}
                {' of '}
                {filteredRecords.length} records
              </p>

              <div className="pagination-controls">
                <button
                  className="page-button"
                  aria-label="Previous page"
                  disabled={currentPage === 1}
                  onClick={() =>
                    setPage(currentPage - 1)
                  }
                >
                  <ChevronLeft size={17} />
                </button>

                <span>
                  Page {currentPage} of {totalPages}
                </span>

                <button
                  className="page-button"
                  aria-label="Next page"
                  disabled={currentPage >= totalPages}
                  onClick={() =>
                    setPage(currentPage + 1)
                  }
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </>
        )}

        <p className="chart-caption">
          CSV export includes all matching records,
          not just the current page. Missing measurements
          are displayed as N/A and exported as empty fields.
          All environmental timestamps use East Africa Time.
        </p>
      </section>

      <section className="panel analytics-panel">
        <div className="panel-heading">
          <div>
            <h2>Dataset documentation</h2>
            <p>Understanding the environmental variables</p>
          </div>
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Variable</th>
                <th>Unit</th>
                <th>Description</th>
              </tr>
            </thead>

            <tbody>
              <tr>
                <td>PM2.5</td>
                <td>µg/m³</td>
                <td>Fine particulate matter</td>
              </tr>

              <tr>
                <td>PM10</td>
                <td>µg/m³</td>
                <td>Inhalable particulate matter</td>
              </tr>

              <tr>
                <td>Nitrogen dioxide</td>
                <td>µg/m³</td>
                <td>Atmospheric NO₂ concentration</td>
              </tr>

              <tr>
                <td>Ozone</td>
                <td>µg/m³</td>
                <td>Ground-level O₃ concentration</td>
              </tr>

              <tr>
                <td>Temperature</td>
                <td>°C</td>
                <td>Air temperature at 2 metres</td>
              </tr>

              <tr>
                <td>Relative humidity</td>
                <td>%</td>
                <td>Atmospheric relative humidity</td>
              </tr>

              <tr>
                <td>Precipitation</td>
                <td>mm</td>
                <td>Hourly precipitation amount</td>
              </tr>

              <tr>
                <td>Forecast flag</td>
                <td>Boolean</td>
                <td>
                  Forecast or historical estimate
                  at ingestion time
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
