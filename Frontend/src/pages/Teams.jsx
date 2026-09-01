import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { 
  FiUsers, FiActivity, FiAlertCircle, FiTrendingUp, FiUser, 
  FiClock, FiPlus, FiUserPlus, FiRefreshCw, FiBriefcase,
  FiDollarSign, FiTarget, FiCheckCircle
} from 'react-icons/fi';
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import { useStore } from '../store/useStore';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

const Teams = () => {
  const navigate = useNavigate();
  const {
    teams,
    employees,
    projects,
    ensureAppReady,
    fetchTeams,
    fetchEmployees,
    fetchProjects,
    analyzeTeam,
    applyAllocation,
    loadingStates,
  } = useStore();
  const loading = loadingStates.teams;

  const [selectedClient, setSelectedClient] = useState('all');
  const [selectedProject, setSelectedProject] = useState(null);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [teamAnalysis, setTeamAnalysis] = useState(null);
  const [analyzingTeam, setAnalyzingTeam] = useState(false);
  const [teamMembers, setTeamMembers] = useState([]);
  const [viewMode, setViewMode] = useState('client'); // 'client' or 'all'

  useEffect(() => {
    ensureAppReady().then(async () => {
      await fetchTeams({ silent: true });
      await fetchEmployees(null, { silent: true });
      await fetchProjects({ silent: true });
    });
  }, [ensureAppReady, fetchTeams, fetchEmployees, fetchProjects]);

  useEffect(() => {
    if (selectedTeam && employees) {
      const members = employees.filter(emp => 
        emp.team === selectedTeam || 
        emp.current_team === selectedTeam ||
        emp.team_name === selectedTeam
      );
      setTeamMembers(members);
    }
  }, [selectedTeam, employees]);

  // Get unique clients from projects
  const uniqueClients = [...new Set(projects.map(p => p.client).filter(Boolean))];

  // Filter projects by selected client
  const clientProjects = selectedClient === 'all' 
    ? projects 
    : projects.filter(p => p.client === selectedClient);

  // Get teams involved in client projects
  const getClientTeams = () => {
    if (selectedClient === 'all') {
      return teams;
    }
    
    // Get unique teams from client's projects
    const clientTeamNames = new Set();
    clientProjects.forEach(project => {
      project.teams?.forEach(team => clientTeamNames.add(team));
    });
    
    return Array.from(clientTeamNames).map(teamName => ({
      name: teamName,
      // Add team data from the teams array if it exists
      ...(teams.find(t => t.name === teamName) || {})
    }));
  };

  const clientTeams = getClientTeams();

  // Calculate team data for a specific client/project
  const getTeamDataForClient = (teamName, clientName = null) => {
    let relevantProjects = projects;
    
    if (clientName && clientName !== 'all') {
      relevantProjects = projects.filter(p => p.client === clientName);
    }
    
    // Calculate hours allocated to this team for these projects
    let totalAllocatedToClient = 0;
    let totalBudgetedForClient = 0;
    
    relevantProjects.forEach(project => {
      if (project.teams?.includes(teamName)) {
        // If we have team allocations in metadata
        if (project.metadata?.teamAllocations?.[teamName]) {
          totalBudgetedForClient += project.metadata.teamAllocations[teamName].hours || 0;
        }
        // Add actual allocated hours (would come from tasks/timesheets in real system)
        // For now, estimate based on project progress
        const projectAllocation = (project.total_allocated_hours || 0) / (project.teams?.length || 1);
        totalAllocatedToClient += projectAllocation;
      }
    });
    
    // Get team members
    const members = employees?.filter(emp => 
      emp.team === teamName || 
      emp.current_team === teamName ||
      emp.team_name === teamName
    ) || [];
    
    const totalCapacity = members.reduce((sum, emp) => 
      sum + (emp.capacity_hours || emp.capacity_hours_per_week || 40), 0
    );
    
    const totalAllocated = members.reduce((sum, emp) => 
      sum + (emp.allocated_hours || 0), 0
    );
    
    const utilization = totalCapacity > 0 ? totalAllocated / totalCapacity : 0;
    
    return {
      members: members.length,
      membersList: members,
      capacity: totalCapacity,
      allocated: totalAllocated,
      allocatedToClient: totalAllocatedToClient,
      budgetedForClient: totalBudgetedForClient,
      utilization: utilization,
      clientProjects: relevantProjects.filter(p => p.teams?.includes(teamName))
    };
  };

  const handleAnalyzeTeam = async (teamName) => {
    setAnalyzingTeam(true);
    setSelectedTeam(teamName);
    try {
      const analysis = await analyzeTeam(teamName);
      setTeamAnalysis(analysis);
    } catch (error) {
      toast.error('Failed to analyze team');
    } finally {
      setAnalyzingTeam(false);
    }
  };

  const handleAddMember = (teamName) => {
    navigate('/resources');
    toast.success(`Open People Database to add members to ${teamName}`);
  };

  const handleApplyRecommendations = async () => {
    if (!teamAnalysis || !selectedTeam) return;
    const poolEmp = employees.find((e) => (e.team || 'Pool') === 'Pool');
    if (!poolEmp) {
      toast.error('No available pool resources to allocate');
      return;
    }
    const hours = Math.min(8, (poolEmp.capacity_hours || 40) - (poolEmp.allocated_hours || 0));
    await applyAllocation({
      from_employee: poolEmp.name || poolEmp.employee_name,
      from_team: 'Pool',
      to_team: selectedTeam,
      hours: hours || 8,
    });
    await handleAnalyzeTeam(selectedTeam);
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'understaffed': return 'text-red-400 bg-red-400/20';
      case 'underutilized': return 'text-blue-400 bg-blue-400/20';
      case 'optimal': return 'text-discord-green bg-discord-green/20';
      case 'at capacity': return 'text-yellow-400 bg-yellow-400/20';
      case 'overstaffed': return 'text-orange-400 bg-orange-400/20';
      default: return 'text-gray-400 bg-gray-400/20';
    }
  };

  const getUtilizationColor = (utilization) => {
    if (utilization > 1) return '#ed4245';
    if (utilization > 0.85) return '#FFAB00';
    if (utilization > 0.7) return '#3ba55d';
    return '#5865F2';
  };

  return (
    <div className="h-full overflow-y-auto p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Team Management</h1>
          <p className="text-gray-400 mt-1">Monitor team capacity and client allocations</p>
        </div>
        <div className="flex gap-2">
          {/* View Mode Toggle */}
          <div className="bg-discord-dark rounded-lg p-1 flex">
            <button
              onClick={() => setViewMode('client')}
              className={`px-3 py-1 rounded text-sm transition-all ${
                viewMode === 'client' ? 'bg-discord-purple text-white' : 'text-gray-400'
              }`}
            >
              By Client
            </button>
            <button
              onClick={() => setViewMode('all')}
              className={`px-3 py-1 rounded text-sm transition-all ${
                viewMode === 'all' ? 'bg-discord-purple text-white' : 'text-gray-400'
              }`}
            >
              All Teams
            </button>
          </div>
          <button
            onClick={() => {
              fetchTeams();
              fetchEmployees();
              fetchProjects();
              toast.success('Data refreshed');
            }}
            className="btn-secondary flex items-center gap-2"
          >
            <FiRefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>
      </div>

      {/* Client Filter (when in client view) */}
      {viewMode === 'client' && (
        <div className="mb-6">
          <div className="flex gap-4 items-center">
            <select
              value={selectedClient}
              onChange={(e) => setSelectedClient(e.target.value)}
              className="select-field"
            >
              <option value="all">All Clients</option>
              {uniqueClients.map(client => (
                <option key={client} value={client}>{client}</option>
              ))}
            </select>
            
            {selectedClient !== 'all' && (
              <div className="flex items-center gap-2 text-sm text-gray-400">
                <FiBriefcase className="h-4 w-4 text-discord-purple" />
                <span>{clientProjects.length} active projects</span>
                <span className="text-gray-600">•</span>
                <span>{clientTeams.length} teams involved</span>
              </div>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-discord-purple"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Teams List */}
          <div className="lg:col-span-2">
            {/* Client Projects Summary (if client selected) */}
            {selectedClient !== 'all' && clientProjects.length > 0 && (
              <div className="mb-6">
                <h3 className="text-lg font-semibold text-white mb-3">
                  {selectedClient} Projects
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
                  {clientProjects.map(project => (
                    <div
                      key={project.id}
                      className={`bg-discord-dark rounded-lg p-4 border ${
                        selectedProject?.id === project.id 
                          ? 'border-discord-purple' 
                          : 'border-discord-light'
                      } cursor-pointer hover:border-discord-purple/50 transition-all`}
                      onClick={() => setSelectedProject(project)}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h4 className="text-sm font-medium text-white">
                          {project.name?.replace(`${project.client} - `, '')}
                        </h4>
                        <span className={`badge text-xs ${
                          project.status === 'Active' 
                            ? 'bg-discord-green/20 text-discord-green' 
                            : 'bg-gray-500/20 text-gray-400'
                        }`}>
                          {project.status}
                        </span>
                      </div>
                      
                      <div className="flex items-center gap-4 text-xs text-gray-400">
                        <div className="flex items-center gap-1">
                          <FiDollarSign className="h-3 w-3" />
                          <span>${(project.total_budget || 0).toLocaleString()}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <FiClock className="h-3 w-3" />
                          <span>{project.total_sold_hours || 0}h</span>
                        </div>
                      </div>
                      
                      {project.teams && project.teams.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {project.teams.map(team => (
                            <span key={team} className="text-xs bg-discord-light px-2 py-0.5 rounded text-gray-300">
                              {team}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Teams Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {clientTeams.length === 0 ? (
                <div className="col-span-2 bg-discord-dark rounded-lg p-8 border border-discord-light text-center">
                  <FiUsers className="h-12 w-12 text-gray-500 mx-auto mb-3" />
                  <p className="text-gray-400">
                    {selectedClient !== 'all' 
                      ? `No teams assigned to ${selectedClient} projects yet`
                      : 'No teams available'}
                  </p>
                </div>
              ) : (
                clientTeams.map((team) => {
                  const teamData = getTeamDataForClient(team.name, selectedClient);
                  
                  return (
                    <motion.div
                      key={team.name}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      whileHover={{ scale: 1.02 }}
                      className="bg-discord-dark rounded-lg p-6 border border-discord-light hover:border-discord-purple transition-all cursor-pointer"
                      onClick={() => handleAnalyzeTeam(team.name)}
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <h3 className="text-lg font-semibold text-white">{team.name}</h3>
                          <p className="text-sm text-gray-400 mt-1">
                            {teamData.members} members
                          </p>
                        </div>
                        <div className="w-16 h-16">
                          <CircularProgressbar
                            value={Math.round(teamData.utilization * 100)}
                            text={`${Math.round(teamData.utilization * 100)}%`}
                            styles={buildStyles({
                              textSize: '24px',
                              pathColor: getUtilizationColor(teamData.utilization),
                              textColor: '#fff',
                              trailColor: '#40444b',
                            })}
                          />
                        </div>
                      </div>

                      {/* Client-specific allocation */}
                      {selectedClient !== 'all' && teamData.budgetedForClient > 0 && (
                        <div className="bg-discord-darker rounded-lg p-3 mb-3">
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-xs text-gray-400">Client Allocation</span>
                            <FiBriefcase className="h-3 w-3 text-discord-purple" />
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-300">Budgeted</span>
                            <span className="text-discord-purple font-medium">{teamData.budgetedForClient}h</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-300">Used</span>
                            <span className="text-white">{Math.round(teamData.allocatedToClient)}h</span>
                          </div>
                          <div className="mt-2">
                            <div className="bg-discord-light rounded-full h-1.5 overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-discord-purple to-indigo-600"
                                style={{ 
                                  width: `${Math.min((teamData.allocatedToClient / teamData.budgetedForClient) * 100, 100)}%` 
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-400">Total Capacity</span>
                          <span className="text-gray-300">{teamData.capacity} hrs/week</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-400">Allocated</span>
                          <span className="text-gray-300">{teamData.allocated} hrs</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-400">Available</span>
                          <span className="text-discord-green">
                            {Math.max(0, teamData.capacity - teamData.allocated)} hrs
                          </span>
                        </div>
                      </div>

                      {/* Client Projects for this team */}
                      {selectedClient !== 'all' && teamData.clientProjects.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-discord-light">
                          <p className="text-xs text-gray-400 mb-2">Active on:</p>
                          <div className="space-y-1">
                            {teamData.clientProjects.slice(0, 2).map(proj => (
                              <div key={proj.id} className="text-xs text-gray-300 flex items-center gap-1">
                                <FiCheckCircle className="h-3 w-3 text-discord-green" />
                                {proj.name?.replace(`${proj.client} - `, '')}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Team Members Preview */}
                      {teamData.members > 0 && (
                        <div className="mt-4 pt-4 border-t border-discord-light">
                          <div className="flex -space-x-2">
                            {teamData.membersList
                              ?.slice(0, 4)
                              .map((member, idx) => (
                                <div
                                  key={member.id || member.employee_id || idx}
                                  className="w-8 h-8 bg-discord-light rounded-full flex items-center justify-center border-2 border-discord-dark"
                                  title={member.name || member.employee_name}
                                >
                                  <span className="text-xs text-gray-300">
                                    {(member.name || member.employee_name || '?').charAt(0)}
                                  </span>
                                </div>
                              ))}
                            {teamData.members > 4 && (
                              <div className="w-8 h-8 bg-discord-purple rounded-full flex items-center justify-center border-2 border-discord-dark">
                                <span className="text-xs text-white">+{teamData.members - 4}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="flex gap-2 mt-4">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAnalyzeTeam(team.name);
                          }}
                          className="flex-1 bg-discord-purple/20 hover:bg-discord-purple/30 text-discord-purple border border-discord-purple/30 px-3 py-1.5 rounded-md text-sm font-medium transition-all flex items-center justify-center gap-2"
                        >
                          <FiActivity className="h-4 w-4" />
                          Analyze
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAddMember(team.name);
                          }}
                          className="px-3 py-1.5 bg-discord-green/20 hover:bg-discord-green/30 text-discord-green border border-discord-green/30 rounded-md text-sm font-medium transition-all"
                        >
                          <FiUserPlus className="h-4 w-4" />
                        </button>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </div>
          </div>

          {/* Analysis Panel */}
          <div className="lg:col-span-1">
            {analyzingTeam ? (
              <div className="bg-discord-dark rounded-lg p-6 border border-discord-purple">
                <div className="flex items-center justify-center h-64">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-discord-purple mx-auto"></div>
                    <p className="text-gray-400 mt-4">Analyzing team...</p>
                  </div>
                </div>
              </div>
            ) : teamAnalysis && selectedTeam ? (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="bg-discord-dark rounded-lg p-6 border border-discord-purple sticky top-0"
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-white">Team Analysis</h3>
                  <FiTrendingUp className="h-5 w-5 text-discord-purple" />
                </div>

                <div className="mb-4">
                  <p className="text-sm text-gray-400 mb-2">Team: {selectedTeam}</p>
                  <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(teamAnalysis.status)}`}>
                    {teamAnalysis.status}
                  </div>
                </div>

                {/* Team Members List */}
                {teamMembers.length > 0 && (
                  <div className="mb-4">
                    <h4 className="text-sm font-medium text-white mb-2">Team Members</h4>
                    <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar">
                      {teamMembers.map((member) => (
                        <div key={member.id || member.employee_id} className="bg-discord-darker rounded p-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 bg-discord-light rounded-full flex items-center justify-center">
                                <FiUser className="h-3 w-3 text-gray-400" />
                              </div>
                              <div>
                                <p className="text-sm text-white">{member.name || member.employee_name}</p>
                                <p className="text-xs text-gray-400">{member.role}</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-xs text-gray-400">
                                {member.allocated_hours || 0}/{member.capacity_hours || 40}h
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Utilization */}
                <div className="space-y-3 mb-4">
                  <div className="bg-discord-darker rounded p-3">
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-400">Utilization</span>
                      <span className="text-white font-medium">
                        {Math.round((teamAnalysis.utilization || 0) * 100)}%
                      </span>
                    </div>
                    <div className="bg-discord-light rounded-full h-2 overflow-hidden">
                      <div
                        className="h-full transition-all duration-500"
                        style={{
                          width: `${Math.min((teamAnalysis.utilization || 0) * 100, 100)}%`,
                          backgroundColor: getUtilizationColor(teamAnalysis.utilization || 0)
                        }}
                      />
                    </div>
                  </div>

                  <div className="bg-discord-darker rounded p-3">
                    <p className="text-sm text-gray-400 mb-1">Capacity Gap</p>
                    <p className={`text-lg font-semibold ${teamAnalysis.gap > 0 ? 'text-discord-green' : 'text-red-400'}`}>
                      {teamAnalysis.gap > 0 ? '+' : ''}{Math.round(teamAnalysis.gap || 0)} hours
                    </p>
                  </div>
                </div>

                {/* AI Recommendations */}
                <div className="mb-4">
                  <h4 className="text-sm font-medium text-white mb-2">AI Recommendations</h4>
                  <div className="space-y-2">
                    {teamAnalysis.recommendations?.map((rec, index) => (
                      <div key={index} className="bg-discord-darker rounded p-2">
                        <p className="text-sm text-gray-300">• {rec}</p>
                      </div>
                    )) || (
                      <p className="text-sm text-gray-500">No recommendations available</p>
                    )}
                  </div>
                </div>

                <button type="button" onClick={handleApplyRecommendations} className="w-full btn-primary text-sm">
                  Apply Recommendations
                </button>
              </motion.div>
            ) : (
              <div className="bg-discord-dark rounded-lg p-6 border border-discord-light">
                <div className="text-center text-gray-400">
                  <FiUsers className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>Select a team to view analysis</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Teams;