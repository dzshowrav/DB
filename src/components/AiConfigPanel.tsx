import { useState } from 'react';
import { useStore } from '../store';
import { Zap, Database, Cpu, ChevronRight, X, Edit2, Trash2 } from 'lucide-react';

export function AiConfigPanel() {
  const { aiConfig, updateAiConfig } = useStore();
  const [activeTab, setActiveTab] = useState<'home' | 'providers' | 'models'>('home');

  // Provider Form State
  const [editingProviderId, setEditingProviderId] = useState<string | null>(null);
  const [providerName, setProviderName] = useState('');
  const [providerUrl, setProviderUrl] = useState('');
  const [providerKey, setProviderKey] = useState('');

  // Model Form State
  const [editingModelId, setEditingModelId] = useState<string | null>(null);
  const [modelId, setModelId] = useState('');
  const [modelName, setModelName] = useState('');
  const [modelProvider, setModelProvider] = useState(aiConfig.providers[0]?.id || '');
  const [modelFilter, setModelFilter] = useState('Off (Standard)');

  const handleEditProvider = (p: any) => {
    setEditingProviderId(p.id);
    setProviderName(p.name);
    setProviderUrl(p.baseUrl);
    setProviderKey(p.apiKey);
  };

  const handleEditModel = (m: any) => {
    setEditingModelId(m.id);
    setModelId(m.modelId);
    setModelName(m.name);
    setModelProvider(m.providerId);
    setModelFilter(m.contentFilter);
  };

  if (activeTab === 'providers') {
    return (
      <div className="flex flex-col font-sans space-y-4 animate-fade-in pb-4 text-xs">
        <div className="flex items-center justify-between shrink-0 mb-2">
          <button onClick={() => setActiveTab('home')} className="flex items-center gap-1.5 text-gray-500 hover:text-white transition">
             <X size={16} /> <span className="font-bold">Back</span>
          </button>
          <Database size={16} className="text-gray-600" />
        </div>

        <h2 className="text-[10px] font-mono tracking-wider text-gray-400 uppercase">Add New Provider</h2>
        
        <div className="bg-[#121417] border border-[#25282f] rounded-xl p-3.5 space-y-3.5">
          <div>
            <label className="block text-[10px] font-mono tracking-wider text-gray-500 mb-1.5 uppercase">Display Name</label>
            <input 
              type="text" 
              placeholder="e.g. OpenRouter" 
              value={providerName}
              onChange={e => setProviderName(e.target.value)}
              className="w-full bg-[#1b1c21] border border-[#333742] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 placeholder-gray-600"
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono tracking-wider text-gray-500 mb-1.5 uppercase">Base URL</label>
            <input 
              type="text" 
              placeholder="https://api.example.com/v1" 
              value={providerUrl}
              onChange={e => setProviderUrl(e.target.value)}
              className="w-full bg-[#1b1c21] border border-[#333742] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 placeholder-gray-600"
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono tracking-wider text-gray-500 mb-1.5 uppercase">API Key</label>
            <input 
              type="password" 
              placeholder="sk-..." 
              value={providerKey}
              onChange={e => setProviderKey(e.target.value)}
              className="w-full bg-[#1b1c21] border border-[#333742] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 placeholder-gray-600"
            />
          </div>
          <div className="flex gap-2 pt-1">
            <button 
              onClick={() => {
                if(!providerName || !providerUrl) return;
                if (editingProviderId) {
                  updateAiConfig({ 
                    providers: aiConfig.providers.map(p => p.id === editingProviderId ? { ...p, name: providerName, baseUrl: providerUrl, apiKey: providerKey } : p) 
                  });
                  setEditingProviderId(null);
                } else {
                  const newProvider = { id: Date.now().toString(), name: providerName, baseUrl: providerUrl, apiKey: providerKey };
                  updateAiConfig({ providers: [...aiConfig.providers, newProvider] });
                }
                setProviderName(''); setProviderUrl(''); setProviderKey('');
              }}
              className="flex-1 bg-blue-600/20 hover:bg-blue-600 text-blue-400 hover:text-white border border-blue-500/30 hover:border-transparent font-bold py-2 rounded-lg transition"
            >
              {editingProviderId ? 'Save Provider' : 'Add Provider'}
            </button>
            {editingProviderId && (
              <button 
                onClick={() => {
                  setEditingProviderId(null);
                  setProviderName(''); setProviderUrl(''); setProviderKey('');
                }}
                className="bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white font-bold py-2 px-3 rounded-lg transition"
              >
                Cancel
              </button>
            )}
          </div>
        </div>

        <h2 className="text-[10px] font-mono tracking-wider text-gray-400 uppercase pt-2">Configured Providers ({aiConfig.providers.length})</h2>
        <div className="space-y-2">
          {aiConfig.providers.map(p => (
            <div key={p.id} className="bg-[#121417] border border-[#25282f] rounded-xl p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-gray-300">{p.name}</h3>
                <div className="flex gap-1.5">
                  <button onClick={() => handleEditProvider(p)} className="p-1.5 bg-[#1b1c21] text-gray-400 rounded-lg hover:bg-gray-800 hover:text-white transition"><Edit2 size={13} /></button>
                  <button 
                    onClick={() => {
                      updateAiConfig({ providers: aiConfig.providers.filter(prov => prov.id !== p.id) });
                    }}
                    className="p-1.5 bg-red-500/10 text-red-400 hover:bg-red-500/20 rounded-lg transition"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
              <div className="text-[10px] text-blue-400 font-mono truncate">{p.baseUrl}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === 'models') {
    return (
      <div className="flex flex-col font-sans space-y-4 animate-fade-in pb-4 text-xs">
        <div className="flex items-center justify-between shrink-0 mb-2">
          <button onClick={() => setActiveTab('home')} className="flex items-center gap-1.5 text-gray-500 hover:text-white transition">
             <X size={16} /> <span className="font-bold">Back</span>
          </button>
          <Cpu size={16} className="text-gray-600" />
        </div>

        <h2 className="text-[10px] font-mono tracking-wider text-gray-400 uppercase">Add New Model</h2>
        
        <div className="bg-[#121417] border border-[#25282f] rounded-xl p-3.5 space-y-3.5">
          <div>
            <label className="block text-[10px] font-mono tracking-wider text-gray-500 mb-1.5 uppercase">Model ID</label>
            <input 
              type="text" 
              placeholder="e.g. google/gemini-2.5-flash" 
              value={modelId}
              onChange={e => setModelId(e.target.value)}
              className="w-full bg-[#1b1c21] border border-[#333742] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 placeholder-gray-600"
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono tracking-wider text-gray-500 mb-1.5 uppercase">Display Name</label>
            <input 
              type="text" 
              placeholder="My Gemini" 
              value={modelName}
              onChange={e => setModelName(e.target.value)}
              className="w-full bg-[#1b1c21] border border-[#333742] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 placeholder-gray-600"
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono tracking-wider text-gray-500 mb-1.5 uppercase">API Provider</label>
            <select 
              value={modelProvider}
              onChange={e => setModelProvider(e.target.value)}
              className="w-full bg-[#1b1c21] border border-[#333742] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50"
            >
              {aiConfig.providers.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-mono tracking-wider text-gray-500 mb-1.5 uppercase">Content Filter</label>
            <select 
              value={modelFilter}
              onChange={e => setModelFilter(e.target.value)}
              className="w-full bg-[#1b1c21] border border-[#333742] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50"
            >
              <option value="Off (Standard)">Off (Standard)</option>
              <option value="Low">Low</option>
              <option value="High">High</option>
            </select>
          </div>
          <div className="flex gap-2 pt-1">
            <button 
              onClick={() => {
                if(!modelId || !modelName) return;
                if (editingModelId) {
                  updateAiConfig({ 
                    models: aiConfig.models.map(m => m.id === editingModelId ? { ...m, modelId, name: modelName, providerId: modelProvider, contentFilter: modelFilter } : m) 
                  });
                  setEditingModelId(null);
                } else {
                  const newModel = { id: Date.now().toString(), modelId, name: modelName, providerId: modelProvider, contentFilter: modelFilter };
                  updateAiConfig({ models: [...aiConfig.models, newModel] });
                }
                setModelId(''); setModelName('');
              }}
              className="flex-1 bg-blue-600/20 hover:bg-blue-600 text-blue-400 hover:text-white border border-blue-500/30 hover:border-transparent font-bold py-2 rounded-lg transition"
            >
              {editingModelId ? 'Save' : 'Add Model'}
            </button>
            {editingModelId && (
              <button 
                onClick={() => {
                  setEditingModelId(null);
                  setModelId(''); setModelName('');
                }}
                className="bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white font-bold py-2 px-3 rounded-lg transition"
              >
                Cancel
              </button>
            )}
          </div>
        </div>

        <h2 className="text-[10px] font-mono tracking-wider text-gray-400 uppercase pt-2">Custom Models ({aiConfig.models.length})</h2>
        <div className="space-y-2">
          {aiConfig.models.map(m => (
            <div key={m.id} className="bg-[#121417] border border-[#25282f] rounded-xl p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-gray-300">{m.name}</h3>
                <div className="flex gap-1.5">
                  <button onClick={() => handleEditModel(m)} className="p-1.5 bg-[#1b1c21] text-gray-400 rounded-lg hover:bg-gray-800 hover:text-white transition"><Edit2 size={13} /></button>
                  <button 
                    onClick={() => {
                      updateAiConfig({ models: aiConfig.models.filter(mdl => mdl.id !== m.id) });
                    }}
                    className="p-1.5 bg-red-500/10 text-red-400 hover:bg-red-500/20 rounded-lg transition"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
              <div className="text-[10px] text-purple-400 font-mono truncate">{m.modelId}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Home Tab
  return (
    <div className="flex flex-col font-sans animate-fade-in pb-4">
      <div className="flex flex-col shrink-0 space-y-4">

        <button 
          onClick={() => setActiveTab('providers')}
          className="bg-[#121417] border border-[#25282f] rounded-xl p-3 flex items-center justify-between shadow-sm hover:bg-[#1b1c21] transition text-left"
        >
          <div className="flex items-center gap-3 w-full min-w-0">
            <div className="w-10 h-10 bg-blue-500/10 rounded-lg flex items-center justify-center text-blue-400 shrink-0 border border-blue-500/10">
              <Database size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-bold text-xs text-gray-200 truncate">API Providers</h3>
              <p className="text-[10px] text-gray-500 mt-0.5 truncate leading-relaxed">Configure keys for Gemini, OpenAI, and endpoints.</p>
            </div>
          </div>
          <ChevronRight size={16} className="text-gray-600 shrink-0 ml-1" />
        </button>

        <button 
          onClick={() => setActiveTab('models')}
          className="bg-[#121417] border border-[#25282f] rounded-xl p-3 flex items-center justify-between shadow-sm hover:bg-[#1b1c21] transition text-left"
        >
          <div className="flex items-center gap-3 w-full min-w-0">
            <div className="w-10 h-10 bg-purple-500/10 rounded-lg flex items-center justify-center text-purple-400 shrink-0 border border-purple-500/10">
              <Cpu size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-bold text-xs text-gray-200 truncate">Custom Models</h3>
              <p className="text-[10px] text-gray-500 mt-0.5 truncate leading-relaxed">Add and manage specific model IDs.</p>
            </div>
          </div>
          <ChevronRight size={16} className="text-gray-600 shrink-0 ml-1" />
        </button>

        <div className="pt-2">
          <h2 className="text-[10px] font-mono tracking-wider text-gray-400 mb-3 uppercase">AI Parameters</h2>
          
          <div className="bg-[#121417] p-3.5 rounded-xl border border-[#25282f] space-y-4">
            <div className="space-y-1.5">
              <div className="flex justify-between font-mono text-[11px]">
                <span className="text-gray-400">Creativity Threshold</span>
                <span className="text-blue-400 font-bold">{(aiConfig.temperature ?? 1.0).toFixed(1)}</span>
              </div>
              <input 
                type="range" 
                min="0" max="2" step="0.1" 
                value={aiConfig.temperature ?? 1.0}
                onChange={e => updateAiConfig({ temperature: parseFloat(e.target.value) })}
                className="w-full accent-blue-500 h-1 bg-gray-800 rounded-lg"
              />
              <p className="text-[9.5px] text-gray-500 leading-relaxed">Lower is focused, higher is creative.</p>
            </div>
            
            <div className="h-px bg-gray-800 w-full"></div>
            
            <div className="space-y-1.5">
              <div className="flex justify-between font-mono text-[11px]">
                <span className="text-gray-400">Top-P Filter</span>
                <span className="text-purple-400 font-bold">{(aiConfig.topP ?? 1.0).toFixed(2)}</span>
              </div>
              <input 
                type="range" 
                min="0" max="1" step="0.05" 
                value={aiConfig.topP ?? 1.0}
                onChange={e => updateAiConfig({ topP: parseFloat(e.target.value) })}
                className="w-full accent-purple-500 h-1 bg-gray-800 rounded-lg"
              />
              <p className="text-[9.5px] text-gray-500 leading-relaxed">Nucleus sampling: filters low probability tokens.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
