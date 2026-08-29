import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import api, { API_URL } from '../services/api';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiHome,
  FiFolder,
  FiUsers,
  FiCheckSquare,
  FiDatabase,
  FiMessageSquare,
  FiBarChart2,
  FiSettings,
  FiMenu,
  FiX,
  FiMoon,
  FiSun,
  FiLink,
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
          // Free Render cold starts can take 30–60s; retry a couple times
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
    { name: 'Dashboard', href: '/dashboard', icon: FiHome },
    { name: 'Smart Allocations', href: '/ai-assistant', icon: HiOutlineSparkles, glow: true },
    { name: 'People Database', href: '/resources', icon: FiDatabase },
    { name: 'Projects (ROAR)', href: '/projects', icon: FiFolder },
    { name: 'Teams', href: '/teams', icon: FiUsers },
    { name: 'Integrations', href: '/integrations', icon: FiLink },
  ];

  return (
    <div className="h-screen flex overflow-hidden bg-discord-darkest">
      {/* Sidebar - Desktop */}
      <motion.div
        initial={{ width: 240 }}
        animate={{ width: sidebarCollapsed ? 60 : 240 }}
        transition={{ duration: 0.2 }}
        className="hidden md:flex md:flex-shrink-0"
      >
        <div className="flex flex-col w-full bg-discord-darker border-r border-discord-light">
          {/* Logo/Brand */}
          <div className="flex items-center h-16 px-4 border-b border-discord-light">
            <motion.div
              className="flex items-center gap-3"
              animate={{ justifyContent: sidebarCollapsed ? 'center' : 'flex-start' }}
            >
              <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 rounded-lg flex items-center justify-center shadow-lg">
                <span className="text-white font-bold text-sm">R</span>
              </div>
              <AnimatePresence>
                {!sidebarCollapsed && (
                  <motion.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="text-white font-bold text-lg tracking-wide"
                  >
                    RILEY
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto custom-scrollbar">
            {navigation.map((item) => (
              <NavLink
                key={item.name}
                to={item.href}
                className={({ isActive }) =>
                  `group flex items-center px-2 py-2 text-sm font-medium rounded-md transition-all ${
                    isActive
                      ? 'bg-discord-hover text-white'
                      : 'text-gray-400 hover:bg-discord-hover hover:text-white'
                  } ${item.glow ? 'hover:shadow-glow' : ''}`
                }
              >
                <item.icon
                  className={`${
                    sidebarCollapsed ? 'mx-auto' : 'mr-3'
                  } flex-shrink-0 h-5 w-5 ${
                    item.glow ? 'text-discord-purple' : ''
                  }`}
                />
                <AnimatePresence>
                  {!sidebarCollapsed && (
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                    >
                      {item.name}
                    </motion.span>
                  )}
                </AnimatePresence>
              </NavLink>
            ))}
          </nav>

          {/* Bottom section */}
          <div className="border-t border-discord-light p-4">
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="w-full flex items-center justify-center py-2 text-gray-400 hover:text-white transition-colors"
            >
              {sidebarCollapsed ? <FiMenu /> : <FiX />}
            </button>
          </div>
        </div>
      </motion.div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="md:hidden fixed inset-0 z-40 flex"
          >
            <motion.div
              initial={{ x: -240 }}
              animate={{ x: 0 }}
              exit={{ x: -240 }}
              className="relative flex-1 flex flex-col max-w-xs w-full bg-discord-darker"
            >
              <div className="absolute top-0 right-0 -mr-12 pt-2">
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="ml-1 flex items-center justify-center h-10 w-10 rounded-full focus:outline-none focus:ring-2 focus:ring-inset focus:ring-white"
                >
                  <FiX className="h-6 w-6 text-white" />
                </button>
              </div>
              
              {/* Mobile navigation */}
              <div className="flex-1 h-0 pt-5 pb-4 overflow-y-auto">
                <div className="flex-shrink-0 flex items-center px-4">
                  <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 rounded-lg flex items-center justify-center shadow-lg">
                    <span className="text-white font-bold text-sm">R</span>
                  </div>
                  <span className="ml-3 text-white font-bold text-lg tracking-wide">RILEY</span>
                </div>
                <nav className="mt-5 px-2 space-y-1">
                  {navigation.map((item) => (
                    <NavLink
                      key={item.name}
                      to={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `group flex items-center px-2 py-2 text-base font-medium rounded-md ${
                          isActive
                            ? 'bg-discord-hover text-white'
                            : 'text-gray-400 hover:bg-discord-hover hover:text-white'
                        }`
                      }
                    >
                      <item.icon className="mr-4 flex-shrink-0 h-6 w-6" />
                      {item.name}
                    </NavLink>
                  ))}
                </nav>
              </div>
            </motion.div>
            <div className="flex-shrink-0 w-14" aria-hidden="true" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main content */}
      <div className="flex flex-col w-0 flex-1 overflow-hidden">
        {/* Top bar */}
        <div className="relative z-10 flex-shrink-0 flex h-16 bg-discord-dark border-b border-discord-light">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="px-4 text-gray-400 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-discord-purple md:hidden"
          >
            <FiMenu className="h-6 w-6" />
          </button>
          
          <div className="flex-1 px-4 flex items-center justify-between">
            <div className="flex-1 flex">
              <div className="w-full flex md:ml-0">
                <div className="relative w-full text-gray-400 focus-within:text-gray-300">
                  <div className="text-xl font-semibold text-white">
                    {pageTitle}
                  </div>
                </div>
              </div>
            </div>
            
            <div className="ml-4 flex items-center md:ml-6 gap-4">
              {/* Status indicator */}
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full animate-pulse ${systemOnline ? 'bg-discord-green' : 'bg-red-500'}`}></div>
                <span className="text-sm text-gray-400">{systemOnline ? 'System Online' : 'Backend Offline'}</span>
              </div>
              
              <button
                type="button"
                onClick={() => window.open(`${API_URL || ''}/docs`, '_blank')}
                className="p-2 rounded-md text-gray-400 hover:text-white hover:bg-discord-hover transition-colors"
                title="API Settings"
              >
                <FiSettings className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Main content area */}
        <main className="flex-1 relative overflow-y-auto focus:outline-none bg-gpt-gray">
          <div className="h-full">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default Layout;