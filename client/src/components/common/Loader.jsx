import { Loader2 } from 'lucide-react';
import './Loader.css';

export default function Loader({ label = 'Loading...', fullScreen = false }) {
  return (
    <div className={`crm-loader ${fullScreen ? 'crm-loader-full' : ''}`} role="status">
      <Loader2 size={24} className="crm-loader-spinner" />
      <span>{label}</span>
    </div>
  );
}

