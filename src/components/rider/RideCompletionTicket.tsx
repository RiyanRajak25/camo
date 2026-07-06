import React, { useRef, useState, useEffect } from 'react';
import { X, Download, Share2, HelpCircle, CheckCircle, Star } from 'lucide-react';
import { motion } from 'motion/react';
import { format } from 'date-fns';
import { SmartSlider } from '../ui/smart-slider';

interface RideCompletionTicketProps {
  ride: any;
  onClose: () => void;
  onShowFeedback: () => void;
  onPayOnline?: (amount: number) => Promise<void>;
  onPayCash?: () => Promise<void>;
}

// Generate a deterministic ride ID from the Firestore doc id
function generateRideId(docId: string): string {
  const hash = docId.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const num = String(hash % 1000000).padStart(6, '0');
  return `CM-${new Date().getFullYear()}-${num}`;
}

// Generate a tracking ID
function generateTrackingId(docId: string): string {
  return `TRK-${docId.substring(0, 4).toUpperCase()}-${docId.substring(4, 8).toUpperCase()}`;
}

// Perforated ticket divider component (shown when uncut)
const TicketDivider = () => (
  <div className="relative h-4 flex items-center justify-center my-0.5 select-none pointer-events-none w-full">
    {/* Left cutout hole */}
    <div 
      className="absolute -left-[7px] w-3.5 h-4 bg-black/95 border border-l-0 border-zinc-300 rounded-r-full z-20" 
      style={{
        boxShadow: 'inset 1.5px 1.5px 3px rgba(0, 0, 0, 0.95), 0.5px 0.5px 0px rgba(255, 255, 255, 0.15)'
      }}
    />
    {/* Right cutout hole */}
    <div 
      className="absolute -right-[7px] w-3.5 h-4 bg-black/95 border border-r-0 border-zinc-300 rounded-l-full z-20" 
      style={{
        boxShadow: 'inset -1.5px 1.5px 3px rgba(0, 0, 0, 0.95), -0.5px 0.5px 0px rgba(255, 255, 255, 0.15)'
      }}
    />
    {/* Dashed line */}
    <div className="w-full border-t border-dashed border-zinc-300/80 px-4" />
  </div>
);

// Jagged edge components for the cut ticket stub effect
const JaggedEdgeBottom = () => (
  <div className="w-full overflow-hidden h-3 relative select-none pointer-events-none -mt-[1px] z-10">
    {/* Physical drop-shadow filter inside SVG for the edge depth */}
    <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="w-full h-full drop-shadow-[0_1.5px_1px_rgba(0,0,0,0.15)]">
      <path 
        fill="#121214" 
        stroke="#27272a" 
        strokeWidth="0.5" 
        d="M 0 0 L 0 3 L 2.5 7 L 5 3 L 7.5 7 L 10 3 L 12.5 7 L 15 3 L 17.5 7 L 20 3 L 22.5 7 L 25 3 L 27.5 7 L 30 3 L 32.5 7 L 35 3 L 37.5 7 L 40 3 L 42.5 7 L 45 3 L 47.5 7 L 50 3 L 52.5 7 L 55 3 L 57.5 7 L 60 3 L 62.5 7 L 65 3 L 67.5 7 L 70 3 L 72.5 7 L 75 3 L 77.5 7 L 80 3 L 82.5 7 L 85 3 L 87.5 7 L 90 3 L 92.5 7 L 95 3 L 97.5 7 L 100 3 L 100 0 Z" 
      />
    </svg>
  </div>
);

const JaggedEdgeTop = () => (
  <div className="w-full overflow-hidden h-3 relative select-none pointer-events-none -mb-[1px] z-10">
    <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="w-full h-full drop-shadow-[0_-1.5px_1px_rgba(0,0,0,0.15)]">
      <path 
        fill="#121214" 
        stroke="#27272a" 
        strokeWidth="0.5" 
        d="M 0 10 L 0 3 L 2.5 7 L 5 3 L 7.5 7 L 10 3 L 12.5 7 L 15 3 L 17.5 7 L 20 3 L 22.5 7 L 25 3 L 27.5 7 L 30 3 L 32.5 7 L 35 3 L 37.5 7 L 40 3 L 42.5 7 L 45 3 L 47.5 7 L 50 3 L 52.5 7 L 55 3 L 57.5 7 L 60 3 L 62.5 7 L 65 3 L 67.5 7 L 70 3 L 72.5 7 L 75 3 L 77.5 7 L 80 3 L 82.5 7 L 85 3 L 87.5 7 L 90 3 L 92.5 7 L 95 3 L 97.5 7 L 100 3 L 100 10 Z" 
      />
    </svg>
  </div>
);

