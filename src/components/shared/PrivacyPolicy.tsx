import React from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, Shield, Lock, Eye, FileText, Database, UserCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function PrivacyPolicy() {
  const navigate = useNavigate();

  const sections = [
    {
      icon: Eye,
      title: 'Information Collection',
      content: 'We collect information you provide directly to us, such as when you create or modify your account, request on-demand services, contact customer support, or otherwise communicate with us. This information may include: name, email, phone number, postal address, profile picture, payment method, and other information you choose to provide.'
    },
    {
      icon: Database,
      title: 'Data Usage',
      content: 'The information we collect is used to provide, maintain, and improve our services, such as to facilitate payments, send receipts, provide products and services you request (and send related information), develop new features, provide customer support, and send administrative messages.'
    },
    {
      icon: Lock,
      title: 'Security',
      content: 'We are committed to ensuring that your information is secure. In order to prevent unauthorized access or disclosure, we have put in place suitable physical, electronic and managerial procedures to safeguard and secure the information we collect online.'
    },
    {
      icon: UserCheck,
      title: 'Permissions',
      content: 'Our app requires certain permissions to function correctly, including Location (to match you with nearby drivers/riders), Camera (for profile pictures), and Notifications (for ride updates and alerts). You can manage these permissions in your device settings.'
    },
    {
      icon: Shield,
      title: 'Sharing of Information',
      content: 'We may share the information we collect about you as described in this statement or as described at the time of collection or sharing, including: With drivers or riders to enable them to provide the services you request; with third parties to provide you a service you requested through a partnership or promotional offering made by a third party or us.'
    }
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50 font-sans pt-[var(--sat)] pb-[calc(var(--sab)+20px)]">
      {/* Header */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-zinc-950/80 backdrop-blur-xl border-b border-white/5 px-4 h-16 flex items-center pt-[var(--sat)]">
        <button 
          onClick={() => navigate(-1)}
          className="w-10 h-10 rounded-full flex items-center justify-center bg-zinc-900 border border-white/5 text-zinc-400 active:scale-95 transition-all"
        >
          <ChevronLeft size={20} />
        </button>
        <h1 className="ml-4 text-sm font-black uppercase tracking-widest text-zinc-100">Privacy Policy</h1>
      </div>

      <div className="px-6 pt-24 pb-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="flex flex-col items-center mb-10">
            <div className="w-16 h-16 bg-emerald-500/10 rounded-3xl flex items-center justify-center text-emerald-500 border border-emerald-500/20 mb-6 shadow-[0_0_40px_rgba(16,185,129,0.1)]">
              <Shield size={32} />
            </div>
            <h2 className="text-3xl font-black text-white tracking-tight text-center mb-2">Your Privacy Matters</h2>
            <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest">Last updated: April 2026</p>
          </div>

          <div className="space-y-8">
            {sections.map((section, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1 * index }}
                className="bg-zinc-900/50 border border-white/[0.03] rounded-3xl p-6"
              >
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-10 h-10 rounded-2xl bg-zinc-950 border border-white/5 flex items-center justify-center text-emerald-500 shadow-inner">
                    <section.icon size={20} />
                  </div>
                  <h3 className="text-lg font-black text-white tracking-tight">{section.title}</h3>
                </div>
                <p className="text-zinc-400 text-sm leading-relaxed font-medium">
                  {section.content}
                </p>
              </motion.div>
            ))}
          </div>

          <div className="mt-12 p-8 rounded-3xl bg-emerald-500/5 border border-emerald-500/10 text-center">
            <div className="w-12 h-12 bg-emerald-500/10 rounded-2xl flex items-center justify-center text-emerald-500 mx-auto mb-4">
              <FileText size={24} />
            </div>
            <h4 className="text-white font-black mb-2 tracking-tight">Full Terms of Service</h4>
            <p className="text-zinc-500 text-xs font-medium leading-relaxed mb-6">
              By using CampusMobility, you agree to our full Terms of Service and data processing agreements.
            </p>
            <button className="w-full py-4 bg-zinc-50 text-black font-black text-xs uppercase tracking-widest rounded-2xl hover:bg-white active:scale-[0.98] transition-all">
              Read Terms of Service
            </button>
          </div>

          <p className="mt-10 text-center text-zinc-700 text-[10px] font-bold uppercase tracking-widest">
            CampusMobility • Secure & Private
          </p>
        </motion.div>
      </div>
    </div>
  );
}
