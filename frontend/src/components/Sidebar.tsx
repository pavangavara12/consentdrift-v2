import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Footprints,
  Mail,
  Globe,
  FileText,
  Inbox,
  ScanSearch,
  Network,
  BellRing,
  ShieldBan,
  FileEdit,
  FileCheck2,
  FilePlus2,
  BarChart3,
  Settings,
  Shield,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  alertsCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  mobileOpen,
  onCloseMobile,
  collapsed,
  onToggleCollapse,
  alertsCount = 0,
}) => {
  const { user } = useAuth();

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center ${collapsed ? 'justify-center px-2.5' : 'justify-between px-3'} py-1.5 rounded-[8px] text-[13px] font-medium transition-colors ${
      isActive
        ? 'bg-[#EDE8D9]/80 text-[#174D32] dark:bg-[#174D32]/30 dark:text-[#A8B9A4]'
        : 'text-[#777F76] hover:text-[#202720] dark:hover:text-[#F0EFE7] hover:bg-[#F7F6F0] dark:hover:bg-[#1E241F]'
    }`;

  const SectionLabel: React.FC<{ children: string }> = ({ children }) => {
    if (collapsed) return <div className="my-2 border-t border-[#E8E7DE] dark:border-[#2A322B]" />;
    return (
      <span className="px-3 text-[10px] font-semibold tracking-widest text-[#777F76] uppercase block mb-1">
        {children}
      </span>
    );
  };

  const initials = (user?.full_name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const content = (
    <div
      className={`flex flex-col h-full bg-white dark:bg-[#141915] border-r border-[#E8E7DE] dark:border-[#2A322B] select-none transition-all duration-200 ${
        collapsed ? 'w-[72px]' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-[#E8E7DE] dark:border-[#2A322B]">
        <NavLink to="/dashboard" className="flex items-center gap-2.5 min-w-0" onClick={onCloseMobile}>
          <div className="bg-[#174D32] p-1.5 rounded-[8px] text-white shrink-0">
            <Shield className="w-4 h-4" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <span className="text-[15px] font-semibold tracking-tight text-[#202720] dark:text-[#F0EFE7] block leading-tight">
                ConsentDrift
              </span>
              <span className="text-[10px] text-[#777F76] block leading-tight">
                Privacy Intelligence
              </span>
            </div>
          )}
        </NavLink>

        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden md:inline-flex p-1.5 rounded-[8px] text-[#777F76] hover:text-[#202720] dark:hover:text-white hover:bg-[#F7F6F0] dark:hover:bg-[#1E241F] transition"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>

        {mobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1.5 rounded-[8px] text-[#777F76] hover:text-[#202720] md:hidden"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-4" aria-label="Primary Navigation">
        <div>
          <SectionLabel>Overview</SectionLabel>
          <div className="space-y-0.5">
            <NavLink to="/dashboard" className={navLinkClass} onClick={onCloseMobile} title="Dashboard">
              <div className="flex items-center gap-2.5">
                <LayoutDashboard className="w-4 h-4 shrink-0" />
                {!collapsed && <span>Dashboard</span>}
              </div>
            </NavLink>
          </div>
        </div>

        <div>
          <SectionLabel>Email Monitoring</SectionLabel>
          <div className="space-y-0.5">
            <NavLink to="/footprint" className={navLinkClass} onClick={onCloseMobile} title="Email Footprint">
              <div className="flex items-center gap-2.5">
                <Footprints className="w-4 h-4 shrink-0" />
                {!collapsed && <span>Email Footprint</span>}
              </div>
            </NavLink>
            <NavLink to="/emails" className={navLinkClass} onClick={onCloseMobile} title="Connected Emails">
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 shrink-0" />
                {!collapsed && <span>Connected Emails</span>}
              </div>
            </NavLink>
            <NavLink to="/websites" className={navLinkClass} onClick={onCloseMobile} title="Registered Websites">
              <div className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 shrink-0" />
                {!collapsed && <span>Registered Websites</span>}
              </div>
            </NavLink>
            <NavLink to="/email-activity" className={navLinkClass} onClick={onCloseMobile} title="Email Activity">
              <div className="flex items-center gap-2.5">
                <Inbox className="w-4 h-4 shrink-0" />
                {!collapsed && <span>Email Activity</span>}
              </div>
            </NavLink>
            <NavLink to="/policies" className={navLinkClass} onClick={onCloseMobile} title="Privacy Policies">
              <div className="flex items-center gap-2.5">
                <FileText className="w-4 h-4 shrink-0" />
                {!collapsed && <span>Privacy Policies</span>}
              </div>
            </NavLink>
          </div>
        </div>

        <div>
          <SectionLabel>Intelligence</SectionLabel>
          <div className="space-y-0.5">
            <NavLink to="/evaluation" className={navLinkClass} onClick={onCloseMobile} title="AI Privacy Analysis">
              <div className="flex items-center gap-2.5">
                <ScanSearch className="w-4 h-4 shrink-0" />
                {!collapsed && <span>AI Privacy Analysis</span>}
              </div>
            </NavLink>
            <NavLink to="/data-sharing" className={navLinkClass} onClick={onCloseMobile} title="Data Sharing Insights">
              <div className="flex items-center gap-2.5">
                <Network className="w-4 h-4 shrink-0" />
                {!collapsed && <span>Data Sharing Insights</span>}
              </div>
            </NavLink>
            <NavLink to="/alerts" className={navLinkClass} onClick={onCloseMobile} title="Privacy Alerts">
              <div className="flex items-center gap-2.5">
                <BellRing className="w-4 h-4 shrink-0" />
                {!collapsed && <span>Privacy Alerts</span>}
              </div>
              {!collapsed && alertsCount > 0 && (
                <span className="px-1.5 py-0.5 text-[11px] font-medium bg-[#BD5148]/10 text-[#BD5148] rounded-full">
                  {alertsCount}
                </span>
              )}
            </NavLink>
          </div>
        </div>

        <div>
          <SectionLabel>Actions</SectionLabel>
          <div className="space-y-0.5">
            <NavLink to="/blocked-senders" className={navLinkClass} onClick={onCloseMobile} title="Blocked Senders">
              <div className="flex items-center gap-2.5">
                <ShieldBan className="w-4 h-4 shrink-0" />
                {!collapsed && <span>Blocked Senders</span>}
              </div>
            </NavLink>
            <NavLink to="/drafts" className={navLinkClass} onClick={onCloseMobile} title="Privacy Requests">
              <div className="flex items-center gap-2.5">
                <FileEdit className="w-4 h-4 shrink-0" />
                {!collapsed && <span>Privacy Requests</span>}
              </div>
            </NavLink>
          </div>
        </div>

        <div>
          <SectionLabel>Existing Features</SectionLabel>
          <div className="space-y-0.5">
            <NavLink to="/consents" end className={navLinkClass} onClick={onCloseMobile} title="My Consents">
              <div className="flex items-center gap-2.5">
                <FileCheck2 className="w-4 h-4 shrink-0" />
                {!collapsed && <span>My Consents</span>}
              </div>
            </NavLink>
            <NavLink to="/evidence/new" className={navLinkClass} onClick={onCloseMobile} title="Evidence">
              <div className="flex items-center gap-2.5">
                <FilePlus2 className="w-4 h-4 shrink-0" />
                {!collapsed && <span>Evidence</span>}
              </div>
            </NavLink>
            <NavLink to="/analytics" className={navLinkClass} onClick={onCloseMobile} title="Analytics">
              <div className="flex items-center gap-2.5">
                <BarChart3 className="w-4 h-4 shrink-0" />
                {!collapsed && <span>Analytics</span>}
              </div>
            </NavLink>
          </div>
        </div>

        <div>
          <SectionLabel>Preferences</SectionLabel>
          <div className="space-y-0.5">
            <NavLink to="/settings" className={navLinkClass} onClick={onCloseMobile} title="Settings">
              <div className="flex items-center gap-2.5">
                <Settings className="w-4 h-4 shrink-0" />
                {!collapsed && <span>Settings</span>}
              </div>
            </NavLink>
          </div>
        </div>
      </nav>

      {/* Bottom User Profile */}
      <div className="p-3 border-t border-[#E8E7DE] dark:border-[#2A322B]">
        <NavLink
          to="/settings"
          onClick={onCloseMobile}
          className={`flex items-center ${collapsed ? 'justify-center' : 'gap-2.5'} p-2 rounded-[8px] hover:bg-[#F7F6F0] dark:hover:bg-[#1E241F] transition`}
        >
          <div className="w-8 h-8 rounded-full bg-[#EDE8D9] dark:bg-[#174D32]/40 text-[#174D32] dark:text-[#A8B9A4] flex items-center justify-center text-xs font-semibold shrink-0">
            {initials}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[#202720] dark:text-[#F0EFE7] truncate">
                {user?.full_name || 'User'}
              </p>
              <p className="text-[11px] text-[#777F76] truncate">
                {user?.email || ''}
              </p>
            </div>
          )}
        </NavLink>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden md:flex shrink-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-[#202720]/30 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-50 flex">{content}</aside>
        </div>
      )}
    </>
  );
};
