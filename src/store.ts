import { create } from 'zustand';
import { db, type Workspace, type FileModel, type UserPreference, type AiConfig, type AiProvider, type AiModel, addBlankTemplateFiles, addTodoTemplateFiles, addFirebaseAuthTemplateFiles, addFirestoreTemplateFiles } from './db';

export const PERSONAS = [
  { id: 'ARIA', role: 'UI/UX design, CSS, visual layout' },
  { id: 'CORE', role: 'JavaScript logic, algorithms, debugging' },
  { id: 'BLAZE', role: 'Firebase, backend, database structure' },
  { id: 'DRAFT', role: 'Project planning, architecture decisions' },
  { id: 'DEBUG', role: 'Error diagnosis, bug analysis' }
] as const;

export type PersonaId = typeof PERSONAS[number]['id'];

export interface CustomPersona {
  id: string;
  role: string;
  prompt: string;
}

interface DroideStore {
  activeView: 'chat' | 'editor' | 'preview' | 'workspaces' | 'deploy' | 'settings' | 'ai-config';
  viewHistory: string[];
  isSidebarOpen: boolean;
  activeWorkspaceId: number | null;
  activeFileId: number | null;
  openFileIds: number[];
  files: FileModel[];
  workspaceInfo: Workspace | null;
  consoleErrors: any[];
  
  // Phase 2/3 State
  activePersona: PersonaId | string;
  actionMode: 'chat' | 'build';
  selectedModel: string;
  userPrefs: UserPreference | null;
  customPersonas: CustomPersona[];
  githubToken: string;
  
  aiConfig: AiConfig;
  updateAiConfig: (config: Partial<AiConfig>) => Promise<void>;
  
  setActiveView: (view: 'chat' | 'editor' | 'preview' | 'workspaces' | 'deploy' | 'settings' | 'ai-config') => void;
  goBack: () => boolean;
  setIsSidebarOpen: (isOpen: boolean) => void;
  loadWorkspace: (id: number) => Promise<void>;
  setActiveFile: (id: number | null) => void;
  updateFileContent: (id: number, newContent: string) => Promise<void>;
  createFile: (name: string, content?: string) => Promise<void>;
  closeFile: (id: number) => void;
  renameFile: (id: number, newName: string) => Promise<void>;
  deleteFile: (id: number) => Promise<void>;
  addConsoleError: (err: any) => void;
  clearConsoleErrors: () => void;

  setPersona: (persona: PersonaId | string) => void;
  setActionMode: (mode: 'chat' | 'build') => void;
  setSelectedModel: (model: string) => void;
  setGithubToken: (token: string) => void;
  addCustomPersona: (persona: CustomPersona) => void;
  loadPrefs: () => Promise<void>;
}

