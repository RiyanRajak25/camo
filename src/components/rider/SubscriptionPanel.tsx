import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, Crown, Check, X, ShieldCheck, Tag, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { format, addMonths } from 'date-fns';
import { SmartSlider } from '../ui/smart-slider';
import { getApiUrl, nativeFetch } from '../../services/api';

export default function SubscriptionPanel() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [globalFees, setGlobalFees] = useState<any>(null);
  const [processing, setProcessing] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<'1month' | '3months' | '6months' | '1year' | null>(null);

  const isSubscribed = profile?.subscriptionExpiry && new Date(profile.subscriptionExpiry).getTime() > Date.now();

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const snap = await getDoc(doc(db, 'appConfig', 'pricing'));
        if (snap.exists()) {
          setGlobalFees(snap.data());
        }
      } catch (err) {
        console.error('Failed to fetch pricing config:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchConfig();
  }, []);

  const confirmSubscription = async () => {
    if (!user || !globalFees || !selectedPlan) return;
    setProcessing(true);

    let amount = 0;
    let monthsToAdd = 1;
    let description = "1 Month Subscription";
    const plan = selectedPlan;

    if (plan === '1month') { amount = globalFees.subscription1Month || 19; monthsToAdd = 1; description = "1 Month Subscription"; }
    else if (plan === '3months') { amount = globalFees.subscription3Months || 57; monthsToAdd = 3; description = "3 Months Subscription"; }
    else if (plan === '6months') { amount = globalFees.subscription6Months || 114; monthsToAdd = 6; description = "6 Months Subscription"; }
    else if (plan === '1year') { amount = globalFees.subscription1Year || 199; monthsToAdd = 12; description = "1 Year Subscription"; }
    
    try {
      const token = await user.getIdToken();
      // Create Razorpay order
      const orderRes = await nativeFetch(getApiUrl('/api/payment/create-order'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ amount, notes: { type: 'subscription', plan } })
      });
      const orderData: any = await orderRes.json();
      if (!orderData.id) throw new Error("Failed to create order");

      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_T4vhRczd7jXTbC',
        amount: orderData.amount,
        currency: orderData.currency,
        name: "CampusMobility Pro",
        description: description,
        order_id: orderData.id,
        handler: async function (response: any) {
          try {
            const verifyRes = await nativeFetch(getApiUrl('/api/payment/verify'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
              body: JSON.stringify(response)
            });
            const verifyData: any = await verifyRes.json();
            
            if (verifyData.success) {
              // Update user profile with subscription expiry
              const expiryDate = addMonths(new Date(), monthsToAdd);
              await updateDoc(doc(db, 'users', user.uid), {
                subscriptionExpiry: expiryDate.toISOString(),
                isSubscribed: true
              });
              alert('Successfully subscribed to CampusMobility Pro!');
              setSelectedPlan(null);
            } else {
              alert('Payment verification failed');
            }
          } catch (err) {
            console.error('Verification Error:', err);
            alert('Payment verification error');
          } finally {
            setProcessing(false);
          }
        },
        prefill: {
          name: profile?.displayName || "Rider",
          contact: profile?.phone || profile?.phoneNumber || ""
        },
        theme: { color: "#a855f7" }
      };
      
      const rzp = new (window as any).Razorpay(options);
      rzp.on('payment.failed', function (response: any){
        alert("Payment failed: " + response.error.description);
        setProcessing(false);
      });
      rzp.open();

    } catch (error) {
      console.error('Subscription error:', error);
      alert('Failed to initiate subscription process.');
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-zinc-950 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-8 h-8 border-2 border-purple-500/30 border-t-purple-500 rounded-full animate-spin mb-4" />
        <p className="text-zinc-500 text-sm font-medium uppercase tracking-widest">Loading Plans...</p>
      </div>
    );
  }

  return (
    <>
      <div className="fixed inset-0 bg-zinc-950 overflow-y-auto no-scrollbar">
        {/* Header */}
        <div className="sticky top-0 z-50 bg-zinc-950/80 backdrop-blur-md border-b border-white/[0.02]">
        <div className="flex items-center gap-4 p-4 mt-[var(--sat)]">
          <button 
            onClick={() => navigate(-1)}
            className="w-10 h-10 bg-white/[0.05] border border-white/[0.05] rounded-full flex items-center justify-center text-white"
          >
            <ChevronLeft size={20} />
          </button>
          <div>
            <h1 className="text-white font-bold text-lg leading-tight">CampusMobility Pro</h1>
            <p className="text-purple-400 text-[10px] font-bold uppercase tracking-wider">Premium Access</p>
          </div>
        </div>
      </div>

      <div className="p-5 pb-32">
        {isSubscribed ? (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-gradient-to-br from-purple-500/20 to-purple-900/10 border border-purple-500/30 rounded-3xl p-6 text-center shadow-[0_0_40px_rgba(168,85,247,0.15)] mb-8"
          >
            <div className="w-16 h-16 bg-purple-500 rounded-full flex items-center justify-center mx-auto mb-4 shadow-[0_0_20px_rgba(168,85,247,0.5)]">
              <Crown size={32} className="text-white" />
            </div>
            <h2 className="text-2xl font-black text-white mb-2">You are Pro!</h2>
            <p className="text-purple-200/80 text-sm mb-6">
              Your subscription is active until <br/>
              <span className="font-bold text-white">{format(new Date(profile!.subscriptionExpiry), 'MMMM do, yyyy')}</span>
            </p>
            <div className="bg-black/40 rounded-2xl p-4 text-left">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-6 h-6 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400"><Check size={12} strokeWidth={3} /></div>
                <span className="text-sm font-medium text-white">No Security Deposits</span>
              </div>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-6 h-6 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400"><Check size={12} strokeWidth={3} /></div>
                <span className="text-sm font-medium text-white">Flat ₹{globalFees?.subscriptionDiscount || 40} off every cab ride (not auto)</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-6 h-6 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400"><Check size={12} strokeWidth={3} /></div>
                <span className="text-sm font-medium text-white">Priority Matching</span>
              </div>
            </div>
          </motion.div>
        ) : (
          <>
            {/* Value Props */}
            <div className="mb-10 mt-4 text-center">
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-24 h-24 bg-gradient-to-br from-purple-500/20 to-purple-900/10 border border-purple-500/30 rounded-3xl flex items-center justify-center mx-auto mb-4 shadow-[0_0_40px_rgba(168,85,247,0.3)]"
              >
                <Crown size={48} className="text-purple-400 drop-shadow-[0_0_15px_rgba(168,85,247,0.8)]" />
              </motion.div>
              <h2 className="text-3xl font-black text-white mb-3 tracking-tight">Upgrade to Pro</h2>
              <p className="text-zinc-400 text-sm max-w-[280px] mx-auto leading-relaxed">
                Unlock zero deposits, flat discounts, and priority matching for a seamless commute.
              </p>
            </div>

            <div className="grid gap-4 mb-10">
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex gap-4 items-center">
                <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center shrink-0">
                  <ShieldCheck size={24} className="text-purple-400" />
                </div>
                <div>
                  <h4 className="text-white font-bold text-sm">Zero Security Deposits</h4>
                  <p className="text-zinc-500 text-xs mt-1">Book rides instantly without paying upfront deposits.</p>
                </div>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex gap-4 items-center">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0">
                  <Tag size={24} className="text-emerald-400" />
                </div>
                <div>
                  <h4 className="text-white font-bold text-sm">₹{globalFees?.subscriptionDiscount || 40} Off Cab Rides</h4>
                  <p className="text-zinc-500 text-xs mt-1">Flat discount applied automatically on all your cab bookings (auto excluded).</p>
                </div>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex gap-4 items-center">
                <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0">
                  <Zap size={24} className="text-blue-400" />
                </div>
                <div>
                  <h4 className="text-white font-bold text-sm">Priority Matching</h4>
                  <p className="text-zinc-500 text-xs mt-1">Your requests get pushed to drivers faster.</p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <button 
                disabled={processing}
                onClick={() => setSelectedPlan('1month')}
                className="w-full relative overflow-hidden bg-gradient-to-br from-[#1c1c1e] to-[#121213] border border-white/[0.05] rounded-3xl p-6 text-left hover:border-purple-500/50 transition-colors disabled:opacity-50"
              >
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h3 className="text-white font-black text-xl">1 Month</h3>
                    <p className="text-zinc-500 text-xs font-medium uppercase tracking-wider mt-1">Starter</p>
                  </div>
                  <div className="text-right">
                    <div className="text-white font-black text-2xl">₹{globalFees?.subscription1Month || 19}</div>
                    <div className="text-zinc-500 text-[10px] uppercase tracking-wider font-bold">/1 month</div>
                  </div>
                </div>
              </button>

              <button 
                disabled={processing}
                onClick={() => setSelectedPlan('3months')}
                className="w-full relative overflow-hidden bg-gradient-to-br from-[#1c1c1e] to-[#121213] border border-white/[0.05] rounded-3xl p-6 text-left hover:border-purple-500/50 transition-colors disabled:opacity-50"
              >
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h3 className="text-white font-black text-xl">3 Months</h3>
                    <p className="text-zinc-500 text-xs font-medium uppercase tracking-wider mt-1">Quarterly</p>
                  </div>
                  <div className="text-right">
                    <div className="text-white font-black text-2xl">₹{globalFees?.subscription3Months || 57}</div>
                    <div className="text-zinc-500 text-[10px] uppercase tracking-wider font-bold">/3 months</div>
                  </div>
                </div>
              </button>

              <button 
                disabled={processing}
                onClick={() => setSelectedPlan('6months')}
                className="w-full relative overflow-hidden bg-gradient-to-br from-[#1c1c1e] to-[#121213] border border-white/[0.05] rounded-3xl p-6 text-left hover:border-purple-500/50 transition-colors disabled:opacity-50"
              >
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h3 className="text-white font-black text-xl">6 Months</h3>
                    <p className="text-zinc-500 text-xs font-medium uppercase tracking-wider mt-1">Half Yearly</p>
                  </div>
                  <div className="text-right mt-3">
                    <div className="text-white font-black text-2xl">₹{globalFees?.subscription6Months || 114}</div>
                    <div className="text-zinc-500 text-[10px] uppercase tracking-wider font-bold">/6 months</div>
                  </div>
                </div>
              </button>
              
              <button 
                disabled={processing}
                onClick={() => setSelectedPlan('1year')}
                className="w-full relative overflow-hidden bg-gradient-to-br from-purple-900/40 to-indigo-900/20 border border-purple-500/50 rounded-3xl p-6 text-left hover:border-purple-400 transition-colors shadow-[0_0_30px_rgba(168,85,247,0.15)] disabled:opacity-50"
              >
                <div className="absolute top-0 right-0 bg-purple-500 text-white text-[10px] font-black uppercase tracking-widest px-4 py-1.5 rounded-bl-xl">
                  Best Value
                </div>
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h3 className="text-white font-black text-xl">1 Year</h3>
                    <p className="text-purple-300/60 text-xs font-medium uppercase tracking-wider mt-1">Annual Pro</p>
                  </div>
                  <div className="text-right mt-3">
                    <div className="text-white font-black text-2xl">₹{globalFees?.subscription1Year || 199}</div>
                    <div className="text-purple-300/60 text-[10px] uppercase tracking-wider font-bold">/1 year</div>
                  </div>
                </div>
              </button>
            </div>
          </>
        )}
      </div>
    </div>

    <AnimatePresence>
        {selectedPlan && (
          <div 
            className="fixed inset-0 z-[99999] bg-black/60 flex items-end justify-center pointer-events-auto"
            onClick={() => !processing && setSelectedPlan(null)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="w-full bg-[#1A1A1A] rounded-t-[24px] p-6 pb-safe flex flex-col border border-white/10"
              style={{ paddingBottom: 'calc(24px + env(safe-area-inset-bottom, 24px))' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-white">Unlock CampusMobility Pro</h2>
                <button disabled={processing} onClick={() => setSelectedPlan(null)} className="p-2 rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 disabled:opacity-50">
                  <X size={20} />
                </button>
              </div>
              
              <div className="bg-[#2A2A2A] rounded-xl p-4 mb-6 border border-white/5">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-zinc-400">Plan Selected</span>
                  <span className="text-white font-medium">
                    {selectedPlan === '1month' ? '1 Month' : selectedPlan === '3months' ? '3 Months' : selectedPlan === '6months' ? '6 Months' : '1 Year'}
                  </span>
                </div>
                <div className="flex flex-col gap-2 py-3 border-y border-white/5 my-2">
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400"><Check size={10} strokeWidth={3} /></div>
                    <span className="text-xs text-zinc-300">Zero Security Deposits</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400"><Check size={10} strokeWidth={3} /></div>
                    <span className="text-xs text-zinc-300">₹{globalFees?.subscriptionDiscount || 40} Off Cab Rides</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400"><Check size={10} strokeWidth={3} /></div>
                    <span className="text-xs text-zinc-300">Priority Matching</span>
                  </div>
                </div>
                <div className="flex justify-between items-center mt-3">
                  <span className="text-zinc-400">Total to Pay</span>
                  <span className="text-purple-400 font-bold text-lg">
                    ₹{selectedPlan === '1month' ? (globalFees?.subscription1Month || 19) : 
                      selectedPlan === '3months' ? (globalFees?.subscription3Months || 57) : 
                      selectedPlan === '6months' ? (globalFees?.subscription6Months || 114) : 
                      (globalFees?.subscription1Year || 199)}
                  </span>
                </div>
              </div>

              <SmartSlider
                onConfirm={confirmSubscription}
                theme="purple"
                label={`Slide to Pay ₹${selectedPlan === '1month' ? (globalFees?.subscription1Month || 19) : 
                  selectedPlan === '3months' ? (globalFees?.subscription3Months || 57) : 
                  selectedPlan === '6months' ? (globalFees?.subscription6Months || 114) : 
                  (globalFees?.subscription1Year || 199)}`}
                successText="Redirecting..."
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
