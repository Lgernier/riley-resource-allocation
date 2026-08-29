import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import api, { API_URL } from '../services/api';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiHome,
  FiFolder,
  FiUsers,
  FiDatabase,
  FiMenu,
  FiX,
  FiLink,
  FiSettings,
  FiChevronLeft,
  FiChevronRight,
} from 'react-icons/fi';
import { HiOutlineSparkles } from 'react-icons/hi';

const Layout = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const [systemOnline, setSystemOnline] = useState(true);

  const pageTitles = {
    dashboard: 'Dashboard',
    'ai-assistant': 'Smart Allocations',
    resources: 'People Database',
    projects: 'Projects (ROAR)',
    teams: 'Teams',
    integrations: 'Integrations',
  };

  const pageTitle = pageTitles[location.pathname.split('/')[1]] || 'Dashboard';

  useEffect(() => {
    let cancelled = false;
    const ping = (attempt = 0) => {
      api.checkHealth()
        .then(() => {
          if (!cancelled) setSystemOnline(true);
        })
        .catch(() => {
          if (cancelled) return;
          if (attempt < 2) {
            setTimeout(() => ping(attempt + 1), 8000);
          } else {
            setSystemOnline(false);
          }
        });
    };
    ping();
    return () => {
      cancelled = true;
    };
  }, [location.pathname]);

  const navigation = [
    { name: 'Dashboard', href: '/dashboard', icon: FiHome, group: 'Overview' },
    { name: 'Smart Allocations', href: '/ai-assistant', icon: HiOutlineSparkles, group: 'Overview', accent: true },
    { name: 'People Database', href: '/resources', icon: FiDatabase, group: 'Workspace' },
    { name: 'Projects (ROAR)', href: '/projects', icon: FiFolder, group: 'Workspace' },
    { name: 'Teams', href: '/teams', icon: FiUsers, group: 'Workspace' },
    { name: 'Integrations', href: '/integrations', icon: FiLink, group: 'System' },
  ];

  const groups = ['Overview', 'Workspace', 'System'];

  const NavItems = ({ collapsed, onNavigate }) => (
    <nav className="flex-1 px-2 py-3 space-y-4 overflow-y-auto custom-scrollbar">
      {groups.map((group) => {
        const items = navigation.filter((n) => n.group === group);
        if (!items.length) return null;
        return (
          <div key={group}>
            {!collapsed && (
              <p className="px-2.5 mb-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase text-riley-fog/50">
                {group}
              </p>
            )}
            <div className="space-y-0.5">
              {items.map((item) => (
                <NavLink
                  key={item.name}
                  to={item.href}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `sidebar-item ${isActive ? 'active' : ''} ${collapsed ? 'justify-center px-2' : ''}`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && !collapsed && <span className="riley-rail" aria-hidden />}
                      <item.icon
                        className={`flex-shrink-0 h-[18px] w-[18px] ${
                          item.accent ? 'text-riley-signal' : isActive ? 'text-riley-chalk' : ''
                        }`}
                      />
                      <AnimatePresence>
                        {!collapsed && (
                          <motion.span
                            initial={{ opacity: 0, x: -4 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0 }}
                            className="text-[13px] font-medium truncate"
                          >
                            {item.name}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="h-screen flex overflow-hidden riley-shell">
      {/* Desktop sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: sidebarCollapsed ? 72 : 248 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="hidden md:flex md:flex-shrink-0"
      >
        <div className="flex flex-col w-full riley-glass">
          <div className="flex items-center h-[4.25rem] px-3 border-b border-white/[0.06]">
            <div className={`flex items-center gap-3 w-full ${sidebarCollapsed ? 'justify-center' : 'px-1'}`}>
              <div className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-riley-signal to-teal-700 flex items-center justify-center shadow-soft">
                <span className="font-display text-riley-ink font-bold text-sm tracking-tight">R</span>
              </div>
              <AnimatePresence>
                {!sidebarCollapsed && (
                  <motion.div
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -6 }}
                    className="min-w-0"
                  >
                    <p className="font-display text-riley-chalk font-semibold text-[15px] tracking-tight leading-none">
                      RILEY
                    </p>
                    <p className="text-[11px] text-riley-fog mt-1 truncate">Resource intelligence</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <NavItems collapsed={sidebarCollapsed} />

          <div className="border-t border-white/[0.06] p-2">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-riley-fog hover:text-riley-chalk hover:bg-white/[0.04] transition-colors"
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? <FiChevronRight /> : <FiChevronLeft />}
              {!sidebarCollapsed && <span className="text-xs">Collapse</span>}
            </button>
          </div>
        </div>
      </motion.aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="md:hidden fixed inset-0 z-40 flex"
          >
            <button
              type="button"
              className="absolute inset-0 bg-black/60"
              aria-label="Close menu"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="relative flex flex-col w-[260px] max-w-[80%] h-full riley-glass z-10"
            >
              <div className="flex items-center gap-3 px-4 h-[4.25rem] border-b border-white/[0.06]">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-riley-signal to-teal-700 flex items-center justify-center">
                  <span className="font-display text-riley-ink font-bold text-sm">R</span>
                </div>
                <div>
                  <p className="font-display text-riley-chalk font-semibold">RILEY</p>
                  <p className="text-[11px] text-riley-fog">Resource intelligence</p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="ml-auto p-2 text-riley-fog hover:text-riley-chalk"
                >
                  <FiX />
                </button>
              </div>
              <NavItems collapsed={false} onNavigate={() => setMobileMenuOpen(false)} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-col w-0 flex-1 overflow-hidden">
        <header className="relative z-10 flex-shrink-0 flex h-[4.25rem] bg-riley-panel/60 backdrop-blur-md border-b border-white/[0.06]">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="px-4 text-riley-fog focus:outline-none md:hidden"
          >
            <FiMenu className="h-6 w-6" />
          </button>

          <div className="flex-1 px-4 md:px-6 flex items-center justify-between">
            <div>
              <p className="font-display text-lg font-semibold text-riley-chalk tracking-tight">{pageTitle}</p>
            </div>

            <div className="flex items-center gap-3">
              <div
                className={`flex items-center gap-2 px-2.5 py-1 rounded-md border text-xs ${
                  systemOnline
                    ? 'border-riley-ok/25 bg-riley-ok/10 text-riley-ok'
                    : 'border-riley-danger/25 bg-riley-danger/10 text-riley-danger'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${systemOnline ? 'bg-riley-ok' : 'bg-riley-danger'}`} />
                {systemOnline ? 'Online' : 'Offline'}
              </div>

              <button
                type="button"
                onClick={() => window.open(`${API_URL || ''}/docs`, '_blank')}
                className="p-2 rounded-lg text-riley-fog hover:text-riley-chalk hover:bg-white/[0.04] transition-colors"
                title="API docs"
              >
                <FiSettings className="h-5 w-5" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 relative overflow-y-auto focus:outline-none riley-mesh">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="h-full"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
};

export default Layout;
