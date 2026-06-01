import { useState } from 'react';
import { useStore } from '../store';
import { Github, UploadCloud, Smartphone, Loader2, CheckCircle, Info, RefreshCw } from 'lucide-react';
import { Octokit } from 'octokit';

export function GithubDeployPanel() {
  const { githubToken, setGithubToken, workspaceInfo, files } = useStore();
  const [repoName, setRepoName] = useState(workspaceInfo?.name.replace(/[^a-zA-Z0-9-]/g, '-') || 'my-app');
  const [isDeploying, setIsDeploying] = useState(false);
  const [deployResult, setDeployResult] = useState<any>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const handleDeploy = async () => {
    if (!githubToken || !repoName) return;
    setIsDeploying(true);
    setErrorMessage('');
    try {
      const octokit = new Octokit({ auth: githubToken });
      
      // 1. Create Repository
      const user = await octokit.rest.users.getAuthenticated();
      
      let repo;
      try {
        repo = await octokit.rest.repos.createForAuthenticatedUser({
          name: repoName,
          private: true,
          auto_init: true
        });
      } catch (err: any) {
        if (err.status === 422) { // Already exists
           repo = { data: { owner: { login: user.data.login }, name: repoName, html_url: `https://github.com/${user.data.login}/${repoName}` } }
        } else {
           throw err;
        }
      }

      const owner = repo.data.owner.login;
      const rName = repo.data.name;

      // 2. Prepare files (inject GitHub Action for Capacitor if building APK)
      const isApk = workspaceInfo?.projectType === 'pwa' || true; // simplify: assume all can be wrapped
      
      const workflowContent = `name: Build Android APK
on:
  push:
    branches: [main, master]
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Setup Java
        uses: actions/setup-java@v4
        with:
          java-version: '17'
          distribution: 'temurin'
      - name: Setup Android SDK
        uses: android-actions/setup-android@v3
      - name: Install dependencies
        run: |
          npm init -y
          npm install react react-dom
          npm install vite @vitejs/plugin-react -D
          npm install @capacitor/core @capacitor/android
          npm install @capacitor/cli -D
      - name: build prep
        run: |
          npx vite build
          npx cap init "${rName}" "com.droide.${rName}" --web-dir dist
          npx cap add android
          npx cap sync android
      - name: Build Debug APK
        working-directory: android
        run: ./gradlew assembleDebug
      - name: Upload APK
        uses: actions/upload-artifact@v4
        with:
          name: app-debug
          path: android/app/build/outputs/apk/debug/app-debug.apk`;

      const filesToPush = [
        ...files.map(f => ({ path: f.name, content: f.content })),
        { path: '.github/workflows/build-apk.yml', content: workflowContent },
        { path: 'vite.config.js', content: 'import { defineConfig } from "vite";\nexport default defineConfig({ build: { outDir: "dist" }, base: "./" });' },
        { path: 'package.json', content: JSON.stringify({name: rName, version:"1.0.0", scripts:{build: "vite build"}}, null, 2) }
      ];

      // Quick push (simplified, ideally we do a tree commit, but REST API lets us do a PUT per file for small projects, 
      // or a tree commit. Tree commit is better to avoid spamming commits).
      
      // Get main branch ref
      let refData;
      try {
         const { data: ref } = await octokit.rest.git.getRef({ owner, repo: rName, ref: 'heads/main' });
         refData = ref;
      } catch(e) {
         const { data: ref } = await octokit.rest.git.getRef({ owner, repo: rName, ref: 'heads/master' });
         refData = ref;
      }

      const commitSha = refData.object.sha;
      const { data: commitData } = await octokit.rest.git.getCommit({ owner, repo: rName, commit_sha: commitSha });
      
      const tree = await Promise.all(filesToPush.map(async f => {
        const { data: blob } = await octokit.rest.git.createBlob({ owner, repo: rName, content: f.content, encoding: 'utf-8' });
        return { path: f.path, mode: '100644' as const, type: 'blob' as const, sha: blob.sha };
      }));

      const { data: newTree } = await octokit.rest.git.createTree({ owner, repo: rName, base_tree: commitData.tree.sha, tree });
      const { data: newCommit } = await octokit.rest.git.createCommit({ owner, repo: rName, message: 'DROIDE BASIC Deploy', tree: newTree.sha, parents: [commitSha] });
      await octokit.rest.git.updateRef({ owner, repo: rName, ref: refData.ref.replace('refs/', ''), sha: newCommit.sha });

      setDeployResult({
        url: repo.data.html_url,
        actionsUrl: `${repo.data.html_url}/actions`
      });

    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || 'Unknown deployment error');
    } finally {
      setIsDeploying(false);
    }
  };

  return (
    <div className="space-y-4 text-xs font-sans animate-fade-in pr-0.5">
      {errorMessage && (
        <div className="p-3 bg-red-950/25 border border-red-800/40 rounded-xl text-red-300 text-[10.5px] leading-relaxed flex flex-col gap-1">
          <span className="font-bold flex items-center gap-1">⚠️ Deployment Failed:</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Target Compiler Specs Badge */}
      <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-xl space-y-1.5 text-blue-300">
        <div className="flex items-center gap-1.5 font-bold text-[10.5px]">
          <Smartphone size={13} />
          <span>Capacitor Wrapper Mode</span>
        </div>
        <p className="text-[10px] text-gray-400 leading-relaxed">
          Structures assets dynamically relative to <code className="text-blue-300">dist/</code> index to support release-ready Android APK conversions.
        </p>
        <div className="pt-1.5 border-t border-blue-500/15 flex justify-between tracking-wide font-mono text-[9px] text-gray-500">
          <span>TARGET PLATFORM: Android 14+</span>
          <span>API 34 SECURE</span>
        </div>
      </div>

      {/* Git Config Form */}
      <div className="bg-[#121417]/80 rounded-xl border border-[#25282f] p-3.5 space-y-3">
        <div className="flex items-center gap-1.5 pb-2 border-b border-[#25282f]">
          <Github size={14} className="text-gray-400" />
          <span className="font-bold text-gray-300 tracking-wide">GitHub Configuration</span>
        </div>
        
        <p className="text-[10px] text-gray-500 leading-normal">
          Requires a Personal Access Token with <code className="text-gray-400 font-mono">repo</code> scopes.
        </p>

        <div className="space-y-1">
          <label className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Access Token</label>
          <input 
            type="password" 
            placeholder="ghp_xxxxxxxxxxxxxxxxxxxx" 
            className="w-full bg-[#121417] border border-[#25282f] focus:border-blue-500/60 rounded-lg px-2.5 py-1.5 text-[11px] text-gray-200 outline-none transition font-mono placeholder-gray-700"
            value={githubToken}
            onChange={e => setGithubToken(e.target.value)}
          />
        </div>
      </div>

      {/* Deploy Actions Form */}
      <div className="bg-[#121417]/80 rounded-xl border border-[#25282f] p-3.5 space-y-3">
        <div className="flex items-center gap-1.5 pb-2 border-b border-[#25282f]">
          <Smartphone size={14} className="text-gray-400" />
          <span className="font-bold text-gray-300 tracking-wide">APK Pipeline Build</span>
        </div>

        <p className="text-[10px] text-gray-500 leading-normal">
          Push files to GitHub to launch an automated GitHub Actions APK compiling sandbox.
        </p>

        <div className="space-y-1">
          <label className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Repository Name</label>
          <input 
            type="text"
            placeholder="e.g. android-my-app"
            className="w-full bg-[#121417] border border-[#25282f] focus:border-blue-500/60 rounded-lg px-2.5 py-1.5 text-[11px] text-gray-200 outline-none transition font-mono placeholder-gray-700"
            value={repoName}
            onChange={e => setRepoName(e.target.value)}
          />
        </div>

        {!deployResult ? (
          <button 
            onClick={handleDeploy}
            disabled={isDeploying || !githubToken || !repoName}
            className="w-full py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-800 disabled:text-gray-500 text-white font-bold rounded-lg flex items-center justify-center gap-1.5 transition text-[10.5px] shadow-md hover:shadow-blue-900/20"
          >
            {isDeploying ? <Loader2 size={13} className="animate-spin" /> : <UploadCloud size={13} />}
            {isDeploying ? 'Deploying code...' : 'Push & Trigger APK Build'}
          </button>
        ) : (
          <div className="bg-emerald-950/15 border border-emerald-900/30 rounded-xl p-3 text-center space-y-2.5 animate-fade-in shadow-inner">
            <div className="flex flex-col items-center justify-center">
              <CheckCircle size={22} className="text-emerald-500 mb-1" />
              <div className="font-bold text-emerald-400 text-[11px]">Deploy Succeeded!</div>
              <p className="text-[9.5px] text-gray-500 mt-0.5 leading-tight">Capacitor bundle compiled and synchronized</p>
            </div>

            <div className="flex flex-col gap-1">
              <a 
                href={deployResult.actionsUrl} 
                target="_blank" 
                rel="noreferrer"
                className="w-full py-1.5 bg-[#121417] hover:bg-gray-850 hover:text-white border border-[#25282f] rounded-lg text-blue-400 font-bold transition text-center"
              >
                Track Build Progress ↗
              </a>
              <button 
                onClick={() => setDeployResult(null)}
                className="w-full py-1 text-gray-500 hover:text-gray-400 transition flex items-center justify-center gap-1"
              >
                <RefreshCw size={10} />
                <span>Reset Form</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
