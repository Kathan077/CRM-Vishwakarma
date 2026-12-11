import './Card.css';

export default function Card({ title, subtitle, action, children, className = '', noPadding = false }) {
  return (
    <section className={`crm-card ${className}`}>
      {(title || action) && (
        <header className="crm-card-header">
          <div>
            {title && <h2 className="crm-card-title">{title}</h2>}
            {subtitle && <p className="crm-card-subtitle">{subtitle}</p>}
          </div>
          {action && <div className="crm-card-action">{action}</div>}
        </header>
      )}
      <div className={noPadding ? 'crm-card-body-flush' : 'crm-card-body'}>
        {children}
      </div>
    </section>
  );
}

