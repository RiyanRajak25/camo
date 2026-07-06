import React from 'react';
import { Clock } from 'lucide-react';
import { DynamicAddress } from './DynamicAddress';

interface IncomingRequestsProps {
  availableRequests: any[];
  currentTrip: any;
  categories: any[];
  language: 'en' | 'hi' | 'gu';
  t: any;
  handleReject: (id: string) => void;
  handleAccept: (ride: any) => void;
}

export const IncomingRequests: React.FC<IncomingRequestsProps> = ({
  availableRequests,
  currentTrip,
  categories,
  language,
  t,
  handleReject,
  handleAccept,
}) => {
  if (availableRequests.length === 0 || currentTrip) return null;

  return (
    <div className="space-y-4 max-h-[40vh] overflow-y-auto pr-1 mb-1">
      {/* Style block for request card textures */}
      <style>{`
        .request-card-textured {
          background-color: #ffffff;
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.065'/%3E%3C/svg%3E"),
            linear-gradient(180deg, #ffffff 0%, #f7f7f9 100%);
        }

        .btn-reject-textured {
          background-color: #ffffff;
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.05'/%3E%3C/svg%3E"),
            linear-gradient(180deg, #ffffff 0%, #f1f2f4 100%);
        }

        .btn-accept-textured {
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.075'/%3E%3C/svg%3E"),
            linear-gradient(180deg, #10b981 0%, #059669 100%);
        }
      `}</style>

      {availableRequests.map((ride) => (
        <div
          key={ride.id}
          className="request-card-textured text-zinc-950 rounded-xl p-5 shadow-[0_12px_28px_rgba(0,0,0,0.12)] space-y-4 border-2 border-zinc-400 relative overflow-hidden transition-all duration-300"
        >
          {/* Top highlight bar */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-green-500" />

          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0 flex-1">
              <p className="text-green-600 font-extrabold text-[10px] uppercase tracking-wider leading-none">{t.newRequest}</p>
              <h2 className="text-base font-black text-zinc-900 tracking-tight truncate leading-tight mt-1">
                {categories.find((c) => c.id === ride.rideType)?.name ||
                  t[ride.rideType.toLowerCase() as keyof typeof t] ||
                  ride.rideType}
              </h2>
              {(ride.scheduledAt || ride.scheduledTime) && (
                <div className="flex items-center gap-1.5 text-blue-600 mt-1">
                  <Clock size={12} />
                  <span className="text-[10px] font-black uppercase tracking-wider">
                    {t.scheduledFor}{' '}
                    {new Date(ride.scheduledAt || ride.scheduledTime).toLocaleString(language, {
                      hour: '2-digit',
                      minute: '2-digit',
                      day: 'numeric',
                      month: 'short',
                    })}
                  </span>
                </div>
              )}
            </div>
            <div className="text-right shrink-0">
              <p className="text-xl font-black text-zinc-950">₹{ride.fare.toFixed(0)}</p>
              <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-wider mt-0.5">{ride.distance}</p>
            </div>
          </div>

          {/* Clean Address Timeline */}
          <div className="relative pl-5 space-y-3.5 mt-2">
            <div className="absolute left-[7px] top-1.5 bottom-1.5 w-0.5 bg-zinc-200" />

            <div className="relative flex items-start gap-2.5">
              <div className="absolute -left-[20px] top-1 w-3 h-3 bg-white border-2 border-green-500 rounded-full z-10 flex items-center justify-center" />
              <div className="min-w-0 flex-1">
                <p className="text-[9px] font-black text-zinc-500 uppercase tracking-wider leading-none">Pickup</p>
                <p className="font-extrabold text-sm text-zinc-700 mt-1 truncate">
                  <DynamicAddress address={ride.pickup.address} language={language} />
                </p>
              </div>
            </div>

            <div className="relative flex items-start gap-2.5">
              <div className="absolute -left-[20px] top-1 w-3 h-3 bg-white border-2 border-red-500 rounded-full z-10 flex items-center justify-center" />
              <div className="min-w-0 flex-1">
                <p className="text-[9px] font-black text-zinc-500 uppercase tracking-wider leading-none">Dropoff</p>
                <p className="font-extrabold text-sm text-zinc-950 mt-1 truncate">
                  <DynamicAddress address={ride.dropoff.address} language={language} />
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              onClick={() => handleReject(ride.id)}
              className="btn-reject-textured py-3 rounded-lg font-black text-zinc-650 hover:border-zinc-400 active:scale-95 transition-all text-xs uppercase tracking-widest border border-zinc-350 shadow-sm"
            >
              {t.reject}
            </button>
            <button
              onClick={() => handleAccept(ride)}
              className="btn-accept-textured text-white py-3 rounded-lg font-black hover:from-green-650 hover:to-green-750 active:scale-95 transition-all text-xs uppercase tracking-widest border border-green-700 shadow-md shadow-green-100/50"
            >
              {t.accept}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
