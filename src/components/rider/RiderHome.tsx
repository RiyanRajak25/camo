import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Search, MapPin, Navigation, Clock, CreditCard, ChevronRight, ChevronLeft, User, Settings, LogOut, Car, Bell, ArrowUpDown, HelpCircle, ShieldAlert, Users, Phone, Smartphone, Loader2, Home, Star, History, Truck, X } from 'lucide-react';
import { motion, AnimatePresence, useMotionValue, useTransform } from 'motion/react';
import { useNavigate, useLocation } from 'react-router-dom';
import Map from '../shared/Map';
import Logo from '../shared/Logo';
import { NotificationsPanel } from '../shared/NotificationsPanel';
import { useAuth } from '../../contexts/AuthContext';
import { useCall } from '../../contexts/CallContext';
import { useVehicleCategories } from '../../contexts/VehicleCategoriesContext';
import { auth, db } from '../../firebase';
import { SmartSlider } from '../ui/smart-slider';
import { SearchingAnimation } from '../ui/searching-animation';
import { doc, updateDoc, collection, addDoc, onSnapshot, query, where, serverTimestamp, getDoc as getDocFromFirestore, getDocs, limit } from 'firebase/firestore';
import { useGeolocation } from '../../hooks/useGeolocation';
import { mapService } from '../../services/mapService';
import { sendPushNotification, sendRideRequestOverlay } from '../../services/notificationService';
import { getApiUrl, nativeFetch, getParticipantPhone } from '../../services/api';
import { Profile } from '../shared/Profile';
import { Wallet } from '../shared/Wallet';
import { handleFirestoreError, OperationType } from '../../utils/firestoreErrorHandler';
import { format, addHours, isAfter, isBefore, addDays, addMinutes } from 'date-fns';
import RideCompletionTicket from './RideCompletionTicket';
import { SuperUserPass } from './SuperUserPass';

const translations = {
  en: {
    rru_name: 'Rashtriya Raksha University',
    rru_address: 'Lavad, Dahegam, Gandhinagar, Gujarat 382305',
    gate1_name: 'RRU(Gate-1)',
    gate1_address: 'Main Entrance, RRU Campus',
    gate2_name: 'RRU(Gate-2)',
    gate2_address: 'Secondary Entrance, RRU Campus',
    dahegam_name: 'Dahegam Bus Stand',
    dahegam_address: 'Dahegam, Gandhinagar, Gujarat',
    search_pickup: 'Search for pickup...',
    search_destination: 'Search for destination...',
    searching_ride: 'Searching for your ride...',
    finding_driver: 'Finding the best driver for you',
    ride_active: 'Ride Active',
    otp: 'OTP',
    cancel: 'CANCEL',
    sos: 'SOS',
    trip_directions: 'Trip Directions',
    emergency_sos: 'Emergency SOS',
    sos_description: 'This will immediately alert the campus security team with your live location and ride details. Use only in emergencies.',
    trigger_sos: 'TRIGGER SOS NOW',
    got_it: 'GOT IT',
    no_locations: 'No locations found in Gujarat',
    type_to_search: 'Type to search locations',
    quick_selection: 'Quick Selection',
    current_location: 'Current Location',
    pickup_label: 'PICKUP',
    destination_label: 'DESTINATION',
    confirm_ride: 'CONFIRM RIDE',
    searching: 'SEARCHING',
    ride_details: 'RIDE DETAILS',
    driver_arriving: 'Driver is arriving',
    driver_arrived: 'Driver has arrived',
    ride_started: 'Ride in progress',
    ride_completed: 'Ride completed',
    ride_cancelled: 'Ride cancelled',
    where_to: 'Where to?',
    welcome_back: 'Welcome back,',
    request_ride: 'REQUEST RIDE',
    choose_ride: 'Choose Ride',
    finding_ride: 'Finding your ride...',
    cancel_request: 'CANCEL REQUEST',
    driver_coming: 'Driver is coming',
    en_route: 'En route to destination',
    history: 'History',
    support: 'Support',
    profile: 'Profile',
    settings: 'Settings',
    logout: 'Logout',
    your_trips: 'Your Trips',
    wallet: 'Wallet',
    sign_out: 'Sign Out',
    locating: 'Locating...',
    rider_profile: 'Rider Profile',
    auto_ricksaw: 'Auto Ricksaw',
    economy_cab: 'Economy Cab (4 seater)',
    premium_cab: 'Premium Cab (6 seater)',
    no_directions: 'No detailed directions',
    schedule_ride: 'Schedule Ride',
    select_time: 'Select Pickup Time',
    schedule_confirm: 'Schedule for',
    invalid_time: 'Please select a future time (up to 24h)',
    ride_scheduled: 'Ride Scheduled Successfully',
    view_scheduled: 'View Scheduled Rides',
    scheduled_info: 'Your ride has been successfully scheduled.',
    scheduled_for: 'Scheduled for',
    share_ride: 'Share Ride',
    available_seats: 'Available Seats',
    ride_sharing: 'Ride Sharing',
    join_ride: 'Join Ride',
    no_shared_rides: 'No shared rides available',
    joined_riders: 'Joined Riders',
    waiting_for_others: 'Waiting for others to join...',
    max_scheduled_rides: 'You can only have up to 3 scheduled rides at a time.',
    time_conflict: 'You already have a ride scheduled around this time. Please select a different time.',
    cannot_book_active_ride: 'You cannot book a new ride while you are in an active ride.'
  },
  hi: {
    rru_name: 'राष्ट्रीय रक्षा विश्वविद्यालय',
    rru_address: 'लवाड, दहेगाम, गांधीनगर, गुजरात 382305',
    gate1_name: 'आरआरयू (गेट-1)',
    gate1_address: 'मुख्य प्रवेश द्वार, आरआरयू कैंपस',
    gate2_name: 'आरआरयू (गेट-2)',
    gate2_address: 'द्वितीयक प्रवेश द्वार, आरआरयू कैंपस',
    dahegam_name: 'दहेगाम बस स्टैंड',
    dahegam_address: 'दहेगाम, गांधीनगर, गुजरात',
    search_pickup: 'पिकअप खोजें...',
    search_destination: 'गंतव्य खोजें...',
    searching_ride: 'आपकी सवारी की तलाश है...',
    finding_driver: 'आपके लिए सबसे अच्छा ड्राइवर ढूंढ रहे हैं',
    ride_active: 'सवारी सक्रिय है',
    joined_riders: 'शामिल हुए यात्री',
    waiting_for_others: 'दूसरों के शामिल होने की प्रतीक्षा कर रहे हैं...',
    otp: 'ओटीपी',
    cancel: 'रद्द करें',
    sos: 'एसओएस',
    trip_directions: 'यात्रा के निर्देश',
    emergency_sos: 'आपातकालीन एसओएस',
    sos_description: 'यह तुरंत आपके लाइव स्थान और सवारी विवरण के साथ परिसर सुरक्षा टीम को सचेत करेगा। केवल आपात स्थिति में उपयोग करें।',
    trigger_sos: 'अभी एसओएस ट्रिगर करें',
    got_it: 'समझ गया',
    no_locations: 'गुजरात में कोई स्थान नहीं मिला',
    type_to_search: 'स्थान खोजने के लिए टाइप करें',
    quick_selection: 'त्वरित चयन',
    current_location: 'वर्तमान स्थान',
    pickup_label: 'पिकअप',
    destination_label: 'गंतव्य',
    confirm_ride: 'सवारी की पुष्टि करें',
    searching: 'खोज रहे हैं',
    ride_details: 'सवारी विवरण',
    driver_arriving: 'ड्राइवर आ रहा है',
    driver_arrived: 'ड्राइवर पहुंच गया है',
    ride_started: 'सवारी प्रगति पर है',
    ride_completed: 'सवारी पूरी हुई',
    ride_cancelled: 'सवारी रद्द कर दी गई',
    where_to: 'कहाँ जाना है?',
    welcome_back: 'स्वागत है,',
    request_ride: 'सवारी का अनुरोध करें',
    choose_ride: 'सवारी चुनें',
    finding_ride: 'आपकी सवारी ढूंढ रहे हैं...',
    cancel_request: 'अनुरोध रद्द करें',
    driver_coming: 'ड्राइवर आ रहा है',
    en_route: 'गंतव्य के रास्ते में',
    history: 'इतिहास',
    support: 'सहायता',
    profile: 'प्रोफ़ाइल',
    settings: 'सेटिंग्स',
    logout: 'लॉगआउट',
    your_trips: 'आपकी यात्राएं',
    wallet: 'वॉलेट',
    sign_out: 'साइन आउट',
    locating: 'ढूंढ रहे हैं...',
    rider_profile: 'राइडर प्रोफ़ाइल',
    auto_ricksaw: 'ऑटो रिक्शा',
    economy_cab: 'इकोनॉमी कैब (4 सीटर)',
    premium_cab: 'प्रीमियम कैब (6 सीटर)',
    no_directions: 'कोई विस्तृत निर्देश नहीं',
    schedule_ride: 'सवारी शेड्यूल करें',
    select_time: 'पिकअप समय चुनें',
    schedule_confirm: 'के लिए शेड्यूल करें',
    invalid_time: 'कृपया भविष्य का समय चुनें (24 घंटे तक)',
    ride_scheduled: 'सवारी सफलतापूर्वक शेड्यूल की गई',
    view_scheduled: 'शेड्यूल की गई सवारी देखें',
    scheduled_info: 'आपकी सवारी सफलतापूर्वक शेड्यूल कर दी गई है।',
    scheduled_for: 'के लिए शेड्यूल किया गया',
    share_ride: 'सवारी साझा करें',
    available_seats: 'उपलब्ध सीटें',
    ride_sharing: 'सवारी साझा करना',
    join_ride: 'सवारी में शामिल हों',
    no_shared_rides: 'कोई साझा सवारी उपलब्ध नहीं है',
    max_scheduled_rides: 'आप एक समय में अधिकतम 3 सवारी शेड्यूल कर सकते हैं।',
    time_conflict: 'आपने इस समय के आस-पास पहले ही एक सवारी शेड्यूल कर रखी है। कृपया दूसरा समय चुनें।',
    cannot_book_active_ride: 'सक्रिय सवारी के दौरान आप नई सवारी बुक नहीं कर सकते।'
  },
  gu: {
    rru_name: 'રાષ્ટ્રીય રક્ષા યુનિવર્સિટી',
    rru_address: 'લવાડ, દહેગામ, ગાંધીનગર, ગુજરાત 382305',
    gate1_name: 'આરઆરયુ (ગેટ-1)',
    gate1_address: 'મુખ્ય પ્રવેશ દ્વાર, આરઆરયુ કેમ્પસ',
    gate2_name: 'આરઆરયુ (ગેટ-2)',
    gate2_address: 'ગૌણ પ્રવેશ દ્વાર, આરઆરયુ કેમ્પસ',
    dahegam_name: 'દહેગામ બસ સ્ટેન્ડ',
    dahegam_address: 'દહેગામ, ગાંધીનગર, ગુજરાત',
    search_pickup: 'પિકઅપ શોધો...',
    search_destination: 'ગંતવ્ય શોધો...',
    searching_ride: 'તમારી સવારી શોધી રહ્યા છીએ...',
    finding_driver: 'તમારા માટે શ્રેષ્ઠ ડ્રાઈવર શોધી રહ્યા છીએ',
    ride_active: 'સવારી સક્રિય છે',
    otp: 'ઓટીપી',
    cancel: 'રદ કરો',
    sos: 'એસઓએસ',
    trip_directions: 'મુસાફરીની દિશાઓ',
    emergency_sos: 'ઇમરજન્સી એસઓએસ',
    sos_description: 'આ તરત જ તમારા લાઇવ લોકેશન અને રાઇડ વિગતો સાથે કેમ્પસ સિક્યુરિટી ટીમને એલર્ટ કરશે. માત્ર કટોકટીમાં જ ઉપયોગ કરો.',
    trigger_sos: 'હમણાં એસઓએસ ટ્રિગર કરો',
    got_it: 'સમજાઈ ગયું',
    no_locations: 'ગુજરાતમાં કોઈ સ્થાનો મળ્યા નથી',
    type_to_search: 'સ્થાનો શોધવા માટે ટાઇપ કરો',
    quick_selection: 'ઝડપી પસંદગી',
    current_location: 'વર્તમાન સ્થાન',
    pickup_label: 'પિકઅપ',
    destination_label: 'ગંતવ્ય',
    confirm_ride: 'રાઇડ કન્ફર્મ કરો',
    searching: 'શોધી રહ્યા છીએ',
    ride_details: 'રાઇડ વિગતો',
    driver_arriving: 'ડ્રાઈવર આવી રહ્યો છે',
    driver_arrived: 'ડ્રાઈવર આવી ગયો છે',
    ride_started: 'સવારી ચાલુ છે',
    ride_completed: 'સવારી પૂર્ણ થઈ',
    ride_cancelled: 'સવારી રદ કરવામાં આવી',
    where_to: 'ક્યાં જવું છે?',
    welcome_back: 'સ્વાગત છે,',
    request_ride: 'રાઇડની વિનંતી કરો',
    choose_ride: 'રાઇડ પસંદ કરો',
    finding_ride: 'તમારી રાઇડ શોધી રહ્યા છીએ...',
    cancel_request: 'વિનંતી રદ કરો',
    driver_coming: 'ડ્રાઈવર આવી રહ્યો છે',
    en_route: 'ગંતવ્યના માર્ગ પર',
    history: 'ઇતિહાસ',
    support: 'સપોર્ટ',
    profile: 'પ્રોફાઇલ',
    settings: 'સેટિંગ્સ',
    logout: 'લોગઆઉટ',
    your_trips: 'તમારી ટ્રિપ્સ',
    wallet: 'વોલેટ',
    sign_out: 'સાઇન આઉટ',
    locating: 'શોધી રહ્યા છીએ...',
    rider_profile: 'રાઇડર પ્રોફાઇલ',
    auto_ricksaw: 'ઓટો રિક્ષા',
    economy_cab: 'ઇકોનોમી કેબ (4 સીટર)',
    premium_cab: 'પ્રીમિયમ કેબ (6 સીટર)',
    no_directions: 'કોઈ વિગતવાર દિશાઓ નથી',
    schedule_ride: 'સવારી શેડ્યૂલ કરો',
    select_time: 'પિકઅપ સમય પસંદ કરો',
    schedule_confirm: 'માટે શેડ્યૂલ કરો',
    invalid_time: 'કૃપા કરીને ભવિષ્યનો સમય પસંદ કરો (24 કલાક સુધી)',
    ride_scheduled: 'સવારી સફળતાપૂર્વક શેડ્યૂલ કરવામાં આવી',
    view_scheduled: 'શેડ્યૂલ કરેલી સવારી જુઓ',
    scheduled_info: 'તમારી સવારી સફળતાપૂર્વક શેડ્યૂલ કરવામાં આવી છે.',
    scheduled_for: 'માટે શેડ્યૂલ કરેલ',
    share_ride: 'સવારી શેર કરો',
    available_seats: 'ઉપલબ્ધ બેઠકો',
    ride_sharing: 'રાઇડ શેરિંગ',
    join_ride: 'સવારીમાં જોડાઓ',
    no_shared_rides: 'કોઈ શેર કરેલી સવારી ઉપલબ્ધ નથી',
    joined_riders: 'જોડાયેલા સવારો',
    waiting_for_others: 'અન્ય લોકો જોડાવાની રાહ જોઈ રહ્યા છે...',
    max_scheduled_rides: 'તમે એક સમયે વધુમાં વધુ 3 સવારી શેડ્યૂલ કરી શકો છો.',
    time_conflict: 'તમે આ સમયની આસપાસ પહેલેથી જ એક સવારી શેડ્યૂલ કરી છે. કૃપા કરીને અલગ સમય પસંદ કરો.',
    searching_driver_nearby: 'તમારા માટે શ્રેષ્ઠ ડ્રાઈવર શોધી રહ્યા છીએ...',
    cannot_book_active_ride: 'સક્રિય સવારી દરમિયાન તમે નવી સવારી બુક કરી શકતા નથી.'
  }
};

