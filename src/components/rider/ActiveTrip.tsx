import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Search, MapPin, Navigation, Clock, CreditCard, ChevronRight, ChevronLeft, User, Settings, LogOut, Car, Bell, ArrowUpDown, HelpCircle, ShieldAlert, Users, Phone, Smartphone, Loader2, Home, Star, History, Truck, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate, useLocation } from 'react-router-dom';
import Map from '../shared/Map';
import { useAuth } from '../../contexts/AuthContext';
import { useCall } from '../../contexts/CallContext';
import { db, auth } from '../../firebase';
import { doc, updateDoc, collection, addDoc, onSnapshot, query, where, serverTimestamp, getDoc as getDocFromFirestore, getDocs } from 'firebase/firestore';
import { useGeolocation } from '../../hooks/useGeolocation';
import { mapService } from '../../services/mapService';
import { sendPushNotification } from '../../services/notificationService';
import { getApiUrl, nativeFetch, getParticipantPhone } from '../../services/api';
import { handleFirestoreError, OperationType } from '../../utils/firestoreErrorHandler';
import RideCompletionTicket from './RideCompletionTicket';
import FeedbackModal from '../shared/FeedbackModal';
import { SmartSlider } from '../ui/smart-slider';

const translations = {
  en: {
    driver_coming: 'Driver is coming',
    driver_arrived: 'Driver has arrived',
    en_route: 'En route to destination',
    otp: 'OTP',
    cancel: 'CANCEL',
    sos: 'SOS',
    trip_directions: 'Trip Directions',
    emergency_sos: 'Emergency SOS',
    sos_description: 'This will immediately alert the campus security team with your live location and ride details. Use only in emergencies.',
    trigger_sos: 'TRIGGER SOS NOW',
    got_it: 'GOT IT',
    joined_riders: 'Joined Riders',
    waiting_for_others: 'Waiting for others to join...'
  },
  hi: {
    driver_coming: 'ड्राइवर आ रहा है',
    driver_arrived: 'ड्राइवर पहुंच गया है',
    en_route: 'गंतव्य के रास्ते में',
    otp: 'ओटीपी',
    cancel: 'रद्द करें',
    sos: 'एसओएस',
    trip_directions: 'यात्रा के निर्देश',
    emergency_sos: 'आपातकालीन एसओएस',
    sos_description: 'यह तुरंत आपके लाइव स्थान और सवारी विवरण के साथ परिसर सुरक्षा टीम को सચેત કરશે। केवल आपात स्थिति में उपयोग करें।',
    trigger_sos: 'अभी एसओएस ट्रिगर करें',
    got_it: 'समझ गया',
    joined_riders: 'शामिल हुए यात्री',
    waiting_for_others: 'दूसरे के शामिल होने की प्रतीक्षा कर रहे हैं...'
  },
  gu: {
    driver_coming: 'ડ્રાઇવર આવી રહ્યો છે',
    driver_arrived: 'ડ્રાઇવર આવી ગયો છે',
    en_route: 'ગંતવ્યના માર્ગ પર',
    otp: 'ઓટીપી',
    cancel: 'રદ કરો',
    sos: 'એસઓએસ',
    trip_directions: 'મુસાફરીની દિશાઓ',
    emergency_sos: 'કટોકટી એસઓએસ',
    sos_description: 'આ તમારા લાઇવ સ્થાન અને રાઇડ વિગતો સાથે તાત્કાલિક કેમ્પસ સુરક્ષા ટીમને ચેતવણી આપશે. માત્ર કટોકટીમાં જ ઉપયોગ કરો.',
    trigger_sos: 'હમણાં જ એસઓએસ ટ્રિગર કરો',
    got_it: 'સમજી ગયા',
    joined_riders: 'જોડાયેલા સવારો',
    waiting_for_others: 'અન્ય લોકો જોડાવાની રાહ જોઈ રહ્યા છે...'
  }
};

const RIDE_TYPES = [
  { id: 'Economy', nameKey: 'CAB ECONOMY', price: 80, time: '3 min', iconId: 'economy', capacity: 4 },
  { id: 'Auto', nameKey: 'AUTO', price: 40, time: '2 min', iconId: 'auto', capacity: 3 },
  { id: 'Cab', nameKey: 'CAB (TAXI)', price: 120, time: '4 min', iconId: 'cab', capacity: 4 },
  { id: 'Premium', nameKey: 'CAB PREMIUM', price: 150, time: '5 min', iconId: 'premium', capacity: 6 },
];

