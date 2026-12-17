import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { AppHeader } from './AppHeader';
import { api } from '../api';

export const AppLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [alertsCount, setAlertsCount] = useState(0);

  useEffect(() => {
    api
      .getAlerts({ status: 'new' })
      .then((list) => setAlertsCount(list.length))
      .catch(() => {});
  }, []);

  return (
    <div className="flex h-screen bg-[#F7F6F0] dark:bg-[#121613] text-[#202720] dark:text-[#F0EFE7] overflow-hidden font-sans">
      <Sidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        alertsCount={alertsCount}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <AppHeader onToggleMobileMenu={() => setMobileOpen((o) => !o)} />

        <main className="flex-1 overflow-y-auto px-4 sm:px-8 lg:px-10 py-8">
          <div className="max-w-6xl mx-auto">
            <Outlet />
          </div>
        </main>

        <footer className="border-t border-[#E8E7DE] dark:border-[#2A322B] bg-[#F7F6F0] dark:bg-[#141915] py-2.5 px-4 text-center text-[11px] text-[#777F76] shrink-0">
          ConsentDrift identifies potential purpose discrepancies from submitted evidence. Findings are not proof of misuse or a legal violation.
        </footer>
      </div>
    </div>
  );
};
