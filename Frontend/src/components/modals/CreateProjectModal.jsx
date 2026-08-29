import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiX, FiFolder, FiPlus, FiTrash, FiTarget, FiBriefcase, FiDollarSign, FiCalendar, FiClock } from 'react-icons/fi';
import { useStore } from '../../store/useStore';
import toast from 'react-hot-toast';

const CreateClientProjectModal = ({ isOpen, onClose }) => {
  const { createProject } = useStore();
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({
    // Client Information
    clientName: '',
    clientIndustry: '',
    clientContact: '',
    
    // Project/Campaign Details
    projectName: '',
    projectType: '', // Campaign, Website, Branding, etc.
    projectGoals: '',
    businessObjectives: '',
    targetAudience: '',
    competitors: '',
    
    // Budget & Timeline
    totalBudget: '',
    budgetHours: '',
    startDate: '',
    endDate: '',
    
    // Team Requirements
    teamsNeeded: [],
    teamAllocations: {}, // { "SEO": { hours: 100, deliverables: ["Keyword research", "On-page optimization"] } }
    
    // Success Metrics
    kpis: [],
    successCriteria: ''
  });
  const [loading, setLoading] = useState(false);

  const projectTypes = [
    'Digital Marketing Campaign',
    'Website Redesign',
    'Brand Launch',
    'Social Media Campaign',
    'SEO & Content Strategy',
    'PPC Campaign',
    'Full Service Retainer',
    'Analytics & Reporting',
    'Creative Production'
  ];

  const availableTeams = [
    { name: 'SEO', skills: 'Organic search, content strategy, technical SEO' },
    { name: 'SEM', skills: 'Google Ads, Bing Ads, Shopping campaigns' },
    { name: 'Paid Social', skills: 'Facebook, Instagram, LinkedIn, TikTok ads' },
    { name: 'Creative', skills: 'Design, video, copywriting, branding' },
    { name: 'Development', skills: 'Web development, apps, technical implementation' },
    { name: 'Strategy', skills: 'Market research, planning, competitive analysis' },
    { name: 'Analytics', skills: 'Data analysis, reporting, insights' },
    { name: 'Content', skills: 'Blog writing, social content, email marketing' },
    { name: 'PR', skills: 'Media relations, influencer outreach, events' }
  ];

  const suggestedDeliverables = {
    'SEO': ['Keyword Research', 'Technical Audit', 'Content Calendar', 'Link Building Strategy', 'Monthly Reporting'],
    'SEM': ['Account Setup', 'Campaign Structure', 'Ad Copy Creation', 'Bid Management', 'Performance Reports'],
    'Paid Social': ['Audience Research', 'Creative Development', 'Campaign Setup', 'A/B Testing', 'ROI Analysis'],
    'Creative': ['Brand Guidelines', 'Ad Creatives', 'Landing Pages', 'Video Scripts', 'Social Assets'],
    'Development': ['Website Build', 'CMS Setup', 'API Integration', 'Performance Optimization', 'QA Testing'],
    'Strategy': ['Market Analysis', 'Competitor Audit', 'Strategic Roadmap', 'Quarterly Reviews'],
    'Analytics': ['GA4 Setup', 'Dashboard Creation', 'Monthly Reports', 'Conversion Tracking', 'Insights Deck'],
    'Content': ['Editorial Calendar', 'Blog Posts', 'Email Campaigns', 'Social Content', 'SEO Content'],
    'PR': ['Press Releases', 'Media List', 'Influencer Outreach', 'Event Planning', 'Coverage Reports']
  };

  const commonKPIs = [
    'Increase organic traffic by X%',
    'Generate X qualified leads per month',
    'Achieve X% conversion rate',
    'Reduce cost per acquisition by X%',
    'Increase brand awareness by X%',
    'Achieve ROAS of X:1',
    'Improve search rankings for target keywords',
    'Increase social engagement by X%',
    'Generate X% revenue growth'
  ];

  const handleTeamToggle = (teamName) => {
    if (formData.teamsNeeded.includes(teamName)) {
      const updatedTeams = formData.teamsNeeded.filter(t => t !== teamName);
      const updatedAllocations = { ...formData.teamAllocations };
      delete updatedAllocations[teamName];
      setFormData({
        ...formData,
        teamsNeeded: updatedTeams,
        teamAllocations: updatedAllocations
      });
    } else {
      setFormData({
        ...formData,
        teamsNeeded: [...formData.teamsNeeded, teamName],
        teamAllocations: {
          ...formData.teamAllocations,
          [teamName]: { hours: 0, deliverables: [] }
        }
      });
    }
  };

  const updateTeamHours = (team, hours) => {
    setFormData({
      ...formData,
      teamAllocations: {
        ...formData.teamAllocations,
        [team]: {
          ...formData.teamAllocations[team],
          hours: parseInt(hours) || 0
        }
      }
    });
  };

  const toggleDeliverable = (team, deliverable) => {
    const currentDeliverables = formData.teamAllocations[team]?.deliverables || [];
    const updatedDeliverables = currentDeliverables.includes(deliverable)
      ? currentDeliverables.filter(d => d !== deliverable)
      : [...currentDeliverables, deliverable];
    
    setFormData({
      ...formData,
      teamAllocations: {
        ...formData.teamAllocations,
        [team]: {
          ...formData.teamAllocations[team],
          deliverables: updatedDeliverables
        }
      }
    });
  };

  const calculateTotalHours = () => {
    return Object.values(formData.teamAllocations).reduce((sum, team) => sum + (team.hours || 0), 0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.clientName || !formData.projectName) {
      toast.error('Please fill in client and project name');
      return;
    }

    if (formData.teamsNeeded.length === 0) {
      toast.error('Please select at least one team');
      return;
    }

    setLoading(true);
    try {
      // Structure the data for the backend
      const projectData = {
        name: `${formData.clientName} - ${formData.projectName}`,
        client: formData.clientName,
        description: `Type: ${formData.projectType}\nGoals: ${formData.projectGoals}\nObjectives: ${formData.businessObjectives}`,
        teams: formData.teamsNeeded,
        total_sold_hours: calculateTotalHours(),
        total_budget: formData.totalBudget,
        start_date: formData.startDate,
        end_date: formData.endDate,
        status: 'Active',
        // Store additional agency-specific data
        metadata: {
          clientIndustry: formData.clientIndustry,
          projectType: formData.projectType,
          targetAudience: formData.targetAudience,
          competitors: formData.competitors,
          teamAllocations: formData.teamAllocations,
          kpis: formData.kpis,
          successCriteria: formData.successCriteria
        }
      };

      await createProject(projectData);
      toast.success(`Project created for ${formData.clientName}!`);
      onClose();
      
      // Reset form
      setFormData({
        clientName: '',
        clientIndustry: '',
        clientContact: '',
        projectName: '',
        projectType: '',
        projectGoals: '',
        businessObjectives: '',
        targetAudience: '',
        competitors: '',
        totalBudget: '',
        budgetHours: '',
        startDate: '',
        endDate: '',
        teamsNeeded: [],
        teamAllocations: {},
        kpis: [],
        successCriteria: ''
      });
      setCurrentStep(1);
    } catch (error) {
      console.error('Failed to create project:', error);
      toast.error('Failed to create project');
    } finally {
      setLoading(false);
    }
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
          className="bg-discord-dark rounded-lg p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-discord-light"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-discord-purple/20 rounded-lg flex items-center justify-center">
                <FiBriefcase className="h-5 w-5 text-discord-purple" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-white">New Client Project</h2>
                <p className="text-sm text-gray-400">Agency project setup wizard</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white transition-colors"
            >
              <FiX className="h-5 w-5" />
            </button>
          </div>

          {/* Progress Steps */}
          <div className="flex items-center justify-between mb-8">
            {['Client Info', 'Project Goals', 'Team & Resources', 'Success Metrics'].map((step, idx) => (
              <div key={idx} className="flex items-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    currentStep > idx + 1
                      ? 'bg-discord-green text-white'
                      : currentStep === idx + 1
                      ? 'bg-discord-purple text-white'
                      : 'bg-discord-light text-gray-400'
                  }`}
                >
                  {currentStep > idx + 1 ? '✓' : idx + 1}
                </div>
                {idx < 3 && (
                  <div className={`w-full h-0.5 mx-2 ${
                    currentStep > idx + 1 ? 'bg-discord-green' : 'bg-discord-light'
                  }`} style={{ width: '100px' }} />
                )}
              </div>
            ))}
          </div>

          {/* Form Steps */}
          <form onSubmit={handleSubmit}>
            {/* Step 1: Client Information */}
            {currentStep === 1 && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-4"
              >
                <h3 className="text-lg font-semibold text-white mb-4">Client Information</h3>
                
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    Client Name <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.clientName}
                    onChange={(e) => setFormData({ ...formData, clientName: e.target.value })}
                    className="input-field w-full"
                    placeholder="e.g., Nike, Coca-Cola, Startup Inc."
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">
                      Industry
                    </label>
                    <input
                      type="text"
                      value={formData.clientIndustry}
                      onChange={(e) => setFormData({ ...formData, clientIndustry: e.target.value })}
                      className="input-field w-full"
                      placeholder="e.g., E-commerce, SaaS, Healthcare"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">
                      Primary Contact
                    </label>
                    <input
                      type="text"
                      value={formData.clientContact}
                      onChange={(e) => setFormData({ ...formData, clientContact: e.target.value })}
                      className="input-field w-full"
                      placeholder="e.g., John Smith (CMO)"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    Project/Campaign Name <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.projectName}
                    onChange={(e) => setFormData({ ...formData, projectName: e.target.value })}
                    className="input-field w-full"
                    placeholder="e.g., Q4 Holiday Campaign, Website Redesign 2024"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    Project Type
                  </label>
                  <select
                    value={formData.projectType}
                    onChange={(e) => setFormData({ ...formData, projectType: e.target.value })}
                    className="select-field w-full"
                  >
                    <option value="">Select project type...</option>
                    {projectTypes.map(type => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </div>
              </motion.div>
            )}

            {/* Step 2: Project Goals */}
            {currentStep === 2 && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-4"
              >
                <h3 className="text-lg font-semibold text-white mb-4">Project Goals & Objectives</h3>
                
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    <FiTarget className="inline h-4 w-4 mr-1" />
                    Client's Primary Goals
                  </label>
                  <textarea
                    value={formData.projectGoals}
                    onChange={(e) => setFormData({ ...formData, projectGoals: e.target.value })}
                    className="input-field w-full h-24 resize-none"
                    placeholder="What does the client want to achieve? e.g., Increase brand awareness, drive holiday sales, launch new product line..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    Business Objectives
                  </label>
                  <textarea
                    value={formData.businessObjectives}
                    onChange={(e) => setFormData({ ...formData, businessObjectives: e.target.value })}
                    className="input-field w-full h-20 resize-none"
                    placeholder="Specific business outcomes expected..."
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">
                      Target Audience
                    </label>
                    <input
                      type="text"
                      value={formData.targetAudience}
                      onChange={(e) => setFormData({ ...formData, targetAudience: e.target.value })}
                      className="input-field w-full"
                      placeholder="e.g., 25-45 professionals, Gen Z consumers"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">
                      Key Competitors
                    </label>
                    <input
                      type="text"
                      value={formData.competitors}
                      onChange={(e) => setFormData({ ...formData, competitors: e.target.value })}
                      className="input-field w-full"
                      placeholder="e.g., Amazon, Target, Walmart"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">
                      <FiDollarSign className="inline h-4 w-4 mr-1" />
                      Total Budget
                    </label>
                    <input
                      type="number"
                      value={formData.totalBudget}
                      onChange={(e) => setFormData({ ...formData, totalBudget: e.target.value })}
                      className="input-field w-full"
                      placeholder="e.g., 50000"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">
                      <FiClock className="inline h-4 w-4 mr-1" />
                      Total Hours Budget
                    </label>
                    <input
                      type="number"
                      value={formData.budgetHours}
                      onChange={(e) => setFormData({ ...formData, budgetHours: e.target.value })}
                      className="input-field w-full"
                      placeholder="e.g., 500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">
                      <FiCalendar className="inline h-4 w-4 mr-1" />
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
                      <FiCalendar className="inline h-4 w-4 mr-1" />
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
              </motion.div>
            )}

            {/* Step 3: Team & Resource Allocation */}
            {currentStep === 3 && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-4"
              >
                <h3 className="text-lg font-semibold text-white mb-4">Team & Resource Allocation</h3>
                
                <div className="bg-discord-darker rounded-lg p-4 mb-4">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-300">Total Hours Allocated:</span>
                    <span className="text-xl font-bold text-discord-purple">{calculateTotalHours()} hours</span>
                  </div>
                  {formData.budgetHours && (
                    <div className="mt-2">
                      <div className="bg-discord-light rounded-full h-2 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-discord-purple to-indigo-600"
                          style={{ width: `${Math.min((calculateTotalHours() / formData.budgetHours) * 100, 100)}%` }}
                        />
                      </div>
                      <p className="text-xs text-gray-400 mt-1">
                        {Math.round((calculateTotalHours() / formData.budgetHours) * 100)}% of budget
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Select Required Teams
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {availableTeams.map(team => (
                      <div
                        key={team.name}
                        className={`border rounded-lg p-3 cursor-pointer transition-all ${
                          formData.teamsNeeded.includes(team.name)
                            ? 'border-discord-purple bg-discord-purple/10'
                            : 'border-discord-light hover:border-discord-purple/50'
                        }`}
                        onClick={() => handleTeamToggle(team.name)}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-white">{team.name}</span>
                          {formData.teamsNeeded.includes(team.name) && (
                            <span className="text-discord-purple">✓</span>
                          )}
                        </div>
                        <p className="text-xs text-gray-400">{team.skills}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Team Hour Allocation */}
                {formData.teamsNeeded.length > 0 && (
                  <div className="space-y-4">
                    <h4 className="text-sm font-medium text-gray-300">Allocate Hours & Deliverables</h4>
                    {formData.teamsNeeded.map(team => (
                      <div key={team} className="bg-discord-darker rounded-lg p-4">
                        <div className="flex items-center justify-between mb-3">
                          <span className="font-medium text-white">{team}</span>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              value={formData.teamAllocations[team]?.hours || ''}
                              onChange={(e) => updateTeamHours(team, e.target.value)}
                              className="input-field w-24 text-sm"
                              placeholder="Hours"
                            />
                            <span className="text-gray-400 text-sm">hours</span>
                          </div>
                        </div>
                        
                        {/* Suggested Deliverables */}
                        <div>
                          <p className="text-xs text-gray-400 mb-2">Key Deliverables:</p>
                          <div className="flex flex-wrap gap-2">
                            {suggestedDeliverables[team]?.map(deliverable => (
                              <button
                                key={deliverable}
                                type="button"
                                onClick={() => toggleDeliverable(team, deliverable)}
                                className={`text-xs px-2 py-1 rounded transition-all ${
                                  formData.teamAllocations[team]?.deliverables?.includes(deliverable)
                                    ? 'bg-discord-purple text-white'
                                    : 'bg-discord-light text-gray-300 hover:bg-discord-hover'
                                }`}
                              >
                                {deliverable}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* Step 4: Success Metrics */}
            {currentStep === 4 && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-4"
              >
                <h3 className="text-lg font-semibold text-white mb-4">Success Metrics & KPIs</h3>
                
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Key Performance Indicators
                  </label>
                  <div className="space-y-2 mb-3">
                    {commonKPIs.map(kpi => (
                      <label key={kpi} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={formData.kpis.includes(kpi)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setFormData({ ...formData, kpis: [...formData.kpis, kpi] });
                            } else {
                              setFormData({ ...formData, kpis: formData.kpis.filter(k => k !== kpi) });
                            }
                          }}
                          className="rounded border-discord-light"
                        />
                        <span className="text-sm text-gray-300">{kpi}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    Success Criteria
                  </label>
                  <textarea
                    value={formData.successCriteria}
                    onChange={(e) => setFormData({ ...formData, successCriteria: e.target.value })}
                    className="input-field w-full h-20 resize-none"
                    placeholder="How will we measure success? What are the specific targets?"
                  />
                </div>

                {/* Project Summary */}
                <div className="bg-discord-darker rounded-lg p-4">
                  <h4 className="text-sm font-medium text-white mb-3">Project Summary</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Client:</span>
                      <span className="text-white">{formData.clientName || 'Not set'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Project:</span>
                      <span className="text-white">{formData.projectName || 'Not set'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Teams:</span>
                      <span className="text-white">{formData.teamsNeeded.join(', ') || 'None selected'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Total Hours:</span>
                      <span className="text-discord-purple font-bold">{calculateTotalHours()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Budget:</span>
                      <span className="text-discord-green">${formData.totalBudget || '0'}</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Navigation Buttons */}
            <div className="flex gap-3 pt-6 border-t border-discord-light">
              {currentStep > 1 && (
                <button
                  type="button"
                  onClick={() => setCurrentStep(currentStep - 1)}
                  className="btn-secondary flex-1"
                  disabled={loading}
                >
                  Previous
                </button>
              )}
              
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary flex-1"
                disabled={loading}
              >
                Cancel
              </button>
              
              {currentStep < 4 ? (
                <button
                  type="button"
                  onClick={() => setCurrentStep(currentStep + 1)}
                  className="btn-primary flex-1"
                  disabled={loading}
                >
                  Next
                </button>
              ) : (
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
                      <FiPlus className="h-4 w-4" />
                      Create Project
                    </>
                  )}
                </button>
              )}
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default CreateClientProjectModal;