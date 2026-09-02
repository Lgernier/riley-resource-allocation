import axios from 'axios';
import { getAiHeaders, formatAiLimitError } from './aiSettings';

const API_URL =
  import.meta.env.VITE_API_URL !== undefined && import.meta.env.VITE_API_URL !== ''
    ? import.meta.env.VITE_API_URL
    : import.meta.env.PROD
      ? '' // same-origin when API serves the SPA (Render all-in-one)
      : 'http://localhost:8000';

const api = axios.create({
  baseURL: API_URL,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const aiHeaders = getAiHeaders();
    Object.assign(config.headers, aiHeaders);
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = formatAiLimitError(error);
    console.error('API Error:', error.response?.data || error.message);
    error.userMessage = message;
    return Promise.reject(error);
  }
);

const apiService = {
  getProjects: () => api.get('/projects'),
  getProject: (id) => api.get(`/projects/${id}`),
  createProject: (data) => api.post('/projects', data),
  updateProject: (id, data) => api.put(`/projects/${id}`, data),
  deleteProject: (id) => api.delete(`/projects/${id}`),

  getTeams: () => api.get('/teams'),
  getTeam: (name) => api.get(`/teams/${name}`),
  analyzeTeam: (name) => api.post(`/teams/${name}/analyze`),

  getTasks: (params = {}) => api.get('/tasks', { params }),
  createTask: (data) => api.post('/tasks', data),
  estimateTask: (data) => api.post('/tasks/estimate', data),
  assignTask: (taskId, employeeId) =>
    api.put(`/tasks/${taskId}/assign`, null, { params: { employee_id: employeeId } }),

  getEmployees: (team = null) => api.get('/employees', { params: team ? { team } : {} }),
  getEmployee: (id) => api.get(`/employees/${id}`),
  createEmployee: (data) => api.post('/employees', data),
  updateEmployee: (id, data) => api.put(`/employees/${id}`, data),
  getAvailablePool: () => api.get('/employees/pool/available'),

  suggestAllocations: (projectId, useAi = true) =>
    api.post(`/allocate/suggest/${projectId}`, null, { params: { use_ai: !!useAi } }),
  applyAllocation: (move) => api.post('/allocate/apply', move),

  getUtilizationReport: () => api.get('/reports/utilization'),
  getSkillsGapAnalysis: () => api.get('/reports/skills-gap'),

  uploadEmployeesCSV: (file, replace = false) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/upload/employees', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      params: replace ? { replace: true } : {},
    });
  },
  uploadProjectsCSV: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/upload/projects', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  uploadClientsCSV: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/upload/clients', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  uploadProjectTeamsCSV: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/upload/project-teams', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  uploadTasksCSV: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/upload/tasks', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  getAllocationsHistory: () => api.get('/allocations/history'),
  checkHealth: () => api.get('/health'),
  getBootstrap: () => api.get('/bootstrap'),

  getAiStatus: () => api.get('/ai/status'),
  getAiModels: () => api.get('/ai/models'),
  setAiProvider: (provider, model = null) => api.put('/ai/provider', { provider, model }),
  setAiModel: (model, provider = null) => api.put('/ai/model', { model, provider }),
  aiChat: (payload) => api.post('/ai/chat', payload),
  aiSmartAllocate: (payload) => api.post('/ai/allocate', payload),
};

export default apiService;
export { API_URL };
