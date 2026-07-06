import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, MessageSquare, Phone, Shield, Info, HelpCircle } from 'lucide-react';
import { GlassButton, GlassDock, GlassFilter } from '../ui/liquid-glass';

const CampusAssistant: React.FC = () => {
  const navigate = useNavigate();

  const dockIcons = [
    {
      src: "https://cdn-icons-png.flaticon.com/512/5968/5968841.png", // WhatsApp icon
      alt: "WhatsApp Support",
      onClick: () => window.open('https://wa.me/911234567890', '_blank')
    },
    {
      src: "https://cdn-icons-png.flaticon.com/512/281/281769.png", // Gmail icon
      alt: "Email Support",
      onClick: () => window.location.href = 'mailto:support@campusmobility.edu'
    },
    {
      src: "https://cdn-icons-png.flaticon.com/512/724/724664.png", // Phone icon
      alt: "Call Support",
      onClick: () => window.location.href = 'tel:+911234567890'
    },
    {
      src: "https://cdn-icons-png.flaticon.com/512/1041/1041916.png", // Chat icon
      alt: "Live Chat",
      onClick: () => alert("Live Chat is currently offline. Please try WhatsApp.")
    }
  ];

  return (
    <div 
      className="min-h-screen flex flex-col items-center justify-center p-6 relative overflow-hidden"
      style={{
        background: `linear-gradient(rgba(0,0,0,0.7), rgba(0,0,0,0.7)), url("https://images.unsplash.com/photo-1541339907198-e08759df9a13?q=80&w=1470&auto=format&fit=crop")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        animation: 'moveBackground 60s linear infinite'
      }}
    >
      <GlassFilter />
      
      {/* Back Button */}
      <div className="absolute left-6 z-50" style={{ top: 'calc(var(--sat) + 1rem)' }}>
        <button 
          onClick={() => navigate(-1)}
          className="w-12 h-12 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-white transition-transform active:scale-90"
        >
          <ArrowLeft size={24} />
        </button>
      </div>

      <div className="flex flex-col gap-10 items-center justify-center max-w-md w-full z-10 text-center">
        <div className="space-y-2">
          <div className="flex justify-center mb-4">
            <div className="w-20 h-20 rounded-3xl bg-emerald-500/20 backdrop-blur-xl border border-emerald-500/30 flex items-center justify-center shadow-[0_0_30px_rgba(16,185,129,0.2)]">
              <MessageSquare size={40} className="text-emerald-400" />
            </div>
          </div>
          <h1 className="text-4xl font-black text-white tracking-tight">Campus Assistant</h1>
          <p className="text-zinc-400 font-medium text-sm px-4">
            Hi, I'm your Campus Assistant. How can I help you navigate the campus today?
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 w-full px-4">
          <GlassButton className="w-full" onClick={() => navigate('/support')}>
            <div className="flex items-center gap-4 text-white">
              <HelpCircle className="text-emerald-400" />
              <div className="text-left">
                <p className="font-bold text-sm uppercase tracking-wider">Raise a Ticket</p>
                <p className="text-[10px] text-zinc-400">Report an issue or give feedback</p>
              </div>
            </div>
          </GlassButton>

          <GlassButton className="w-full" onClick={() => alert("Checking safety features...")}>
            <div className="flex items-center gap-4 text-white">
              <Shield className="text-red-400" />
              <div className="text-left">
                <p className="font-bold text-sm uppercase tracking-wider">Campus Safety</p>
                <p className="text-[10px] text-zinc-400">View emergency protocols and SOS</p>
              </div>
            </div>
          </GlassButton>
        </div>

        <div className="mt-4">
          <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.3em] mb-4">Quick Connect</p>
          <GlassDock icons={dockIcons} className="max-w-[300px]" />
        </div>
      </div>

      {/* Footer Info */}
      <div className="absolute bottom-10 text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] px-10 text-center">
        CampusMobility Support System • v1.0.1
      </div>
    </div>
  );
};

export default CampusAssistant;
