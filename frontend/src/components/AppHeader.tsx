import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  Bell,
  LogOut,
  Settings as SettingsIcon,
  CheckCheck,
  Search,
  Sun,
  Moon,
  RefreshCw,
  WifiOff,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api, checkIsBackendOnline, isStandaloneDemoMode, retryBackendConnection } from '../api';
import { NotificationItem } from '../types';

interface AppHeaderProps {
  onToggleMobileMenu: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({ onToggleMobileMenu }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [backendOnline, setBackendOnline] = useState<boolean>(true);
  const [retrying, setRetrying] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  const loadNotifications = async () => {
    try {
      const data = await api.getNotifications();
      setNotifications(data);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    loadNotifications();
    checkIsBackendOnline().then(setBackendOnline);
    const interval = setInterval(() => {
      loadNotifications();
      checkIsBackendOnline().then(setBackendOnline);
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifMenu(false);
      }
      if (userRef.current && !userRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleRetryBackend = async () => {
    setRetrying(true);
    const ok = await retryBackendConnection();
    setBackendOnline(ok);
    setRetrying(false);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim();
    if (q) {
      navigate(`/consents?q=${encodeURIComponent(q)}`);
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleMarkAllRead = async () => {
    try {
      await api.markNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // Ignore
    }
  };

  const getBreadcrumb = () => {
    const path = location.pathname;
    if (path === '/dashboard') return 'Dashboard';
    if (path === '/footprint') return 'Email Footprint';
    if (path === '/data-sharing') return 'Data Sharing Insights';
    if (path === '/emails') return 'Connected Emails';
    if (path === '/websites') return 'Registered Websites';
    if (path.startsWith('/websites/')) return 'Website Detail';
    if (path === '/policies') return 'Privacy Policies';
    if (path === '/email-activity') return 'Email Activity';
    if (path === '/consents') return 'Privacy Analysis & Consents';
    if (path === '/consents/new') return 'New Consent';
    if (path.startsWith('/consents/')) return 'Consent Detail';
    if (path === '/evidence/new') return 'Evidence Library';
    if (path.startsWith('/analyses/')) return 'Purpose Drift Analysis';
    if (path === '/alerts') return 'Privacy Alerts';
    if (path === '/blocked-senders') return 'Blocked Senders';
    if (path === '/drafts') return 'Privacy Requests';
    if (path === '/analytics') return 'Data Sharing Insights';
    if (path === '/evaluation') return 'Analysis Benchmark';
    if (path === '/settings') return 'Settings';
    return 'ConsentDrift';
  };

  return (
    <header className="h-16 border-b border-[#E8E7DE] dark:border-[#2A322B] bg-[#F7F6F0]/90 dark:bg-[#141915]/90 backdrop-blur sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="p-2 rounded-[8px] text-[#777F76] hover:text-[#202720] dark:hover:text-white hover:bg-[#F0EFE7] dark:hover:bg-[#1E241F] md:hidden transition"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 text-xs sm:text-sm truncate">
          <span className="text-[#777F76] hidden sm:inline">ConsentDrift</span>
          <span className="text-[#A8B9A4] hidden sm:inline">/</span>
          <span className="font-medium text-[#202720] dark:text-[#F0EFE7] truncate">
            {getBreadcrumb()}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <form onSubmit={handleSearchSubmit} className="hidden lg:block relative w-56">
          <Search className="w-3.5 h-3.5 text-[#777F76] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={quickSearch}
            onChange={(e) => setQuickSearch(e.target.value)}
            placeholder="Search consents..."
            className="w-full bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] pl-8 pr-3 py-1.5 text-xs text-[#202720] dark:text-[#F0EFE7] placeholder-[#777F76] focus:outline-none focus:border-[#174D32] transition"
          />
        </form>

        {(isStandaloneDemoMode() || !backendOnline) && (
          <button
            type="button"
            onClick={handleRetryBackend}
            disabled={retrying}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#C58B35]/10 border border-[#C58B35]/30 text-[11px] font-medium text-[#C58B35] hover:bg-[#C58B35]/20 transition"
          >
            {retrying ? <RefreshCw className="w-3 h-3 animate-spin" /> : <WifiOff className="w-3 h-3" />}
            <span>{isStandaloneDemoMode() ? 'Demo Mode' : 'Offline · Retry'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="p-2 rounded-[8px] text-[#777F76] hover:text-[#202720] dark:hover:text-white hover:bg-[#F0EFE7] dark:hover:bg-[#1E241F] transition"
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setShowNotifMenu((prev) => !prev)}
            className="p-2 rounded-[8px] text-[#777F76] hover:text-[#202720] dark:hover:text-white hover:bg-[#F0EFE7] dark:hover:bg-[#1E241F] transition relative"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#BD5148]" />
            )}
          </button>

          {showNotifMenu && (
            <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[12px] shadow-md overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-[#E8E7DE] dark:border-[#2A322B] flex items-center justify-between">
                <span className="text-xs font-medium text-[#202720] dark:text-[#F0EFE7]">
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#174D32] dark:text-[#A8B9A4] hover:underline"
                  >
                    <CheckCheck className="w-3 h-3" />
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-[#E8E7DE] dark:divide-[#2A322B]">
                {notifications.length === 0 ? (
                  <p className="p-6 text-center text-xs text-[#777F76]">No notifications yet.</p>
                ) : (
                  notifications.slice(0, 12).map((n) => (
                    <Link
                      key={n.id}
                      to={n.link}
                      onClick={() => setShowNotifMenu(false)}
                      className={`block px-4 py-3 text-xs hover:bg-[#F7F6F0] dark:hover:bg-[#1E241F] transition ${
                        !n.is_read ? 'bg-[#EDE8D9]/40 dark:bg-[#174D32]/20' : ''
                      }`}
                    >
                      <p className="text-[#202720] dark:text-[#F0EFE7]">{n.message}</p>
                      <span className="text-[11px] text-[#777F76] mt-1 block">
                        {new Date(n.created_at).toLocaleString()}
                      </span>
                    </Link>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Dropdown */}
        <div className="relative" ref={userRef}>
          <button
            type="button"
            onClick={() => setShowUserMenu((prev) => !prev)}
            className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] bg-white dark:bg-[#181D19] hover:bg-[#F0EFE7]/60 transition"
          >
            <span className="w-6 h-6 rounded-full bg-[#EDE8D9] dark:bg-[#174D32]/40 text-[#174D32] dark:text-[#A8B9A4] text-[11px] font-semibold flex items-center justify-center">
              {(user?.full_name || 'U').charAt(0).toUpperCase()}
            </span>
            <span className="hidden sm:inline text-xs font-medium text-[#202720] dark:text-[#F0EFE7] max-w-[110px] truncate">
              {user?.full_name || 'Account'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#777F76]" />
          </button>

          {showUserMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[12px] shadow-md py-1.5 z-50">
              <div className="px-3.5 py-2 border-b border-[#E8E7DE] dark:border-[#2A322B]">
                <p className="text-xs font-medium text-[#202720] dark:text-[#F0EFE7] truncate">
                  {user?.full_name}
                </p>
                <p className="text-[11px] text-[#777F76] truncate">{user?.email}</p>
              </div>
              <Link
                to="/settings"
                onClick={() => setShowUserMenu(false)}
                className="flex items-center gap-2 px-3.5 py-2 text-xs text-[#202720] dark:text-[#F0EFE7] hover:bg-[#F7F6F0] dark:hover:bg-[#1E241F]"
              >
                <SettingsIcon className="w-3.5 h-3.5 text-[#777F76]" />
                Settings
              </Link>
              <button
                type="button"
                onClick={async () => {
                  setShowUserMenu(false);
                  await logout();
                  navigate('/login');
                }}
                className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-[#BD5148] hover:bg-[#BD5148]/10 text-left"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
