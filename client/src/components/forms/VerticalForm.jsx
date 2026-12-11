import './VerticalForm.css';

export default function VerticalForm({
  onSubmit,
  children,
  footer,
  className = '',
  maxWidth = '100%'
}) {
  return (
    <form
      className={`vertical-form crm-vform ${className}`}
      style={{ maxWidth }}
      onSubmit={onSubmit}
      noValidate
    >
      {children}
      {footer && <div className="crm-vform-footer">{footer}</div>}
    </form>
  );
}

export function VerticalFormSection({
  id,
  stepNumber,
  icon: Icon,
  title,
  description,
  children
}) {
  return (
    <section id={id} className="crm-vform-section">
      {(title || description) && (
        <header className="crm-vform-section-head">
          <div className="crm-vform-section-title-row">
            {(Icon || stepNumber) && (
              <span className="crm-vform-section-badge" aria-hidden="true">
                {Icon ? <Icon size={16} /> : stepNumber}
              </span>
            )}
            <div>
              {title && <h3 className="crm-vform-section-title">{title}</h3>}
              {description && <p className="crm-vform-section-desc">{description}</p>}
            </div>
          </div>
        </header>
      )}
      <div className="crm-vform-section-fields">{children}</div>
    </section>
  );
}
