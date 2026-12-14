import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import './AppShell.css';

export default function AppShell() {
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth > 960 : true
  );

  return (
    <div className={`crm-app-shell ${sidebarOpen ? 'sidebar-is-open' : 'sidebar-is-closed'}`}>
      <div className="crm-shell-ambient crm-shell-ambient-1" aria-hidden="true" />
      <div className="crm-shell-ambient crm-shell-ambient-2" aria-hidden="true" />

      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onExpand={() => setSidebarOpen(true)}
      />

      <div className="crm-main-wrapper">
        <Topbar
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        />
        <main className="crm-main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
