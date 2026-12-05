
import {
  Wind,
  LayoutDashboard,
  ChartNoAxesCombined,
  CloudSun,
  Database,
  Code,
} from 'lucide-react'

const navigation = [
  {
    id: 'overview',
    label: 'Overview',
    icon: LayoutDashboard,
  },
  {
    id: 'analytics',
    label: 'Pollution analytics',
    icon: ChartNoAxesCombined,
  },
  {
    id: 'weather',
    label: 'Weather',
    icon: CloudSun,
  },
  {
    id: 'data',
    label: 'Data explorer',
    icon: Database,
  },
]

export default function Sidebar({
  activePage,
  onNavigate,
}) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-icon">
          <Wind size={25} />
        </div>

        <div>
          <h2>Kampala AirWatch</h2>
          <p>Environmental intelligence</p>
        </div>
      </div>

      <p className="navigation-label">WORKSPACE</p>

      <nav className="navigation">
        {navigation.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={
              `nav-item ${activePage === id ? 'active' : ''}`
            }
            onClick={() => onNavigate(id)}
            aria-current={
              activePage === id ? 'page' : undefined
            }
          >
            <Icon size={19} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="source-info">
          <span className="status-dot" />

          <div>
            <strong>Open-Meteo</strong>
            <p>Environmental data source</p>
          </div>
        </div>

        <a
          className="github-link"
          href="https://github.com/andrinawatsemba/kampala-air-quality-pipeline"
          target="_blank"
          rel="noopener noreferrer"
        >
          <Code size={18} />
          View source code
        </a>

        <p className="version">Kampala AirWatch v1.0</p>
      </div>
    </aside>
  )
}
