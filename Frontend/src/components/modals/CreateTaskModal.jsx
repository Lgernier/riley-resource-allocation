import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiX, FiCheckSquare, FiZap, FiClock } from 'react-icons/fi';
import { useStore } from '../../store/useStore';
import toast from 'react-hot-toast';

const CreateTaskModal = ({ isOpen, onClose }) => {
  const { createTask, estimateTask } = useStore();
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    team: 'SEO',
    required_skills: [],
    estimated_hours: '',
    due_date: '',
    status: 'Not Started'
  });
  const [loading, setLoading] = useState(false);
  const [estimating, setEstimating] = useState(false);
  const [aiEstimation, setAiEstimation] = useState(null);

  const teams = [
    'SEO', 'SEM', 'Paid Social', 'Data/Analysis',
    'Engineering', 'Design', 'Project Management', 'QA'
  ];

  const commonSkills = [
    'SEO', 'SEM', 'Google Ads', 'Facebook Ads', 'Analytics',
    'Python', 'JavaScript', 'React', 'SQL', 'Tableau',
    'Photoshop', 'Figma', 'Project Management'
  ];

  const handleGetEstimation = async () => {
    if (!formData.name) {
      toast.error('Please enter a task name first');
      return;
    }

    setEstimating(true);
    try {
      const estimation = await estimateTask({
        task_name: formData.name,
        description: formData.description,
        team: formData.team,
        required_skills: formData.required_skills,
        complexity: 'Medium'
      });
      
      setAiEstimation(estimation);
      setFormData(prev => ({
        ...prev,
        estimated_hours: estimation.estimated_hours,
        ai_suggested_hours: estimation.estimated_hours,
        ai_confidence: estimation.confidence
      }));
      
      toast.success(`AI suggests ${estimation.estimated_hours} hours with ${Math.round(estimation.confidence * 100)}% confidence`);
    } catch (error) {
      toast.error('Failed to get AI estimation');
    } finally {
      setEstimating(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name) {
      toast.error('Task name is required');
      return;
    }

    setLoading(true);
    try {
      const taskData = {
        ...formData,
        estimated_hours: parseFloat(formData.estimated_hours) || 0,
        ai_suggested_hours: aiEstimation?.estimated_hours,
        ai_confidence: aiEstimation?.confidence
      };
      
      await createTask(taskData);
      onClose();
      setFormData({
        name: '',
        description: '',
        team: 'SEO',
        required_skills: [],
        estimated_hours: '',
        due_date: '',
        status: 'Not Started'
      });
      setAiEstimation(null);
    } catch (error) {
      console.error('Failed to create task:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleSkill = (skill) => {
    setFormData(prev => ({
      ...prev,
      required_skills: prev.required_skills.includes(skill)
        ? prev.required_skills.filter(s => s !== skill)
        : [...prev.required_skills, skill]
    }));
  };

  if (!isOpen) return null;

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
          className="bg-discord-dark rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-discord-light"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-discord-purple/20 rounded-lg flex items-center justify-center">
                <FiCheckSquare className="h-5 w-5 text-discord-purple" />
              </div>
              <h2 className="text-xl font-semibold text-white">Create New Task</h2>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white transition-colors"
            >
              <FiX className="h-5 w-5" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Task Name */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Task Name <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="input-field w-full"
                placeholder="e.g., SEO Keyword Research"
                required
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="input-field w-full h-20 resize-none"
                placeholder="Detailed description of the task..."
              />
            </div>

            {/* Team */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Team
              </label>
              <select
                value={formData.team}
                onChange={(e) => setFormData({ ...formData, team: e.target.value })}
                className="select-field w-full"
              >
                {teams.map(team => (
                  <option key={team} value={team}>{team}</option>
                ))}
              </select>
            </div>

            {/* Required Skills */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Required Skills
              </label>
              <div className="grid grid-cols-3 md:grid-cols-4 gap-2">
                {commonSkills.map(skill => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => toggleSkill(skill)}
                    className={`px-2 py-1 rounded text-xs font-medium transition-all ${
                      formData.required_skills.includes(skill)
                        ? 'bg-discord-purple text-white'
                        : 'bg-discord-light text-gray-300 hover:bg-discord-hover'
                    }`}
                  >
                    {skill}
                  </button>
                ))}
              </div>
            </div>

            {/* Hours Estimation */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Estimated Hours
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={formData.estimated_hours}
                  onChange={(e) => setFormData({ ...formData, estimated_hours: e.target.value })}
                  className="input-field flex-1"
                  placeholder="e.g., 8"
                  min="0"
                  step="0.5"
                />
                <button
                  type="button"
                  onClick={handleGetEstimation}
                  disabled={estimating}
                  className="px-4 py-2 bg-gradient-to-r from-discord-purple to-indigo-600 hover:from-indigo-600 hover:to-discord-purple text-white rounded-md font-medium transition-all flex items-center gap-2"
                >
                  {estimating ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      Estimating...
                    </>
                  ) : (
                    <>
                      <FiZap className="h-4 w-4" />
                      AI Estimate
                    </>
                  )}
                </button>
              </div>
              
              {/* AI Estimation Result */}
              {aiEstimation && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-3 p-3 bg-discord-purple/10 border border-discord-purple/30 rounded-md"
                >
                  <div className="flex items-start gap-2">
                    <FiZap className="h-4 w-4 text-discord-purple mt-0.5" />
                    <div className="flex-1">
                      <p className="text-sm text-discord-purple font-medium">
                        AI Suggestion: {aiEstimation.estimated_hours} hours
                      </p>
                      <p className="text-xs text-gray-400 mt-1">
                        {aiEstimation.reasoning}
                      </p>
                      {aiEstimation.recommended_skills?.length > 0 && (
                        <div className="flex gap-1 mt-2">
                          {aiEstimation.recommended_skills.map(skill => (
                            <span key={skill} className="text-xs bg-discord-purple/20 text-discord-purple px-2 py-0.5 rounded">
                              {skill}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </div>

            {/* Due Date */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={formData.due_date}
                onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                className="input-field w-full"
              />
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
                disabled={loading}
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Creating...
                  </>
                ) : (
                  <>
                    <FiCheckSquare className="h-4 w-4" />
                    Create Task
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

export default CreateTaskModal;