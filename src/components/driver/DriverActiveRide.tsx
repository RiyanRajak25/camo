import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { doc, onSnapshot, updateDoc, serverTimestamp, query, collection, where, getDocs } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import { useCall } from '../../contexts/CallContext';
import { useGeolocation } from '../../hooks/useGeolocation';
import { sendPushNotification } from '../../services/notificationService';
import { triggerHaptic } from '../../services/nativeService';
import { ImpactStyle } from '@capacitor/haptics';
import { getParticipantPhone } from '../../services/api';
import { mapService } from '../../services/mapService';
import { handleFirestoreError, OperationType } from '../../utils/firestoreErrorHandler';
import { ActiveTripPanel } from './components/ActiveTripPanel';
import { OTPVerificationModal } from './components/OTPVerificationModal';
import { PaymentSuccessModal } from './components/PaymentSuccessModal';

const translations = {
  en: {
    arrivedAtPickup: 'ARRIVED AT PICKUP',
    completeTrip: 'COMPLETE TRIP',
    pickupLocation: 'Pickup Location',
    dropoffLocation: 'Dropoff Location',
    riderCancelled: 'The rider has cancelled the trip.',
    rideAccepted: 'Ride Accepted!',
    driverOnWay: 'has accepted your ride request and is on the way.',
    driverArrived: 'Driver Arrived!',
    driverAtPickup: 'Your driver has arrived at the pickup location.',
    tripCompleted: 'Trip Completed!',
    reachedDestination: 'You have reached your destination. Thank you for riding with CampusMobility.',
    startRide: 'START RIDE'
  },
  hi: {
    arrivedAtPickup: 'पिकअप पर पहुंचे',
    completeTrip: 'यात्रा पूरी करें',
    pickupLocation: 'पिकअप स्थान',
    dropoffLocation: 'ड्रॉपऑफ़ स्थान',
    riderCancelled: 'सवार ने यात्रा रद्द कर दी है।',
    rideAccepted: 'सवारी स्वीकार कर ली गई!',
    driverOnWay: 'ने आपका सवारी अनुरोध स्वीकार कर लिया है और रास्ते में है।',
    driverArrived: 'ड्राइवर पहुँच गया!',
    driverAtPickup: 'आपका ड्राइवर पिकअप स्थान पर पहुँच गया है।',
    tripCompleted: 'यात्रा पूरी हुई!',
    reachedDestination: 'आप अपने गंतव्य पर पहुँच गए हैं। CampusMobility के साथ सवारी करने के लिए धन्यवाद।',
    startRide: 'सवारी शुरू करें'
  },
  gu: {
    arrivedAtPickup: 'પિકઅપ પર પહોંચ્યા',
    completeTrip: 'યાત્રા પૂર્ણ કરો',
    pickupLocation: 'પિકઅપ સ્થાન',
    dropoffLocation: 'ડ્રોપઓફ સ્થાન',
    riderCancelled: 'સવારે યાત્રા રદ કરી છે.',
    rideAccepted: 'સવારી સ્વીકારવામાં આવી!',
    driverOnWay: 'તમારી સવારીની વિનંતી સ્વીકારી છે અને રસ્તામાં છે.',
    driverArrived: 'ડ્રાઇવર આવી પહોંચ્યા!',
    driverAtPickup: 'તમારા ડ્રાઇવર પિકઅપ સ્થાન પર પહોંચી ગયા છે.',
    tripCompleted: 'યાત્રા પૂર્ણ થઈ!',
    reachedDestination: 'તમે તમારા ગંતવ્ય પર પહોંચી ગયા છો. CampusMobility સાથે સવારી કરવા બદલ આભાર.',
    startRide: 'સવારી શરૂ કરો'
  }
};

