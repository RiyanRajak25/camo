import React from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';

interface SuperUserPassProps {
  onClose: (e: React.MouseEvent) => void;
  onClick: () => void;
}

const CAMPUS_SLOGANS = [
  "Pro benefit: 99% less chance of being late to exams.",
  "Unlock Pro: cheaper than buying canteen samosas every day.",
  "Pro: bypass the walk of shame when you miss the shuttle.",
  "Get Pro: because your CR doesn't accept apology letters.",
  "Pro rides: get to canteen before they run out of Maggi.",
  "Activate Pro: ride like a Dean, pay like a backbencher.",
  "Pro perk: get matched before your attendance drops to 74%.",
  "Pro: because walking is for people who didn't buy chai today.",
  "Unlock Pro: get class seats faster than your grade drops.",
  "Pro speed: matching faster than a freshman's first crush.",
  "Pro: the closest you will get to a VIP pass on campus.",
  "Get Pro: bypass the canteen queue of life.",
  "Pro advantage: arrive at the lab before the instructor does.",
  "Pro: because walking in campus summer is a fitness test you didn't sign up for.",
  "Pro matching: get rides faster than assignment grading."
];

export function SuperUserPass({ onClose, onClick }: SuperUserPassProps) {
  // Select a random slogan on mount
  const slogan = React.useMemo(() => {
    return CAMPUS_SLOGANS[Math.floor(Math.random() * CAMPUS_SLOGANS.length)];
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      onClick={onClick}
      className="relative z-10 w-full flex items-stretch h-[80px] rounded-[14px] shadow-[0_12px_36px_rgba(0,0,0,0.6)] border border-white/[0.08] pointer-events-auto cursor-pointer group overflow-hidden select-none transition-all duration-300 active:scale-[0.98] bg-transparent"
    >
      {/* Cinematic SVG Background Layer with Masked Cutouts */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none rounded-[14px] z-0" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="purple-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#7c3aed" />
            <stop offset="100%" stopColor="#4c1d95" />
          </linearGradient>
          <linearGradient id="yellow-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#facc15" />
            <stop offset="100%" stopColor="#ca8a04" />
          </linearGradient>
          
          <filter id="coupon-noise" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" result="noise" />
            <feColorMatrix type="matrix" values="0 0 0 0 0   0 0 0 0 0   0 0 0 0 0  0 0 0 0.08 0" />
          </filter>

          <mask id="ticket-mask">
            {/* Fill mask with white (opaque/visible) */}
            <rect width="100%" height="100%" fill="white" />
            {/* Black circles create perfectly transparent punch holes */}
            <circle cx="70%" cy="0" r="9" fill="black" />
            <circle cx="70%" cy="100%" r="9" fill="black" />
          </mask>
        </defs>
        
        {/* Render ticket body inside the mask */}
        <g mask="url(#ticket-mask)">
          {/* Left 70% Royal Purple Gradient */}
          <rect width="70%" height="100%" fill="url(#purple-grad)" />
          {/* Right 30% Yellow Gradient */}
          <rect x="70%" width="30%" height="100%" fill="url(#yellow-grad)" />

          {/* Raw paper noise texture applied inside SVG */}
          <rect width="100%" height="100%" filter="url(#coupon-noise)" />

          {/* Doodles in the background of the purple section (X from 0% to 70%) */}
          <g stroke="white" strokeWidth="1.1" strokeLinecap="round" fill="none" opacity="0.14">
            {/* Winding ride path */}
            <path d="M -10,42 C 30,18 50,58 90,28 C 120,6 150,42 190,18" strokeDasharray="3,3" />
            
            {/* Graduation Cap doodle */}
            <path d="M 22,12 L 32,16 L 22,20 L 12,16 Z M 22,20 L 22,25 M 28,14.5 V 21 C 28,22 29,22 29,22" />
            
            {/* Coffee/Chai Cup doodle */}
            <path d="M 75,50 H 84 V 57 C 84,59 82,60 80,60 H 79 C 77,60 75,59 75,57 Z M 84,53 H 87 C 88,53 88,55 87,55 H 84" />
            
            {/* Open Book doodle */}
            <path d="M 115,12 Q 120,15 125,12 V 22 Q 120,25 115,22 Z M 125,12 Q 130,15 135,12 V 22 Q 130,25 125,22 Z" />

            {/* A+ grade doodle */}
            <path d="M 165,48 L 170,36 L 175,48 M 167,44 H 173 M 178,36 L 182,42 M 184,36 L 180,42" />

            {/* Sparkles */}
            <path d="M 50,30 L 52,33 H 55 L 53,35 L 54,38 L 50,36 L 46,38 L 47,35 L 45,33 H 48 Z" fill="white" transform="scale(0.5) translate(40, 0)" />
            <path d="M 50,30 L 52,33 H 55 L 53,35 L 54,38 L 50,36 L 46,38 L 47,35 L 45,33 H 48 Z" fill="white" transform="scale(0.4) translate(410, 30)" />
          </g>

          {/* Doodles in the yellow section (X from 70% to 100%) */}
          <g stroke="black" strokeWidth="1.1" strokeLinecap="round" fill="none" opacity="0.1">
            {/* Small gear / circle details */}
            <circle cx="85%" cy="20%" r="5" />
            <line x1="85%" y1="12%" x2="85%" y2="28%" />
            <line x1="80%" y1="20%" x2="90%" y2="20%" />
          </g>
        </g>
      </svg>

      {/* 70% Purple Content Overlay */}
      <div className="w-[70%] relative flex flex-col justify-center pl-6 pr-2 py-2 overflow-hidden z-10">
        {/* Repeating diagonal stripes texture */}
        <div 
          className="absolute inset-0 opacity-[0.06] pointer-events-none" 
          style={{
            backgroundImage: 'repeating-linear-gradient(45deg, #ffffff 0px, #ffffff 2px, transparent 2px, transparent 8px)'
          }}
        />
        
        <div className="text-left min-w-0 flex flex-col justify-center">
          <p className="text-[13px] font-black text-[#facc15] uppercase tracking-[0.08em] leading-none mb-1.5">Campusmobility-SU</p>
          <p className="text-[9.5px] font-extrabold text-zinc-150 leading-snug line-clamp-2 pr-1">
            {slogan}
          </p>
        </div>
      </div>

      {/* 30% Yellow Content Overlay */}
      <div className="w-[30%] relative flex flex-col justify-center items-center px-3 py-2 overflow-hidden z-10">
        {/* Repeating stripes texture */}
        <div 
          className="absolute inset-0 opacity-[0.05] pointer-events-none" 
          style={{
            backgroundImage: 'repeating-linear-gradient(-45deg, #000000 0px, #000000 2px, transparent 2px, transparent 8px)'
          }}
        />

        <div className="text-center">
          <p className="text-[8px] font-mono font-black tracking-wider text-purple-950/65 uppercase leading-none">CODE</p>
          <p className="text-[10px] font-mono font-black text-purple-950 mt-1 tracking-tight leading-none">CM-SU-2026</p>
          <div className="mt-1.5 bg-purple-950 text-[#facc15] text-[7px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded border border-purple-950/20 shadow-sm leading-none animate-pulse">
            REDEEM
          </div>
        </div>

        {/* Small floating close button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClose(e);
          }}
          className="absolute top-2 right-2 w-5 h-5 rounded-full bg-purple-950/10 hover:bg-purple-950/20 flex items-center justify-center text-purple-950 hover:text-black transition-colors"
        >
          <X size={10} className="stroke-[3]" />
        </button>
      </div>

      {/* Perforation Line */}
      <div className="absolute left-[70%] top-2 bottom-2 w-[1px] border-l border-dashed border-purple-950/25 z-20 pointer-events-none" />
    </motion.div>
  );
}