const getRideIcon = (iconId: string, size: number = 54) => {
  const adjustedSize = size * 1.6;
  const id = (iconId || '').toLowerCase();
  const filterClasses = "object-contain drop-shadow-2xl select-none transition-all duration-300 transform active:scale-95";

  if (id.includes('economy')) return <img src="/icon_economy.png" alt="Economy" style={{ width: adjustedSize }} className={filterClasses} />;
  if (id.includes('premium')) return <img src="/icon_premium.png" alt="Premium" style={{ width: adjustedSize }} className={filterClasses} />;
  if (id.includes('auto')) return <img src="/icon_auto.png" alt="Auto" style={{ width: adjustedSize }} className={filterClasses} />;
  if (id.includes('cab') || id.includes('taxi') || id.includes('xl')) return <img src="/icon_cab.png" alt="Cab" style={{ width: adjustedSize }} className={filterClasses} />;

  if (iconId && (iconId.startsWith('http') || iconId.startsWith('https') || iconId.startsWith('data:'))) {
    return <img src={iconId} alt="Vehicle" style={{ width: size, height: size }} className="object-contain drop-shadow-md" referrerPolicy="no-referrer" />;
  }

  return <img src="/icon_economy.png" alt="Car" style={{ width: adjustedSize }} className={filterClasses} />;
};

