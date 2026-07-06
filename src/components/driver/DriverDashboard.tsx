import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Power, TrendingUp, User, Bell, Clock, ChevronRight, Check, X, Car, ShieldAlert, ShieldCheck, AlertCircle, Languages, Menu, Users, Phone, Smartphone, Loader2, Layers, Map as MapIcon, CheckCircle } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Translation } from '@capacitor-mlkit/translation';
import { useAuth } from '../../contexts/AuthContext';
import { useCall } from '../../contexts/CallContext';
import { doc, updateDoc, collection, query, where, onSnapshot, serverTimestamp, getDocs, getDoc, getDocsFromCache, getDocsFromServer, limit } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { getParticipantPhone } from '../../services/api';
import { useGeolocation } from '../../hooks/useGeolocation';
import { sendPushNotification } from '../../services/notificationService';
import { handleFirestoreError, OperationType } from '../../utils/firestoreErrorHandler';
import { triggerHaptic } from '../../services/nativeService';
import { ImpactStyle } from '@capacitor/haptics';
import { DriverProfile } from '../../types';
import { useVehicleCategories } from '../../contexts/VehicleCategoriesContext';
import {
  checkOverlayPermission,
  requestOverlayPermission,
  showRideOverlay,
  dismissRideOverlay,
  addOverlayActionListener,
  getPendingOverlayAction,
} from '../../services/overlayService';
import { mapService } from '../../services/mapService';

import { getTranslatedAddress } from './components/DynamicAddress';
import { DriverHeader } from './components/DriverHeader';
import { StatsGrid } from './components/StatsGrid';
import { VerificationPanel } from './components/VerificationPanel';
import { MyScheduledRides } from './components/MyScheduledRides';
import { ScheduledRidesList } from './components/ScheduledRidesList';
import { DefaultDashboard } from './components/DefaultDashboard';
import { IncomingRequests } from './components/IncomingRequests';
import { OverlayPermissionBanner } from './components/OverlayPermissionBanner';

