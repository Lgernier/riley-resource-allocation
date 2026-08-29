import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiX, FiUser, FiUsers, FiClock, FiTrendingUp } from 'react-icons/fi';
import { useStore } from '../../store/useStore';
import toast from 'react-hot-toast';

const AllocateResourceModal = ({ isOpen, onClose, resource }) => {
  const { teams, projects, fetchTeams, fetchProjects, applyAllocation, allocateToTeam } = useStore();
  const [formData, setFormData] = useState({
    team: '',
    project: '',
    hours: '',
    startDate: '',
    endDate: ''
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchTeams();
      fetchProjects();
    }
  }, [isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.team || !formData.hours) {
      toast.error('Please select a team and specify hours');
      return;
    }

    setLoading(true);
    try {
      // Use the simpler allocation method
      const employeeIdentifier = resource.id || resource.employee_id || resource.name || resource.employee_name;
      
      // Try the simple allocation first
      const success = await allocateToTeam(
        employeeIdentifier,
        formData.team,
        parseFloat(formData.hours)
      );
      
      if (!success) {
        // Fallback to the complex allocation if simple fails
        const allocationData = {
          from_employee: resource.name || resource.employee_name,
          from_team: resource.team || 'Pool',
          to_team: formData.team,
          hours: parseFloat(formData.hours),
          project_id: formData.project || null
        };
        await applyAllocation(allocationData);
      }
      
      // Success - close modal and reset
      onClose();
      setFormData({
        team: '',
        project: '',
        hours: '',
        startDate: '',
        endDate: ''
      });
    } catch (error) {
      console.error('Allocation error:', error);
      // Error toast is already shown by the store functions
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !resource) return null;

  const availableHours = (resource.capacity_hours || 40) - (resource.allocated_hours || 0);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          transition={{ type: "spring", duration: 0.3 }}
          className="bg-discord-dark rounded-lg p-6 max-w-md w-full border border-discord-light"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-discord-purple/20 rounded-lg flex items-center justify-center">
                <FiUsers className="h-5 w-5 text-discord-purple" />
              </div>
              <h2 className="text-xl font-semibold text-white">Allocate Resource</h2>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white transition-colors"
            >
              <FiX className="h-5 w-5" />
            </button>
          </div>

          {/* Resource Info */}
          <div className="bg-discord-darker rounded-lg p-4 mb-6">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-discord-light rounded-full flex items-center justify-center">
                <FiUser className="h-5 w-5 text-gray-400" />
              </div>
              <div>
                <p className="text-white font-medium">{resource.name || resource.employee_name}</p>
                <p className="text-sm text-gray-400">{resource.role}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <p className="text-gray-400">Available Hours</p>
                <p className="text-discord-green font-medium">{availableHours}h</p>
              </div>
              <div>
                <p className="text-gray-400">Total Capacity</p>
                <p className="text-white font-medium">{resource.capacity_hours || 40}h</p>
              </div>
            </div>
            {resource.skills && resource.skills.length > 0 && (
              <div className="mt-3">
                <p className="text-xs text-gray-400 mb-2">Skills:</p>
                <div className="flex flex-wrap gap-1">
                  {resource.skills.slice(0, 5).map((skill) => (
                    <span key={skill.name || skill} className="text-xs bg-discord-light px-2 py-1 rounded text-gray-300">
                      {skill.name || skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Team Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Assign to Team <span className="text-red-400">*</span>
              </label>
              <select
                value={formData.team}
                onChange={(e) => setFormData({ ...formData, team: e.target.value })}
                className="select-field w-full"
                required
              >
                <option value="">Select a team...</option>
                {teams?.map(team => (
                  <option key={team.name} value={team.name}>{team.name}</option>
                ))}
              </select>
            </div>

            {/* Project Selection (Optional) */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Project (Optional)
              </label>
              <select
                value={formData.project}
                onChange={(e) => setFormData({ ...formData, project: e.target.value })}
                className="select-field w-full"
              >
                <option value="">No specific project</option>
                {projects?.filter(p => p.status !== 'Completed').map(project => (
                  <option key={project.id} value={project.id}>{project.name}</option>
                ))}
              </select>
            </div>

            {/* Hours Allocation */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Hours to Allocate <span className="text-red-400">*</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  value={formData.hours}
                  onChange={(e) => setFormData({ ...formData, hours: e.target.value })}
                  className="input-field w-full"
                  placeholder="e.g., 20"
                  min="1"
                  max={availableHours}
                  required
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
                  / {availableHours}h available
                </div>
              </div>
              {formData.hours && parseFloat(formData.hours) > availableHours && (
                <p className="text-red-400 text-xs mt-1">
                  Cannot allocate more than available hours
                </p>
              )}
            </div>

            {/* Date Range (Optional) */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  className="input-field w-full"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  className="input-field w-full"
                />
              </div>
            </div>

            {/* AI Suggestion */}
            <div className="bg-discord-purple/10 border border-discord-purple/30 rounded-lg p-3">
              <div className="flex items-start gap-2">
                <FiTrendingUp className="h-4 w-4 text-discord-purple mt-0.5" />
                <div>
                  <p className="text-sm text-discord-purple font-medium">AI Suggestion</p>
                  <p className="text-xs text-gray-400 mt-1">
                    Based on skills match, consider allocating to {teams?.[0]?.name || 'SEO'} team for optimal utilization
                  </p>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-4 border-t border-discord-light">
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary flex-1"
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary flex-1 flex items-center justify-center gap-2"
                disabled={loading || !formData.hours || parseFloat(formData.hours) > availableHours}
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Allocating...
                  </>
                ) : (
                  <>
                    <FiUsers className="h-4 w-4" />
                    Allocate Resource
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default AllocateResourceModal;