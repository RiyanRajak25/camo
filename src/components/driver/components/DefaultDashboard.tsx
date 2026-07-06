import React from 'react';
import { Car } from 'lucide-react';

interface DefaultDashboardProps {
  availableRequests: any[];
  currentTrip: any;
  isOnline: boolean;
  t: any;
}

export const DefaultDashboard: React.FC<DefaultDashboardProps> = ({
  availableRequests,
  currentTrip,
  isOnline,
  t,
}) => {
  if (availableRequests.length > 0 || currentTrip) return null;

  return (
    <div className="card-textured rounded-xl p-6 text-center space-y-4 border-2 border-zinc-400 shadow-lg relative overflow-hidden transition-all duration-300">
      {/* Style block for radar spinner and card texture */}
      <style>{`
        .card-textured {
          background-color: #ffffff;
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.04'/%3E%3C/svg%3E"),
            linear-gradient(180deg, #ffffff 0%, #f7f7f9 100%);
        }

        .custom-radar-loader {
          position: relative;
          width: 96px;
          height: 96px;
          border: 3px solid #e4e4e7;
          overflow: hidden;
          border-radius: 50%;
          box-shadow: -3px -3px 8px rgba(255, 255, 255, 0.7),
            5px 5px 12px rgba(0, 0, 0, 0.08),
            inset -3px -3px 8px rgba(255, 255, 255, 0.8),
            inset 5px 5px 12px rgba(0, 0, 0, 0.08);
        }

        .custom-radar-loader span {
          position: absolute;
          width: 100%;
          height: 100%;
          border-radius: 50%;
          background-image: linear-gradient(
            -225deg,
            #047857 0%,
            #059669 50%,
            #10b981 100%
          );
          filter: blur(8px);
          z-index: 1;
          animation: custom-radar-animate 1.4s linear infinite;
        }

        @keyframes custom-radar-animate {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }
      `}</style>
      
      {/* Radar Search Loader */}
      <div className="custom-radar-loader mx-auto flex items-center justify-center">
        {isOnline && <span />}
        <div className="absolute inset-[12px] bg-zinc-950 rounded-full border border-zinc-900 shadow-[inset_-1.5px_-1.5px_4px_rgba(255,255,255,0.1),inset_2px_2px_4px_rgba(0,0,0,0.5)] z-10 flex items-center justify-center">
          <Car className={isOnline ? "text-green-500 animate-pulse" : "text-zinc-650"} size={22} />
        </div>
      </div>

      <div className="space-y-1">
        <h3 className="text-lg font-bold text-zinc-950">
          {isOnline ? t.waitingRequests : t.youAreOffline}
        </h3>
        <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider">
          {isOnline ? t.stayHighDemand : t.goOnlineEarn}
        </p>
      </div>
    </div>
  );
};
