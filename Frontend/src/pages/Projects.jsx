import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  FiPlus, FiClock, FiEdit, FiTrash,
  FiBriefcase, FiDollarSign, FiCalendar, FiUsers,
} from 'react-icons/fi';
import { HiOutlineSparkles } from 'react-icons/hi';
import { useStore } from '../store/useStore';
import CreateProjectModal from '../components/modals/CreateProjectModal';
import ProjectOptimizeModal from '../components/modals/ProjectOptimizeModal';
import toast from 'react-hot-toast';

const Projects = () => {
  const navigate = useNavigate();
  const {
    projects,
    ensureAppReady,
    fetchProjects,
    deleteProject,
    optimizeProject,
    applyAllocation,
    applyProjectMoves,
    loadingStates,
  } = useStore();

  const loading = loadingStates.projects;
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);
  const [optimizeProjectState, setOptimizeProjectState] = useState(null);
  const [optimizeResult, setOptimizeResult] = useState(null);
  const [optimizeLoading, setOptimizeLoading] = useState(false);
  const [useAiOptimize, setUseAiOptimize] = useState(true);
  const [applying, setApplying] = useState(false);
  const [viewMode, setViewMode] = useState('grid');
  const [filterClient, setFilterClient] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  useEffect(() => {
    ensureAppReady().then(() => fetchProjects({ silent: true }));
  }, [ensureAppReady, fetchProjects]);

  const uniqueClients = [...new Set(projects.map((p) => p.client).filter(Boolean))];

  const filteredProjects = projects.filter((project) => {
    const matchesClient = filterClient === 'all' || project.client === filterClient;
    const matchesStatus = filterStatus === 'all' || project.status === filterStatus;
    return matchesClient && matchesStatus;
  });

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'active': return 'bg-discord-green/20 text-discord-green border-discord-green/30';
      case 'planning': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
      case 'completed': return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
      case 'on-hold': return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
      default: return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
    }
  };

  const getUtilizationColor = (allocated, sold) => {
    if (!sold) return 'text-gray-400';
    const percentage = (allocated / sold) * 100;
    if (percentage >= 100) return 'text-discord-green';
    if (percentage >= 70) return 'text-yellow-400';
    return 'text-red-400';
  };

  const getProgressPercent = (project) => {
    const sold = project.total_sold_hours || 0;
    if (!sold) return 0;
    return Math.round(((project.total_allocated_hours || 0) / sold) * 100);
  };

  const runOptimize = useCallback(async (project, useAi) => {
    setOptimizeLoading(true);
    setOptimizeResult(null);
    try {
      const result = await optimizeProject(project.id, useAi);
      setOptimizeResult(result);
      const count = result.moves?.length || 0;
      toast.success(
        useAi
          ? `AI optimization complete — ${count} move(s) suggested`
          : `Quick optimize — ${count} move(s) suggested`
      );
    } catch {
      toast.error('Optimization failed');
    } finally {
      setOptimizeLoading(false);
    }
  }, [optimizeProject]);

  const openOptimize = (project) => {
    setOptimizeProjectState(project);
    setOptimizeResult(null);
    runOptimize(project, useAiOptimize);
  };

  const handleToggleAi = (useAi) => {
    setUseAiOptimize(useAi);
    if (optimizeProjectState) {
      runOptimize(optimizeProjectState, useAi);
    }
  };

  const handleApplyMove = async (move) => {
    if (!optimizeProjectState) return;
    setApplying(true);
    try {
      await applyAllocation({
        from_employee: move.from_employee,
        from_team: move.from_team || 'Pool',
        to_team: move.to_team,
        hours: move.hours,
        project_id: optimizeProjectState.id,
        reason: move.reason,
      });
      await fetchProjects();
      const updated = useStore.getState().projects.find((p) => p.id === optimizeProjectState.id);
      if (updated) setOptimizeProjectState(updated);
      setOptimizeResult((prev) => ({
        ...prev,
        moves: (prev?.moves || []).filter(
          (m) => m.from_employee !== move.from_employee || m.to_team !== move.to_team
        ),
      }));
    } finally {
      setApplying(false);
    }
  };

  const handleApplyAll = async () => {
    if (!optimizeProjectState || !optimizeResult?.moves?.length) return;
    setApplying(true);
    try {
      await applyProjectMoves(optimizeProjectState, optimizeResult.moves);
      toast.success('All moves applied');
      setOptimizeResult((prev) => ({ ...prev, moves: [] }));
      const updated = useStore.getState().projects.find((p) => p.id === optimizeProjectState.id);
      if (updated) setOptimizeProjectState(updated);
    } finally {
      setApplying(false);
    }
  };

  const handleDelete = async (project) => {
    if (!window.confirm(`Delete project "${project.name}"?`)) return;
    await deleteProject(project.id);
    if (selectedProject?.id === project.id) setSelectedProject(null);
  };

  const ProjectCard = ({ project }) => (
    <motion.div
      key={project.id}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4 }}
      className="bg-discord-dark rounded-lg p-6 border border-discord-light hover:border-discord-purple transition-all"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <FiBriefcase className="h-4 w-4 text-discord-purple" />
            <span className="text-sm text-discord-purple font-medium">{project.client}</span>
          </div>
          <h3 className="text-lg font-semibold text-white">
            {project.name?.replace(`${project.client} - `, '') || project.name}
          </h3>
        </div>
        <span className={`badge ${getStatusColor(project.status)}`}>
          {project.status || 'Active'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-discord-darker rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1">
            <FiClock className="h-3 w-3 text-gray-400" />
            <span className="text-xs text-gray-400">Hours</span>
          </div>
          <p className={`text-sm font-medium ${getUtilizationColor(project.total_allocated_hours, project.total_sold_hours)}`}>
            {project.total_allocated_hours || 0} / {project.total_sold_hours || 0}
          </p>
        </div>
        <div className="bg-discord-darker rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1">
            <FiDollarSign className="h-3 w-3 text-gray-400" />
            <span className="text-xs text-gray-400">Budget</span>
          </div>
          <p className="text-sm font-medium text-discord-green">
            ${(project.total_budget || project.metadata?.totalBudget || 0).toLocaleString()}
          </p>
        </div>
      </div>

      {project.teams?.length > 0 && (
        <div className="mb-4">
          <p className="text-xs text-gray-400 mb-2">Teams</p>
          <div className="flex flex-wrap gap-1">
            {project.teams.slice(0, 4).map((team) => (
              <button
                key={team}
                type="button"
                onClick={() => navigate('/teams')}
                className="text-xs bg-discord-light px-2 py-1 rounded text-gray-300 hover:bg-discord-hover"
              >
                {team}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mb-4">
        <div className="flex justify-between text-xs text-gray-400 mb-1">
          <span>Staffing progress</span>
          <span>{getProgressPercent(project)}%</span>
        </div>
        <div className="bg-discord-light rounded-full h-2 overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(getProgressPercent(project), 100)}%` }}
            className="h-full bg-gradient-to-r from-discord-purple to-indigo-600"
          />
        </div>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={() => setSelectedProject(project)} className="flex-1 btn-secondary text-sm">
          Details
        </button>
        <button
          type="button"
          onClick={() => openOptimize(project)}
          className="flex-1 bg-gradient-to-r from-purple-600/30 to-pink-600/30 hover:from-purple-600/50 hover:to-pink-600/50 text-purple-200 border border-purple-500/40 px-3 py-1.5 rounded-md text-sm font-medium flex items-center justify-center gap-1"
        >
          <HiOutlineSparkles className="w-4 h-4" />
          Optimize
        </button>
      </div>
    </motion.div>
  );

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Client Projects</h1>
          <p className="text-gray-400 mt-1">Manage campaigns and AI-powered resource optimization</p>
        </div>
        <div className="flex gap-2">
          <div className="bg-discord-dark rounded-lg p-1 flex">
            {['grid', 'list'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1 rounded text-sm capitalize ${viewMode === mode ? 'bg-discord-purple text-white' : 'text-gray-400'}`}
              >
                {mode}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setShowCreateModal(true)} className="btn-primary flex items-center gap-2">
            <FiPlus className="h-4 w-4" />
            New Project
          </button>
        </div>
      </div>

      <div className="flex gap-4 mb-6">
        <select value={filterClient} onChange={(e) => setFilterClient(e.target.value)} className="select-field">
          <option value="all">All Clients</option>
          {uniqueClients.map((client) => (
            <option key={client} value={client}>{client}</option>
          ))}
        </select>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="select-field">
          <option value="all">All Status</option>
          <option value="Active">Active</option>
          <option value="Planning">Planning</option>
          <option value="On-Hold">On Hold</option>
          <option value="Completed">Completed</option>
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-discord-purple" />
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="bg-discord-dark rounded-lg p-12 text-center border border-discord-light">
          <FiBriefcase className="h-12 w-12 text-gray-500 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">No projects yet</h3>
          <button type="button" onClick={() => setShowCreateModal(true)} className="btn-primary mx-auto">
            Create Project
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      ) : (
        <div className="bg-discord-dark rounded-lg border border-discord-light overflow-hidden">
          <table className="w-full">
            <thead className="bg-discord-darker">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase">Client</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase">Project</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase">Teams</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase">Hours</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase">Progress</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase">Status</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-discord-light">
              {filteredProjects.map((project) => (
                <tr key={project.id} className="hover:bg-discord-darker/50">
                  <td className="px-4 py-3 text-sm text-white">{project.client}</td>
                  <td className="px-4 py-3 text-sm text-white">{project.name}</td>
                  <td className="px-4 py-3 text-xs text-gray-400">{(project.teams || []).join(', ')}</td>
                  <td className={`px-4 py-3 text-sm ${getUtilizationColor(project.total_allocated_hours, project.total_sold_hours)}`}>
                    {project.total_allocated_hours || 0}/{project.total_sold_hours || 0}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-300">{getProgressPercent(project)}%</td>
                  <td className="px-4 py-3">
                    <span className={`badge ${getStatusColor(project.status)}`}>{project.status || 'Active'}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setSelectedProject(project)} className="text-gray-400 hover:text-white" title="Details">
                        <FiEdit className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => openOptimize(project)} className="text-purple-400 hover:text-purple-300" title="Optimize">
                        <HiOutlineSparkles className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => handleDelete(project)} className="text-gray-400 hover:text-red-400" title="Delete">
                        <FiTrash className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <CreateProjectModal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} />

      <ProjectOptimizeModal
        project={optimizeProjectState}
        isOpen={!!optimizeProjectState}
        onClose={() => { setOptimizeProjectState(null); setOptimizeResult(null); }}
        loading={optimizeLoading}
        useAi={useAiOptimize}
        onToggleAi={handleToggleAi}
        result={optimizeResult}
        onApplyMove={handleApplyMove}
        onApplyAll={handleApplyAll}
        applying={applying}
      />

      {selectedProject && (
        <div className="fixed inset-0 bg-black/70 z-40 flex items-center justify-center p-4" onClick={() => setSelectedProject(null)}>
          <div className="bg-discord-dark border border-discord-light rounded-xl p-6 max-w-lg w-full" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-white mb-1">{selectedProject.name}</h2>
            <p className="text-discord-purple text-sm mb-4">{selectedProject.client}</p>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="bg-discord-darker rounded-lg p-3">
                <p className="text-xs text-gray-500">Sold hours</p>
                <p className="text-lg font-bold text-white">{selectedProject.total_sold_hours || 0}h</p>
              </div>
              <div className="bg-discord-darker rounded-lg p-3">
                <p className="text-xs text-gray-500">Allocated</p>
                <p className={`text-lg font-bold ${getUtilizationColor(selectedProject.total_allocated_hours, selectedProject.total_sold_hours)}`}>
                  {selectedProject.total_allocated_hours || 0}h
                </p>
              </div>
            </div>

            <div className="space-y-2 text-sm text-gray-300 mb-4">
              <p>Status: {selectedProject.status || 'Active'}</p>
              <p>Teams: {(selectedProject.teams || []).join(', ') || 'None'}</p>
              <p>Gap: {Math.max((selectedProject.total_sold_hours || 0) - (selectedProject.total_allocated_hours || 0), 0)}h</p>
              {(selectedProject.start_date || selectedProject.end_date) && (
                <p className="flex items-center gap-1 text-gray-400">
                  <FiCalendar className="w-3 h-3" />
                  {selectedProject.start_date} → {selectedProject.end_date}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => { setSelectedProject(null); openOptimize(selectedProject); }}
                className="btn-primary w-full flex items-center justify-center gap-2"
              >
                <HiOutlineSparkles />
                AI Optimize
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedProject(null);
                  navigate('/teams');
                }}
                className="btn-secondary w-full flex items-center justify-center gap-2"
              >
                <FiUsers className="w-4 h-4" />
                View Teams
              </button>
              <button
                type="button"
                onClick={() => {
                  const p = selectedProject;
                  setSelectedProject(null);
                  navigate('/ai-assistant', { state: { projectId: p.id, projectName: p.name } });
                }}
                className="text-sm text-purple-400 hover:text-purple-300 py-2"
              >
                Open in Smart Allocations →
              </button>
              <button type="button" onClick={() => setSelectedProject(null)} className="text-gray-500 text-sm py-2">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Projects;
