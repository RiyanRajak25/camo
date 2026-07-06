import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { collection, query, where, onSnapshot, getDocs, doc, updateDoc, serverTimestamp, getDoc, limit } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import { useGeolocation } from '../../hooks/useGeolocation';
import { sendPushNotification } from '../../services/notificationService';
import { triggerHaptic } from '../../services/nativeService';
import { ImpactStyle } from '@capacitor/haptics';
import { dismissRideOverlay } from '../../services/overlayService';
import { handleFirestoreError, OperationType } from '../../utils/firestoreErrorHandler';
import { MyScheduledRides } from './components/MyScheduledRides';
import { ScheduledRidesList } from './components/ScheduledRidesList';

const translations = {
  en: {
    scheduledRides: 'Scheduled Rides',
    noScheduledRides: 'No scheduled rides available',
    scheduledFor: 'Scheduled for',
    acceptScheduled: 'Accept Scheduled Ride',
    myScheduledRides: 'My Scheduled Rides',
    startRide: 'START RIDE',
    noAcceptedScheduledRides: 'No accepted scheduled rides',
    rideAccepted: 'Ride Accepted!',
    driver: 'DRIVER',
    driverOnWay: 'has accepted your ride request and is on the way.'
  },
  hi: {
    scheduledRides: 'अनुसूचित सवारी',
    noScheduledRides: 'कोई अनुसूचित सवारी उपलब्ध नहीं है',
    scheduledFor: 'के लिए निर्धारित',
    acceptScheduled: 'अनुसूचित सवारी स्वीकार करें',
    myScheduledRides: 'मेरी अनुसूचित सवारी',
    startRide: 'सवारी शुरू करें',
    noAcceptedScheduledRides: 'कोई स्वीकृत अनुसूचित सवारी नहीं',
    rideAccepted: 'सवारी स्वीकार कर ली गई!',
    driver: 'ड्राइवर',
    driverOnWay: 'ने आपका सवारी अनुरोध स्वीकार कर लिया है और रास्ते में है।'
  },
  gu: {
    scheduledRides: 'નિર્ધારિત સવારી',
    noScheduledRides: 'કોઈ નિર્ધારિત સવારી ઉપલબ્ધ નથી',
    scheduledFor: 'માટે નિર્ધારિત',
    acceptScheduled: 'નિર્ધારિત સવારી સ્વીકારો',
    myScheduledRides: 'મારી નિર્ધારિત સવારી',
    startRide: 'સવારી શરૂ કરો',
    noAcceptedScheduledRides: 'કોઈ સ્વીકૃત નિર્ધારિત સવારી નથી',
    rideAccepted: 'સવારી સ્વીકારવામાં આવી!',
    driver: 'ડ્રાઇવર',
    driverOnWay: 'તમારી સવારીની વિનંતી સ્વીકારી છે અને રસ્તામાં છે।'
  }
};