// Custom PaperParticles component to emit flying paper shavings along the scissor cut track
const PaperParticles = () => {
  return (
    <div className="absolute inset-0 overflow-visible pointer-events-none">
      {Array.from({ length: 12 }).map((_, i) => {
        const delay = i * 0.065; // spread over the 0.8s duration
        return (
          <div key={i} className="absolute inset-y-0" style={{ left: `${(i / 11) * 100}%` }}>
            {/* Upper particle */}
            <motion.div
              initial={{ opacity: 0, scale: 0, y: 0, x: 0 }}
              animate={{
                opacity: [0, 1, 1, 0],
                scale: [0, 1.2, 0.6, 0],
                y: [-2, -15 - Math.random() * 15],
                x: [0, -10 + Math.random() * 20],
                rotate: [0, Math.random() * 360],
              }}
              transition={{
                duration: 0.45,
                delay: delay,
                ease: 'easeOut',
              }}
              className="absolute w-1.5 h-1 bg-zinc-300 rounded-sm origin-center"
            />
            {/* Lower particle */}
            <motion.div
              initial={{ opacity: 0, scale: 0, y: 0, x: 0 }}
              animate={{
                opacity: [0, 1, 1, 0],
                scale: [0, 1.2, 0.6, 0],
                y: [2, 15 + Math.random() * 15],
                x: [0, -10 + Math.random() * 20],
                rotate: [0, Math.random() * -360],
              }}
              transition={{
                duration: 0.45,
                delay: delay,
                ease: 'easeOut',
              }}
              className="absolute w-1 h-1.5 bg-zinc-400 rounded-sm origin-center"
            />
          </div>
        );
      })}
    </div>
  );
};

// High-fidelity realistic ink stamp with physical ink-bleed grunge styling (Green & Yellow)
const CircularStamp = ({ type, show, date }: { type: 'online' | 'cash'; show: boolean; date: string }) => {
  if (!show) return null;
  const isOnline = type === 'online';

  return (
    <motion.div
      initial={{ scale: 2.5, rotate: -45, opacity: 0 }}
      animate={{ scale: 1, rotate: -12, opacity: 0.92 }}
      transition={{ 
        type: 'spring', 
        stiffness: 280, 
        damping: 14,
        delay: 0.15
      }}
      className="w-[72px] h-[72px] rounded-full border-[3px] border-double border-emerald-500 flex flex-col items-center justify-center relative p-1 shrink-0 bg-emerald-500/5 select-none pointer-events-none"
      style={{
        boxShadow: 'inset 0 0 5px rgba(16, 185, 129, 0.25)',
        filter: 'url(#grunge-stamp-filter)', // displacement map + voids for distressed rubber stamp texture
      }}
    >
      {/* Inner dotted circle (Yellow/Amber) */}
      <div className="absolute inset-[3px] rounded-full border border-dashed border-amber-400/50" />
      
      {/* Stamp text - Yellow/Amber */}
      <span className="text-[7px] font-mono font-black text-amber-400 tracking-wider uppercase leading-none mt-1">
        {isOnline ? 'ONLINE' : 'CASH'}
      </span>
      {/* RECEIVED text - Emerald Green */}
      <span className="text-[9px] font-mono font-black text-emerald-500 tracking-widest uppercase leading-none mt-0.5">
        RECEIVED
      </span>
      {/* Validation Date - Yellow/Amber */}
      <span className="text-[6px] font-mono font-bold text-amber-400/80 mt-0.5 scale-90 uppercase">
        {date}
      </span>
      {/* Check Icon - Emerald Green */}
      <div className="text-emerald-500 mt-0.5">
        <CheckCircle size={8} className="stroke-[2.5]" />
      </div>

      {/* Yellow/Amber Ink Bleeding/Dripping from the texts */}
      <svg 
        className="absolute top-[32px] left-[20px] w-[32px] h-[15px] overflow-visible pointer-events-none fill-amber-500/75"
        viewBox="0 0 32 15"
      >
        <path d="
          M 5,0 C 5,2.5 4,4.5 4,6 C 4,7.5 5,8 5.5,8 C 6,8 6.5,7.5 6.5,6 C 6.5,4.5 6,2.5 6,0 Z
          M 20,0 C 20,3 19,5 19,7.5 C 19,9 20,9.5 20.5,9.5 C 21,9.5 21.8,9 21.8,7.5 C 21.8,5 20.8,3 20.8,0 Z
        " />
      </svg>

      {/* Realistic Emerald Green Ink Drips & Flowing paths extending from the bottom border */}
      <svg 
        className="absolute bottom-[-18px] left-[8px] w-[56px] h-[22px] overflow-visible pointer-events-none fill-emerald-500"
        viewBox="0 0 56 22"
      >
        {/* A continuous flowing path that merges with the border and drips down organically */}
        <path d="
          M 4,0 
          L 6,0 
          C 6,4 4.5,8 4.5,12 
          C 4.5,14.5 6.5,16 8,16 
          C 9.5,16 11,14.5 11,12 
          C 11,8 9.5,4 9.5,0 
          
          L 21,0 
          C 21,7 18.5,13 18.5,17 
          C 18.5,20.5 20.8,22 22.5,22 
          C 24.2,22 26.5,20.5 26.5,17 
          C 26.5,13 24,7 24,0 
          
          L 33,0 
          C 33,4.5 31.5,7.5 31.5,10.5 
          C 31.5,12.5 33,13.5 34,13.5 
          C 35,13.5 36.5,12.5 36.5,10.5 
          C 36.5,7.5 35,4.5 35,0 
          
          L 45,0 
          C 45,5.5 43.5,10.5 43.5,13.5 
          C 43.5,15.5 45.5,17 47,17 
          C 48.5,17 50,15.5 50,13.5 
          C 50,10.5 48.5,5.5 48.5,0 
          L 52,0 
          Z
        " />
        {/* Splashes off the dripping endpoints */}
        <circle cx="8" cy="19.5" r="1.2" />
        <circle cx="22.5" cy="27" r="1" />
        <circle cx="21.5" cy="32" r="0.7" />
        <circle cx="47" cy="21.5" r="1.3" />
        <circle cx="34" cy="17" r="0.9" />
      </svg>

      {/* Splattered ink droplets around the stamp coordinates */}
      <div className="absolute -bottom-2 -left-3.5 w-1.5 h-1.5 rounded-full bg-emerald-500/80" />
      <div className="absolute -bottom-4.5 left-5 w-1 h-2 rounded-full bg-emerald-500/65" />
      <div className="absolute bottom-0 -right-3.5 w-1.5 h-1.2 rounded-full bg-emerald-500/60" />
      <div className="absolute -top-2 left-6 w-1 h-1.5 rounded-full bg-emerald-500/70" />
      <div className="absolute top-7 -left-3.5 w-1.2 h-1 rounded-full bg-amber-500/70" />
      <div className="absolute bottom-5 right-[-5px] w-0.8 h-1.2 rounded-full bg-amber-500/60" />
    </motion.div>
  );
};

