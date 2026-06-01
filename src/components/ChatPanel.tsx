import { useState, useRef, useEffect, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import { Send, Bot, User, Trash2, Hammer, Search, AlertCircle, Cpu, Check, FileCode2 } from 'lucide-react';
import { db, type ChatMessage } from '../db';
import { useStore, PERSONAS, type PersonaId } from '../store';

function MessageRenderer({ content }: { content: string }) {
  const { files, createFile, updateFileContent } = useStore();
  const [appliedFiles, setAppliedFiles] = useState<Set<string>>(new Set());

  // Parse custom ===FILE: name=== ... ===ENDFILE=== blocks
  const parts = useMemo(() => {
    const blocks = [];
    let remaining = content;
    const fileRegex = /===FILE:\s*([a-zA-Z0-9_.-]+)===([\s\S]*?)===ENDFILE===/g;
    
    let lastIndex = 0;
    let match;
    while ((match = fileRegex.exec(content)) !== null) {
      if (match.index > lastIndex) {
        blocks.push({ type: 'markdown', text: content.substring(lastIndex, match.index) });
      }
      blocks.push({ type: 'file', filename: match[1], content: match[2].trim() });
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < content.length) {
      blocks.push({ type: 'markdown', text: content.substring(lastIndex) });
    }
    return blocks;
  }, [content]);

  const applyFile = (filename: string, fileContent: string) => {
    const existingFile = files.find(f => f.name === filename);
    if (existingFile) {
      updateFileContent(existingFile.id!, fileContent);
    } else {
      createFile(filename, fileContent);
    }
    setAppliedFiles(prev => new Set(prev).add(filename));
  };

  return (
    <div className="space-y-3">
      {parts.map((p, i) => {
        if (p.type === 'markdown') {
          return (
            <div key={i} className="prose prose-sm prose-invert max-w-none break-words">
              <ReactMarkdown>
                {p.text}
              </ReactMarkdown>
            </div>
          );
        } else {
          return (
            <div key={i} className="bg-[#1e1e1e] border border-gray-700 rounded overflow-hidden shadow-sm my-2">
              <div className="flex justify-between items-center bg-[#252526] px-3 py-2 border-b border-gray-700">
                <div className="flex items-center gap-2 text-xs font-mono text-gray-300 overflow-hidden pr-2">
                  <FileCode2 size={14} className="text-blue-400 shrink-0" />
                  <span className="truncate">{p.filename}</span>
                </div>
                <button
                  onClick={() => applyFile(p.filename, p.content)}
                  disabled={appliedFiles.has(p.filename)}
                  className="px-3 py-1 flex shrink-0 items-center gap-1 text-xs font-medium rounded transition disabled:bg-gray-800 disabled:text-gray-500 bg-blue-600 hover:bg-blue-500 text-white"
                >
                  {appliedFiles.has(p.filename) ? <><Check size={12}/> Applied</> : 'Apply to Project'}
                </button>
              </div>
              <div className="p-3 text-xs font-mono text-gray-400 overflow-x-auto max-h-40 overflow-y-auto bg-[#1e1e1e]">
                <pre>{p.content}</pre>
              </div>
            </div>
          );
        }
      })}
    </div>
  );
}

export function ChatPanel() {
  const { activeWorkspaceId, workspaceInfo, files, activeView, consoleErrors } = useStore();
  const { activePersona, actionMode, setPersona, setActionMode, selectedModel, setSelectedModel, clearConsoleErrors } = useStore();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPersonas, setShowPersonas] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeWorkspaceId) {
      setMessages([]); // Clear immediately on project switch
      db.messages.where('workspaceId').equals(activeWorkspaceId).sortBy('timestamp').then(setMessages);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    setTimeout(() => {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  }, [messages, isLoading, consoleErrors]);

  const clearChat = async () => {
    if (!activeWorkspaceId) return;
    await db.messages.where('workspaceId').equals(activeWorkspaceId).delete();
    setMessages([]);
  };

  const handleSend = async (overrideInput?: string) => {
    const textTarget = overrideInput || input;
    if (!textTarget.trim() || !activeWorkspaceId) return;

    if (!overrideInput) setInput('');

    const userMessage: ChatMessage = {
      workspaceId: activeWorkspaceId,
      role: 'user',
      content: textTarget,
      timestamp: Date.now()
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    await db.messages.add(userMessage);

    setIsLoading(true);
    
    // Construct AI Context
    const activeFile = files.find(f => f.id === useStore.getState().activeFileId);
    const activeCustom = useStore.getState().customPersonas.find(p => p.id === activePersona);
    const personaRole = activeCustom ? activeCustom.prompt : PERSONAS.find(p => p.id === activePersona)?.role;

    const aiContext = {
      currentFile: activeFile ? { name: activeFile.name, content: activeFile.content } : null,
      workspace: workspaceInfo ? { name: workspaceInfo.name, files: files.map(f => f.name), description: workspaceInfo.description, projectType: workspaceInfo.projectType } : null,
      activeView,
      errors: consoleErrors,
      memory: { projectGoals: workspaceInfo?.projectGoals, previousDecisions: workspaceInfo?.previousDecisions },
      activePersona: { name: activePersona, role: personaRole },
      actionMode
    };

    try {
      const { aiConfig } = useStore.getState();
      const currentModelConfig = aiConfig.models.find(m => m.id === selectedModel);
      const currentProviderConfig = aiConfig.providers.find(p => p.id === currentModelConfig?.providerId);

      // Determine API Key
      const apiKey = currentProviderConfig?.apiKey || import.meta.env.VITE_GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error('API key is not configured. Please set it in AI Settings.');
      }

      // Prepare context strings
      const useModel = currentModelConfig?.modelId || selectedModel || 'gemini-3.5-flash';
      let baseUrl = currentProviderConfig?.baseUrl || 'https://generativelanguage.googleapis.com/v1beta';
      
      // Trim traling slash if exists to avoid doubling up
      baseUrl = baseUrl.replace(/\/$/, '');

      const personaName = aiContext.activePersona?.name || 'CORE';
      const personaRole = aiContext.activePersona?.role || 'JavaScript coding assistant';
      const currentActionMode = aiContext.actionMode || 'chat';

      const buildInstruction = currentActionMode === 'build' 
        ? `\n\n=== CRITICAL MANDATE: YOU ARE IN BUILD MODE ===\nYou are instructed to provide real, active, deployable, and complete code updates that the user can immediately click to apply to their project!\nYou MUST follow the strict building structure with NO EXCEPTIONS. Format all file creations, edits, or additions exactly like this:\n\n===FILE: filename.extension===\n[complete content of the file]\n===ENDFILE===\n\nRULES:\n1. Every file block MUST start with the line (exactly, with no extra characters):\n===FILE: filename.extension===\nAnd end with the line:\n===ENDFILE===\n2. DO NOT wrap the inside of the file block with markdown code fences (like \`\`\`html or \`\`\`). The raw code goes directly inside the ===FILE: === and ===ENDFILE=== markers.\n3. You can include multiple file blocks in a single response to update/create multiple files simultaneously.\n4. Always provide 100% complete, working files in build mode (no "// rest of code goes here" or comments indicating truncation). Under our user's direct guidelines, PLACEHOLDERS, TRUNCATED CODE, HOLES, OR MOCKUPS ARE STRICTLY FORBIDDEN!\n5. Outside the FILE blocks, provide a brief, professional summary of the changes you are introducing.`
        : `\n\n=== ADVISORY MODE ===\nYou are in Advisory Mode. Discuss architecture, explain coding standards, and guide the user's thought process conceptually. Do not output ===FILE: === blocks unless the user explicitly commands you to write files.`;

      const systemInstruction = `You are a professional senior AI developer agent integrated into DROIDE BASIC, a high-performance, mobile-first code development workspace.\nYour current persona is active as **${personaName}** with specialization: "${personaRole}".\n\n--- CORE APPLICATION SHELL CONCEPT ---\nDROIDE BASIC is a highly optimized engineering playground tailored for developers to write, inspect, preview, and deploy single-page HTML5/JS/CSS applications. It consists of:\n1. **Source Code Editor**: Tab-based panel featuring rich editor instances, customized engineering touch keypads and files manager view.\n2. **AI Copilot (Chat System)**: Context-aware sidebar that operates in Advisory Mode or Build Mode to guide or directly inject code.\n3. **Advanced Isolated HTML Preview**: A separate full-page, unified live execution sandbox environment with real-time browser features, simulated desktop/tablet/mobile device orientations, and a persistent "Runtime Console Terminal" tracking logging, warns, and exceptions.\n4. **Deploy System**: Features production signed release APK builds automated via GitHub Actions workflows and Termux Android setups.\n\n--- WORKSPACE CONTEXT ---\nCurrently open project: "${aiContext.workspace?.name || 'Untitled Project'}" (Type: ${aiContext.workspace?.projectType || 'blank'})\nWorkspace description: "${aiContext.workspace?.description || 'N/A'}"\nActive files tree: [ ${(aiContext.workspace?.files || []).join(', ')} ]\n\n--- MEMORY & GOALS ---\nActive goals: "${aiContext.memory?.projectGoals || 'None set'}"\nHistoric decisions: ${aiContext.memory?.previousDecisions?.length ? aiContext.memory.previousDecisions.join('; ') : 'None'}\n\n--- CURRENT OPEN ACTIVE FILE ---\nFilename: "${aiContext.currentFile?.name || 'None'}"\nContent:\n"""\n${aiContext.currentFile?.content || ''}\n"""\n\n--- RUNTIME METRICS & ERROR MONITOR ---\nCurrent UI view mode: ${aiContext.activeView}\nConsole Logs/Errors: ${aiContext.errors && aiContext.errors.length > 0 ? JSON.stringify(aiContext.errors) : 'No live runtime logs/errors detected.'}\n${buildInstruction}\n\nFormat your output nicely with clean, structured markdown outside of the file blocks. Be direct, authoritative, and helpful, maintaining the persona of ${personaName}.`;

      let conversationStr = '';
      for(const msg of messages) {
        conversationStr += `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}\n\n`;
      }
      const finalPrompt = `Please see the conversation history and respond to the final user inquiry:\n\n${conversationStr}`;

      // Call Gemini REST API directly to bypass any dependency on the missing local server in APKs
      const response = await fetch(`${baseUrl}/models/${useModel}:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts: [{ text: finalPrompt }] }],
          generationConfig: {
            temperature: aiConfig.temperature ?? 1.0,
            topP: aiConfig.topP ?? 1.0
          }
        })
      });

      const data = await response.json();
      
      if (!response.ok) {
         throw new Error(data.error?.message || data.error || 'Failed to communicate with AI');
      }

      const replyText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!replyText) {
        throw new Error("Received empty response from AI");
      }
      
      const aiMessage: ChatMessage = {
        workspaceId: activeWorkspaceId,
        role: 'assistant',
        content: replyText,
        timestamp: Date.now()
      };
      setMessages(prev => [...prev, aiMessage]);
      await db.messages.add(aiMessage);
      
      // Auto-apply logic in build mode
      if (useStore.getState().actionMode === 'build') {
        const fileRegex = /===FILE:\s*([a-zA-Z0-9_.-]+)===([\s\S]*?)===ENDFILE===/g;
        let match;
        const currentFiles = useStore.getState().files;
        const autoUpdate = useStore.getState().updateFileContent;
        const autoCreate = useStore.getState().createFile;
        while ((match = fileRegex.exec(data.reply)) !== null) {
          const filename = match[1];
          const content = match[2].trim();
          const existingFile = currentFiles.find(f => f.name === filename);
          if (existingFile) {
            autoUpdate(existingFile.id!, content);
          } else {
            autoCreate(filename, content);
          }
        }
      }
    } catch (err: any) {
      const errMessage: ChatMessage = {
        workspaceId: activeWorkspaceId,
        role: 'assistant',
        content: `**Error:** ${err.message}`,
        timestamp: Date.now()
      };
      setMessages(prev => [...prev, errMessage]);
    } finally {
      setIsLoading(false);
      clearConsoleErrors();
    }
  };

  const handleFixError = () => {
    setActionMode('build');
    const errorText = consoleErrors.map(e => e.message || e.text || JSON.stringify(e)).join('\n');
    handleSend(`I've encountered the following runtime errors:\n\n${errorText}\n\nPlease fix these errors and provide the 100% working, completed updated code in build mode via the FILE tags.`);
  };

  return (
    <div className="flex flex-col h-full bg-[#1e1e1e]">
      {/* Chat header */}
      <div className="border-b border-gray-800 p-3 flex justify-between items-center bg-[#252526] shrink-0">
        <div className="flex items-center gap-2 relative">
          <button 
            onClick={() => setShowPersonas(!showPersonas)}
            className="flex items-center gap-2 px-2 py-1 hover:bg-gray-700 rounded transition"
          >
            <Bot className="text-blue-400" size={20} />
            <span className="font-medium text-gray-200">{activePersona}</span>
          </button>

          {showPersonas && (
            <div className="absolute top-10 left-0 bg-[#2d2d2d] border border-gray-700 rounded shadow-xl w-64 z-50 overflow-hidden">
              <div className="px-3 py-2 border-b border-gray-700 font-bold text-xs text-gray-400 uppercase tracking-wide">Select Persona</div>
              <div className="max-h-64 overflow-y-auto">
                {PERSONAS.map(p => (
                  <button 
                    key={p.id}
                    onClick={() => { setPersona(p.id); setShowPersonas(false); }}
                    className={`w-full text-left p-3 hover:bg-gray-700 transition border-l-2 ${activePersona === p.id ? 'border-blue-500 bg-gray-700/50' : 'border-transparent'}`}
                  >
                    <div className="font-semibold text-gray-200">{p.id}</div>
                    <div className="text-xs text-gray-400 mt-0.5">{p.role}</div>
                  </button>
                ))}
                {useStore.getState().customPersonas.map(p => (
                  <button 
                    key={p.id}
                    onClick={() => { setPersona(p.id); setShowPersonas(false); }}
                    className={`w-full text-left p-3 hover:bg-gray-700 transition border-l-2 ${activePersona === p.id ? 'border-purple-500 bg-gray-700/50' : 'border-transparent'}`}
                  >
                    <div className="flex justify-between items-center">
                      <div className="font-semibold text-purple-300">{p.id}</div>
                      <div className="text-[10px] bg-purple-900/50 text-purple-400 px-1.5 py-0.5 rounded">CUSTOM</div>
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5 line-clamp-1">{p.role}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        
        <div className="flex gap-2 items-center">
          <select
             value={selectedModel}
             onChange={(e) => setSelectedModel(e.target.value)}
             className="appearance-none bg-[#2d2d2d] border border-gray-700 hover:border-gray-600 text-gray-300 text-xs rounded px-2 py-1 focus:outline-none focus:border-blue-500 cursor-pointer"
             title="Select Custom AI Model"
          >
            {useStore(state => state.aiConfig).models.map(m => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
          
          <button onClick={clearChat} className="p-1 text-gray-500 hover:text-red-400 rounded-full hover:bg-gray-700 transition">
            <Trash2 size={18} />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {messages.length === 0 && (
          <div className="text-center text-gray-400 mt-10">
            <Bot size={48} className="mx-auto mb-4 opacity-20" />
            <p>How can I help you build your project today?</p>
            <div className="mt-8 space-y-2 text-sm max-w-xs mx-auto">
              <div className="p-3 bg-gray-800/50 rounded border border-gray-700 text-left">
                <span className="font-semibold text-gray-300">Active Persona: {activePersona}</span><br/>
                <span className="text-gray-500">
                  {useStore.getState().customPersonas.find(p => p.id === activePersona)?.role || PERSONAS.find(p => p.id === activePersona)?.role}
                </span>
              </div>
            </div>
          </div>
        )}
        
        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-3 max-w-full ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
            <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${msg.role === 'user' ? 'bg-blue-900/50 text-blue-400' : 'bg-purple-900/50 text-purple-400'}`}>
              {msg.role === 'user' ? <User size={18} /> : <Bot size={18} />}
            </div>
            <div className={`overflow-x-auto p-3 rounded-2xl max-w-[85%] ${msg.role === 'user' ? 'bg-blue-600/90 text-white rounded-tr-none' : 'bg-[#2d2d2d] text-gray-300 rounded-tl-none border border-gray-700/50'}`}>
              <MessageRenderer content={msg.content} />
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex gap-3 text-gray-400 animate-pulse">
            <Bot size={18} className="mt-1 opacity-50" />
            <span className="text-sm pt-1">Thinking...</span>
          </div>
        )}
        <div ref={endRef} className="h-1" />
      </div>

      {/* Error Badge integration */}
      {consoleErrors.length > 0 && !isLoading && (
        <div className="mx-4 mb-2 p-3 bg-red-900/30 border border-red-800 rounded-lg flex flex-col gap-3 shrink-0">
           <div className="flex items-center gap-2 text-red-400 font-semibold mb-1">
             <AlertCircle size={16} />
             <span>Runtime Errors Detected ({consoleErrors.length})</span>
           </div>
           <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
             {consoleErrors.map((err, i) => (
                <div key={err.id || i} className="text-xs text-red-300/80 font-mono flex gap-2">
                   <span className="text-red-500/70 select-none">{i + 1}.</span>
                   <span className="break-all">{err.message || err.text || JSON.stringify(err)}</span>
                </div>
             ))}
           </div>
           <button 
             onClick={handleFixError}
             className="mt-1 w-full bg-red-600 hover:bg-red-500 text-white font-bold px-3 py-2 text-xs rounded transition flex justify-center items-center gap-2"
           >
             <Hammer size={14} />
             FIX THIS
           </button>
        </div>
      )}

      {/* Input */}
      <div className="px-3 pb-3 shrink-0 bg-[#1e1e1e]">
        {/* Mode Toggle */}
        <div className="flex gap-1 mb-2 px-1">
          <button 
            onClick={() => setActionMode('chat')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wide transition ${actionMode === 'chat' ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30' : 'text-gray-500 hover:text-gray-300'}`}
          >
            <Search size={14} /> Advisory
          </button>
          <button 
            onClick={() => setActionMode('build')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wide transition ${actionMode === 'build' ? 'bg-orange-600/20 text-orange-400 border border-orange-500/30' : 'text-gray-500 hover:text-gray-300'}`}
          >
            <Hammer size={14} /> Build Mode
          </button>
        </div>
        
        <div className="flex items-center gap-2 bg-[#2d2d2d] border border-gray-700/50 rounded-2xl p-1 pl-4 focus-within:border-blue-500/50 transition shadow-inner">
          <textarea
            className="flex-1 bg-transparent border-none outline-none text-gray-200 placeholder-gray-500 py-3 resize-none h-[48px] max-h-32 text-sm pt-3.5"
            placeholder={actionMode === 'build' ? "Instruct AI to build/modify..." : "Ask AI about your code..."}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            disabled={isLoading}
          />
          <button 
            className="w-10 h-10 shrink-0 flex items-center justify-center bg-blue-600 hover:bg-blue-500 text-white rounded-full transition disabled:opacity-50 disabled:hover:bg-blue-600 mr-1"
            onClick={() => handleSend()}
            disabled={isLoading || !input.trim()}
          >
            <Send size={16} className="ml-0.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
