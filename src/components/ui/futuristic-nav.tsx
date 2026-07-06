"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  LayoutDashboard, 
  Route, 
  Orbit, 
  MessagesSquare, 
  CircleUserRound 
} from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { useAuth } from '../../contexts/AuthContext';

interface NavItem {
  id: number;
  icon: React.ReactNode;
  label: string;
  path: string;
  isCenter?: boolean;
}

const items: NavItem[] = [
  { id: 0, icon: <LayoutDashboard size={22} />, label: "Hub", path: "/" },
  { id: 1, icon: <Route size={22} />, label: "Journeys", path: "/history" },
  { id: 2, icon: <Orbit size={34} />, label: "Network", path: "/ride-sharing", isCenter: true },
  { id: 3, icon: <MessagesSquare size={22} />, label: "Support", path: "/support" },
  { id: 4, icon: <CircleUserRound size={22} />, label: "Identity", path: "/profile" },
];

const LumaBar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile } = useAuth();
  const isSubscribed = profile?.subscriptionExpiry && new Date(profile.subscriptionExpiry).getTime() > Date.now();

  const getActiveIndex = () => {
    const idx = items.findIndex(item => item.path === location.pathname);
    return idx >= 0 ? idx : 0;
  };

  const [active, setActive] = useState(getActiveIndex());

  useEffect(() => {
    setActive(getActiveIndex());
  }, [location.pathname]);

  const handleNavigate = (index: number, path: string) => {
    try {
      Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    } catch (e) {}
    setActive(index);
    navigate(path);
  };

  return (
    <div id="lumabar" className="fixed bottom-0 left-1/2 -translate-x-1/2 z-[9999] w-full max-w-[400px] px-4 sm:px-0 pb-[calc(var(--sab)+16px)] transition-all duration-300">
      <div className="relative flex items-center justify-between gap-1 sm:gap-2 bg-black/60 backdrop-blur-3xl rounded-[32px] px-2 sm:px-4 py-2 shadow-2xl border border-white/10 overflow-hidden will-animate">

        {/* Active Indicator Glow */}
        <motion.div
          layoutId="active-indicator"
          className="absolute w-10 h-10 sm:w-12 sm:h-12 bg-emerald-500/40 rounded-full blur-xl -z-10"
          animate={{
            left: `calc(${(active * 100) / items.length}% + ${100 / items.length / 2}%)`,
            translateX: "-50%",
          }}
          transition={{ type: "spring", stiffness: 500, damping: 30, mass: 0.5 }}
        />

        {items.map((item, index) => {
          const isActive = index === active;
          const isPremiumIdentity = item.id === 4 && isSubscribed;
          const iconNode = isPremiumIdentity ? (
            <CircleUserRound size={22} className="text-purple-400" style={{ filter: 'drop-shadow(0 0 8px rgba(168,85,247,0.6))' }} />
          ) : item.icon;

          if (item.isCenter) {
            return (
              <div key={item.id} className="relative flex flex-col items-center group flex-1">
                <motion.button
                  onClick={() => handleNavigate(index, item.path)}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  animate={{
                    scale: isActive ? 1.15 : 1,
                    backgroundColor: isActive ? "rgba(16, 185, 129, 0.2)" : "rgba(255, 255, 255, 0.05)"
                  }}
                  className={`flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-2xl text-emerald-400 relative z-10 border ${isActive ? 'border-emerald-500/50 shadow-[0_0_20px_rgba(16,185,129,0.3)]' : 'border-white/5'}`}
                >
                  {iconNode}
                </motion.button>
              </div>
            );
          }

          return (
            <motion.div key={item.id} className="relative flex flex-col items-center group flex-1">
              <motion.button
                onClick={() => handleNavigate(index, item.path)}
                whileHover={{ scale: 1.1, y: -2 }}
                whileTap={{ scale: 0.95 }}
                animate={{
                  y: isActive ? -4 : 0,
                  color: isActive ? "#10b981" : "#94a3b8"
                }}
                className="flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 relative z-10 transition-colors"
              >
                {iconNode}
              </motion.button>

              {/* Dot Indicator */}
              {isActive && (
                <motion.div
                  layoutId="dot"
                  className="absolute bottom-0 w-1 h-1 bg-emerald-500 rounded-full"
                />
              )}

              {/* Tooltip - Hidden on Mobile */}
              <div className="hidden sm:block">
                <AnimatePresence>
                  <motion.span
                    initial={{ opacity: 0, y: 10 }}
                    whileHover={{ opacity: 1, y: 0 }}
                    className="absolute bottom-full mb-3 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg bg-emerald-500 text-black opacity-0 pointer-events-none transition-opacity whitespace-nowrap shadow-lg"
                  >
                    {item.label}
                  </motion.span>
                </AnimatePresence>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};

export default LumaBar;
