
import {
  Wind,
  Cloud,
  Thermometer,
  Droplets,
  CloudRain,
  Activity,
} from 'lucide-react'

import MetricCard from '../components/MetricCard'
import PollutionChart from '../components/PollutionChart'

export default function Overview({ latest, records }) {
  return (
    <>
      <div className="section-heading">
        <h2>Environmental overview</h2>
        <p>Latest available estimates for Kampala</p>
      </div>

      <div className="metrics-grid">
        <MetricCard
          title="PM2.5"
          value={latest.pm2_5}
          unit="µg/m³"
          icon={Wind}
          description="Fine particulate matter"
        />

        <MetricCard
          title="PM10"
          value={latest.pm10}
          unit="µg/m³"
          icon={Cloud}
          description="Inhalable particulate matter"
        />

        <MetricCard
          title="Temperature"
          value={latest.temperature_2m}
          unit="°C"
          icon={Thermometer}
          description="Near-surface temperature"
        />

        <MetricCard
          title="Humidity"
          value={latest.relative_humidity_2m}
          unit="%"
          icon={Droplets}
          description="Relative humidity"
          decimals={0}
        />
      </div>

      <PollutionChart records={records} />

      <div className="secondary-grid">
        <MetricCard
          title="Nitrogen dioxide"
          value={latest.nitrogen_dioxide}
          unit="µg/m³"
          icon={Activity}
          description="NO₂ concentration"
        />

        <MetricCard
          title="Ozone"
          value={latest.ozone}
          unit="µg/m³"
          icon={Wind}
          description="Ground-level ozone concentration"
        />

        <MetricCard
          title="Precipitation"
          value={latest.precipitation}
          unit="mm"
          icon={CloudRain}
          description="Hourly precipitation"
        />
      </div>
    </>
  )
}
