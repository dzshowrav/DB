import { useState } from 'react';
import { useStore } from '../store';
import { db } from '../db';
import { 
  UserPlus, 
  Database, 
  Save, 
  Check, 
  Flame 
} from 'lucide-react';

export function SettingsPanel() {
  const { addCustomPersona } = useStore();
  const [newId, setNewId] = useState('');
  const [newRole, setNewRole] = useState('');
  const [isSaved, setIsSaved] = useState(false);
  const [showFirebaseInfo, setShowFirebaseInfo] = useState(false);

  const handleAddPersona = () => {
    if (!newId || !newRole) return;
    addCustomPersona({ id: newId.toUpperCase(), role: newRole, prompt: newRole });
    setNewId('');
    setNewRole('');
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  const handleFactoryReset = async () => {
    if (confirm('Are you absolutely sure you want to clear all workspaces and active projects inside storage? This is irreversible.')) {
      await db.delete();
      window.location.reload();
    }
  };

  return (
    <div className="space-y-4 text-xs font-sans animate-fade-in">
      
      {/* SECTION 1: CUSTOM PERSONA CREATOR */}
      <div className="space-y-2">
        <span className="text-[10px] text-gray-400 font-mono tracking-wider uppercase">Custom AI Persona Creator</span>
        
        <div className="bg-[#121417] p-3 rounded-xl border border-[#25282f] space-y-3">
          <p className="text-[10.5px] text-gray-400 leading-normal">
            Define a new AI Persona to fulfill custom architecture roles or framework queries.
          </p>

          <div className="space-y-2">
            <div>
              <label className="block text-[9.5px] font-semibold text-gray-500 uppercase tracking-widest font-mono mb-1">
                Name / Keyword
              </label>
              <input 
                type="text" 
                placeholder="e.g. SENSEI"
                className="w-full bg-[#1b1c21] border border-[#2d3139] rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-purple-500/50 placeholder-gray-600 font-mono transition"
                value={newId}
                onChange={e => setNewId(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-[9.5px] font-semibold text-gray-500 uppercase tracking-widest font-mono mb-1">
                Expert Prompt Description
              </label>
              <textarea 
                placeholder="e.g. Vue.js expert, strict TypeScript architect"
                className="w-full bg-[#1b1c21] border border-[#2d3139] rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-purple-500/50 placeholder-gray-600 h-16 resize-none transition"
                value={newRole}
                onChange={e => setNewRole(e.target.value)}
              />
            </div>

            <button 
              onClick={handleAddPersona}
              disabled={!newId || !newRole}
              className="w-full py-2 bg-gradient-to-r from-purple-650/15 to-purple-600/10 hover:from-purple-600/35 border border-purple-500/20 hover:border-purple-500 text-purple-300 hover:text-white disabled:from-transparent disabled:bg-gray-800 disabled:text-gray-500 disabled:border-transparent font-bold rounded-lg transition duration-150 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isSaved ? <Check size={13} /> : <UserPlus size={13} />}
              <span>{isSaved ? 'Persona Saved!' : 'Save AI Persona'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 2: FIREBASE INTEGRATION */}
      <div className="space-y-2">
        <span className="text-[10px] text-gray-400 font-mono tracking-wider uppercase">Services Integration</span>
        
        <div className="bg-[#121417] p-3 rounded-xl border border-[#25282f] space-y-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-orange-400 font-mono">
            <Flame size={14} className="fill-orange-400/10 font-bold" />
            <span>Firebase Full-Stack Support</span>
          </div>
          <p className="text-[10.5px] text-gray-400 leading-relaxed leading-[1.3]">
            Instantly prepare persistent document systems or authentication layers inside sandboxed compilation.
          </p>

          <button 
            onClick={() => setShowFirebaseInfo(!showFirebaseInfo)}
            className="w-full py-2 bg-orange-650/10 hover:bg-orange-600/20 hover:text-orange-300 text-orange-400 font-bold border border-orange-500/20 rounded-lg transition duration-150 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            Guided Setup Blueprint
          </button>

          {showFirebaseInfo && (
            <div className="mt-2 p-3 bg-orange-500/5 border border-orange-500/15 rounded-lg text-[10.5px] leading-relaxed text-orange-200 animate-fade-in space-y-2">
              <div className="font-semibold text-orange-400/90 flex items-center gap-1 font-mono">
                <span>🔥 Steps to bootstrap Firebase:</span>
              </div>
              <ol className="list-decimal list-inside space-y-1 text-gray-300 text-[10px] leading-relaxed pl-1 font-sans">
                <li>Swipe open the sidebar menu and select <strong className="text-white">AI Copilot</strong>.</li>
                <li>Tap the persona chip at top-left and select <strong className="text-white font-mono">BLAZE (Firebase Expert)</strong>.</li>
                <li>Type <span className="text-white bg-black/40 px-1 rounded font-mono font-bold">"Initialize Firebase Auth and Firestore"</span> and submit.</li>
              </ol>
              <p className="text-[9.5px]/relaxed text-gray-500 font-sans">
                Our intelligence agent will automatically inject Firebase boilerplate, Firestore schemas, and Firestore security rules.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* SECTION 3: STORAGE UTILITIES */}
      <div className="space-y-2">
        <span className="text-[10px] text-gray-400 font-mono tracking-wider uppercase">Storage Utilities</span>
        
        <div className="bg-[#121417] p-3 rounded-xl border border-[#25282f] space-y-2">
          <button
            onClick={handleFactoryReset}
            className="w-full py-2.5 bg-red-650/15 hover:bg-red-600 text-red-400 hover:text-white font-bold rounded-lg border border-red-500/25 transition duration-200 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Database size={13} />
            <span>Factory Erase DB</span>
          </button>
          <p className="text-[9.5px] text-gray-500 text-center leading-relaxed">
            Completely reinstates local sandbox database blocks to brand new install states.
          </p>
        </div>
      </div>

      {/* SECTION 4: SYSTEM SPECIFICATIONS */}
      <div className="space-y-2">
        <span className="text-[10px] text-gray-400 font-mono tracking-wider uppercase">System Specifications</span>
        
        <div className="bg-[#121417] p-3 rounded-xl border border-[#25282f] space-y-1.5 font-mono text-[9px] text-gray-500">
          <div className="flex justify-between">
            <span>Engine Brand</span>
            <span className="text-gray-300 font-bold uppercase">DROID BASIC</span>
          </div>
          <div className="flex justify-between">
            <span>Vite Sandbox Engine</span>
            <span className="text-gray-300">v6.1 - Active</span>
          </div>
          <div className="flex justify-between">
            <span>Persistence Tier</span>
            <span className="text-gray-300">Dexie.js Offline</span>
          </div>
          <div className="flex justify-between">
            <span>APK Release Hook</span>
            <span className="text-gray-300">Signed Keystore Enabled</span>
          </div>
        </div>
      </div>

    </div>
  );
}