const translations = {
  en: {
    home: 'Home',
    online: 'ONLINE',
    offline: 'OFFLINE',
    earningsToday: 'Earnings Today',
    totalRides: "Today's Rides",
    waitingRequests: 'Waiting for requests...',
    youAreOffline: 'You are offline',
    stayHighDemand: 'Stay in high-demand areas',
    goOnlineEarn: 'Go online to start earning',
    newRequest: 'New Request',
    reject: 'REJECT',
    accept: 'ACCEPT',
    arrivedAtPickup: 'ARRIVED AT PICKUP',
    completeTrip: 'COMPLETE TRIP',
    pickupLocation: 'Pickup Location',
    dropoffLocation: 'Dropoff Location',
    verificationRequired: 'Verification Required',
    underReview: 'Your driver account is currently under review. Our administration team is verifying your documents to ensure platform safety.',
    statusPending: 'Status: Pending Review',
    takesTime: 'Usually takes 24-48 hours. We\'ll notify you once approved.',
    viewProfile: 'View Profile',
    riderCancelled: 'The rider has cancelled the trip.',
    driver: 'DRIVER',
    auto: 'Auto Rickshaw',
    economy: 'Economy Cab (4 seater)',
    premium: 'Premium Cab (6 seater)',
    rideAccepted: 'Ride Accepted!',
    driverOnWay: 'has accepted your ride request and is on the way.',
    driverArrived: 'Driver Arrived!',
    driverAtPickup: 'Your driver has arrived at the pickup location.',
    tripCompleted: 'Trip Completed!',
    reachedDestination: 'You have reached your destination. Thank you for riding with CampusMobility.',
    scheduledRides: 'Scheduled Rides',
    noScheduledRides: 'No scheduled rides available',
    scheduledFor: 'Scheduled for',
    acceptScheduled: 'Accept Scheduled Ride',
    myScheduledRides: 'My Scheduled Rides',
    startRide: 'START RIDE',
    noAcceptedScheduledRides: 'No accepted scheduled rides'
  },
  hi: {
    home: 'होम',
    online: 'ऑनलाइन',
    offline: 'ऑफलाइन',
    earningsToday: 'आज की कमाई',
    totalRides: 'आज की सवारी',
    waitingRequests: 'अनुरोधों की प्रतीक्षा कर रहे हैं...',
    youAreOffline: 'आप ऑफलाइन हैं',
    stayHighDemand: 'उच्च मांग वाले क्षेत्रों में रहें',
    goOnlineEarn: 'कमाना शुरू करने के लिए ऑनलाइन जाएं',
    newRequest: 'नया अनुरोध',
    reject: 'अस्वीकार करें',
    accept: 'स्वीकार करें',
    arrivedAtPickup: 'पिकअप पर पहुंचे',
    completeTrip: 'यात्रा पूरी करें',
    pickupLocation: 'पिकअप स्थान',
    dropoffLocation: 'ड्रॉपऑफ़ स्थान',
    verificationRequired: 'सत्यापन आवश्यक',
    underReview: 'आपका ड्राइवर खाता वर्तमान में समीक्षाधीन है। हमारी प्रशासन टीम सुरक्षा सुनिश्चित करने के लिए आपके दस्तावेजों का सत्यापन कर रही है।',
    statusPending: 'स्थिति: समीक्षा लंबित',
    takesTime: 'आमतौर पर 24-48 घंटे लगते हैं। स्वीकृत होने पर हम आपको सूचित करेंगे।',
    viewProfile: 'प्रोफ़ाइल देखें',
    riderCancelled: 'सवार ने यात्रा रद्द कर दी है।',
    driver: 'ड्राइवर',
    auto: 'ऑटो रिक्शा',
    economy: 'इकोनॉमी कैब (4 सीटर)',
    premium: 'प्रीमियम कैब (6 सीटर)',
    rideAccepted: 'सवारी स्वीकार कर ली गई!',
    driverOnWay: 'ने आपका सवारी अनुरोध स्वीकार कर लिया है और रास्ते में है।',
    driverArrived: 'ड्राइवर पहुँच गया!',
    driverAtPickup: 'आपका ड्राइवर पिकअप स्थान पर पहुँच गया है।',
    tripCompleted: 'यात्रा पूरी हुई!',
    reachedDestination: 'आप अपने गंतव्य पर पहुँच गए हैं। CampusMobility के साथ सवारी करने के लिए धन्यवाद।',
    scheduledRides: 'अनुसूचित सवारी',
    noScheduledRides: 'कोई अनुसूचित सवारी उपलब्ध नहीं है',
    scheduledFor: 'के लिए निर्धारित',
    acceptScheduled: 'अनुसूचित सवारी स्वीकार करें',
    myScheduledRides: 'मेरी अनुसूचित सवारी',
    startRide: 'सवारी शुरू करें',
    noAcceptedScheduledRides: 'कोई स्वीकृत अनुसूचित सवारी नहीं'
  },
  gu: {
    home: 'હોમ',
    online: 'ઓનલાઇન',
    offline: 'ઓફલાઇન',
    earningsToday: 'આજની કમાણી',
    totalRides: 'આજની સવારી',
    waitingRequests: 'વિનંતીઓની રાહ જોઈ રહ્યા છીએ...',
    youAreOffline: 'તમે ઓફલાઇન છો',
    stayHighDemand: 'વધારે માંગવાળા વિસ્તારોમાં રહો',
    goOnlineEarn: 'કમાણી શરૂ કરવા માટે ઓનલાઇન જાઓ',
    newRequest: 'નવી વિનંતી',
    reject: 'અસ્વીકાર કરો',
    accept: 'સ્વીકારો',
    arrivedAtPickup: 'પિકઅપ પર પહોંચ્યા',
    completeTrip: 'યાત્રા પૂર્ણ કરો',
    pickupLocation: 'પિકઅપ સ્થાન',
    dropoffLocation: 'ડ્રોપઓફ સ્થાન',
    verificationRequired: 'ચકાસણી જરૂરી',
    underReview: 'તમારું ડ્રાઇવર એકાઉન્ટ હાલમાં સમીક્ષા હેઠળ છે. અમારી વહીવટી ટીમ સુરક્ષા સુનિશ્ચિત કરવા માટે તમારા દસ્તાવેજોની ચકાસણી કરી રહી છે.',
    statusPending: 'સ્થિતિ: સમીક્ષા બાકી',
    takesTime: 'સામાન્ય રીતે 24-48 કલાક લાગે છે. મંજૂર થયા પછી અમે તમને જાણ કરીશું.',
    viewProfile: 'પ્રોફાઇલ જુઓ',
    riderCancelled: 'સવારે યાત્રા રદ કરી છે.',
    driver: 'ડ્રાઇવર',
    auto: 'ઓટો રિક્ષા',
    economy: 'ઇકોનોમી કેબ (4 સીટર)',
    premium: 'પ્રીમિયમ કેબ (6 સીટર)',
    rideAccepted: 'સવારી સ્વીકારવામાં આવી!',
    driverOnWay: 'તમારી સવારીની વિનંતી સ્વીકારી છે અને રસ્તામાં છે.',
    driverArrived: 'ડ્રાઇવર આવી પહોંચ્યા!',
    driverAtPickup: 'તમારા ડ્રાઇવર પિકઅપ સ્થાન પર પહોંચી ગયા છે.',
    tripCompleted: 'યાત્રા પૂર્ણ થઈ!',
    reachedDestination: 'તમે તમારા ગંતવ્ય પર પહોંચી ગયા છો. CampusMobility સાથે સવારી કરવા બદલ આભાર.',
    scheduledRides: 'નિર્ધારિત સવારી',
    noScheduledRides: 'કોઈ નિર્ધારિત સવારી ઉપલબ્ધ નથી',
    scheduledFor: 'માટે નિર્ધારિત',
    acceptScheduled: 'નિર્ધારિત સવારી સ્વીકારો',
    myScheduledRides: 'મારી નિર્ધારિત સવારી',
    startRide: 'સવારી શરૂ કરો',
    noAcceptedScheduledRides: 'કોઈ સ્વીકૃત નિર્ધારિત સવારી નથી'
  }
};





