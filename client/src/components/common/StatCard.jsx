import './StatCard.css';

export default function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'navy'
}) {
  return (
    <article className="stat-card">
      <div className="stat-card-top">
        <span className="stat-card-label">{label}</span>
        {Icon && (
          <span className={`stat-card-icon stat-tone-${tone}`} aria-hidden="true">
            <Icon size={18} strokeWidth={2} />
          </span>
        )}
      </div>
      <div className="stat-card-value">{value}</div>
      {hint && <p className="stat-card-hint">{hint}</p>}
    </article>
  );
}

