import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { FiTrendingUp, FiUsers, FiClock, FiAlertCircle } from 'react-icons/fi';
import { useStore } from '../store/useStore';

const Analytics = () => {
  const { fetchUtilizationReport, fetchSkillsGap, utilization, skillsGap } = useStore();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadAnalytics = async () => {
      setLoading(true);
      try {
        await Promise.all([
          fetchUtilizationReport(),
          fetchSkillsGap()
        ]);
      } finally {
        setLoading(false);
      }
    };
    loadAnalytics();
  }, []);

  // Prepare chart data
  const teamUtilizationData = utilization?.by_team ? 
    Object.entries(utilization.by_team).map(([name, data]) => ({
      name: name.replace('_', ' '),
      utilization: Math.round(data.utilization * 100),
      capacity: data.capacity,
      allocated: data.allocated
    })) : [];

  const skillsGapData = skillsGap?.skills_analysis?.slice(0, 10).map(skill => ({
    skill: skill.skill,
    required: skill.required_hours,
    available: skill.available_hours,
    gap: Math.abs(skill.gap)
  })) || [];

  const utilizationDistribution = [
    { name: 'Optimal (70-100%)', value: 0, color: '#3ba55d' },
    { name: 'Underutilized (<70%)', value: 0, color: '#FFAB00' },
    { name: 'Overbooked (>100%)', value: 0, color: '#ed4245' }
  ];

  if (utilization?.by_employee) {
    Object.values(utilization.by_employee).forEach(emp => {
      if (emp.utilization > 1) utilizationDistribution[2].value++;
      else if (emp.utilization >= 0.7) utilizationDistribution[0].value++;
      else utilizationDistribution[1].value++;
    });
  }

  const COLORS = {
    purple: '#5865F2',
    green: '#3ba55d',
    red: '#ed4245',
    yellow: '#FFAB00',
    blue: '#0ea5e9'
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-discord-purple"></div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Analytics Dashboard</h1>
        <p className="text-gray-400 mt-1">Resource utilization and capacity insights</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-discord-dark rounded-lg p-4 border border-discord-light"
        >
          <div className="flex items-center justify-between mb-2">
            <FiTrendingUp className="h-5 w-5 text-discord-purple" />
            <span className="text-2xl font-bold text-white">
              {Math.round(utilization?.overall?.utilization * 100 || 0)}%
            </span>
          </div>
          <p className="text-sm text-gray-400">Overall Utilization</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-discord-dark rounded-lg p-4 border border-discord-light"
        >
          <div className="flex items-center justify-between mb-2">
            <FiUsers className="h-5 w-5 text-discord-green" />
            <span className="text-2xl font-bold text-white">
              {utilization?.overall?.total_capacity || 0}
            </span>
          </div>
          <p className="text-sm text-gray-400">Total Capacity (hrs)</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-discord-dark rounded-lg p-4 border border-discord-light"
        >
          <div className="flex items-center justify-between mb-2">
            <FiClock className="h-5 w-5 text-yellow-400" />
            <span className="text-2xl font-bold text-white">
              {utilization?.overall?.total_allocated || 0}
            </span>
          </div>
          <p className="text-sm text-gray-400">Allocated Hours</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-discord-dark rounded-lg p-4 border border-discord-light"
        >
          <div className="flex items-center justify-between mb-2">
            <FiAlertCircle className="h-5 w-5 text-red-400" />
            <span className="text-2xl font-bold text-white">
              {skillsGap?.total_gap || 0}
            </span>
          </div>
          <p className="text-sm text-gray-400">Skills Gap (hrs)</p>
        </motion.div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Team Utilization Chart */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-discord-dark rounded-lg p-6 border border-discord-light"
        >
          <h2 className="text-lg font-semibold text-white mb-4">Team Utilization</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={teamUtilizationData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#40444b" />
              <XAxis dataKey="name" stroke="#9ca3af" angle={-45} textAnchor="end" height={80} />
              <YAxis stroke="#9ca3af" />
              <Tooltip
                contentStyle={{ backgroundColor: '#2f3136', border: '1px solid #40444b' }}
                labelStyle={{ color: '#fff' }}
              />
              <Bar dataKey="utilization" fill={COLORS.purple} radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Utilization Distribution */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="bg-discord-dark rounded-lg p-6 border border-discord-light"
        >
          <h2 className="text-lg font-semibold text-white mb-4">Resource Distribution</h2>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={utilizationDistribution}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, value }) => `${name}: ${value}`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {utilizationDistribution.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ backgroundColor: '#2f3136', border: '1px solid #40444b' }}
                labelStyle={{ color: '#fff' }}
              />
            </PieChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Skills Gap Analysis */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className="bg-discord-dark rounded-lg p-6 border border-discord-light lg:col-span-2"
        >
          <h2 className="text-lg font-semibold text-white mb-4">Skills Gap Analysis</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={skillsGapData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#40444b" />
              <XAxis dataKey="skill" stroke="#9ca3af" angle={-45} textAnchor="end" height={80} />
              <YAxis stroke="#9ca3af" />
              <Tooltip
                contentStyle={{ backgroundColor: '#2f3136', border: '1px solid #40444b' }}
                labelStyle={{ color: '#fff' }}
              />
              <Legend />
              <Bar dataKey="required" fill={COLORS.purple} />
              <Bar dataKey="available" fill={COLORS.green} />
              <Bar dataKey="gap" fill={COLORS.red} />
            </BarChart>
          </ResponsiveContainer>
        </motion.div>
      </div>

      {/* Insights Panel */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="mt-6 bg-gradient-to-r from-discord-purple/20 to-indigo-600/20 rounded-lg p-6 border border-discord-purple/50"
      >
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <FiTrendingUp className="h-5 w-5 text-discord-purple" />
          Key Insights
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-discord-dark/50 rounded-lg p-4">
            <p className="text-yellow-400 text-sm font-medium mb-1">Attention Needed</p>
            <p className="text-gray-300 text-sm">
              {utilizationDistribution[2].value} employees are overbooked
            </p>
          </div>
          <div className="bg-discord-dark/50 rounded-lg p-4">
            <p className="text-discord-green text-sm font-medium mb-1">Opportunity</p>
            <p className="text-gray-300 text-sm">
              {Math.round((utilization?.overall?.total_capacity - utilization?.overall?.total_allocated) || 0)} hours available capacity
            </p>
          </div>
          <div className="bg-discord-dark/50 rounded-lg p-4">
            <p className="text-blue-400 text-sm font-medium mb-1">Skills Gap</p>
            <p className="text-gray-300 text-sm">
              Top missing skill: {skillsGapData[0]?.skill || 'None'}
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default Analytics;