export default function DriverDashboard() {
  const { profile, user } = useAuth();
  const { initiateCall } = useCall();
  const navigate = useNavigate();
  const locationState = useLocation();
  const { location, path } = useGeolocation();
  const isOnline = profile?.isActive || false;
  const [driverProfile, setDriverProfile] = useState<DriverProfile | null>(null);
  const [activeRequest, setActiveRequest] = useState<any>(null);
  const [currentTrip, setCurrentTrip] = useState<any>(null);
  const [availableRequests, setAvailableRequests] = useState<any[]>([]);
  const [scheduledRides, setScheduledRides] = useState<any[]>([]);
  const [myScheduledRides, setMyScheduledRides] = useState<any[]>([]);
  const [ignoredRequestIds, setIgnoredRequestIds] = useState<Set<string>>(new Set());
  const ignoredRequestIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    ignoredRequestIdsRef.current = ignoredRequestIds;
  }, [ignoredRequestIds]);

  const locationRef = useRef(location);
  useEffect(() => {
    locationRef.current = location;
  }, [location]);

  const currentTripRef = useRef(currentTrip);
  useEffect(() => {
    currentTripRef.current = currentTrip;
  }, [currentTrip]);
  const [stats, setStats] = useState({ earnings: 0, totalRides: 0 });

  const [tripStatus, setTripStatus] = useState<'to_pickup' | 'to_dropoff'>('to_pickup');
  const [distanceToTarget, setDistanceToTarget] = useState<string>('...');
  const [etaToTarget, setEtaToTarget] = useState<string>('...');
  const [language, setLanguage] = useState<'en' | 'hi' | 'gu'>((profile?.language as any) || 'en');
  const [showLangMenu, setShowLangMenu] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [showOTPModal, setShowOTPModal] = useState(false);
  const [otpError, setOtpError] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);
  // Track phone-call loading state for call-rider button
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [paymentPrompt, setPaymentPrompt] = useState<{message: string, method: 'online' | 'cash'} | null>(null);

  // Keep a stable ref to finishTrip so the onSnapshot closure always calls the latest version
  const finishTripRef = useRef<(tripId: string) => void>(() => {});

  const finishTrip = useCallback(async (tripId: string) => {
    sessionStorage.setItem('just_finished_trip_id', tripId);
    setCurrentTrip(null);
    setDistanceToTarget('...');
    setEtaToTarget('...');
    if (user) {
      updateDoc(doc(db, 'drivers', user.uid), { status: 'online' }).catch(() => { });
      updateDoc(doc(db, 'rides', tripId), {
        paymentStatus: 'paid',
        paidAt: serverTimestamp()
      }).catch(() => { });
      try {
        const notifQuery = query(collection(db, 'notifications'), where('userId', '==', user.uid));
        const notifSnap = await getDocs(notifQuery);
        notifSnap.forEach((notifDoc) => {
          if (notifDoc.data().data?.rideId === tripId) {
            updateDoc(doc(db, 'notifications', notifDoc.id), {
              data: { ...notifDoc.data().data, rideCompletedAt: new Date().toISOString() }
            }).catch(() => { });
          }
        });
      } catch (err) { }
    }
    fetchStats();
  }, [user]);

  // Keep finishTripRef in sync so the onSnapshot closure always uses the latest version
  useEffect(() => {
    finishTripRef.current = finishTrip;
  }, [finishTrip]);
  /**
   * Securely fetch the rider's phone via server-side verification, then open
   * the native dialer. Number lives in memory only — never persisted.
   */
  const callRiderPhone = useCallback(async (rideId: string, riderId: string, riderName: string) => {
    if (phoneLoading) return;
    setPhoneLoading(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Not authenticated');
      const phone = await getParticipantPhone(rideId, riderId, token);
      if (!phone) {
        alert(`${riderName} has not registered a phone number yet.`);
        return;
      }
      window.location.href = `tel:${phone}`;
    } catch (err: any) {
      console.error('[DriverPhoneCall]', err.message);
      alert(`Could not get ${riderName}'s number: ${err.message}`);
    } finally {
      setPhoneLoading(false);
    }
  }, [phoneLoading]);

  // ── Overlay state ────────────────────────────────────────────────────────
  // Guard: redirect to onboarding only once per mount to prevent redirect loops
  const hasRedirectedToOnboarding = useRef(false);

  const [overlayPermission, setOverlayPermission] = useState<boolean | null>(null);
  const [showOverlayBanner, setShowOverlayBanner] = useState(false);
  // Track which ride IDs we've already shown an overlay for
  const overlayShownForRef = useRef<Set<string>>(new Set());
  // Track which scheduled ride IDs we've already shown an overlay for
  const scheduledOverlayShownForRef = useRef<Set<string>>(new Set());
  // Refs to the latest state values — used inside the overlay action listener
  // to avoid stale-closure bugs (the listener is registered once).
  const availableRequestsRef = useRef<any[]>([]);
  const scheduledRidesRef = useRef<any[]>([]);

  // Keep refs in sync with state so listeners have current values without stale closures
  useEffect(() => { availableRequestsRef.current = availableRequests; }, [availableRequests]);
  useEffect(() => { scheduledRidesRef.current = scheduledRides; }, [scheduledRides]);

  useEffect(() => {
    if (profile?.language && profile.language !== language) {
      setLanguage(profile.language as any);
    }
  }, [profile?.language]);

  const t = translations[language];

  // ── Overlay permission: check once on mount ───────────────────────────────
  useEffect(() => {
    let mounted = true;
    checkOverlayPermission().then((granted) => {
      if (!mounted) return;
      setOverlayPermission(granted);
      // Show the banner only if we haven't prompted before this session
      if (!granted && !sessionStorage.getItem('overlay_banner_dismissed')) {
        setShowOverlayBanner(true);
      }
    });
    return () => { mounted = false; };
  }, []);

  const handleRequestOverlayPermission = async () => {
    const granted = await requestOverlayPermission();
    setOverlayPermission(granted);
    if (granted) {
      setShowOverlayBanner(false);
    }
  };

  const dismissOverlayBanner = () => {
    setShowOverlayBanner(false);
    sessionStorage.setItem('overlay_banner_dismissed', '1');
  };

  // ── Listen for accept/reject coming FROM the native overlay window ────────
  // Registered ONCE on mount — reads latest ride lists via refs to avoid stale closures.
  useEffect(() => {
    const handleOverlayAction = async ({ rideId, action }: any) => {
      if (action === 'accepted') {
        // 1️⃣ Check the latest scheduled rides list via ref
        let scheduledRide = scheduledRidesRef.current.find((r) => r.id === rideId);
        if (scheduledRide) {
          await handleAcceptScheduled(scheduledRide);
          // Dismiss overlay so it doesn't linger after acceptance
          dismissRideOverlay();
          return;
        }

        // 2️⃣ Check the latest instant-ride list via ref
        let ride = availableRequestsRef.current.find((r) => r.id === rideId);

        // 3️⃣ If not found in memory (app was just cold-launched), fetch from Firestore
        if (!ride) {
          try {
            const docSnap = await getDoc(doc(db, 'rides', rideId));
            if (docSnap.exists()) {
              const data = { id: docSnap.id, ...docSnap.data() } as any;
              // Guard: treat ANY scheduled status as a scheduled ride — never call
              // handleAccept on a scheduled ride (that would start the ride immediately).
              if (data.status === 'scheduled' || data.status === 'scheduled_accepted') {
                await handleAcceptScheduled(data);
                dismissRideOverlay();
                return;
              }
              ride = data;
            }
          } catch (e) {
            console.error('[Overlay] Error fetching ride for overlay accept:', e);
          }
        }

        if (ride) {
          await handleAccept(ride);
        }
      } else if (action === 'rejected') {
        handleReject(rideId);
      }
    };

    const removeListener = addOverlayActionListener(handleOverlayAction);

    // Also handle any action that fired while the app was completely closed
    getPendingOverlayAction().then((pending) => {
      if (pending && pending.action && pending.rideId) {
        handleOverlayAction(pending);
      }
    });

    return removeListener;
    // Intentionally empty — we use refs for live state access
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLanguageChange = async (newLang: 'en' | 'hi' | 'gu') => {
    setLanguage(newLang);
    setShowLangMenu(false);
    if (user) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          language: newLang
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
      }
    }
  };

  // Fetch driver profile
  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(
      doc(db, 'drivers', user.uid),
      { includeMetadataChanges: true }, // Detect cache vs server data
      (docSnap) => {
        // On Android, Firestore fires immediately with cached data (fromCache=true).
        // Skip navigation decisions until we have confirmed server data.
        if (docSnap.metadata.fromCache) {
          // Still load profile from cache for display, but don't redirect
          if (docSnap.exists()) {
            setDriverProfile(docSnap.data() as DriverProfile);
          }
          return;
        }

        if (docSnap.exists()) {
          const data = docSnap.data() as DriverProfile;
          setDriverProfile(data);
          // If profile exists but is incomplete, redirect to onboarding ONCE
          if ((!data.licenseNo || !data.vehicleNo) && !hasRedirectedToOnboarding.current) {
            hasRedirectedToOnboarding.current = true;
            navigate('/driver-onboarding');
          }
        } else {
          // If driver profile doesn't exist server-side, they need onboarding ONCE
          if (!hasRedirectedToOnboarding.current) {
            hasRedirectedToOnboarding.current = true;
            navigate('/driver-onboarding');
          }
        }
      }
    );
    return () => unsub();
  }, [user, navigate]);


  // Use shared vehicle categories context (single listener for entire app)
  const { categories: sharedCategories } = useVehicleCategories();
  useEffect(() => {
    const fetchedCategories = sharedCategories.filter(cat => cat.isActive);
    setCategories(fetchedCategories);
  }, [sharedCategories]);

  // Trigger haptic feedback and sound when new requests arrive
  useEffect(() => {
    if (availableRequests.length > 0) {
      triggerHaptic(ImpactStyle.Heavy);
      try {
        const audio = new Audio('/sound.aac');
        audio.play().catch(e => console.log('Audio playback failed:', e));
      } catch (err) {
        console.error('Failed to play sound:', err);
      }
    }
  }, [availableRequests.length]);

  // ── Show native overlay for EACH new ride request (only once per rideId) ──
  useEffect(() => {
    const isTripActive = currentTrip && ['accepted', 'arrived', 'in_progress'].includes(currentTrip.status);
    if (!overlayPermission || !isOnline || isTripActive) return;

    availableRequests.forEach((ride) => {
      if (overlayShownForRef.current.has(ride.id)) return;
      overlayShownForRef.current.add(ride.id);

      // Prevent triggering the native system overlay if the app is actively in the foreground.
      // The normal React UI will be shown to the driver instead.
      if (!document.hidden) {
        return;
      }

      const rideType =
        categories.find((c) => c.id === ride.rideType)?.name ||
        (t as any)[ride.rideType?.toLowerCase()] ||
        ride.rideType ||
        'Ride';

      Promise.all([
        getTranslatedAddress(ride.pickup?.address || '', language),
        getTranslatedAddress(ride.dropoff?.address || '', language)
      ]).then(([transPickup, transDropoff]) => {
        showRideOverlay({
          rideId: ride.id,
          pickup: transPickup,
          dropoff: transDropoff,
          fare: ride.fare ?? 0,
          rideType,
          distance: ride.distance ?? '',
        });
      });
    });
  }, [availableRequests, overlayPermission, isOnline, currentTrip, categories]);

  // ── Show native overlay for EACH new SCHEDULED ride request (only once per rideId) ──
  useEffect(() => {
    const isTripActive = currentTrip && ['accepted', 'arrived', 'in_progress'].includes(currentTrip.status);
    if (!overlayPermission || !isOnline || isTripActive) return;

    scheduledRides.forEach((ride) => {
      if (scheduledOverlayShownForRef.current.has(ride.id)) return;
      scheduledOverlayShownForRef.current.add(ride.id);

      // Only show the overlay when the app is in the background — same behaviour
      // as instant rides.  When the app is open the in-app card is already visible.
      if (!document.hidden) {
        return;
      }

      const schedTime = ride.scheduledAt || ride.scheduledTime;
      const schedLabel = schedTime
        ? new Date(schedTime).toLocaleString(language, { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })
        : '';

      const rideType = schedLabel
        ? `Scheduled Ride • ${schedLabel}`
        : 'Scheduled Ride';

      Promise.all([
        getTranslatedAddress(ride.pickup?.address || '', language),
        getTranslatedAddress(ride.dropoff?.address || '', language)
      ]).then(([transPickup, transDropoff]) => {
        showRideOverlay({
          rideId: ride.id,
          pickup: transPickup,
          dropoff: transDropoff,
          fare: ride.fare ?? 0,
          rideType,
          distance: ride.distance ?? '',
        });
      });
    });
  }, [scheduledRides, overlayPermission, isOnline, currentTrip, language]);

  // Update distance to target periodically when a trip is active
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

    const interval = setInterval(updateDistance, 30000); // Update every 30s to avoid API spam and save quota
    updateDistance();

    return () => clearInterval(interval);
  }, [currentTrip, tripStatus]);

  // Handle online/offline status toggle
  const handleToggleOnline = async () => {
    if (!user) return;

    // Prevent unverified drivers from going online
    if (!isOnline && driverProfile && !driverProfile.documents?.verified) {
      triggerHaptic(ImpactStyle.Medium);
      return;
    }

    if (!isOnline && profile?.isSuspended) {
      triggerHaptic(ImpactStyle.Heavy);
      alert('Your account is currently suspended. Please contact support.');
      return;
    }

    const newStatus = !isOnline;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        isActive: newStatus,
        role: 'driver',
        lastActive: serverTimestamp()
      });
      // Also update the drivers collection for consistency
      await updateDoc(doc(db, 'drivers', user.uid), {
        status: newStatus ? 'online' : 'offline'
      }).catch(() => {
        // If driver doc doesn't exist, we don't strictly need to create it here
        // as the admin panel derives status from users collection too.
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  };

  // Recover active trip on mount — and dismiss any lingering overlay when the
  // app comes back to the foreground with an active/scheduled ride in progress.
  useEffect(() => {
    if (!user) return;

    const recoverActiveTrip = async () => {
      const q = query(
        collection(db, 'rides'),
        where('driverId', '==', user.uid),
        where('status', 'in', ['accepted', 'arrived', 'in_progress', 'completed'])
      );

      const processTripSnapshot = (snap: any) => {
        if (snap.empty) return false;
        
        const activeRideDoc = snap.docs.find((docSnap: any) => {
          const data = docSnap.data();
          if (docSnap.id === sessionStorage.getItem('just_finished_trip_id')) {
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
          dismissRideOverlay();
          return true;
        }
        return false;
      };

      try {
        // 1. Try cache first for instant dashboard load
        const cachedSnap = await getDocsFromCache(q).catch(() => null);
        let foundTrip = false;
        if (cachedSnap) {
          foundTrip = processTripSnapshot(cachedSnap);
        }
        
        // 2. Then query server for accuracy
        const serverSnap = await getDocsFromServer(q);
        const foundServerTrip = processTripSnapshot(serverSnap);
        if (!foundServerTrip && foundTrip) {
          // If it was in cache but not server, it must have been completed/deleted on server
          setCurrentTrip(null);
        }
      } catch (error) {
        // Fallback
        const snapshot = await getDocs(q).catch(() => null);
        if (snapshot) {
          processTripSnapshot(snapshot);
        }
      }
    };

    recoverActiveTrip();
  }, [user]);

  // Auto-redirect to active ride page if there is an active trip on mount
  useEffect(() => {
    if (currentTrip) {
      const isActive = ['accepted', 'arrived', 'in_progress'].includes(currentTrip.status);
      if (isActive && 
          window.location.pathname === '/' && 
          !locationState.state?.fromBack) {
        navigate('/active-ride');
      }
    }
  }, [currentTrip, navigate, locationState.state]);

  // ── Dismiss overlay whenever the app is brought back to the foreground ──────
  // Mirrors the live-ride behaviour: once the driver opens the app the in-app UI
  // takes over, so the floating overlay should disappear immediately..
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        // App just became visible — dismiss any lingering overlay
        dismissRideOverlay();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  // Fetch scheduled rides (pause listener while on an active trip)
  useEffect(() => {
    const isTripActive = currentTrip && ['accepted', 'arrived', 'in_progress'].includes(currentTrip.status);
    if (!user || !isOnline || isTripActive) {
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

  // Fetch my accepted scheduled rides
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

  // Check for upcoming scheduled rides and notify 20 mins before
  useEffect(() => {
    if (!myScheduledRides || myScheduledRides.length === 0 || !user) return;

    const checkUpcomingRides = () => {
      const now = new Date().getTime();
      myScheduledRides.forEach(ride => {
        const schedTime = ride.scheduledAt || ride.scheduledTime;
        if (!schedTime) return;

        const rideTime = new Date(schedTime).getTime();
        const timeDiff = rideTime - now;

        // Check if between 19 and 20 minutes before the ride
        if (timeDiff > 0 && timeDiff <= 20 * 60 * 1000 && timeDiff > 19 * 60 * 1000) {
          const notifiedKey = `notified_20m_${ride.id}`;
          if (!sessionStorage.getItem(notifiedKey)) {
            sendPushNotification(
              user.uid,
              'Upcoming Scheduled Ride',
              `Your scheduled ride starts in 20 minutes.`
            );

            // Trigger native overlay for high visibility
            showRideOverlay({
              rideId: ride.id,
              pickup: ride.pickup?.address || 'Pickup',
              dropoff: ride.dropoff?.address || 'Dropoff',
              fare: ride.fare || 0,
              rideType: 'Scheduled Ride',
              distance: ride.distance || '',
            });

            sessionStorage.setItem(notifiedKey, 'true');
            triggerHaptic(ImpactStyle.Heavy);
          }
        }
      });
    };

    const interval = setInterval(checkUpcomingRides, 60000); // Check every minute
    checkUpcomingRides(); // Initial check

    return () => clearInterval(interval);
  }, [myScheduledRides, user]);

  // Handle location updates separately with throttling
  const lastLocationUpdate = React.useRef<number>(0);
  useEffect(() => {
    if (!user || !location || !isOnline) return;

    const now = Date.now();
    // Only update Firestore every 60 seconds to save quota (increased from 30s)
    if (now - lastLocationUpdate.current < 60000) return;

    const updateLocation = async () => {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          currentLocation: {
            lat: location.lat,
            lng: location.lng,
            updatedAt: serverTimestamp()
          },
          lastActive: serverTimestamp()
        });
        lastLocationUpdate.current = Date.now();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
      }
    };

    updateLocation();
  }, [location, user, isOnline]);

  // Listen for current trip status changes (e.g., rider cancellation)
  useEffect(() => {
    if (!currentTrip?.id) return;

    const unsubscribe = onSnapshot(doc(db, 'rides', currentTrip.id), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();

        // Always update local state with the latest Firestore data
        setCurrentTrip({ ...data, id: docSnap.id });

        if (data.status === 'cancelled') {
          alert(t.riderCancelled);
          finishTripRef.current(docSnap.id);
        } else if (data.status === 'completed' && data.paymentStatus === 'paid') {
          finishTripRef.current(docSnap.id);
        }
      }
    });

    return () => unsubscribe();
  }, [currentTrip?.id, user]);

  // Listen for available ride requests — only for this driver's vehicle category
  useEffect(() => {
    const isTripActive = currentTrip && ['accepted', 'arrived', 'in_progress'].includes(currentTrip.status);
    if (!isOnline || isTripActive || !driverProfile?.vehicleType) {
      setAvailableRequests([]);
      return;
    }

    console.log(`Driver is online (${driverProfile.vehicleType}), starting ride request listener...`);

    const q = query(
      collection(db, 'rides'),
      where('status', '==', 'searching'),
      where('vehicleCategory', '==', driverProfile.vehicleType),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      console.log(`Received ${snapshot.size} searching rides for category ${driverProfile.vehicleType}`);
      const requests = snapshot.docs
        .map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
        .filter((req: any) => {
          // Skip rides the driver has already rejected
          if (ignoredRequestIdsRef.current.has(req.id)) return false;
          // If ride has a candidateDrivers list, only show it to those drivers
          if (req.candidateDrivers && Array.isArray(req.candidateDrivers)) {
            return req.candidateDrivers.includes(user!.uid);
          }
          return true;
        });

      setAvailableRequests(requests);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'rides');
    });

    return () => unsubscribe();
  }, [isOnline, currentTrip, driverProfile?.vehicleType]);

  // Fetch driver stats (one-time fetch to save quota)
  const fetchStats = async () => {
    if (!user) return;

    const q = query(
      collection(db, 'rides'),
      where('driverId', '==', user.uid),
      where('status', '==', 'completed')
    );

    try {
      const snapshot = await getDocs(q);
      let totalEarnings = 0;
      let todayEarnings = 0;
      let todayRides = 0;
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      snapshot.docs.forEach(doc => {
        const data = doc.data();
        const fare = data.fare || 0;
        totalEarnings += fare;

        let completedAtDate: Date | null = null;
        if (data.completedAt?.toDate) {
          completedAtDate = data.completedAt.toDate();
        } else if (data.completedAt) {
          completedAtDate = new Date(data.completedAt);
        }

        if (completedAtDate && completedAtDate >= today) {
          todayEarnings += fare;
          todayRides += 1;
        }
      });

      setStats({
        earnings: todayEarnings,
        totalRides: todayRides
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'rides');
    }
  };

  useEffect(() => {
    fetchStats();
  }, [user]);

  const handleReject = (rideId: string) => {
    setIgnoredRequestIds(prev => new Set(prev).add(rideId));
    setAvailableRequests(prev => prev.filter(req => req.id !== rideId));
    // Dismiss any overlay that might still be showing for this ride
    dismissRideOverlay();
  };

  const handleAccept = async (ride: any) => {
    if (!user) return;
    sessionStorage.removeItem('just_finished_trip_id');

    try {
      let currentVehicleNo = driverProfile?.vehicleNo || '';
      let currentVehicleType = driverProfile?.vehicleType || '';

      if (!driverProfile) {
        const dpSnap = await getDoc(doc(db, 'drivers', user.uid));
        if (dpSnap.exists()) {
          const dpData = dpSnap.data() as DriverProfile;
          currentVehicleNo = dpData.vehicleNo || '';
          currentVehicleType = dpData.vehicleType || '';
        }
      }

      await updateDoc(doc(db, 'rides', ride.id), {
        status: 'accepted',
        driverId: user.uid,
        driverName: profile?.displayName || 'Driver',
        driverPhoto: profile?.photoURL || '',
        vehicleNo: currentVehicleNo,
        vehicleType: currentVehicleType,
        acceptedAt: serverTimestamp()
      });

      // Set driver status to busy
      await updateDoc(doc(db, 'drivers', user.uid), {
        status: 'busy'
      }).catch(() => { });

      setCurrentTrip({ ...ride, status: 'accepted' });
      setTripStatus('to_pickup');

      // Dismiss overlay (driver accepted from inside the app)
      dismissRideOverlay();

      // Send notification to rider
      sendPushNotification(
        ride.riderId,
        t.rideAccepted,
        `${profile?.displayName || 'A driver'} ${t.driverOnWay}`
      );

      navigate('/active-ride');

      // Get route to pickup
      if (location) {
        const routeData = await mapService.getRoute(location, ride.pickup);
        if (routeData) {
          setDistanceToTarget((routeData.distance / 1000).toFixed(1) + ' km');
          setEtaToTarget(Math.round(routeData.duration / 60) + ' min');
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `rides/${ride.id}`);
    }
  };

  const handleAcceptScheduled = async (ride: any) => {
    if (!user) return;

    try {
      let currentVehicleNo = driverProfile?.vehicleNo || '';
      let currentVehicleType = driverProfile?.vehicleType || '';

      if (!driverProfile) {
        const dpSnap = await getDoc(doc(db, 'drivers', user.uid));
        if (dpSnap.exists()) {
          const dpData = dpSnap.data() as DriverProfile;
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

      // Notify rider
      sendPushNotification(
        ride.riderId,
        t.rideAccepted,
        `${profile?.displayName || t.driver} has accepted your scheduled ride.`
      );

      triggerHaptic(ImpactStyle.Medium);

      // Dismiss any lingering overlay to stop the sound
      dismissRideOverlay();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `rides/${ride.id}`);
    }
  };

  const handleStartScheduledRide = async (ride: any) => {
    if (!user || !location) return;
    sessionStorage.removeItem('just_finished_trip_id');

    try {
      await updateDoc(doc(db, 'rides', ride.id), {
        status: 'accepted',
        startedAt: serverTimestamp()
      });

      // Set driver status to busy
      await updateDoc(doc(db, 'drivers', user.uid), {
        status: 'busy'
      }).catch(() => { });

      setCurrentTrip({ ...ride, status: 'accepted' });
      setTripStatus('to_pickup');

      // Get route to pickup
      const routeData = await mapService.getRoute(location, ride.pickup);
      if (routeData) {
        setDistanceToTarget((routeData.distance / 1000).toFixed(1) + ' km');
        setEtaToTarget(Math.round(routeData.duration / 60) + ' min');
      }

      triggerHaptic(ImpactStyle.Medium);

      // Dismiss any lingering overlay to stop the sound
      dismissRideOverlay();

      navigate('/active-ride');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `rides/${ride.id}`);
    }
  };

  const handleArrivedAtPickup = async () => {
    if (!currentTrip || !location) return;

    try {
      // Update ride status to arrived in Firestore
      await updateDoc(doc(db, 'rides', currentTrip.id), {
        status: 'arrived',
        arrivedAt: serverTimestamp()
      });

      // Send notification to rider
      sendPushNotification(
        currentTrip.riderId,
        t.driverArrived,
        t.driverAtPickup
      );

      triggerHaptic(ImpactStyle.Medium);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `rides/${currentTrip.id}`);
    }
  };

  /**
   * Opens Google Maps with turn-by-turn navigation to the given destination.
   * On Android: uses the Intent URI scheme (google.navigation:q=lat,lng)
   *   which directly launches the Google Maps app with routing active.
   * On web: opens google.com/maps in a new tab.
   */
    const openGoogleMapsNavigation = (lat: number, lng: number, label?: string) => {
    if (Capacitor.getPlatform() === 'android') {
      // Android Intent URI — opens Google Maps navigation directly
      // Equivalent to: Intent mapIntent = new Intent(Intent.ACTION_VIEW, Uri.parse("google.navigation:q=lat,lng"));
      const uri = `google.navigation:q=${lat},${lng}${label ? `&destination_name=${encodeURIComponent(label)}` : ''}`;
      window.open(uri, '_system');
    } else {
      // Web fallback — opens Google Maps directions in browser
      const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}${label ? `&destination_place_id=${encodeURIComponent(label)}` : ''}`;
      window.open(url, '_blank');
    }
  };

  const handleVerifyOTP = async () => {
    if (!currentTrip || !otpInput || otpInput.length !== 4) return false;

    setIsVerifying(true);
    setOtpError(false);

    try {
      const correctOTP = currentTrip.rideOTP;

      if (!correctOTP) {
        // Fallback for older rides that don't have rideOTP
        console.warn('Ride does not have an OTP attached. Bypassing verification for legacy ride.');
        await updateDoc(doc(db, 'rides', currentTrip.id), {
          status: 'in_progress',
          startedAt: serverTimestamp()
        });

        setTripStatus('to_dropoff');
        setShowOTPModal(false);
        setOtpInput('');

        sendPushNotification(
          currentTrip.riderId,
          'Ride Started',
          'Your ride has successfully started. Have a safe trip!'
        );

        // Open Google Maps with navigation to the dropoff location
        openGoogleMapsNavigation(
          currentTrip.dropoff.lat,
          currentTrip.dropoff.lng,
          currentTrip.dropoff.address
        );

        triggerHaptic(ImpactStyle.Heavy);
        return true;
      }

      if (otpInput === correctOTP) {
        // Correct OTP, start the ride
        await updateDoc(doc(db, 'rides', currentTrip.id), {
          status: 'in_progress',
          startedAt: serverTimestamp()
        });

        setTripStatus('to_dropoff');
        setShowOTPModal(false);
        setOtpInput('');

        // Send notification to rider
        sendPushNotification(
          currentTrip.riderId,
          'Ride Started',
          'Your ride has successfully started. Have a safe trip!'
        );

        // Open Google Maps with navigation to the dropoff location
        openGoogleMapsNavigation(
          currentTrip.dropoff.lat,
          currentTrip.dropoff.lng,
          currentTrip.dropoff.address
        );

        triggerHaptic(ImpactStyle.Heavy);
        return true;
      } else {
        setOtpError(true);
        triggerHaptic(ImpactStyle.Medium);
        return false;
      }
    } catch (error) {
      console.error('OTP Verification Error:', error);
      alert('Failed to verify OTP. Please try again.');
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

      // Send notification to rider
      sendPushNotification(
        currentTrip.riderId,
        t.tripCompleted,
        t.reachedDestination
      );
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `rides/${currentTrip.id}`);
      return false;
    }
  };


  return (
    <div className="h-[100dvh] w-full bg-zinc-50 overflow-hidden relative font-sans text-zinc-950">

      {/* Overlay Permission Banner */}
      <OverlayPermissionBanner
        showOverlayBanner={showOverlayBanner}
        handleRequestOverlayPermission={handleRequestOverlayPermission}
        dismissOverlayBanner={dismissOverlayBanner}
      />


      {/* Background (Solid flat background, no animated glows) */}
      <div className="absolute inset-0 z-0" style={{ backgroundColor: '#eaeaea' }} />

      {/* Top Header */}
      <DriverHeader
        profile={profile}
        driverProfile={driverProfile}
        language={language}
        isOnline={isOnline}
        showLangMenu={showLangMenu}
        setShowLangMenu={setShowLangMenu}
        handleLanguageChange={handleLanguageChange}
        navigate={navigate}
        t={t}
        onToggleOnline={handleToggleOnline}
      />

      {/* Stats Grid */}
      <StatsGrid
        stats={stats}
        t={t}
      />

      {/* Main UI container */}
      <div className="absolute inset-x-0 bottom-0 top-[calc(env(safe-area-inset-top,0px)+11.25rem)] z-20 overflow-y-auto">
        <div className="max-w-xl mx-auto p-4 sm:p-6 pb-[calc(var(--sab)+180px)]">

          {/* Restricted Access / Verification View */}
          {driverProfile && !driverProfile.documents?.verified ? (
            <VerificationPanel
              t={t}
              navigate={navigate}
            />
          ) : (
            <div className="space-y-4">
              {/* Style block for button textures */}
              <style>{`
                .btn-card-textured {
                  background-color: #ffffff;
                  background-image: 
                    url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.04'/%3E%3C/svg%3E");
                }

                .btn-active-ride-textured {
                  background-color: #16a34a; /* solid green-600 */
                  background-image: 
                    url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.055'/%3E%3C/svg%3E");
                }
              `}</style>

              {/* Top Navigation Options Group (Stacked on mobile, side-by-side on tablet) */}
              <div className="flex flex-col sm:flex-row gap-3 mb-2">
                <button
                  onClick={() => navigate('/scheduled-rides')}
                  className="w-full sm:flex-1 py-4 btn-card-textured text-zinc-700 rounded-xl font-black text-sm uppercase tracking-wider border border-zinc-350 shadow-[0_3px_8px_rgba(0,0,0,0.08)] flex items-center justify-center gap-2 hover:bg-zinc-50 active:scale-98 transition-all relative overflow-hidden"
                >
                  <Clock size={16} className="text-zinc-550" />
                  <span>{t.scheduledRides || 'Scheduled Rides'}</span>
                  {scheduledRides.length > 0 && (
                    <span className="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full shrink-0 ml-1">
                      {scheduledRides.length}
                    </span>
                  )}
                </button>

                {currentTrip && (
                  <button
                    onClick={() => navigate('/active-ride')}
                    className="w-full sm:flex-1 py-4 btn-active-ride-textured text-white rounded-xl font-black text-sm uppercase tracking-wider border border-green-700 shadow-[0_3px_8px_rgba(22,163,74,0.15)] flex items-center justify-center gap-2 hover:bg-green-700 active:scale-98 transition-all relative overflow-hidden"
                  >
                    <Car size={16} className="animate-pulse text-white" />
                    <span>Active Ride</span>
                    <span className="w-2 h-2 bg-white rounded-full shrink-0 animate-ping ml-1" />
                  </button>
                )}
              </div>

            </div>
          )}

        </div>
      </div>

      {/* Floating Status / Request Bar at the Bottom */}
      <div className="absolute bottom-[calc(var(--sab,0px)+1rem)] inset-x-4 z-30 max-w-xl mx-auto pointer-events-auto">
        <IncomingRequests
          availableRequests={availableRequests}
          currentTrip={currentTrip && ['accepted', 'arrived', 'in_progress'].includes(currentTrip.status) ? currentTrip : null}
          categories={categories}
          language={language}
          t={t}
          handleReject={handleReject}
          handleAccept={handleAccept}
        />
        <DefaultDashboard
          availableRequests={availableRequests}
          currentTrip={currentTrip && ['accepted', 'arrived', 'in_progress'].includes(currentTrip.status) ? currentTrip : null}
          isOnline={isOnline}
          t={t}
        />
      </div>

    </div>
  );
}