export default function ActiveTrip() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { initiateCall } = useCall();
  const { location } = useGeolocation();

  const lang = (profile?.language as 'en' | 'hi' | 'gu') || 'en';
  const t = translations[lang] || translations.en;

  const [currentRideId, setCurrentRideId] = useState<string | null>(null);
  const [activeRide, setActiveRide] = useState<any>(null);
  const [isCheckingActiveRide, setIsCheckingActiveRide] = useState(true);
  const [driverLocation, setDriverLocation] = useState<{ lat: number, lng: number } | null>(null);
  const [driverPath, setDriverPath] = useState<Array<{ lat: number, lng: number }>>([]);
  const [predefinedPath, setPredefinedPath] = useState<Array<{ lat: number, lng: number }>>([]);
  const [eta, setEta] = useState<number | null>(null);
  const [joinedRiderProfiles, setJoinedRiderProfiles] = useState<any[]>([]);
  const [phoneLoadingRiderId, setPhoneLoadingRiderId] = useState<string | null>(null);

  // SOS modal state
  const [isSOSModalOpen, setIsSOSModalOpen] = useState(false);
  const [isSOSLoading, setIsSOSLoading] = useState(false);
  const [sosSuccess, setSosSuccess] = useState(false);
  const [sosError, setSosError] = useState<string | null>(null);

  // Completion Ticket & Feedback Modal states
  const [showTicket, setShowTicket] = useState(false);
  const [completedRideInfo, setCompletedRideInfo] = useState<any>(null);
  const [showFeedback, setShowFeedback] = useState(false);

  // Recover active ride on mount
  useEffect(() => {
    if (!user) {
      setIsCheckingActiveRide(false);
      return;
    }

    const checkActiveRide = async () => {
      const q = query(
        collection(db, 'rides'),
        where('riderId', '==', user.uid),
        where('status', 'in', ['accepted', 'arrived', 'in_progress'])
      );
      try {
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
          const rideDoc = snapshot.docs[0];
          const ride = { id: rideDoc.id, ...rideDoc.data() } as any;
          setCurrentRideId(ride.id);
          setActiveRide(ride);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, 'rides');
      } finally {
        setIsCheckingActiveRide(false);
      }
    };

    checkActiveRide();
  }, [user]);

  // Synchronize active ride updates
  useEffect(() => {
    if (!currentRideId) return;

    const unsubscribe = onSnapshot(
      doc(db, 'rides', currentRideId),
      { includeMetadataChanges: true },
      (docSnap) => {
        if (docSnap.metadata.fromCache) return;

        if (docSnap.exists()) {
          const data = docSnap.data();
          setActiveRide({ ...data, id: docSnap.id });

          if (data.status === 'completed') {
            setCompletedRideInfo(prev => {
              // Only show the ticket on the FIRST transition to completed,
              // not on subsequent snapshot updates (which would kill the feedback modal)
              if (!prev) {
                setShowTicket(true);
                setShowFeedback(false);
              }
              return { ...data, id: docSnap.id };
            });
            // Archive notifications
            try {
              const notifQuery = query(
                collection(db, 'notifications'),
                where('userId', '==', user?.uid)
              );
              getDocs(notifQuery).then(notifSnap => {
                notifSnap.forEach((notifDoc) => {
                  if (notifDoc.data().data?.rideId === currentRideId) {
                    const currentData = notifDoc.data().data || {};
                    updateDoc(doc(db, 'notifications', notifDoc.id), { 
                      data: { ...currentData, rideCompletedAt: new Date().toISOString() } 
                    }).catch(() => {});
                  }
                });
              });
            } catch (err) {
              console.error('Error archiving notifications:', err);
            }
          } else if (data.status === 'cancelled') {
            navigate('/', { replace: true });
          }
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `rides/${currentRideId}`);
      }
    );

    return () => unsubscribe();
  }, [currentRideId, navigate, user]);

  // Redirection when no active trip is running
  useEffect(() => {
    if (!isCheckingActiveRide && !activeRide && !showTicket && !showFeedback) {
      navigate('/', { replace: true });
    }
  }, [isCheckingActiveRide, activeRide, showTicket, showFeedback, navigate]);

  // Fetch coordinates path between pickup and dropoff if empty
  useEffect(() => {
    if (!activeRide) return;
    if (predefinedPath.length > 0) return;

    const getActiveRoute = async () => {
      const pLoc = activeRide.pickup;
      const dLoc = activeRide.destination;
      if (pLoc?.lat && pLoc?.lng && dLoc?.lat && dLoc?.lng) {
        try {
          const routeData = await mapService.getRoute(
            { lat: pLoc.lat, lng: pLoc.lng },
            { lat: dLoc.lat, lng: dLoc.lng }
          );
          if (routeData && routeData.coordinates) {
            setPredefinedPath(routeData.coordinates);
          }
        } catch (error) {
          console.error('Error getting active route path:', error);
        }
      }
    };

    getActiveRoute();
  }, [activeRide, predefinedPath.length]);

  // Track driver location and calculate dynamic path/ETA
  useEffect(() => {
    if (!activeRide?.driverId || !['accepted', 'arrived', 'in_progress'].includes(activeRide?.status)) {
      setDriverLocation(null);
      return;
    }

    const unsubDriver = onSnapshot(doc(db, 'users', activeRide.driverId), async (userSnap) => {
      if (userSnap.exists()) {
        const userData = userSnap.data();
        if (userData.currentLocation?.lat && userData.currentLocation?.lng) {
          const newLoc = { lat: userData.currentLocation.lat, lng: userData.currentLocation.lng };
          setDriverLocation(newLoc);

          const targetLoc = activeRide.status === 'in_progress'
            ? (activeRide.destination?.lat ? { lat: activeRide.destination.lat, lng: activeRide.destination.lng } : null)
            : (activeRide.pickup?.lat ? { lat: activeRide.pickup.lat, lng: activeRide.pickup.lng } : null);

          if (targetLoc) {
            const newEta = await mapService.getETA(newLoc, targetLoc);
            if (newEta !== null) setEta(newEta);

            const routeData = await mapService.getRoute(newLoc, targetLoc);
            if (routeData && routeData.coordinates) {
              setDriverPath(routeData.coordinates);
            }
          }
        }
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${activeRide.driverId}`);
    });

    return () => unsubDriver();
  }, [activeRide?.driverId, activeRide?.status]);

  // Fetch joined rider profiles for shared rides
  useEffect(() => {
    if (!activeRide?.joinedRiders || activeRide.joinedRiders.length === 0) {
      setJoinedRiderProfiles([]);
      return;
    }

    const fetchProfiles = async () => {
      try {
        const profiles = await Promise.all(
          activeRide.joinedRiders.map(async (uid: string) => {
            const userSnap = await getDocFromFirestore(doc(db, 'users', uid));
            if (userSnap.exists()) {
              return { id: uid, ...userSnap.data() };
            }
            return { id: uid, displayName: 'Unknown Rider' };
          })
        );
        setJoinedRiderProfiles(profiles);
      } catch (error) {
        console.error("Error fetching joined rider profiles:", error);
      }
    };

    fetchProfiles();
  }, [JSON.stringify(activeRide?.joinedRiders)]);

  // Listen for payment updates
  useEffect(() => {
    if (!completedRideInfo?.id || !showTicket) return;
    if (completedRideInfo.paymentStatus === 'paid') return;

    const unsubscribe = onSnapshot(doc(db, 'rides', completedRideInfo.id), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setCompletedRideInfo((prev: any) => prev ? { ...prev, ...data, id: docSnap.id } : null);
      }
    });

    return () => unsubscribe();
  }, [completedRideInfo?.id, completedRideInfo?.paymentStatus, showTicket]);

  const getBackendUrl = (path: string) => {
    if (typeof window !== 'undefined') {
      const origin = window.location.origin;
      if (origin.includes('localhost:') && !origin.includes('capacitor://') && !origin.includes('ionic://')) {
        return `${origin}${path.startsWith('/') ? path : '/' + path}`;
      }
    }
    return `${import.meta.env.VITE_API_URL || 'https://campusmobility.live'}${path.startsWith('/') ? path : '/' + path}`;
  };

  const processRazorpayPayment = async (amount: number, description: string): Promise<string> => {
    return new Promise(async (resolve, reject) => {
      try {
        const orderRes = await fetch(getBackendUrl('/api/payment/create-order'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${await user?.getIdToken()}` },
          body: JSON.stringify({ amount, notes: { type: 'security_deposit' } })
        });
        const orderData = (await orderRes.json()) as any;
        if (!orderData.id) throw new Error("Failed to create order");

        const options = {
          key: import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_T4vhRczd7jXTbC',
          amount: orderData.amount,
          currency: orderData.currency,
          name: "CampusMobility",
          description: description,
          order_id: orderData.id,
          handler: async function (response: any) {
            try {
              const verifyRes = await fetch(getBackendUrl('/api/payment/verify'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${await user?.getIdToken()}` },
                body: JSON.stringify({ ...response })
              });
              const verifyData = (await verifyRes.json()) as any;
              if (verifyData.success) {
                resolve(response.razorpay_payment_id);
              } else {
                reject(new Error("Payment verification failed"));
              }
            } catch (err) {
              reject(err);
            }
          },
          prefill: {
            name: profile?.displayName || "Rider",
            contact: profile?.phone || profile?.phoneNumber || ""
          },
          theme: { color: "#22c55e" }
        };
        const rzp = new (window as any).Razorpay(options);
        rzp.on('payment.failed', function (response: any){
          reject(new Error("Payment failed: " + response.error.description));
        });
        rzp.open();
      } catch (err) {
        reject(err);
      }
    });
  };

  const handlePayOnline = async (amount: number) => {
    if (!completedRideInfo) return;
    try {
      await processRazorpayPayment(amount, 'Ride Fare Payment');
      await updateDoc(doc(db, 'rides', completedRideInfo.id), {
        paymentStatus: 'paid',
        paymentMethod: 'online',
        paidAt: serverTimestamp()
      });
      setCompletedRideInfo(prev => prev ? { ...prev, paymentStatus: 'paid', paymentMethod: 'online' } : null);
      alert('Payment successful via Razorpay');
    } catch (e: any) {
      console.error(e);
      alert(e.message || 'Payment failed.');
    }
  };

  const handlePayCash = async () => {
    if (!completedRideInfo) return;
    try {
      await updateDoc(doc(db, 'rides', completedRideInfo.id), {
        paymentStatus: 'paid',
        paymentMethod: 'cash',
        paidAt: serverTimestamp()
      });
      setCompletedRideInfo(prev => prev ? { ...prev, paymentStatus: 'paid', paymentMethod: 'cash' } : null);
      alert('Payment confirmed via cash');
    } catch (e) {
      console.error(e);
      alert('Error initiating cash payment.');
    }
  };

  const handleTriggerSOS = async () => {
    if (!profile || !activeRide || !currentRideId) return;

    if (activeRide.sosCount && activeRide.sosCount >= 2) {
      alert("SOS limit reached. You can only request SOS 2 times per ride.");
      setIsSOSModalOpen(false);
      return;
    }

    setIsSOSModalOpen(true);
    setIsSOSLoading(true);
    try {
      await updateDoc(doc(db, 'rides', currentRideId), {
        sosCount: (activeRide.sosCount || 0) + 1
      });

      const pCoords = activeRide.pickup || { lat: 23.2156, lng: 72.6369 };

      await addDoc(collection(db, 'support_tickets'), {
        userId: profile.uid,
        userEmail: profile.email,
        userPhone: profile.phone || profile.phoneNumber || 'N/A',
        type: 'sos',
        priority: 'critical',
        subject: 'EMERGENCY SOS TRIGGERED',
        description: `Rider triggered SOS (Phone: ${profile.phone || profile.phoneNumber || 'N/A'}) during active ride. Ride ID: ${currentRideId}. Driver ID: ${activeRide.driverId || 'N/A'}. Location: Lat ${location?.lat || pCoords.lat}, Lng ${location?.lng || pCoords.lng}`,
        status: 'open',
        rideId: currentRideId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        location: location || pCoords
      });

      await sendPushNotification('admin_sos', 'EMERGENCY SOS', `SOS Triggered by ${profile.displayName || 'Rider'} (${profile.phone || profile.phoneNumber || 'No phone'})!`);

      try {
        const idToken = await user.getIdToken();
        const sosUrl = getApiUrl('/api/sos-call');
        
        await nativeFetch(sosUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${idToken}`
          },
          body: JSON.stringify({
            userId: profile.uid,
            userName: profile.displayName,
            userPhone: profile.phone || profile.phoneNumber,
            location: location || pCoords,
            rideId: currentRideId
          }),
        });
        setSosSuccess(true);
        setTimeout(() => {
          setIsSOSModalOpen(false);
          setSosSuccess(false);
          setSosError(null);
        }, 3000);
      } catch (callError) {
        console.error("Error calling SOS endpoint:", callError);
        setSosError('SOS recorded in database. Automated phone call failed due to network error.');
      }

      setIsSOSModalOpen(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'support_tickets');
      setSosError('Failed to send SOS. Please call emergency services directly.');
    } finally {
      setIsSOSLoading(false);
    }
  };

  const handleCancelRide = async () => {
    if (activeRide?.status === 'in_progress') return;
    if (!currentRideId) return;

    const willHaveFee = activeRide?.status === 'accepted' || activeRide?.status === 'arrived';
    if (willHaveFee) {
      const basePrice = activeRide.fare || 0;
      const cancellationFee = Math.round(basePrice * 0.075);
      const confirmMsg = `A cancellation fee of ₹${cancellationFee} will be charged because a driver has already been assigned and is on the way. This fee helps bear the expenses and losses faced by drivers.\n\nWould you like to pay ₹${cancellationFee} to proceed with the cancellation?`;
      if (!window.confirm(confirmMsg)) return;

      try {
        await processRazorpayPayment(cancellationFee, 'Ride Cancellation Fee');
      } catch (paymentErr: any) {
        alert(paymentErr.message || 'Cancellation payment failed. Ride was not cancelled.');
        return;
      }
    } else {
      const confirmMsg = 'Are you sure you want to cancel this ride?';
      if (!window.confirm(confirmMsg)) return;
    }

    try {
      await updateDoc(doc(db, 'rides', currentRideId), {
        status: 'cancelled',
        cancelledAt: serverTimestamp(),
        cancelledBy: 'rider',
      });

      if (activeRide?.driverId) {
        sendPushNotification(
          activeRide.driverId,
          'Ride Cancelled',
          'The rider has cancelled the ride.'
        ).catch(() => {});
        updateDoc(doc(db, 'drivers', activeRide.driverId), {
          status: 'online'
        }).catch(() => {});
      }

      navigate('/', { replace: true });
    } catch (error) {
      console.error('Cancel ride error:', error);
      handleFirestoreError(error, OperationType.WRITE, `rides/${currentRideId}`);
      navigate('/', { replace: true });
    }
  };



  const callPhoneSecurely = useCallback(async (
    riderId: string,
    rideId: string,
    targetName: string
  ) => {
    if (phoneLoadingRiderId) return;
    setPhoneLoadingRiderId(riderId);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('No auth token');
      const phone = await getParticipantPhone(rideId, riderId, token);
      if (!phone) {
        alert(`${targetName} has not registered a phone number yet.`);
        return;
      }
      window.location.href = `tel:${phone}`;
    } catch (err: any) {
      console.error('[PhoneCall]', err.message);
      alert(`Could not get ${targetName}'s number: ${err.message}`);
    } finally {
      setPhoneLoadingRiderId(null);
    }
  }, [phoneLoadingRiderId]);

  const pLoc = activeRide?.pickup || { lat: 23.2156, lng: 72.6369 };
  const mapCenter = driverLocation || pLoc;

  if (isCheckingActiveRide) {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
      </div>
    );
  }

  if (!activeRide) return null;

  return (
    <div className="h-[100dvh] w-full bg-black overflow-hidden relative font-sans">
      {/* SVG Paper texture filter definition */}
      <svg className="absolute w-0 h-0" width="0" height="0">
        <defs>
          <filter id="paper-texture" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="4" result="noise" />
            <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.04 0" result="fine-noise" />
            <feBlend mode="multiply" in="SourceGraphic" in2="fine-noise" />
          </filter>
        </defs>
      </svg>

      {/* Map Background */}
      <div className="absolute inset-0 z-0">
        <Map
          center={mapCenter}
          zoom={16}
          onMarkerClick={(m) => console.log('Marker clicked:', m)}
          markers={[
            ...(location?.lat && location?.lng ? [{ id: 'user-loc', lat: location.lat, lng: location.lng, type: 'user' as const, title: 'You' }] : []),
            ...(driverLocation?.lat && driverLocation?.lng ? [{ id: 'driver-active', lat: driverLocation.lat, lng: driverLocation.lng, type: 'driver' as const, title: activeRide?.driverName || 'Driver' }] : []),
            ...(predefinedPath.length > 0 && predefinedPath[0]?.lat && predefinedPath[predefinedPath.length - 1]?.lat ? [
              { id: 'pickup', lat: predefinedPath[0].lat, lng: predefinedPath[0].lng, type: 'pickup' as const, title: 'Pickup' },
              { id: 'dropoff', lat: predefinedPath[predefinedPath.length - 1].lat, lng: predefinedPath[predefinedPath.length - 1].lng, type: 'dropoff' as const, title: 'Dropoff' }
            ] : [])
          ]}
          path={predefinedPath.length > 0 ? predefinedPath : []}
          driverPath={driverPath}
        />
      </div>

      {/* Floating Back Button */}
      <div className="absolute left-4 z-20 flex items-center pointer-events-none" style={{ top: 'calc(var(--sat,env(safe-area-inset-top,0px)) + 1.5rem)' }}>
        <button
          onClick={() => navigate('/')}
          className="w-12 h-12 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-white hover:bg-zinc-800 transition-colors shadow-lg pointer-events-auto"
          title="Back to Home"
        >
          <ChevronLeft size={20} />
        </button>
      </div>

      {/* Active Trip Details Bottom Panel */}
      <div className="absolute bottom-0 left-0 right-0 z-10 p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,20px))] pointer-events-none flex flex-col justify-end max-h-[85dvh]">
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 20, opacity: 0 }}
          className="relative rounded-[16px] pointer-events-auto max-h-[75dvh] flex flex-col overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.85)]"
        >
          {/* Cardstock paper texture background layer */}
          <div 
            className="absolute inset-0 bg-zinc-950 z-0 pointer-events-none rounded-[16px]"
            style={{ 
              filter: 'url(#paper-texture)',
              backgroundImage: 'radial-gradient(circle at 50% 30%, #1e1e24 0%, #111115 100%), radial-gradient(circle at 1.5px 1.5px, rgba(255, 255, 255, 0.035) 1.2px, transparent 0)',
              backgroundSize: '100% 100%, 10px 10px',
            }}
          />
          
          {/* Subtle top edge paper fiber highlight */}
          <div className="absolute inset-x-0 top-0 h-[1.5px] bg-white/10 z-20 pointer-events-none rounded-t-[16px]" />

          {/* Cardstock grain overlay */}
          <div 
            className="absolute inset-0 pointer-events-none mix-blend-overlay opacity-[0.08] z-10"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`
            }}
          />

          {/* Ticket Punchhole (Hole Punch) */}
          <div 
            className="absolute top-6 right-6 w-5 h-5 rounded-full bg-[#121214] border border-zinc-800 z-20 flex items-center justify-center pointer-events-none"
            style={{
              boxShadow: 'inset 0 2px 4px rgba(0, 0, 0, 0.95), 0.5px 0.5px 0px rgba(255, 255, 255, 0.15)'
            }}
          >
            {/* Perforation ring inside the punchhole to make it look extremely premium */}
            <div className="w-3.5 h-3.5 rounded-full border border-dashed border-zinc-700/30" />
          </div>

          <div className="p-6 space-y-6 relative z-10 overflow-y-auto flex-1 custom-scrollbar">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-zinc-800/80 rounded-2xl flex items-center justify-center shadow-inner border border-zinc-700/80 text-zinc-300">
                  {getRideIcon(activeRide.vehicleType, 28)}
                </div>
                <div>
                  <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest mb-0.5">
                    {activeRide.status === 'accepted' ? t.driver_coming : activeRide.status === 'arrived' ? t.driver_arrived : t.en_route}
                  </p>
                  <h2 className="text-lg font-black tracking-tight uppercase text-zinc-100">{activeRide.vehicleNo || 'GJ 01 AB 1234'}</h2>
                </div>
              </div>
              <div className="text-right pr-8">
                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">{t.otp}</p>
                <p className="text-xl font-black text-zinc-100 tracking-tighter">{activeRide.rideOTP || '----'}</p>
              </div>
            </div>

            <div className="flex items-center gap-4 p-4 bg-zinc-900/40 rounded-2xl border border-zinc-800/80 relative z-10">
              <div className="w-12 h-12 bg-zinc-800 rounded-xl overflow-hidden border border-zinc-750 shrink-0">
                <img src={activeRide.driverPhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${activeRide.driverId}`} alt="Driver" className="w-full h-full object-cover" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-black text-sm text-zinc-200">{activeRide.driverName || 'Driver'}</p>
                <div className="flex items-center gap-1 text-amber-500">
                  <span className="text-[10px] font-black">4.9</span>
                  <div className="flex gap-0.5">
                    {[...Array(5)].map((_, i) => (
                      <div key={i} className="w-1.5 h-1.5 bg-amber-500 rounded-full opacity-30" />
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => {
                    if (currentRideId && activeRide.driverId) {
                      initiateCall(currentRideId, activeRide.driverId, activeRide.driverName || 'Driver');
                    }
                  }}
                  className="w-10 h-10 bg-emerald-500/10 text-emerald-400 border border-zinc-800/50 rounded-xl flex items-center justify-center hover:bg-emerald-500/20 transition-colors pointer-events-auto"
                  title="In-app Call"
                >
                  <Phone size={18} />
                </button>
                <button
                  onClick={() => {
                    if (currentRideId && activeRide.driverId) {
                      callPhoneSecurely(activeRide.driverId, currentRideId, activeRide.driverName || 'Driver');
                    }
                  }}
                  disabled={phoneLoadingRiderId === activeRide.driverId}
                  className="w-10 h-10 bg-blue-500/10 text-blue-400 border border-zinc-800/50 rounded-xl flex items-center justify-center hover:bg-blue-500/20 transition-colors pointer-events-auto disabled:opacity-50"
                  title="Secure Phone Call"
                >
                  {phoneLoadingRiderId === activeRide.driverId ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <Smartphone size={18} />
                  )}
                </button>
              </div>
            </div>

            {activeRide?.isShared && joinedRiderProfiles.length > 0 && (
              <div className="pt-2 border-t border-zinc-800/80 relative z-10">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[10px] text-zinc-400 uppercase tracking-widest">{t.joined_riders}</p>
                  <span className="bg-emerald-500/10 text-emerald-500 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/20">
                    {joinedRiderProfiles.length} / {activeRide.availableSeats + joinedRiderProfiles.length}
                  </span>
                </div>
                <div className="flex flex-col gap-2">
                  {joinedRiderProfiles.map((rider) => (
                    <div key={rider.id} className="flex items-center justify-between p-3 bg-zinc-900/40 rounded-xl border border-zinc-800/80">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-emerald-500/20 rounded-lg overflow-hidden border border-emerald-500/30 shrink-0">
                          <img src={rider.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${rider.id}`} alt={rider.displayName} className="w-full h-full object-cover" />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-zinc-200 line-clamp-1">{rider.displayName || 'Rider'}</span>
                          <span className="text-xs font-medium text-zinc-500">Co-Rider</span>
                        </div>
                      </div>
                      {rider.id && rider.id !== user?.uid && (
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => initiateCall(currentRideId!, rider.id, rider.displayName || 'Rider')}
                            className="w-9 h-9 shrink-0 bg-emerald-500/10 text-emerald-500 rounded-xl flex items-center justify-center hover:bg-emerald-500/20 transition-colors pointer-events-auto relative z-20"
                            title="In-app voice call"
                          >
                            <Phone size={15} />
                          </button>
                          <button
                            onClick={() => callPhoneSecurely(rider.id, currentRideId!, rider.displayName || 'Rider')}
                            disabled={phoneLoadingRiderId === rider.id}
                            className="w-9 h-9 shrink-0 bg-blue-500/10 text-blue-400 rounded-xl flex items-center justify-center hover:bg-blue-500/20 transition-colors pointer-events-auto relative z-20 disabled:opacity-50"
                            title="Call via phone dialer"
                          >
                            {phoneLoadingRiderId === rider.id ? <Loader2 size={15} className="animate-spin" /> : <Smartphone size={15} />}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="p-6 bg-zinc-950/40 border-t border-zinc-800/80 flex gap-3 relative z-10">
            {activeRide.status === 'in_progress' && (
              <div className="flex-1 pointer-events-auto">
                <SmartSlider
                  onConfirm={handleTriggerSOS}
                  theme="red"
                  label="Slide to trigger SOS"
                  successText="SOS SENT ✓"
                  icon={<ShieldAlert size={18} />}
                />
              </div>
            )}
            {activeRide.status !== 'in_progress' && (
              <button
                onClick={handleCancelRide}
                className="flex-1 bg-zinc-900 text-zinc-300 py-4 rounded-2xl font-black text-sm border border-zinc-800 hover:bg-zinc-850 hover:text-white transition-all pointer-events-auto"
              >
                {t.cancel}
              </button>
            )}
          </div>
        </motion.div>
      </div>

      {/* SOS Modal */}
      <AnimatePresence>
        {isSOSModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-6"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-zinc-900 border border-red-500/30 rounded-3xl p-8 max-w-sm w-full text-center"
            >
              {sosSuccess ? (
                <>
                  <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-6 border border-emerald-500/30">
                    <ShieldAlert className="w-10 h-10 text-emerald-500" />
                  </div>
                  <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-2">SOS Sent!</h2>
                  <p className="text-emerald-400 text-sm">Alert and automated phone call sent to administrators immediately.</p>
                </>
              ) : (
                <>
                  <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6 border border-red-500/30">
                    <ShieldAlert className="w-10 h-10 text-red-500" />
                  </div>
                  <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-2">{t.emergency_sos}</h2>
                  <p className="text-zinc-400 text-sm mb-6">{t.sos_description}</p>

                  {sosError && (
                    <div className="mb-4 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-left">
                      <p className="text-red-400 text-xs font-semibold">{sosError}</p>
                    </div>
                  )}

                  <div className="space-y-3">
                    <button
                      onClick={handleTriggerSOS}
                      disabled={isSOSLoading}
                      className="w-full bg-red-500 text-white py-4 rounded-2xl font-black text-sm hover:bg-red-600 transition-colors shadow-lg shadow-red-500/20 disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {isSOSLoading ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <>
                          <ShieldAlert size={18} />
                          {t.trigger_sos}
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => { setIsSOSModalOpen(false); setSosError(null); setSosSuccess(false); }}
                      disabled={isSOSLoading}
                      className="w-full bg-zinc-800 text-zinc-300 py-3.5 rounded-2xl font-bold text-sm hover:bg-zinc-700 transition-colors disabled:opacity-50"
                    >
                      Dismiss
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Ride Completion Ticket */}
      <AnimatePresence>
        {showTicket && completedRideInfo && (
          <RideCompletionTicket
            ride={completedRideInfo}
            onClose={() => {
              setShowTicket(false);
              navigate('/', { replace: true });
            }}
            onShowFeedback={() => {
              setShowTicket(false);
              setShowFeedback(true);
            }}
            onPayOnline={handlePayOnline}
            onPayCash={handlePayCash}
          />
        )}
      </AnimatePresence>

      {/* Ride Feedback Modal */}
      <FeedbackModal
        isOpen={showFeedback}
        ride={completedRideInfo}
        onClose={() => {
          setShowFeedback(false);
          navigate('/', { replace: true });
        }}
      />
    </div>
  );
}