// SmartSlider and SearchingAnimation are now imported from src/components/ui/

const RIDE_TYPES = [
  { id: 'Economy', nameKey: 'CAB ECONOMY', price: 80, time: '3 min', iconId: 'economy', capacity: 4 },
  { id: 'Auto', nameKey: 'AUTO', price: 40, time: '2 min', iconId: 'auto', capacity: 3 },
  { id: 'Cab', nameKey: 'CAB (TAXI)', price: 120, time: '4 min', iconId: 'cab', capacity: 4 },
  { id: 'Premium', nameKey: 'CAB PREMIUM', price: 150, time: '5 min', iconId: 'premium', capacity: 6 },
];

const getRideIcon = (iconId: string, size: number = 54) => {
  // Use the high-fidelity generated 3D icons
  const adjustedSize = size * 1.6; // Slightly larger for premium 3D look
  const id = (iconId || '').toLowerCase();

  // Premium assets mapping
  const filterClasses = "object-contain drop-shadow-2xl select-none transition-all duration-300 transform active:scale-95";

  if (id.includes('economy')) return <img src="/icon_economy.png" alt="Economy" style={{ width: adjustedSize }} className={filterClasses} />;
  if (id.includes('premium')) return <img src="/icon_premium.png" alt="Premium" style={{ width: adjustedSize }} className={filterClasses} />;
  if (id.includes('auto')) return <img src="/icon_auto.png" alt="Auto" style={{ width: adjustedSize }} className={filterClasses} />;
  if (id.includes('cab') || id.includes('taxi') || id.includes('xl')) return <img src="/icon_cab.png" alt="Cab" style={{ width: adjustedSize }} className={filterClasses} />;

  // Fallback for URLs
  if (iconId && (iconId.startsWith('http') || iconId.startsWith('https') || iconId.startsWith('data:'))) {
    return <img src={iconId} alt="Vehicle" style={{ width: size, height: size }} className="object-contain drop-shadow-md" referrerPolicy="no-referrer" />;
  }

  return <img src="/icon_economy.png" alt="Car" style={{ width: adjustedSize }} className={filterClasses} />;
};

const renderVehicleDoodle = (id: string, isSelected: boolean) => {
  const normalizedId = id.toLowerCase();
  const strokeColor = isSelected ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.7)';
  const opacity = isSelected ? 0.75 : 0.55;

  return (
    <div className="absolute inset-0 w-full h-full pointer-events-none z-[2] select-none overflow-hidden">
      <svg 
        className="w-full h-full" 
        viewBox="0 0 100 68"
        fill="none" 
        stroke={strokeColor} 
        strokeWidth={1.8} 
        strokeLinecap="round" 
        opacity={opacity}
      >
        {normalizedId.includes('economy') && (
          <>
            {/* Style 1: Dashed Tech Stencil (Dashes & dots for high-efficiency eco theme) */}
            <path d="M 45,45 C 45,28 62,20 72,32 C 60,45 50,48 45,45 Z" strokeWidth="1.8" strokeDasharray="3,2" />
            <path d="M 45,45 L 72,32 M 54,40 L 58,35 M 62,37 L 66,31" strokeWidth="1.2" strokeDasharray="1.5,1.5" />
            <path d="M 52,18 L 54,20 L 52,22 L 50,20 Z" fill="none" strokeWidth="1.0" strokeDasharray="1,1" />
            <path d="M 74,44 L 76,46 L 74,48 L 72,46 Z" fill="none" strokeWidth="1.0" strokeDasharray="1,1" />
          </>
        )}
        {normalizedId.includes('auto') && (
          <>
            {/* Style 2: Rough Hand-Sketched Chalk (Overlapping double paths to look manual/drawn) */}
            <path d="M 42,48 L 52,26 L 62,48 L 72,26" strokeWidth="1.8" />
            <path d="M 42.8,48.5 L 52.8,26.5 L 62.8,48.5 L 72.8,26.5" strokeWidth="1.2" opacity="0.75" />
            <circle cx="42" cy="48" r="2.5" strokeWidth="1.5" />
            <circle cx="42.5" cy="48.5" r="2" opacity="0.6" strokeWidth="1.0" />
            <circle cx="72" cy="26" r="2.5" fill="white" strokeWidth="1.5" />
            <circle cx="72.5" cy="26.5" r="2.5" opacity="0.6" strokeWidth="1.0" />
            <circle cx="57" cy="37" r="6" strokeWidth="1.2" />
            <circle cx="57.5" cy="37.5" r="5.7" strokeWidth="0.8" opacity="0.7" />
          </>
        )}
        {(normalizedId.includes('cab') || normalizedId.includes('taxi')) && (
          <>
            {/* Style 3: Grid Blueprint Schematic (Axis lines, grid coordinates, precise ticks) */}
            <path d="M 40,20 H 72 M 40,26 H 72" strokeDasharray="4,4" strokeWidth="1.2" />
            <circle cx="56" cy="44" r="14" strokeWidth="1.8" />
            <path d="M 56,44 L 66,32" strokeWidth="2.2" />
            <circle cx="56" cy="44" r="2.5" fill="white" />
            {/* Graphic Coordinate Ticks */}
            <path d="M 42,44 H 45 M 70,44 H 67 M 56,30 V 33 M 56,58 V 55" strokeWidth="1.2" />
          </>
        )}
        {normalizedId.includes('premium') && (
          <>
            {/* Style 4: Sleek Futuristic Vector (Crisp nested geometries & stellar highlights) */}
            <path d="M 45,34 L 56,18 L 67,34 L 56,50 Z" strokeWidth="2.0" />
            <path d="M 48,34 L 56,22 L 64,34 L 56,46 Z" strokeWidth="1.2" opacity="0.85" />
            <path d="M 45,34 H 67" strokeWidth="1.2" />
            <path d="M 56,18 V 50" strokeWidth="1.0" strokeDasharray="2,2" />
            <path d="M 40,16 Q 40,19 42,19 Q 40,19 40,22 Q 40,19 38,19 Q 40,19 40,16 Z" strokeWidth="1.2" />
            <path d="M 72,42 Q 72,45 74,45 Q 72,45 72,48 Q 72,45 70,45 Q 72,45 72,42 Z" strokeWidth="1.2" />
          </>
        )}
      </svg>
    </div>
  );
};

const renderVerticalVehicleDoodle = (id: string, isSelected: boolean) => {
  const normalizedId = id.toLowerCase();
  const strokeColor = isSelected ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.7)';
  const opacity = isSelected ? 0.75 : 0.55;

  return (
    <div className="absolute inset-0 w-full h-full pointer-events-none z-[2] select-none overflow-hidden">
      <svg 
        className="w-full h-full" 
        viewBox="0 0 100 135"
        fill="none" 
        stroke={strokeColor} 
        strokeWidth={1.8} 
        strokeLinecap="round" 
        opacity={opacity}
      >
        {normalizedId.includes('economy') && (
          <>
            {/* Style 1: Dashed Tech Stencil */}
            <path d="M 30,85 C 30,55 70,40 70,85 C 70,110 30,110 30,85 Z" strokeWidth="1.8" strokeDasharray="3,2" />
            <path d="M 30,85 L 70,85 M 45,75 L 55,65 M 45,95 L 55,105" strokeWidth="1.2" strokeDasharray="1.5,1.5" />
          </>
        )}
        {normalizedId.includes('auto') && (
          <>
            {/* Style 2: Rough Hand-Sketched Chalk */}
            <path d="M 30,40 Q 50,75 70,40 T 50,110" strokeWidth="1.8" />
            <path d="M 31,40.5 Q 51,75.5 71,40.5 T 51,110.5" strokeWidth="1.2" opacity="0.75" />
            <circle cx="50" cy="75" r="8" strokeWidth="1.2" />
            <circle cx="50.5" cy="75.5" r="7.7" strokeWidth="0.8" opacity="0.7" />
          </>
        )}
        {(normalizedId.includes('cab') || normalizedId.includes('taxi')) && (
          <>
            {/* Style 3: Grid Blueprint Schematic */}
            <circle cx="50" cy="80" r="16" strokeWidth="1.8" />
            <path d="M 50,80 L 62,68" strokeWidth="2.2" />
            <circle cx="50" cy="80" r="2.5" fill="white" />
            <path d="M 34,80 H 37 M 66,80 H 63 M 50,64 V 67 M 50,96 V 93" strokeWidth="1.2" />
          </>
        )}
        {normalizedId.includes('premium') && (
          <>
            {/* Style 4: Sleek Futuristic Vector */}
            <path d="M 30,80 L 50,55 L 70,80 L 50,105 Z" strokeWidth="2.0" />
            <path d="M 34,80 L 50,59 L 66,80 L 50,101 Z" strokeWidth="1.2" opacity="0.85" />
            <path d="M 30,80 H 70" strokeWidth="1.2" />
            <path d="M 50,55 V 105" strokeWidth="1.0" strokeDasharray="2,2" />
          </>
        )}
      </svg>
    </div>
  );
};

const LOCATIONS = {
  RRU: { nameKey: 'rru_name', lat: 23.15457840755294, lng: 72.88497367116464, addressKey: 'rru_address' },
  GATE1: { nameKey: 'gate1_name', lat: 23.156126049358633, lng: 72.88457494201678, addressKey: 'gate1_address' },
  GATE2: { nameKey: 'gate2_name', lat: 23.15204555996699, lng: 72.88004845953762, addressKey: 'gate2_address' },
  DAHEGAM: { nameKey: 'dahegam_name', lat: 23.171146183399507, lng: 72.82061449572994, addressKey: 'dahegam_address' }
};

