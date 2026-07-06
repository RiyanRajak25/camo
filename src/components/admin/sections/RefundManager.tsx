import React, { useState, useEffect } from 'react';
import { db } from '../../../firebase';
import { collection, query, where, onSnapshot, doc, updateDoc, orderBy, limit } from 'firebase/firestore';
import { motion } from 'motion/react';
import { CreditCard, CheckCircle, Clock, AlertTriangle, PhoneCall } from 'lucide-react';
import { format } from 'date-fns';

export default function RefundManager() {
  const [refunds, setRefunds] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, 'rides'),
      where('manualRefundPending', '==', true),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsub = onSnapshot(q, (snap) => {
      setRefunds(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    });

    return () => unsub();
  }, []);

  const handleMarkResolved = async (rideId: string) => {
    try {
      await updateDoc(doc(db, 'rides', rideId), {
        manualRefundPending: false,
        depositRefunded: true,
        refundResolvedAt: new Date()
      });
      alert('Marked as resolved successfully.');
    } catch (err) {
      console.error('Failed to resolve refund:', err);
      alert('Failed to resolve refund. Check your permissions.');
    }
  };

  if (loading) {
    return <div className="text-zinc-500 animate-pulse">Loading refunds...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-white">Refund Management</h2>
          <p className="text-zinc-500 text-sm mt-1">Process manual refunds for users who exceeded their weekly auto-refund limit.</p>
        </div>
        <div className="bg-amber-500/10 border border-amber-500/20 text-amber-500 px-4 py-2 rounded-xl flex items-center gap-2">
          <AlertTriangle size={18} />
          <span className="font-bold text-sm">{refunds.length} Pending</span>
        </div>
      </div>

      {refunds.length === 0 ? (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-12 text-center flex flex-col items-center justify-center">
          <CheckCircle className="w-12 h-12 text-emerald-500 mb-4" />
          <h3 className="text-white font-bold text-lg mb-1">All Caught Up</h3>
          <p className="text-zinc-500 text-sm">No manual refunds pending review.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {refunds.map(refund => (
            <motion.div 
              key={refund.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6"
            >
              <div className="flex justify-between items-start">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-white font-bold">{refund.riderName || 'Unknown Rider'}</h3>
                    <a href={`tel:${refund.riderPhone}`} className="text-blue-400 hover:text-blue-300 flex items-center gap-1 text-xs bg-blue-500/10 px-2 py-1 rounded-lg">
                      <PhoneCall size={12} />
                      {refund.riderPhone || 'No Phone'}
                    </a>
                  </div>
                  <p className="text-zinc-500 text-sm mb-4">
                    Deposit Amount: <span className="text-amber-500 font-bold">₹{refund.depositAmount}</span>
                  </p>
                  
                  <div className="grid grid-cols-2 gap-4 bg-black/40 p-3 rounded-xl border border-white/5 text-sm">
                    <div>
                      <p className="text-zinc-600 text-[10px] uppercase font-bold tracking-wider mb-1">Ride ID</p>
                      <p className="text-zinc-300 font-mono">{refund.id}</p>
                    </div>
                    <div>
                      <p className="text-zinc-600 text-[10px] uppercase font-bold tracking-wider mb-1">Requested At</p>
                      <p className="text-zinc-300">{refund.createdAt?.toDate ? format(refund.createdAt.toDate(), 'PP p') : 'Unknown'}</p>
                    </div>
                  </div>
                </div>

                <button 
                  onClick={() => handleMarkResolved(refund.id)}
                  className="bg-emerald-500 hover:bg-emerald-400 text-black font-bold px-4 py-2 rounded-xl transition-colors flex items-center gap-2 text-sm shadow-lg shadow-emerald-500/20"
                >
                  <CheckCircle size={16} />
                  Mark Resolved (UPI Paid)
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
