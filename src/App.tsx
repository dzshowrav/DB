import { useEffect, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import JSZip from 'jszip';
import { useStore } from './store';
import { initDefaultWorkspace, db, createWorkspace, deleteWorkspace, duplicateWorkspace, TEMPLATES } from './db';
import { EditorPanel } from './components/EditorPanel';
import { ChatPanel } from './components/ChatPanel';
import { GithubDeployPanel } from './components/GithubDeployPanel';
import { SettingsPanel } from './components/SettingsPanel';
import { AiConfigPanel } from './components/AiConfigPanel';
import { StartingHomepage } from './components/StartingHomepage';
import { SandboxPreviewPanel } from './components/SandboxPreviewPanel';
import { BrandLogo } from './components/BrandLogo';
import { 
  MessageSquare,
  Code2, 
  Play, 
  FolderKanban, 
  UploadCloud, 
  Settings as SettingsIcon, 
  Menu, 
  X, 
  Zap, 
  Plus, 
  Search, 
  Edit3, 
  Trash, 
  Copy,
  Database, 
  Sparkles, 
  Check, 
  Clock, 
  Terminal, 
  Server, 
  Globe,
  Bot,
  Download,
  MoreVertical,
  Folder
} from 'lucide-react';

export default function App() {
  const [isPreviewSplit, setIsPreviewSplit] = useState(false);
  const { 
    loadWorkspace, 
    activeWorkspaceId, 
    activeView, 
    setActiveView, 
    consoleErrors, 
    loadPrefs, 
    isSidebarOpen, 
    setIsSidebarOpen, 
    goBack,
    files,
    activeFileId,
    setActiveFile,
    createFile,
    deleteFile,
    renameFile,
    activePersona,
    setPersona,
    actionMode,
    setActionMode,
    selectedModel,
    setSelectedModel,
    aiConfig,
    updateAiConfig,
    clearConsoleErrors
  } = useStore();

  // Local state for VS Code double layer sidebar
  const [activeTab, setActiveTab] = useState<'chat' | 'editor' | 'preview' | 'workspaces' | 'deploy' | 'settings' | 'ai-config'>('chat');
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [projectSearch, setProjectSearch] = useState('');
  const [fileFilterSearch, setFileFilterSearch] = useState('');
  
  // Create / Edit projects inside double drawer
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');
  const [newProjectTemplate, setNewProjectTemplate] = useState('blank');
  const [editingProjectId, setEditingProjectId] = useState<number | null>(null);
  const [editingProjectName, setNewEditingProjectName] = useState('');
  const [editingProjectDesc, setEditingProjectDesc] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  // File additions inside double drawer
  const [isAddingFilePath, setIsAddingFilePath] = useState(false);
  const [newFilePathName, setNewFilePathName] = useState('');
  const [editingInlineFileId, setEditingInlineFileId] = useState<number | null>(null);
  const [editingInlineFileName, setEditingInlineFileName] = useState('');
  const [fileToDeleteId, setFileToDeleteId] = useState<number | null>(null);
  const [activeDropdownFileId, setActiveDropdownFileId] = useState<number | null>(null);

  // Advanced File Manager features in Sidebar
  const [fileSubTab, setFileSubTab] = useState<'files' | 'search' | 'templates' | 'io'>('files');
  const [contentSearchQuery, setContentSearchQuery] = useState('');
  const [contentReplaceQuery, setContentReplaceQuery] = useState('');
  const [isRegexSearch, setIsRegexSearch] = useState(false);
  const [isCaseSensitive, setIsCaseSensitive] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleExportAllFiles = async () => {
    const workspaceName = workspaces.find(w => w.id === activeWorkspaceId)?.name || 'Project';
    const backupData = {
      workspaceName,
      exportedAt: new Date().toISOString(),
      files: files.map(f => ({ name: f.name, content: f.content }))
    };

    try {
      const zip = new JSZip();

      // 1. Add all code files
      files.forEach(f => {
        zip.file(f.name, f.content);
      });

      // 2. Add full project migration JSON file
      zip.file('project_migration.json', JSON.stringify(backupData, null, 2));

      // 3. Add a detailed README.md file
      const readmeContent = `# ${workspaceName}

This archive contains the full exported source code and migration data for the project "${workspaceName}" from DROIDE BASIC.

## Archive Contents
- \`project_migration.json\`: The detailed JSON backup format. You can use this file to restore the entire project state back into DROIDE BASIC workspace exactly as it was.
- Source code files: All the raw source code files (HTML, CSS, JS, etc.) from the workspace.

## How to use
- **To restore in DROIDE BASIC**: Open the IDE, navigate to the File Explorer, switch to the "I/O DATA" tab, and drag-and-drop the \`project_migration.json\` file into the prompt to fully recover the project workspace.
- **To execute locally**: Extract the contents, open the folder in any standard code editor (like VS Code), and simply run the HTML files in a browser to test the local deployment.

*Export generated at: ${new Date().toISOString()}*
`;
      zip.file('README.md', readmeContent);

      // Generate the ZIP file
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${workspaceName.toLowerCase().replace(/\s+/g, '_')}_export.zip`;
      a.click();
      URL.revokeObjectURL(url);
      
      showNotice('Full project successfully exported as ZIP!');
    } catch (err) {
      console.error("Export failed:", err);
      showNotice('Failed to export ZIP archive.');
    }
  };

  const importFilesList = async (filesList: File[]) => {
    let successCount = 0;
    for (const file of filesList) {
      try {
        const text = await file.text();
        await createFile(file.name, text);
        successCount++;
      } catch (err) {
        console.error('Failed to parse file: ', err);
      }
    }
    showNotice(`Successfully imported ${successCount} files!`);
    setFileSubTab('files');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFiles = e.target.files;
    if (!uploadedFiles) return;
    importFilesList(Array.from(uploadedFiles));
  };

  const handleDownloadFile = (name: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getContentSearchResults = () => {
    if (!contentSearchQuery) return [];
    const results: { fileId: number; name: string; matches: { lineIndex: number; text: string; start: number; end: number }[] }[] = [];

    files.forEach(file => {
      const fileMatches: { lineIndex: number; text: string; start: number; end: number }[] = [];
      const lines = file.content.split('\n');

      lines.forEach((line, index) => {
        let isMatch = false;
        let matchStartIndex = -1;
        let matchLen = contentSearchQuery.length;

        if (isRegexSearch) {
          try {
            const flags = isCaseSensitive ? 'g' : 'gi';
            const regex = new RegExp(contentSearchQuery, flags);
            const match = regex.exec(line);
            if (match) {
              isMatch = true;
              matchStartIndex = match.index;
              matchLen = match[0].length;
            }
          } catch(e) {
            // Invalid regex, skip gracefully
          }
        } else {
          const query = isCaseSensitive ? contentSearchQuery : contentSearchQuery.toLowerCase();
          const target = isCaseSensitive ? line : line.toLowerCase();
          const foundIndex = target.indexOf(query);
          if (foundIndex !== -1) {
            isMatch = true;
            matchStartIndex = foundIndex;
          }
        }

        if (isMatch) {
          fileMatches.push({
            lineIndex: index + 1,
            text: line,
            start: matchStartIndex,
            end: matchStartIndex + matchLen
          });
        }
      });

      if (fileMatches.length > 0) {
        results.push({
          fileId: file.id!,
          name: file.name,
          matches: fileMatches
        });
      }
    });

    return results;
  };

  const handleGlobalReplace = async () => {
    if (!contentSearchQuery) return;
    let totalReplacementsCount = 0;
    
    for (const file of files) {
      let content = file.content;
      let hasChanged = false;

      if (isRegexSearch) {
        try {
          const flags = isCaseSensitive ? 'g' : 'gi';
          const regex = new RegExp(contentSearchQuery, flags);
          if (regex.test(content)) {
            content = content.replace(regex, contentReplaceQuery);
            hasChanged = true;
            totalReplacementsCount++;
          }
        } catch(e) {
          showNotice('Error running RegExp replace: ' + (e as Error).message);
          return;
        }
      } else {
        const query = contentSearchQuery;
        const replaceWith = contentReplaceQuery;
        if (content.includes(query)) {
          content = content.split(query).join(replaceWith);
          hasChanged = true;
          totalReplacementsCount++;
        }
      }

      if (hasChanged && file.id) {
        await useStore.getState().updateFileContent(file.id, content);
      }
    }

    showNotice(`Replaced matches across ${totalReplacementsCount} files!`);
    setContentSearchQuery('');
    setContentReplaceQuery('');
  };

  // Status notification state
  const [noticeMessage, setNoticeMessage] = useState('');

  // Auto-sync active view to active tab
  useEffect(() => {
    setActiveTab(activeView);
  }, [activeView]);

  useEffect(() => {
    if (!isSidebarOpen && activeView !== 'settings') {
      setActiveTab(activeView);
    }
  }, [isSidebarOpen, activeView]);

  useEffect(() => {
    const init = async () => {
      await loadPrefs();
      const list = await db.workspaces.orderBy('lastModified').reverse().toArray();
      setWorkspaces(list);
      const id = await initDefaultWorkspace();
      if (id) {
        await loadWorkspace(id);
      } else {
        setActiveTab('workspaces');
        setIsSidebarOpen(true);
      }
      setIsInitialLoading(false);
    };
    init();
    
    // Hardware back button support for Android
    let backSub: any;
    if (CapacitorApp && CapacitorApp.addListener) {
      CapacitorApp.addListener('backButton', () => {
        const wentBack = useStore.getState().goBack();
        if (!wentBack) {
          CapacitorApp.exitApp();
        }
      }).then(listener => { backSub = listener; });
    }

    return () => {
      if (backSub) backSub.remove();
    };
  }, [loadWorkspace, loadPrefs]);

  // Load projects list when sidebar opens
  const loadWorkspacesList = async () => {
    const list = await db.workspaces.orderBy('lastModified').reverse().toArray();
    setWorkspaces(list);
  };

  useEffect(() => {
    if (isSidebarOpen) {
      loadWorkspacesList();
    }
  }, [isSidebarOpen, activeWorkspaceId]);

  // Close active file actions dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[id^="file-actions-btn-"]') && !target.closest('#md3-bottom-sheet')) {
        setActiveDropdownFileId(null);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => {
      document.removeEventListener('click', handleOutsideClick);
    };
  }, []);

  // Inline project creator
  const handleCreateProject = async () => {
    if (!newProjectName) return;
    const id = await createWorkspace(newProjectName, newProjectDesc || 'A customized project workspace', newProjectTemplate);
    setNewProjectName('');
    setNewProjectDesc('');
    setNewProjectTemplate('blank');
    setIsCreatingProject(false);
    await loadWorkspace(id);
    await loadWorkspacesList();
    setActiveView('chat');
    showNotice('Project created!');
  };

  const handleSaveProjectDetails = async (id: number) => {
    if (!editingProjectName) return;
    await db.workspaces.update(id, { name: editingProjectName, description: editingProjectDesc });
    setEditingProjectId(null);
    await loadWorkspacesList();
    showNotice('Project details saved!');
  };

  const handleDeleteProject = async (id: number) => {
    await deleteWorkspace(id);
    setDeleteConfirmId(null);
    if (activeWorkspaceId === id) {
      const first = await db.workspaces.orderBy('id').first();
      if (first) {
        await loadWorkspace(first.id!);
      } else {
        useStore.setState({ activeWorkspaceId: null, workspaceInfo: null, files: [], openFileIds: [], activeFileId: null });
        setActiveTab('workspaces');
        setIsSidebarOpen(true);
      }
    }
    await loadWorkspacesList();
    showNotice('Project deleted!');
  };

  const handleDuplicateProject = async (id: number) => {
    try {
      const newId = await duplicateWorkspace(id);
      await loadWorkspacesList();
      showNotice('Project duplicated successfully!');
    } catch (err: any) {
      showNotice(`Duplication error: ${err.message || err}`);
    }
  };

  // Inline dynamic file creator
  const handleCreateFileInline = async () => {
    if (!newFilePathName) return;
    await createFile(newFilePathName);
    setNewFilePathName('');
    setIsAddingFilePath(false);
    showNotice('File added!');
  };

  const handleRenameFileInline = async (id: number) => {
    if (!editingInlineFileName) return;
    await renameFile(id, editingInlineFileName);
    setEditingInlineFileId(null);
  };

  const showNotice = (msg: string) => {
    setNoticeMessage(msg);
    setTimeout(() => setNoticeMessage(''), 3000);
  };

  if (isInitialLoading) {
    return <div className="h-screen w-screen flex items-center justify-center bg-[#15171a] text-gray-400 font-mono text-sm">Initializing Workspaces...</div>;
  }

  if (workspaces.length === 0) {
    return (
      <StartingHomepage 
        onProjectCreated={async (id) => {
          await loadWorkspace(id);
          await loadWorkspacesList();
          setActiveView('editor');
          setIsSidebarOpen(false);
        }} 
        loadWorkspacesList={loadWorkspacesList} 
      />
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-[#15171a] overflow-hidden font-sans text-gray-200 relative pt-safe pb-safe pl-safe pr-safe">
      
      {/* Top App Bar */}
      {activeView !== 'preview' && (
        <div className="h-14 flex items-center justify-between bg-[#15171a] border-b border-[#25282f] px-4 shrink-0 z-20">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsSidebarOpen(true)} 
              className="p-1.5 -ml-1.5 text-gray-400 hover:text-white rounded-full hover:bg-gray-800 transition relative animate-pulse-subtle"
              title="Open Double Layer Sidebar"
            >
              <Menu size={22} />
            </button>
            <div className="flex items-center gap-2 select-none">
              <BrandLogo size={22} />
              <span className="font-bold text-gray-100 tracking-wide text-xs sm:text-sm uppercase font-mono">DROID BASIC</span>
              <span className="text-[#d08970]/40 text-xs font-light mx-1">|</span>
              <span className="text-gray-400 font-medium text-xs sm:text-sm">
                {activeView === 'chat' && 'AI Copilot'}
                {activeView === 'editor' && 'Source Code Editor'}
                {activeView === 'settings' && 'App Settings'}
                {activeView === 'ai-config' && 'Model Hyperparameters'}
              </span>
            </div>
          </div>
          {workspaces.length > 0 && consoleErrors.length > 0 && (
             <div className="flex items-center gap-1.5 text-red-400 text-[11px] font-bold bg-red-500/10 px-2.5 py-1 rounded-full border border-red-500/15">
               <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse"></span>
               {consoleErrors.length} Diagnostic {consoleErrors.length > 1 ? 'Errors' : 'Error'}
             </div>
          )}
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden relative flex flex-col h-full w-full">
        <div className={`absolute inset-0 transition-opacity duration-200 will-change-[opacity] ${activeView === 'chat' ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'}`}>
           <ChatPanel />
        </div>
        
        {/* Split View Container for Editor & Preview */}
        <div className={`absolute inset-0 flex flex-col transition-all duration-200 ${activeView === 'editor' || activeView === 'preview' ? 'z-10' : 'z-0 pointer-events-none opacity-0'}`}>
           {/* Editor Section */}
           <div className={`w-full overflow-hidden transition-all duration-300 ${activeView === 'editor' ? (isPreviewSplit ? 'h-1/2' : 'h-full') : (activeView === 'preview' && isPreviewSplit ? 'h-1/2' : 'h-0')}`}>
             <EditorPanel />
           </div>
           
           {/* Divider */}
           {(activeView === 'editor' || activeView === 'preview') && isPreviewSplit && (
             <div className="h-1 bg-[#25282f] shrink-0 border-y border-[#333742]" />
           )}

           {/* Preview Section */}
           <div className={`w-full overflow-hidden transition-all duration-300 bg-[#121417] ${activeView === 'preview' ? (isPreviewSplit ? 'h-1/2' : 'h-full') : (activeView === 'editor' && isPreviewSplit ? 'h-1/2' : 'h-0')}`}>
             <SandboxPreviewPanel 
               files={files} 
               onClose={() => {
                 setIsPreviewSplit(false);
                 setActiveView('editor');
               }} 
               isFullscreen={!isPreviewSplit} 
               onToggleFullscreen={() => {
                 setIsPreviewSplit(!isPreviewSplit);
                 if (activeView !== 'preview' && activeView !== 'editor') {
                   setActiveView('preview');
                 }
               }} 
             />
           </div>
        </div>
      </div>

      {/* Sidebar Overlay (Backdrop click closes drawer) */}
      {isSidebarOpen && (
        <div 
          className="absolute inset-0 bg-black/60 z-40 transition-opacity duration-250 animate-fade-in" 
          onClick={() => setIsSidebarOpen(false)} 
        />
      )}

      {/* VS CODE STYLE DOUBLE-LAYER SIDEBAR DRAWER PANEL */}
      <div className={`absolute left-0 top-0 bottom-0 w-[326px] bg-[#1a1c20] z-50 flex shadow-[8px_0_30px_rgba(0,0,0,0.5)] transition-transform duration-300 ease-in-out border-r border-[#25282f] ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        
        {/* FIRST LAYER: Vertical Slim Activity Bar */}
        <div className="w-[66px] bg-[#121417] border-r border-[#25282f] flex flex-col justify-between items-center py-4 shrink-0 h-full select-none">
          {/* Top Activity items */}
          <div className="flex flex-col gap-4.5 w-full items-center">
            {/* Visual Identity Logo */}
            <div className="w-9 h-9 rounded-xl bg-[#1c1e22] flex items-center justify-center shadow-md border border-[#252830] mb-3">
              <BrandLogo size={24} />
            </div>

            {[
              { id: 'workspaces', icon: <FolderKanban size={20} />, label: 'Projects' },
              { id: 'chat', icon: <MessageSquare size={20} />, label: 'AI Chat' },
              { id: 'editor', icon: <Code2 size={20} />, label: 'Editor' },
              { id: 'preview', icon: <Play size={20} />, label: 'Preview' },
              { id: 'deploy', icon: <UploadCloud size={20} />, label: 'Deploy' },
              { id: 'ai-config', icon: <Zap size={20} />, label: 'AI Config' }
            ].filter(item => {
              if (workspaces.length === 0) {
                return item.id === 'workspaces';
              }
              return true;
            }).map(item => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id as any);
                    if (item.id === 'workspaces' || item.id === 'deploy' || item.id === 'ai-config') {
                      if (activeView === 'workspaces' || activeView === 'deploy' || activeView === 'ai-config') {
                        setActiveView('editor');
                      }
                      setIsSidebarOpen(true);
                    } else {
                      setActiveView(item.id as any);
                    }
                    if (window.innerWidth < 640 && item.id !== 'editor' && item.id !== 'workspaces' && item.id !== 'deploy' && item.id !== 'ai-config') {
                      // auto close on simple views if mobile
                    }
                  }}
                  className={`relative w-12 h-12 rounded-xl flex items-center justify-center transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-[#1e2530] text-blue-400 font-semibold shadow-inner border border-blue-500/10'
                      : 'text-gray-400 hover:text-white hover:bg-[#181a1e]'
                  }`}
                  title={item.label}
                >
                  {/* Left indicator strip */}
                  {isActive && (
                    <div className="absolute left-0 top-3 bottom-3 w-1 bg-blue-500 rounded-r-full shadow-sm shadow-blue-400/50" />
                  )}
                  {item.icon}
                </button>
              );
            })}
          </div>

          {/* Bottom Settings item */}
          {workspaces.length > 0 && (
            <div className="w-full flex flex-col items-center gap-4">
              <button
                onClick={() => {
                  setActiveTab('settings');
                  setIsSidebarOpen(true);
                }}
                className={`relative w-12 h-12 rounded-xl flex items-center justify-center transition-all duration-200 cursor-pointer ${
                  activeTab === 'settings' && isSidebarOpen
                    ? 'bg-[#1e2530] text-blue-400 shadow-inner border border-blue-500/10'
                    : 'text-gray-400 hover:text-white hover:bg-[#181a1e]'
                }`}
                title="App Settings"
              >
                {activeTab === 'settings' && isSidebarOpen && (
                  <div className="absolute left-0 top-3 bottom-3 w-1 bg-blue-500 rounded-r-full" />
                )}
                <SettingsIcon size={20} />
              </button>
            </div>
          )}
        </div>

        {/* SECOND LAYER: Auxiliary Details Drawer Panel */}
        <div className="flex-1 bg-[#1a1c20] flex flex-col h-full overflow-hidden">
          {/* Header */}
          <div className="h-14 px-4.5 border-b border-[#25282f] bg-[#121417] flex items-center justify-between shrink-0">
            <span className="font-bold text-gray-300 text-[10.5px] tracking-wider uppercase font-mono">
              {activeTab === 'workspaces' && 'EXPLORERS: PROJECTS'}
              {activeTab === 'chat' && 'AI ASSISTANT INFO'}
              {activeTab === 'editor' && 'EXPLORER: FILES'}
              {activeTab === 'preview' && 'PREVIEW STATUS'}
              {activeTab === 'deploy' && 'DEPLOYMENTS'}
              {activeTab === 'ai-config' && 'AI PARAMETERS'}
              {activeTab === 'settings' && 'SYSTEM SETTINGS'}
            </span>
            <button
              onClick={() => setIsSidebarOpen(false)}
              className="p-1.5 -mr-1.5 text-gray-400 hover:text-white rounded-full hover:bg-gray-800 transition"
              title="Minimize drawer"
            >
              <X size={15} />
            </button>
          </div>

          {/* Dynamic Details Area */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4">
            
            {/* Inline Notification Banner */}
            {noticeMessage && (
              <div className="p-2 py-2.5 bg-blue-500/15 border border-blue-500/20 text-blue-400 text-[11px] rounded-lg shadow-sm flex items-center justify-between animate-fade-in shrink-0">
                <span className="font-medium tracking-wide">● {noticeMessage}</span>
                <X size={12} className="cursor-pointer" onClick={() => setNoticeMessage('')} />
              </div>
            )}

            {/* TAB: PROJECTS EXPLORER */}
            {activeTab === 'workspaces' && (
              <div className="space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-gray-400 font-mono tracking-wider uppercase">Workspace Projects</span>
                  {!isCreatingProject && (
                    <button
                      onClick={() => {
                        setIsCreatingProject(true);
                        setNewProjectName('');
                        setNewProjectDesc('');
                        setNewProjectTemplate('blank');
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1 bg-[#25282f] hover:bg-[#2d3139] hover:text-white text-gray-300 rounded-lg transition border border-[#2d3139] font-semibold text-[10px]"
                    >
                      <Plus size={12} />
                      <span>New</span>
                    </button>
                  )}
                </div>

                {/* Expanded Project Creation Form */}
                {isCreatingProject && (
                  <div className="bg-[#181a1e] border border-blue-500/25 rounded-xl p-3.5 space-y-3 animate-fade-in shadow-xl">
                    <div className="flex justify-between items-center pb-1 border-b border-[#25282f]">
                      <span className="font-bold text-gray-300 text-[11px]">Create New Project</span>
                      <X size={14} className="cursor-pointer text-gray-500 hover:text-gray-300" onClick={() => setIsCreatingProject(false)} />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Project Name</label>
                      <input
                        type="text"
                        className="w-full bg-[#121417] border border-[#25282f] focus:border-blue-500/60 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none placeholder-gray-600 transition"
                        value={newProjectName}
                        onChange={e => setNewProjectName(e.target.value)}
                        placeholder="e.g. My Awesome App"
                        autoFocus
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Description</label>
                      <textarea
                        rows={2}
                        className="w-full bg-[#121417] border border-[#25282f] focus:border-blue-500/60 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none placeholder-gray-600 transition resize-none"
                        value={newProjectDesc}
                        onChange={e => setNewProjectDesc(e.target.value)}
                        placeholder="Brief summary..."
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Choose Template</label>
                      <div className="space-y-1 max-h-[140px] overflow-y-auto pr-1">
                        {Object.entries(TEMPLATES).map(([key, val]) => (
                          <div
                            key={key}
                            onClick={() => setNewProjectTemplate(val)}
                            className={`p-2 rounded-lg border text-left cursor-pointer transition ${
                              newProjectTemplate === val
                                ? 'bg-blue-950/20 border-blue-500/50 text-blue-300'
                                : 'bg-[#121417]/50 border-transparent hover:border-[#25282f] text-gray-400 hover:text-gray-300'
                            }`}
                          >
                            <div className="font-semibold text-[10.5px] uppercase tracking-wide">{key.replace('_', ' ')}</div>
                            <div className="text-[9.5px] text-gray-500 mt-0.5">Start with {val} preset</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex gap-2 pt-2 justify-end border-t border-[#25282f]">
                      <button
                        onClick={() => setIsCreatingProject(false)}
                        className="px-2.5 py-1.5 text-[10px] font-semibold bg-transparent hover:bg-[#25282f] text-gray-400 rounded-lg"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleCreateProject}
                        className="px-3.5 py-1.5 text-[10px] font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-md hover:shadow-blue-900/30 transition duration-150"
                      >
                        Create Project
                      </button>
                    </div>
                  </div>
                )}

                {/* Search */}
                <div className="bg-[#121417] rounded-xl border border-[#25282f] flex items-center px-2.5 py-1.5 text-gray-400">
                  <Search size={14} className="mr-1.5 text-gray-500" />
                  <input
                    type="text"
                    placeholder="Search workspaces..."
                    className="bg-transparent border-none outline-none w-full text-[11px] text-gray-200 placeholder-gray-600"
                    value={projectSearch}
                    onChange={e => setProjectSearch(e.target.value)}
                  />
                </div>

                {/* Vertical Workspace Elements list */}
                <div className="space-y-2 overflow-y-auto max-h-[calc(100vh-220px)] pr-0.5">
                  {workspaces
                    .filter(ws => 
                      ws.name.toLowerCase().includes(projectSearch.toLowerCase()) ||
                      (ws.description && ws.description.toLowerCase().includes(projectSearch.toLowerCase()))
                    )
                    .map(ws => {
                      const isActive = ws.id === activeWorkspaceId;
                      return (
                        <div
                          key={ws.id}
                          onClick={async () => {
                            if (editingProjectId !== ws.id) {
                              await loadWorkspace(ws.id);
                              setActiveView('chat');
                            }
                          }}
                          className={`p-3 rounded-xl border cursor-pointer group relative transition duration-150 ${
                            isActive
                              ? 'bg-gradient-to-br from-[#1e2736]/50 to-[#121417]/90 border-blue-500/40 text-blue-300'
                              : 'bg-[#181a1e]/80 border-transparent hover:border-[#25282f] text-gray-400 hover:text-white'
                          }`}
                        >
                          {editingProjectId === ws.id ? (
                            <div className="space-y-2" onClick={e => e.stopPropagation()}>
                              <div className="space-y-1">
                                <label className="text-[9px] uppercase font-bold text-gray-500">Project Name</label>
                                <input
                                  type="text"
                                  className="w-full bg-[#121417] border border-blue-500/40 rounded px-2 py-1 text-[11px] text-white outline-none"
                                  value={editingProjectName}
                                  onChange={e => setNewEditingProjectName(e.target.value)}
                                  autoFocus
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[9px] uppercase font-bold text-gray-500">Description</label>
                                <textarea
                                  rows={2}
                                  className="w-full bg-[#121417] border border-[#25282f] rounded px-2 py-1 text-[11px] text-white outline-none resize-none"
                                  value={editingProjectDesc}
                                  onChange={e => setEditingProjectDesc(e.target.value)}
                                />
                              </div>
                              <div className="flex gap-1.5 justify-end">
                                <button
                                  onClick={() => setEditingProjectId(null)}
                                  className="p-1 px-2 text-[10px] hover:bg-gray-800 text-gray-400 rounded"
                                >
                                  Cancel
                                </button>
                                <button
                                  onClick={() => handleSaveProjectDetails(ws.id)}
                                  className="p-1 px-2 text-[10px] bg-blue-600 text-white font-semibold rounded"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <div className="flex items-center gap-1.5 font-semibold truncate pr-2 max-w-[150px]">
                                  <Folder size={12} className={isActive ? 'text-blue-400' : 'text-gray-500'} />
                                  <span className="truncate">{ws.name}</span>
                                </div>
                                {isActive && (
                                  <div className="flex items-center gap-1 text-[9px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded bg-[#10141b] font-semibold border border-emerald-500/15 shrink-0 scale-90">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                                    active
                                  </div>
                                )}
                              </div>
                              <p className="text-[10px] text-gray-500 line-clamp-2 leading-relaxed">{ws.description || 'No description'}</p>
                              
                              <div className="flex justify-between items-center mt-3 pt-2 border-t border-[#25282f]/30">
                                <div className="flex items-center gap-2">
                                  <span className={`px-1.5 py-0.5 rounded-[4px] text-[8.5px] uppercase font-bold tracking-wider ${isActive ? 'bg-blue-500/10 text-blue-300 border border-blue-500/20' : 'bg-[#121417] text-gray-400'}`}>
                                    {ws.projectType || 'blank'}
                                  </span>
                                  <div className="flex items-center gap-1 text-[9px] text-gray-500 font-mono">
                                    <Clock size={10} />
                                    <span>{new Date(ws.lastModified).toLocaleDateString()}</span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                                  <button
                                    onClick={() => {
                                      setEditingProjectId(ws.id);
                                      setNewEditingProjectName(ws.name);
                                      setEditingProjectDesc(ws.description || '');
                                    }}
                                    className="p-1.5 text-blue-400 hover:text-white bg-[#121417] hover:bg-blue-600 border border-[#25282f] rounded-lg transition-all duration-155"
                                    title="Edit Name & Desc"
                                  >
                                    <Edit3 size={11} />
                                  </button>
                                  <button
                                    onClick={() => handleDuplicateProject(ws.id)}
                                    className="p-1.5 text-amber-400 hover:text-white bg-[#121417] hover:bg-amber-600 border border-[#25282f] rounded-lg transition-all duration-155"
                                    title="Duplicate Project"
                                  >
                                    <Copy size={11} />
                                  </button>
                                  <button
                                    onClick={() => setDeleteConfirmId(ws.id)}
                                    className="p-1.5 text-red-400 hover:text-white bg-[#121417] hover:bg-red-600 border border-[#25282f] rounded-lg transition-all duration-155"
                                    title="Delete Project"
                                  >
                                    <Trash size={11} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}

                          {deleteConfirmId === ws.id && (
                            <div className="mt-2.5 p-2 px-2.5 bg-red-950/20 border border-red-900/40 rounded-lg" onClick={e => e.stopPropagation()}>
                              <p className="text-[10px] text-red-400 font-medium mb-2">Delete project forever? This is permanent.</p>
                              <div className="flex gap-2 justify-end">
                                <button onClick={() => setDeleteConfirmId(null)} className="px-2.5 py-1 bg-[#25282f] text-gray-400 rounded-md text-[10px] font-semibold">Cancel</button>
                                <button onClick={() => handleDeleteProject(ws.id)} className="px-3.5 py-1 bg-red-600 text-white font-bold rounded-md text-[10px]">Delete</button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* TAB: AI PERSONA / COPILOT INFO */}
            {activeTab === 'chat' && (
              <div className="space-y-4 text-xs">
                <div className="text-[10px] text-gray-400 font-mono tracking-wider uppercase mb-1">Select Active Expert Persona</div>
                <div className="space-y-2">
                  {[
                    { id: 'ARIA', role: 'UI/UX layout, CSS alignment, design cards', desc: 'Theme Designer' },
                    { id: 'CORE', role: 'Algorithms, state stores, action logic', desc: 'Logic Programmer' },
                    { id: 'BLAZE', role: 'Firebase DB systems, secure rules, APIs', desc: 'Backend Specialist' },
                    { id: 'DRAFT', role: 'Specifications mapping, system wireframes', desc: 'Project Planner' },
                    { id: 'DEBUG', role: 'Diagnostics, anomaly fixes, compiler logs', desc: 'Bug Diagnoser' }
                  ].map(p => {
                    const isActive = activePersona === p.id;
                    return (
                      <div
                        key={p.id}
                        onClick={() => {
                          setPersona(p.id);
                          showNotice(`Switched to expert ${p.id}!`);
                        }}
                        className={`p-3 rounded-xl border border-transparent cursor-pointer transition flex flex-col ${
                          isActive
                            ? 'bg-blue-600/10 border-blue-500/40 text-blue-300'
                            : 'bg-[#181a1e]/85 hover:border-[#2d3139] text-gray-400 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="font-bold tracking-wide">{p.id}</span>
                          <span className="text-[9px] font-semibold text-gray-500 bg-black/30 px-1.5 py-0.2 rounded">{p.desc}</span>
                        </div>
                        <p className="text-[10.5px] text-gray-400 leading-normal leading-relaxed">{p.role}</p>
                      </div>
                    );
                  })}
                </div>

                <div className="h-px bg-[#25282f] my-1"></div>

                <div className="text-[10px] text-gray-400 font-mono tracking-wider uppercase">Copilot ActionMode</div>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#121417] rounded-xl border border-[#25282f]">
                  <button
                    onClick={() => {
                      setActionMode('chat');
                    }}
                    className={`py-1 rounded-lg text-[10.5px] font-bold tracking-wide uppercase transition duration-150 cursor-pointer ${
                      actionMode === 'chat'
                        ? 'bg-blue-600/15 text-blue-400 border border-blue-500/10 shadow-inner'
                        : 'text-gray-500 hover:text-gray-300'
                    }`}
                  >
                    Chat Mode
                  </button>
                  <button
                    onClick={() => {
                      setActionMode('build');
                    }}
                    className={`py-1 rounded-lg text-[10.5px] font-bold tracking-wide uppercase transition duration-150 cursor-pointer ${
                      actionMode === 'build'
                        ? 'bg-amber-600/15 text-amber-400 border border-amber-500/10 shadow-inner'
                        : 'text-gray-500 hover:text-gray-300'
                    }`}
                  >
                    Auto Build
                  </button>
                </div>
              </div>
            )}            {/* TAB: CODE FILES EXPLORER */}
            {activeTab === 'editor' && (
              <div className="space-y-4 text-xs">
                {/* Advanced Multi-Tab Controller for Sidebar */}
                <div className="grid grid-cols-3 gap-1 p-0.5 bg-[#121417] rounded-xl border border-[#25282f] shrink-0">
                  <button
                    onClick={() => setFileSubTab('files')}
                    className={`py-1.5 rounded-lg flex flex-col items-center justify-center transition-all ${
                      fileSubTab === 'files'
                        ? 'bg-[#1b1c21] text-blue-400 border border-blue-500/10 shadow'
                        : 'text-gray-500 hover:text-gray-300'
                    }`}
                    title="Files Hierarchy"
                  >
                    <span className="font-mono text-[9px] font-bold">FILES</span>
                  </button>
                  <button
                    onClick={() => setFileSubTab('search')}
                    className={`py-1.5 rounded-lg flex flex-col items-center justify-center transition-all ${
                      fileSubTab === 'search'
                        ? 'bg-[#1b1c21] text-amber-400 border border-[#b25e01]/20 shadow'
                        : 'text-gray-500 hover:text-gray-300'
                    }`}
                    title="Global Search & Replace"
                  >
                    <span className="font-mono text-[9px] font-bold">FIND & RESP</span>
                  </button>
                  <button
                    onClick={() => setFileSubTab('io')}
                    className={`py-1.5 rounded-lg flex flex-col items-center justify-center transition-all ${
                      fileSubTab === 'io'
                        ? 'bg-[#1b1c21] text-emerald-400 border border-emerald-500/15 shadow'
                        : 'text-gray-500 hover:text-gray-300'
                    }`}
                    title="Import / Export"
                  >
                    <span className="font-mono text-[9px] font-bold">I/O DATA</span>
                  </button>
                </div>

                {/* AREA 1: ACTIVE FILES PANEL */}
                {fileSubTab === 'files' && (
                  <div className="space-y-3.5 animate-fade-in text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-gray-400 font-mono tracking-wider uppercase">Active workspace files</span>
                      <button
                        onClick={() => {
                          setIsAddingFilePath(!isAddingFilePath);
                          setNewFilePathName('');
                        }}
                        className="p-1 bg-[#25282f] hover:bg-gray-700 text-gray-300 rounded border border-[#2d3139] transition"
                        title="Add File Inline"
                      >
                        <Plus size={13} />
                      </button>
                    </div>

                    {isAddingFilePath && (
                      <div className="bg-[#1b1c21] border border-blue-500/30 rounded-lg p-3 space-y-2.5 animate-fade-in shadow-md">
                        <input
                          type="text"
                          className="w-full bg-[#121417] border border-[#2d3139] rounded px-2.5 py-1.5 text-xs text-white outline-none focus:border-blue-500 placeholder-gray-500 font-mono"
                          value={newFilePathName}
                          onChange={e => setNewFilePathName(e.target.value)}
                          placeholder="filename.js"
                          onKeyDown={e => e.key === 'Enter' && handleCreateFileInline()}
                          autoFocus
                        />
                        <div className="flex gap-2 justify-end">
                          <button
                            onClick={() => setIsAddingFilePath(false)}
                            className="px-2 py-0.5 text-[10px] bg-transparent hover:bg-gray-800 text-gray-400 rounded-md font-mono"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={handleCreateFileInline}
                            className="px-3 py-0.5 text-[10px] bg-blue-600 text-white font-bold rounded-md shadow-sm font-mono"
                          >
                            Create
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Filter */}
                    <div className="bg-[#121417] rounded-lg border border-[#25282f] flex items-center px-2.5 py-1.5 text-gray-400">
                      <Search size={14} className="mr-1.5 text-gray-500" />
                      <input
                        type="text"
                        placeholder="Search folder file names..."
                        className="bg-transparent border-none outline-none w-full text-[11px] text-gray-200 placeholder-gray-500"
                        value={fileFilterSearch}
                        onChange={e => setFileFilterSearch(e.target.value)}
                      />
                    </div>

                    {/* Vertical files hierarchy list */}
                    <div className="space-y-1 max-h-[340px] overflow-y-auto pr-0.5">
                      {files
                        .filter(f => f.name.toLowerCase().includes(fileFilterSearch.toLowerCase()))
                        .map(file => {
                          const isFileActive = activeFileId === file.id;
                          return (
                            <div
                              key={file.id}
                              onClick={() => {
                                if (editingInlineFileId !== file.id && fileToDeleteId !== file.id) {
                                  setActiveFile(file.id!);
                                  if (window.innerWidth < 640) {
                                    setIsSidebarOpen(false); // Auto close file explorer on mobile click
                                  }
                                }
                              }}
                              className={`flex items-center justify-between p-2 rounded-lg cursor-pointer group relative transition duration-150 border ${
                                isFileActive
                                  ? 'bg-blue-600/10 border-blue-500/30 text-blue-300'
                                  : 'bg-transparent border-transparent hover:bg-[#181a1e] text-gray-400 hover:text-white'
                              }`}
                            >
                              {editingInlineFileId === file.id ? (
                                <div className="flex-1" onClick={e => e.stopPropagation()}>
                                  <input
                                    type="text"
                                    className="bg-[#121417] text-[11px] text-gray-100 px-1 py-0.5 rounded outline-none border border-blue-500 w-full font-mono"
                                    value={editingInlineFileName}
                                    onChange={e => setEditingInlineFileName(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleRenameFileInline(file.id!)}
                                    onBlur={() => handleRenameFileInline(file.id!)}
                                    autoFocus
                                  />
                                </div>
                              ) : fileToDeleteId === file.id ? (
                                <div className="flex items-center justify-between w-full bg-red-950/20 border border-red-900/30 p-1.5 rounded-lg text-[10px]" onClick={e => e.stopPropagation()}>
                                  <span className="text-red-400 font-medium font-mono">Delete?</span>
                                  <div className="flex gap-1.5">
                                    <button
                                      onClick={() => {
                                        deleteFile(file.id!);
                                        setFileToDeleteId(null);
                                        showNotice('File deleted!');
                                      }}
                                      className="px-2 py-0.5 bg-red-600 text-white font-bold rounded text-[9px]"
                                    >
                                      Yes
                                    </button>
                                    <button
                                      onClick={() => setFileToDeleteId(null)}
                                      className="px-2 py-0.5 bg-gray-750 text-gray-300 rounded font-semibold text-[9px]"
                                    >
                                      No
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-center justify-between w-full">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    {file.name.endsWith('.ts') || file.name.endsWith('.tsx') ? (
                                      <span className="text-[8.5px] bg-blue-500/10 text-blue-400 border border-blue-500/15 py-0.2 px-1.5 rounded font-mono font-bold">TS</span>
                                    ) : file.name.endsWith('.html') ? (
                                      <span className="text-[8.5px] bg-orange-500/10 text-orange-400 border border-orange-500/15 py-0.2 px-1.5 rounded font-mono font-bold">HT</span>
                                    ) : file.name.endsWith('.css') ? (
                                      <span className="text-[8.5px] bg-pink-500/10 text-pink-400 border border-pink-500/15 py-0.2 px-1.5 rounded font-mono font-bold">CS</span>
                                    ) : (
                                      <span className="text-[8.5px] bg-yellow-500/10 text-yellow-500 border border-yellow-500/15 py-0.2 px-1.5 rounded font-mono font-bold">JS</span>
                                    )}
                                    <span className={`truncate max-w-[125px] font-mono text-[11px] ${isFileActive ? 'text-blue-300 font-semibold' : 'text-gray-300'}`}>
                                      {file.name}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5 ml-1 select-none" onClick={e => e.stopPropagation()}>
                                    <button
                                      id={`file-actions-btn-${file.id}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActiveDropdownFileId(activeDropdownFileId === file.id ? null : file.id!);
                                      }}
                                      className={`p-1 rounded-md transition-colors border ${
                                        activeDropdownFileId === file.id 
                                          ? 'bg-blue-600/25 border-blue-500/40 text-blue-300' 
                                          : 'bg-[#15171a] hover:bg-gray-800 border-gray-800 text-gray-400 hover:text-white'
                                      }`}
                                      title="Operations Menu"
                                    >
                                      <MoreVertical size={13} />
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* AREA 2: REGEX CONTENT SEARCH & REPLACE */}
                {fileSubTab === 'search' && (
                  <div className="space-y-3.5 animate-fade-in text-xs font-sans">
                    <div className="text-[10px] text-gray-400 font-mono tracking-wider uppercase mb-1">Global Content Search & Replace</div>
                    
                    <div className="bg-[#121417] p-3 rounded-xl border border-[#25282f] space-y-2.5">
                      <div className="space-y-1">
                        <label className="text-[10px] text-gray-500 font-mono">FIND TERM</label>
                        <input
                          type="text"
                          placeholder="Search text in files..."
                          className="w-full bg-[#1b1c21] border border-[#2d3139] rounded px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-500/50 placeholder-gray-500 font-mono"
                          value={contentSearchQuery}
                          onChange={e => setContentSearchQuery(e.target.value)}
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] text-gray-500 font-mono">REPLACE WITH</label>
                        <input
                          type="text"
                          placeholder="Replace string..."
                          className="w-full bg-[#1b1c21] border border-[#2d3139] rounded px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-500/50 placeholder-gray-500 font-mono"
                          value={contentReplaceQuery}
                          onChange={e => setContentReplaceQuery(e.target.value)}
                        />
                      </div>

                      {/* Toggles */}
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <label className="flex items-center gap-1.5 text-[10.5px] text-gray-400 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isCaseSensitive}
                            onChange={e => setIsCaseSensitive(e.target.checked)}
                            className="bg-gray-800 border-gray-700 text-amber-500 rounded focus:ring-0 cursor-pointer"
                          />
                          <span>Match Case</span>
                        </label>

                        <label className="flex items-center gap-1.5 text-[10.5px] text-gray-400 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isRegexSearch}
                            onChange={e => setIsRegexSearch(e.target.checked)}
                            className="bg-gray-800 border-gray-700 text-amber-500 rounded focus:ring-0 cursor-pointer"
                          />
                          <span className="font-mono">.* Regex</span>
                        </label>
                      </div>

                      {/* Execute Button */}
                      {contentSearchQuery && (
                        <button
                          onClick={handleGlobalReplace}
                          className="w-full py-2 bg-gradient-to-r from-amber-600/20 to-amber-500/10 hover:from-amber-600/35 border border-amber-500/30 rounded-lg text-amber-400 font-bold hover:text-white transition duration-200"
                        >
                          Execute Replace All
                        </button>
                      )}
                    </div>

                    {/* Results Count & Match Preview list */}
                    {contentSearchQuery && (
                      <div className="space-y-2">
                        <div className="text-[10px] text-gray-500 font-mono uppercase tracking-wider">
                          Search Matches ({getContentSearchResults().length} files)
                        </div>

                        <div className="space-y-2 max-h-[190px] overflow-y-auto pr-0.5">
                          {getContentSearchResults().map(res => (
                            <div key={res.fileId} className="bg-[#121417] p-2 rounded-lg border border-[#25282f] space-y-1">
                              <div 
                                className="font-mono text-[10.5px] text-gray-300 font-semibold truncate cursor-pointer hover:text-amber-400"
                                onClick={() => {
                                  setActiveFile(res.fileId);
                                  showNotice(`Focused on ${res.name}`);
                                }}
                              >
                                📄 {res.name}
                              </div>
                              <div className="space-y-1 pl-2">
                                {res.matches.slice(0, 3).map((m, idx) => (
                                  <div 
                                    key={idx} 
                                    className="font-mono text-[9.5px] text-gray-500 flex items-start gap-1 cursor-pointer hover:text-gray-300"
                                    onClick={() => {
                                      setActiveFile(res.fileId);
                                    }}
                                  >
                                    <span className="text-yellow-500/70 font-semibold">L{m.lineIndex}:</span>
                                    <span className="truncate max-w-[200px]" title={m.text}>
                                      {m.text.trim()}
                                    </span>
                                  </div>
                                ))}
                                {res.matches.length > 3 && (
                                  <div className="text-[8.5px] text-gray-600 italic font-mono">
                                    + {res.matches.length - 3} more occurrences
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                          {getContentSearchResults().length === 0 && (
                            <p className="text-[10.5px] text-gray-500 italic text-center py-2">No file content matches found</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* AREA 3: HIGH-CONTRAST DATA I/O DROPZONE */}
                {fileSubTab === 'io' && (
                  <div className="space-y-4 animate-fade-in text-xs font-sans">
                    {/* Visual Dropzone Area */}
                    <div className="text-[10px] text-gray-400 font-mono tracking-wider uppercase">Workspace File Importer / Exporter</div>
                    
                    <div
                      onDragOver={e => {
                        e.preventDefault();
                        setIsDragOver(true);
                      }}
                      onDragLeave={() => setIsDragOver(false)}
                      onDrop={e => {
                        e.preventDefault();
                        setIsDragOver(false);
                        const droppedFiles = e.dataTransfer.files;
                        if (droppedFiles && droppedFiles.length > 0) {
                          importFilesList(Array.from(droppedFiles));
                        }
                      }}
                      onClick={() => document.getElementById('file_import_picker')?.click()}
                      className={`p-6 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center text-center cursor-pointer transition ${
                        isDragOver
                          ? 'border-blue-500 bg-blue-500/10 text-blue-300'
                          : 'border-gray-700 bg-[#121417]/80 hover:border-[#3b82f6]/40 hover:bg-[#121417] text-gray-400 hover:text-white'
                      }`}
                    >
                      <UploadCloud size={24} className="mb-2 text-blue-400" />
                      <span className="font-bold text-[11px] mb-0.5">Drag & Drop files here</span>
                      <span className="text-[10px] text-gray-500">or click to browse local files</span>
                      <input
                        type="file"
                        multiple
                        id="file_import_picker"
                        className="hidden"
                        onChange={handleFileUpload}
                      />
                    </div>

                    {/* Batch Actions Cards */}
                    <div className="space-y-2">
                      <div className="p-3 bg-[#121417] rounded-xl border border-[#25282f] space-y-1.5 flex flex-col">
                        <span className="font-bold text-gray-300 text-[11px]">Download Entire Project (ZIP)</span>
                        <p className="text-[10px] text-gray-500 leading-normal mb-1">
                          Consolidate all files and folders in this workspace, packed into robust export ZIP archive with migration JSON and README.
                        </p>
                        <button
                          onClick={handleExportAllFiles}
                          className="py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition text-[10px]"
                        >
                          Export Backup ZIP
                        </button>
                      </div>

                      <div className="p-3 bg-[#121417] rounded-xl border border-[#25282f] space-y-1.5 flex flex-col">
                        <span className="font-bold text-red-400 text-[11px]">Factory Clear Sandbox</span>
                        <p className="text-[10px] text-gray-500 leading-normal mb-1">
                          Completely erase all workspace source files to begin a project from scratch.
                        </p>
                        <button
                          onClick={async () => {
                            if (confirm('Are you absolutely sure you want to delete all files in this workspace? This is irreversible.')) {
                              for (const file of files) {
                                if (file.id) {
                                  await deleteFile(file.id);
                                }
                              }
                              showNotice('Clean workspace slate created!');
                              setFileSubTab('files');
                            }
                          }}
                          className="py-1.5 bg-red-600/15 hover:bg-red-600 text-red-400 hover:text-white border border-red-500/20 rounded-lg transition text-[10px] font-bold"
                        >
                          Erase All Code Files
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}



            {/* TAB: DEPLOYMENTS & GITHUB METADATA */}
            {activeTab === 'deploy' && (
              <GithubDeployPanel />
            )}

            {/* TAB: MODEL PARAMETERS SLIDERS */}
            {activeTab === 'ai-config' && (
              <AiConfigPanel />
            )}

            {/* TAB: SETTINGS & RESET TOOLS */}
            {activeTab === 'settings' && (
              <SettingsPanel />
            )}

            {/* TAB: PREVIEW LOG STATUS */}
            {activeTab === 'preview' && (
              <div className="space-y-4 text-xs font-sans text-gray-300 animate-fade-in">
                <div className="text-[10px] text-gray-400 font-mono tracking-wider uppercase mb-1">Sandbox Status</div>
                <div className="bg-[#121417] p-3.5 rounded-xl border border-[#25282f] space-y-3.5">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span className="font-bold text-gray-200">Sandbox Core Active</span>
                  </div>
                  <p className="text-[10.5px] text-gray-400 leading-relaxed">
                    The live sandboxed executor is fully operational. All code changes in <code className="bg-[#1a1c22] px-1 py-0.5 rounded text-yellow-500 font-mono">.html</code>, <code className="bg-[#1a1c22] px-1 py-0.5 rounded text-blue-500 font-mono">.css</code>, and <code className="bg-[#1a1c22] px-1 py-0.5 rounded text-orange-400 font-mono">.js</code> files automatically synchronize.
                  </p>
                  <button
                    onClick={() => {
                      setActiveView('editor');
                      setIsSidebarOpen(false);
                    }}
                    className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg transition text-center cursor-pointer active:scale-95 duration-100"
                  >
                    Go Back to Editor
                  </button>
                </div>
              </div>
            )}

          </div>
        </div>

      </div>

      {/* Material Design 3 (MD3) Bottom Sheet Modal */}
      {activeDropdownFileId !== null && (() => {
        const selectedFile = files.find(f => f.id === activeDropdownFileId);
        if (!selectedFile) return null;
        return (
          <>
            {/* Backdrop */}
            <div 
              className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[100] anim-fade-in"
              onClick={() => setActiveDropdownFileId(null)}
            />
            {/* Bottom Sheet Drawer Container */}
            <div 
              id="md3-bottom-sheet"
              className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-[#1b1c21] rounded-t-3xl border-t border-[#2d3139] shadow-[0_-12px_40px_rgba(0,0,0,0.8)] z-[101] anim-slide-up pb-safe font-sans"
            >
              {/* Drag Handle Bar */}
              <div className="flex justify-center items-center py-3">
                <div className="w-12 h-1.5 rounded-full bg-gray-700/80 hover:bg-gray-600 transition" />
              </div>

              {/* Header with Selected File Badge */}
              <div className="px-5 pb-3 border-b border-gray-850 flex items-center justify-between">
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider block font-mono">SELECTED FILE</span>
                  <div className="flex items-center gap-2 mt-0.5 min-w-0">
                    {selectedFile.name.endsWith('.ts') || selectedFile.name.endsWith('.tsx') ? (
                      <span className="text-[9px] bg-blue-500/15 text-blue-400 border border-blue-500/10 py-0.5 px-2 rounded-md font-mono font-bold">TypeScript</span>
                    ) : selectedFile.name.endsWith('.html') ? (
                      <span className="text-[9px] bg-orange-500/15 text-orange-400 border border-orange-500/10 py-0.5 px-2 rounded-md font-mono font-bold">HTML5</span>
                    ) : selectedFile.name.endsWith('.css') ? (
                      <span className="text-[9px] bg-pink-500/15 text-pink-400 border border-pink-500/10 py-0.5 px-2 rounded-md font-mono font-bold">CSS3</span>
                    ) : (
                      <span className="text-[9px] bg-yellow-500/15 text-yellow-500 border border-yellow-500/10 py-0.5 px-2 rounded-md font-mono font-bold">JavaScript</span>
                    )}
                    <span className="truncate text-sm font-bold text-gray-100 font-mono tracking-tight">{selectedFile.name}</span>
                  </div>
                </div>
                <button 
                  onClick={() => setActiveDropdownFileId(null)}
                  className="p-1.5 px-3 text-xs text-gray-400 hover:text-white bg-gray-850 hover:bg-gray-800 rounded-lg border border-gray-800 font-semibold transition"
                >
                  Close
                </button>
              </div>

              {/* Action List items conforming to MD3 specs with ample safe touch heights */}
              <div className="p-3 space-y-1.5">
                <button
                  onClick={() => {
                    setActiveFile(selectedFile.id!);
                    setActiveView('chat');
                    setActiveDropdownFileId(null);
                  }}
                  className="w-full h-12 px-4 rounded-xl hover:bg-purple-600/10 active:bg-purple-600/15 text-gray-300 hover:text-purple-300 flex items-center gap-3.5 transition-colors text-xs border border-transparent hover:border-purple-500/15 cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center text-purple-400 shrink-0">
                    <Bot size={18} />
                  </div>
                  <div className="flex-1 text-left min-w-0">
                    <span className="font-bold block text-gray-100">Ask AI Copilot</span>
                    <span className="text-[10px] text-gray-500 block font-mono truncate">Formulate layouts, debug errors, explain logic</span>
                  </div>
                </button>
                
                <button
                  onClick={() => {
                    handleDownloadFile(selectedFile.name, selectedFile.content);
                    setActiveDropdownFileId(null);
                  }}
                  className="w-full h-12 px-4 rounded-xl hover:bg-emerald-600/10 active:bg-emerald-600/15 text-gray-300 hover:text-emerald-400 flex items-center gap-3.5 transition-colors text-xs border border-transparent hover:border-emerald-500/15 cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400 shrink-0">
                    <Download size={18} />
                  </div>
                  <div className="flex-1 text-left min-w-0">
                    <span className="font-bold block text-gray-100">Download File</span>
                    <span className="text-[10px] text-gray-500 block font-mono truncate">Download source code as local asset file</span>
                  </div>
                </button>
                
                <button
                  onClick={() => {
                    setEditingInlineFileId(selectedFile.id!);
                    setEditingInlineFileName(selectedFile.name);
                    setActiveDropdownFileId(null);
                  }}
                  className="w-full h-12 px-4 rounded-xl hover:bg-blue-600/10 active:bg-blue-600/15 text-gray-300 hover:text-blue-300 flex items-center gap-3.5 transition-colors text-xs border border-transparent hover:border-blue-500/15 cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-400 shrink-0">
                    <Edit3 size={18} />
                  </div>
                  <div className="flex-1 text-left min-w-0">
                    <span className="font-bold block text-gray-100">Rename File</span>
                    <span className="text-[10px] text-gray-500 block font-mono truncate">Alter physical filepath name inline</span>
                  </div>
                </button>
                
                <div className="h-px bg-gray-800/60 my-1.5" />
                
                <button
                  onClick={() => {
                    setFileToDeleteId(selectedFile.id!);
                    setActiveDropdownFileId(null);
                  }}
                  className="w-full h-12 px-4 rounded-xl hover:bg-red-600/15 active:bg-red-600/20 text-red-400 hover:text-red-300 flex items-center gap-3.5 transition-colors text-xs border border-transparent hover:border-red-500/15 cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center text-red-400 shrink-0">
                    <Trash size={18} />
                  </div>
                  <div className="flex-1 text-left min-w-0">
                    <span className="font-bold block text-red-400">Delete File</span>
                    <span className="text-[10px] text-gray-500 block font-mono truncate">Permanently remove from local workspace</span>
                  </div>
                </button>
              </div>
            </div>
          </>
        );
      })()}

    </div>
  );
}