export default function DriverScheduledRides() {
  const { profile, user } = useAuth();
  const navigate = useNavigate();
  const { location } = useGeolocation();
  const language = (profile?.language as 'en' | 'hi' | 'gu') || 'en';
  const t = translations[language];

  const [driverProfile, setDriverProfile] = useState<any>(null);
  const [currentTrip, setCurrentTrip] = useState<any>(null);
  const [scheduledRides, setScheduledRides] = useState<any[]>([]);
  const [myScheduledRides, setMyScheduledRides] = useState<any[]>([]);
  const isOnline = profile?.isActive || false;

  // Fetch driver profile
  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(doc(db, 'drivers', user.uid), (docSnap) => {
      if (docSnap.exists()) {
        setDriverProfile(docSnap.data());
      }
    });
    return () => unsub();
  }, [user]);

  // Recover active trip
  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'rides'),
      where('driverId', '==', user.uid),
      where('status', 'in', ['accepted', 'arrived', 'in_progress']),
      limit(50)
    );
    getDocs(q).then((snapshot) => {
      if (!snapshot.empty) {
        setCurrentTrip({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() });
      }
    }).catch(err => console.error(err));
  }, [user]);

  // Fetch scheduled rides
  useEffect(() => {
    if (!user || !isOnline || currentTrip) {
      setScheduledRides([]);
      return;
    }

    const q = query(
      collection(db, 'rides'),
      where('status', '==', 'scheduled'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const rides = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setScheduledRides(rides);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'rides');
    });

    return () => unsubscribe();
  }, [user, isOnline, currentTrip]);

  // Fetch accepted scheduled rides
  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'rides'),
      where('driverId', '==', user.uid),
      where('status', '==', 'scheduled_accepted'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const rides = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setMyScheduledRides(rides);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'rides');
    });

    return () => unsubscribe();
  }, [user]);

  const handleAcceptScheduled = async (ride: any) => {
    if (!user) return;

    try {
      let currentVehicleNo = driverProfile?.vehicleNo || '';
      let currentVehicleType = driverProfile?.vehicleType || '';

      if (!driverProfile) {
        const dpSnap = await getDoc(doc(db, 'drivers', user.uid));
        if (dpSnap.exists()) {
          const dpData = dpSnap.data();
          currentVehicleNo = dpData.vehicleNo || '';
          currentVehicleType = dpData.vehicleType || '';
        }
      }

      await updateDoc(doc(db, 'rides', ride.id), {
        driverId: user.uid,
        driverName: profile?.displayName || 'Driver',
        driverPhoto: profile?.photoURL || '',
        vehicleNo: currentVehicleNo,
        vehicleType: currentVehicleType,
        status: 'scheduled_accepted',
        acceptedAt: serverTimestamp()
      });

      sendPushNotification(
        ride.riderId,
        t.rideAccepted,
        `${profile?.displayName || t.driver} has accepted your scheduled ride.`
      );

      triggerHaptic(ImpactStyle.Medium);
      dismissRideOverlay();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `rides/${ride.id}`);
    }
  };

  const handleStartScheduledRide = async (ride: any) => {
    if (!user || !location) return;

    try {
      await updateDoc(doc(db, 'rides', ride.id), {
        status: 'accepted',
        startedAt: serverTimestamp()
      });

      await updateDoc(doc(db, 'drivers', user.uid), {
        status: 'busy'
      }).catch(() => { });

      triggerHaptic(ImpactStyle.Medium);
      dismissRideOverlay();

      // Navigate back to the home dashboard so the active ride is shown
      navigate('/');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `rides/${ride.id}`);
    }
  };

  return (
    <div className="h-[100dvh] w-full bg-zinc-50 overflow-y-auto font-sans text-zinc-950 flex flex-col relative pb-[calc(var(--sab)+16px)]">
      {/* Header */}
      <div className="p-5 pt-[calc(var(--sat,env(safe-area-inset-top,0px))+1.25rem)] bg-white border-b-2 border-zinc-350 shadow flex items-center gap-4 shrink-0">
        <button
          onClick={() => navigate('/')}
          className="w-12 h-12 bg-white rounded-lg border-2 border-zinc-350 flex items-center justify-center text-zinc-700 hover:bg-zinc-100 active:bg-zinc-200 shadow-sm transition-none shrink-0"
          title="Back to Dashboard"
        >
          <ArrowLeft size={22} className="stroke-[2.5]" />
        </button>
        <div>
          <h1 className="text-xl font-black text-zinc-950 uppercase tracking-tight">Scheduled Rides</h1>
          <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mt-0.5">Track & Start Rides</p>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 max-w-xl w-full mx-auto p-5 space-y-6">
        {!isOnline && (
          <div className="bg-white border-2 border-zinc-350 rounded-lg p-6 text-center space-y-2 shadow">
            <h3 className="text-lg font-bold text-zinc-950">You are offline</h3>
            <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider">
              Go online on the home screen to view available scheduled rides.
            </p>
          </div>
        )}

        {isOnline && (
          <>
            {/* Accepted Scheduled Rides List */}
            <MyScheduledRides
              myScheduledRides={myScheduledRides}
              currentTrip={currentTrip}
              language={language}
              t={t}
              handleStartScheduledRide={handleStartScheduledRide}
            />

            {/* Available Scheduled Rides List */}
            <ScheduledRidesList
              scheduledRides={scheduledRides}
              currentTrip={currentTrip}
              isOnline={isOnline}
              language={language}
              t={t}
              handleAcceptScheduled={handleAcceptScheduled}
            />

            {myScheduledRides.length === 0 && scheduledRides.length === 0 && (
              <div className="bg-white border-2 border-zinc-350 rounded-lg p-8 text-center space-y-2 shadow">
                <p className="font-bold text-zinc-500 text-base">No scheduled rides found</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
