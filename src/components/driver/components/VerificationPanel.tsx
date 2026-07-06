import React from 'react';
import { ShieldAlert, AlertCircle } from 'lucide-react';

interface VerificationPanelProps {
  t: any;
  navigate: (path: string) => void;
}

export const VerificationPanel: React.FC<VerificationPanelProps> = ({ t, navigate }) => {
  return (
    <div className="bg-white rounded-lg p-6 text-center space-y-4 shadow border-2 border-zinc-350">
      <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mx-auto border-2 border-amber-200">
        <ShieldAlert className="text-amber-600" size={32} />
      </div>
      <div className="space-y-1">
        <h3 className="text-xl font-bold text-zinc-950 uppercase tracking-tight">{t.verificationRequired}</h3>
        <p className="text-zinc-650 text-sm font-medium leading-relaxed font-sans">
          {t.underReview}
        </p>
      </div>
      <div className="bg-amber-50 rounded-lg p-3.5 border-2 border-amber-100">
        <div className="flex items-center justify-center gap-1.5 text-amber-700 font-bold text-xs uppercase tracking-widest mb-0.5">
          <AlertCircle size={14} /> {t.statusPending}
        </div>
        <p className="text-zinc-700 text-xs font-semibold">{t.takesTime}</p>
      </div>
      <div className="pt-2">
        <button
          onClick={() => navigate('/profile')}
          className="w-full bg-zinc-950 text-white py-3.5 rounded-lg font-bold text-sm uppercase tracking-widest hover:bg-zinc-800 transition-none shadow"
        >
          {t.viewProfile}
        </button>
      </div>
    </div>
  );
};