export const useStore = create<DroideStore>((set, get) => ({
  activeView: 'editor',
  viewHistory: ['editor'],
  isSidebarOpen: false,
  activeWorkspaceId: null,
  activeFileId: null,
  openFileIds: [],
  files: [],
  workspaceInfo: null,
  consoleErrors: [],
  
  activePersona: 'CORE',
  actionMode: 'chat',
  selectedModel: 'gemini-3.5-flash',
  userPrefs: null,
  customPersonas: [],
  githubToken: '',
  aiConfig: {
    providers: [
      { id: 'default', name: 'GEMINI', baseUrl: 'https://generativelanguage.googleapis.com/v1', apiKey: '' }
    ],
    models: [
      { id: 'gemini-3.5-flash', modelId: 'gemini-3.5-flash', name: 'gemini-3.5-flash', providerId: 'default', contentFilter: 'Off (Standard)' }
    ],
    temperature: 1.0,
    topP: 1.0
  },

  setActiveView: (view) => set(state => {
    if (state.activeView === view) return {};
    const newHistory = [...state.viewHistory.slice(-10), view];
    if (state.activeWorkspaceId) {
      db.workspaces.update(state.activeWorkspaceId, { activeView: view });
    }
    return {
      activeView: view,
      viewHistory: newHistory,
      workspaceInfo: state.workspaceInfo ? { ...state.workspaceInfo, activeView: view } : null
    };
  }),

  goBack: () => {
    const state = get();
    if (state.isSidebarOpen) {
      set({ isSidebarOpen: false });
      return true;
    }
    const history = state.viewHistory;
    if (history.length > 1) {
      const newHistory = history.slice(0, -1);
      const previousView = newHistory[newHistory.length - 1] as any;
      if (state.activeWorkspaceId) {
        db.workspaces.update(state.activeWorkspaceId, { activeView: previousView });
      }
      set({
        activeView: previousView,
        viewHistory: newHistory,
        workspaceInfo: state.workspaceInfo ? { ...state.workspaceInfo, activeView: previousView } : null
      });
      return true;
    }
    return false;
  },

  setIsSidebarOpen: (isOpen) => set({ isSidebarOpen: isOpen }),
  
  loadWorkspace: async (id) => {
    const ws = await db.workspaces.get(id);
    let files = await db.files.where('workspaceId').equals(id).toArray();
    
    if (files.length === 0 && ws) {
      if (ws.projectType === 'todo') {
        await addTodoTemplateFiles(id);
      } else if (ws.projectType === 'firebase_auth') {
        await addFirebaseAuthTemplateFiles(id);
      } else if (ws.projectType === 'firestore') {
        await addFirestoreTemplateFiles(id);
      } else {
        await addBlankTemplateFiles(id);
      }
      files = await db.files.where('workspaceId').equals(id).toArray();
    }
    
    const defaultAiConfig = {
      providers: [
        { id: 'default', name: 'GEMINI', baseUrl: 'https://generativelanguage.googleapis.com/v1', apiKey: '' }
      ],
      models: [
        { id: 'gemini-3.5-flash', modelId: 'gemini-3.5-flash', name: 'gemini-3.5-flash', providerId: 'default', contentFilter: 'Off (Standard)' }
      ],
      temperature: 1.0,
      topP: 1.0
    };

    const currentWorkspaceAiConfig = ws?.aiConfig || defaultAiConfig;
    const targetModel = ws?.selectedModel || 'gemini-3.5-flash';
    const finalSelectedModel = currentWorkspaceAiConfig.models.some((m: any) => m.id === targetModel)
      ? targetModel
      : (currentWorkspaceAiConfig.models[0]?.id || 'gemini-3.5-flash');

    const targetView = (ws?.activeView && ws.activeView !== 'settings') ? ws.activeView : 'editor';

    set({
      activeWorkspaceId: id,
      workspaceInfo: ws || null,
      files,
      openFileIds: ws?.openFileIds || files.map(f => f.id!),
      activeFileId: ws?.activeFileId !== undefined ? ws.activeFileId : (files.length > 0 ? files[0].id : null),
      activeView: targetView,
      viewHistory: [targetView],
      activePersona: ws?.activePersona || 'ARIA',
      actionMode: ws?.actionMode || 'chat',
      selectedModel: finalSelectedModel,
      aiConfig: currentWorkspaceAiConfig,
      customPersonas: ws?.customPersonas || []
    });
  },
  
  setActiveFile: (id) => set(state => {
    const newOpenFiles = (id !== null && !state.openFileIds.includes(id)) 
      ? [...state.openFileIds, id] 
      : state.openFileIds;
    if (state.activeWorkspaceId) {
      db.workspaces.update(state.activeWorkspaceId, { activeFileId: id, openFileIds: newOpenFiles });
    }
    return { 
      activeFileId: id,
      openFileIds: newOpenFiles,
      workspaceInfo: state.workspaceInfo ? { ...state.workspaceInfo, activeFileId: id, openFileIds: newOpenFiles } : null
    };
  }),
  
  updateFileContent: async (id, newContent) => {
    await db.files.update(id, { content: newContent, lastModified: Date.now() });
    set((state) => ({
      files: state.files.map(f => f.id === id ? { ...f, content: newContent } : f)
    }));
  },

  createFile: async (name, content = '') => {
    const { activeWorkspaceId } = get();
    if (!activeWorkspaceId) return;
    const id = await db.files.add({
      workspaceId: activeWorkspaceId,
      name,
      content,
      lastModified: Date.now(),
    });
    const newFiles = await db.files.where('workspaceId').equals(activeWorkspaceId).toArray();
    set(state => {
      const newOpenFiles = [...state.openFileIds, id as number];
      db.workspaces.update(activeWorkspaceId, { openFileIds: newOpenFiles, activeFileId: id as number });
      return { 
        files: newFiles, 
        activeFileId: id as number,
        openFileIds: newOpenFiles
      };
    });
  },

  closeFile: (id) => set(state => {
    const newOpenFiles = state.openFileIds.filter(fId => fId !== id);
    let newActiveId = state.activeFileId;
    if (newActiveId === id) {
      newActiveId = newOpenFiles.length > 0 ? newOpenFiles[newOpenFiles.length - 1] : null;
    }
    if (state.activeWorkspaceId) {
      db.workspaces.update(state.activeWorkspaceId, { openFileIds: newOpenFiles, activeFileId: newActiveId });
    }
    return {
      openFileIds: newOpenFiles,
      activeFileId: newActiveId
    };
  }),

  renameFile: async (id, newName) => {
    const { activeWorkspaceId } = get();
    if (!activeWorkspaceId) return;
    await db.files.update(id, { name: newName, lastModified: Date.now() });
    const newFiles = await db.files.where('workspaceId').equals(activeWorkspaceId).toArray();
    set({ files: newFiles });
  },

  deleteFile: async (id) => {
    const { activeWorkspaceId } = get();
    if (!activeWorkspaceId) return;
    await db.files.delete(id);
    const newFiles = await db.files.where('workspaceId').equals(activeWorkspaceId).toArray();
    set(state => {
      const newOpenFiles = state.openFileIds.filter(fId => fId !== id);
      const newActiveId = state.activeFileId === id ? (newOpenFiles[0] || null) : state.activeFileId;
      db.workspaces.update(activeWorkspaceId, { openFileIds: newOpenFiles, activeFileId: newActiveId });
      return {
        files: newFiles,
        openFileIds: newOpenFiles,
        activeFileId: newActiveId
      };
    });
  },
  
  addConsoleError: (err) => set((state) => ({ consoleErrors: [...state.consoleErrors, err] })),
  clearConsoleErrors: () => set({ consoleErrors: [] }),

  setPersona: (persona) => set(state => {
    if (state.activeWorkspaceId) {
      db.workspaces.update(state.activeWorkspaceId, { activePersona: persona as string });
    }
    return { 
      activePersona: persona,
      workspaceInfo: state.workspaceInfo ? { ...state.workspaceInfo, activePersona: persona as string } : null
    };
  }),
  setActionMode: (mode) => set(state => {
    if (state.activeWorkspaceId) {
      db.workspaces.update(state.activeWorkspaceId, { actionMode: mode });
    }
    return { 
      actionMode: mode,
      workspaceInfo: state.workspaceInfo ? { ...state.workspaceInfo, actionMode: mode } : null
    };
  }),
  setSelectedModel: (model) => set(state => {
    if (state.activeWorkspaceId) {
      db.workspaces.update(state.activeWorkspaceId, { selectedModel: model });
    }
    return { 
      selectedModel: model,
      workspaceInfo: state.workspaceInfo ? { ...state.workspaceInfo, selectedModel: model } : null
    };
  }),
  setGithubToken: (token) => set({ githubToken: token }),
  addCustomPersona: (persona) => set((state) => {
    const newPersonas = [...state.customPersonas, persona];
    if (state.activeWorkspaceId) {
      db.workspaces.update(state.activeWorkspaceId, { customPersonas: newPersonas });
    }
    return { 
      customPersonas: newPersonas,
      workspaceInfo: state.workspaceInfo ? { ...state.workspaceInfo, customPersonas: newPersonas } : null
    };
  }),
  
  loadPrefs: async () => {
    let prefs = await db.userPreferences.get(1);
    if (!prefs) {
      const id = await db.userPreferences.add({ preferences: [] });
      prefs = await db.userPreferences.get(id);
    }
    set({ 
      userPrefs: prefs,
      aiConfig: prefs?.aiConfig || get().aiConfig
    });
  },

  updateAiConfig: async (config) => {
    const state = get();
    const newConfig = { ...state.aiConfig, ...config };
    set({ aiConfig: newConfig });
    if (state.activeWorkspaceId) {
      await db.workspaces.update(state.activeWorkspaceId, { aiConfig: newConfig });
      set(s => ({
        workspaceInfo: s.workspaceInfo ? { ...s.workspaceInfo, aiConfig: newConfig } : null
      }));
    }
    await db.userPreferences.update(1, { aiConfig: newConfig });
  }
}));
