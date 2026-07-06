import React from 'react';
import { TrendingUp, Users } from 'lucide-react';

interface StatsGridProps {
  stats: {
    earnings: number;
    totalRides: number;
  };
  t: any;
}

export const StatsGrid: React.FC<StatsGridProps> = ({ stats, t }) => {
  return (
    <div className="absolute top-[calc(env(safe-area-inset-top,0px)+4.75rem)] sm:top-[calc(env(safe-area-inset-top,0px)+5.5rem)] left-0 right-0 z-20 px-3 xs:px-4 sm:px-6 flex gap-2 sm:gap-3">
      {/* Style block for card texture */}
      <style>{`
        .stats-card-textured {
          background-color: #ffffff;
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.04'/%3E%3C/svg%3E"),
            linear-gradient(180deg, #ffffff 0%, #f7f7f9 100%);
        }
      `}</style>

      <div className="flex-1 stats-card-textured p-2.5 xs:p-3 sm:p-4 rounded-xl border border-zinc-350 shadow-[0_8px_24px_rgba(0,0,0,0.05)] flex items-center gap-2 sm:gap-3 transition-all relative overflow-hidden">
        {/* Subtle highlight texture */}
        <div className="absolute top-0 inset-x-0 h-[1.5px] bg-white/80 z-10" />
        <div className="w-8 h-8 xs:w-10 xs:h-10 sm:w-11 sm:h-11 bg-green-50/50 rounded-lg border border-green-200 flex items-center justify-center text-green-600 shrink-0">
          <TrendingUp size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[9px] xs:text-xs font-black text-zinc-500 uppercase tracking-wider truncate leading-tight">{t.earningsToday}</p>
          <p className="text-base sm:text-lg font-black text-zinc-950 mt-0.5">₹{stats.earnings.toFixed(0)}</p>
        </div>
      </div>

      <div className="flex-1 stats-card-textured p-2.5 xs:p-3 sm:p-4 rounded-xl border border-zinc-350 shadow-[0_8px_24px_rgba(0,0,0,0.05)] flex items-center gap-2 sm:gap-3 transition-all relative overflow-hidden">
        {/* Subtle highlight texture */}
        <div className="absolute top-0 inset-x-0 h-[1.5px] bg-white/80 z-10" />
        <div className="w-8 h-8 xs:w-10 xs:h-10 sm:w-11 sm:h-11 bg-zinc-50 rounded-lg border border-zinc-300 flex items-center justify-center text-zinc-650 shrink-0">
          <Users size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[9px] xs:text-xs font-black text-zinc-500 uppercase tracking-wider truncate leading-tight">{t.totalRides}</p>
          <p className="text-base sm:text-lg font-black text-zinc-950 mt-0.5">{stats.totalRides}</p>
        </div>
      </div>
    </div>
  );
};
