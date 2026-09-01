import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import api from '../services/api';
import { setAiProvider as saveProviderLocal, setAiModelLocal } from '../services/aiSettings';
import toast from 'react-hot-toast';

let bootstrapPromise = null;

const emptyLoading = {
  projects: false,
  teams: false,
  tasks: false,
  employees: false,
  utilization: false,
  uploads: false,
};

const useStore = create(
  devtools((set, get) => ({
    sidebarOpen: true,
    activeTeam: null,
    loadingStates: { ...emptyLoading },
    loading: false,

    projects: [],
    teams: [],
    tasks: [],
    employees: [],
    poolResources: [],
    currentProject: null,
    utilization: null,
    skillsGap: null,
    allocationsHistory: [],
    aiStatus: null,
    aiModels: [],
    aiModel: null,
    aiProvider: null,
    aiThinking: false,
    appReady: false,

    setSidebarOpen: (open) => set({ sidebarOpen: open }),
    setActiveTeam: (team) => set({ activeTeam: team }),

    bootstrapCoreData: async () => {
      if (bootstrapPromise) {
        return bootstrapPromise;
      }

      bootstrapPromise = (async () => {
        set({ appReady: false });

        const retry = async (fn, attempts = 5, delayMs = 6000) => {
          let lastError;
          for (let i = 0; i < attempts; i++) {
            try {
              return await fn();
            } catch (error) {
              lastError = error;
              if (i < attempts - 1) {
                await new Promise((resolve) => setTimeout(resolve, delayMs));
              }
            }
          }
          throw lastError;
        };

        await retry(() => api.checkHealth());

        const [projectsRes, teamsRes, employeesRes] = await Promise.all([
          retry(() => api.getProjects()),
          retry(() => api.getTeams()),
          retry(() => api.getEmployees()),
        ]);

        set({
          projects: projectsRes.data,
          teams: teamsRes.data,
          employees: employeesRes.data,
          appReady: true,
        });
      })().catch((error) => {
        bootstrapPromise = null;
        set({ appReady: false });
        console.error('Failed to bootstrap core data after retries', error);
        throw error;
      });

      return bootstrapPromise;
    },

    ensureAppReady: async () => get().bootstrapCoreData(),

    setLoadingKey: (key, value) =>
      set((state) => {
        const loadingStates = { ...state.loadingStates, [key]: value };
        return {
          loadingStates,
          loading: Object.values(loadingStates).some(Boolean),
        };
      }),

    fetchProjects: async ({ silent = false } = {}) => {
      const { setLoadingKey } = get();
      try {
        setLoadingKey('projects', true);
        const response = await api.getProjects();
        set({ projects: response.data });
      } catch (error) {
        if (!silent) toast.error('Failed to fetch projects');
        console.error(error);
      } finally {
        setLoadingKey('projects', false);
      }
    },

    deleteProject: async (id) => {
      try {
        set({ loading: true });
        await api.deleteProject(id);
        set((state) => ({ projects: state.projects.filter((p) => p.id !== id) }));
        toast.success('Project deleted');
      } catch (error) {
        toast.error('Failed to delete project');
        throw error;
      } finally {
        set({ loading: false });
      }
    },

    createProject: async (projectData) => {
      try {
        set({ loading: true });
        const response = await api.createProject(projectData);
        set((state) => ({ projects: [...state.projects, response.data] }));
        toast.success('Project created successfully');
        return response.data;
      } catch (error) {
        toast.error('Failed to create project');
        throw error;
      } finally {
        set({ loading: false });
      }
    },

    fetchTeams: async ({ silent = false } = {}) => {
      const { setLoadingKey } = get();
      try {
        setLoadingKey('teams', true);
        const response = await api.getTeams();
        set({ teams: response.data });
      } catch (error) {
        if (!silent) toast.error('Failed to fetch teams');
      } finally {
        setLoadingKey('teams', false);
      }
    },

    analyzeTeam: async (teamName) => {
      try {
        const response = await api.analyzeTeam(teamName);
        return response.data;
      } catch (error) {
        toast.error(error.userMessage || 'Failed to analyze team');
        throw error;
      }
    },

    fetchTasks: async (filters = {}) => {
      const { setLoadingKey } = get();
      try {
        setLoadingKey('tasks', true);
        const response = await api.getTasks(filters);
        set({ tasks: response.data });
      } catch (error) {
        toast.error('Failed to fetch tasks');
      } finally {
        setLoadingKey('tasks', false);
      }
    },

    createTask: async (taskData) => {
      try {
        set({ loading: true });
        const response = await api.createTask(taskData);
        set((state) => ({ tasks: [...state.tasks, response.data] }));
        toast.success('Task created successfully');
        return response.data;
      } catch (error) {
        toast.error('Failed to create task');
        throw error;
      } finally {
        set({ loading: false });
      }
    },

    estimateTask: async (taskData) => {
      try {
        const response = await api.estimateTask(taskData);
        return response.data;
      } catch (error) {
        toast.error('Failed to estimate task');
        throw error;
      }
    },

    assignTask: async (taskId, employeeId) => {
      try {
        const response = await api.assignTask(taskId, employeeId);
        await get().fetchTasks();
        toast.success('Task assigned successfully');
        return response.data;
      } catch (error) {
        toast.error('Failed to assign task');
        throw error;
      }
    },

    fetchEmployees: async (team = null, { silent = false } = {}) => {
      const { setLoadingKey } = get();
      try {
        setLoadingKey('employees', true);
        const response = await api.getEmployees(team);
        set({ employees: response.data });
      } catch (error) {
        if (!silent) toast.error('Failed to fetch employees');
      } finally {
        setLoadingKey('employees', false);
      }
    },

    fetchPoolResources: async () => {
      try {
        const response = await api.getAvailablePool();
        set({ poolResources: response.data });
      } catch (error) {
        toast.error('Failed to fetch pool resources');
      }
    },

    createEmployee: async (employeeData) => {
      try {
        set({ loading: true });
        const response = await api.createEmployee(employeeData);
        set((state) => ({ employees: [...state.employees, response.data] }));
        toast.success('Employee added successfully');
        return response.data;
      } catch (error) {
        toast.error('Failed to add employee');
        throw error;
      } finally {
        set({ loading: false });
      }
    },

    allocateToTeam: async (employeeId, teamName, hours) => {
      try {
        set({ loading: true });
        const currentEmployees = get().employees || [];
        const currentPool = get().poolResources || [];

        let employee = currentEmployees.find(
          (emp) =>
            emp.id === employeeId ||
            emp.employee_id === employeeId ||
            emp.name === employeeId ||
            emp.employee_name === employeeId
        );

        if (!employee) {
          employee = currentPool.find(
            (emp) =>
              emp.id === employeeId ||
              emp.employee_id === employeeId ||
              emp.name === employeeId ||
              emp.employee_name === employeeId
          );
        }

        if (!employee) {
          throw new Error('Employee not found');
        }

        await api.applyAllocation({
          from_employee: employee.name || employee.employee_name,
          from_team: employee.team || 'Pool',
          to_team: teamName,
          hours: parseFloat(hours),
        });

        await Promise.all([get().fetchEmployees(), get().fetchTeams(), get().fetchPoolResources()]);
        toast.success(`${employee.name || employee.employee_name} allocated to ${teamName}`);
        return true;
      } catch (error) {
        toast.error(`Failed to allocate: ${error.message}`);
        throw error;
      } finally {
        set({ loading: false });
      }
    },

    suggestAllocations: async (projectId, useAi = true) => {
      try {
        const response = await api.suggestAllocations(projectId, useAi);
        return response.data;
      } catch (error) {
        toast.error(error.userMessage || 'Failed to get allocation suggestions');
        throw error;
      }
    },

    fetchAiStatus: async () => {
      try {
        const response = await api.getAiStatus();
        const data = response.data;
        set({
          aiStatus: data,
          aiModels: data.models || [],
          aiModel: data.current_model,
          aiProvider: data.provider || 'anthropic',
        });
        return data;
      } catch (error) {
        console.error('Failed to fetch AI status', error);
        return null;
      }
    },

    setAiProvider: async (provider) => {
      try {
        saveProviderLocal(provider);
        const response = await api.setAiProvider(provider);
        set({
          aiProvider: provider,
          aiModel: response.data.current_model,
        });
        await get().fetchAiStatus();
        toast.success(`AI: ${provider}`);
      } catch (error) {
        toast.error('Failed to switch AI provider');
        throw error;
      }
    },

    setAiModel: async (model) => {
      try {
        setAiModelLocal(model);
        await api.setAiModel(model);
        set({ aiModel: model });
        toast.success(`Model: ${model}`);
      } catch (error) {
        toast.error('Failed to switch model');
        throw error;
      }
    },

    aiChat: async ({ message, mode = 'suggest', projectId = null, history = [] }) => {
      try {
        set({ aiThinking: true });
        const response = await api.aiChat({ message, mode, project_id: projectId, history });
        if (response.data?.ai_usage) {
          set((state) => ({
            aiStatus: state.aiStatus
              ? { ...state.aiStatus, ai_usage: response.data.ai_usage }
              : state.aiStatus,
          }));
        }
        return response.data;
      } catch (error) {
        toast.error(error.userMessage || 'AI request failed');
        throw error;
      } finally {
        set({ aiThinking: false });
      }
    },

    aiSmartAllocate: async ({ message, mode = 'suggest', projectId = null }) => {
      try {
        set({ aiThinking: true });
        const response = await api.aiSmartAllocate({
          message,
          mode,
          project_id: projectId,
        });
        if (response.data?.ai_usage) {
          set((state) => ({
            aiStatus: state.aiStatus
              ? { ...state.aiStatus, ai_usage: response.data.ai_usage }
              : state.aiStatus,
          }));
        }
        return response.data;
      } catch (error) {
        toast.error(error.userMessage || 'Smart allocation failed');
        throw error;
      } finally {
        set({ aiThinking: false });
      }
    },

    optimizeProject: async (projectId, useAi = true) => {
      const project = get().projects.find((p) => p.id === projectId);
      if (useAi) {
        const data = await get().aiSmartAllocate({
          message: `Optimize staffing for project ${projectId} (${project?.name || ''}). Use list_projects, list_employees, and suggest_allocations tools.`,
          mode: 'suggest',
          projectId,
        });
        const ruleBased = data.rule_based || {};
        return {
          ...data,
          moves: ruleBased.suggested_moves || [],
          summary: ruleBased.summary || {},
        };
      }
      const data = await get().suggestAllocations(projectId, false);
      return {
        moves: data.suggested_moves || [],
        summary: data.summary || {},
        rule_based: data,
      };
    },

    applyProjectMoves: async (project, moves) => {
      for (const move of moves) {
        await get().applyAllocation({
          from_employee: move.from_employee,
          from_team: move.from_team || 'Pool',
          to_team: move.to_team,
          hours: move.hours,
          project_id: project.id,
          reason: move.reason,
        });
      }
      await get().fetchProjects();
    },

    applyAllocation: async (move) => {
      try {
        const response = await api.applyAllocation(move);
        await Promise.all([get().fetchEmployees(), get().fetchTeams(), get().fetchPoolResources()]);
        toast.success('Allocation applied successfully');
        return response.data;
      } catch (error) {
        toast.error('Failed to apply allocation');
        throw error;
      }
    },

    fetchUtilizationReport: async () => {
      const { setLoadingKey } = get();
      try {
        setLoadingKey('utilization', true);
        const response = await api.getUtilizationReport();
        set({ utilization: response.data });
        return response.data;
      } catch (error) {
        toast.error('Failed to fetch utilization report');
        throw error;
      } finally {
        setLoadingKey('utilization', false);
      }
    },

    fetchSkillsGap: async () => {
      try {
        const response = await api.getSkillsGapAnalysis();
        set({ skillsGap: response.data });
        return response.data;
      } catch (error) {
        toast.error('Failed to fetch skills gap analysis');
        throw error;
      } finally {
        set({ loading: false });
      }
    },

    fetchAllocationsHistory: async () => {
      try {
        const response = await api.getAllocationsHistory();
        set({ allocationsHistory: response.data });
        return response.data;
      } catch (error) {
        console.error('Failed to fetch allocation history', error);
        return [];
      }
    },

    uploadEmployeesCSV: async (file, replace = false) => {
      const { setLoadingKey } = get();
      try {
        setLoadingKey('uploads', true);
        const response = await api.uploadEmployeesCSV(file, replace);
        await get().fetchEmployees();
        await get().fetchTeams();
        return response.data;
      } catch (error) {
        toast.error('Failed to upload employees CSV');
        throw error;
      } finally {
        setLoadingKey('uploads', false);
      }
    },

    uploadProjectsCSV: async (file) => {
      const { setLoadingKey } = get();
      try {
        setLoadingKey('uploads', true);
        const response = await api.uploadProjectsCSV(file);
        await get().fetchProjects();
        return response.data;
      } catch (error) {
        toast.error('Failed to upload projects CSV');
        throw error;
      } finally {
        setLoadingKey('uploads', false);
      }
    },

    uploadClientsCSV: async (file) => {
      const { setLoadingKey } = get();
      try {
        setLoadingKey('uploads', true);
        const response = await api.uploadClientsCSV(file);
        return response.data;
      } catch (error) {
        toast.error('Failed to upload clients CSV');
        throw error;
      } finally {
        setLoadingKey('uploads', false);
      }
    },

    uploadProjectTeamsCSV: async (file) => {
      const { setLoadingKey } = get();
      try {
        setLoadingKey('uploads', true);
        const response = await api.uploadProjectTeamsCSV(file);
        await get().fetchTeams();
        await get().fetchProjects();
        return response.data;
      } catch (error) {
        toast.error('Failed to upload project teams CSV');
        throw error;
      } finally {
        setLoadingKey('uploads', false);
      }
    },

    uploadTasksCSV: async (file) => {
      const { setLoadingKey } = get();
      try {
        setLoadingKey('uploads', true);
        const response = await api.uploadTasksCSV(file);
        await get().fetchTasks();
        return response.data;
      } catch (error) {
        toast.error('Failed to upload tasks CSV');
        throw error;
      } finally {
        setLoadingKey('uploads', false);
      }
    },
  }))
);

export { useStore };
