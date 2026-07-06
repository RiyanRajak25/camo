import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, addDoc, serverTimestamp, orderBy, limit } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import { getApiUrl, nativeFetch } from '../../services/api';
import { SupportTicket } from '../../types';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, Plus, MessageSquare, AlertTriangle, CheckCircle, Clock, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Alert, AlertIcon, AlertTitle, AlertDescription, AlertContent } from '../ui/alert';
import { RiNotificationFill, RiShieldFlashFill } from '@remixicon/react';


export default function SupportTickets() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [newTicket, setNewTicket] = useState({
    type: 'complaint' as 'complaint' | 'review' | 'sos',
    subject: '',
    description: '',
    priority: 'medium' as 'low' | 'medium' | 'high' | 'critical'
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'support_tickets'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const ticketData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as SupportTicket[];
      setTickets(ticketData);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching tickets:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newTicket.subject || !newTicket.description) return;

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'support_tickets'), {
        ...newTicket,
        userId: user.uid,
        status: 'open',
        createdAt: serverTimestamp()
      });

      // If it's an SOS ticket, also trigger the automated call
      if (newTicket.type === 'sos') {
        try {
          const idToken = await user.getIdToken();
          await nativeFetch(getApiUrl('/api/sos-call'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${idToken}`
            },
            body: JSON.stringify({
              userId: user.uid,
              userName: profile?.displayName || user.displayName || 'User',
              location: null, // Location might not be available here
              rideId: null
            }),
          });
        } catch (sosError) {
          console.error("Failed to trigger SOS call from support ticket:", sosError);
        }
      }

      setIsCreating(false);
      setNewTicket({ type: 'complaint', subject: '', description: '', priority: 'medium' });
    } catch (error) {
      console.error("Error creating ticket:", error);
      alert("Failed to submit ticket. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'critical': return 'text-red-500 bg-red-500/10 px-1.5 py-0.5 rounded';
      case 'high': return 'text-orange-500 bg-orange-500/10 px-1.5 py-0.5 rounded';
      case 'medium': return 'text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded';
      case 'low': return 'text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded';
      default: return 'text-zinc-500';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open': return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.1)]';
      case 'in_progress': return 'text-amber-400 bg-amber-500/10 border-amber-500/20 shadow-[0_0_15px_rgba(245,158,11,0.1)]';
      case 'investigating': return 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20 shadow-[0_0_15px_rgba(99,102,241,0.1)]';
      case 'resolved': return 'text-blue-400 bg-blue-500/10 border-blue-500/20 shadow-[0_0_15px_rgba(59,130,246,0.1)]';
      case 'closed': return 'text-zinc-500 bg-zinc-500/10 border-zinc-500/20';
      default: return 'text-zinc-500 bg-zinc-500/10 border-zinc-500/20';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'complaint': return <AlertTriangle size={14} className="text-zinc-500" />;
      case 'review': return <MessageSquare size={14} className="text-zinc-500" />;
      case 'sos': return <AlertTriangle size={14} className="text-red-500" />;
      default: return <MessageSquare size={14} className="text-zinc-500" />;
    }
  };

  return (
    <>
      <div 
        className="fixed inset-0 bg-zinc-950 overflow-y-auto no-scrollbar"
        style={{ paddingBottom: 'calc(1.5rem + var(--sab))' }}
      >
      {/* ════════ HEADER ════════ */}
      <div className="sticky top-0 z-30 bg-zinc-950/80 backdrop-blur-md pt-[calc(var(--sat)+1.5rem)] pb-4 px-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full bg-[#0c0c0e] border border-white/[0.03] flex items-center justify-center transition-transform active:scale-95"
          >
            <ArrowLeft size={18} className="text-white" />
          </button>
          <div className="flex flex-col">
            <h1 className="text-lg font-bold text-white tracking-tight">Support & Help</h1>
            <span className="text-[10px] font-bold text-zinc-600 uppercase tracking-[0.2em]">Ticket Center</span>
          </div>
        </div>
        <button 
          onClick={() => setIsCreating(true)}
          className="bg-emerald-500/10 text-emerald-500 text-xs font-bold px-4 py-2 rounded-full border border-emerald-500/20 active:opacity-70 transition-opacity flex items-center gap-1.5"
        >
          <Plus size={14} /> New
        </button>
      </div>

      {/* ════════ CONTENT ════════ */}
      <div className="px-5 pt-4 pb-24 space-y-5">
        {loading ? (
          <div className="flex justify-center items-center h-40">
            <div className="w-6 h-6 border-2 border-zinc-800 border-t-emerald-500 rounded-full animate-spin"></div>
          </div>
        ) : tickets.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#1c1c1e] to-[#121213] border border-white/[0.05] shadow-[0_4px_24px_rgba(0,0,0,0.5)] flex items-center justify-center mb-4">
              <MessageSquare size={24} className="text-zinc-700" />
            </div>
            <p className="text-white font-bold text-sm tracking-tight mb-1">No support tickets</p>
            <p className="text-zinc-600 text-xs font-medium mb-4">You haven't submitted any tickets yet.</p>
            <button 
              onClick={() => setIsCreating(true)}
              className="text-emerald-500 text-xs font-bold uppercase tracking-wider hover:opacity-80 transition-opacity"
            >
              Create your first ticket
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {tickets.map((ticket, index) => (
              <motion.div 
                key={ticket.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ 
                  duration: 0.5, 
                  delay: 0.1 + index * 0.05,
                  ease: [0.22, 1, 0.36, 1]
                }}
                whileHover={{ y: -4, scale: 1.01 }}
                className="group relative bg-gradient-to-br from-[#161618] to-[#0c0c0e] border border-white/[0.04] hover:border-emerald-500/20 shadow-[0_8px_32px_rgba(0,0,0,0.6)] rounded-[2rem] p-6 transition-all duration-500 overflow-hidden"
              >
                {/* ── Background Glow Effect ── */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 blur-[60px] rounded-full -translate-y-1/2 translate-x-1/2 group-hover:bg-emerald-500/10 transition-colors duration-500" />
                
                <div className="flex justify-between items-start relative z-10">
                  <div className="flex items-center gap-4">
                    <motion.div 
                      whileHover={{ rotate: 15 }}
                      className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-zinc-900 border border-white/[0.05] flex items-center justify-center shrink-0 shadow-inner group-hover:bg-zinc-800/80 group-hover:border-emerald-500/30 transition-all duration-500"
                    >
                      {React.cloneElement(getTypeIcon(ticket.type) as React.ReactElement, { size: 18, className: "text-emerald-400 group-hover:text-emerald-300 transition-colors" } as any)}
                    </motion.div>
                    <div>
                      <h3 className="text-white text-sm sm:text-base font-bold tracking-tight group-hover:text-emerald-50 transition-colors duration-300">
                        {ticket.subject}
                      </h3>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-zinc-600 text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.2em] opacity-60">
                          {ticket.createdAt?.toDate ? new Date(ticket.createdAt.toDate()).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Pending'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="mt-4 ml-0 sm:ml-[60px] relative z-10">
                  <p className="text-zinc-500 text-xs sm:text-sm font-medium leading-relaxed group-hover:text-zinc-400 transition-colors duration-300">
                    {ticket.description}
                  </p>
                  
                  {/* ── Visual Footer Decoration ── */}
                  <div className="flex items-center gap-1 mt-4 opacity-20 group-hover:opacity-40 transition-opacity">
                    <div className="h-[1px] w-8 bg-gradient-to-r from-emerald-500 to-transparent" />
                    <div className="w-1 h-1 rounded-full bg-emerald-500" />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* ════════ CREATE TICKET MODAL ════════ */}
      </div>
      <AnimatePresence>
        {isCreating && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[10000] flex items-end sm:items-center justify-center bg-zinc-950/80 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="bg-zinc-950 w-full max-w-md rounded-t-[2rem] sm:rounded-[2rem] flex flex-col max-h-[90vh] shadow-[0_-8px_40px_rgba(0,0,0,0.5)] overflow-hidden border-t border-white/[0.05] sm:border"
            >
              <div className="flex justify-between items-center p-6 border-b border-white/[0.03]">
                <div>
                  <h2 className="text-xl font-black text-white tracking-tight">New Ticket</h2>
                  <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-[0.2em] mt-1">How can we help?</p>
                </div>
                <button 
                  onClick={() => setIsCreating(false)}
                  className="w-10 h-10 rounded-full bg-zinc-900 border border-white/[0.03] flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 active:scale-95 transition-all"
                >
                  <X size={18} />
                </button>
              </div>

              <form 
                onSubmit={handleSubmit} 
                className="p-6 space-y-5 overflow-y-auto no-scrollbar"
                style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 24px))' }}
              >
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] pl-1">Issue Type</label>
                  <select 
                    value={newTicket.type}
                    onChange={(e) => setNewTicket({...newTicket, type: e.target.value as any})}
                    className="w-full bg-zinc-900/50 border border-white/5 rounded-2xl px-5 py-4 text-white text-sm focus:outline-none focus:border-emerald-500/50 appearance-none transition-all"
                  >
                    <option value="complaint">Complaint</option>
                    <option value="review">General Inquiry / Review</option>
                    <option value="sos">Safety Concern (SOS)</option>
                  </select>
                </div>

                {newTicket.type === 'sos' && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="pt-2"
                  >
                    <Alert variant="destructive" appearance="solid" className="rounded-xl">
                      <AlertContent>
                        <AlertTitle className="font-bold text-xs uppercase tracking-wider text-white">Emergency Protocol</AlertTitle>
                        <AlertDescription className="text-[10px] text-white/90 leading-tight">
                          SOS tickets trigger an immediate automated call to campus security and notify all nearby drivers.
                        </AlertDescription>
                      </AlertContent>
                    </Alert>
                  </motion.div>
                )}

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] pl-1">Priority</label>
                  <select 
                    value={newTicket.priority}
                    onChange={(e) => setNewTicket({...newTicket, priority: e.target.value as any})}
                    className="w-full bg-zinc-900/50 border border-white/5 rounded-2xl px-5 py-4 text-white text-sm focus:outline-none focus:border-emerald-500/50 appearance-none transition-all"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] pl-1">Subject</label>
                  <input 
                    type="text"
                    required
                    placeholder="Brief description of the issue"
                    value={newTicket.subject}
                    onChange={(e) => setNewTicket({...newTicket, subject: e.target.value})}
                    className="w-full bg-zinc-900/50 border border-white/5 rounded-2xl px-5 py-4 text-white text-sm focus:outline-none focus:border-emerald-500/50 transition-all placeholder:text-zinc-600"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] pl-1">Details</label>
                  <textarea 
                    required
                    placeholder="Please provide as much detail as possible..."
                    rows={4}
                    value={newTicket.description}
                    onChange={(e) => setNewTicket({...newTicket, description: e.target.value})}
                    className="w-full bg-zinc-900/50 border border-white/5 rounded-2xl px-5 py-4 text-white text-sm focus:outline-none focus:border-emerald-500/50 resize-none transition-all placeholder:text-zinc-600"
                  />
                </div>

                <button 
                  type="submit"
                  disabled={submitting || !newTicket.subject || !newTicket.description}
                  className="w-full py-4 mt-4 bg-emerald-500 text-black text-sm font-black uppercase tracking-wider rounded-2xl active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_8px_20px_rgba(16,185,129,0.15)] disabled:shadow-none"
                >
                  {submitting ? 'Submitting...' : 'Submit Ticket'}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
