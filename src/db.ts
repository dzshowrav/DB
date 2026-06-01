import Dexie, { type EntityTable } from 'dexie';

export interface Workspace {
  id?: number;
  name: string;
  description: string;
  projectType: string;
  lastModified: number;
  projectGoals?: string;
  previousDecisions?: string[];
  
  // Environment & AI State
  openFileIds?: number[];
  activeFileId?: number | null;
  activeView?: 'chat' | 'editor' | 'preview' | 'workspaces' | 'deploy' | 'settings' | 'ai-config';
  activePersona?: string;
  actionMode?: 'chat' | 'build';
  selectedModel?: string;

  // Workspace-scoped Configurations
  aiConfig?: AiConfig;
  customPersonas?: { id: string; role: string; prompt: string; }[];
}

export interface FileModel {
  id?: number;
  workspaceId: number;
  name: string;
  content: string;
  lastModified: number;
}

export interface ChatMessage {
  id?: number;
  workspaceId: number;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export interface AiProvider {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
}

export interface AiModel {
  id: string;
  modelId: string;
  name: string;
  providerId: string;
  contentFilter: string;
}

export interface AiConfig {
  providers: AiProvider[];
  models: AiModel[];
  temperature: number;
  topP: number;
}

export interface UserPreference {
  id?: number;
  preferences: string[];
  aiConfig?: AiConfig;
}

class DroideBasicDatabase extends Dexie {
  workspaces!: EntityTable<Workspace, 'id'>;
  files!: EntityTable<FileModel, 'id'>;
  messages!: EntityTable<ChatMessage, 'id'>;
  userPreferences!: EntityTable<UserPreference, 'id'>;

