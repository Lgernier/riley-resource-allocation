import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import Teams from './pages/Teams';
import ResourcePool from './pages/ResourcePool';
import AIAssistant from './pages/AIAssistant';
import Integrations from './pages/Integrations';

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
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="projects" element={<Projects />} />
            <Route path="teams" element={<Teams />} />
            <Route path="resources" element={<ResourcePool />} />
            <Route path="ai-assistant" element={<AIAssistant />} />
            <Route path="integrations" element={<Integrations />} />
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