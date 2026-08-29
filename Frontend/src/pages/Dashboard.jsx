import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { FiUsers, FiFolder, FiCheckSquare, FiTrendingUp, FiAlertCircle, FiUpload, FiArrowRight } from 'react-icons/fi';
import { useStore } from '../store/useStore';
import { useNavigate } from 'react-router-dom';
import CSVUploadModal from '../components/modals/CSVUploadModal';
import CreateProjectModal from '../components/modals/CreateProjectModal';
import CreateTaskModal from '../components/modals/CreateTaskModal';

const Dashboard = () => {
  const navigate = useNavigate();
  const {
    fetchProjects,
    fetchTeams,
    fetchEmployees,
    fetchUtilizationReport,
    fetchTasks,
    fetchAllocationsHistory,
    projects,
    teams,
    tasks,
    utilization,
    allocationsHistory,
  } = useStore();
  const [loading, setLoading] = useState(true);
  const [showCSVModal, setShowCSVModal] = useState(false);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        await Promise.all([
          fetchProjects(),
          fetchTeams(),
          fetchEmployees(),
          fetchTasks(),
          fetchUtilizationReport(),
          fetchAllocationsHistory(),
        ]);
      } catch (error) {
        console.error('Failed to load dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const activeProjects = projects?.filter((p) => p.status !== 'Completed').length || 0;
  const openTasks = tasks?.filter((t) => t.status !== 'Completed').length || 0;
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

  const poolCount = utilization?.by_employee
    ? Object.values(utilization.by_employee).filter((e) => e.team === 'Pool').length
    : 0;

  const underUtilizedTeams = Object.entries(utilization?.by_team || {})
    .filter(([, data]) => data.utilization < 0.5 && data.capacity > 0)
    .map(([name]) => name);

  const stats = [
    { name: 'Active Projects', value: activeProjects, icon: FiFolder },
    { name: 'Total Teams', value: teams?.length || 0, icon: FiUsers },
    { name: 'Open Tasks', value: openTasks, icon: FiCheckSquare },
    {
      name: 'Overall Utilization',
      value: `${Math.round(overallUtilization * 100)}%`,
      icon: FiTrendingUp,
    },
  ];

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.07 } },
  };

  const itemVariants = {
    hidden: { y: 14, opacity: 0 },
    visible: { y: 0, opacity: 1, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } },
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 rounded-full border-2 border-riley-signal/30 border-t-riley-signal animate-spin" />
          <p className="mt-4 text-sm text-riley-fog font-display">Loading RILEY…</p>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={containerVariants}
      className="p-6 md:p-8 max-w-7xl mx-auto"
    >
      <motion.div variants={itemVariants} className="mb-8">
        <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-riley-signal mb-2">
          Resource intelligence
        </p>
        <h1 className="font-display text-3xl md:text-4xl font-semibold text-riley-chalk tracking-tight mb-2">
          RILEY
        </h1>
        <p className="text-riley-fog max-w-xl text-[15px] leading-relaxed">
          Live capacity, staffing pressure, and allocation signals across your teams.
        </p>
      </motion.div>

      <motion.div
        variants={itemVariants}
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-8"
      >
        {stats.map((stat) => (
          <div
            key={stat.name}
            className="riley-panel px-4 py-4 flex items-start justify-between gap-3"
          >
            <div>
              <p className="text-[11px] uppercase tracking-wider text-riley-fog/80 mb-1">{stat.name}</p>
              <p className="font-display text-2xl font-semibold text-riley-chalk tabular-nums">
                {stat.value}
              </p>
            </div>
            <stat.icon className="h-4 w-4 text-riley-signal mt-1 opacity-80" />
          </div>
        ))}
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <motion.div variants={itemVariants} className="lg:col-span-2 riley-panel p-5 md:p-6">
          <div className="flex items-baseline justify-between mb-5">
            <h2 className="font-display text-lg font-semibold text-riley-chalk">Team utilization</h2>
            <button
              type="button"
              onClick={() => navigate('/teams')}
              className="text-xs text-riley-signal hover:text-riley-signal-dim inline-flex items-center gap-1"
            >
              View teams <FiArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="space-y-4">
            {teams?.slice(0, 5).map((team) => {
              const teamUtil = utilization?.by_team?.[team.name] || {};
              const percentage = Math.round((teamUtil.utilization || 0) * 100);
              const barColor =
                percentage > 100
                  ? 'bg-riley-danger'
                  : percentage > 85
                    ? 'bg-riley-warn'
                    : percentage > 50
                      ? 'bg-riley-signal'
                      : 'bg-sky-400/80';

              return (
                <div key={team.name} className="flex items-center gap-4">
                  <div className="w-28 md:w-36 text-sm text-riley-mist truncate">{team.name}</div>
                  <div className="flex-1">
                    <div className="bg-white/[0.06] rounded h-1.5 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(percentage, 100)}%` }}
                        transition={{ duration: 0.9, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
                        className={`h-full ${barColor}`}
                      />
                    </div>
                  </div>
                  <div className="w-12 text-right text-riley-fog text-sm tabular-nums">{percentage}%</div>
                </div>
              );
            })}
            {teams?.length === 0 && (
              <p className="text-riley-fog text-sm text-center py-6">
                No teams yet. Import CSV data to get started.
              </p>
            )}
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="riley-panel p-5 md:p-6">
          <h2 className="font-display text-lg font-semibold text-riley-chalk mb-4">Quick actions</h2>
          <div className="space-y-2">
            <button type="button" onClick={() => setShowCSVModal(true)} className="w-full btn-success text-left flex items-center gap-3">
              <FiUpload className="h-4 w-4" />
              Import CSV data
            </button>
            <button type="button" onClick={() => setShowProjectModal(true)} className="w-full btn-primary text-left flex items-center gap-3">
              <FiFolder className="h-4 w-4" />
              Create project
            </button>
            <button type="button" onClick={() => setShowTaskModal(true)} className="w-full btn-secondary text-left flex items-center gap-3">
              <FiCheckSquare className="h-4 w-4" />
              Add task
            </button>
            <button type="button" onClick={() => navigate('/resources')} className="w-full btn-secondary text-left flex items-center gap-3">
              <FiUsers className="h-4 w-4" />
              Allocate resources
            </button>
            <button
              type="button"
              onClick={() => navigate('/ai-assistant')}
              className="w-full bg-riley-raised hover:bg-white/[0.08] text-riley-chalk px-4 py-2.5 rounded-lg font-medium transition-colors border border-riley-signal/35 flex items-center gap-3"
            >
              <FiTrendingUp className="h-4 w-4 text-riley-signal" />
              Ask Claude for suggestions
            </button>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="lg:col-span-2 riley-panel p-5 md:p-6">
          <h2 className="font-display text-lg font-semibold text-riley-chalk mb-4">Recent activity</h2>
          <div className="space-y-1">
            {(recentActivities.length > 0
              ? recentActivities
              : [
                  {
                    action: 'No recent activity',
                    detail: 'Import data or create projects to see updates here',
                    type: 'project',
                  },
                ]
            ).map((activity, index) => (
              <div
                key={index}
                className="flex items-center gap-4 px-3 py-3 rounded-lg hover:bg-white/[0.03] transition-colors"
              >
                <div
                  className={`w-1.5 h-1.5 rounded-full ${
                    activity.type === 'warning'
                      ? 'bg-riley-warn'
                      : activity.type === 'task'
                        ? 'bg-riley-ok'
                        : 'bg-riley-signal'
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-riley-chalk text-sm">{activity.action}</p>
                  <p className="text-riley-fog text-xs truncate">{activity.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div
          variants={itemVariants}
          className="riley-panel p-5 md:p-6 border-riley-signal/20 bg-gradient-to-br from-riley-signal/[0.07] to-transparent"
        >
          <div className="flex items-center gap-2 mb-4">
            <FiAlertCircle className="h-4 w-4 text-riley-signal" />
            <h2 className="font-display text-lg font-semibold text-riley-chalk">Signals</h2>
          </div>
          <div className="space-y-2.5">
            {overCapacityTeams.length > 0 && (
              <div className="rounded-lg p-3 bg-riley-ink/40 border border-white/[0.05]">
                <p className="text-riley-warn text-sm font-medium">Attention</p>
                <p className="text-riley-mist text-sm mt-1">
                  {overCapacityTeams.join(', ')} {overCapacityTeams.length === 1 ? 'is' : 'are'} over
                  capacity
                </p>
              </div>
            )}
            {poolCount > 0 && (
              <div className="rounded-lg p-3 bg-riley-ink/40 border border-white/[0.05]">
                <p className="text-riley-ok text-sm font-medium">Opportunity</p>
                <p className="text-riley-mist text-sm mt-1">{poolCount} resources available in pool</p>
              </div>
            )}
            {underUtilizedTeams.length > 0 && (
              <div className="rounded-lg p-3 bg-riley-ink/40 border border-white/[0.05]">
                <p className="text-sky-300 text-sm font-medium">Recommendation</p>
                <p className="text-riley-mist text-sm mt-1">
                  Consider reallocating staff to {underUtilizedTeams.slice(0, 2).join(', ')}
                </p>
              </div>
            )}
            {overCapacityTeams.length === 0 && poolCount === 0 && underUtilizedTeams.length === 0 && (
              <div className="rounded-lg p-3 bg-riley-ink/40 border border-white/[0.05]">
                <p className="text-riley-fog text-sm">
                  Import employees and assign teams to generate insights.
                </p>
              </div>
            )}
          </div>
        </motion.div>
      </div>

      <CSVUploadModal isOpen={showCSVModal} onClose={() => setShowCSVModal(false)} />
      <CreateProjectModal isOpen={showProjectModal} onClose={() => setShowProjectModal(false)} />
      <CreateTaskModal isOpen={showTaskModal} onClose={() => setShowTaskModal(false)} />
    </motion.div>
  );
};

export default Dashboard;
