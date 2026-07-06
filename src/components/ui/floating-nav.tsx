"use client";

import React, { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { Home, ClipboardList, Users, MessageSquare, User } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";

interface NavItem {
  id: string;
  icon: React.ReactNode;
  label: string;
  path: string;
}

const items: NavItem[] = [
  { id: "home", icon: <Home size={22} />, label: "Home", path: "/" },
  { id: "trips", icon: <ClipboardList size={22} />, label: "History", path: "/history" },
  { id: "share", icon: <Users size={22} />, label: "Share", path: "/ride-sharing" },
  { id: "support", icon: <MessageSquare size={22} />, label: "Support", path: "/support" },
  { id: "profile", icon: <User size={22} />, label: "Profile", path: "/profile" },
];

const FloatingNav = () => {
  const navigate = useNavigate();
  const location = useLocation();
  
  const getActiveIndex = () => {
    const idx = items.findIndex(item => item.path === location.pathname);
    return idx >= 0 ? idx : 0;
  };

  const [active, setActive] = useState(getActiveIndex());
  const [indicatorStyle, setIndicatorStyle] = useState({ width: 0, left: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    setActive(getActiveIndex());
  }, [location.pathname]);

  // Update indicator position when active changes or resize
  useEffect(() => {
    const updateIndicator = () => {
      if (btnRefs.current[active] && containerRef.current) {
        const btn = btnRefs.current[active];
        const container = containerRef.current;
        if (!btn) return;
        const btnRect = btn.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();

        setIndicatorStyle({
          width: btnRect.width - 8, // slight padding adjustment
          left: btnRect.left - containerRect.left + 4,
        });
      }
    };

    updateIndicator();
    // Use a small timeout to ensure layout has settled
    const timeout = setTimeout(updateIndicator, 100);
    window.addEventListener("resize", updateIndicator);
    return () => {
      window.removeEventListener("resize", updateIndicator);
      clearTimeout(timeout);
    };
  }, [active]);

  const handleNavigate = (index: number, path: string) => {
    setActive(index);
    navigate(path);
  };

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999] w-full max-w-lg px-4">
      <div
        ref={containerRef}
        className="relative flex items-center justify-between bg-black/60 dark:bg-black/80 backdrop-blur-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] rounded-full px-2 py-2 border border-white/10 overflow-hidden"
      >
        {/* ── Active Indicator Glow (Luma Effect) ── */}
        <motion.div
          animate={{
            left: indicatorStyle.left + indicatorStyle.width / 2,
          }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
          className="absolute top-1/2 -translate-y-1/2 w-16 h-16 bg-emerald-500/30 rounded-full blur-2xl pointer-events-none"
        />

        {items.map((item, index) => (
          <button
            key={item.id}
            ref={(el) => { btnRefs.current[index] = el; }}
            onClick={() => handleNavigate(index, item.path)}
            className={`relative flex flex-col items-center justify-center flex-1 px-2 py-2 text-sm font-medium transition-colors duration-300 z-10 ${
              active === index ? "text-emerald-400" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <motion.div 
              animate={{ 
                scale: active === index ? 1.2 : 1,
                y: active === index ? -2 : 0
              }}
              transition={{ type: "spring", stiffness: 400, damping: 20 }}
            >
              {item.icon}
            </motion.div>
            <span className="text-[10px] mt-1 hidden sm:block font-bold uppercase tracking-tight">{item.label}</span>
          </button>
        ))}

        {/* ── Sliding Active Pill ── */}
        <motion.div
          animate={indicatorStyle}
          transition={{ type: "spring", stiffness: 400, damping: 32 }}
          className="absolute top-1.5 bottom-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20"
        />
      </div>
    </div>
  );
};

export default FloatingNav;
