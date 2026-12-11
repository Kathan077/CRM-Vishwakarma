import { ArrowRight, Building2 } from 'lucide-react';
import { useCompany } from '../../hooks/useCompany.js';
import './CompanyScopePrompt.css';

export default function CompanyScopePrompt({
  moduleName = 'this module',
  description = 'Select a specific business unit below to view and manage its isolated data.'
}) {
  const { companies, switchCompany } = useCompany();

  return (
    <section className="scope-prompt-card">
      <div className="scope-prompt-icon">
        <Building2 size={24} />
      </div>
      <h2 className="scope-prompt-title">Select a Company for {moduleName}</h2>
      <p className="scope-prompt-desc">{description}</p>

      <div className="scope-prompt-companies">
        {companies.map((c) => (
          <button
            key={c._id}
            type="button"
            className="scope-company-btn"
            onClick={() => switchCompany(c._id)}
          >
            <span className="scope-company-prefix">{c.codePrefix}</span>
            <span className="scope-company-name">{c.name}</span>
            <ArrowRight size={14} className="scope-company-arrow" />
          </button>
        ))}
      </div>
    </section>
  );
}

