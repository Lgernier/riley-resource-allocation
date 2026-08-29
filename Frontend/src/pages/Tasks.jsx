import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  FiPlus, FiClock, FiUser, FiTag, FiCalendar, FiZap, 
  FiBriefcase, FiCheckCircle, FiAlertCircle, FiTarget 
} from 'react-icons/fi';
import { useStore } from '../store/useStore';
import CreateTaskModal from '../components/modals/CreateTaskModal';

const Tasks = () => {
  const { tasks, projects, fetchTasks, fetchProjects, loading } = useStore();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [filterTeam, setFilterTeam] = useState('all');
  const [filterProject, setFilterProject] = useState('all');
  const [filterClient, setFilterClient] = useState('all');

  useEffect(() => {
    fetchTasks();
    fetchProjects();
  }, []);

  // Get unique clients from projects
  const uniqueClients = [...new Set(projects.map(p => p.client).filter(Boolean))];

  const taskColumns = [
    { id: 'Not Started', label: 'Backlog', color: 'border-gray-500', icon: FiTag },
    { id: 'In Progress', label: 'In Progress', color: 'border-blue-500', icon: FiClock },
    { id: 'In Review', label: 'In Review', color: 'border-yellow-500', icon: FiAlertCircle },
    { id: 'Completed', label: 'Delivered', color: 'border-discord-green', icon: FiCheckCircle },
  ];

  const getTasksByStatus = (status) => {
    return tasks.filter(task => {
      const matchesStatus = task.status === status;
      const matchesTeam = filterTeam === 'all' || task.team === filterTeam;
      const matchesProject = filterProject === 'all' || task.project_id === filterProject;
      
      // Match client through project
      let matchesClient = filterClient === 'all';
      if (filterClient !== 'all' && task.project_id) {
        const project = projects.find(p => p.id === task.project_id);
        matchesClient = project?.client === filterClient;
      }
      
      return matchesStatus && matchesTeam && matchesProject && matchesClient;
    });
  };

  const getPriorityColor = (hours) => {
    if (hours > 20) return 'text-red-400 bg-red-400/10';
    if (hours > 10) return 'text-yellow-400 bg-yellow-400/10';
    return 'text-blue-400 bg-blue-400/10';
  };

  const getProjectInfo = (projectId) => {
    const project = projects.find(p => p.id === projectId);
    return project ? {
      name: project.name,
      client: project.client
    } : null;
  };

  return (
    <div className="h-full overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-6 py-4 bg-discord-dark border-b border-discord-light">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-white">Task Board</h1>
            <p className="text-gray-400 mt-1">Manage deliverables across all client projects</p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn-primary flex items-center gap-2"
          >
            <FiPlus className="h-4 w-4" />
            New Task
          </button>
        </div>

        {/* Filters */}
        <div className="flex gap-4 mt-4">
          <select 
            value={filterClient}
            onChange={(e) => setFilterClient(e.target.value)}
            className="select-field text-sm"
          >
            <option value="all">All Clients</option>
            {uniqueClients.map(client => (
              <option key={client} value={client}>{client}</option>
            ))}
          </select>

          <select 
            value={filterProject}
            onChange={(e) => setFilterProject(e.target.value)}
            className="select-field text-sm"
          >
            <option value="all">All Projects</option>
            {projects.map(project => (
              <option key={project.id} value={project.id}>
                {project.client ? `${project.client} - ` : ''}{project.name}
              </option>
            ))}
          </select>

          <select 
            value={filterTeam}
            onChange={(e) => setFilterTeam(e.target.value)}
            className="select-field text-sm"
          >
            <option value="all">All Teams</option>
            <option value="SEO">SEO</option>
            <option value="SEM">SEM</option>
            <option value="Paid Social">Paid Social</option>
            <option value="Creative">Creative</option>
            <option value="Development">Development</option>
            <option value="Content">Content</option>
            <option value="Analytics">Analytics</option>
          </select>
        </div>
      </div>

      {/* Kanban Board */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden p-6">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-discord-purple"></div>
          </div>
        ) : (
          <div className="flex gap-4 h-full">
            {taskColumns.map((column) => {
              const columnTasks = getTasksByStatus(column.id);
              const totalHours = columnTasks.reduce((sum, task) => sum + (task.estimated_hours || 0), 0);
              
              return (
                <div key={column.id} className="flex-1 min-w-[320px]">
                  <div className={`bg-discord-dark rounded-lg border-t-4 ${column.color} h-full flex flex-col`}>
                    {/* Column Header */}
                    <div className="p-4 border-b border-discord-light">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <column.icon className="h-5 w-5 text-gray-400" />
                          <h3 className="font-semibold text-white">{column.label}</h3>
                        </div>
                        <span className="bg-discord-light text-gray-300 text-xs px-2 py-1 rounded">
                          {columnTasks.length}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-gray-400">
                        <span>Total Hours</span>
                        <span className="text-discord-purple font-medium">{totalHours}h</span>
                      </div>
                    </div>

                    {/* Tasks */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                      {columnTasks.map((task, index) => {
                        const projectInfo = getProjectInfo(task.project_id);
                        
                        return (
                          <motion.div
                            key={task.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.05 }}
                            whileHover={{ scale: 1.02 }}
                            className="bg-discord-darker rounded-lg p-4 border border-discord-light hover:border-discord-purple transition-all cursor-pointer"
                          >
                            {/* Client/Project Badge */}
                            {projectInfo && (
                              <div className="flex items-center gap-2 mb-2">
                                <FiBriefcase className="h-3 w-3 text-discord-purple" />
                                <span className="text-xs text-discord-purple">
                                  {projectInfo.client}
                                </span>
                                <span className="text-xs text-gray-500">•</span>
                                <span className="text-xs text-gray-400 truncate">
                                  {projectInfo.name?.replace(`${projectInfo.client} - `, '')}
                                </span>
                              </div>
                            )}

                            {/* Task Title */}
                            <div className="flex items-start justify-between mb-2">
                              <h4 className="text-white font-medium text-sm flex-1">{task.name}</h4>
                              {task.ai_suggested_hours && (
                                <div className="flex items-center gap-1 text-discord-purple">
                                  <FiZap className="h-3 w-3" />
                                  <span className="text-xs">AI</span>
                                </div>
                              )}
                            </div>

                            {/* Description */}
                            {task.description && (
                              <p className="text-gray-400 text-xs mb-3 line-clamp-2">{task.description}</p>
                            )}

                            {/* Team & Priority */}
                            <div className="flex items-center gap-2 mb-3">
                              {task.team && (
                                <span className="text-xs bg-discord-light px-2 py-1 rounded text-gray-300">
                                  {task.team}
                                </span>
                              )}
                              {task.estimated_hours && (
                                <span className={`text-xs px-2 py-1 rounded flex items-center gap-1 ${getPriorityColor(task.estimated_hours)}`}>
                                  <FiClock className="h-3 w-3" />
                                  {task.estimated_hours}h
                                </span>
                              )}
                            </div>

                            {/* Deliverable Type */}
                            {task.deliverable_type && (
                              <div className="flex items-center gap-1 mb-2">
                                <FiTarget className="h-3 w-3 text-gray-400" />
                                <span className="text-xs text-gray-400">{task.deliverable_type}</span>
                              </div>
                            )}

                            {/* Required Skills */}
                            {task.required_skills && task.required_skills.length > 0 && (
                              <div className="flex flex-wrap gap-1 mb-3">
                                {task.required_skills.slice(0, 3).map((skill) => (
                                  <span key={skill} className="text-xs bg-discord-purple/20 text-discord-purple px-2 py-0.5 rounded">
                                    {skill}
                                  </span>
                                ))}
                                {task.required_skills.length > 3 && (
                                  <span className="text-xs text-gray-500">+{task.required_skills.length - 3}</span>
                                )}
                              </div>
                            )}

                            {/* Footer */}
                            <div className="flex items-center justify-between text-xs pt-3 border-t border-discord-light">
                              {task.assigned_to ? (
                                <div className="flex items-center gap-1">
                                  <div className="w-5 h-5 bg-discord-light rounded-full flex items-center justify-center">
                                    <FiUser className="h-3 w-3 text-gray-400" />
                                  </div>
                                  <span className="text-gray-400">{task.assigned_to}</span>
                                </div>
                              ) : (
                                <span className="text-yellow-400">Unassigned</span>
                              )}
                              
                              {task.due_date && (
                                <div className="flex items-center gap-1 text-gray-400">
                                  <FiCalendar className="h-3 w-3" />
                                  <span>{new Date(task.due_date).toLocaleDateString()}</span>
                                </div>
                              )}
                            </div>

                            {/* AI Confidence if available */}
                            {task.ai_confidence && (
                              <div className="mt-3 pt-3 border-t border-discord-light">
                                <div className="flex justify-between items-center">
                                  <span className="text-xs text-gray-500">AI Confidence</span>
                                  <div className="flex items-center gap-2">
                                    <div className="bg-discord-light rounded-full h-1.5 w-20 overflow-hidden">
                                      <div
                                        className="h-full bg-gradient-to-r from-discord-purple to-indigo-600"
                                        style={{ width: `${task.ai_confidence * 100}%` }}
                                      />
                                    </div>
                                    <span className="text-xs text-discord-purple">
                                      {Math.round(task.ai_confidence * 100)}%
                                    </span>
                                  </div>
                                </div>
                              </div>
                            )}
                          </motion.div>
                        );
                      })}
                      
                      {columnTasks.length === 0 && (
                        <div className="text-center py-8">
                          <p className="text-gray-500 text-sm">No tasks</p>
                        </div>
                      )}
                    </div>

                    {/* Add Task Button */}
                    <div className="p-4 border-t border-discord-light">
                      <button
                        onClick={() => setShowCreateModal(true)}
                        className="w-full py-2 border-2 border-dashed border-discord-light hover:border-discord-purple text-gray-400 hover:text-discord-purple rounded-lg transition-all text-sm flex items-center justify-center gap-2"
                      >
                        <FiPlus className="h-4 w-4" />
                        Add Task
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Task Modal */}
      <CreateTaskModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
      />
    </div>
  );
};

export default Tasks;