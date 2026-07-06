import React from 'react';
import { Clock, Users } from 'lucide-react';
import { DynamicAddress } from './DynamicAddress';

interface ScheduledRidesListProps {
  scheduledRides: any[];
  currentTrip: any;
  isOnline: boolean;
  language: 'en' | 'hi' | 'gu';
  t: any;
  handleAcceptScheduled: (ride: any) => void;
}

export const ScheduledRidesList: React.FC<ScheduledRidesListProps> = ({
  scheduledRides,
  currentTrip,
  isOnline,
  language,
  t,
  handleAcceptScheduled,
}) => {
  if (scheduledRides.length === 0 || currentTrip || !isOnline) return null;

  return (
    <div className="space-y-3 mb-4">
      <div className="flex items-center justify-between px-2">
        <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest">{t.scheduledRides}</h3>
        <span className="bg-blue-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">{scheduledRides.length}</span>
      </div>
      <div className="space-y-3 max-h-[30vh] overflow-y-auto pr-1">
        {scheduledRides.map((ride) => (
          <div
            key={ride.id}
            className="bg-white border-2 border-zinc-350 rounded-lg p-5 shadow space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Clock size={14} className="text-blue-500" />
                <p className="text-blue-600 font-bold text-xs uppercase tracking-wider">
                  {t.scheduledFor}{' '}
                  {ride.scheduledAt || ride.scheduledTime
                    ? new Date(ride.scheduledAt || ride.scheduledTime).toLocaleString(language, {
                        hour: '2-digit',
                        minute: '2-digit',
                        day: 'numeric',
                        month: 'short',
                      })
                    : '...'}
                </p>
              </div>
              <p className="text-xl font-black text-zinc-950">₹{ride.fare.toFixed(0)}</p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-4 h-4 bg-green-50 border border-green-200 rounded-full flex items-center justify-center shrink-0">
                  <div className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                </div>
                <p className="font-bold text-sm text-zinc-550 truncate">
                  <DynamicAddress address={ride.pickup.address} language={language} />
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="w-4 h-4 bg-red-50 border border-red-200 rounded-full flex items-center justify-center shrink-0">
                  <div className="w-1.5 h-1.5 bg-red-500 rounded-full" />
                </div>
                <p className="font-bold text-sm text-zinc-955 truncate">
                  <DynamicAddress address={ride.dropoff.address} language={language} />
                </p>
              </div>
            </div>

            {ride.isShared && (
              <div className="flex items-center gap-2 text-zinc-550 bg-zinc-50 p-2.5 rounded border-2 border-zinc-300">
                <Users size={14} />
                <span className="text-xs font-bold uppercase tracking-wider">
                  {ride.passengers?.length || 1} Passengers (Shared Ride)
                </span>
              </div>
            )}

            <button
              onClick={() => handleAcceptScheduled(ride)}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3.5 rounded-lg font-bold text-xs uppercase tracking-widest transition-none shadow"
            >
              {t.acceptScheduled}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
