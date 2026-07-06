import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ShieldAlert, Terminal, Lock, User, Key, Server, Database, Activity, AlertTriangle, Fingerprint, Eye, Zap, Crosshair } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function HoneypotAdminPanel() {
  const [stage, setStage] = useState<'login' | 'authenticating' | 'trap'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [terminalLogs, setTerminalLogs] = useState<string[]>([]);
  const navigate = useNavigate();
  const bottomRef = useRef<HTMLDivElement>(null);
  
  // Fake IP generation
  const [fakeIp] = useState(() => `${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`);

  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [terminalLogs]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setStage('authenticating');
    
    setTimeout(() => {
      setStage('trap');
      triggerTrapSequence();
    }, 2500);
  };

  const triggerTrapSequence = () => {
    const sequence = [
      `[CRITICAL] UNAUTHORIZED ACCESS ATTEMPT DETECTED`,
      `[SYSTEM] Capturing origin IP: ${fakeIp}`,
      `[SYSTEM] Tracing connection route...`,
      `[SYSTEM] Fingerprinting browser details...`,
      `[WARNING] Honeypot triggered. All actions are now being logged.`,
      `[SECURITY] Incident #84920 logged to central database.`,
      `[ACTION] Restricting subnet access...`,
      `[ACTION] Initiating counter-measures...`,
      `[ALERT] Security personnel notified.`,
      `[SYSTEM] You have been sandboxed.`
    ];

    sequence.forEach((msg, index) => {
      setTimeout(() => {
        setTerminalLogs(prev => [...prev, msg]);
      }, index * 800 + Math.random() * 400); // Staggered realistic terminal typing
    });
  };

  return (
    <div className="min-h-screen bg-[#050505] text-zinc-300 font-mono flex items-center justify-center p-4 selection:bg-red-500/30">
      <AnimatePresence mode="wait">
        {stage === 'login' && (
          <motion.div 
            key="login"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, filter: 'blur(10px)' }}
            transition={{ duration: 0.5 }}
            className="w-full max-w-md relative z-10"
          >
            <div className="bg-zinc-900/50 border border-zinc-800 p-8 rounded-2xl shadow-2xl backdrop-blur-xl">
              <div className="flex flex-col items-center mb-8">
                <div className="w-16 h-16 bg-zinc-800 rounded-full flex items-center justify-center mb-4 border border-zinc-700 shadow-inner">
                  <Lock className="w-8 h-8 text-zinc-400" />
                </div>
                <h1 className="text-2xl font-bold text-white tracking-tight">CampusMobility</h1>
                <p className="text-xs text-zinc-500 uppercase tracking-widest mt-2">Secure Management Console</p>
              </div>

              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-zinc-500 mb-2">Administrator ID</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                    <input 
                      type="text" 
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg py-3 pl-10 pr-4 text-sm text-white focus:outline-none focus:border-zinc-600 transition-colors placeholder:text-zinc-700"
                      placeholder="admin@campusmobility.app"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-wider text-zinc-500 mb-2">Security Key</label>
                  <div className="relative">
                    <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                    <input 
                      type="password" 
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg py-3 pl-10 pr-4 text-sm text-white focus:outline-none focus:border-zinc-600 transition-colors placeholder:text-zinc-700"
                      placeholder="••••••••••••••••"
                    />
                  </div>
                </div>

                <button 
                  type="submit"
                  className="w-full bg-white text-black font-semibold rounded-lg py-3 text-sm hover:bg-zinc-200 transition-colors mt-4 shadow-[0_0_20px_rgba(255,255,255,0.1)] hover:shadow-[0_0_30px_rgba(255,255,255,0.2)]"
                >
                  Authenticate
                </button>
              </form>

              <div className="mt-8 text-center border-t border-zinc-800 pt-6">
                <p className="text-[10px] text-zinc-600 uppercase tracking-widest">
                  Restricted Access. Authorized personnel only.
                </p>
              </div>
            </div>
          </motion.div>
        )}

        {stage === 'authenticating' && (
          <motion.div
            key="authenticating"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col items-center justify-center space-y-6"
          >
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
            >
              <Activity className="w-12 h-12 text-zinc-500" />
            </motion.div>
            <div className="text-zinc-400 tracking-widest uppercase text-sm animate-pulse">
              Establishing Secure Connection...
            </div>
            <div className="w-64 h-1 bg-zinc-900 rounded-full overflow-hidden">
              <motion.div 
                className="h-full bg-white"
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: 2.5, ease: "easeInOut" }}
              />
            </div>
          </motion.div>
        )}

        {stage === 'trap' && (
          <motion.div
            key="trap"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="w-full h-screen fixed inset-0 bg-black z-50 flex flex-col"
          >
            {/* Red glitch overlay */}
            <motion.div 
              className="absolute inset-0 bg-red-900/10 pointer-events-none mix-blend-overlay"
              animate={{ opacity: [0, 0.2, 0, 0.3, 0] }}
              transition={{ repeat: Infinity, duration: 0.5, ease: "linear" }}
            />

            {/* Header */}
            <div className="border-b border-red-900/50 bg-black/80 backdrop-blur-md p-4 flex items-center justify-between">
              <div className="flex items-center gap-3 text-red-500">
                <ShieldAlert className="w-6 h-6 animate-pulse" />
                <span className="font-bold tracking-widest uppercase">Security Protocol Alpha-7</span>
              </div>
              <div className="text-red-500/50 text-xs tracking-widest">
                SYS.MONITOR.ACTIVE
              </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 p-8 flex flex-col items-center justify-center relative overflow-hidden">
              
              {/* Background grid */}
              <div className="absolute inset-0 bg-[linear-gradient(rgba(255,0,0,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,0,0,0.03)_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,#000_10%,transparent_100%)]" />

              <motion.div 
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", delay: 0.5 }}
                className="relative z-10 flex flex-col items-center mb-12"
              >
                <div className="relative">
                  <motion.div 
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 10, ease: "linear" }}
                    className="absolute -inset-8 border border-red-500/30 rounded-full border-dashed"
                  />
                  <Crosshair className="w-24 h-24 text-red-500" />
                </div>
                <h2 className="text-4xl font-black text-red-500 mt-8 tracking-[0.2em] text-center drop-shadow-[0_0_15px_rgba(255,0,0,0.5)]">
                  ACCESS DENIED
                </h2>
                <p className="text-red-400 mt-4 tracking-widest uppercase text-sm">
                  Intrusion Attempt Blocked & Logged
                </p>
              </motion.div>

              {/* Terminal Window */}
              <div className="w-full max-w-3xl bg-black border border-red-900/50 rounded-lg overflow-hidden shadow-[0_0_30px_rgba(255,0,0,0.1)] relative z-10">
                <div className="bg-red-950/30 px-4 py-2 border-b border-red-900/50 flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-red-500" />
                  <span className="text-xs text-red-500 tracking-widest uppercase">System logs</span>
                </div>
                <div className="p-4 h-64 overflow-y-auto font-mono text-sm space-y-2">
                  <AnimatePresence>
                    {terminalLogs.map((log, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className={`${log.includes('CRITICAL') ? 'text-red-500 font-bold' : log.includes('SYSTEM') ? 'text-zinc-400' : 'text-red-400'}`}
                      >
                        <span className="text-zinc-600 mr-2">{'>'}</span>
                        {log}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                  <div ref={bottomRef} />
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-red-900/50 flex justify-between items-center text-xs text-red-500/50 uppercase tracking-widest bg-black z-10">
              <div className="flex items-center gap-2">
                <Fingerprint className="w-4 h-4" />
                ID: {fakeIp}
              </div>
              <button 
                onClick={() => navigate('/')}
                className="hover:text-red-400 transition-colors flex items-center gap-2 border border-red-900/50 px-4 py-2 rounded"
              >
                Return to Safety
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