export default function DriverActiveRide() {
  const { profile, user } = useAuth();
  const { initiateCall } = useCall();
  const navigate = useNavigate();
  const { location } = useGeolocation();
  const language = (profile?.language as 'en' | 'hi' | 'gu') || 'en';
  const t = translations[language];

  const [currentTrip, setCurrentTrip] = useState<any>(null);
  const currentTripRef = useRef(currentTrip);
  useEffect(() => {
    currentTripRef.current = currentTrip;
  }, [currentTrip]);

  // Keep a stable ref to finishTrip so the onSnapshot closure always calls the latest version
  const finishTripRef = useRef<(tripId: string) => void>(() => {});
  const [tripStatus, setTripStatus] = useState<'to_pickup' | 'to_dropoff'>('to_pickup');
  const [distanceToTarget, setDistanceToTarget] = useState<string>('...');
  const [etaToTarget, setEtaToTarget] = useState<string>('...');
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [paymentPrompt, setPaymentPrompt] = useState<{message: string, method: 'online' | 'cash'} | null>(null);

  const [otpInput, setOtpInput] = useState('');
  const [showOTPModal, setShowOTPModal] = useState(false);
  const [otpError, setOtpError] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  const locationRef = useRef(location);
  useEffect(() => {
    locationRef.current = location;
  }, [location]);

  // Fetch active trip
  useEffect(() => {
    if (!user) return;

    const recoverActiveTrip = async () => {
      const q = query(
        collection(db, 'rides'),
        where('driverId', '==', user.uid),
        where('status', 'in', ['accepted', 'arrived', 'in_progress', 'completed'])
      );
      try {
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
          const activeRideDoc = snapshot.docs.find(doc => {
            const data = doc.data();
            if (doc.id === sessionStorage.getItem('just_finished_trip_id')) {
              return false;
            }
            if (data.status === 'completed' && data.paymentStatus === 'paid') {
              return false;
            }
            return true;
          });

          if (activeRideDoc) {
            const ride = { id: activeRideDoc.id, ...activeRideDoc.data() } as any;
            setCurrentTrip(ride);
            setTripStatus(ride.status === 'in_progress' ? 'to_dropoff' : 'to_pickup');
          } else {
            // No active trip found, go back home
            navigate('/');
          }
        } else {
          navigate('/');
        }
      } catch (error) {
        console.error(error);
        navigate('/');
      }
    };

    recoverActiveTrip();
  }, [user, navigate]);

  // Listen to trip status changes
  useEffect(() => {
    if (!currentTrip?.id || !user) return;

    const unsubscribe = onSnapshot(doc(db, 'rides', currentTrip.id), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        const prevTrip = currentTripRef.current;

        // Always update local state with the latest Firestore data
        setCurrentTrip({ ...data, id: docSnap.id });

        if (data.status === 'cancelled') {
          alert(t.riderCancelled);
          finishTripRef.current(docSnap.id);
        } else if (data.status === 'completed' && data.paymentStatus === 'paid') {
          // Payment just transitioned to paid — react once
          if (prevTrip?.paymentStatus !== 'paid' || prevTrip?.status !== 'completed') {
            if (data.paymentMethod === 'online') {
              setPaymentPrompt({ message: 'User has paid', method: 'online' });
            } else {
              finishTripRef.current(docSnap.id);
            }
          }
        }
      }
    });

    return () => unsubscribe();
  }, [currentTrip?.id, user]);

  // Update distance to target
  useEffect(() => {
    if (!currentTrip) return;

    const updateDistance = async () => {
      const currentLoc = locationRef.current;
      if (!currentLoc) return;

      const target = tripStatus === 'to_pickup' ? currentTrip.pickup : currentTrip.dropoff;
      const routeData = await mapService.getRoute(currentLoc, target);
      if (routeData) {
        setDistanceToTarget((routeData.distance / 1000).toFixed(1) + ' km');
        setEtaToTarget(Math.round(routeData.duration / 60) + ' min');
      }
    };

    const interval = setInterval(updateDistance, 30000);
    updateDistance();

    return () => clearInterval(interval);
  }, [currentTrip, tripStatus]);

  const finishTrip = useCallback((tripId: string) => {
    sessionStorage.setItem('just_finished_trip_id', tripId);
    setCurrentTrip(null);
    if (user) {
      updateDoc(doc(db, 'drivers', user.uid), { status: 'online' }).catch(() => { });
      updateDoc(doc(db, 'rides', tripId), {
        paymentStatus: 'paid',
        paidAt: serverTimestamp()
      }).catch(() => { });
    }
    navigate('/');
  }, [user, navigate]);

  // Keep finishTripRef in sync so the onSnapshot closure always uses the latest version
  useEffect(() => {
    finishTripRef.current = finishTrip;
  }, [finishTrip]);

  const callRiderPhone = useCallback(async (rideId: string, riderId: string, riderName: string) => {
    if (phoneLoading) return;
    setPhoneLoading(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Not authenticated');
      const phone = await getParticipantPhone(rideId, riderId, token);
      if (!phone) {
        alert(`${riderName} has not registered a phone number.`);
        return;
      }
      window.location.href = `tel:${phone}`;
    } catch (err: any) {
      alert(`Could not get number: ${err.message}`);
    } finally {
      setPhoneLoading(false);
    }
  }, [phoneLoading]);

  const openGoogleMapsNavigation = (lat: number, lng: number, label?: string) => {
    const uri = `google.navigation:q=${lat},${lng}${label ? `&destination_name=${encodeURIComponent(label)}` : ''}`;
    window.open(uri, '_system');
  };

  const handleArrivedAtPickup = async () => {
    if (!currentTrip || !location) return;
    try {
      await updateDoc(doc(db, 'rides', currentTrip.id), {
        status: 'arrived',
        arrivedAt: serverTimestamp()
      });
      sendPushNotification(currentTrip.riderId, t.driverArrived, t.driverAtPickup);
      triggerHaptic(ImpactStyle.Medium);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `rides/${currentTrip.id}`);
    }
  };

  const handleVerifyOTP = async () => {
    if (!currentTrip || !otpInput || otpInput.length !== 4) return false;
    setIsVerifying(true);
    setOtpError(false);

    try {
      const correctOTP = currentTrip.rideOTP;
      if (!correctOTP || otpInput === correctOTP) {
        await updateDoc(doc(db, 'rides', currentTrip.id), {
          status: 'in_progress',
          startedAt: serverTimestamp()
        });
        setTripStatus('to_dropoff');
        setShowOTPModal(false);
        setOtpInput('');
        sendPushNotification(currentTrip.riderId, 'Ride Started', 'Your ride has successfully started.');
        openGoogleMapsNavigation(currentTrip.dropoff.lat, currentTrip.dropoff.lng, currentTrip.dropoff.address);
        triggerHaptic(ImpactStyle.Heavy);
        return true;
      } else {
        setOtpError(true);
        triggerHaptic(ImpactStyle.Medium);
        return false;
      }
    } catch (error) {
      alert('Failed to verify OTP.');
      return false;
    } finally {
      setIsVerifying(false);
    }
  };

  const handleComplete = async () => {
    if (!currentTrip) return false;
    try {
      await updateDoc(doc(db, 'rides', currentTrip.id), {
        status: 'completed',
        completedAt: serverTimestamp()
      });
      sendPushNotification(currentTrip.riderId, t.tripCompleted, t.reachedDestination);
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `rides/${currentTrip.id}`);
      return false;
    }
  };


  if (!currentTrip) {
    return (
      <div className="h-[100dvh] w-full flex items-center justify-center bg-zinc-50 font-sans">
        <p className="text-zinc-500 font-bold">Loading active trip...</p>
      </div>
    );
  }

  return (
    <div className="h-[100dvh] w-full bg-zinc-50 overflow-y-auto font-sans text-zinc-950 flex flex-col relative pb-[calc(var(--sab)+16px)]">
      {/* Payment Success Modal */}
      <PaymentSuccessModal
        paymentPrompt={paymentPrompt}
        currentTrip={currentTrip}
        setPaymentPrompt={setPaymentPrompt}
        finishTrip={finishTrip}
      />

      {/* Header */}
      <div className="p-5 pt-[calc(var(--sat,env(safe-area-inset-top,0px))+1.25rem)] bg-white border-b-2 border-zinc-350 shadow flex items-center gap-4 shrink-0">
        <button
          onClick={() => navigate('/', { state: { fromBack: true } })}
          className="w-12 h-12 bg-white rounded-lg border-2 border-zinc-350 flex items-center justify-center text-zinc-700 hover:bg-zinc-100 active:bg-zinc-200 shadow-sm transition-none shrink-0"
          title="Back to Dashboard"
        >
          <ArrowLeft size={22} className="stroke-[2.5]" />
        </button>
        <div>
          <h1 className="text-xl font-black text-zinc-950 uppercase tracking-tight">Active Ride</h1>
          <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mt-0.5">Track & Manage Ride</p>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 max-w-xl w-full mx-auto p-5">
        <div className="active-trip-panel-container">
          <ActiveTripPanel
            currentTrip={currentTrip}
            tripStatus={tripStatus}
            distanceToTarget={distanceToTarget}
            etaToTarget={etaToTarget}
            initiateCall={initiateCall}
            callRiderPhone={callRiderPhone}
            phoneLoading={phoneLoading}
            openGoogleMapsNavigation={openGoogleMapsNavigation}
            handleArrivedAtPickup={handleArrivedAtPickup}
            setShowOTPModal={setShowOTPModal}
            handleComplete={handleComplete}
            language={language}
            t={t}
            handleFinish={() => finishTrip(currentTrip.id)}
          />
        </div>
      </div>

      {/* OTP Verification Modal */}
      <OTPVerificationModal
        showOTPModal={showOTPModal}
        otpInput={otpInput}
        setOtpInput={setOtpInput}
        otpError={otpError}
        setOtpError={setOtpError}
        isVerifying={isVerifying}
        handleVerifyOTP={handleVerifyOTP}
        setShowOTPModal={setShowOTPModal}
      />
    </div>
  );
}
