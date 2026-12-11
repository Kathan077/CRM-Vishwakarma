import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { ROUTES } from '../../config/routes.js';
import './UnauthorizedPage.css';

export default function UnauthorizedPage() {
  const navigate = useNavigate();

  return (
    <div className="unauth-page">
      <section className="unauth-card">
        <EmptyState
          icon={ShieldAlert}
          title="Access Restricted"
          description="You do not currently have permission to open that module. Contact your Company Admin or Super Admin if access is needed."
          action={
            <Button icon={ArrowLeft} onClick={() => navigate(ROUTES.HOME)}>
              Return to Dashboard
            </Button>
          }
        />
      </section>
    </div>
  );
}