const SearchingOverlay = ({ onCancel, t, timeLeft, children }: { onCancel: () => void; t: any; timeLeft?: number; children?: React.ReactNode }) => {
  const [isCancelled, setIsCancelled] = useState(false);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleCancelClick = () => {
    setIsCancelled(true);
    setTimeout(() => {
      onCancel();
    }, 1000);
  };

  return (
    <motion.div
      key="searching"
      initial={{ y: '100%', opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: '100%', opacity: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 32, opacity: { duration: 0.3 } }}
      className="fixed left-0 right-0 bottom-0 z-[100] pointer-events-auto overflow-hidden"
      style={{
        borderRadius: '28px 28px 0 0',
        paddingTop: '5px',
        paddingLeft: '5px',
        paddingRight: '5px',
        boxShadow: '0 -8px 24px rgba(0, 0, 0, 0.4)',
        transform: 'translateZ(0)',
        willChange: 'transform, opacity',
      }}
    >
      {/* Animated green border moving around card edges */}
      <div className="absolute inset-0 z-0 rounded-t-[28px] overflow-hidden pointer-events-none">
        <div
          className="absolute inset-[-200%] animate-[spin_3.5s_linear_infinite]"
          style={{
            background: 'conic-gradient(from 0deg, transparent 65%, #22c55e 88%, transparent 100%)',
          }}
        />
      </div>

      {/* Solid Inner Core */}
      <div
        className="relative z-10 w-full h-full flex flex-col items-center"
        style={{
          backgroundColor: '#0A0A0A',
          borderRadius: '23px 23px 0 0',
          padding: '24px 24px env(safe-area-inset-bottom, 24px)',
        }}
      >
        <div className="flex justify-center mb-6 w-full">
          <div style={{ width: 36, height: 4, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.12)' }} />
        </div>

        {/* Optimized Searching Animation */}
        <div className="mb-6">
          <SearchingAnimation size={160} />
        </div>

        {/* "Finding your ride..." text */}
        <div className="flex flex-col items-center justify-center mt-2 mb-8">
          <div className="font-sora font-semibold text-[22px] tracking-[-0.02em] flex gap-1">
            <span style={{ color: '#F0FFF4' }}>{t.finding_ride ? t.finding_ride.split(' ')[0] : 'Finding'}</span>
            <span style={{ color: '#4ADE80' }}>{t.finding_ride ? t.finding_ride.split(' ').slice(1).join(' ') : 'your ride...'}</span>
          </div>
          {timeLeft !== undefined && (
            <div className="mt-4 px-4 py-2 bg-zinc-800 rounded-full border border-zinc-700 flex items-center justify-center space-x-2">
              <Clock size={16} className="text-emerald-400" />
              <span className="text-emerald-400 font-mono font-medium">{formatTime(timeLeft)}</span>
            </div>
          )}
        </div>

        {children && (
          <div className="w-full mb-5">
            {children}
          </div>
        )}

        {/* Redesigned Slide-to-Cancel using SmartSlider pattern */}
        <SmartSlider
          theme="red"
          label={t.cancel_request || 'SLIDE TO CANCEL RIDE'}
          successText="RIDE CANCELLED"
          onConfirm={handleCancelClick}
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-white">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          }
        />
      </div>
    </motion.div>
  );
};

// CinematicScramble replaced with a simple inline fade for mobile perf
function CinematicScramble({ text, className = '', style }: { text: string; className?: string; style?: React.CSSProperties }) {
  return (
    <p
      className={className}
      style={{
        ...style,
        animation: 'simpleFadeIn 0.5s ease-out forwards',
      }}
    >
      {text}
    </p>
  );
}

export default function RiderHome() {
  const { profile, user } = useAuth();
  const { initiateCall } = useCall();
  const lang = (profile?.language as 'en' | 'hi' | 'gu') || 'en';
  const t = translations[lang];
  const isSubscribed = !!(profile?.subscriptionExpiry && new Date(profile.subscriptionExpiry).getTime() > Date.now());

  const navigate = useNavigate();
  const locationRouter = useLocation();

  useEffect(() => {
    if (locationRouter.state?.destination || locationRouter.state?.pickup) {
      if (locationRouter.state?.pickup) {
        setPickup(locationRouter.state.pickup);
        if (locationRouter.state?.pickupCoords) {
          setPickupCoords(locationRouter.state.pickupCoords);
        }
      }
      if (locationRouter.state?.destination) {
        setDestination(locationRouter.state.destination);
        if (locationRouter.state?.destinationCoords) {
          setDestinationCoords(locationRouter.state.destinationCoords);
        }
      }
      if (locationRouter.state?.intent === 'select_ride') {
        setStep('selecting');
      }
      navigate('.', { replace: true, state: {} });
    }
  }, [locationRouter.state, navigate]);

  // Safety redirect if role changed to driver
  useEffect(() => {
    if (profile?.role === 'driver') {
      navigate('/', { replace: true });
    }
  }, [profile?.role, navigate]);

  const { location, path, loading: locationLoading } = useGeolocation();
  const [step, setStep] = useState<'home' | 'searching' | 'selecting' | 'ride' | 'scheduled_success' | 'confirm_map'>('home');
  const [searchTimeLeft, setSearchTimeLeft] = useState(600);
  const pendingRideIdRef = useRef<string | null>(null);
  const [pickup, setPickup] = useState(t[LOCATIONS.RRU.nameKey]);
  const [destination, setDestination] = useState(t[LOCATIONS.DAHEGAM.nameKey]);
  const [pickupCoords, setPickupCoords] = useState<{ lat: number, lng: number }>({ lat: LOCATIONS.RRU.lat, lng: LOCATIONS.RRU.lng });
  const [destinationCoords, setDestinationCoords] = useState<{ lat: number, lng: number }>({ lat: LOCATIONS.DAHEGAM.lat, lng: LOCATIONS.DAHEGAM.lng });
  const [focusCoords, setFocusCoords] = useState<{ lat: number, lng: number } | null>(null);
  const [selectedRide, setSelectedRide] = useState(RIDE_TYPES[0]);
  const [showBooking, setShowBooking] = useState(false);
  const [isPanelCollapsed, setIsPanelCollapsed] = useState(false);
  const [currentRideId, setCurrentRideId] = useState<string | null>(null);
  const [activeRide, setActiveRide] = useState<any>(null);
  const [driverLocation, setDriverLocation] = useState<{ lat: number, lng: number } | null>(null);
  const [driverPath, setDriverPath] = useState<Array<{ lat: number, lng: number }>>([]);
  const [predefinedPath, setPredefinedPath] = useState<Array<{ lat: number, lng: number }>>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [searchingFor, setSearchingFor] = useState<'pickup' | 'destination' | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [distanceInfo, setDistanceInfo] = useState<{ distance: string, duration: string } | null>(null);
  const [isScheduling, setIsScheduling] = useState(false);
  const [isShared, setIsShared] = useState(false);
  const [availableSeats, setAvailableSeats] = useState(1);

  const [scheduledDate, setScheduledDate] = useState<Date | null>(null);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [eta, setEta] = useState<number | null>(null);
  const [routeSteps, setRouteSteps] = useState<any[]>([]);
  const [showDirections, setShowDirections] = useState(false);
  const [onlineDrivers, setOnlineDrivers] = useState<any[]>([]);
  const [rideTypes, setRideTypes] = useState<any[]>(RIDE_TYPES);
  const [myScheduledRides, setMyScheduledRides] = useState<any[]>([]);

  const [isSOSModalOpen, setIsSOSModalOpen] = useState(false);
  const [showBookingWarningModal, setShowBookingWarningModal] = useState(false);
  const [isSOSLoading, setIsSOSLoading] = useState(false);
  const [sosError, setSosError] = useState<string | null>(null);
  const [sosSuccess, setSosSuccess] = useState(false);
  const [joinedRiderProfiles, setJoinedRiderProfiles] = useState<any[]>([]);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showTicket, setShowTicket] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [showPremiumPromo, setShowPremiumPromo] = useState(true);
  const [feedbackRating, setFeedbackRating] = useState(0);
  // Track which rider's phone button is loading in the shared-ride panel
  const [phoneLoadingRiderId, setPhoneLoadingRiderId] = useState<string | null>(null);

  /**
   * Securely fetch a co-rider's phone via server-side verification, then open
   * the native dialer. The number is never persisted — in memory only.
   */
  const callPhoneSecurely = useCallback(async (
    riderId: string,
    rideId: string,
    targetName: string
  ) => {
    if (phoneLoadingRiderId) return;
    setPhoneLoadingRiderId(riderId);
    try {
      if (!user) throw new Error('Not authenticated');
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
  }, [phoneLoadingRiderId, user]);

  // Auto-clamp seats if vehicle changes
  useEffect(() => {
    if (selectedRide?.capacity) {
      const maxSeats = selectedRide.capacity - 1;
      if (availableSeats > maxSeats) {
        setAvailableSeats(Math.max(1, maxSeats));
      }
    }
  }, [selectedRide, availableSeats]);
  const [feedbackText, setFeedbackText] = useState('');
  const [completedRideInfo, setCompletedRideInfo] = useState<any>(null);
  // Hide bottom nav when bottom sheets or search are open
  useEffect(() => {
    if (showBooking || searchingFor || step !== 'home') {
      document.body.classList.add('hide-bottom-nav');
    } else {
      document.body.classList.remove('hide-bottom-nav');
    }

    return () => {
      document.body.classList.remove('hide-bottom-nav');
    };
  }, [showBooking, searchingFor, step]);

  const [pricingConfig, setPricingConfig] = useState<any>(null);
  const [globalFees, setGlobalFees] = useState<any>(null);

  // Fetch pricing config and global fees (one-time fetch to save real-time listener quota)
  useEffect(() => {
    const loadPricing = async () => {
      try {
        const docSnap = await getDocFromFirestore(doc(db, 'system', 'pricing'));
        if (docSnap.exists()) {
          setPricingConfig(docSnap.data());
        }
      } catch (err) {
        console.warn('[RiderHome] system/pricing fetch error (non-fatal):', err);
      }

      try {
        const docSnap = await getDocFromFirestore(doc(db, 'appConfig', 'pricing'));
        if (docSnap.exists()) {
          setGlobalFees(docSnap.data());
        }
      } catch (err) {
        console.warn('[RiderHome] appConfig/pricing fetch error (non-fatal):', err);
      }
    };

    loadPricing();
  }, []);

  // Listen for unread notifications
  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', user.uid),
      where('read', '==', false),
      limit(50)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const now = Date.now();
      const activeNotifs = snapshot.docs.filter(doc => {
        const data = doc.data();
        if (data.status === 'archived') return false;
        if (data.data?.rideCompletedAt) {
          const completedTime = new Date(data.data.rideCompletedAt).getTime();
          if (now - completedTime > 10 * 60 * 1000) {
            return false;
          }
        }
        return true;
      });
      setUnreadCount(activeNotifs.length);
    });
    return () => unsubscribe();
  }, [user]);

  // Fetch rider's scheduled rides
  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'rides'),
      where('riderId', '==', user.uid),
      where('status', 'in', ['scheduled', 'scheduled_accepted']),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const rides = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      rides.sort((a: any, b: any) => new Date(a.scheduledAt || 0).getTime() - new Date(b.scheduledAt || 0).getTime());
      setMyScheduledRides(rides);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'rides');
    });

    return () => unsubscribe();
  }, [user]);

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

  const handleTriggerSOS = async () => {
    if (!profile || !activeRide || !currentRideId) return;

    if (activeRide.sosCount && activeRide.sosCount >= 2) {
      alert("SOS limit reached. You can only request SOS 2 times per ride.");
      setIsSOSModalOpen(false);
      return;
    }

    setIsSOSLoading(true);
    try {
      // Increment SOS count in the ride document
      await updateDoc(doc(db, 'rides', currentRideId), {
        sosCount: (activeRide.sosCount || 0) + 1
      });

      await addDoc(collection(db, 'support_tickets'), {
        userId: profile.uid,
        userEmail: profile.email,
        userPhone: profile.phone || profile.phoneNumber || 'N/A',
        type: 'sos',
        priority: 'critical',
        subject: 'EMERGENCY SOS TRIGGERED',
        description: `Rider triggered SOS (Phone: ${profile.phone || profile.phoneNumber || 'N/A'}) during active ride. Ride ID: ${currentRideId}. Driver ID: ${activeRide.driverId || 'N/A'}. Location: Lat ${location?.lat || pickupCoords.lat}, Lng ${location?.lng || pickupCoords.lng}`,
        status: 'open',
        rideId: currentRideId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        location: location || pickupCoords
      });
      // Also send a push notification to admin topic if configured
      await sendPushNotification('admin_sos', 'EMERGENCY SOS', `SOS Triggered by ${profile.displayName || 'Rider'} (${profile.phone || profile.phoneNumber || 'No phone'})!`);

      // Trigger Twilio Call
      try {
        const idToken = await user.getIdToken();
        const sosUrl = getApiUrl('/api/sos-call');
        console.log("Triggering SOS call via:", sosUrl);

        const response = await nativeFetch(sosUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${idToken}`
          },
          body: JSON.stringify({
            userId: profile.uid,
            userName: profile.displayName,
            userPhone: profile.phone || profile.phoneNumber,
            location: location || pickupCoords,
            rideId: currentRideId
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
          console.error("Failed to trigger Twilio call:", errorData);
          setSosError(`SOS recorded. Phone call failed: ${(errorData as any).error || response.statusText}`);
        } else {
          console.log("Twilio SOS call triggered successfully.");
          setSosSuccess(true);
          setTimeout(() => {
            setIsSOSModalOpen(false);
            setSosSuccess(false);
            setSosError(null);
          }, 3000);
        }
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

  // Handle search suggestions
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (searchQuery.length > 2) {
        const results = await mapService.autosuggest(searchQuery);
        setSuggestions(results);
      } else {
        setSuggestions([]);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSelectSuggestion = (suggestion: any) => {
    if (!suggestion || !suggestion.center || suggestion.center.length < 2) {
      console.warn("Invalid suggestion selected:", suggestion);
      return;
    }
    const coords = { lat: suggestion.center[1], lng: suggestion.center[0] };
    if (searchingFor === 'pickup') {
      setPickup(suggestion.placeName);
      setPickupCoords(coords);
      setFocusCoords(coords);
    } else {
      setDestination(suggestion.placeName);
      setDestinationCoords(coords);
      setFocusCoords(coords);
    }
    setSearchingFor(null);
    setSearchQuery('');
    setSuggestions([]);
  };

  // Sync pickupCoords with GPS when pickup is set to "Current Location"
  useEffect(() => {
    if (location && (pickup === 'Current Location' || pickup === t?.current_location)) {
      setPickupCoords({ lat: location.lat, lng: location.lng });
    }
  }, [location, pickup, t]);


  const defaultCenter = LOCATIONS.RRU;
  const mapCenter = focusCoords || (step === 'confirm_map' ? destinationCoords : (location || defaultCenter));

  // Reset focus coordinates when step changes or when booking panel is closed
  useEffect(() => {
    setFocusCoords(null);
  }, [step]);

  useEffect(() => {
    if (!showBooking) {
      setFocusCoords(null);
    }
  }, [showBooking]);

  // Plan route automatically when pickup or destination changes
  useEffect(() => {
    const planRoute = async () => {
      try {
        const routeData = await mapService.getRoute(pickupCoords, destinationCoords);
        if (routeData) {
          setPredefinedPath(routeData.coordinates);
          setRouteSteps(routeData.steps || []);
          setDistanceInfo({
            distance: (routeData.distance / 1000).toFixed(1) + ' km',
            duration: Math.round(routeData.duration / 60) + ' min'
          });
        }
      } catch (error) {
        console.error("Error planning route:", error);
      }
    };

    planRoute();
  }, [pickupCoords, destinationCoords]);

  // Fetch online drivers via periodic polling to save quota (replaces read-heavy onSnapshot listener)
  useEffect(() => {
    if (step !== 'home' && step !== 'selecting') {
      setOnlineDrivers([]);
      return;
    }

    let isMounted = true;
    let intervalId: any = null;

    const fetchOnlineDrivers = async () => {
      if (document.hidden) return; // Pause polling if app is in background

      try {
        const q = query(
          collection(db, 'users'),
          where('role', '==', 'driver'),
          where('isActive', '==', true)
        );
        const snapshot = await getDocs(q);
        if (!isMounted) return;

        const drivers = snapshot.docs
          .map(doc => ({
            id: doc.id,
            ...doc.data()
          }))
          .filter((d: any) => {
            if (!d.lastActive) return true;
            const lastActive = d.lastActive.toDate ? d.lastActive.toDate() : new Date(d.lastActive);
            return Math.abs(new Date().getTime() - lastActive.getTime()) < 900000;
          });

        console.log('[RiderHome] Online drivers polled:', drivers.length);
        setOnlineDrivers(drivers);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, 'users');
      }
    };

    // Initial fetch
    fetchOnlineDrivers();

    // Set up polling interval (every 60 seconds)
    intervalId = setInterval(fetchOnlineDrivers, 60000);

    // Pause/Resume polling on visibility changes
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchOnlineDrivers();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isMounted = false;
      if (intervalId) clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [step]);

  // Use shared vehicle categories context (single listener for entire app)
  const { categories: sharedCategories } = useVehicleCategories();
  useEffect(() => {
    const fetchedCategories = sharedCategories.filter(cat => cat.isActive);

    if (fetchedCategories.length > 0) {
      // Map Firestore categories to the format used in the UI
      const mappedTypes = fetchedCategories.map(cat => {
        const name = (cat.name || '').toUpperCase();
        let iconId = 'economy';

        // Improved matching priority
        if (name.includes('ECONOMY')) iconId = 'economy';
        else if (name.includes('PREMIUM')) iconId = 'premium';
        else if (name.includes('AUTO')) iconId = 'auto';
        else if (name.includes('XL') || name.includes('CAB') || name.includes('TAXI')) iconId = 'cab';
        else iconId = 'economy';

        return {
          id: cat.id,
          name: name,
          nameKey: name,
          baseFare: cat.baseFare || 0,
          perKmRate: cat.perKmRate || 0,
          capacity: (cat as any).capacity || 4,
          iconId: iconId,
          price: cat.baseFare || 0,
          time: 'Calculating...'
        };
      });
      setRideTypes(mappedTypes);

      // Update selected ride if it's not set or if it was the default RIDE_TYPES[0]
      setSelectedRide(prev => {
        if (!prev || RIDE_TYPES.some(rt => rt.id === prev.id)) {
          return mappedTypes[0];
        }
        return prev;
      });
    }
  }, [sharedCategories]);

  // Update prices when distanceInfo, rideTypes, or pricing changes
  useEffect(() => {
    if (!distanceInfo || rideTypes.length === 0) return;

    const distanceKm = parseFloat(distanceInfo.distance.replace(/[^\d.]/g, '')) || 0;

    const calculatePriceForType = (type: any) => {
      const baseFare = type.baseFare || 0;
      const perKmRate = type.perKmRate || 0;
      let calculatedPrice = Math.round(baseFare + (perKmRate * distanceKm));
      let isFixedRoute = false;

      if (pricingConfig && pricingConfig.fixedRoutes) {
        const matchingRoute = pricingConfig.fixedRoutes.find((r: any) => {
          const pickupStr = typeof pickup === 'string' ? pickup : '';
          const destStr = typeof destination === 'string' ? destination : '';
          const originMatch = (pickupStr && r.origin) ? pickupStr.toLowerCase().includes(r.origin.toLowerCase()) : false;
          const destMatch = (destStr && r.destination) ? destStr.toLowerCase().includes(r.destination.toLowerCase()) : false;
          const catMatch = !r.vehicleCategoryId || r.vehicleCategoryId === type.id;
          return originMatch && destMatch && catMatch;
        });

        if (matchingRoute) {
          calculatedPrice = matchingRoute.price;
          isFixedRoute = true;
        }
      }

      if (pricingConfig?.demandMultiplier && !isFixedRoute) {
        calculatedPrice = Math.round(calculatedPrice * pricingConfig.demandMultiplier);
      }

      // Apply subscription discount if active
      const isSubscribed = profile?.subscriptionExpiry && new Date(profile.subscriptionExpiry).getTime() > Date.now();
      if (isSubscribed && globalFees?.subscriptionDiscount) {
        calculatedPrice = Math.max(10, calculatedPrice - globalFees.subscriptionDiscount); // Don't let it go below ₹10
      }

      return calculatedPrice;
    };

    setRideTypes(prev => prev.map(type => {
      const calculatedPrice = calculatePriceForType(type);
      const estimatedTime = Math.round(2 + (distanceKm * 2)) + ' min';

      return {
        ...type,
        price: calculatedPrice,
        time: estimatedTime
      };
    }));

    // Also update the selectedRide price
    setSelectedRide(prev => {
      if (!prev) return prev;
      const matchingType = rideTypes.find(t => t.id === prev.id);
      if (matchingType) {
        const calculatedPrice = calculatePriceForType(matchingType);
        const estimatedTime = Math.round(2 + (distanceKm * 2)) + ' min';
        return { ...prev, price: calculatedPrice, time: estimatedTime };
      }
      return prev;
    });
  }, [distanceInfo, pricingConfig, globalFees, pickup, destination, profile]);

  const swapLocations = () => {
    const oldPickup = pickup;
    const oldPickupCoords = pickupCoords;
    setPickup(destination);
    setPickupCoords(destinationCoords);
    setDestination(oldPickup);
    setDestinationCoords(oldPickupCoords);
    setFocusCoords(oldPickupCoords);
  };

  // Recover active ride on mount & detect ride completion when the ride doc exits the active query
  // Check for active ride on mount/auth load (replaces permanent query onSnapshot)
  useEffect(() => {
    if (!user) return;

    const checkActiveRide = async () => {
      const q = query(
        collection(db, 'rides'),
        where('riderId', '==', user.uid),
        where('status', 'in', ['searching', 'accepted', 'arrived', 'in_progress'])
      );
      try {
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
          const rideDoc = snapshot.docs[0];
          const ride = { id: rideDoc.id, ...rideDoc.data() } as any;
          setCurrentRideId(ride.id);
          setActiveRide(ride);
          if (ride.status === 'searching') {
            setStep('searching');
          } else {
            setStep('home');
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, 'rides');
      }
    };

    checkActiveRide();
  }, [user]);

  // ── Rate Limiting Helper ──
  const checkRateLimit = () => {
    const now = Date.now();
    const historyJson = localStorage.getItem('ride_request_history');
    let history: number[] = historyJson ? JSON.parse(historyJson) : [];
    
    // Keep only requests from the last 60 seconds
    history = history.filter((time: number) => now - time < 60000);
    
    if (history.length >= 3) {
      alert((t as any).rate_limit || "You are generating requests too quickly. Please wait a minute before requesting another ride.");
      return false;
    }
    
    history.push(now);
    localStorage.setItem('ride_request_history', JSON.stringify(history));
    return true;
  };

  const processRazorpayPayment = async (amount: number, description: string): Promise<string> => {
    return new Promise(async (resolve, reject) => {
      try {
        const orderRes = await fetch(`${import.meta.env.VITE_API_URL || 'https://campusmobility.live'}/api/payment/create-order`, {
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
              const verifyRes = await fetch(`${import.meta.env.VITE_API_URL || 'https://campusmobility.live'}/api/payment/verify`, {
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

  const handlePreRequest = async () => {
    if (!user) {
      console.error("User not authenticated");
      return;
    }

    // Block if rider is already in an active ride
    if (activeRide && ['accepted', 'arrived', 'in_progress'].includes(activeRide.status)) {
      alert(t.cannot_book_active_ride || "You cannot book a new ride while you are in an active ride.");
      return;
    }

    // Block if user has pending cancellation dues
    if (profile?.hasPendingDues) {
      const payDues = window.confirm(
        `You have pending cancellation dues of ₹${profile.pendingDueAmount || 0}. You must clear them before booking a new ride. Pay now?`
      );
      if (payDues) {
        try {
          const token = await user.getIdToken();
          const duesRes = await fetch(`${import.meta.env.VITE_API_URL || 'https://campusmobility.live'}/api/payment/pay-dues`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          });
          const duesData: any = await duesRes.json();
          if (duesData.orderId) {
            await processRazorpayPayment(duesData.amount, 'Clear Cancellation Dues');
          }
        } catch (err: any) {
          alert(err.message || 'Payment failed. Please try again.');
        }
      }
      return;
    }
    if (!location) {
      if (locationLoading) {
        console.warn("Location still loading, using pickup coords as fallback");
      } else {
        console.error("Location not available, using pickup coords as fallback");
      }
    }
    
    if (!selectedRide || !pickupCoords || !destinationCoords) {
      alert("Please ensure pickup, destination and ride type are selected.");
      return;
    }

    if (!checkRateLimit()) return;

    executeRideRequest(0, null);
  };

  const executeRideRequest = async (securityDeposit: number, paymentId: string | null) => {
    console.log("Requesting ride...", { pickup, destination, selectedRide, securityDeposit, paymentId });

    setStep('searching');

    try {
      // ── Step 1: Find online drivers whose vehicleType matches the selected category ──
      const onlineDriverUids = onlineDrivers.map(d => d.id);

      let matchingDriverIds: string[] = [];

      if (onlineDriverUids.length > 0) {
        const chunks: string[][] = [];
        for (let i = 0; i < onlineDriverUids.length; i += 10) {
          chunks.push(onlineDriverUids.slice(i, i + 10));
        }

        const driverSnaps = await Promise.all(
          chunks.map(chunk =>
            getDocs(
              query(
                collection(db, 'drivers'),
                where('__name__', 'in', chunk),
                where('vehicleType', '==', selectedRide.id)
              )
            )
          )
        );

        matchingDriverIds = driverSnaps.flatMap(snap => snap.docs.map(d => d.id));
        console.log(`[Dispatch] ${matchingDriverIds.length}/${onlineDriverUids.length} online drivers match vehicleType "${selectedRide.id}"`);
      }

      // ── Step 2: Create the ride with vehicleCategory field for driver-side filtering ──
      const isSubscribed = profile?.subscriptionExpiry && new Date(profile.subscriptionExpiry).getTime() > Date.now();
      const rideData: Record<string, any> = {
        riderId: user?.uid,
        riderName: profile?.displayName || 'Rider',
        riderPhone: profile?.phone || profile?.phoneNumber || '',
        status: 'searching',
        pickup: {
          address: pickup,
          lat: pickupCoords.lat,
          lng: pickupCoords.lng
        },
        dropoff: {
          address: destination,
          lat: destinationCoords.lat,
          lng: destinationCoords.lng
        },
        fare: selectedRide.price,
        rideType: selectedRide.id,        // category document ID
        vehicleCategory: selectedRide.id, // explicit field for driver-side Firestore query
        distance: distanceInfo?.distance || '5.2 km',
        duration: distanceInfo?.duration || '15 min',
        createdAt: serverTimestamp(),
        scheduledAt: null,
        isShared: isShared,
        availableSeats: isShared ? availableSeats : 0,
        joinedRiders: isShared ? [] : null,
        paymentStatus: securityDeposit > 0 ? 'deposit_paid' : 'pending',
        paymentMethod: 'wallet',
        depositAmount: securityDeposit,
        subscriptionDiscount: (isSubscribed && globalFees?.subscriptionDiscount && selectedRide?.iconId !== 'auto') ? globalFees.subscriptionDiscount : 0,
        platformFee: Math.round(selectedRide.price * ((globalFees?.platformFeePercent || 5) / 100)),
      };

      // Only include optional fields if they have real values (Firestore rejects `undefined`)
      if (profile?.rideOTP) {
        rideData.rideOTP = profile.rideOTP;
      }
      if (paymentId) {
        rideData.depositPaymentId = paymentId;
      }
      if (matchingDriverIds.length > 0) {
        rideData.candidateDrivers = matchingDriverIds;
      }

      console.log("[Ride Create] Submitting ride data:", JSON.stringify(rideData, null, 2));
      const docRef = await addDoc(collection(db, 'rides'), rideData);
      pendingRideIdRef.current = docRef.id;
      setCurrentRideId(docRef.id);
      console.log("Ride request created with ID:", docRef.id);

      // ── Step 3: Notify only the matching drivers ──
      const driversToNotify = matchingDriverIds.length > 0
        ? matchingDriverIds
        : []; // Don't blast all drivers if none match — let them pick it up via Firestore

      if (driversToNotify.length > 0) {
        console.log(`Notifying ${driversToNotify.length} category-matched drivers...`);
        driversToNotify.forEach(driverId => {
          sendPushNotification(
            driverId,
            'New Ride Request',
            `New ${(selectedRide as any).name || selectedRide.id} request from ${profile?.displayName || 'Rider'}`,
            { rideId: docRef.id }
          ).catch(err => console.error(`Error notifying driver ${driverId}:`, err));

          sendRideRequestOverlay({
            driverUserId: driverId,
            rideId: docRef.id,
            pickup: rideData.pickup.address,
            dropoff: rideData.dropoff.address,
            fare: rideData.fare,
            rideType: (selectedRide as any).name || selectedRide.id,
            distance: rideData.distance,
          }).catch(err => console.warn(`[Overlay FCM] Could not send to driver ${driverId}:`, err));
        });
      } else {
        console.log(`No online drivers with vehicleType "${selectedRide.id}" found. Ride is open for any matching driver to pick up.`);
      }
    } catch (error: any) {
      console.error("[Ride Create] FAILED:", error?.code, error?.message, error);
      handleFirestoreError(error, OperationType.WRITE, 'rides');
      setStep('selecting');
    }
  };

  const handleScheduleConfirm = async () => {
    if (!user) {
      console.error("User not authenticated");
      return;
    }
    
    if (myScheduledRides.length >= 3) {
      alert(t.max_scheduled_rides || 'You can only have up to 3 scheduled rides at a time.');
      return;
    }

    if (!location) {
      console.error("Location services unavailable, using pickup coords as fallback");
    }
    if (!scheduledDate) {
      console.error("Please select a date and time");
      return;
    }

    // Check for time conflicts (within 60 minutes of another scheduled ride)
    const hasTimeConflict = myScheduledRides.some(ride => {
      if (!ride.scheduledAt) return false;
      const existingDate = new Date(ride.scheduledAt);
      const diffInMinutes = Math.abs(existingDate.getTime() - scheduledDate.getTime()) / (1000 * 60);
      return diffInMinutes < 60; // 60 minutes buffer
    });

    if (hasTimeConflict) {
      alert(t.time_conflict || 'You already have a ride scheduled around this time. Please select a different time.');
      return;
    }

    const now = new Date();
    const maxTime = addDays(now, 1);
    
    // Minimum buffer: 30 minutes from now
    const minTime = new Date(now.getTime() + 30 * 60000);

    if (scheduledDate < minTime) {
      alert(t.invalid_time || 'Scheduled ride time must be at least 30 minutes from now.');
      return;
    }

    if (isAfter(scheduledDate, maxTime)) {
      alert(t.invalid_time || 'You can only schedule a ride up to 24 hours in advance.');
      return;
    }

    if (!checkRateLimit()) return;

    console.log("Scheduling ride...", { pickup, destination, scheduledDate });

    try {
      // ── Step 1: Find online drivers whose vehicleType matches the selected category ──
      const onlineDriverUids = onlineDrivers.map(d => d.id);
      let matchingDriverIds: string[] = [];

      if (onlineDriverUids.length > 0) {
        const chunks: string[][] = [];
        for (let i = 0; i < onlineDriverUids.length; i += 10) {
          chunks.push(onlineDriverUids.slice(i, i + 10));
        }

        const driverSnaps = await Promise.all(
          chunks.map(chunk =>
            getDocs(
              query(
                collection(db, 'drivers'),
                where('__name__', 'in', chunk),
                where('vehicleType', '==', selectedRide.id)
              )
            )
          )
        );

        matchingDriverIds = driverSnaps.flatMap(snap => snap.docs.map(d => d.id));
        console.log(`[Dispatch] ${matchingDriverIds.length}/${onlineDriverUids.length} online drivers match vehicleType "${selectedRide.id}" for scheduled ride`);
      }

      const rideData: Record<string, any> = {
        riderId: user.uid,
        riderName: profile?.displayName || 'Rider',
        status: 'scheduled',
        pickup: {
          address: pickup,
          lat: pickupCoords.lat,
          lng: pickupCoords.lng
        },
        dropoff: {
          address: destination,
          lat: destinationCoords.lat,
          lng: destinationCoords.lng
        },
        fare: selectedRide.price,
        rideType: selectedRide.id,
        vehicleCategory: selectedRide.id,
        riderPhone: profile?.phone || profile?.phoneNumber || '',
        distance: distanceInfo?.distance || '5.2 km',
        duration: distanceInfo?.duration || '15 min',
        createdAt: serverTimestamp(),
        scheduledAt: scheduledDate.toISOString(),
        isShared: isShared,
        availableSeats: isShared ? availableSeats : 0,
        joinedRiders: isShared ? [] : null,
        paymentStatus: 'pending',
        paymentMethod: 'wallet',
      };

      // Only include optional fields if they have real values (Firestore rejects `undefined`)
      if (profile?.rideOTP) {
        rideData.rideOTP = profile.rideOTP;
      }
      if (matchingDriverIds.length > 0) {
        rideData.candidateDrivers = matchingDriverIds;
      }

      const docRef = await addDoc(collection(db, 'rides'), rideData);
      console.log("Scheduled ride created with ID:", docRef.id);

      // ── Step 2: Notify only the matching drivers ──
      if (matchingDriverIds.length > 0) {
        console.log(`Notifying ${matchingDriverIds.length} category-matched drivers for scheduled ride...`);
        const schedLabel = scheduledDate.toLocaleString('en-US', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' });
        const overlayRideType = `Scheduled Ride • ${schedLabel}`;

        matchingDriverIds.forEach(driverId => {
          sendPushNotification(
            driverId,
            'New Scheduled Ride Request',
            `New scheduled request from ${profile?.displayName || 'Rider'} for ${schedLabel}`,
            { rideId: docRef.id }
          ).catch(err => console.error(`Error notifying driver ${driverId}:`, err));

          sendRideRequestOverlay({
            driverUserId: driverId,
            rideId: docRef.id,
            pickup: rideData.pickup.address,
            dropoff: rideData.dropoff.address,
            fare: rideData.fare,
            rideType: overlayRideType,
            distance: rideData.distance,
          }).catch(err => console.warn(`[Overlay FCM] Could not send to driver ${driverId}:`, err));
        });
      } else {
        console.log(`No online drivers with vehicleType "${selectedRide.id}" found. Scheduled ride is open for any matching driver.`);
      }

      setShowTimePicker(false);
      setIsScheduling(true);
      setStep('scheduled_success');
    } catch (error) {
      console.error("Error scheduling ride:", error);
      handleFirestoreError(error as any, OperationType.WRITE, 'rides');
    }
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
        paymentStatus: 'cash_pending',
        paymentMethod: 'cash'
      });
      setCompletedRideInfo(prev => prev ? { ...prev, paymentStatus: 'cash_pending', paymentMethod: 'cash' } : null);
      alert('Please wait for driver to confirm cash receipt.');
    } catch (e) {
      console.error(e);
      alert('Error initiating cash payment.');
    }
  };

  const handleCancelRide = async (autoCancel: boolean = false) => {
    if (activeRide?.status === 'in_progress') return;

    const effectiveRideId = currentRideId || pendingRideIdRef.current;

    // During searching, if we still don't have a rideId, just reset local state
    if (!effectiveRideId && step === 'searching') {
      setStep('home');
      setCurrentRideId(null);
      setActiveRide(null);
      pendingRideIdRef.current = null;
      return;
    }

    if (!effectiveRideId) return;

    if (!autoCancel) {
      if (activeRide && (activeRide.status === 'scheduled' || activeRide.status === 'scheduled_accepted') && activeRide.scheduledAt) {
        const scheduledTime = new Date(activeRide.scheduledAt).getTime();
        const currentTime = new Date().getTime();
        const diffMinutes = (scheduledTime - currentTime) / (1000 * 60);
        
        if (diffMinutes < 25 && diffMinutes > 0) {
          alert((t as any).cannot_cancel_25_min || 'Scheduled rides cannot be cancelled within 25 minutes of the scheduled time.');
          return;
        }
      }

      // Warn about cancellation fee if driver already accepted/arrived
      const willHaveFee = activeRide?.status === 'accepted' || activeRide?.status === 'arrived';
      const confirmMsg = willHaveFee
        ? 'A cancellation fee will be charged because a driver has already been assigned. Are you sure you want to cancel?'
        : (t as any).cancel_confirmation || 'Are you sure you want to cancel this ride?';
      const isConfirmed = window.confirm(confirmMsg);
      if (!isConfirmed) return;
    }

    try {
      // Cancel directly via Firestore — no server endpoint needed
      await updateDoc(doc(db, 'rides', effectiveRideId), {
        status: 'cancelled',
        cancelledAt: serverTimestamp(),
        cancelledBy: 'rider',
      });

      // If there's an active driver, notify via push and reset their status
      if (activeRide?.driverId) {
        sendPushNotification(
          activeRide.driverId,
          'Ride Cancelled',
          'The rider has cancelled the ride.'
        ).catch(() => {});
        updateDoc(doc(db, 'drivers', activeRide.driverId), {
          status: 'online'
        }).catch(() => { });
      }

      setStep('home');
      setCurrentRideId(null);
      setActiveRide(null);
      setDriverLocation(null);
      setDriverPath([]);
      setEta(null);
      pendingRideIdRef.current = null;
    } catch (error) {
      console.error('Cancel ride error:', error);
      handleFirestoreError(error, OperationType.WRITE, `rides/${effectiveRideId}`);
      // Always reset UI even on error so user is never stuck
      setStep('home');
      setCurrentRideId(null);
      setActiveRide(null);
      pendingRideIdRef.current = null;
    }
  };

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (step === 'searching') {
      interval = setInterval(() => {
        setSearchTimeLeft((prev) => prev - 1);
      }, 1000);
    } else {
      setSearchTimeLeft(600);
    }
    return () => clearInterval(interval);
  }, [step]);

  useEffect(() => {
    if (step === 'searching' && searchTimeLeft <= 0) {
      if (currentRideId) {
        handleCancelRide(true);
      } else {
        setStep('home');
      }
    }
  }, [searchTimeLeft, step, currentRideId]);

  useEffect(() => {
    if (!currentRideId) return;

    // includeMetadataChanges lets us detect when Android serves stale cached data
    const unsubscribe = onSnapshot(
      doc(db, 'rides', currentRideId),
      { includeMetadataChanges: true },
      (docSnap) => {
        // On Android, skip cache-only snapshots to avoid acting on stale data
        if (docSnap.metadata.fromCache) return;

        if (docSnap.exists()) {
          const data = docSnap.data();
          setActiveRide({ ...data, id: docSnap.id });

          if (['accepted', 'arrived', 'in_progress'].includes(data.status)) {
            if (step === 'searching') {
              navigate('/active-trip');
            } else {
              setStep('home');
            }
          } else if (data.status === 'completed') {
            setCompletedRideInfo({ ...data, id: docSnap.id });
            setShowTicket(true);
            setShowFeedback(false);
            setFeedbackRating(0);
            setFeedbackText('');
            setStep('home');
            setCurrentRideId(null);
            setActiveRide(null);
            setDriverLocation(null);
            setDriverPath([]);
            setEta(null);

            // Archive rider's notifications related to this ride for future audit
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
            setStep('home');
            setCurrentRideId(null);
            setActiveRide(null);
            setDriverLocation(null);
            setDriverPath([]);
            setEta(null);
          }
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `rides/${currentRideId}`);
      }
    );

    return () => unsubscribe();
  }, [currentRideId]);

  // Listen for payment status changes on the completed ride (e.g. driver confirms cash)
  useEffect(() => {
    if (!completedRideInfo?.id || !showTicket) return;
    // Don't listen if already paid
    if (completedRideInfo.paymentStatus === 'paid') return;

    const unsubscribe = onSnapshot(doc(db, 'rides', completedRideInfo.id), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        // Update completedRideInfo with latest data so the ticket UI reacts
        setCompletedRideInfo((prev: any) => prev ? { ...prev, ...data, id: docSnap.id } : null);
      }
    });

    return () => unsubscribe();
  }, [completedRideInfo?.id, completedRideInfo?.paymentStatus, showTicket]);

  // Separate effect for tracking driver location when ride is active
  useEffect(() => {
    if (!activeRide?.driverId || activeRide?.status !== 'accepted') {
      setDriverLocation(null);
      return;
    }

    const unsubDriver = onSnapshot(doc(db, 'users', activeRide.driverId), async (userSnap) => {
      if (userSnap.exists()) {
        const userData = userSnap.data();
        if (userData.currentLocation?.lat && userData.currentLocation?.lng) {
          const newLoc = { lat: userData.currentLocation.lat, lng: userData.currentLocation.lng };
          setDriverLocation(newLoc);

          // Update ETA and driver path from Map
          const targetLoc = activeRide.status === 'in_progress'
            ? (activeRide.destination?.lat ? { lat: activeRide.destination.lat, lng: activeRide.destination.lng } : null)
            : (activeRide.pickup?.lat ? { lat: activeRide.pickup.lat, lng: activeRide.pickup.lng } : null);

          if (targetLoc) {
            // Get ETA
            const newEta = await mapService.getETA(newLoc, targetLoc);
            if (newEta !== null) setEta(newEta);

            // Get path from driver to target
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

  const isRideActive = activeRide && ['accepted', 'arrived', 'in_progress'].includes(activeRide.status);
  const showMap = step === 'searching' || step === 'selecting' || step === 'confirm_map' || (step === 'home' && showBooking);

  return (
    <div className="h-[100dvh] w-full bg-black overflow-hidden relative font-sans">
      {/* Global CSS Style block for premium carbon texturing */}
      <style>{`
        .premium-mesh-card {
          background-color: #1b1c21 !important;
        }

        .premium-mesh-card-selected {
          background: linear-gradient(135deg, rgba(34, 197, 94, 0.15) 0%, #23252c 100%) !important;
        }

        .choose-ride-card {
          background-color: #121212 !important;
          background-image: none !important;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5) !important;
        }

        .choose-ride-card-selected {
          background: linear-gradient(135deg, rgba(34, 197, 94, 0.15) 0%, #121212 100%) !important;
          background-image: none !important;
          box-shadow: 0 10px 24px -2px rgba(0, 0, 0, 0.75), 0 4px 10px -2px rgba(0, 0, 0, 0.40) !important;
        }

        .scrollbar-none::-webkit-scrollbar {
          display: none !important;
        }
        .scrollbar-none {
          -ms-overflow-style: none !important;
          scrollbar-width: none !important;
        }
      `}</style>

      {/* Shared SVGs removed */}
      {/* Map Background */}
      <div className="absolute inset-0 z-0">
        {showMap ? (
          <Map
            center={mapCenter}
            zoom={focusCoords ? 18 : 15}
            onMarkerClick={(m) => console.log('Marker clicked:', m)}
            markers={[
              ...(location?.lat && location?.lng ? [{ id: 'user-loc', lat: location.lat, lng: location.lng, type: 'user' as const, title: 'You' }] : []),
              ...(driverLocation?.lat && driverLocation?.lng ? [{ id: 'driver-active', lat: driverLocation.lat, lng: driverLocation.lng, type: 'driver' as const, title: activeRide?.driverName || 'Driver' }] : []),
              // Show online drivers when not on a trip or searching
              ...(!isRideActive ? onlineDrivers
                .filter(d => d.currentLocation?.lat && d.currentLocation?.lng)
                .map(d => ({
                  id: `driver-${d.id}`,
                  lat: d.currentLocation.lat,
                  lng: d.currentLocation.lng,
                  type: 'driver' as const,
                  title: d.displayName || 'Driver'
                })) : []),
              ...(predefinedPath.length > 0 && predefinedPath[0]?.lat && predefinedPath[predefinedPath.length - 1]?.lat ? [
                { id: 'pickup', lat: predefinedPath[0].lat, lng: predefinedPath[0].lng, type: 'pickup' as const, title: 'Pickup' },
                { id: 'dropoff', lat: predefinedPath[predefinedPath.length - 1].lat, lng: predefinedPath[predefinedPath.length - 1].lng, type: 'dropoff' as const, title: 'Dropoff' }
              ] : [])
            ]}
            path={(step !== 'home' && step !== 'confirm_map') && predefinedPath.length > 0 ? predefinedPath : []}
            driverPath={driverPath}
          />
        ) : (
          <div className="w-full h-full bg-zinc-950 relative overflow-hidden">
            <div className="absolute inset-0 bg-zinc-950" />
          </div>
        )}
      </div>

      {/* Top Bar - only show on non-home or when booking */}
      {(step !== 'home' || showBooking) && (
        <div className="absolute left-4 right-4 z-20 flex items-center gap-3 pointer-events-none" style={{ top: 'calc(var(--sat,env(safe-area-inset-top,0px)) + 1.5rem)' }}>
          <button
            onClick={() => {
              setShowBooking(true);
            }}
            className="flex-1 bg-zinc-900 rounded-full flex items-center gap-3 px-5 py-3.5 border border-zinc-800 pointer-events-auto hover:border-zinc-700 transition-colors"
          >
            <Search size={18} className="text-zinc-500 shrink-0" />
            <span className="text-sm font-bold text-zinc-400 truncate">{t.where_to}</span>
          </button>

          <div className="flex items-center gap-2 pointer-events-auto">
            {locationLoading && (
              <div className="bg-zinc-900 px-3 py-2 rounded-full flex items-center gap-2 border border-zinc-800">
                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-50">{t.locating}</span>
              </div>
            )}
            <button
              onClick={() => setIsNotificationsOpen(true)}
              className="w-12 h-12 bg-zinc-900 rounded-full flex items-center justify-center hover:bg-zinc-800 transition-colors border border-zinc-800 relative"
            >
              <Bell size={20} className="text-zinc-50" />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 w-4 h-4 bg-emerald-500 text-black text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-zinc-900">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Global Background Graphic Layer for Home Step */}
      {step === 'home' && !showBooking && (
        <div className="absolute top-[40%] bottom-0 left-0 right-0 pointer-events-none z-[5]">
          <div
            className="absolute inset-0 w-full h-full brightness-100 contrast-100 invert opacity-[0.4] mix-blend-screen"
            style={{
              backgroundImage: 'url(/bg_pattern.png)',
              backgroundSize: 'cover',
              backgroundPosition: 'center top',
              backgroundRepeat: 'no-repeat',
              maskImage: 'linear-gradient(to bottom, transparent 0%, black 50%, black 100%)',
              WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 50%, black 100%)'
            }}
          />
        </div>
      )}

      {/* Personalized Home Screen */}
      {step === 'home' && !showBooking && (
        <div
          className="absolute inset-0 z-10 flex flex-col overflow-y-auto no-scrollbar"
          style={{ paddingBottom: 'calc(6rem + env(safe-area-inset-bottom, 20px))' }}
        >

          {/* Greeting + Username */}
          <div className="px-5 pt-[calc(var(--sat,env(safe-area-inset-top,0px))+2.5rem)] pb-4 flex items-start justify-between">
            <div className="flex-1">
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
                className="text-zinc-400/90 text-sm font-semibold mb-1"
              >
                {new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening'}
              </motion.p>
              <motion.h1
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.3 }}
                className="text-[32px] font-black text-white tracking-tight"
              >
                <span>Hi, </span>
                {isSubscribed ? (
                  <span className="bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-400 inline-flex items-start">
                    {profile?.displayName || 'Rider'}
                    <span className="text-[10px] uppercase font-black text-purple-400 ml-1 mt-1 bg-purple-500/10 px-1.5 py-0.5 rounded-md border border-purple-500/20">Pro</span>
                  </span>
                ) : (
                  <span>{profile?.displayName || 'Rider'}</span>
                )}
              </motion.h1>
            </div>
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, delay: 0.3, ease: [0.25, 0.46, 0.45, 0.94] }}
              onClick={() => setIsNotificationsOpen(true)}
              className="w-12 h-12 bg-[#161616] rounded-full flex items-center justify-center relative mt-1 hover:bg-[#1f1f1f] transition-colors"
            >
              <Bell size={18} className="text-zinc-300" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-emerald-500 text-black text-[9px] font-bold rounded-full flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </motion.button>
          </div>

          {/* Search Bar - Primary Entry Point */}
          <div className="px-5 pt-4 pb-2">
            <motion.button
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] }}
              onClick={() => setShowBooking(true)}
              className="w-full bg-[#161616] flex items-center gap-4 px-5 py-[18px] transition-all active:scale-[0.98] rounded-[20px] border border-transparent"
            >
              <Search size={20} className="text-[#22C55E] shrink-0" />
              <span className="text-[11px] font-black uppercase tracking-[0.1em] text-zinc-400">Where to?</span>
              <ChevronRight size={16} className="text-zinc-600 ml-auto" />
            </motion.button>
          </div>



          {/* Services Section */}
          <div className="px-5 mt-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.35, delay: 0.35 }}
              className="flex items-baseline justify-between mb-5 px-1"
            >
              <h2 className="text-[17px] font-bold text-[#fafafa]">Choose your ride</h2>
              <p className="text-[11px] text-zinc-500 font-medium tracking-wide">Available near you</p>
            </motion.div>
            <div className="flex items-center gap-[12px] overflow-x-auto scrollbar-none pt-3 pb-3 -mx-5 px-5 snap-x">
              {rideTypes.map((type, index) => {
                const isSelected = selectedRide?.id === type.id;
                return (
                  <motion.div
                    key={type.id}
                    initial={{ opacity: 0, y: 14, scale: 1 }}
                    animate={{ 
                      opacity: 1, 
                      y: 0,
                      scale: isSelected ? 1.05 : 1
                    }}
                    transition={{ duration: 0.4, delay: 0.4 + index * 0.07, ease: [0.25, 0.46, 0.45, 0.94] }}
                    whileTap={{ scale: 0.96 }}
                    className={`relative z-10 w-[94px] flex-shrink-0 snap-start flex flex-col items-center justify-between py-[18px] px-2 h-[142px] rounded-2xl pointer-events-auto overflow-hidden cursor-pointer border ${
                      isSelected ? 'choose-ride-card-selected' : 'choose-ride-card border-white/5'
                    }`}
                    style={{
                      border: isSelected ? '1.5px solid rgba(34, 197, 94, 0.6)' : '1px solid rgba(255, 255, 255, 0.08)',
                      boxShadow: isSelected ? '0 0 12px rgba(34, 197, 94, 0.25)' : 'none'
                    }}
                    onClick={() => setSelectedRide(type)}
                  >

                    {/* Hand-drawn vehicle doodle in card background */}
                    {renderVerticalVehicleDoodle(type.id, isSelected)}

                    <div className="relative z-10 flex flex-col items-center justify-center flex-1 w-full scale-125">
                      {getRideIcon(type.iconId, 36)}
                    </div>

                    <div className="relative z-10 text-center w-full mt-2">
                      <p className="text-[9px] font-black leading-tight text-white/95 uppercase tracking-[0.05em] line-clamp-2 px-0.5">
                        {type.name}
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Active Trip Tracking Card */}
          {activeRide && ['accepted', 'arrived', 'in_progress'].includes(activeRide.status) && (
            <div className="px-5 py-2 mt-4 relative z-20">
              <motion.button
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.3 }}
                onClick={() => navigate('/active-trip')}
                className="w-full bg-[#121212] flex items-center gap-4 px-5 py-4 rounded-[20px] active:scale-[0.98] transition-all text-left relative overflow-hidden shadow-[0_15px_30px_rgba(0,0,0,0.9)]"
              >
                <div 
                  className="absolute inset-0 pointer-events-none mix-blend-overlay opacity-[0.05]"
                  style={{
                    backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`
                  }}
                />

                <div className="w-10 h-10 rounded-xl bg-zinc-900/50 flex items-center justify-center shrink-0 relative z-10">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#22c55e] opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#22c55e]"></span>
                  </span>
                </div>
                <div className="flex-1 min-w-0 relative z-10">
                  <p className="text-[9px] text-[#22c55e] font-bold uppercase tracking-[0.15em] mb-0.5">Active Ride</p>
                  <p className="text-sm font-black text-zinc-250 truncate">
                    {activeRide.status === 'accepted' ? 'Driver is coming' : activeRide.status === 'arrived' ? 'Driver has arrived' : 'Trip in progress'}
                  </p>
                </div>
                <div className="flex items-center gap-1 group/btn bg-[#1e1e22] text-[#22c55e] text-[9px] font-black uppercase tracking-[0.15em] px-4 py-2.5 rounded-xl border border-white/[0.04] hover:border-white/[0.12] active:scale-[0.97] transition-all shrink-0 relative z-10 shadow-md">
                  <span>Track</span>
                  <ChevronRight size={10} className="text-[#22c55e] stroke-[3.5] transition-transform group-hover/btn:translate-x-0.5" />
                </div>
              </motion.button>
            </div>
          )}

          {/* Scheduled Rides Banner */}
          {myScheduledRides.length > 0 && (() => {
            const sRide = myScheduledRides[0];
            const isAccepted = sRide.status === 'scheduled_accepted';
            return (
              <motion.div
                key={isAccepted ? 'sched-accepted' : 'sched-pending'}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.25 }}
                className="px-5 mt-4 mb-2 relative z-20"
              >
                {isAccepted ? (
                  /* ── Driver Assigned Card ── */
                  <div className="rounded-2xl overflow-hidden shadow-[0_15px_30px_rgba(0,0,0,0.9)] relative bg-[#121212]">
                    <div 
                      className="absolute inset-0 pointer-events-none mix-blend-overlay opacity-[0.05]"
                      style={{
                        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`
                      }}
                    />

                    {/* Header strip */}
                    <div className="flex items-center gap-2 px-4 pt-3 pb-2 relative z-10">
                      <div className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                      <p className="text-[9px] text-amber-400 font-bold uppercase tracking-widest">Driver Assigned · Scheduled Ride</p>
                    </div>

                    {/* Ride time + destination */}
                    <div className="flex items-center gap-3 px-4 pt-3 pb-2 relative z-10">
                      <div className="w-9 h-9 bg-zinc-900/50 rounded-xl flex items-center justify-center shrink-0">
                        <Clock className="text-amber-400" size={16} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[9px] text-amber-400 font-bold uppercase tracking-widest">Scheduled for</p>
                        <p className="text-sm font-bold text-zinc-200 truncate">{sRide.dropoff?.address || 'Destination'}</p>
                        <p className="text-[11px] text-zinc-400">{sRide.scheduledAt ? format(new Date(sRide.scheduledAt), 'PPp') : ''}</p>
                      </div>
                    </div>

                    {/* Driver info + call buttons */}
                    <div className="flex items-center gap-3 px-4 pt-2 pb-4 mt-1 relative z-10">
                      {/* Avatar */}
                      <div className="w-11 h-11 rounded-xl overflow-hidden border border-zinc-750 shrink-0">
                        <img
                          src={sRide.driverPhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${sRide.driverId}`}
                          alt={sRide.driverName || 'Driver'}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      {/* Name */}
                      <div className="flex-1 min-w-0">
                        <p className="text-[9px] text-zinc-500 font-bold uppercase tracking-widest">Your Driver</p>
                        <p className="text-sm font-black text-zinc-200 truncate">{sRide.driverName || 'Driver'}</p>
                        {sRide.vehicleNo && (
                          <p className="text-[11px] text-zinc-400 font-mono">{sRide.vehicleNo}</p>
                        )}
                      </div>

                      {/* Dual call buttons */}
                      <div className="flex gap-2 shrink-0">
                        <button
                          id="scheduled-ride-inapp-call-btn"
                          onClick={() => {
                            if (sRide.id && sRide.driverId) {
                              initiateCall(sRide.id, sRide.driverId, sRide.driverName || 'Driver');
                            }
                          }}
                          className="w-10 h-10 bg-zinc-800 text-zinc-300 rounded-xl flex items-center justify-center hover:bg-zinc-700 active:scale-95 transition-all border border-zinc-750 pointer-events-auto"
                          title="In-app voice call"
                        >
                          <Phone size={17} />
                        </button>

                        <button
                          id="scheduled-ride-phone-call-btn"
                          onClick={() => {
                            if (sRide.id && sRide.driverId) {
                              callPhoneSecurely(sRide.driverId, sRide.id, sRide.driverName || 'Driver');
                            }
                          }}
                          disabled={phoneLoadingRiderId === sRide.driverId}
                          className="w-10 h-10 bg-zinc-800 text-zinc-300 rounded-xl flex items-center justify-center hover:bg-zinc-700 active:scale-95 transition-all border border-zinc-750 pointer-events-auto disabled:opacity-50"
                          title="Call driver's phone"
                        >
                          {phoneLoadingRiderId === sRide.driverId
                            ? <span className="w-4 h-4 border-2 border-zinc-400/50 border-t-zinc-400 rounded-full animate-spin" />
                            : <Smartphone size={17} />
                          }
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* ── Pending (no driver yet) Banner ── */
                  <div className="rounded-2xl p-4 flex items-center justify-between shadow-[0_15px_30px_rgba(0,0,0,0.9)] relative overflow-hidden bg-[#121212]">
                    <div 
                      className="absolute inset-0 pointer-events-none mix-blend-overlay opacity-[0.05]"
                      style={{
                        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`
                      }}
                    />
                    
                    <div className="flex items-center gap-3 relative z-10">
                      <div className="w-10 h-10 bg-zinc-900/50 rounded-xl flex items-center justify-center">
                        <Clock className="text-amber-400" size={18} />
                      </div>
                      <div>
                        <p className="text-[9px] text-amber-400 font-bold uppercase tracking-widest">{t.scheduled_for || 'Upcoming Ride'}</p>
                        <p className="text-sm font-bold text-zinc-200 truncate max-w-[160px]">{sRide.dropoff?.address || 'Destination'}</p>
                        <p className="text-[11px] text-zinc-400 mt-0.5">{sRide.scheduledAt ? format(new Date(sRide.scheduledAt), 'PPp') : ''}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => navigate('/history')}
                      className="flex items-center gap-1 group/btn bg-[#1e1e22] text-amber-400 text-[9px] font-black uppercase tracking-[0.15em] px-4 py-2.5 rounded-xl border border-white/[0.04] hover:border-white/[0.12] active:scale-[0.97] transition-all shrink-0 relative z-10 shadow-md"
                    >
                      <span>{t.view_scheduled ? t.view_scheduled.split(' ')[0] : 'View'}</span>
                      <ChevronRight size={10} className="text-amber-400 stroke-[3.5] transition-transform group-hover/btn:translate-x-0.5" />
                    </button>
                  </div>
                )}
              </motion.div>
            );
          })()}

          {/* Premium Promotion Banner */}
          {showPremiumPromo && (
            <div className="px-3.5 py-2 mt-4 relative z-20">
              <SuperUserPass
                onClose={(e) => {
                  e.stopPropagation();
                  setShowPremiumPromo(false);
                }}
                onClick={() => navigate('/subscription')}
              />
            </div>
          )}

          {/* Bottom Graphic */}
          <div className="relative flex flex-col items-center justify-center w-full h-[220px] pointer-events-none select-none mt-auto">
            <h1 className="relative z-10 text-6xl sm:text-7xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-white to-transparent opacity-90 pb-8">
              #GoToRRU
            </h1>
          </div>

        </div>
      )}

      {/* Main UI Overlay */}
      <div className="absolute inset-x-0 bottom-0 z-20 pointer-events-none">
        <div className="max-w-xl mx-auto p-4 sm:p-6 pb-[calc(var(--sab)+16px)]">

          <AnimatePresence mode="wait">
            {step === 'home' && showBooking && (
              <motion.div
                key="home"
                initial={{ y: "100%", opacity: 0 }}
                animate={{ y: isPanelCollapsed ? "calc(100% - 130px)" : 0, opacity: 1 }}
                exit={{ y: "100%", opacity: 0 }}
                transition={{ type: "spring", bounce: 0, duration: 0.4 }}
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0, bottom: 0.8 }}
                onDragEnd={(e, { offset, velocity }) => {
                  if (offset.y > 40 || velocity.y > 400) {
                    setIsPanelCollapsed(true);
                  } else if (offset.y < -40 || velocity.y < -400) {
                    setIsPanelCollapsed(false);
                  }
                }}
                className="fixed bottom-0 left-0 right-0 z-[110] flex flex-col h-auto max-h-[92vh] w-[100vw] pointer-events-auto p-6 pt-10 pb-[calc(env(safe-area-inset-bottom,20px)+20px)] space-y-6 overflow-y-auto"
                style={{
                  borderRadius: '16px 16px 0 0',
                  boxShadow: '0 -4px 30px rgba(0, 0, 0, 0.4)',
                  backgroundColor: '#0B0E0C',
                }}
              >

                {/* Drag handle */}
                <div
                  className="absolute top-0 left-0 w-full h-12 flex justify-center items-center cursor-grab active:cursor-grabbing z-50"
                  onClick={() => setIsPanelCollapsed(!isPanelCollapsed)}
                >
                  <div className="w-12 h-[5px] bg-zinc-600 rounded-full" />
                </div>
                <div className="flex items-center gap-4 mb-2">
                  <button
                    onClick={() => setShowBooking(false)}
                    className="w-10 h-10 shrink-0 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <div className="space-y-1">
                    <p className="text-[10px] text-[#22c55e] font-black uppercase tracking-[0.2em]">{t.welcome_back}</p>
                    <h2 className="text-2xl font-black tracking-tight font-display text-white line-clamp-1 flex items-start gap-1">
                      <span>Hi, </span>
                      {isSubscribed ? (
                        <span className="bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-400 inline-flex items-start">
                          {profile?.displayName || 'Rider'}
                          <span className="text-[10px] uppercase font-black text-purple-400 ml-1 mt-1.5 bg-purple-500/10 px-1 py-0.5 rounded border border-purple-500/20 leading-none">Pro</span>
                        </span>
                      ) : (
                        <span>{profile?.displayName || 'Rider'}</span>
                      )}
                    </h2>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-black tracking-tight font-display uppercase tracking-widest text-zinc-400">{t.where_to}</h2>
                  <button
                    onClick={swapLocations}
                    className="w-10 h-10 bg-white/5 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors"
                  >
                    <ArrowUpDown size={18} className="text-[#22c55e]" />
                  </button>
                </div>

                <div className="premium-mesh-card rounded-2xl p-4 border border-white/10 space-y-3 relative overflow-hidden">
                  {/* SVG background textures and doodles removed */}

                  {/* Vertical connecting line */}
                  <div className="absolute left-[20px] top-[24px] bottom-[24px] w-0.5 bg-zinc-800 pointer-events-none z-10" />
                  
                  {/* Pickup Row */}
                  <div className="flex items-center gap-3 relative z-10">
                    <div className="w-2 h-2 rounded-full bg-[#22c55e] shrink-0 relative z-20" />
                    <button
                      onClick={() => {
                        setSearchingFor('pickup');
                        setSearchQuery(pickup === 'Current Location' ? '' : pickup);
                      }}
                      className="flex-1 text-left min-w-0"
                    >
                      <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest leading-normal">{t.pickup_label}</p>
                      <p className="text-sm font-bold text-zinc-200 truncate leading-normal">{pickup}</p>
                    </button>
                  </div>
                  
                  {/* Divider line */}
                  <div className="h-px bg-white/5 ml-5" />
                  
                  {/* Destination Row */}
                  <div className="flex items-center gap-3 relative z-10">
                    <div className="w-2 h-2 rounded-full bg-red-500 shrink-0 relative z-20" />
                    <button
                      onClick={() => {
                        setSearchingFor('destination');
                        setSearchQuery(destination);
                      }}
                      className="flex-1 text-left min-w-0"
                    >
                      <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest leading-normal">{t.destination_label}</p>
                      <p className="text-sm font-bold text-white truncate leading-normal">{destination}</p>
                    </button>
                  </div>
                </div>

                <div className="flex overflow-x-auto gap-3 -mx-6 px-6 pb-2 hide-scrollbar snap-x">
                  {[LOCATIONS.GATE1, LOCATIONS.GATE2, LOCATIONS.DAHEGAM].map((loc) => (
                    <button
                      key={loc.nameKey}
                      onClick={() => {
                        const coords = { lat: loc.lat, lng: loc.lng };
                        setDestination(t[loc.nameKey]);
                        setDestinationCoords(coords);
                        setFocusCoords(coords);
                      }}
                      className="flex-shrink-0 flex items-center gap-2 px-4 py-3 premium-mesh-card rounded-full border border-white/10 hover:border-white/20 transition-all snap-start"
                    >
                      <MapPin size={14} className="text-[#22c55e] shrink-0 " />
                      <span className="text-xs font-bold text-zinc-300 whitespace-nowrap">{t[loc.nameKey]}</span>
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => {
                    setStep('confirm_map');
                    setShowBooking(false);
                  }}
                  className="w-full bg-[#22c55e] text-black py-4 rounded-xl font-bold text-sm hover:scale-[1.02] hover:bg-[#16a34a] active:scale-[0.98] transition-all relative overflow-hidden group mt-2 flex items-center justify-center gap-2"
                >
                  <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
                  <span className="relative z-10">Continue</span>
                  <ChevronRight size={18} className="relative z-10" />
                </button>
              </motion.div>
            )}

            {step === 'confirm_map' && (
              <motion.div
                key="confirm_map"
                initial={{ y: '100%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '100%', opacity: 0 }}
                transition={{ type: "spring", bounce: 0, duration: 0.4 }}
                className="fixed bottom-0 left-0 right-0 z-[110] flex flex-col pointer-events-none"
                style={{
                  paddingBottom: 'env(safe-area-inset-bottom, 20px)',
                  padding: '20px',
                }}
              >
                <div className="bg-[#0B0E0C]/95 backdrop-blur-xl rounded-3xl p-5 border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.5)] pointer-events-auto max-w-md mx-auto w-full">
                  {/* Compact Header / Back Button + Destination Info */}
                  <div className="flex items-center gap-4 mb-4 z-10 relative">
                    <button
                      onClick={() => {
                        setStep('home');
                        setShowBooking(true);
                      }}
                      className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest leading-none mb-1">Destination Selected</p>
                      <h3 className="text-white font-bold text-base truncate leading-snug">{destination}</h3>
                    </div>
                  </div>
                  
                  <button
                    onClick={() => {
                      setStep('selecting');
                    }}
                    className="w-full bg-[#22c55e] text-black py-3.5 rounded-xl font-bold text-sm hover:scale-[1.02] hover:bg-[#16a34a] active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-lg shadow-black/20"
                  >
                    Confirm Destination
                    <ChevronRight size={18} />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 'selecting' && !showBooking && (
              <motion.div
                key="selecting"
                initial={{ y: '100%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '100%', opacity: 0 }}
                transition={{ type: "spring", bounce: 0, duration: 0.4 }}
                className="fixed bottom-0 left-0 right-0 z-[110] flex flex-col h-auto max-h-[92vh] w-[100vw] pointer-events-auto"
                style={{
                  borderRadius: '24px 24px 0 0',
                  boxShadow: '0 -4px 30px rgba(0, 0, 0, 0.4)',
                  paddingBottom: 'env(safe-area-inset-bottom, 20px)',
                  backgroundColor: '#0B0E0C',
                }}
              >
                {/* Static border - replaces cinematic-spin for mobile perf */}
                <div
                  className="absolute inset-[0] z-[0] pointer-events-none overflow-hidden rounded-t-[24px] border-t border-white/10"
                />

                {/* Content Container positioned over the background */}
                <div className="relative z-10 w-full max-w-[420px] mx-auto flex-1 flex flex-col pt-[12px] px-[16px] overflow-y-auto custom-scrollbar">
                  {/* Inner highlight */}
                  <div className="absolute inset-0 rounded-t-[24px] pointer-events-none z-0" style={{ background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.04) 0%, transparent 30%)' }} />

                  {/* Header / Back Button */}
                  <div className="flex items-center gap-3 mb-4 z-10 relative">
                    <button
                      onClick={() => {
                        setStep('home');
                        setShowBooking(true);
                      }}
                      className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <span className="font-bold text-white text-base">Select your ride</span>
                  </div>

                  {/* Location Summary */}
                  <div className="mb-4 premium-mesh-card rounded-2xl p-4 border border-white/10 space-y-3 shrink-0 z-10 relative overflow-hidden">
                    {/* SVG background textures and doodles removed */}

                    {/* Vertical connecting line */}
                    <div className="absolute left-[20px] top-[24px] bottom-[24px] w-0.5 bg-zinc-800 pointer-events-none z-10" />
                    
                    {/* Pickup Row */}
                    <div className="flex items-center gap-3 relative z-10">
                      <div className="w-2 h-2 rounded-full bg-[#22c55e] shrink-0 relative z-20" />
                      <button
                        onClick={() => {
                          setSearchingFor('pickup');
                          setSearchQuery(pickup === 'Current Location' ? '' : pickup);
                        }}
                        className="flex-1 text-left min-w-0"
                      >
                        <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest leading-normal">{t.pickup_label}</p>
                        <p className="text-sm font-bold text-zinc-200 line-clamp-1 leading-normal">{pickup}</p>
                      </button>
                    </div>
                    
                    {/* Divider line */}
                    <div className="h-px bg-white/5 ml-5" />
                    
                    {/* Destination Row */}
                    <div className="flex items-center gap-3 relative z-10">
                      <div className="w-2 h-2 rounded-full bg-red-500 shrink-0 relative z-20" />
                      <button
                        onClick={() => {
                          setSearchingFor('destination');
                          setSearchQuery(destination);
                        }}
                        className="flex-1 text-left min-w-0"
                      >
                        <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest leading-normal">{t.destination_label}</p>
                        <p className="text-sm font-bold text-zinc-200 line-clamp-1 leading-normal">{destination}</p>
                      </button>
                    </div>
                  </div>

                  {/* Vehicle Cards */}
                  <div className="flex flex-col gap-[6px] w-full z-10 shrink-0">

                    {rideTypes.map((type) => {
                      const isSelected = selectedRide.id === type.id;
                      const accentColor = 
                        type.id === 'Economy' ? '#16a34a' : // green
                        type.id === 'Auto' ? '#d97706' :    // amber/orange
                        type.id === 'Cab' ? '#2563eb' :     // blue
                        type.id === 'Premium' ? '#7c3aed' : '#16a34a'; // purple

                      return (
                        <button
                          key={type.id}
                          onClick={() => setSelectedRide(type)}
                          className={`relative w-full h-[68px] flex items-center justify-between px-[16px] rounded-[16px] transition-all overflow-hidden border ${
                            isSelected ? 'premium-mesh-card-selected' : 'premium-mesh-card border-white/5 hover:border-white/10'
                          }`}
                          style={{
                            border: isSelected ? '1.5px solid rgba(34, 197, 94, 0.6)' : '1px solid rgba(255, 255, 255, 0.08)',
                            boxShadow: isSelected ? '0 0 12px rgba(34, 197, 94, 0.25)' : 'none'
                          }}
                        >
                          {/* Hand-drawn vehicle doodle in card background removed */}

                          {/* Looping reflection sweep animation */}
                          {isSelected && (
                            <motion.div
                              animate={{ x: ['-100%', '220%'] }}
                              transition={{
                                duration: 3.5,
                                ease: "easeInOut",
                                repeat: Infinity,
                                repeatDelay: 5,
                                delay: 0.5
                              }}
                              className="absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-[#22c55e]/25 to-transparent skew-x-12 pointer-events-none z-0"
                            />
                          )}

                          <div className="flex items-center gap-[16px] h-full flex-1 min-w-0 z-10 relative">
                            <div className="w-[40px] h-[40px] flex items-center justify-center shrink-0">
                              {getRideIcon(type.iconId, 40)}
                            </div>
                            <div className="flex flex-col items-start justify-center flex-1 min-w-0 mr-2">
                              <p className="font-sora font-semibold text-[14px] leading-tight text-[rgba(255,255,255,0.92)] whitespace-nowrap overflow-hidden text-ellipsis w-full text-left">{type.name || t[type.nameKey]}</p>
                              <p className="text-[11px] font-dm uppercase tracking-widest mt-1" style={{ color: 'rgba(255,255,255,0.40)' }}>
                                {type.time} • {distanceInfo?.distance || '...'}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-col items-end justify-center h-full shrink-0 pl-2 z-10 relative">
                            <p className="font-sora font-bold text-[20px] leading-tight text-white">₹{type.price}</p>
                            <p className="text-[9px] font-dm uppercase tracking-[0.1em] mt-1" style={{ color: 'rgba(255,255,255,0.35)' }}>ESTIMATED</p>
                          </div>
                        </button>
                      )
                    })}
                  </div>


                  {/* Share Toggle - above sliders */}
                  <div
                    className="w-full flex items-center justify-between px-[16px] py-[12px] border-y my-0 shrink-0 z-10 relative"
                    style={{ borderColor: 'rgba(255, 255, 255, 0.06)' }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-[#22c55e]/20 rounded-lg flex items-center justify-center">
                        <User className="text-[#22c55e]" size={16} />
                      </div>
                      <span className="text-sm font-bold text-zinc-300 uppercase tracking-wider">{t.share_ride}</span>
                    </div>
                    <button
                        onClick={() => setIsShared(!isShared)}
                        className={`w-12 h-6 rounded-full transition-colors relative ${isShared ? 'bg-[#22c55e]' : 'bg-zinc-800'}`}
                      >
                        <motion.div
                          animate={{ x: isShared ? 24 : 4 }}
                          className="absolute top-1 left-0 w-4 h-4 bg-white rounded-full shadow-sm"
                        />
                      </button>
                  </div>

                  {/* Seat count - only visible when sharing */}
                  {isShared && (
                    <div className="px-[16px] py-[10px] flex items-center justify-between border-b shrink-0 z-10 relative" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                      <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">{t.available_seats}</span>
                      <div className="flex items-center gap-4">
                        <button
                          onClick={() => setAvailableSeats(Math.max(1, availableSeats - 1))}
                          className="w-8 h-8 bg-white/5 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white transition-colors"
                        >
                          -
                        </button>
                        <span className="font-bold text-white w-4 text-center">{availableSeats}</span>
                        <button
                          onClick={() => setAvailableSeats(Math.min((selectedRide.capacity || 4) - 1, availableSeats + 1))}
                          className="w-8 h-8 bg-white/5 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white transition-colors"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="h-[12px] shrink-0" />

                  {/* Booking Warning */}
                  <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 mb-3 shrink-0 flex items-start gap-2 z-10 relative">
                    <ShieldAlert className="text-amber-500 shrink-0 mt-0.5" size={16} />
                    <p className="text-[11px] text-amber-500/90 leading-snug">
                      <strong className="text-amber-500">Note:</strong> To bear the losses and troubles faced by drivers, cancelling after a driver has accepted and is on the way will incur a cancellation fee of <strong>5% of the total ride fee</strong>.
                    </p>
                  </div>

                  {/* Sliders */}
                  <div className="flex flex-col gap-[10px] shrink-0 w-full z-10 relative">
                    <SmartSlider
                      onConfirm={handlePreRequest}
                      theme="green"
                      label="Slide to Request Ride"
                      successText="Processing..."
                    />
                    <SmartSlider
                      onConfirm={() => {
                        setShowTimePicker(true);
                        if (!scheduledDate) setScheduledDate(addMinutes(new Date(), 30));
                      }}
                      theme="amber"
                      label="Slide to Schedule Ride"
                      successText="Scheduled ✓"
                      icon={<Clock size={16} className="text-white" />}
                    />
                  </div>

                  <div className="h-[12px] shrink-0" />

                  {isScheduling && scheduledDate && (
                    <div className="mt-4 shrink-0 space-y-3 px-[16px] z-10 relative">
                      <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Clock className="text-amber-500" size={18} />
                          <div>
                            <p className="text-[10px] text-amber-500 font-bold uppercase tracking-widest">SCHEDULE FOR</p>
                            <p className="text-sm font-bold text-white">{format(scheduledDate, 'PPp')}</p>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            setIsScheduling(false);
                            setScheduledDate(null);
                          }}
                          className="text-zinc-500 hover:text-white transition-colors"
                        >
                          <LogOut size={16} className="rotate-180" />
                        </button>
                      </div>
                    </div>
                  )}

                </div> {/* Close Solid Inner Core */}
              </motion.div>
            )}

            {step === 'searching' && (
              <SearchingOverlay onCancel={() => handleCancelRide()} t={t} timeLeft={searchTimeLeft}>
                {activeRide?.isShared && (
                  <div className="p-4 bg-white/5 rounded-2xl border border-white/5 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] text-[rgba(255,255,255,0.45)] font-sora uppercase tracking-widest">{t.joined_riders || 'Joined Riders'}</p>
                      <span className="bg-emerald-500/10 text-emerald-500 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/20">
                        {joinedRiderProfiles.length} / {activeRide.availableSeats + joinedRiderProfiles.length}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2 justify-center">
                      {joinedRiderProfiles.length > 0 ? (
                        joinedRiderProfiles.map((rider) => (
                          <div key={rider.id} className="flex flex-col items-start gap-1 bg-black/20 p-2.5 rounded-xl border border-white/5 w-full sm:w-auto flex-1 min-w-[140px]">
                            <div className="flex items-center justify-between w-full gap-3">
                              <div className="flex items-center gap-2">
                                <div className="w-8 h-8 bg-emerald-500/20 rounded-lg overflow-hidden border border-emerald-500/30 shrink-0">
                                  <img src={rider.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${rider.id}`} alt={rider.displayName} className="w-full h-full object-cover" />
                                </div>
                                <div className="flex flex-col">
                                  <span className="text-xs font-bold text-white font-dm line-clamp-1">{rider.displayName || 'Rider'}</span>
                                  <span className="text-[10px] font-medium text-emerald-400 font-dm">{rider.phone || rider.phoneNumber || 'No phone'}</span>
                                </div>
                              </div>
                              {(rider.phone || rider.phoneNumber) && (
                                <a href={`tel:${rider.phone || rider.phoneNumber}`} className="w-8 h-8 shrink-0 bg-emerald-500/10 text-emerald-500 rounded-full flex items-center justify-center hover:bg-emerald-500/20 transition-colors pointer-events-auto relative z-20">
                                  <Phone size={14} />
                                </a>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-[10px] text-white/40 font-dm italic">{t.waiting_for_others || 'Waiting for others to join...'}</p>
                      )}
                    </div>
                  </div>
                )}
              </SearchingOverlay>
            )}

            {step === 'scheduled_success' && (
              <motion.div
                key="scheduled_success"
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 20, opacity: 0 }}
                className="relative bg-[rgba(20,20,20,0.6)] backdrop-blur-[16px] rounded-[32px] p-8 text-center space-y-6 border border-white/5 overflow-hidden pointer-events-auto"
              >
                <div className="absolute inset-0 bg-gradient-to-b from-emerald-500/5 to-transparent pointer-events-none" />
                <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto border border-emerald-500/30">
                  <Clock className="text-emerald-500" size={40} />
                </div>

                <div className="space-y-2">
                  <h2 className="text-2xl font-black font-display tracking-tight text-white">{t.ride_scheduled}</h2>
                  <p className="text-zinc-400 text-sm font-medium">{t.scheduled_info || 'Your ride has been successfully scheduled.'}</p>
                </div>

                <div className="bg-white/5 rounded-2xl p-6 space-y-4 border border-white/5 text-left">
                  <div className="flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 " />
                    <div>
                      <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest">{t.pickup_label}</p>
                      <p className="text-sm font-bold text-zinc-200 line-clamp-1">{pickup}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-orange-500 mt-1.5 " />
                    <div>
                      <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest">{t.destination_label}</p>
                      <p className="text-sm font-bold text-zinc-200 line-clamp-1">{destination}</p>
                    </div>
                  </div>

                  <div className="h-px bg-white/5" />

                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest">{t.scheduled_for}</p>
                      <p className="text-sm font-bold text-emerald-500">
                        {scheduledDate ? format(scheduledDate, 'MMM d, h:mm a') : 'N/A'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest">{t.ride_details}</p>
                      <p className="text-sm font-bold text-zinc-200">{t[selectedRide.nameKey]}</p>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setStep('home');
                    setIsScheduling(false);
                    setScheduledDate(null);
                  }}
                  className="w-full bg-emerald-500 text-black py-4 rounded-2xl font-black text-sm premium-button "
                >
                  {t.got_it}
                </button>
              </motion.div>
            )}

            {step === 'ride' && activeRide && (
              <motion.div
                key="ride"
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 20, opacity: 0 }}
                className="relative rounded-[32px] border border-emerald-500/20 pointer-events-auto max-h-[85dvh] flex flex-col"
                style={{ background: '#0d1510' }}
              >
                <div className="absolute inset-0 bg-gradient-to-b from-emerald-500/10 to-transparent pointer-events-none rounded-[32px]" />
                <div className="p-6 space-y-6 relative z-10 overflow-y-auto custom-scrollbar flex-1 rounded-[32px]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 bg-zinc-800 rounded-2xl flex items-center justify-center shadow-inner border border-white/5 text-zinc-300">
                        {getRideIcon(selectedRide.iconId, 28)}
                      </div>
                      <div>
                        <p className="text-[10px] text-emerald-500 font-black uppercase tracking-widest mb-0.5">
                          {activeRide.status === 'accepted' ? t.driver_coming : activeRide.status === 'arrived' ? t.driver_arrived : t.en_route}
                        </p>
                        <h2 className="text-lg font-black font-display tracking-tight uppercase">{activeRide.vehicleNo || 'GJ 01 AB 1234'}</h2>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">{t.otp}</p>
                      <p className="text-xl font-black text-white tracking-tighter">{profile?.rideOTP || '----'}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 p-4 bg-white/5 rounded-2xl border border-white/5">
                    <div className="w-12 h-12 bg-zinc-800 rounded-xl overflow-hidden border border-white/10">
                      <img src={activeRide.driverPhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${activeRide.driverId}`} alt="Driver" className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1">
                      <p className="font-black text-sm">{activeRide.driverName || 'Rahul Sharma'}</p>
                      <div className="flex items-center gap-1 text-amber-500">
                        <span className="text-[10px] font-black">4.9</span>
                        <div className="flex gap-0.5">
                          {[...Array(5)].map((_, i) => (
                            <div key={i} className="w-1.5 h-1.5 bg-amber-500 rounded-full opacity-30" />
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          if (currentRideId && activeRide.driverId) {
                            initiateCall(currentRideId, activeRide.driverId, activeRide.driverName || 'Driver');
                          }
                        }}
                        className="w-10 h-10 bg-emerald-500/10 text-emerald-500 rounded-xl flex items-center justify-center hover:bg-emerald-500/20 transition-colors pointer-events-auto"
                        title="In-app Call"
                      >
                        <Phone size={18} />
                      </button>
                      
                      {/* Secure Native Dialer Call */}
                      <button
                        onClick={() => {
                          if (currentRideId && activeRide.driverId) {
                            callPhoneSecurely(activeRide.driverId, currentRideId, activeRide.driverName || 'Driver');
                          }
                        }}
                        disabled={phoneLoadingRiderId === activeRide.driverId}
                        className="w-10 h-10 bg-blue-500/10 text-blue-400 rounded-xl flex items-center justify-center hover:bg-blue-500/20 transition-colors pointer-events-auto disabled:opacity-50"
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
                    <div className="pt-2 border-t border-white/5 pointer-events-auto relative z-10">
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-[10px] text-[rgba(255,255,255,0.45)] font-sora uppercase tracking-widest">{t.joined_riders || 'Joined Riders'}</p>
                        <span className="bg-emerald-500/10 text-emerald-500 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/20">
                          {joinedRiderProfiles.length} / {activeRide.availableSeats + joinedRiderProfiles.length}
                        </span>
                      </div>
                      <div className="flex flex-col gap-2">
                        {joinedRiderProfiles.map((rider) => (
                          <div key={rider.id} className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-emerald-500/20 rounded-lg overflow-hidden border border-emerald-500/30 shrink-0">
                                <img src={rider.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${rider.id}`} alt={rider.displayName} className="w-full h-full object-cover" />
                              </div>
                              <div className="flex flex-col">
                                <span className="text-sm font-bold text-white font-dm line-clamp-1">{rider.displayName || 'Rider'}</span>
                                <span className="text-xs font-medium text-zinc-500 font-dm">Co-Rider</span>
                              </div>
                            </div>
                            {/* Dual call row: in-app WebRTC + secure phone lookup */}
                            {rider.id && rider.id !== user?.uid && (
                              <div className="flex gap-1.5">
                                {/* In-app call via WebRTC */}
                                <button
                                  onClick={() => initiateCall(currentRideId!, rider.id, rider.displayName || 'Rider')}
                                  className="w-9 h-9 shrink-0 bg-emerald-500/10 text-emerald-500 rounded-xl flex items-center justify-center hover:bg-emerald-500/20 transition-colors pointer-events-auto relative z-20"
                                  title="In-app voice call"
                                >
                                  <Phone size={15} />
                                </button>
                                {/* Native phone call via secure server lookup */}
                                <button
                                  onClick={() => callPhoneSecurely(rider.id, currentRideId!, rider.displayName || 'Rider')}
                                  disabled={phoneLoadingRiderId === rider.id}
                                  className="w-9 h-9 shrink-0 bg-blue-500/10 text-blue-400 rounded-xl flex items-center justify-center hover:bg-blue-500/20 transition-colors pointer-events-auto relative z-20 disabled:opacity-50"
                                  title="Call via phone dialer"
                                >
                                  {phoneLoadingRiderId === rider.id
                                    ? <Loader2 size={15} className="animate-spin" />
                                    : <Smartphone size={15} />}
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-6 bg-white/5 border-t border-white/5 flex gap-3 relative z-10 pointer-events-auto">
                  {activeRide.status === 'in_progress' && (
                    <button
                      onClick={() => setIsSOSModalOpen(true)}
                      className="flex-1 bg-red-500/20 text-red-500 py-4 rounded-2xl font-black text-sm hover:bg-red-500/30 transition-all border border-red-500/30 flex items-center justify-center gap-2 pointer-events-auto"
                    >
                      <ShieldAlert size={18} />
                      {t.sos}
                    </button>
                  )}
                  {activeRide.status !== 'in_progress' && (
                    <button
                      onClick={() => handleCancelRide()}
                      className="flex-1 bg-white/5 text-zinc-300 py-4 rounded-2xl font-black text-sm hover:bg-white/10 transition-all border border-white/10 pointer-events-auto"
                    >
                      {t.cancel}
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <AnimatePresence>
        {searchingFor && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ type: "spring", bounce: 0, duration: 0.4 }}
            className="fixed inset-0 z-[70] bg-[rgba(10,10,10,0.85)] backdrop-blur-3xl flex flex-col"
          >
            <div className="p-6 bg-[#151515]/60 border-b border-white/5 flex items-center gap-4">
              <button
                onClick={() => setSearchingFor(null)}
                className="w-10 h-10 bg-white/5 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <ChevronRight className="rotate-180" size={24} />
              </button>
              <div className="flex-1 relative group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 group-focus-within:text-emerald-500 transition-colors" size={18} />
                <input
                  autoFocus
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={searchingFor === 'pickup' ? t.search_pickup : t.search_destination}
                  className="w-full bg-[rgba(255,255,255,0.03)] border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white font-bold focus:outline-none focus:border-emerald-500/50 focus:focus:bg-[rgba(255,255,255,0.05)] transition-all"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
              {searchQuery.length < 3 && (
                <div className="mb-6 space-y-2">
                  <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest px-4 mb-3">{t.quick_selection}</p>
                  <div className="grid grid-cols-2 gap-2 px-2">
                    {[LOCATIONS.GATE1, LOCATIONS.GATE2, LOCATIONS.RRU, LOCATIONS.DAHEGAM].map((loc) => (
                      <button
                        key={loc.nameKey}
                        onClick={() => handleSelectSuggestion({ placeName: t[loc.nameKey], placeAddress: t[loc.addressKey], center: [loc.lng, loc.lat] })}
                        className="flex items-center gap-3 p-3 bg-white/5 rounded-xl border border-white/5 hover:bg-white/10 transition-colors text-left"
                      >
                        <MapPin size={14} className="text-emerald-500 shrink-0" />
                        <span className="text-xs font-bold text-zinc-300 truncate">{t[loc.nameKey]}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {suggestions.length > 0 ? (
                suggestions.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => handleSelectSuggestion(s)}
                    className="w-full flex items-start gap-4 p-4 rounded-2xl hover:bg-white/5 transition-colors text-left group"
                  >
                    <div className="w-10 h-10 bg-zinc-800 rounded-xl flex items-center justify-center text-zinc-500 group-hover:text-emerald-500 transition-colors">
                      <MapPin size={20} />
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-white">{s.placeName}</p>
                      <p className="text-xs text-zinc-500 truncate">{s.placeAddress}</p>
                    </div>
                  </button>
                ))
              ) : searchQuery.length > 2 ? (
                <div className="text-center py-12">
                  <p className="text-zinc-500 font-bold text-sm uppercase tracking-widest">{t.no_locations}</p>
                </div>
              ) : (
                <div className="text-center py-12">
                  <p className="text-zinc-500 font-bold text-sm uppercase tracking-widest">{t.type_to_search}</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* directions modal */}
      <AnimatePresence>
        {showDirections && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="glass-panel w-full max-w-md rounded-t-[40px] sm:rounded-[40px] overflow-hidden flex flex-col max-h-[90vh] sm:max-h-[80vh]"
            >
              <div className="p-6 border-b border-white/10 flex items-center justify-between sticky top-0 bg-zinc-900/50 backdrop-blur-xl z-10">
                <div>
                  <h3 className="font-black font-display text-lg tracking-tight">{t.trip_directions}</h3>
                  <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest truncate max-w-[200px]">{pickup} to {destination}</p>
                </div>
                <button
                  onClick={() => setShowDirections(false)}
                  className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center hover:bg-white/10 transition-colors"
                >
                  <ChevronRight className="rotate-90 text-zinc-400" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                {routeSteps.length > 0 ? (
                  routeSteps.map((step, i) => (
                    <div key={i} className="flex gap-4 relative group">
                      {i < routeSteps.length - 1 && (
                        <div className="absolute left-[11px] top-8 bottom-[-24px] w-[2px] bg-white/5 group-hover:bg-emerald-500/20 transition-colors" />
                      )}
                      <div className="w-6 h-6 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-[10px] text-emerald-500 font-black shrink-0 z-10 ">
                        {i + 1}
                      </div>
                      <div className="flex-1 pb-2">
                        <p className="text-sm font-bold text-zinc-200 leading-snug group-hover:text-white transition-colors">
                          {step.instruction}
                        </p>
                        <div className="flex items-center gap-3 mt-2">
                          <span className="bg-white/5 px-2 py-0.5 rounded-md text-[9px] font-black text-zinc-500 uppercase tracking-wider border border-white/5">
                            {(step.distance / 1000).toFixed(2)} km
                          </span>
                          <span className="bg-white/5 px-2 py-0.5 rounded-md text-[9px] font-black text-zinc-500 uppercase tracking-wider border border-white/5">
                            {Math.round(step.duration / 60)} min
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-12">
                    <Navigation className="mx-auto text-zinc-800 mb-4" size={48} />
                    <p className="text-zinc-500 font-bold text-xs uppercase tracking-widest">{t.no_directions}</p>
                  </div>
                )}
              </div>

              <div className="p-6 bg-white/5 border-t border-white/10">
                <button
                  onClick={() => setShowDirections(false)}
                  className="w-full bg-white text-black py-4 rounded-2xl font-black text-sm premium-button"
                >
                  {t.got_it}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showTimePicker && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm flex items-end justify-center"
            onClick={() => setShowTimePicker(false)}
          >
            <motion.div
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="bg-[#111111] backdrop-blur-2xl rounded-t-[2rem] p-6 w-full max-w-md border-t border-white/10"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto mb-6" />

              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-amber-500/20 rounded-full flex items-center justify-center border border-amber-500/30">
                    <Clock className="w-5 h-5 text-amber-500" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-white">{t.schedule_ride || "Schedule Ride"}</h2>
                    <p className="text-zinc-400 text-[11px] mt-0.5">Select a future pickup time (up to 24 hours ahead). </p>
                  </div>
                </div>
                <button onClick={() => setShowTimePicker(false)} className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-zinc-400 hover:text-white transition-colors">
                  <X size={16} />
                </button>
              </div>

              <div className="flex gap-4 mb-6">
                <div className="flex-1 space-y-1.5">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Date</label>
                  <input
                    type="date"
                    className="w-full bg-zinc-800/50 border border-zinc-700/50 rounded-xl py-3 px-4 text-white font-bold focus:outline-none focus:border-amber-500/50 transition-colors"
                    min={format(new Date(), 'yyyy-MM-dd')}
                    max={format(addDays(new Date(), 1), 'yyyy-MM-dd')}
                    value={scheduledDate ? format(scheduledDate, 'yyyy-MM-dd') : ''}
                    onChange={(e) => {
                      const dateStr = e.target.value;
                      if (!dateStr) return;
                      const timeStr = scheduledDate ? format(scheduledDate, 'HH:mm') : format(addMinutes(new Date(), 30), 'HH:mm');
                      setScheduledDate(new Date(`${dateStr}T${timeStr}`));
                    }}
                  />
                </div>
                <div className="flex-1 space-y-1.5">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Time</label>
                  <input
                    type="time"
                    className="w-full bg-zinc-800/50 border border-zinc-700/50 rounded-xl py-3 px-4 text-white font-bold focus:outline-none focus:border-amber-500/50 transition-colors"
                    value={scheduledDate ? format(scheduledDate, 'HH:mm') : ''}
                    onChange={(e) => {
                      const timeStr = e.target.value;
                      if (!timeStr) return;
                      const dateStr = scheduledDate ? format(scheduledDate, 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd');
                      setScheduledDate(new Date(`${dateStr}T${timeStr}`));
                    }}
                  />
                </div>
              </div>

              {scheduledDate && (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <Clock className="text-amber-500" size={18} />
                    <div>
                      <p className="text-[10px] text-amber-500 font-bold uppercase tracking-widest">{t.schedule_confirm || "SCHEDULE FOR"}</p>
                      <p className="text-sm font-bold text-white">{format(scheduledDate, 'PPp')}</p>
                    </div>
                  </div>
                </div>
              )}

              <SmartSlider
                onConfirm={handleScheduleConfirm}
                theme="amber"
                label="Slide to Confirm Schedule"
                successText="Confirmed ✓"
                icon={<Clock size={16} className="text-white" />}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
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
              className="bg-zinc-900 border border-red-500/30 rounded-3xl p-8 max-w-sm w-full text-center "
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
                  <p className="text-zinc-400 text-sm mb-6">
                    {t.sos_description}
                  </p>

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
                      className="w-full bg-white/5 text-white py-4 rounded-2xl font-black text-sm hover:bg-white/10 transition-colors border border-white/5"
                    >
                      {t.cancel}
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
            onClose={() => setShowTicket(false)}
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
      <AnimatePresence>
        {showFeedback && (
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
              className="bg-zinc-900 border border-emerald-500/30 rounded-3xl p-8 max-w-sm w-full text-center"
            >
              <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-6 border border-emerald-500/30">
                <Star className="w-10 h-10 text-emerald-500 fill-emerald-500" />
              </div>

              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-2">How was your ride?</h2>
              <p className="text-zinc-400 text-sm mb-6">Rate your experience</p>

              <div className="flex justify-center gap-2 mb-6">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    onClick={() => setFeedbackRating(star)}
                    className="p-1 transition-transform hover:scale-110"
                  >
                    <Star
                      size={32}
                      className={feedbackRating >= star ? 'text-amber-400 fill-amber-400' : 'text-zinc-700'}
                    />
                  </button>
                ))}
              </div>

              <textarea
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder="Any comments? (optional)"
                rows={3}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl p-4 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/50 resize-none mb-6"
              />

              <div className="space-y-3">
                <button
                  onClick={async () => {
                    if (feedbackRating > 0 && completedRideInfo) {
                      try {
                        await addDoc(collection(db, 'rideFeedbacks'), {
                          rideId: completedRideInfo.id,
                          riderId: user?.uid,
                          driverId: completedRideInfo.driverId || null,
                          rating: feedbackRating,
                          comment: feedbackText,
                          createdAt: serverTimestamp(),
                        });
                      } catch (e) {
                        console.error('Failed to submit feedback:', e);
                      }
                    }
                    setShowFeedback(false);
                    setCompletedRideInfo(null);
                  }}
                  disabled={feedbackRating === 0}
                  className="w-full bg-emerald-500 text-black py-4 rounded-2xl font-black text-sm hover:bg-emerald-400 transition-colors shadow-lg shadow-emerald-500/20 disabled:opacity-50"
                >
                  SUBMIT FEEDBACK
                </button>
                <button
                  onClick={() => {
                    setShowFeedback(false);
                    setCompletedRideInfo(null);
                  }}
                  className="w-full bg-white/5 text-white py-4 rounded-2xl font-black text-sm hover:bg-white/10 transition-colors border border-white/5"
                >
                  SKIP
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>



      <NotificationsPanel
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
      />

      {/* Bottom Navigation Bar is now global in App.tsx */}
    </div>
  );
}
