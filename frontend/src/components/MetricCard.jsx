
import { formatValue } from '../utils/formatters'

export default function MetricCard({
  title,
  value,
  unit,
  icon: Icon,
  description,
  decimals = 1,
}) {
  return (
    <article className="metric-card">
      <div className="metric-heading">
        <span>{title}</span>

        <div className="metric-icon">
          <Icon size={20} />
        </div>
      </div>

      <div className="metric-value">
        {formatValue(value, decimals)}
        <span className="metric-unit">{unit}</span>
      </div>

      <p className="metric-description">
        {description}
      </p>
    </article>
  )
}
