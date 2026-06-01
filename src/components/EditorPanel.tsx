import { useEffect, useState, useRef } from 'react';
import CodeMirror, { ReactCodeMirrorRef } from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { oneDark } from '@codemirror/theme-one-dark';
import { useStore } from '../store';
import { FileCode, FileJson, FileType2, Plus, X, FolderSearch, Play } from 'lucide-react';

export function EditorPanel() {
  const { files, activeFileId, setActiveFile, updateFileContent, createFile, openFileIds, closeFile, setIsSidebarOpen, setActiveView } = useStore();
  const [newFileName, setNewFileName] = useState('');
  const [isAddingFile, setIsAddingFile] = useState(false);
  const editorRef = useRef<ReactCodeMirrorRef>(null);

  const activeFile = files.find(f => f.id === activeFileId);
  const openFiles = files.filter(f => openFileIds.includes(f.id!));
  
  const handleContentChange = (val: string) => {
    if (activeFileId) {
      updateFileContent(activeFileId, val);
    }
  };

  const handleCreateFile = () => {
    if (newFileName) {
      createFile(newFileName);
      setNewFileName('');
      setIsAddingFile(false);
    }
  };

  const insertText = (text: string) => {
    if (editorRef.current?.view) {
      const view = editorRef.current.view;
      const { from, to } = view.state.selection.main;
      view.dispatch({
        changes: { from, to, insert: text },
        selection: { anchor: from + text.length }
      });
      view.focus();
    }
  };

  const getLanguageExtension = (filename: string) => {
    if (filename.endsWith('.js')) return javascript();
    if (filename.endsWith('.css')) return css();
    if (filename.endsWith('.html')) return html();
    return javascript();
  };

  return (
    <div className="flex flex-col h-full bg-[#282c34] relative w-full">
      {/* File Tabs & Actions (Header) */}
      <div className="flex bg-[#21252b] border-b border-gray-800 shrink-0 items-center justify-between pr-2">
        <div className="flex overflow-x-auto scrollbar-hide flex-1 items-center">
          <button 
            onClick={() => {
              setIsSidebarOpen(true);
              setActiveView('editor');
            }}
            className="p-3 text-gray-400 hover:text-white transition bg-[#1e1e1e] border-r border-gray-800 flex items-center justify-center shrink-0"
            title="Open Files Sidebar"
          >
            <FolderSearch size={20} className="text-blue-400" />
          </button>
          
          {openFiles.map(file => (
            <div key={file.id} className={`flex items-center border-r border-gray-800 ${activeFile?.id === file.id ? 'bg-[#282c34] border-t-2 border-t-blue-500' : 'hover:bg-[#282c34]/50'}`}>
              <button
                onClick={() => setActiveFile(file.id!)}
                className={`px-3 py-3 flex items-center gap-2 text-sm whitespace-nowrap ${activeFile?.id === file.id ? 'text-white' : 'text-gray-400'}`}
              >
                {file.name.endsWith('.html') && <FileType2 size={14} className="text-orange-400" />}
                {file.name.endsWith('.js') && <FileJson size={14} className="text-yellow-400" />}
                {file.name.endsWith('.css') && <FileCode size={14} className="text-blue-400" />}
                {file.name}
              </button>
              <button 
                onClick={(e) => { e.stopPropagation(); closeFile(file.id!); }}
                className="pr-2 text-gray-500 hover:text-red-400 transition cursor-pointer"
                title="Close File"
              >
                <X size={14} />
              </button>
            </div>
          ))}
          <button 
            onClick={() => setIsAddingFile(true)}
            className="p-3 text-gray-400 hover:text-white transition flex items-center gap-1 text-sm shrink-0"
          >
            <Plus size={16} /> <span className="hidden sm:inline">New File</span>
          </button>
        </div>

        {/* Marked Region Toolbar Actions on the right side */}
        <div className="flex items-center pl-2 border-l border-gray-800 shrink-0 select-none">
          <button
            onClick={() => setActiveView('preview')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold font-mono uppercase tracking-wide transition-all active:scale-95 duration-150 cursor-pointer bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-500/10 border border-emerald-500/10"
            title="Boot Live HTML Sandbox Fullscreen"
          >
            <Play size={13} fill="currentColor" />
            <span>Run</span>
          </button>
        </div>
      </div>

      {isAddingFile && (
        <div className="p-2 bg-[#21252b] border-b border-gray-800 flex gap-2 shrink-0">
          <input 
            type="text" 
            autoFocus
            placeholder="filename.js" 
            className="flex-1 bg-[#282c34] border border-gray-700 rounded px-2 py-1 text-sm text-white outline-none focus:border-blue-500"
            value={newFileName}
            onChange={(e) => setNewFileName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreateFile();
              if (e.key === 'Escape') setIsAddingFile(false);
            }}
          />
          <button onClick={handleCreateFile} className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-sm">Add</button>
          <button onClick={() => setIsAddingFile(false)} className="text-gray-400 hover:text-white px-2 py-1 text-sm">Cancel</button>
        </div>
      )}
      
      {/* Editor Area */}
      <div className="flex-1 flex flex-col overflow-hidden relative bg-[#282c34]">
        {/* Main CodeMirror panel */}
        <div className="flex-1 flex flex-col min-w-0 w-full h-full">
          {activeFile ? (
            <CodeMirror
              ref={editorRef}
              value={activeFile.content}
              height="100%"
              theme={oneDark}
              extensions={[getLanguageExtension(activeFile.name)]}
              onChange={handleContentChange}
              className="text-base sm:text-sm h-full w-full animate-fade-in"
              basicSetup={{
                lineNumbers: true,
                foldGutter: false,
                highlightActiveLine: false
              }}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-gray-500">No file selected</div>
          )}
        </div>
      </div>
      
      {/* Mobile Toolbar (Helper) */}
      <div className="sticky bottom-0 bg-[#21252b] p-2 flex overflow-x-auto gap-2 border-t border-gray-800 pb-safe shrink-0">
        {['<', '>', '/', '=', '"', "'", '{', '}', '(', ')', ';'].map(char => (
          <button 
            key={char}
            onClick={() => insertText(char)}
            className="flex-shrink-0 w-10 h-10 bg-gray-800 text-gray-300 rounded active:bg-gray-700 font-mono flex items-center justify-center text-lg shadow-sm cursor-pointer"
          >
            {char}
          </button>
        ))}
      </div>

    </div>
  );
}
