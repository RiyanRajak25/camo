import React, { useState } from 'react';
import { Clock, Users, Phone, Smartphone, Bell, Loader2, Map as MapIcon } from 'lucide-react';
import { DynamicAddress } from './DynamicAddress';
import { SmartSlider } from '../../ui/smart-slider';

interface ActiveTripPanelProps {
  currentTrip: any;
  tripStatus: 'to_pickup' | 'to_dropoff';
  distanceToTarget: string;
  etaToTarget: string;
  initiateCall: (tripId: string, riderId: string, riderName: string) => void;
  callRiderPhone: (tripId: string, riderId: string, riderName: string) => void;
  phoneLoading: boolean;
  openGoogleMapsNavigation: (lat: number, lng: number, label?: string) => void;
  handleArrivedAtPickup: () => Promise<any>;
  setShowOTPModal: (show: boolean) => void;
  handleComplete: () => Promise<any>;
  language: 'en' | 'hi' | 'gu';
  t: any;
  handleFinish?: () => void;
}

export const ActiveTripPanel: React.FC<ActiveTripPanelProps> = ({
  currentTrip,
  tripStatus,
  distanceToTarget,
  etaToTarget,
  initiateCall,
  callRiderPhone,
  phoneLoading,
  openGoogleMapsNavigation,
  handleArrivedAtPickup,
  setShowOTPModal,
  handleComplete,
  language,
  t,
  handleFinish,
}) => {
  const [confirmState, setConfirmState] = useState<'none' | 'arrived' | 'complete' | 'cash'>('none');

  if (!currentTrip) return null;

  return (
    <div className="active-trip-card-textured rounded-xl p-5 space-y-6 shadow-[0_12px_28px_rgba(0,0,0,0.12)] border-2 border-zinc-450 max-h-[75dvh] overflow-y-auto relative">
      {/* Style block for active trip textures */}
      <style>{`
        .active-trip-card-textured {
          background-color: #ffffff;
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.08'/%3E%3C/svg%3E");
        }

        .inner-container-textured {
          background-color: #ffffff;
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.065'/%3E%3C/svg%3E");
          border: 2px solid #e4e4e7;
        }

        .btn-call-textured {
          background-color: #ffffff;
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.06'/%3E%3C/svg%3E");
        }

        .btn-chat-textured {
          background-color: #ffffff;
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.06'/%3E%3C/svg%3E");
        }

        .btn-bell-textured {
          background-color: #ffffff;
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.06'/%3E%3C/svg%3E");
        }

        .btn-primary-textured {
          background-color: #16a34a; /* solid normal green-600 */
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.075'/%3E%3C/svg%3E");
        }

        .btn-cancel-textured {
          background-color: #ffffff;
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.05'/%3E%3C/svg%3E");
        }

        .btn-navigate-textured {
          background-color: #2563eb; /* solid blue-600 */
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.07'/%3E%3C/svg%3E");
        }
      `}</style>

      {/* Top green accent border */}
      <div className="absolute top-0 inset-x-0 h-1.5 bg-green-600 rounded-t-xl" />

      {/* Rider Info Area */}
      <div className="space-y-4">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 bg-white rounded-lg flex items-center justify-center overflow-hidden border-2 border-zinc-350 shadow-sm shrink-0">
            <img
              src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${currentTrip.riderId}`}
              alt="Rider"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest leading-none">Active Rider</p>
            <h3 className="font-black text-lg text-zinc-950 mt-1 truncate">{currentTrip.riderName}</h3>
            <div className="flex items-center gap-1.5 text-green-600 text-xs font-bold uppercase tracking-wider mt-1.5">
              <Clock size={12} className="stroke-[2.5]" />
              <span>{distanceToTarget}</span>
              <span className="text-zinc-300">•</span>
              <span>{etaToTarget}</span>
            </div>
            {currentTrip.isShared && (
              <div className="flex items-center gap-1 text-blue-600 text-[10px] font-black uppercase tracking-wider mt-1">
                <Users size={12} /> {currentTrip.passengers?.length || 1} Passengers
              </div>
            )}
          </div>
        </div>

        {/* Contact and Action Buttons (Dedicated row for perfect horizontal fit) */}
        <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-zinc-100">
          <button
            onClick={() => {
              if (currentTrip.id && currentTrip.riderId) {
                initiateCall(currentTrip.id, currentTrip.riderId, currentTrip.riderName || 'Rider');
              }
            }}
            className="flex items-center justify-center gap-1.5 py-3 btn-call-textured text-green-600 rounded-lg text-xs font-black uppercase tracking-wider border border-green-300 shadow-sm active:scale-95 transition-all"
            title="In-app voice call"
          >
            <Phone size={14} />
            <span>Call</span>
          </button>
          <button
            onClick={() =>
              currentTrip.id &&
              currentTrip.riderId &&
              callRiderPhone(currentTrip.id, currentTrip.riderId, currentTrip.riderName || 'Rider')
            }
            disabled={phoneLoading}
            className="flex items-center justify-center gap-1.5 py-3 btn-chat-textured text-blue-600 rounded-lg text-xs font-black uppercase tracking-wider border border-blue-300 shadow-sm disabled:opacity-50 active:scale-95 transition-all"
            title="Call rider on phone"
          >
            {phoneLoading ? <Loader2 size={14} className="animate-spin" /> : <Smartphone size={14} />}
            <span>Phone</span>
          </button>
          <button className="flex items-center justify-center gap-1.5 py-3 btn-bell-textured text-zinc-400 rounded-lg text-xs font-black uppercase tracking-wider border border-zinc-350 shadow-sm active:scale-95 transition-all">
            <Bell size={14} />
            <span>Alert</span>
          </button>
        </div>
      </div>

      {/* Target Address Panel */}
      <div className="inner-container-textured p-5 rounded-lg space-y-4 border-2 border-zinc-400 shadow-inner">
        <div className="flex items-center justify-between">
          <p className="text-zinc-500 text-[10px] font-black uppercase tracking-widest leading-none">
            {tripStatus === 'to_pickup' ? t.pickupLocation : t.dropoffLocation}
          </p>
          <div className={`w-2.5 h-2.5 rounded-full ${tripStatus === 'to_pickup' ? 'bg-green-500 animate-pulse' : 'bg-red-500 animate-pulse'}`} />
        </div>
        <p className="font-extrabold text-sm text-zinc-950 leading-snug">
          <DynamicAddress
            address={tripStatus === 'to_pickup' ? currentTrip.pickup.address : currentTrip.dropoff.address}
            language={language}
          />
        </p>

        <button
          onClick={() => {
            const target = tripStatus === 'to_pickup' ? currentTrip.pickup : currentTrip.dropoff;
            openGoogleMapsNavigation(target.lat, target.lng, target.address);
          }}
          className="w-full flex items-center justify-center gap-1.5 btn-navigate-textured text-white py-3 rounded-lg font-black text-xs uppercase tracking-wider border border-blue-800 shadow-md shadow-blue-100/50 active:scale-95 transition-all"
        >
          <MapIcon size={14} />
          Navigate in Google Maps
        </button>
      </div>

      {/* Action Flow Section */}
      <div className="pt-2">
        {currentTrip.status === 'accepted' ? (
          <SmartSlider
            onConfirm={handleArrivedAtPickup}
            theme="green"
            label={t.arrivedAtPickup || 'SLIDE TO CONFIRM ARRIVED'}
            successText="Arrived ✓"
            lightMode={true}
          />
        ) : currentTrip.status === 'arrived' ? (
          <SmartSlider
            onConfirm={() => setShowOTPModal(true)}
            theme="green"
            label={t.startRide || 'SLIDE TO START RIDE'}
            successText="Enter OTP..."
            lightMode={true}
          />
        ) : currentTrip.status === 'completed' ? (
          currentTrip.paymentStatus === 'paid' ? (
            <div className="w-full text-center space-y-3">
              <div className="py-5 rounded-lg bg-green-50 border-2 border-green-500 shadow-md">
                <p className="font-black text-green-700 text-sm uppercase tracking-wider">Payment Received! ✓</p>
              </div>
              <button
                onClick={() => {
                  if (handleFinish) {
                    handleFinish();
                  }
                }}
                className="w-full btn-primary-textured text-white py-4 rounded-lg font-black text-xs uppercase tracking-widest border border-green-700 shadow-md shadow-green-100/50 active:scale-95 transition-all"
              >
                Close & Go Online
              </button>
            </div>
          ) : (
            <div className="w-full text-center space-y-4">
              <div className="py-5 rounded-lg bg-zinc-100 border-2 border-zinc-350 shadow-inner">
                <p className="font-extrabold text-zinc-500 text-sm uppercase tracking-wider">Waiting for Rider to Pay...</p>
              </div>
              <div className="space-y-3 pt-2">
                {handleFinish && (
                  <button
                    onClick={handleFinish}
                    className="w-full btn-cancel-textured text-zinc-650 py-3 rounded-lg font-black text-[10px] uppercase tracking-widest border border-zinc-350 active:scale-95 transition-all"
                  >
                    Force Clear & Go Online
                  </button>
                )}
              </div>
            </div>
          )
        ) : (
          <SmartSlider
            onConfirm={handleComplete}
            theme="green"
            label={t.completeTrip || 'SLIDE TO COMPLETE TRIP'}
            successText="Completing..."
            lightMode={true}
          />
        )}
      </div>
    </div>
  );
};
