import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { FiUsers, FiFolder, FiCheckSquare, FiTrendingUp, FiAlertCircle, FiUpload } from 'react-icons/fi';
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';
import { useStore } from '../store/useStore';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import CSVUploadModal from '../components/modals/CSVUploadModal';
import CreateProjectModal from '../components/modals/CreateProjectModal';
//import CreateClientProjectModal from '../components/modals/CreateClientProjectModal';
import CreateTaskModal from '../components/modals/CreateTaskModal';

const Dashboard = () => {
  const navigate = useNavigate();
  const { 
    fetchUtilizationReport, 
    fetchTasks,
    fetchAllocationsHistory,
    projects, 
    teams, 
    tasks,
    utilization,
    allocationsHistory,
    appReady,
  } = useStore();
  const [loading, setLoading] = useState(true);
  const [showCSVModal, setShowCSVModal] = useState(false);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      try {
        await useStore.getState().ensureAppReady();
        if (cancelled) return;
        const { fetchTasks, fetchUtilizationReport, fetchAllocationsHistory } = useStore.getState();
        await Promise.all([
          fetchTasks(),
          fetchUtilizationReport(),
          fetchAllocationsHistory(),
        ]);
      } catch (error) {
        console.error('Failed to load dashboard data:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadData();
    return () => {
      cancelled = true;
    };
  }, []);

  // Calculate actual stats from data
  const activeProjects = projects?.filter(p => p.status !== 'Completed').length || 0;
  const openTasks = tasks?.filter(t => t.status !== 'Completed').length || 0;
  const overallUtilization = utilization?.overall?.utilization || 0;

  const recentActivities = [
    ...allocationsHistory.slice(0, 2).map((a) => ({
      action: 'Resource allocated',
      detail: `${a.employee} → ${a.to_team} (${a.hours}h)`,
      type: 'allocation',
    })),
    ...tasks.slice(-2).map((t) => ({
      action: t.assigned_to ? 'Task assigned' : 'Task created',
      detail: `${t.name}${t.assigned_to ? ` → ${t.assigned_to}` : ''}`,
      type: 'task',
    })),
    ...projects.slice(-2).map((p) => ({
      action: 'Project active',
      detail: `${p.client ? `${p.client} - ` : ''}${p.name}`,
      type: 'project',
    })),
  ].slice(0, 4);

  const overCapacityTeams = Object.entries(utilization?.by_team || {})
    .filter(([, data]) => data.utilization > 1)
    .map(([name]) => name);

  const poolCount = (utilization?.by_employee
    ? Object.values(utilization.by_employee).filter((e) => e.team === 'Pool').length
    : 0);

  const underUtilizedTeams = Object.entries(utilization?.by_team || {})
    .filter(([, data]) => data.utilization < 0.5 && data.capacity > 0)
    .map(([name]) => name);

  const stats = [
    {
      name: 'Active Projects',
      value: activeProjects,
      icon: FiFolder,
      color: 'text-discord-purple',
      bgColor: 'bg-discord-purple/20',
    },
    {
      name: 'Total Teams',
      value: teams?.length || 0,
      icon: FiUsers,
      color: 'text-discord-green',
      bgColor: 'bg-discord-green/20',
    },
    {
      name: 'Open Tasks',
      value: openTasks,
      icon: FiCheckSquare,
      color: 'text-yellow-400',
      bgColor: 'bg-yellow-400/20',
    },
    {
      name: 'Overall Utilization',
      value: `${Math.round(overallUtilization * 100)}%`,
      icon: FiTrendingUp,
      color: 'text-blue-400',
      bgColor: 'bg-blue-400/20',
    },
  ];

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
      },
    },
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
    },
  };

  if (loading || !appReady) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-white text-center px-6">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-discord-purple mx-auto"></div>
          <p className="mt-4">Loading demo data...</p>
          <p className="mt-2 text-sm text-gray-400">First load after idle can take up to a minute on free hosting.</p>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={containerVariants}
      className="p-6 max-w-7xl mx-auto"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">Welcome back! 👋</h1>
        <p className="text-gray-400">Here's what's happening with your resources today.</p>
      </motion.div>

      {/* Stats Grid */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {stats.map((stat) => (
          <motion.div
            key={stat.name}
            whileHover={{ scale: 1.02 }}
            className="bg-discord-dark rounded-lg p-6 border border-discord-light hover:border-discord-purple transition-all"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-400 text-sm">{stat.name}</p>
                <p className="text-2xl font-bold text-white mt-1">{stat.value}</p>
              </div>
              <div className={`${stat.bgColor} p-3 rounded-lg`}>
                <stat.icon className={`h-6 w-6 ${stat.color}`} />
              </div>
            </div>
          </motion.div>
        ))}
      </motion.div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Team Utilization */}
        <motion.div
          variants={itemVariants}
          className="lg:col-span-2 bg-discord-dark rounded-lg p-6 border border-discord-light"
        >
          <h2 className="text-xl font-semibold text-white mb-4">Team Utilization</h2>
          <div className="space-y-4">
            {teams?.slice(0, 5).map((team) => {
              const teamUtil = utilization?.by_team?.[team.name] || {};
              const percentage = Math.round((teamUtil.utilization || 0) * 100);
              const getColor = () => {
                if (percentage > 100) return 'bg-red-500';
                if (percentage > 85) return 'bg-yellow-500';
                if (percentage > 50) return 'bg-discord-green';
                return 'bg-blue-500';
              };

              return (
                <div key={team.name} className="flex items-center gap-4">
                  <div className="w-32 text-gray-300">{team.name}</div>
                  <div className="flex-1">
                    <div className="bg-discord-light rounded-full h-2 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(percentage, 100)}%` }}
                        transition={{ duration: 1, delay: 0.2 }}
                        className={`h-full ${getColor()}`}
                      />
                    </div>
                  </div>
                  <div className="w-12 text-right text-gray-400 text-sm">{percentage}%</div>
                </div>
              );
            })}
            {teams?.length === 0 && (
              <p className="text-gray-500 text-center py-4">No teams available. Import CSV data to get started.</p>
            )}
          </div>
        </motion.div>

        {/* Quick Actions */}
        <motion.div
          variants={itemVariants}
          className="bg-discord-dark rounded-lg p-6 border border-discord-light"
        >
          <h2 className="text-xl font-semibold text-white mb-4">Quick Actions</h2>
          <div className="space-y-3">
            <button 
              onClick={() => setShowCSVModal(true)}
              className="w-full btn-success text-left flex items-center gap-3"
            >
              <FiUpload className="h-4 w-4" />
              Import CSV Data
            </button>
            <button 
              onClick={() => setShowProjectModal(true)}
              className="w-full btn-primary text-left flex items-center gap-3"
            >
              <FiFolder className="h-4 w-4" />
              Create New Project
            </button>
            <button 
              onClick={() => setShowTaskModal(true)}
              className="w-full btn-secondary text-left flex items-center gap-3"
            >
              <FiCheckSquare className="h-4 w-4" />
              Add Task
            </button>
            <button 
              onClick={() => navigate('/resources')}
              className="w-full btn-secondary text-left flex items-center gap-3"
            >
              <FiUsers className="h-4 w-4" />
              Allocate Resources
            </button>
            <button 
              onClick={() => navigate('/ai-assistant')}
              className="w-full bg-gradient-to-r from-discord-purple to-indigo-600 hover:from-indigo-600 hover:to-discord-purple text-white px-4 py-2 rounded-md font-medium transition-all flex items-center gap-3"
            >
              <FiTrendingUp className="h-4 w-4" />
              Get AI Suggestions
            </button>
          </div>
        </motion.div>

        {/* Recent Activities */}
        <motion.div
          variants={itemVariants}
          className="lg:col-span-2 bg-discord-dark rounded-lg p-6 border border-discord-light"
        >
          <h2 className="text-xl font-semibold text-white mb-4">Recent Activities</h2>
          <div className="space-y-3">
            {(recentActivities.length > 0 ? recentActivities : [{
              action: 'No recent activity',
              detail: 'Import data or create projects to see updates here',
              type: 'project',
            }]).map((activity, index) => (
              <div key={index} className="flex items-center gap-4 p-3 rounded-lg hover:bg-discord-hover transition-colors">
                <div className={`w-2 h-2 rounded-full ${
                  activity.type === 'warning' ? 'bg-yellow-400' : 
                  activity.type === 'task' ? 'bg-discord-green' : 
                  'bg-discord-purple'
                }`} />
                <div className="flex-1">
                  <p className="text-white text-sm">{activity.action}</p>
                  <p className="text-gray-500 text-xs">{activity.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* AI Insights */}
        <motion.div
          variants={itemVariants}
          className="bg-gradient-to-br from-discord-purple/20 to-indigo-600/20 rounded-lg p-6 border border-discord-purple/50"
        >
          <div className="flex items-center gap-2 mb-4">
            <FiAlertCircle className="h-5 w-5 text-discord-purple" />
            <h2 className="text-xl font-semibold text-white">AI Insights</h2>
          </div>
          <div className="space-y-3">
            {overCapacityTeams.length > 0 && (
              <div className="bg-discord-dark/50 rounded-lg p-3">
                <p className="text-yellow-400 text-sm font-medium">Attention Needed</p>
                <p className="text-gray-300 text-sm mt-1">
                  {overCapacityTeams.join(', ')} {overCapacityTeams.length === 1 ? 'is' : 'are'} over capacity
                </p>
              </div>
            )}
            {poolCount > 0 && (
              <div className="bg-discord-dark/50 rounded-lg p-3">
                <p className="text-discord-green text-sm font-medium">Opportunity</p>
                <p className="text-gray-300 text-sm mt-1">{poolCount} resources available in pool</p>
              </div>
            )}
            {underUtilizedTeams.length > 0 && (
              <div className="bg-discord-dark/50 rounded-lg p-3">
                <p className="text-blue-400 text-sm font-medium">Recommendation</p>
                <p className="text-gray-300 text-sm mt-1">
                  Consider reallocating staff to {underUtilizedTeams.slice(0, 2).join(', ')}
                </p>
              </div>
            )}
            {overCapacityTeams.length === 0 && poolCount === 0 && underUtilizedTeams.length === 0 && (
              <div className="bg-discord-dark/50 rounded-lg p-3">
                <p className="text-gray-400 text-sm">Import employees and assign teams to generate insights.</p>
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* CSV Upload Modal */}
      <CSVUploadModal 
        isOpen={showCSVModal}
        onClose={() => setShowCSVModal(false)}
      />
      
      {/* Create Project Modal */}
      <CreateProjectModal
        isOpen={showProjectModal}
        onClose={() => setShowProjectModal(false)}
      />
      
      {/* Create Task Modal */}
      <CreateTaskModal
        isOpen={showTaskModal}
        onClose={() => setShowTaskModal(false)}
      />
    </motion.div>
  );
};

export default Dashboard;