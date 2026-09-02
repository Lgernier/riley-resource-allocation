import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Layout from './components/Layout';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Projects = lazy(() => import('./pages/Projects'));
const Teams = lazy(() => import('./pages/Teams'));
const ResourcePool = lazy(() => import('./pages/ResourcePool'));
const AIAssistant = lazy(() => import('./pages/AIAssistant'));
const Integrations = lazy(() => import('./pages/Integrations'));

const PageLoader = () => (
  <div className="flex items-center justify-center h-full">
    <div className="text-white text-center px-6">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-discord-purple mx-auto" />
      <p className="mt-3 text-sm text-gray-400">Loading...</p>
    </div>
  </div>
);

function App() {
  return (
    <Router>
      <div className="h-screen overflow-hidden bg-discord-darkest">
        <Toaster
          position="bottom-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#40444b',
              color: '#fff',
              border: '1px solid #5865F2',
            },
            success: {
              iconTheme: {
                primary: '#3ba55d',
                secondary: '#fff',
              },
            },
            error: {
              iconTheme: {
                primary: '#ed4245',
                secondary: '#fff',
              },
            },
          }}
        />

        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route
              path="dashboard"
              element={
                <Suspense fallback={<PageLoader />}>
                  <Dashboard />
                </Suspense>
              }
            />
            <Route
              path="projects"
              element={
                <Suspense fallback={<PageLoader />}>
                  <Projects />
                </Suspense>
              }
            />
            <Route
              path="teams"
              element={
                <Suspense fallback={<PageLoader />}>
                  <Teams />
                </Suspense>
              }
            />
            <Route
              path="resources"
              element={
                <Suspense fallback={<PageLoader />}>
                  <ResourcePool />
                </Suspense>
              }
            />
            <Route
              path="ai-assistant"
              element={
                <Suspense fallback={<PageLoader />}>
                  <AIAssistant />
                </Suspense>
              }
            />
            <Route
              path="integrations"
              element={
                <Suspense fallback={<PageLoader />}>
                  <Integrations />
                </Suspense>
              }
            />
            <Route path="analytics" element={<Navigate to="/dashboard" replace />} />
            <Route path="tasks" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Routes>
      </div>
    </Router>
  );
}

export default App;