// Animated scissor blades that pivot back and forth during cutting
const ScissorAnimatedIcon = () => (
  <div className="relative w-12 h-12 flex items-center justify-center">
    {/* Upper Blade + Lower Handle */}
    <motion.svg
      width="48"
      height="48"
      viewBox="0 0 48 48"
      fill="none"
      className="absolute origin-[24px_24px]"
      animate={{ rotate: [20, -5, 20, -5, 20, -5, 0] }}
      transition={{ duration: 0.8, ease: 'easeInOut' }}
    >
      {/* Blade (Metal gradient/color) */}
      <path
        d="M24 24 L44 20 L28 25 Z"
        fill="url(#metal-gradient-1)"
        stroke="#6b7280"
        strokeWidth="0.5"
      />
      {/* Handle Ring */}
      <circle
        cx="14"
        cy="16"
        r="6"
        stroke="#f97316"
        strokeWidth="3"
        fill="none"
      />
      <path
        d="M19 19 L24 24"
        stroke="#f97316"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </motion.svg>

    {/* Lower Blade + Upper Handle */}
    <motion.svg
      width="48"
      height="48"
      viewBox="0 0 48 48"
      fill="none"
      className="absolute origin-[24px_24px]"
      animate={{ rotate: [-20, 5, -20, 5, -20, 5, 0] }}
      transition={{ duration: 0.8, ease: 'easeInOut' }}
    >
      {/* Blade (Metal gradient/color) */}
      <path
        d="M24 24 L44 28 L28 23 Z"
        fill="url(#metal-gradient-2)"
        stroke="#6b7280"
        strokeWidth="0.5"
      />
      {/* Handle Ring */}
      <circle
        cx="14"
        cy="32"
        r="6"
        stroke="#f97316"
        strokeWidth="3"
        fill="none"
      />
      <path
        d="M19 29 L24 24"
        stroke="#f97316"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </motion.svg>

    {/* Pivot Screw */}
    <circle cx="24" cy="24" r="2.5" fill="#374151" stroke="#9ca3af" strokeWidth="0.5" className="z-30" />

    {/* Gradients */}
    <svg className="absolute w-0 h-0">
      <defs>
        <linearGradient id="metal-gradient-1" x1="24" y1="20" x2="44" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e5e7eb" />
          <stop offset="50%" stopColor="#9ca3af" />
          <stop offset="100%" stopColor="#4b5563" />
        </linearGradient>
        <linearGradient id="metal-gradient-2" x1="24" y1="28" x2="44" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="50%" stopColor="#d1d5db" />
          <stop offset="100%" stopColor="#374151" />
        </linearGradient>
      </defs>
    </svg>
  </div>
);

// Framer Motion stub container variants
const lowerContainerVariants = {
  uncut: {
    y: 0,
    rotate: 0,
    transition: { type: 'spring' as const, stiffness: 220, damping: 22 }
  },
  cut: {
    y: 4,
    rotate: -0.3,
    transition: { type: 'spring' as const, stiffness: 220, damping: 14, delay: 0 }
  }
};

