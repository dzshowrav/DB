import { useState, useEffect, useRef } from 'react';
import { 
  RotateCw, 
  Terminal, 
  Trash2, 
  X, 
  Maximize2, 
  Minimize2, 
  Sparkles, 
  Monitor, 
  Smartphone, 
  Tablet, 
  FileText, 
  CheckCircle2, 
  AlertTriangle, 
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Flame,
  Info
} from 'lucide-react';
import { type FileModel } from '../db';
import { useStore } from '../store';

interface SandboxPreviewPanelProps {
  files: FileModel[];
  onClose: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

interface CapturedLog {
  id: string;
  type: 'log' | 'error' | 'warn' | 'info';
  text: string;
  timestamp: Date;
}

export function SandboxPreviewPanel({ files, onClose, isFullscreen, onToggleFullscreen }: SandboxPreviewPanelProps) {
  const [deviceMode, setDeviceMode] = useState<'full' | 'tablet' | 'mobile'>('full');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [compiledSrcdoc, setCompiledSrcdoc] = useState('');
  
  // Console logging states
  const [consoleLogs, setConsoleLogs] = useState<CapturedLog[]>([]);
  const [isConsoleOpen, setIsConsoleOpen] = useState(false);
  const [consoleFilter, setConsoleFilter] = useState<'all' | 'error' | 'warn' | 'info' | 'log'>('all');
  const [isCompiling, setIsCompiling] = useState(false);
  const { addConsoleError, clearConsoleErrors } = useStore();

  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Parse HTML/CSS/JS and inject relative styles/scripts
  const compileWorkspace = () => {
    setIsCompiling(true);
    setConsoleLogs([]);
    clearConsoleErrors();
    
    // 1. Locate HTML file
    let htmlFile = files.find(f => f.name.toLowerCase() === 'index.html');
    if (!htmlFile) {
      htmlFile = files.find(f => f.name.toLowerCase().endsWith('.html'));
    }

    if (!htmlFile) {
      setIsCompiling(false);
      return `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: system-ui, sans-serif; background-color: #0f1115; color: #e2e8f0; display: flex; flex-direction: column; justify-content: center; align-items: center; height: 100vh; margin: 0; padding: 20px; text-align: center; }
            h2 { color: #f43f5e; margin-bottom: 8px; }
            p { color: #94a3b8; max-width: 400px; margin-top: 0; }
          </style>
        </head>
        <body>
          <h2>No Entry View Found</h2>
          <p>Please create an <strong>index.html</strong> entry file or make sure you have at least one HTML file in your project tab tree to boot the runtime.</p>
        </body>
        </html>
      `;
    }

    let compiledHtml = htmlFile.content;

    // 2. Identify and substitute CSS reference linkage with actual local file content
    const cssFiles = files.filter(f => f.name.toLowerCase().endsWith('.css'));
    cssFiles.forEach(cssFile => {
      // Matches: <link rel="stylesheet" href="style.css"> or ./style.css etc.
      const escapeRegExp = (string: string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const cssRegexPattern = `<link\\s+[^>]*href=["'](?:\\.\\/)?${escapeRegExp(cssFile.name)}["'][^>]*>`;
      const cssRegex = new RegExp(cssRegexPattern, 'gi');
      
      if (cssRegex.test(compiledHtml)) {
        compiledHtml = compiledHtml.replace(cssRegex, `<style>${cssFile.content}</style>`);
      }
    });

    // 3. Identify and substitute Local script file loads with actual local scripts
    const jsFiles = files.filter(f => f.name.toLowerCase().endsWith('.js'));
    jsFiles.forEach(jsFile => {
      const escapeRegExp = (string: string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const jsRegexPattern = `<script\\s+[^>]*src=["'](?:\\.\\/)?${escapeRegExp(jsFile.name)}["'][^>]*>\\s*<\\/script>`;
      const jsRegex = new RegExp(jsRegexPattern, 'gi');
      
      if (jsRegex.test(compiledHtml)) {
        compiledHtml = compiledHtml.replace(jsRegex, `<script>${jsFile.content}</script>`);
      }
    });

    // 4. Inject advanced bridge to intercept console logs and runtime exceptions
    const bridgeScript = `
      <script>
        (function() {
          const originalLog = console.log;
          const originalError = console.error;
          const originalWarn = console.warn;
          const originalInfo = console.info;

          function transmitLog(category, args) {
            try {
              const textContent = Array.from(args).map(arg => {
                if (arg === null) return 'null';
                if (arg === undefined) return 'undefined';
                if (typeof arg === 'object') {
                  try {
                    return JSON.stringify(arg, (key, value) => {
                      if (typeof value === 'function') return '[Function]';
                      return value;
                    }, 2);
                  } catch(e) {
                    return String(arg);
                  }
                }
                return String(arg);
              }).join(' ');

              window.parent.postMessage({
                source: 'SANDBOX_ENV',
                type: 'CONSOLE_MESSAGE',
                payload: { type: category, text: textContent }
              }, '*');
            } catch(e) {
              originalError.apply(console, ['Bridge log failure:', e]);
            }
          }

          console.log = function() {
            transmitLog('log', arguments);
            originalLog.apply(console, arguments);
          };
          console.error = function() {
            transmitLog('error', arguments);
            originalError.apply(console, arguments);
          };
          console.warn = function() {
            transmitLog('warn', arguments);
            originalWarn.apply(console, arguments);
          };
          console.info = function() {
            transmitLog('info', arguments);
            originalInfo.apply(console, arguments);
          };

          window.addEventListener('error', function(event) {
            try {
              window.parent.postMessage({
                source: 'SANDBOX_ENV',
                type: 'CONSOLE_MESSAGE',
                payload: {
                  type: 'error',
                  text: 'Runtime Exception: ' + event.message + ' (at ' + (event.filename || 'script.js').split('/').pop() + ':' + event.lineno + ':' + event.colno + ')'
                }
              }, '*');
            } catch(e) {}
          });
        })();
      </script>
    `;

    // Insert the bridge script at the very top of <head> or <html> so it runs first
    if (compiledHtml.includes('<head>')) {
      compiledHtml = compiledHtml.replace('<head>', `<head>${bridgeScript}`);
    } else if (compiledHtml.includes('<html>')) {
      compiledHtml = compiledHtml.replace('<html>', `<html>${bridgeScript}`);
    } else {
      compiledHtml = bridgeScript + compiledHtml;
    }

    setTimeout(() => {
      setIsCompiling(false);
    }, 150);

    return compiledHtml;
  };

  // Compile with debounce whenever files change
  useEffect(() => {
    if (!autoRefresh) return;
    
    const debounceTimer = setTimeout(() => {
      const output = compileWorkspace();
      setCompiledSrcdoc(output);
    }, 400);

    return () => clearTimeout(debounceTimer);
  }, [files, autoRefresh]);

  // Handle messages from the iframe sandbox
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data && event.data.source === 'SANDBOX_ENV' && event.data.type === 'CONSOLE_MESSAGE') {
        const { type, text } = event.data.payload;
        setConsoleLogs(prev => [
          ...prev.slice(-149), // Max 150 items
          {
            id: Math.random().toString(),
            type,
            text,
            timestamp: new Date()
          }
        ]);
        
        // Auto open console on errors to raise immediate awareness
        if (type === 'error') {
          setIsConsoleOpen(true);
          addConsoleError({ id: Math.random().toString(), message: text, timestamp: new Date() });
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleManualTrigger = () => {
    const output = compileWorkspace();
    setCompiledSrcdoc(output);
    setRefreshKey(prev => prev + 1);
  };

  const getWidthClass = () => {
    if (deviceMode === 'mobile') return 'max-w-[375px] h-[90%] border-[8.5px] border-gray-900 rounded-[28px] shadow-2xl';
    if (deviceMode === 'tablet') return 'max-w-[768px] h-[95%] border-[10px] border-gray-950 rounded-[30px] shadow-2xl';
    return 'w-full h-full';
  };

  const filteredLogs = consoleLogs.filter(log => {
    if (consoleFilter === 'all') return true;
    return log.type === consoleFilter;
  });

  const getLogTypeColor = (type: string) => {
    if (type === 'error') return 'text-red-400 bg-red-500/10 border-red-500/20';
    if (type === 'warn') return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
    if (type === 'info') return 'text-sky-400 bg-sky-500/10 border-sky-500/20';
    return 'text-gray-300 bg-gray-800/20 border-gray-700/20';
  };

  const getLogIcon = (type: string) => {
    if (type === 'error') return <AlertTriangle size={12} className="text-red-400 shrink-0 mt-0.5" />;
    if (type === 'warn') return <AlertTriangle size={12} className="text-amber-400 shrink-0 mt-0.5" />;
    if (type === 'info') return <Info size={12} className="text-sky-400 shrink-0 mt-0.5" />;
    return <Terminal size={12} className="text-gray-400 shrink-0 mt-0.5" />;
  };

  // Safe window opener referencing data blob
  const openInNewTab = () => {
    try {
      const blob = new Blob([compiledSrcdoc], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch(e) {
      console.error("Popup block or sandboxing restriction prevented navigation", e);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#121417] text-gray-200 overflow-hidden font-sans select-none">
      {/* Mock Browser Title bar */}
      <div className="h-12 bg-[#1b1e24] px-4 border-b border-gray-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          {/* Mock Window Dots */}
          <div className="flex gap-1.5 shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500/80 block"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/80 block"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-green-500/80 block"></span>
          </div>

          <span className="text-[#3b82f6] text-[10.5px] tracking-widest font-bold uppercase font-mono pl-2 hidden sm:inline">
            Sandbox Environment
          </span>
          {isCompiling && (
            <span className="flex items-center gap-1.5 px-2 py-0.5 text-[9.5px] bg-[#3b82f6]/10 text-blue-400 border border-blue-500/25 rounded-md animate-pulse">
              <Sparkles size={10} className="animate-spin" />
              <span>Compiling...</span>
            </span>
          )}
        </div>

        {/* Device select options & Settings controls */}
        <div className="flex items-center gap-1">
          {/* Mode selections */}
          <div className="bg-[#121417]/80 p-0.5 rounded-lg border border-gray-800 hidden md:flex shrink-0">
            <button 
              onClick={() => setDeviceMode('full')}
              className={`p-1.5 rounded-md transition ${deviceMode === 'full' ? 'bg-blue-600/20 text-blue-400 border border-blue-500/10' : 'text-gray-500 hover:text-gray-300'}`}
              title="Desktop Wide Layout"
            >
              <Monitor size={14} />
            </button>
            <button 
              onClick={() => setDeviceMode('tablet')}
              className={`p-1.5 rounded-md transition ${deviceMode === 'tablet' ? 'bg-blue-600/20 text-blue-400 border border-blue-500/10' : 'text-gray-500 hover:text-gray-300'}`}
              title="Tablet Portrait view"
            >
              <Tablet size={14} />
            </button>
            <button 
              onClick={() => setDeviceMode('mobile')}
              className={`p-1.5 rounded-md transition ${deviceMode === 'mobile' ? 'bg-blue-600/20 text-blue-400 border border-blue-500/10' : 'text-gray-500 hover:text-gray-300'}`}
              title="Smartphone width device representation"
            >
              <Smartphone size={14} />
            </button>
          </div>

          <div className="h-4 w-px bg-gray-800 mx-1 hidden md:block" />

          {/* Refresh modes */}
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`px-2 py-1.5 rounded-lg text-[10px] font-bold tracking-wide uppercase transition flex items-center gap-1 cursor-pointer border ${
              autoRefresh 
                ? 'bg-orange-500/10 text-orange-400 border-orange-500/20' 
                : 'bg-gray-800/40 text-gray-400 border-gray-700/25 hover:text-gray-350'
            }`}
            title="Auto rebuild preview as you edit inline"
          >
            <Flame size={12} className={autoRefresh ? "animate-pulse" : ""} />
            <span className="hidden sm:inline">LIVE {autoRefresh ? 'ON' : 'OFF'}</span>
          </button>

          <button
            onClick={openInNewTab}
            className="p-2 bg-gray-800/50 hover:bg-gray-750 text-gray-400 hover:text-white rounded-lg border border-gray-700/30 transition shadow-sm"
            title="Launch preview in a secure secondary browser tab view"
          >
            <ExternalLink size={13.5} />
          </button>

          <div className="h-4 w-px bg-gray-800 mx-1" />

          {/* Close/Minimize controls */}
          <button
            onClick={onToggleFullscreen}
            className="p-2 bg-gray-800/50 hover:bg-gray-750 text-gray-400 hover:text-white rounded-lg border border-gray-700/30 transition shadow-sm"
            title={isFullscreen ? "Split Pane Layout Editor" : "Expand Sandbox View Fullscreen"}
          >
            {isFullscreen ? <Minimize2 size={13.5} /> : <Maximize2 size={13.5} />}
          </button>

          <button
            onClick={onClose}
            className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg border border-red-500/15 transition shadow-sm"
            title="Shutdown Preview & Reclaim Canvas Grid"
          >
            <X size={13.5} />
          </button>
        </div>
      </div>

      {/* Action Address Bar */}
      <div className="h-10 bg-[#16191f] px-4 border-b border-gray-800/50 flex items-center justify-between gap-3 shrink-0">
        <button
          onClick={handleManualTrigger}
          className="p-1 px-2.5 bg-gray-800/90 hover:bg-gray-750 text-sky-400 active:scale-95 transition rounded-md border border-gray-700/20 shadow flex items-center gap-1.5 text-[10.5px] font-bold tracking-wide uppercase cursor-pointer shrink-0"
          title="Manual rebuild compilation sequence"
        >
          <RotateCw size={11} className={isCompiling ? 'animate-spin' : ''} />
          <span>Refresh</span>
        </button>

        {/* Mock Address String */}
        <div className="flex-1 bg-[#121417]/80 border border-gray-800 rounded-lg px-3 py-1 font-mono text-[10.5px] text-gray-500 truncate flex items-center gap-1.5">
          <span className="text-emerald-500 select-none">🔒 https://</span>
          <span className="text-gray-400 select-all">droide-local-sandbox.sh/index.html</span>
        </div>
      </div>

      {/* Sandbox IFrame Container */}
      <div className="flex-1 bg-gray-950 flex shadow-inner items-center justify-center p-3 overflow-hidden relative">
        <div className={`transition-all duration-300 ease-out flex items-center justify-center ${getWidthClass()}`}>
          <iframe
            key={refreshKey}
            ref={iframeRef}
            srcDoc={compiledSrcdoc}
            title="Sandbox Runtime Frame"
            className="w-full h-full bg-white transition hover:shadow-lg border-0"
            sandbox="allow-scripts allow-forms allow-same-origin allow-popups"
          />
        </div>
      </div>

      {/* Live Console Outputs drawer block */}
      <div className="bg-[#1b1e24] border-t border-gray-800 shrink-0 flex flex-col max-h-[300px]">
        {/* Toggle Head */}
        <div 
          onClick={() => setIsConsoleOpen(!isConsoleOpen)}
          className="h-10 px-4 flex items-center justify-between cursor-pointer hover:bg-gray-800/25 transition select-none"
        >
          <div className="flex items-center gap-2">
            <Terminal size={14} className={consoleLogs.some(l => l.type === 'error') ? 'text-red-400' : 'text-gray-400'} />
            <span className="font-bold font-mono text-[11px] uppercase tracking-wide">
              Runtime Terminal Logs
            </span>
            <span className="px-1.5 py-0.2 bg-gray-800 text-gray-400 font-bold font-mono text-[9.5px] rounded-full border border-gray-700/20">
              {consoleLogs.length}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {consoleLogs.length > 0 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setConsoleLogs([]);
                }}
                className="p-1 px-2 text-[9px] hover:text-white text-gray-500 hover:bg-gray-800 bg-[#121417]/60 border border-gray-800 rounded font-bold uppercase tracking-wider"
                title="Clear logger dump"
              >
                Clear Logs
              </button>
            )}
            {isConsoleOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </div>
        </div>

        {/* Content Console Panel */}
        {isConsoleOpen && (
          <div className="flex-1 overflow-auto bg-[#121417]/95 border-t border-gray-850 h-[178px] flex flex-col font-mono text-xs select-text">
            {/* Filter Pills */}
            <div className="flex gap-1.5 p-2 px-3 border-b border-gray-900 bg-[#171a20] shrink-0 sticky top-0 z-10">
              {(['all', 'error', 'warn', 'info', 'log'] as const).map(f => {
                const count = consoleLogs.filter(l => f === 'all' || l.type === f).length;
                return (
                  <button
                    key={f}
                    onClick={() => setConsoleFilter(f)}
                    className={`px-2 py-0.5 rounded text-[9.5px] font-bold uppercase transition tracking-wide ${
                      consoleFilter === f
                        ? 'bg-[#3b82f6]/20 text-[#3b82f6] border border-[#3b82f6]/20'
                        : 'text-gray-500 hover:text-gray-300 border border-transparent'
                    }`}
                  >
                    {f} ({count})
                  </button>
                );
              })}
            </div>

            {/* Logs map dump */}
            <div className="flex-1 p-2 px-3 divide-y divide-gray-900/40 select-text overflow-y-auto">
              {filteredLogs.length === 0 ? (
                <div className="h-full flex items-center justify-center text-gray-600 gap-1.5 py-8 select-none">
                  <CheckCircle2 size={13} className="text-gray-500" />
                  <span className="text-[10px] uppercase font-bold tracking-wider font-mono">No compile anomalies detected</span>
                </div>
              ) : (
                filteredLogs.map(log => (
                  <div key={log.id} className="py-2 flex gap-3 text-[11px] leading-relaxed select-text font-mono">
                    {/* Timestamp relative spacing */}
                    <span className="text-gray-600 font-mono text-[9.5px] pt-0.5 select-none shrink-0">
                      {log.timestamp.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>

                    {/* Badge type indicators */}
                    <div className={`px-1.5 py-0.2 rounded font-mono font-bold text-[9px] shrink-0 border uppercase h-fit ${getLogTypeColor(log.type)}`}>
                      {log.type}
                    </div>

                    {/* Console Icon */}
                    {getLogIcon(log.type)}

                    {/* Payload lines text area */}
                    <pre className="flex-1 whitespace-pre-wrap font-mono break-all text-gray-300">
                      {log.text}
                    </pre>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
