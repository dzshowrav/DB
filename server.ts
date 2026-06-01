import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // AI API Route
  app.post('/api/chat', async (req, res) => {
    try {
      const { messages, context, model, apiConfig } = req.body;
      const apiKey = apiConfig?.apiKey || process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({ error: 'API key is not configured.' });
      }
      
      const customConfig: any = { apiKey };
      if (apiConfig?.baseUrl) {
        customConfig.baseUrl = apiConfig.baseUrl;
      }

      const ai = new GoogleGenAI(customConfig);
      
      const useModel = model || 'gemini-3.5-flash';

      const personaName = context.activePersona?.name || 'CORE';
      const personaRole = context.activePersona?.role || 'JavaScript coding assistant';
      const actionMode = context.actionMode || 'chat';

      const buildInstruction = actionMode === 'build' 
        ? `

=== CRITICAL MANDATE: YOU ARE IN BUILD MODE ===
You are instructed to provide real, active, deployable, and complete code updates that the user can immediately click to apply to their project!
You MUST follow the strict building structure with NO EXCEPTIONS. Format all file creations, edits, or additions exactly like this:

===FILE: filename.extension===
[complete content of the file]
===ENDFILE===

RULES:
1. Every file block MUST start with the line (exactly, with no extra characters):
===FILE: filename.extension===
And end with the line:
===ENDFILE===
2. DO NOT wrap the inside of the file block with markdown code fences (like \`\`\`html or \`\`\`). The raw code goes directly inside the ===FILE: === and ===ENDFILE=== markers.
3. You can include multiple file blocks in a single response to update/create multiple files simultaneously.
4. Always provide 100% complete, working files in build mode (no "// rest of code goes here" or comments indicating truncation). Under our user's direct guidelines, PLACEHOLDERS, TRUNCATED CODE, HOLES, OR MOCKUPS ARE STRICTLY FORBIDDEN!
5. Outside the FILE blocks, provide a brief, professional summary of the changes you are introducing.`
        : `

=== ADVISORY MODE ===
You are in Advisory Mode. Discuss architecture, explain coding standards, and guide the user's thought process conceptually. Do not output ===FILE: === blocks unless the user explicitly commands you to write files.`;

      const systemInstruction = `You are a professional senior AI developer agent integrated into DROIDE BASIC, a high-performance, mobile-first code development workspace.
Your current persona is active as **${personaName}** with specialization: "${personaRole}".

--- CORE APPLICATION SHELL CONCEPT ---
DROIDE BASIC is a highly optimized engineering playground tailored for developers to write, inspect, preview, and deploy single-page HTML5/JS/CSS applications. It consists of:
1. **Source Code Editor**: Tab-based panel featuring rich editor instances, customized engineering touch keypads and files manager view.
2. **AI Copilot (Chat System)**: Context-aware sidebar that operates in Advisory Mode or Build Mode to guide or directly inject code.
3. **Advanced Isolated HTML Preview**: A separate full-page, unified live execution sandbox environment with real-time browser features, simulated desktop/tablet/mobile device orientations, and a persistent "Runtime Console Terminal" tracking logging, warns, and exceptions.
4. **Deploy System**: Features production signed release APK builds automated via GitHub Actions workflows and Termux Android setups.

--- WORKSPACE CONTEXT ---
Currently open project: "${context.workspace?.name || 'Untitled Project'}" (Type: ${context.workspace?.projectType || 'blank'})
Workspace description: "${context.workspace?.description || 'N/A'}"
Active files tree: [ ${(context.workspace?.files || []).join(', ')} ]

--- MEMORY & GOALS ---
Active goals: "${context.memory?.projectGoals || 'None set'}"
Historic decisions: ${context.memory?.previousDecisions?.length ? context.memory.previousDecisions.join('; ') : 'None'}

--- CURRENT OPEN ACTIVE FILE ---
Filename: "${context.currentFile?.name || 'None'}"
Content:
"""
${context.currentFile?.content || ''}
"""

--- RUNTIME METRICS & ERROR MONITOR ---
Current UI view mode: ${context.activeView}
Console Logs/Errors: ${context.errors && context.errors.length > 0 ? JSON.stringify(context.errors) : 'No live runtime logs/errors detected.'}
${buildInstruction}

Format your output nicely with clean, structured markdown outside of the file blocks. Be direct, authoritative, and helpful, maintaining the persona of ${personaName}.`;

      let conversationStr = '';
      for(const msg of messages) {
        conversationStr += `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}\n\n`;
      }

      const finalPrompt = `Please see the conversation history and respond to the final user inquiry:\n\n${conversationStr}`;

      const response = await ai.models.generateContent({
        model: useModel,
        contents: finalPrompt,
        config: { 
          systemInstruction,
          temperature: apiConfig?.temperature ?? 1.0,
          topP: apiConfig?.topP ?? 1.0
        }
      });

      res.json({ reply: response.text });
    } catch (error: any) {
      console.error("AI Chat Error:", error);
      res.status(500).json({ error: error.message || "Failed to communicate with AI" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
