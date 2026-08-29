import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FiUpload, FiFile, FiCheck, FiX, FiDownload, 
  FiUsers, FiBriefcase, FiFolder, FiCheckSquare,
  FiInfo
} from 'react-icons/fi';
import { useStore } from '../../store/useStore';
import toast from 'react-hot-toast';

const CSVUploadModal = ({ isOpen, onClose }) => {
  const { 
    uploadEmployeesCSV, 
    uploadProjectsCSV,
    uploadClientsCSV,
    uploadProjectTeamsCSV,
    uploadTasksCSV 
  } = useStore();
  
  const [uploadedFiles, setUploadedFiles] = useState({
    clients: null,
    projects: null,
    projectTeams: null,
    employees: null,
    tasks: null
  });
  const [uploading, setUploading] = useState(false);
  const [uploadOrder, setUploadOrder] = useState([]);

  const fileTypes = [
    {
      id: 'clients',
      name: 'Clients',
      icon: FiBriefcase,
      description: 'Client information and contacts',
      required: false,
      color: 'text-purple-400',
      bgColor: 'bg-purple-400/20',
      order: 1
    },
    {
      id: 'projects',
      name: 'Projects',
      icon: FiFolder,
      description: 'Client projects and campaigns',
      required: true,
      color: 'text-blue-400',
      bgColor: 'bg-blue-400/20',
      order: 2
    },
    {
      id: 'projectTeams',
      name: 'Project Teams',
      icon: FiUsers,
      description: 'Team allocations to projects',
      required: false,
      color: 'text-green-400',
      bgColor: 'bg-green-400/20',
      order: 3
    },
    {
      id: 'employees',
      name: 'Employees',
      icon: FiUsers,
      description: 'Team members and skills',
      required: true,
      color: 'text-discord-purple',
      bgColor: 'bg-discord-purple/20',
      order: 4
    },
    {
      id: 'tasks',
      name: 'Tasks',
      icon: FiCheckSquare,
      description: 'Project deliverables and assignments',
      required: false,
      color: 'text-yellow-400',
      bgColor: 'bg-yellow-400/20',
      order: 5
    }
  ];

  const handleFileChange = (type, event) => {
    const file = event.target.files[0];
    if (file && file.type === 'text/csv') {
      setUploadedFiles(prev => ({
        ...prev,
        [type]: file
      }));
      toast.success(`${type} CSV selected: ${file.name}`);
    } else if (file) {
      toast.error('Please select a CSV file');
    }
  };

  const handleDrop = (type, event) => {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file && file.type === 'text/csv') {
      setUploadedFiles(prev => ({
        ...prev,
        [type]: file
      }));
      toast.success(`${type} CSV selected: ${file.name}`);
    } else if (file) {
      toast.error('Please select a CSV file');
    }
  };

  const handleDragOver = (event) => {
    event.preventDefault();
  };

  const handleUpload = async () => {
    // Check if at least the required files are uploaded
    const hasRequiredFiles = uploadedFiles.employees && uploadedFiles.projects;
    
    if (!hasRequiredFiles) {
      toast.error('Please upload at least Employees and Projects CSV files');
      return;
    }

    setUploading(true);
    setUploadOrder([]);
    
    try {
      // Upload in the correct order for dependencies
      // 1. Clients (if provided)
      if (uploadedFiles.clients) {
        setUploadOrder(prev => [...prev, 'clients']);
        await uploadClientsCSV(uploadedFiles.clients);
        toast.success('Clients uploaded successfully');
      }

      // 2. Employees (teams and people)
      if (uploadedFiles.employees) {
        setUploadOrder(prev => [...prev, 'employees']);
        await uploadEmployeesCSV(uploadedFiles.employees, true);
        toast.success('Employees uploaded successfully');
      }

      // 3. Projects
      if (uploadedFiles.projects) {
        setUploadOrder(prev => [...prev, 'projects']);
        await uploadProjectsCSV(uploadedFiles.projects);
        toast.success('Projects uploaded successfully');
      }

      // 4. Project Teams (team allocations)
      if (uploadedFiles.projectTeams) {
        setUploadOrder(prev => [...prev, 'projectTeams']);
        await uploadProjectTeamsCSV(uploadedFiles.projectTeams);
        toast.success('Project team allocations uploaded');
      }

      // 5. Tasks (deliverables)
      if (uploadedFiles.tasks) {
        setUploadOrder(prev => [...prev, 'tasks']);
        await uploadTasksCSV(uploadedFiles.tasks);
        toast.success('Tasks uploaded successfully');
      }
      
      toast.success('All data imported successfully!');
      onClose();
      setUploadedFiles({
        clients: null,
        projects: null,
        projectTeams: null,
        employees: null,
        tasks: null
      });
    } catch (error) {
      toast.error('Upload failed. Please check your CSV format.');
      console.error('Upload error:', error);
    } finally {
      setUploading(false);
      setUploadOrder([]);
    }
  };

  const downloadTemplate = (type) => {
    let csvContent = '';
    let filename = '';

    switch (type) {
      case 'clients':
        csvContent = `client_name,industry,contact_person,contact_email,contact_phone,status,monthly_retainer
Nike,Sports & Apparel,Sarah Johnson,sarah@nike.com,555-0101,Active,50000
Coca-Cola,Beverage,Michael Chen,mchen@cocacola.com,555-0102,Active,75000`;
        filename = 'clients_template.csv';
        break;

      case 'projects':
        csvContent = `project_id,client_name,project_name,project_type,budget,total_hours,start_date,end_date,status,goals,target_audience,kpis
P001,Nike,Holiday Campaign 2024,Digital Marketing Campaign,150000,800,2024-10-01,2024-12-31,Active,"Increase holiday sales by 40%","18-35 athletes","ROAS 5:1"
P002,Nike,Spring Product Launch,Product Launch,100000,600,2024-01-15,2024-04-30,Planning,"Launch new running shoe line","Runners","100K pre-orders"`;
        filename = 'projects_template.csv';
        break;

      case 'projectTeams':
        csvContent = `project_id,client_name,team_name,allocated_hours,deliverables,team_lead
P001,Nike,SEO,150,"Keyword research;Technical audit;Content optimization",Alice Johnson
P001,Nike,SEM,200,"Google Ads setup;Shopping campaigns;Performance reports",Bob Smith
P001,Nike,Creative,120,"Ad creatives;Landing pages;Social assets",Grace Lee`;
        filename = 'project_teams_template.csv';
        break;

      case 'employees':
        csvContent = `employee_id,employee_name,role,team,skill_tags,capacity_hours_per_week,hourly_rate,level,email
E001,Alice Johnson,SEO Director,SEO,"SEO;Google Analytics;Content Strategy",40,175,Senior,alice@agency.com
E002,Bob Smith,SEM Manager,SEM,"Google Ads;PPC;Analytics",40,150,Senior,bob@agency.com
E003,Carol White,Social Media Director,Paid Social,"Facebook Ads;Instagram;TikTok",40,160,Senior,carol@agency.com`;
        filename = 'employees_template.csv';
        break;

      case 'tasks':
        csvContent = `task_id,project_id,client_name,task_name,team,assigned_to,estimated_hours,status,due_date,deliverable_type,priority
T001,P001,Nike,Keyword Research,SEO,Alice Johnson,30,In Progress,2024-10-15,Research Document,High
T002,P001,Nike,Google Ads Setup,SEM,Bob Smith,40,Not Started,2024-10-20,Campaign Setup,High`;
        filename = 'tasks_template.csv';
        break;
    }

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success(`Downloaded ${filename}`);
  };

  const downloadAllTemplates = () => {
    fileTypes.forEach(type => {
      setTimeout(() => downloadTemplate(type.id), 100);
    });
    toast.success('Downloading all templates...');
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
          className="bg-discord-dark rounded-lg p-6 max-w-5xl w-full max-h-[90vh] overflow-y-auto border border-discord-light"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-discord-purple/20 rounded-lg flex items-center justify-center">
                <FiUpload className="h-5 w-5 text-discord-purple" />
              </div>
              <h2 className="text-xl font-semibold text-white">Import Agency Data</h2>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white transition-colors"
            >
              <FiX className="h-5 w-5" />
            </button>
          </div>

          {/* Instructions */}
          <div className="bg-discord-darker rounded-lg p-4 mb-6 border border-discord-light">
            <div className="flex items-start gap-2">
              <FiInfo className="h-4 w-4 text-discord-purple mt-0.5" />
              <div className="flex-1">
                <p className="text-gray-300 text-sm mb-2">
                  Import your agency data in the correct order. Upload CSV files for clients, projects, teams, employees, and tasks.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={downloadAllTemplates}
                    className="text-discord-purple hover:text-indigo-400 text-sm flex items-center gap-1"
                  >
                    <FiDownload className="h-4 w-4" />
                    Download All Templates
                  </button>
                  <span className="text-gray-500">|</span>
                  <span className="text-xs text-gray-400">
                    Required: Projects & Employees
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Upload Order Indicator */}
          {uploadOrder.length > 0 && (
            <div className="bg-discord-darker rounded-lg p-3 mb-6 border border-discord-purple/30">
              <p className="text-xs text-gray-400 mb-2">Upload Order:</p>
              <div className="flex items-center gap-2">
                {uploadOrder.map((item, idx) => (
                  <React.Fragment key={item}>
                    <span className="text-xs bg-discord-purple/20 text-discord-purple px-2 py-1 rounded">
                      {idx + 1}. {item}
                    </span>
                    {idx < uploadOrder.length - 1 && (
                      <span className="text-gray-500">→</span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}

          {/* Upload Areas Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            {fileTypes.map((fileType) => {
              const Icon = fileType.icon;
              const isUploaded = uploadedFiles[fileType.id];
              const isRequired = fileType.required;
              
              return (
                <div
                  key={fileType.id}
                  className={`border-2 border-dashed rounded-lg p-4 text-center transition-all cursor-pointer ${
                    isUploaded 
                      ? 'border-discord-green bg-discord-green/5' 
                      : 'border-discord-light hover:border-discord-purple'
                  }`}
                  onDrop={(e) => handleDrop(fileType.id, e)}
                  onDragOver={handleDragOver}
                  onClick={() => document.getElementById(`${fileType.id}-file`).click()}
                >
                  <input
                    id={`${fileType.id}-file`}
                    type="file"
                    accept=".csv"
                    onChange={(e) => handleFileChange(fileType.id, e)}
                    className="hidden"
                  />
                  
                  <div className={`w-12 h-12 ${fileType.bgColor} rounded-lg flex items-center justify-center mx-auto mb-3`}>
                    {isUploaded ? (
                      <FiCheck className={`h-6 w-6 text-discord-green`} />
                    ) : (
                      <Icon className={`h-6 w-6 ${fileType.color}`} />
                    )}
                  </div>
                  
                  <h3 className="text-white font-medium text-sm mb-1">
                    {fileType.name}
                    {isRequired && <span className="text-red-400 ml-1">*</span>}
                  </h3>
                  
                  <p className="text-xs text-gray-400 mb-2">{fileType.description}</p>
                  
                  {isUploaded ? (
                    <>
                      <p className="text-xs text-discord-green font-medium">
                        {uploadedFiles[fileType.id].name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {(uploadedFiles[fileType.id].size / 1024).toFixed(2)} KB
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-xs text-gray-500">Click or drag to upload</p>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          downloadTemplate(fileType.id);
                        }}
                        className="text-xs text-discord-purple hover:text-indigo-400 mt-2"
                      >
                        Download template
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* CSV Format Guide */}
          <div className="bg-discord-darker rounded-lg p-4 mb-6 border border-discord-light">
            <h3 className="text-white font-medium mb-3">Import Order & Dependencies</h3>
            
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <span className="text-discord-purple">1.</span>
                <span className="text-gray-300">Clients (optional) - Client information</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-discord-purple">2.</span>
                <span className="text-gray-300">Employees - Team members and their skills</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-discord-purple">3.</span>
                <span className="text-gray-300">Projects - Client projects and campaigns</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-discord-purple">4.</span>
                <span className="text-gray-300">Project Teams - Which teams work on which projects</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-discord-purple">5.</span>
                <span className="text-gray-300">Tasks - Deliverables and assignments</span>
              </div>
            </div>
            
            <p className="text-xs text-gray-500 mt-3">
              💡 Tip: Use semicolons (;) to separate multiple values in a single field
            </p>
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="btn-secondary flex-1"
              disabled={uploading}
            >
              Cancel
            </button>
            <button
              onClick={handleUpload}
              className="btn-primary flex-1 flex items-center justify-center gap-2"
              disabled={uploading || (!uploadedFiles.employees && !uploadedFiles.projects)}
            >
              {uploading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  Importing...
                </>
              ) : (
                <>
                  <FiUpload className="h-4 w-4" />
                  Import Data
                </>
              )}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default CSVUploadModal;