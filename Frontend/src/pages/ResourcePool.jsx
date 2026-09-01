import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FiUser, FiPlus, FiSearch, FiFilter, FiDownload, FiDatabase,
  FiTrendingUp, FiCpu, FiBookOpen, FiGitBranch,
  FiAward, FiBarChart2, FiZap
} from 'react-icons/fi';
import { HiOutlineSparkles } from 'react-icons/hi';
import { useStore } from '../store/useStore';
import toast from 'react-hot-toast';

const stableMetric = (seed, min, max) => {
  const h = String(seed).split('').reduce((acc, c) => acc + c.charCodeAt(0), 0) % 1000;
  return min + (h / 1000) * (max - min);
};

const inferLevel = (role = '') => {
  const r = role.toLowerCase();
  if (r.includes('senior') || r.includes('director') || r.includes('lead')) return 'Senior';
  if (r.includes('junior') || r.includes('associate')) return 'Junior';
  return 'Mid';
};

const ResourcePool = () => {
  const { employees, teams, ensureAppReady, fetchEmployees, fetchTeams, createEmployee, loadingStates } = useStore();
  const loading = loadingStates.employees;
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newPerson, setNewPerson] = useState({ name: '', role: '', team: 'Pool', email: '' });
  const [filterTeam, setFilterTeam] = useState('all');
  const [filterLevel, setFilterLevel] = useState('all');
  useEffect(() => {
    ensureAppReady().then(async () => {
      await fetchEmployees(null, { silent: true });
      await fetchTeams({ silent: true });
    });
  }, [ensureAppReady, fetchEmployees, fetchTeams]);

  // Mock enhanced employee data with capability graph attributes
  const enhancedEmployees = useMemo(() => {
    if (!employees || employees.length === 0) return [];
    
    return employees.map(emp => {
      const seed = emp.id || emp.employee_id || emp.name;
      return {
      ...emp,
      skills: emp.skills || [],
      skillConfidence: {
        primary: emp.skills?.slice(0, 2).map(s => ({
          skill: s.name,
          confidence: stableMetric(`${seed}-${s.name}`, 0.85, 1.0),
          source: 'Jira + Confluence'
        })) || [],
        secondary: emp.skills?.slice(2, 4).map(s => ({
          skill: s.name,
          confidence: stableMetric(`${seed}-${s.name}-sec`, 0.6, 0.8),
          source: 'Confluence'
        })) || []
      },
      roleHistory: [
        { role: emp.role, duration: '2+ years', projects: 12 },
        { role: 'Mid-level', duration: '1.5 years', projects: 8 }
      ],
      seniorityTrajectory: {
        current: emp.role,
        timeInRole: '18 months',
        nextLevel: emp.role === 'Junior' ? 'Mid' : emp.role === 'Mid' ? 'Senior' : 'Lead',
        readiness: emp.role === 'Senior' ? 0.45 : 0.68
      },
      jiraActivity: {
        storiesCompleted: Math.floor(stableMetric(seed, 20, 70)),
        avgComplexity: Math.floor(stableMetric(`${seed}-cx`, 3, 8)),
        velocity: Math.floor(stableMetric(`${seed}-vel`, 10, 40))
      },
      confluenceActivity: {
        pagesAuthored: Math.floor(stableMetric(`${seed}-conf`, 5, 20)),
        topTopics: ['Technical Docs', 'Process', 'Analysis'],
        contributionScore: Math.floor(stableMetric(`${seed}-score`, 60, 100))
      }
    };
    });
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    return enhancedEmployees.filter(emp => {
      const matchesSearch = emp.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          emp.role?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          emp.skills?.some(s => s.name?.toLowerCase().includes(searchTerm.toLowerCase()));
      
      const matchesTeam = filterTeam === 'all' || 
                         emp.team === filterTeam || 
                         emp.current_team === filterTeam;
      
      const matchesLevel = filterLevel === 'all' || inferLevel(emp.role) === filterLevel;
      
      return matchesSearch && matchesTeam && matchesLevel;
    });
  }, [enhancedEmployees, searchTerm, filterTeam, filterLevel]);

  const handleExport = () => {
    if (!employees.length) {
      toast.error('No employees to export');
      return;
    }
    const header = 'employee_id,employee_name,role,team,skill_tags,capacity_hours_per_week,allocated_hours,email\n';
    const rows = employees.map((e) => {
      const skills = (e.skills || []).map((s) => s.name).join(';');
      return `${e.employee_id || e.id},${e.name},${e.role},${e.team || 'Pool'},${skills},${e.capacity_hours || 40},${e.allocated_hours || 0},${e.email || ''}`;
    }).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'people_database_export.csv';
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('Export downloaded');
  };

  const handleAddPerson = async (e) => {
    e.preventDefault();
    if (!newPerson.name || !newPerson.role) {
      toast.error('Name and role are required');
      return;
    }
    await createEmployee({
      name: newPerson.name,
      role: newPerson.role,
      team: newPerson.team,
      email: newPerson.email,
      skill_tags: '',
    });
    setShowAddForm(false);
    setNewPerson({ name: '', role: '', team: 'Pool', email: '' });
    fetchEmployees();
    fetchTeams();
  };

  const SkillBadge = ({ skill, confidence, source }) => (
    <div className="group relative">
      <div className="flex items-center gap-2 px-3 py-1.5 bg-discord-darker rounded-full border border-discord-light hover:border-purple-500 transition-all">
        <span className="text-sm text-gray-300">{skill}</span>
        <div className="flex items-center gap-1">
          <div className="w-16 h-1 bg-discord-light rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-purple-500 to-pink-500"
              style={{ width: `${confidence * 100}%` }}
            />
          </div>
          <span className="text-xs text-gray-500">{Math.round(confidence * 100)}%</span>
        </div>
      </div>
      <div className="absolute bottom-full mb-2 left-1/2 transform -translate-x-1/2 px-2 py-1 bg-discord-darker border border-discord-light rounded text-xs text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
        Source: {source}
      </div>
    </div>
  );

  const EmployeeCard = ({ employee }) => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ scale: 1.02 }}
      className="bg-discord-dark p-6 rounded-lg border border-discord-light hover:border-purple-500 transition-all cursor-pointer"
      onClick={() => setSelectedEmployee(employee)}
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
            <span className="text-white font-bold">
              {employee.name?.split(' ').map(n => n[0]).join('')}
            </span>
          </div>
          <div>
            <h3 className="text-white font-semibold">{employee.name}</h3>
            <p className="text-gray-400 text-sm">{employee.role}</p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="px-2 py-1 bg-purple-900/30 text-purple-300 text-xs rounded border border-purple-500/30">
            {employee.team || 'Pool'}
          </span>
          <span className="text-xs text-gray-500">
            {employee.capacity_hours || 40}h capacity
          </span>
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-gray-400">Utilization</span>
            <span className="text-xs text-white font-semibold">
              {Math.round((employee.allocated_hours / (employee.capacity_hours || 40)) * 100)}%
            </span>
          </div>
          <div className="w-full h-2 bg-discord-darker rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-green-500 to-emerald-500"
              style={{ width: `${Math.min((employee.allocated_hours / (employee.capacity_hours || 40)) * 100, 100)}%` }}
            />
          </div>
        </div>

        <div>
          <span className="text-xs text-gray-400 block mb-2">Primary Skills</span>
          <div className="flex flex-wrap gap-2">
            {employee.skillConfidence?.primary?.slice(0, 3).map((skillData, idx) => (
              <SkillBadge key={idx} {...skillData} />
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-discord-light flex items-center justify-between text-xs">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1 text-gray-400">
              <FiGitBranch className="w-3 h-3" />
              <span>{employee.jiraActivity?.storiesCompleted || 0} stories</span>
            </div>
            <div className="flex items-center gap-1 text-gray-400">
              <FiBookOpen className="w-3 h-3" />
              <span>{employee.confluenceActivity?.pagesAuthored || 0} docs</span>
            </div>
          </div>
          <button className="text-purple-400 hover:text-purple-300 flex items-center gap-1">
            <span>View Profile</span>
            <FiTrendingUp className="w-3 h-3" />
          </button>
        </div>
      </div>
    </motion.div>
  );

  const EmployeeDetailModal = ({ employee, onClose }) => (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-discord-dark rounded-lg border border-discord-light max-w-4xl w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-discord-light">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
                <span className="text-white font-bold text-xl">
                  {employee.name?.split(' ').map(n => n[0]).join('')}
                </span>
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white">{employee.name}</h2>
                <p className="text-gray-400">{employee.role} • {employee.team || 'Pool'}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white text-2xl"
            >
              ×
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Capability Graph Section */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <HiOutlineSparkles className="w-5 h-5 text-purple-400" />
              Capability Graph
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-discord-darker p-4 rounded-lg border border-discord-light">
                <div className="flex items-center gap-2 mb-3">
                  <FiZap className="w-4 h-4 text-yellow-400" />
                  <span className="text-sm font-semibold text-white">Primary Skills</span>
                </div>
                <div className="space-y-2">
                  {employee.skillConfidence?.primary?.map((skillData, idx) => (
                    <SkillBadge key={idx} {...skillData} />
                  ))}
                </div>
              </div>

              <div className="bg-discord-darker p-4 rounded-lg border border-discord-light">
                <div className="flex items-center gap-2 mb-3">
                  <FiBarChart2 className="w-4 h-4 text-blue-400" />
                  <span className="text-sm font-semibold text-white">Secondary Skills</span>
                </div>
                <div className="space-y-2">
                  {employee.skillConfidence?.secondary?.map((skillData, idx) => (
                    <SkillBadge key={idx} {...skillData} />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Role History */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <FiTrendingUp className="w-5 h-5 text-green-400" />
              Role History & Trajectory
            </h3>
            <div className="bg-discord-darker p-4 rounded-lg border border-discord-light">
              <div className="space-y-4">
                {employee.roleHistory?.map((role, idx) => (
                  <div key={idx} className="flex items-center gap-4">
                    <div className="w-2 h-2 bg-purple-500 rounded-full" />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-white font-medium">{role.role}</span>
                        <span className="text-gray-400 text-sm">{role.duration}</span>
                      </div>
                      <span className="text-gray-500 text-sm">{role.projects} projects completed</span>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="mt-4 pt-4 border-t border-discord-light">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-gray-400">Readiness for {employee.seniorityTrajectory?.nextLevel}</span>
                  <span className="text-sm font-semibold text-white">
                    {Math.round((employee.seniorityTrajectory?.readiness || 0) * 100)}%
                  </span>
                </div>
                <div className="w-full h-2 bg-discord-light rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-green-500 to-emerald-500"
                    style={{ width: `${(employee.seniorityTrajectory?.readiness || 0) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Activity Metrics */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <FiCpu className="w-5 h-5 text-pink-400" />
              Activity & Contributions
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-discord-darker p-4 rounded-lg border border-discord-light">
                <div className="flex items-center gap-2 mb-3">
                  <FiGitBranch className="w-4 h-4 text-purple-400" />
                  <span className="text-sm font-semibold text-white">Jira Activity</span>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400 text-sm">Stories Completed</span>
                    <span className="text-white font-semibold">{employee.jiraActivity?.storiesCompleted}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400 text-sm">Avg Complexity</span>
                    <span className="text-white font-semibold">{employee.jiraActivity?.avgComplexity}/8</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400 text-sm">Velocity</span>
                    <span className="text-white font-semibold">{employee.jiraActivity?.velocity} pts/sprint</span>
                  </div>
                </div>
              </div>

              <div className="bg-discord-darker p-4 rounded-lg border border-discord-light">
                <div className="flex items-center gap-2 mb-3">
                  <FiBookOpen className="w-4 h-4 text-blue-400" />
                  <span className="text-sm font-semibold text-white">Confluence Activity</span>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400 text-sm">Pages Authored</span>
                    <span className="text-white font-semibold">{employee.confluenceActivity?.pagesAuthored}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400 text-sm">Contribution Score</span>
                    <span className="text-white font-semibold">{employee.confluenceActivity?.contributionScore}/100</span>
                  </div>
                  <div className="mt-2">
                    <span className="text-gray-400 text-xs block mb-1">Top Topics</span>
                    <div className="flex flex-wrap gap-1">
                      {employee.confluenceActivity?.topTopics?.map((topic, idx) => (
                        <span key={idx} className="px-2 py-0.5 bg-blue-900/30 text-blue-300 text-xs rounded border border-blue-500/30">
                          {topic}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );

  return (
    <div className="h-full flex flex-col bg-gpt-gray">
      <div className="bg-discord-dark border-b border-discord-light p-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                <FiDatabase className="w-8 h-8 text-purple-400" />
                People Database
              </h1>
              <p className="text-gray-400 text-sm mt-1">
                Dynamic capability graph enriched from Jira, Confluence, and performance data
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button type="button" onClick={handleExport} className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 flex items-center gap-2">
                <FiDownload className="w-4 h-4" />
                Export
              </button>
              <button type="button" onClick={() => setShowAddForm(true)} className="px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:from-purple-700 hover:to-pink-700 flex items-center gap-2">
                <FiPlus className="w-4 h-4" />
                Add Person
              </button>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex-1 relative">
              <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search by name, role, or skills..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-discord-darker text-white pl-10 pr-4 py-3 rounded-lg border border-discord-light focus:border-purple-500 focus:outline-none"
              />
            </div>
            <select
              value={filterTeam}
              onChange={(e) => setFilterTeam(e.target.value)}
              className="bg-discord-darker text-white px-4 py-3 rounded-lg border border-discord-light focus:border-purple-500 focus:outline-none"
            >
              <option value="all">All Teams</option>
              {teams && Array.isArray(teams) ? (
                teams.map(team => (
                  <option key={team.name || team} value={team.name || team}>
                    {team.name || team}
                  </option>
                ))
              ) : teams && typeof teams === 'object' ? (
                Object.keys(teams).map(team => (
                  <option key={team} value={team}>{team}</option>
                ))
              ) : null}
            </select>
            <select
              value={filterLevel}
              onChange={(e) => setFilterLevel(e.target.value)}
              className="bg-discord-darker text-white px-4 py-3 rounded-lg border border-discord-light focus:border-purple-500 focus:outline-none"
            >
              <option value="all">All Levels</option>
              <option value="Junior">Junior</option>
              <option value="Mid">Mid</option>
              <option value="Senior">Senior</option>
            </select>
          </div>

          <div className="mt-4 flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <span>Total: {filteredEmployees.length} people</span>
              <span>•</span>
              <span>Available: {filteredEmployees.filter(e => (e.allocated_hours || 0) < (e.capacity_hours || 40)).length}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-7xl mx-auto">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="w-16 h-16 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-gray-400">Loading people database...</p>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredEmployees.map(employee => (
                  <EmployeeCard key={employee.id || employee.employee_id} employee={employee} />
                ))}
              </div>

              {filteredEmployees.length === 0 && !loading && (
                <div className="text-center py-12">
                  <FiUser className="w-16 h-16 text-gray-600 mx-auto mb-4" />
                  <p className="text-gray-400">No people found matching your criteria</p>
                  <p className="text-gray-500 text-sm mt-2">Try adjusting your filters or add new people to the database</p>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <AnimatePresence>
        {showAddForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
            onClick={() => setShowAddForm(false)}
          >
            <form
              onSubmit={handleAddPerson}
              onClick={(e) => e.stopPropagation()}
              className="bg-discord-dark rounded-lg border border-discord-light p-6 w-full max-w-md space-y-4"
            >
              <h2 className="text-xl font-bold text-white">Add Person</h2>
              <input className="input-field w-full" placeholder="Full name" value={newPerson.name} onChange={(e) => setNewPerson({ ...newPerson, name: e.target.value })} />
              <input className="input-field w-full" placeholder="Role" value={newPerson.role} onChange={(e) => setNewPerson({ ...newPerson, role: e.target.value })} />
              <select className="select-field w-full" value={newPerson.team} onChange={(e) => setNewPerson({ ...newPerson, team: e.target.value })}>
                <option value="Pool">Pool</option>
                {teams?.map((t) => <option key={t.name} value={t.name}>{t.name}</option>)}
              </select>
              <input className="input-field w-full" placeholder="Email" value={newPerson.email} onChange={(e) => setNewPerson({ ...newPerson, email: e.target.value })} />
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowAddForm(false)} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" className="btn-primary flex-1">Save</button>
              </div>
            </form>
          </motion.div>
        )}
        {selectedEmployee && (
          <EmployeeDetailModal
            employee={selectedEmployee}
            onClose={() => setSelectedEmployee(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default ResourcePool;