export default function RideCompletionTicket({ ride, onClose, onShowFeedback, onPayOnline, onPayCash }: RideCompletionTicketProps) {
  const ticketRef = useRef<HTMLDivElement>(null);

  const rideId = generateRideId(ride.id || '');
  const trackingId = generateTrackingId(ride.id || '');
  const rideDate = ride.completedAt?.toDate?.() || ride.createdAt?.toDate?.() || new Date();
  const formattedDate = format(rideDate, 'dd MMM yyyy');
  const formattedTime = format(rideDate, 'hh:mm a');

  const baseFare = ride.fare || 0;
  const rawPlatformFee = ride.platformFee || Math.round(baseFare * 0.05) || 5;
  // Integrate 2.5% transaction fee directly into platformFee
  const transactionFee = Math.round((baseFare + rawPlatformFee) * 0.025);
  const platformFee = rawPlatformFee + transactionFee;

  const totalPayable = Math.max(0, baseFare + platformFee);
  const isPaid = ride.paymentStatus === 'paid' || ride.paymentStatus === 'completed';
  const isPendingCash = ride.paymentStatus === 'cash_pending';

  const riderName = ride.riderName || 'Rider';
  const driverName = ride.driverName || 'Driver';
  const driverRating = ride.driverRating || 4.5;
  const vehicleNumber = ride.vehicleNumber || '';
  const vehicleModel = ride.vehicleModel || '';
  const vehicleColor = ride.vehicleColor || '';

  const pickupAddress = ride.pickup?.address || 'Pickup';
  const dropoffAddress = ride.dropoff?.address || 'Destination';
  const distance = ride.distance || '—';
  const duration = ride.duration || '—';

  // Animation states
  const [isCutting, setIsCutting] = useState(false);
  const [isCut, setIsCut] = useState(isPaid);
  const [showStamp, setShowStamp] = useState(isPaid);
  const [shakeType, setShakeType] = useState<'cutting' | 'snap' | 'stamp' | null>(null);

  const prevPaidRef = useRef(isPaid);

  useEffect(() => {
    if (isPaid && !prevPaidRef.current) {
      // Transition from unpaid to paid
      setIsCutting(true);
      setShakeType('cutting');
      
      const cutTimeout = setTimeout(() => {
        setIsCutting(false);
        setIsCut(true);
        setShowStamp(true);
        setShakeType('snap');
        
        // Trigger haptic stamp shake when stamp stamps onto the ticket body after a 150ms delay
        const stampTimeout = setTimeout(() => {
          setShakeType('stamp');
          const clearStampShake = setTimeout(() => {
            setShakeType(null);
          }, 550);
          return () => clearTimeout(clearStampShake);
        }, 150);
        
        return () => clearTimeout(stampTimeout);
      }, 800);

      return () => clearTimeout(cutTimeout);
    } else if (isPaid) {
      setIsCut(true);
      setShowStamp(true);
    } else {
      setIsCut(false);
      setIsCutting(false);
      setShowStamp(false);
      setShakeType(null);
    }
    prevPaidRef.current = isPaid;
  }, [isPaid]);

  const getVehiclePhoto = () => {
    const type = (ride.rideType || ride.vehicleCategory || '').toLowerCase();
    if (type.includes('auto')) return '/icon_auto.png';
    if (ride.vehiclePhoto) return ride.vehiclePhoto;
    if (ride.vehicleImage) return ride.vehicleImage;
    if (type.includes('premium')) return '/icon_premium.png';
    if (type.includes('cab') || type.includes('taxi') || type.includes('xl')) return '/icon_cab.png';
    return '/icon_economy.png';
  };
  const vehiclePhoto = getVehiclePhoto();

  // Smart color ratio (60% green / 40% yellow) QR code mockup
  const qrSvg = (
    <svg viewBox="0 0 100 100" width="72" height="72" className="opacity-90">
      <rect width="100" height="100" fill="#0c0a09" rx="12" className="stroke-zinc-800 stroke-[1]" />
      <rect x="8" y="8" width="22" height="22" rx="4" fill="none" stroke="#10b981" strokeWidth="2.5" />
      <rect x="13" y="13" width="12" height="12" rx="2" fill="#10b981" />
      <rect x="70" y="8" width="22" height="22" rx="4" fill="none" stroke="#fbbf24" strokeWidth="2.5" />
      <rect x="75" y="13" width="12" height="12" rx="2" fill="#fbbf24" />
      <rect x="8" y="70" width="22" height="22" rx="4" fill="none" stroke="#10b981" strokeWidth="2.5" />
      <rect x="13" y="75" width="12" height="12" rx="2" fill="#10b981" />
      <rect x="38" y="12" width="6" height="6" rx="1.5" fill="#fbbf24" />
      <rect x="48" y="8" width="6" height="6" rx="1.5" fill="#10b981" />
      <rect x="58" y="14" width="6" height="6" rx="1.5" fill="#10b981" />
      <rect x="38" y="38" width="6" height="6" rx="1.5" fill="#10b981" />
      <rect x="48" y="44" width="6" height="6" rx="1.5" fill="#fbbf24" />
      <rect x="58" y="38" width="6" height="6" rx="1.5" fill="#fbbf24" />
      <rect x="74" y="38" width="6" height="6" rx="1.5" fill="#10b981" />
      <rect x="38" y="52" width="6" height="6" rx="1.5" fill="#fbbf24" />
      <rect x="48" y="58" width="6" height="6" rx="1.5" fill="#10b981" />
      <rect x="58" y="52" width="6" height="6" rx="1.5" fill="#fbbf24" />
      <rect x="38" y="76" width="6" height="6" rx="1.5" fill="#10b981" />
      <rect x="48" y="70" width="6" height="6" rx="1.5" fill="#fbbf24" />
      <rect x="58" y="76" width="6" height="6" rx="1.5" fill="#fbbf24" />
      <rect x="74" y="76" width="6" height="6" rx="1.5" fill="#10b981" />
      <text x="50" y="93" textAnchor="middle" fill="#4b5563" fontSize="5" fontWeight="bold" fontFamily="monospace" letterSpacing="0.5">SECURE PASS</text>
    </svg>
  );

  const handleDownloadPDF = () => {
    alert('PDF receipt will be available once the PDF generator is configured.');
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: 'CaMo Ride Receipt',
        text: `Ride from ${pickupAddress} to ${dropoffAddress}\nFare: ₹${totalPayable}\nRide ID: ${rideId}`,
      }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(
        `CaMo Ride Receipt\nRide ID: ${rideId}\nFrom: ${pickupAddress}\nTo: ${dropoffAddress}\nTotal: ₹${totalPayable}`
      );
      alert('Receipt details copied to clipboard!');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[10000] bg-black/90 backdrop-blur-md flex items-start justify-center overflow-y-auto"
      style={{ paddingTop: 'calc(var(--sat, 0px) + 24px)', paddingBottom: 'calc(var(--sab, 0px) + 40px)' }}
    >
      {/* SVG Grunge & Paper Crumple Filter definitions */}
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

      <motion.div
        ref={ticketRef}
        initial={{ scale: 0.92, y: 30 }}
        animate={
          shakeType === 'stamp'
            ? { 
                scale: [1, 0.94, 1.05, 0.96, 1.02, 0.99, 1.01, 1],
                x: [0, -15, 12, -9, 6, -3, 1, 0],
                y: [0, 10, -8, 6, -4, 2, -1, 0],
                rotate: [0, -3, 2.5, -1.5, 0.8, -0.4, 0.2, 0],
                transition: { duration: 0.55, ease: 'easeOut' }
              }
            : shakeType === 'snap'
            ? {
                y: [0, 6, -3, 2, 0],
                rotate: [0, -0.8, 0.5, 0],
                transition: { duration: 0.25, ease: 'easeInOut' }
              }
            : shakeType === 'cutting'
            ? {
                x: [0, -0.6, 0.6, -0.6, 0.6, 0],
                y: [0, 0.6, -0.6, 0.6, -0.6, 0],
                transition: { repeat: Infinity, duration: 0.04, ease: 'linear' }
              }
            : { 
                scale: 1, 
                y: 0,
                x: 0,
                rotate: 0
              }
        }
        exit={{ scale: 0.92, y: 30 }}
        transition={{ type: 'spring', stiffness: 300, damping: 28 }}
        className="w-full max-w-[400px] mx-4 my-4 relative flex flex-col"
      >
        {/* ─── UPPER CARD CONTAINER (MAIN BODY) ─── */}
        <div 
          className="relative flex flex-col bg-transparent rounded-t-3xl border border-zinc-800 border-b-0 overflow-hidden shadow-[0_15px_35px_-10px_rgba(0,0,0,0.65)]"
        >
          {/* Cardstock paper texture background layer (kept behind text to preserve razor-sharp text rendering) */}
          <div 
            className="absolute inset-0 bg-zinc-950 z-0 pointer-events-none"
            style={{ 
              filter: 'url(#paper-texture)',
              backgroundImage: 'radial-gradient(circle at 50% 30%, #1e1e24 0%, #111115 100%), radial-gradient(circle at 1.5px 1.5px, rgba(255, 255, 255, 0.035) 1.2px, transparent 0)',
              backgroundSize: '100% 100%, 10px 10px',
            }}
          />
          
          {/* Subtle top edge paper fiber highlight */}
          <div className="absolute inset-x-0 top-0 h-[1.5px] bg-white/10 z-20 pointer-events-none" />

          {/* Interactive content layer */}
          <div className="relative z-10 flex flex-col w-full h-full">
            {/* Header */}
            <div className="p-6 pb-5 text-center relative overflow-hidden">
              {/* Top Accent Line (Emerald Green - 60/40 Rule Primary color) */}
              <div className="h-[5px] w-full bg-emerald-500 absolute top-0 left-0" />
              
              {/* Cardstock grain overlay */}
              <div 
                className="absolute inset-0 pointer-events-none mix-blend-overlay opacity-[0.08]"
                style={{
                  backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`
                }}
              />

              {isPaid && (
                <button
                  onClick={onClose}
                  className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition-colors z-30"
                >
                  <X size={16} className="text-zinc-400 hover:text-white" />
                </button>
              )}

              <div className="w-16 h-16 bg-emerald-500/15 rounded-full flex items-center justify-center mx-auto mb-3 border border-emerald-500/25 relative z-10">
                <CheckCircle className="w-8 h-8 text-emerald-400" />
              </div>
              <h2 className="text-xl font-bold text-zinc-50 tracking-tight relative z-10">Ride Completed!</h2>
              <p className="text-zinc-400 text-xs mt-1 relative z-10">Thank you for riding with <span className="text-emerald-400 font-semibold">CaMo</span></p>
            </div>

            {/* Receipt Details Card Body */}
            <div className="relative flex-1">
              {/* Cardstock grain overlay */}
              <div 
                className="absolute inset-0 pointer-events-none mix-blend-overlay opacity-[0.08]"
                style={{
                  backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`
                }}
              />

              {/* Perforated side edges for realistic ticket layout */}
              <div className="absolute left-0 top-3 bottom-3 -translate-x-1/2 flex flex-col justify-between pointer-events-none z-20 h-[calc(100%-24px)] w-2.5">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div 
                    key={i} 
                    className="w-2.5 h-2.5 rounded-full bg-black/95 relative shrink-0" 
                    style={{
                      boxShadow: 'inset 1.5px 1.5px 3px rgba(0, 0, 0, 0.95), 0.5px 0.5px 0px rgba(255, 255, 255, 0.15)'
                    }}
                  />
                ))}
              </div>
              <div className="absolute right-0 top-3 bottom-3 translate-x-1/2 flex flex-col justify-between pointer-events-none z-20 h-[calc(100%-24px)] w-2.5">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div 
                    key={i} 
                    className="w-2.5 h-2.5 rounded-full bg-black/95 relative shrink-0" 
                    style={{
                      boxShadow: 'inset 1.5px 1.5px 3px rgba(0, 0, 0, 0.95), 0.5px 0.5px 0px rgba(255, 255, 255, 0.15)'
                    }}
                  />
                ))}
              </div>

              {/* Vertical Ticket Serial Barcode for realistic ticket styling */}
              <div className="absolute right-3.5 top-28 bottom-28 w-3 flex flex-col justify-between items-center opacity-[0.25] select-none pointer-events-none">
                <span className="text-[6.5px] font-mono text-zinc-400 rotate-90 transform origin-center whitespace-nowrap mb-6 font-bold">
                  SERIAL-{rideId.replace('CM-', '')}
                </span>
                <div className="flex flex-col gap-[1px] w-full items-center">
                  {[1, 3, 2, 4, 1, 3, 1, 2, 4, 2, 1, 3, 2, 1, 4, 1, 2, 3].map((h, i) => (
                    <div key={i} className="w-full bg-zinc-200" style={{ height: `${h}px` }} />
                  ))}
                </div>
              </div>
              
              {/* Receipt Header info */}
              <div className="px-5 py-4">
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <div>
                      <p className="text-[9px] font-semibold text-zinc-400 uppercase tracking-[0.2em]">Ride ID</p>
                      <p className="text-xs font-mono font-bold text-zinc-250 tracking-tight">{rideId}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-semibold text-zinc-400 uppercase tracking-[0.2em]">Tracking ID</p>
                      <p className="text-xs font-mono font-bold text-zinc-250 tracking-tight">{trackingId}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-semibold text-zinc-400 uppercase tracking-[0.2em]">Date & Time</p>
                      <p className="text-xs font-bold text-zinc-300">{formattedDate} • {formattedTime}</p>
                    </div>
                  </div>
                  
                  {/* Side-by-side smart placement of QR and Circular Validation Stamp */}
                  <div className="flex items-center gap-3 shrink-0 mr-4">
                    {qrSvg}
                    <CircularStamp type={ride.paymentMethod === 'cash' ? 'cash' : 'online'} show={showStamp} date={formattedDate} />
                  </div>
                </div>
              </div>

              <TicketDivider />

              {/* Rider & Driver */}
              <div className="px-5 py-4">
                <div className="flex items-center gap-4">
                  {/* Rider */}
                  <div className="flex-1">
                    <p className="text-[9px] font-semibold text-zinc-400 uppercase tracking-[0.2em] mb-2">Rider</p>
                    <div className="flex items-center gap-2">
                      <div className="w-9 h-9 rounded-full bg-zinc-800 border border-zinc-700 overflow-hidden shrink-0">
                        <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${ride.riderId || 'rider'}`} alt="Rider" className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-zinc-200 truncate">{riderName}</p>
                      </div>
                    </div>
                  </div>

                  <div className="w-px h-12 bg-zinc-800" />

                  {/* Driver */}
                  <div className="flex-1">
                    <p className="text-[9px] font-semibold text-zinc-400 uppercase tracking-[0.2em] mb-2">Driver</p>
                    <div className="flex items-center gap-2">
                      <div className="w-9 h-9 rounded-full bg-zinc-800 border border-zinc-700 overflow-hidden shrink-0">
                        <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${ride.driverId || 'driver'}`} alt="Driver" className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-zinc-200 truncate">{driverName}</p>
                        <div className="flex items-center gap-1 mt-0.5">
                          <div className="flex items-center gap-1 bg-zinc-800/80 px-1.5 py-0.5 rounded border border-zinc-700">
                            <Star size={10} className="text-amber-500 fill-amber-500" />
                            <span className="text-[10px] text-amber-400 font-semibold">{driverRating.toFixed(1)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Vehicle Info */}
                {(vehicleNumber || vehicleModel || ride.rideType) && (
                  <div className="mt-3 pt-3 border-t border-zinc-800 flex items-center gap-3 bg-zinc-900/60 p-2.5 rounded-xl border border-zinc-800/60">
                    <div className="w-14 h-8 bg-zinc-950 rounded-lg flex items-center justify-center overflow-hidden border border-zinc-850">
                      <img src={vehiclePhoto} alt="Vehicle" className="w-full h-full object-contain" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-zinc-200 tracking-wide">{vehicleNumber}</p>
                      <p className="text-[10px] text-zinc-400">{vehicleColor} {vehicleModel} • <span className="text-amber-400 font-medium">{ride.rideType ? ride.rideType.charAt(0).toUpperCase() + ride.rideType.slice(1) : ''}</span></p>
                    </div>
                  </div>
                )}
              </div>

              <TicketDivider />

              {/* Route */}
              <div className="px-5 py-4 pr-12">
                <div className="flex gap-3">
                  <div className="flex-1 space-y-3">
                    <div className="flex items-center gap-3">
                      <span className="text-[9px] font-mono font-black text-emerald-400 w-10 shrink-0 uppercase tracking-wider select-none">FROM</span>
                      <p className="text-xs font-semibold text-zinc-200 leading-none truncate">{pickupAddress}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[9px] font-mono font-black text-rose-400 w-10 shrink-0 uppercase tracking-wider select-none">TO</span>
                      <p className="text-xs font-semibold text-zinc-200 leading-none truncate">{dropoffAddress}</p>
                    </div>
                  </div>
                  <div className="text-right space-y-3 shrink-0">
                    <div>
                      <p className="text-[9px] font-semibold text-zinc-450 uppercase tracking-[0.2em]">Distance</p>
                      <p className="text-xs font-bold text-zinc-150">{distance}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-semibold text-zinc-450 uppercase tracking-[0.2em]">Duration</p>
                      <p className="text-xs font-bold text-zinc-150">{duration}</p>
                    </div>
                  </div>
                </div>
              </div>

              <TicketDivider />

              {/* Fare Breakdown */}
              <div className="px-5 py-4">
                <h3 className="text-[10px] font-bold text-zinc-450 uppercase tracking-[0.2em] mb-3">Fare Breakdown</h3>
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-zinc-300">Base Fare</span>
                    <span className="text-xs font-semibold text-zinc-200">₹{baseFare}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-zinc-300">Platform Fee</span>
                    <span className="text-xs font-semibold text-zinc-200">₹{platformFee}</span>
                  </div>
                </div>

                {/* Total Payable highlighted */}
                <div className="mt-3 pt-3 border-t border-dashed border-zinc-800">
                  <div className="flex justify-between items-center bg-emerald-500/10 px-4 py-2.5 rounded-xl border border-emerald-500/20">
                    <span className="text-xs font-semibold text-zinc-300">Total Payable</span>
                    <span className="text-base font-bold text-emerald-400">₹{totalPayable}</span>
                  </div>
                </div>
              </div>

              {/* Jagged bottom boundary shown only when physically cut */}
              {isCut && <JaggedEdgeBottom />}
            </div>
          </div>
        </div>

        {/* ─── SEPARATION AND SCISSOR ANIMATION ZONE ─── */}
        <div className="relative h-0 my-0 select-none pointer-events-none w-full">
          {!isCut && (
            <div className="absolute inset-x-0 -top-2 h-4 z-20">
              <TicketDivider />
            </div>
          )}

          {isCutting && (
            <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] z-50 overflow-visible pointer-events-none">
              {/* Slicing glow line */}
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: '100%' }}
                transition={{ duration: 0.8, ease: 'easeInOut' }}
                className="h-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]"
              />
              {/* Dynamic flying paper shavings */}
              <PaperParticles />

              {/* Animated Snip-Snip Scissor */}
              <motion.div
                initial={{ left: '-5%' }}
                animate={{ left: '105%' }}
                transition={{ duration: 0.8, ease: 'easeInOut' }}
                className="absolute -top-6 w-12 h-12 flex items-center justify-center z-50 pointer-events-none drop-shadow-xl"
              >
                <ScissorAnimatedIcon />
              </motion.div>
            </div>
          )}
        </div>

        {/* ─── LOWER CARD CONTAINER (STUB & ACTIONS) ─── */}
        <motion.div
          variants={lowerContainerVariants}
          animate={isCut ? 'cut' : 'uncut'}
          className="relative origin-top flex flex-col w-full bg-transparent rounded-b-3xl border border-zinc-800 border-t-0 overflow-hidden shadow-[0_12px_25px_-10px_rgba(0,0,0,0.55)]"
        >
          {/* Cardstock paper texture background layer (kept behind text to preserve razor-sharp text rendering) */}
          <div 
            className="absolute inset-0 bg-zinc-950 z-0 pointer-events-none"
            style={{ 
              filter: 'url(#paper-texture)',
              backgroundImage: 'radial-gradient(circle at 50% 30%, #1e1e24 0%, #111115 100%), radial-gradient(circle at 1.5px 1.5px, rgba(255, 255, 255, 0.035) 1.2px, transparent 0)',
              backgroundSize: '100% 100%, 10px 10px',
            }}
          />

          {/* Subtle top edge paper fiber highlight */}
          <div className="absolute inset-x-0 top-0 h-[1.5px] bg-white/10 z-20 pointer-events-none" />

          {/* Interactive content layer */}
          <div className="relative z-10 flex flex-col w-full h-full">
            {isCut && <JaggedEdgeTop />}

            {/* Payment Method Details wrapper */}
            <div className="relative overflow-hidden">
              {/* Cardstock grain overlay */}
              <div 
                className="absolute inset-0 pointer-events-none mix-blend-overlay opacity-[0.08]"
                style={{
                  backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`
                }}
              />

              {/* Perforated side edges for realistic stub layout */}
              <div className="absolute left-0 top-2 bottom-2 -translate-x-1/2 flex flex-col justify-between pointer-events-none z-20 h-[calc(100%-16px)] w-2.5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div 
                    key={i} 
                    className="w-2.5 h-2.5 rounded-full bg-black/95 relative shrink-0" 
                    style={{
                      boxShadow: 'inset 1.5px 1.5px 3px rgba(0, 0, 0, 0.95), 0.5px 0.5px 0px rgba(255, 255, 255, 0.15)'
                    }}
                  />
                ))}
              </div>
              <div className="absolute right-0 top-2 bottom-2 translate-x-1/2 flex flex-col justify-between pointer-events-none z-20 h-[calc(100%-16px)] w-2.5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div 
                    key={i} 
                    className="w-2.5 h-2.5 rounded-full bg-black/95 relative shrink-0" 
                    style={{
                      boxShadow: 'inset 1.5px 1.5px 3px rgba(0, 0, 0, 0.95), 0.5px 0.5px 0px rgba(255, 255, 255, 0.15)'
                    }}
                  />
                ))}
              </div>

              {isPaid ? (
                <div className="px-5 py-4 relative z-10">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center border border-zinc-850 bg-zinc-900">
                        <CheckCircle size={16} className={ride.paymentMethod === 'cash' ? 'text-amber-500' : 'text-emerald-500'} />
                      </div>
                      <div>
                        <p className="text-[9px] font-semibold text-zinc-450 uppercase tracking-[0.2em]">Payment Method</p>
                        <p className="text-xs font-semibold text-zinc-200">{ride.paymentMethod === 'cash' ? 'Cash' : 'Online'}</p>
                      </div>
                    </div>
                    
                    {/* Validation Stamp inside the payment row */}
                    <CircularStamp type={ride.paymentMethod === 'cash' ? 'cash' : 'online'} show={showStamp} date={formattedDate} />
                  </div>
                </div>
              ) : isPendingCash ? (
                <div className="px-5 py-6 flex flex-col items-center justify-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-amber-500/10 flex items-center justify-center animate-pulse border border-amber-500/20">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-amber-500">
                      <rect x="2" y="6" width="20" height="12" rx="2" />
                      <circle cx="12" cy="12" r="2" />
                      <path d="M6 12h.01M18 12h.01" />
                    </svg>
                  </div>
                  <p className="text-xs font-bold text-amber-500 uppercase tracking-[0.1em]">Waiting for Driver Confirmation</p>
                  <p className="text-xs text-zinc-400 text-center">Please pay <span className="font-bold text-zinc-200">₹{totalPayable}</span> in <strong className="font-bold text-zinc-200">CASH</strong> to the driver.</p>
                </div>
              ) : (
                <div className="px-5 py-4 space-y-3">
                  <p className="text-[9px] font-semibold text-zinc-450 uppercase tracking-[0.2em] mb-2">Select Payment Method</p>
                  <div className="relative z-20">
                    <SmartSlider
                      onConfirm={async () => {
                        if (onPayOnline) await onPayOnline(totalPayable);
                      }}
                      theme="green"
                      label={`Pay ₹${totalPayable} Online`}
                      successText="Processing..."
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons footer */}
            <div className="p-5 space-y-3 relative overflow-hidden">
              {/* Cardstock grain overlay */}
              <div 
                className="absolute inset-0 pointer-events-none mix-blend-overlay opacity-[0.08]"
                style={{
                  backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`
                }}
              />
              {isPaid && (
                <button
                  onClick={handleDownloadPDF}
                  className="w-full py-3.5 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-[0_4px_12px_rgba(16,185,129,0.2)]"
                >
                  <Download size={16} />
                  Download PDF
                </button>
              )}

              <div className="flex gap-3 w-full">
                {isPaid && (
                  <button
                    onClick={handleShare}
                    className="flex-1 py-3 bg-zinc-900 text-amber-400 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 hover:bg-zinc-800 transition-colors border border-zinc-800"
                  >
                    <Share2 size={14} />
                    Share Receipt
                  </button>
                )}
                {!ride?.isRated && (
                  <button
                    onClick={() => {
                      onClose();
                      onShowFeedback();
                    }}
                    className="flex-1 py-3 bg-zinc-900 text-emerald-400 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 hover:bg-zinc-800 transition-colors border border-zinc-800"
                  >
                    <Star size={14} />
                    Rate Ride
                  </button>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
