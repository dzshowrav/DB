import { useState } from 'react';
import { 
  Rocket, 
  FolderPlus, 
  Sparkles, 
  Smartphone, 
  Database, 
  KeyRound, 
  Layers, 
  Check, 
  ArrowRight,
  Tv,
  HelpCircle,
  Code2
} from 'lucide-react';
import { createWorkspace } from '../db';
import { useStore } from '../store';
import { BrandLogo } from './BrandLogo';

interface StartingHomepageProps {
  onProjectCreated: (id: number) => void;
  loadWorkspacesList: () => Promise<void>;
}

export function StartingHomepage({ onProjectCreated, loadWorkspacesList }: StartingHomepageProps) {
  const { loadWorkspace, setActiveView } = useStore();
  const [name, setName] = useState('My First Awesome App');
  const [desc, setDesc] = useState('A highly optimized mobile app built with React & Material You');
  const [template, setTemplate] = useState('blank');
  const [isCreating, setIsCreating] = useState(false);
  const [creatorStep, setCreatorStep] = useState<'welcome' | 'setup'>('welcome');

  const templatesList = [
    {
      id: 'blank',
      title: 'Blank Canvas',
      desc: 'Starts with a minimal index.html, style.css, and script.js ready for pure customization.',
      icon: <Layers size={18} className="text-blue-400" />,
      tag: 'RECOMMENDED'
    },
    {
      id: 'todo',
      title: 'Interactive Todo list',
      desc: 'Pre-loaded with a modern task manager interface, complete with items and interactive check controls.',
      icon: <Smartphone size={18} className="text-emerald-400" />,
      tag: 'POPULAR'
    },
    {
      id: 'firebase_auth',
      title: 'Firebase Authentication',
      desc: 'Includes structural secure setup for user login, registration, and remote token handling.',
      icon: <KeyRound size={18} className="text-amber-400" />,
      tag: 'BACKEND'
    },
    {
      id: 'firestore',
      title: 'Firestore Cloud Storage',
      desc: 'Integrated with Cloud Firestore database configuration to support safe persistent JSON storage.',
      icon: <Database size={18} className="text-purple-400" />,
      tag: 'DATABASE'
    }
  ];

  const handleCreate = async () => {
    if (!name.trim()) return;
    setIsCreating(true);
    try {
      const id = await createWorkspace(
        name.trim(), 
        desc.trim() || 'A customized project workspace', 
        template
      );
      await loadWorkspace(id);
      await loadWorkspacesList();
      setActiveView('editor');
      onProjectCreated(id);
    } catch (err) {
      console.error(err);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="h-full w-full bg-[#111317] overflow-y-auto flex items-center justify-center p-4 sm:p-6 md:p-8 select-none font-sans text-gray-200">
      <div className="max-w-xl w-full bg-[#16191f] border border-[#252830] rounded-3xl p-5 sm:p-7 md:p-8 shadow-[0_12px_40px_rgba(0,0,0,0.6)] space-y-6 sm:space-y-8 relative overflow-hidden animate-fade-in">
        
        {/* Background ambient mesh */}
        <div className="absolute top-0 right-0 w-48 h-48 bg-blue-500/5 rounded-full blur-[80px] pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-purple-500/5 rounded-full blur-[80px] pointer-events-none" />

        {/* Brand Header */}
        <div className="flex items-center gap-3 pb-4 border-b border-[#252830]/60">
          <div className="w-10 h-10 rounded-xl bg-[#1c1e22] flex items-center justify-center shadow-md border border-[#252830]">
            <BrandLogo size={32} />
          </div>
          <div>
            <span className="font-mono text-[9.5px] font-bold text-[#d08970] tracking-widest uppercase">System Initialized</span>
            <h1 className="text-lg font-bold text-white tracking-tight">DROID BASIC</h1>
          </div>
        </div>

        {creatorStep === 'welcome' ? (
          <div className="space-y-6 animate-fade-in">
            {/* Value cards */}
            <div className="space-y-4">
              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
                <Sparkles className="text-yellow-400 shrink-0" size={24} />
                Create your first mobile project
              </h2>
              <p className="text-xs sm:text-sm text-gray-400 leading-relaxed font-sans">
                DROID BASIC offers a fully isolated local compilation sandbox. Build high-fidelity mobile-first widgets, debug runtime components, and compile native Android packages effortlessly.
              </p>
            </div>

            {/* Quick Tutorial Rules */}
            <div className="bg-[#121417]/85 border border-[#252830] rounded-2.5xl p-4 space-y-3.5">
              <div className="flex items-center gap-1.5 font-bold text-gray-300 font-mono text-[10.5px] uppercase tracking-wider">
                <HelpCircle size={14} className="text-blue-400" />
                <span>How the Creation System Works</span>
              </div>
              
              <div className="grid grid-cols-1 gap-3.5 text-[11px] leading-relaxed text-gray-400">
                <div className="flex gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold font-mono text-[10px] shrink-0 mt-0.5">1</div>
                  <div>
                    <strong className="text-gray-300">Choose a Template Schema</strong>
                    <p className="text-gray-500 text-[10.5px]">Select form schemas with optimized index layouts, custom stylings, and preset module files.</p>
                  </div>
                </div>

                <div className="flex gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold font-mono text-[10px] shrink-0 mt-0.5">2</div>
                  <div>
                    <strong className="text-gray-300">Instant Sandbox Isolation</strong>
                    <p className="text-gray-500 text-[10.5px]">Creating a project unlocks the file tree editor, offline-safe database syncing, dynamic code editing, and Git pipelines.</p>
                  </div>
                </div>

                <div className="flex gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold font-mono text-[10px] shrink-0 mt-0.5">3</div>
                  <div>
                    <strong className="text-gray-300">Android APK Wrapper Integration</strong>
                    <p className="text-gray-500 text-[10.5px]">Files leverage automatic relative-paths linking configured for immediate compilation via Capacitor wrapper layers.</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Next Action Button */}
            <button
              onClick={() => setCreatorStep('setup')}
              className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white font-bold rounded-xl flex items-center justify-center gap-2 transition shadow-lg shadow-blue-900/15 text-xs uppercase tracking-wider"
            >
              <span>Get Started & Create App</span>
              <ArrowRight size={14} />
            </button>
          </div>
        ) : (
          <div className="space-y-5 animate-fade-in">
            <h2 className="text-base font-black text-white tracking-tight flex items-center gap-1.5 pb-2 border-b border-[#252830]/30 mr-1">
              <FolderPlus className="text-blue-500" size={18} />
              Set Project Metadata
            </h2>

            {/* Inputs */}
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Project Name</label>
                <input 
                  type="text" 
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. My Smart Tracker"
                  className="w-full bg-[#121417] border border-[#252830] focus:border-blue-500/60 rounded-xl px-3.5 py-2.5 text-xs text-gray-200 outline-none transition"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Project Description</label>
                <input 
                  type="text" 
                  value={desc}
                  onChange={e => setDesc(e.target.value)}
                  placeholder="App purpose, platform details"
                  className="w-full bg-[#121417] border border-[#252830] focus:border-blue-500/60 rounded-xl px-3.5 py-2.5 text-xs text-gray-200 outline-none transition"
                />
              </div>
            </div>

            {/* Template Selection */}
            <div className="space-y-1.5 pb-1">
              <label className="text-[10px] uppercase font-bold text-gray-500 tracking-wider block">Select Sandbox Template</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {templatesList.map((tmpl) => {
                  const isSelected = template === tmpl.id;
                  return (
                    <button
                      key={tmpl.id}
                      type="button"
                      onClick={() => setTemplate(tmpl.id)}
                      className={`p-3 rounded-2xl border text-left transition relative flex flex-col justify-between h-[90px] ${
                        isSelected 
                          ? 'bg-[#1e2532]/40 border-blue-500/60 text-white' 
                          : 'bg-[#121417] border-[#252830] text-gray-400 hover:bg-[#15181f]'
                      }`}
                    >
                      <div className="flex justify-between items-start w-full">
                        <div className={`p-1.5 rounded-lg ${isSelected ? 'bg-blue-500/10' : 'bg-[#1a1c21]'}`}>
                          {tmpl.icon}
                        </div>
                        <span className={`text-[8px] font-mono font-bold px-1 rounded ${
                          isSelected ? 'bg-blue-500/15 text-blue-400' : 'bg-gray-800 text-gray-500'
                        }`}>
                          {tmpl.tag}
                        </span>
                      </div>
                      <div className="mt-1">
                        <span className="font-bold text-[10.5px] block leading-tight">{tmpl.title}</span>
                        <span className="text-[8.5px] text-gray-500 font-sans leading-none line-clamp-1 block mt-0.5">{tmpl.desc}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Final Action Buttons */}
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCreatorStep('welcome')}
                className="px-4 py-3 bg-[#121417] hover:bg-[#1a1d24] border border-[#252830] hover:border-gray-700 text-gray-400 hover:text-white text-xs font-bold rounded-xl transition"
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleCreate}
                disabled={isCreating || !name.trim()}
                className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] disabled:bg-gray-800 disabled:text-gray-500 text-white font-bold rounded-xl flex items-center justify-center gap-1.5 transition text-xs uppercase tracking-wider"
              >
                {isCreating ? 'Structuring app...' : 'Initialize & Unlock Features'}
                <Rocket size={13} />
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
