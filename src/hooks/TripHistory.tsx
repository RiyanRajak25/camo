import React, { useEffect, useState } from 'react';
import { ChevronLeft, Clock, MapPin, Calendar, CreditCard, X, Loader2, Phone, Smartphone, CheckCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { collection, query, where, orderBy, limit, getDocs, getDocFromServer, doc, updateDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { motion, AnimatePresence } from 'motion/react';
import { useCall } from '../contexts/CallContext';
import { getParticipantPhone } from '../services/api';
import RideCompletionTicket from '../components/rider/RideCompletionTicket';
import FeedbackModal from '../components/shared/FeedbackModal';
import { SmartSlider } from '../components/ui/smart-slider';



interface Ride {
  id: string;
  riderId: string;
  pickup: { address: string };
  dropoff: { address: string };
  fare: number;
  createdAt: any;
  scheduledAt?: string;
  status: string;
  rideType: string;
  isShared?: boolean;
  availableSeats?: number;
  joinedRiders?: string[];
  // Driver fields written when driver accepts a scheduled ride
  driverId?: string;
  driverName?: string;
  driverPhoto?: string;
  vehicleNo?: string;
  isRated?: boolean;
}

export function TripHistory() {
  const navigate = useNavigate();
  const { initiateCall } = useCall();
  const [trips, setTrips] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<Record<string, any>>({});
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [phoneLoadingId, setPhoneLoadingId] = useState<string | null>(null);
  const [selectedTicketRide, setSelectedTicketRide] = useState<Ride | null>(null);
  const [feedbackRide, setFeedbackRide] = useState<Ride | null>(null);

  const handleSecureCall = async (
    e: React.MouseEvent,
    rideId: string,
    targetUserId: string,
    targetName: string
  ) => {
    e.stopPropagation();
    if (phoneLoadingId) return; // prevent double-tap
    setPhoneLoadingId(targetUserId);
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) throw new Error('Not authenticated');
      const token = await currentUser.getIdToken();
      const phone = await getParticipantPhone(rideId, targetUserId, token);
      if (!phone) {
        alert(`${targetName} has not registered a phone number yet.`);
        return;
      }
      // Open native dialer — number is in-memory only
      window.location.href = `tel:${phone}`;
    } catch (err: any) {
      console.error('[PhoneCall]', err.message);
      alert(`Could not get ${targetName}'s number: ${err.message}`);
    } finally {
      setPhoneLoadingId(null);
    }
  };

  const handleCancelRide = async (tripId: string) => {
    // Find the trip to check its scheduled time
    const trip = trips.find(t => t.id === tripId);
    if (trip && (trip.status === 'scheduled' || trip.status === 'scheduled_accepted') && trip.scheduledAt) {
      const scheduledTime = new Date(trip.scheduledAt).getTime();
      const currentTime = new Date().getTime();
      const diffMinutes = (scheduledTime - currentTime) / (1000 * 60);
      
      if (diffMinutes < 25 && diffMinutes > 0) {
        alert('Scheduled rides cannot be cancelled within 25 minutes of the scheduled time.');
        return;
      }
    }

    if (!window.confirm('Are you sure you want to cancel this scheduled ride?')) return;
    
    setCancellingId(tripId);
    try {
      // If there's an active driver, notify them and reset their status
      if (trip?.driverId) {
        // Send a push notification (this calls the server side function or uses the local service)
        import('../services/notificationService').then(({ sendPushNotification }) => {
          sendPushNotification(
            trip.driverId as string,
            'Ride Cancelled',
            'The rider has cancelled the scheduled ride.'
          ).catch(() => {});
        });
        
        // Reset driver status to online (Swallowing errors here because riders lack permission to edit drivers collection)
        updateDoc(doc(db, 'drivers', trip.driverId), {
          status: 'online'
        }).catch(() => {});
      }

      await updateDoc(doc(db, 'rides', tripId), {
        status: 'cancelled',
        updatedAt: new Date(),
        cancelledAt: new Date(),
        cancelledBy: 'rider'
      });
      // Optionally remove from the list or mark as cancelled. Here we remove to keep the history clean, 
      // or map it to show as cancelled. Let's map it.
      setTrips(prev => prev.map(t => t.id === tripId ? { ...t, status: 'cancelled' } : t));
    } catch (error) {
      console.error("Error cancelling ride:", error);
      alert("Failed to cancel ride. Please try again.");
    } finally {
      setCancellingId(null);
    }
  };

  useEffect(() => {
    const fetchTrips = async () => {
      if (!auth.currentUser) return;

      try {
        // Query 1: Rides where I am the announcer
        const q1 = query(
          collection(db, 'rides'),
          where('riderId', '==', auth.currentUser.uid),
          where('status', 'in', ['completed', 'scheduled', 'scheduled_accepted'])
        );

        // Run q1 first — this always works since riderId == my uid
        const snap1 = await getDocs(q1);
        const announcerTrips = snap1.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Ride[];
        const announcerTripIds = new Set(announcerTrips.map(t => t.id));

        // Query 2: Rides where I am a joined rider
        // Try the array-contains query first; fall back to notification-based lookup if denied
        let joinedTrips: Ride[] = [];

        try {
          const q2 = query(
            collection(db, 'rides'),
            where('joinedRiders', 'array-contains', auth.currentUser.uid),
            where('status', 'in', ['completed', 'scheduled', 'scheduled_accepted'])
          );
          const snap2 = await getDocs(q2);
          joinedTrips = snap2.docs
            .map(d => ({ id: d.id, ...d.data() } as Ride))
            .filter(t => !announcerTripIds.has(t.id)); // deduplicate
        } catch (permErr) {
          // Fallback: read ride IDs from accepted notifications and fetch each doc individually
          // Individual getDoc is allowed when the user is in joinedRiders (per security rules)
          console.warn('[TripHistory] joinedRiders query denied — falling back to notification-based lookup');
          try {
            const notifQuery = query(
              collection(db, 'notifications'),
              where('userId', '==', auth.currentUser.uid),
              where('type', '==', 'ride_accepted'),
              limit(20)
            );
            const notifSnap = await getDocs(notifQuery);
            const rideIds = [...new Set(
              notifSnap.docs
                .map(d => d.data()?.data?.rideId)
                .filter(Boolean)
                .filter((id: string) => !announcerTripIds.has(id))
            )] as string[];

            const rideFetches = await Promise.allSettled(
              rideIds.map(rideId => getDocFromServer(doc(db, 'rides', rideId)))
            );

            joinedTrips = rideFetches
              .filter((r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled' && r.value.exists())
              .map(r => ({ id: r.value.id, ...r.value.data() } as Ride))
              .filter(t => {
                const status = t.status;
                return status === 'completed' || status === 'scheduled' || status === 'scheduled_accepted';
              });
          } catch (fallbackErr) {
            console.error('[TripHistory] Fallback also failed:', fallbackErr);
          }
        }

        const fetchedTrips = [...announcerTrips, ...joinedTrips];

        // Sort by createdAt desc
        fetchedTrips.sort((a, b) => {
          const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt);
          const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt);
          return dateB - dateA;
        });

        const finalTrips = fetchedTrips.slice(0, 10);
        setTrips(finalTrips);

        // Fetch profiles for shared rides
        const uidsToFetch = new Set<string>();
        finalTrips.forEach(trip => {
          if (trip.isShared) {
            uidsToFetch.add(trip.riderId as any); // announcer
            trip.joinedRiders?.forEach(uid => uidsToFetch.add(uid));
          }
        });

        // Use allSettled so a permission-denied on any user doc doesn't crash the whole list
        const profileResults = await Promise.allSettled(
          Array.from(uidsToFetch).map(async (uid) => {
            const userDoc = await getDocFromServer(doc(db, 'users', uid));
            if (userDoc.exists()) return { uid, ...userDoc.data() };
            return null;
          })
        );
        const profileMap: Record<string, any> = {};
        profileResults.forEach(result => {
          if (result.status === 'fulfilled' && result.value) {
            profileMap[result.value.uid] = result.value;
          }
        });
        setProfiles(profileMap);

      } catch (error) {
        // Use plain console.error — handleFirestoreError re-throws which causes
        // an uncaught promise rejection that appears as a hard error in the console.
        console.error('[TripHistory] Error fetching trips:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchTrips();
  }, []);

  return (
    <>
    <div 
      className="min-h-screen bg-black flex flex-col font-sans"
      style={{ backgroundColor: '#000000', paddingBottom: 'calc(1.5rem + var(--sab))' }}
    >
      {/* ════════ HEADER ════════ */}
      <div 
        className="px-5 pt-[calc(var(--sat)+1.5rem)] pb-6 border-b border-white/[0.03] flex justify-between items-center sticky top-0 backdrop-blur-xl z-40"
        style={{ backgroundColor: 'rgba(0, 0, 0, 0.8)' }}
      >
        <div className="flex items-center gap-3">
          <button 
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center hover:bg-zinc-800 transition-colors"
          >
            <ChevronLeft size={18} className="text-white" />
          </button>
          <div className="flex flex-col">
            <h1 className="text-lg font-bold text-white tracking-tight">Your Trips</h1>
            <span className="text-[10px] font-bold text-zinc-600 uppercase tracking-[0.2em]">Journey History</span>
          </div>
        </div>
      </div>

      {/* ════════ CONTENT ════════ */}
      <div className="px-5 pt-4 pb-24 space-y-4">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
            <p className="text-zinc-500 font-bold text-[10px] uppercase tracking-[0.3em] animate-pulse">Retrieving Journeys...</p>
          </div>
        ) : trips.length > 0 ? (
          trips.map((trip, index) => (
            <motion.div 
              key={trip.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ 
                delay: index * 0.06,
                type: "spring",
                stiffness: 100,
                damping: 15,
                mass: 1
              }}
              whileHover={trip.status === 'completed' ? { 
                y: -6, 
                scale: 1.01,
                boxShadow: "0 20px 40px rgba(0, 0, 0, 0.85)"
              } : undefined}
              onClick={() => {
                if (trip.status === 'completed') {
                  setSelectedTicketRide(trip);
                }
              }}
              className={`border border-white/[0.05] shadow-[0_4px_24px_rgba(0,0,0,0.5)] rounded-2xl p-5 block relative group overflow-hidden ${
                trip.status === 'completed' ? 'cursor-pointer hover:border-emerald-400/50 transition-all duration-300' : ''
              }`}
              style={{}}
            >
              {/* Cardstock paper texture background layer (kept behind text to preserve razor-sharp text rendering) */}
              <div 
                className="absolute inset-0 bg-zinc-950 z-0 pointer-events-none rounded-2xl"
                style={{ 
                  filter: 'url(#paper-texture)',
                  backgroundImage: 'radial-gradient(circle at 50% 30%, #1e1e24 0%, #111115 100%), radial-gradient(circle at 1.5px 1.5px, rgba(255, 255, 255, 0.035) 1.2px, transparent 0)',
                  backgroundSize: '100% 100%, 10px 10px',
                }}
              />

              {/* Conductor validation punch hole */}
              {trip.status === 'completed' && (
                <div className="absolute right-6 top-[72px] w-[22px] h-[22px] rounded-full bg-black border border-white/5 shadow-[inset_0_4px_8px_rgba(0,0,0,0.95),_0_1px_1px_rgba(255,255,255,0.08)] z-20 flex items-center justify-center pointer-events-none">
                  {/* White cardstock edge rim highlight to simulate paper thickness */}
                  <div className="absolute -inset-[0.5px] rounded-full border border-white/10 pointer-events-none" />
                </div>
              )}

              {/* Cardstock grain overlay */}
              <div 
                className="absolute inset-0 pointer-events-none mix-blend-overlay opacity-[0.08] z-0"
                style={{
                  backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`
                }}
              />

              <div className="relative z-10 space-y-4">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-2 text-zinc-400">
                    <span className="text-xs font-mono font-black text-emerald-400 shrink-0 select-none">#{String(index + 1).padStart(2, '0')}</span>
                    <Calendar size={14} className="text-zinc-500 shrink-0" />
                    <div className="space-y-0.5">
                      <p className="text-[9px] font-semibold text-zinc-500 uppercase tracking-[0.2em] leading-none">Date & Time</p>
                      <p className="text-xs font-mono font-bold text-zinc-350 leading-none">
                        {(trip.status === 'scheduled' || trip.status === 'scheduled_accepted') && trip.scheduledAt 
                          ? new Date(trip.scheduledAt).toLocaleString()
                          : trip.createdAt?.toDate 
                            ? trip.createdAt.toDate().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
                            : 'Recent'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {trip.isShared && (
                      <span className="text-[10px] font-black uppercase tracking-widest leading-none text-blue-400 select-none">
                        Shared
                      </span>
                    )}
                    <span className={`text-[10px] font-black uppercase tracking-widest leading-none select-none ${
                      trip.status === 'scheduled' 
                        ? 'text-amber-400' 
                        : trip.status === 'scheduled_accepted'
                        ? 'text-blue-400'
                        : 'text-emerald-400'
                    }`}>
                      {trip.status === 'scheduled' ? 'Pending Driver' : 
                       trip.status === 'scheduled_accepted' ? 'Driver Accepted' : 
                       trip.status}
                    </span>
                  </div>
                </div>

              <div className="space-y-3 relative">
                <div className="flex items-center gap-3">
                  <span className="text-[9px] font-mono font-black text-emerald-400 w-10 shrink-0 uppercase tracking-wider select-none">FROM</span>
                  <p className="text-sm font-bold text-zinc-350 truncate">{trip.pickup.address}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[9px] font-mono font-black text-rose-400 w-10 shrink-0 uppercase tracking-wider select-none">TO</span>
                  <p className="text-sm font-bold text-zinc-200 truncate">{trip.dropoff.address}</p>
                </div>
              </div>

              {/* ── Driver Assigned Section (scheduled_accepted only) ── */}
              {trip.status === 'scheduled_accepted' && trip.driverId && (
                <div className="pt-4 border-t border-emerald-500/10">
                  {/* Header */}
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <p className="text-[10px] text-emerald-400 font-black uppercase tracking-widest">Driver Assigned</p>
                  </div>

                  <div className="flex items-center gap-3 bg-emerald-500/5 border border-emerald-500/15 rounded-2xl px-3 py-3">
                    {/* Avatar */}
                    <div className="w-11 h-11 rounded-xl overflow-hidden border border-emerald-500/30 shrink-0">
                      <img
                        src={trip.driverPhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${trip.driverId}`}
                        alt={trip.driverName || 'Driver'}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    {/* Name + vehicle */}
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Your Driver</p>
                      <p className="text-sm font-black text-white truncate">{trip.driverName || 'Driver'}</p>
                      {trip.vehicleNo && (
                        <p className="text-[11px] text-zinc-400 font-mono">{trip.vehicleNo}</p>
                      )}
                    </div>

                    {/* Dual call buttons */}
                    <div className="flex gap-2 shrink-0">
                      {/* In-app WebRTC call */}
                      <button
                        id={`history-inapp-call-${trip.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          initiateCall(trip.id, trip.driverId!, trip.driverName || 'Driver');
                        }}
                        className="w-10 h-10 bg-emerald-500/15 text-emerald-400 rounded-xl flex items-center justify-center hover:bg-emerald-500/25 active:scale-95 transition-all border border-emerald-500/20"
                        title="In-app voice call"
                      >
                        <Phone size={17} />
                      </button>

                      {/* Native phone call via secure server lookup */}
                      <button
                        id={`history-phone-call-${trip.id}`}
                        onClick={(e) => handleSecureCall(e, trip.id, trip.driverId!, trip.driverName || 'Driver')}
                        disabled={phoneLoadingId === trip.driverId}
                        className="w-10 h-10 bg-blue-500/15 text-blue-400 rounded-xl flex items-center justify-center hover:bg-blue-500/25 active:scale-95 transition-all border border-blue-500/20 disabled:opacity-50"
                        title="Call driver's phone"
                      >
                        {phoneLoadingId === trip.driverId
                          ? <Loader2 size={16} className="animate-spin" />
                          : <Smartphone size={17} />}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {trip.isShared && (
                <div className="pt-4 border-t border-zinc-800 space-y-3">
                  <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest">Participants</p>
                  <div className="flex flex-wrap gap-3">
                    {/* Announcer */}
                    {profiles[(trip as any).riderId] && (
                      <div className="flex items-center gap-2 bg-emerald-500/10 p-2 rounded-xl border border-emerald-500/20">
                        <div className="w-8 h-8 bg-zinc-800 rounded-lg overflow-hidden border border-emerald-500/30">
                          <img 
                            src={profiles[(trip as any).riderId].photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${(trip as any).riderId}`} 
                            alt="Announcer" 
                            className="w-full h-full object-cover" 
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] font-black text-emerald-500">{profiles[(trip as any).riderId].displayName || 'Announcer'}</p>
                          <p className="text-[8px] text-emerald-500/60 font-black uppercase tracking-widest">Announcer</p>
                        </div>
                        {(trip.status === 'scheduled' || trip.status === 'scheduled_accepted') && (trip as any).riderId !== auth.currentUser?.uid && (
                          <div className="flex items-center gap-1">
                            <button 
                              onClick={(e) => handleSecureCall(e, trip.id, (trip as any).riderId, profiles[(trip as any).riderId].displayName || 'Announcer')}
                              disabled={phoneLoadingId === (trip as any).riderId}
                              title="Secure Phone Dial"
                              className="w-8 h-8 shrink-0 bg-blue-500/20 text-blue-400 rounded-lg flex items-center justify-center hover:bg-blue-500/30 transition-colors disabled:opacity-50"
                            >
                              {phoneLoadingId === (trip as any).riderId ? <Loader2 size={14} className="animate-spin" /> : <Smartphone size={14} />}
                            </button>
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                initiateCall(trip.id, (trip as any).riderId, profiles[(trip as any).riderId].displayName || 'Announcer');
                              }}
                              title="In-App Secure Call"
                              className="w-8 h-8 shrink-0 bg-emerald-500/20 text-emerald-400 rounded-lg flex items-center justify-center hover:bg-emerald-500/30 transition-colors"
                            >
                              <Phone size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                    {/* Joined Riders */}
                    {trip.joinedRiders?.map(uid => profiles[uid] && (
                      <div key={uid} className="flex items-center gap-2 bg-zinc-800/50 p-2 rounded-xl border border-white/5">
                        <div className="w-8 h-8 bg-zinc-800 rounded-lg overflow-hidden border border-white/10">
                          <img 
                            src={profiles[uid].photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${uid}`} 
                            alt="Rider" 
                            className="w-full h-full object-cover" 
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] font-bold text-zinc-300">{profiles[uid].displayName || 'Rider'}</p>
                          <p className="text-[8px] text-zinc-500 font-black uppercase tracking-widest">Joined</p>
                        </div>
                        {(trip.status === 'scheduled' || trip.status === 'scheduled_accepted') && uid !== auth.currentUser?.uid && (
                          <div className="flex items-center gap-1">
                            <button 
                              onClick={(e) => handleSecureCall(e, trip.id, uid, profiles[uid].displayName || 'Rider')}
                              disabled={phoneLoadingId === uid}
                              title="Secure Phone Dial"
                              className="w-8 h-8 shrink-0 bg-blue-500/20 text-blue-400 rounded-lg flex items-center justify-center hover:bg-blue-500/30 transition-colors disabled:opacity-50"
                            >
                              {phoneLoadingId === uid ? <Loader2 size={14} className="animate-spin" /> : <Smartphone size={14} />}
                            </button>
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                initiateCall(trip.id, uid, profiles[uid].displayName || 'Rider');
                              }}
                              title="In-App Secure Call"
                              className="w-8 h-8 shrink-0 bg-emerald-500/20 text-emerald-400 rounded-lg flex items-center justify-center hover:bg-emerald-500/30 transition-colors"
                            >
                              <Phone size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="relative border-t border-dashed border-zinc-800 pt-4 flex justify-between items-center z-10">
                {/* Left & Right ticket notches aligned with perforated line */}
                <div className="absolute -left-7 -top-2 w-4 h-4 rounded-full bg-black border border-white/[0.05] z-10 group-hover:border-emerald-400/30 transition-colors" />
                <div className="absolute -right-7 -top-2 w-4 h-4 rounded-full bg-black border border-white/[0.05] z-10 group-hover:border-emerald-400/30 transition-colors" />

                <div className="space-y-1">
                  <p className="text-[8px] font-semibold text-zinc-500 uppercase tracking-[0.2em] leading-none">Ride Type</p>
                  <div className="flex items-center gap-1.5 text-zinc-300">
                    <CreditCard size={12} className="text-zinc-500" />
                    <span className="text-xs font-mono font-bold uppercase tracking-wider leading-none">{trip.rideType}</span>
                  </div>
                </div>
                <div className="text-right space-y-1">
                  <p className="text-[8px] font-semibold text-zinc-500 uppercase tracking-[0.2em] leading-none">Total Fare</p>
                  <p className="text-lg font-mono font-black text-emerald-400 leading-none">₹{trip.fare}</p>
                </div>
              </div>

              {(trip.status === 'scheduled' || trip.status === 'scheduled_accepted') && (
                <div className="pt-2" onClick={(e) => e.stopPropagation()}>
                  {cancellingId === trip.id ? (
                    <div className="flex items-center justify-center gap-2 w-full h-[52px] rounded-[99px] bg-zinc-900 border border-zinc-850 text-zinc-500">
                      <Loader2 size={18} className="animate-spin" />
                      <span className="text-xs font-bold uppercase tracking-wider">Cancelling...</span>
                    </div>
                  ) : (
                    <SmartSlider 
                      onConfirm={() => handleCancelRide(trip.id)}
                      theme="red"
                      label="Slide to Cancel Ride"
                      successText="Cancelling..."
                      icon={<X size={18} className="text-white" />}
                    />
                  )}
                </div>
              )}
              </div>

            </motion.div>
          ))
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-12 h-12 rounded-full bg-zinc-900 border border-zinc-850 flex items-center justify-center mb-5 shrink-0 select-none">
              <Calendar className="w-5 h-5 text-zinc-500" />
            </div>
            <p className="text-white font-bold text-sm tracking-tight mb-1">No trips yet</p>
            <p className="text-zinc-600 text-xs font-medium mb-4">Your journey history will appear here once you complete your first ride.</p>
            <button 
              onClick={() => navigate('/')}
              className="text-emerald-500 text-xs font-bold uppercase tracking-wider hover:opacity-80 transition-opacity"
            >
              Book your first ride
            </button>
          </div>
        )}
      </div>
    </div>

    <AnimatePresence>
      {selectedTicketRide && (
        <RideCompletionTicket
          ride={selectedTicketRide}
          onClose={() => setSelectedTicketRide(null)}
          onShowFeedback={() => {
            setFeedbackRide(selectedTicketRide);
            setSelectedTicketRide(null);
          }}
        />
      )}
    </AnimatePresence>

    <FeedbackModal
      isOpen={!!feedbackRide}
      ride={feedbackRide}
      onClose={() => setFeedbackRide(null)}
      onSuccess={() => {
        if (feedbackRide) {
          setTrips(trips.map(t => t.id === feedbackRide.id ? { ...t, isRated: true } : t));
        }
      }}
    />

    {/* SVG Ticket Texture and Grunge Stamp Filter definitions */}
    <svg className="absolute w-0 h-0" width="0" height="0">
      <defs>
        <filter id="grunge-stamp-filter" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.15" numOctaves="3" result="fine-noise" />
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="4" result="coarse-noise" />
          <feDisplacementMap in="SourceGraphic" in2="fine-noise" scale="3" xChannelSelector="R" yChannelSelector="G" result="displaced" />
          <feColorMatrix in="coarse-noise" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 2.2 -0.85" result="distress-mask" />
          <feComposite in="displaced" in2="distress-mask" operator="out" />
        </filter>

        <filter id="paper-texture" x="0%" y="0%" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="4" result="noise" />
          <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.04 0" result="fine-noise" />
          <feBlend mode="multiply" in="SourceGraphic" in2="fine-noise" />
        </filter>

      </defs>
    </svg>
    </>
  );
}