  constructor() {
    super('DroideBasicDatabase');
    this.version(2).stores({
      workspaces: '++id, name, lastModified',
      files: '++id, workspaceId, name, lastModified',
      messages: '++id, workspaceId, timestamp',
      userPreferences: '++id'
    });
  }
}

export const db = new DroideBasicDatabase();

export const TEMPLATES = {
  BLANK: 'blank',
  TODO: 'todo',
  FIREBASE_AUTH: 'firebase_auth',
  FIRESTORE: 'firestore',
  PWA: 'pwa'
};

export async function createWorkspace(name: string, description: string, template: string) {
  const id = await db.workspaces.add({
    name,
    description,
    projectType: template,
    lastModified: Date.now(),
    previousDecisions: [],
  });

  // Automatically seed files according to project template, ensuring they never boot blank!
  if (template === TEMPLATES.TODO) {
    await addTodoTemplateFiles(id);
  } else if (template === TEMPLATES.FIREBASE_AUTH) {
    await addFirebaseAuthTemplateFiles(id);
  } else if (template === TEMPLATES.FIRESTORE) {
    await addFirestoreTemplateFiles(id);
  } else {
    await addBlankTemplateFiles(id);
  }

  return id;
}

export async function addBlankTemplateFiles(workspaceId: number) {
  await db.files.add({
    workspaceId,
    name: 'index.html',
    content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>App</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <h1>Hello World</h1>
  <p>Your local live compile sandbox workspace is ready.</p>
  <script src="script.js"></script>
</body>
</html>`,
    lastModified: Date.now()
  });
  await db.files.add({
    workspaceId,
    name: 'style.css',
    content: `body {
  font-family: system-ui, -apple-system, sans-serif;
  padding: 30px;
  background-color: #0f1115;
  color: #e2e8f0;
  text-align: center;
  margin-top: 100px;
}
h1 {
  color: #3b82f6;
  font-size: 2.5rem;
  margin-bottom: 10px;
}
p {
  color: #94a3b8;
  font-size: 1.1rem;
}`,
    lastModified: Date.now()
  });
  await db.files.add({
    workspaceId,
    name: 'script.js',
    content: `console.log("Ready");`,
    lastModified: Date.now()
  });
}

export async function addTodoTemplateFiles(workspaceId: number) {
  await db.files.add({
    workspaceId,
    name: 'index.html',
    content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Todo App</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="todo-card">
    <h1>Sticky Tasks</h1>
    <span class="sub">Droide SQLite Mock Engine</span>
    
    <div class="input-row">
      <input type="text" id="todo-input" placeholder="What task needs sorting?">
      <button id="add-btn">Add</button>
    </div>
    
    <ul id="todo-list"></ul>
  </div>
  <script src="script.js"></script>
</body>
</html>`,
    lastModified: Date.now()
  });
  await db.files.add({
    workspaceId,
    name: 'style.css',
    content: `body {
  font-family: system-ui, -apple-system, sans-serif;
  background-color: #0c0e12;
  color: #f3f4f6;
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100vh;
  margin: 0;
  padding: 10px;
}
.todo-card {
  background: #15181f;
  border: 1px border #242933;
  padding: 24px;
  border-radius: 20px;
  width: 100%;
  max-width: 360px;
  box-shadow: 0 10px 30px rgba(0,0,0,0.5);
}
h1 {
  font-size: 1.6rem;
  margin: 0 0 4px 0;
  color: #60a5fa;
}
.sub {
  font-size: 0.75rem;
  color: #6b7280;
  text-transform: uppercase;
  font-weight: bold;
  letter-spacing: 0.05em;
  display: block;
  margin-bottom: 20px;
}
.input-row {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}
input {
  flex: 1;
  background: #1e2430;
  border: 1px solid #2d3748;
  color: white;
  padding: 10px 14px;
  border-radius: 12px;
  outline: none;
  font-size: 0.9rem;
}
input:focus {
  border-color: #3b82f6;
}
button {
  background: #3b82f6;
  border: none;
  color: white;
  padding: 10px 18px;
  border-radius: 12px;
  font-weight: bold;
  cursor: pointer;
  transition: opacity 0.2s;
}
button:hover {
  opacity: 0.9;
}
ul {
  list-style: none;
  padding: 0;
  margin: 0;
}
li {
  background: #1e2430;
  padding: 12px 16px;
  border-radius: 12px;
  margin-bottom: 8px;
  font-size: 0.9rem;
  border-left: 4px solid #3b82f6;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
li span.del {
  color: #ef4444;
  cursor: pointer;
  font-weight: bold;
}`,
    lastModified: Date.now()
  });
  await db.files.add({
    workspaceId,
    name: 'script.js',
    content: `const input = document.getElementById("todo-input");
const btn = document.getElementById("add-btn");
const list = document.getElementById("todo-list");

btn.addEventListener("click", () => {
  if (!input.value.trim()) return;
  const li = document.createElement("li");
  
  const span = document.createElement("span");
  span.textContent = input.value;
  li.appendChild(span);
  
  const del = document.createElement("span");
  del.textContent = "×";
  del.className = "del";
  del.addEventListener("click", () => li.remove());
  li.appendChild(del);
  
  list.appendChild(li);
  input.value = "";
});`,
    lastModified: Date.now()
  });
}

export async function addFirebaseAuthTemplateFiles(workspaceId: number) {
  await db.files.add({
    workspaceId,
    name: 'index.html',
    content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Firebase Auth Sandbox</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="auth-card">
    <div class="header">
      <h2>DROID SECURE</h2>
      <p>Firebase Authentication sandbox</p>
    </div>
    
    <div class="input-group">
      <label>Email Address</label>
      <input type="email" id="email" placeholder="you@domain.com">
    </div>
    <div class="input-group">
      <label>Password</label>
      <input type="password" id="password" placeholder="••••••••">
    </div>

    <div class="actions">
      <button id="btn-login" class="btn-primary">Sign In</button>
      <button id="btn-signup" class="btn-secondary">Register</button>
    </div>

    <div id="status" class="status-msg">State: Disconnected</div>
  </div>
  <script src="script.js"></script>
</body>
</html>`,
    lastModified: Date.now()
  });
  await db.files.add({
    workspaceId,
    name: 'style.css',
    content: `body {
  font-family: system-ui, -apple-system, sans-serif;
  background-color: #0c0e12;
  color: #f3f4f6;
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100vh;
  margin: 0;
}
.auth-card {
  background: #15181f;
  padding: 28px;
  border-radius: 24px;
  width: 90%;
  max-width: 340px;
  box-shadow: 0 12px 36px rgba(0,0,0,0.6);
  border: 1px solid #242933;
}
.header {
  text-align: center;
  margin-bottom: 24px;
}
h2 {
  color: #f59e0b;
  margin: 0;
  font-size: 1.5rem;
  letter-spacing: 0.05em;
}
p {
  color: #6b7280;
  margin: 4px 0 0 0;
  font-size: 0.8rem;
}
.input-group {
  margin-bottom: 16px;
}
label {
  display: block;
  font-size: 0.75rem;
  text-transform: uppercase;
  color: #9ca3af;
  margin-bottom: 6px;
  font-weight: bold;
  letter-spacing: 0.03em;
}
input {
  width: 100%;
  box-sizing: border-box;
  background: #1e2430;
  border: 1px solid #2d3748;
  color: white;
  padding: 10px 14px;
  border-radius: 12px;
  outline: none;
  font-size: 0.9rem;
}
input:focus {
  border-color: #f59e0b;
}
.actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 24px;
}
button {
  width: 100%;
  padding: 12px;
  border-radius: 12px;
  font-weight: bold;
  cursor: pointer;
  border: none;
  transition: all 0.2s;
}
.btn-primary {
  background: #f59e0b;
  color: black;
}
.btn-primary:hover {
  background: #d97706;
}
.btn-secondary {
  background: transparent;
  color: #f59e0b;
  border: 1px solid #f59e0b;
}
.btn-secondary:hover {
  background: rgba(245, 158, 11, 0.1);
}
.status-msg {
  text-align: center;
  margin-top: 16px;
  font-size: 0.75rem;
  color: #8b5cf6;
  background: rgba(139, 92, 246, 0.15);
  padding: 8px;
  border-radius: 8px;
}`,
    lastModified: Date.now()
  });
  await db.files.add({
    workspaceId,
    name: 'script.js',
    content: `const email = document.getElementById("email");
const password = document.getElementById("password");
const loginBtn = document.getElementById("btn-login");
const signupBtn = document.getElementById("btn-signup");
const status = document.getElementById("status");

loginBtn.addEventListener("click", () => {
  if (!email.value || !password.value) {
    status.innerText = "Please fill in all blanks!";
    return;
  }
  status.innerText = "Simulating Firebase Sign In...";
  setTimeout(() => {
    status.innerText = "Welcome! Signed in as " + email.value;
    status.style.color = "#10b981";
  }, 1000);
});

signupBtn.addEventListener("click", () => {
  if (!email.value || !password.value) {
    status.innerText = "Please fill in all blanks!";
    return;
  }
  status.innerText = "Simulating Firebase User Creation...";
  setTimeout(() => {
    status.innerText = "Registration complete for " + email.value;
    status.style.color = "#10b981";
  }, 1000);
});`,
    lastModified: Date.now()
  });
}

export async function addFirestoreTemplateFiles(workspaceId: number) {
  await db.files.add({
    workspaceId,
    name: 'index.html',
    content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Firestore Ledger</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="ledger-card">
    <div class="header">
      <h2>FIRESTORE CLOUD</h2>
      <span class="badge">Realtime State Synced</span>
    </div>

    <div class="field-box">
      <input type="text" id="record-text" placeholder="Type a message block...">
      <button id="add-btn">Add Doc</button>
    </div>

    <div class="list-wrapper">
      <h4>Active Collection: /messages/</h4>
      <ul id="records-list"></ul>
    </div>
  </div>
  <script src="script.js"></script>
</body>
</html>`,
    lastModified: Date.now()
  });
  await db.files.add({
    workspaceId,
    name: 'style.css',
    content: `body {
  font-family: system-ui, -apple-system, sans-serif;
  background-color: #0c0e12;
  color: #f3f4f6;
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100vh;
  margin: 0;
}
.ledger-card {
  background: #15181f;
  padding: 24px;
  border-radius: 24px;
  width: 90%;
  max-width: 360px;
  box-shadow: 0 12px 36px rgba(0,0,0,0.6);
  border: 1px solid #242933;
}
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}
h2 {
  color: #a78bfa;
  margin: 0;
  font-size: 1.15rem;
  letter-spacing: 0.05em;
}
.badge {
  font-size: 0.65rem;
  background: rgba(167, 139, 250, 0.15);
  color: #c084fc;
  padding: 4px 8px;
  border-radius: 50px;
  font-weight: 700;
}
.field-box {
  display: flex;
  gap: 8px;
  margin-bottom: 20px;
}
input {
  box-sizing: border-box;
  flex: 1;
  background: #1e2430;
  border: 1px solid #2d3748;
  color: white;
  padding: 10px 14px;
  border-radius: 12px;
  outline: none;
  font-size: 0.9rem;
}
input:focus {
  border-color: #a78bfa;
}
button {
  background: #8b5cf6;
  border: none;
  color: white;
  padding: 10px 18px;
  border-radius: 12px;
  font-weight: bold;
  cursor: pointer;
  transition: background 0.2s;
}
button:hover {
  background: #7c3aed;
}
.list-wrapper h4 {
  font-size: 0.7rem;
  color: #6b7280;
  text-transform: uppercase;
  margin: 0 0 10px 0;
  letter-spacing: 0.05em;
}
ul {
  list-style: none;
  padding: 0;
  margin: 0;
  max-height: 200px;
  overflow-y: auto;
}
li {
  background: #1e2430;
  padding: 12px;
  border-radius: 12px;
  margin-bottom: 8px;
  font-size: 0.85rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-left: 3px solid #8b5cf6;
}
.time {
  font-size: 0.65rem;
  color: #6b7280;
}`,
    lastModified: Date.now()
  });
  await db.files.add({
    workspaceId,
    name: 'script.js',
    content: `const textInput = document.getElementById("record-text");
const addBtn = document.getElementById("add-btn");
const list = document.getElementById("records-list");

addBtn.addEventListener("click", () => {
  if (!textInput.value.trim()) return;
  
  const li = document.createElement("li");
  
  const span = document.createElement("span");
  span.textContent = textInput.value;
  li.appendChild(span);
  
  const time = document.createElement("span");
  time.textContent = "Synced";
  time.className = "time";
  li.appendChild(time);
  
  list.insertBefore(li, list.firstChild);
  textInput.value = "";
});`,
    lastModified: Date.now()
  });
}

export async function deleteWorkspace(id: number) {
  await db.workspaces.delete(id);
  await db.files.where('workspaceId').equals(id).delete();
  await db.messages.where('workspaceId').equals(id).delete();
}

export async function duplicateWorkspace(id: number) {
  const ws = await db.workspaces.get(id);
  if (!ws) throw new Error('Workspace not found');

  const newWorkspaceId = await db.workspaces.add({
    ...ws,
    id: undefined,
    name: `${ws.name} (Copy)`,
    lastModified: Date.now()
  });

  const files = await db.files.where('workspaceId').equals(id).toArray();
  for (const file of files) {
    await db.files.add({
      ...file,
      id: undefined,
      workspaceId: newWorkspaceId,
      lastModified: Date.now()
    });
  }

  const messages = await db.messages.where('workspaceId').equals(id).toArray();
  for (const msg of messages) {
    await db.messages.add({
      ...msg,
      id: undefined,
      workspaceId: newWorkspaceId
    });
  }

  return newWorkspaceId;
}

export async function initDefaultWorkspace() {
  const first = await db.workspaces.orderBy('id').first();
  return first?.id;
}
