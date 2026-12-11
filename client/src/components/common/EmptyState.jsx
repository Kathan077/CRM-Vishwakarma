import './EmptyState.css';

export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="crm-empty-state">
      {Icon && (
        <div className="crm-empty-icon">
          <Icon size={22} />
        </div>
      )}
      <h3 className="crm-empty-title">{title}</h3>
      {description && <p className="crm-empty-desc">{description}</p>}
      {action && <div className="crm-empty-action">{action}</div>}
    </div>
  );
}

