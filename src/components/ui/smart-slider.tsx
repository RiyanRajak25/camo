"use client";

import React, { useState, useEffect, useRef } from 'react';
import { motion, useMotionValue, useTransform } from 'motion/react';
import { ChevronRight } from 'lucide-react';

interface SmartSliderProps {
  onConfirm: () => void;
  theme?: 'green' | 'amber' | 'red' | 'purple' | 'minimal-light' | 'minimal-dark';
  label?: string;
  successText?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  lightMode?: boolean;
}

export const SmartSlider: React.FC<SmartSliderProps> = ({
  onConfirm,
  theme = 'green',
  label = 'Slide to Confirm',
  successText = 'Confirmed ✓',
  icon,
  lightMode = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const x = useMotionValue(0);

  useEffect(() => {
    const measure = () => {
      if (containerRef.current) {
        const w = containerRef.current.offsetWidth;
        if (w > 0) setContainerWidth(w);
      }
    };

    measure();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      ro = new ResizeObserver(measure);
      ro.observe(containerRef.current);
    }

    window.addEventListener('resize', measure);

    const t1 = setTimeout(measure, 100);
    const t2 = setTimeout(measure, 400);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const trackBorder = lightMode
    ? (theme === 'green' 
        ? '1px solid rgba(34, 197, 94, 0.4)' 
        : theme === 'red' 
          ? '1px solid rgba(239, 68, 68, 0.4)' 
          : theme === 'amber'
            ? '1px solid rgba(245, 158, 11, 0.4)'
            : '1px solid rgba(0, 0, 0, 0.15)')
    : (theme === 'green' 
        ? '1px solid rgba(34, 197, 94, 0.2)' 
        : theme === 'red' 
          ? '1px solid rgba(239, 68, 68, 0.2)' 
          : theme === 'amber'
            ? '1px solid rgba(245, 158, 11, 0.2)'
            : theme === 'minimal-light'
              ? '1px solid rgba(255, 255, 255, 0.1)'
              : theme === 'minimal-dark'
                ? '1px solid rgba(255, 255, 255, 0.05)'
                : '1px solid rgba(168, 85, 247, 0.2)');
      
  const thumbBgColor = theme === 'green' 
    ? '#16a34a' 
    : theme === 'red' 
      ? '#dc2626' 
      : theme === 'amber'
        ? '#d97706'
        : theme === 'minimal-light'
          ? '#ffffff'
          : theme === 'minimal-dark'
            ? '#27272a'
            : '#7c3aed';
      
  const thumbShadow = '0 4px 12px rgba(0, 0, 0, 0.4)';
      
  const successColor = theme === 'green' 
    ? '#16a34a' 
    : theme === 'red' 
      ? '#dc2626' 
      : theme === 'amber'
        ? '#d97706'
        : theme === 'minimal-light'
          ? '#ffffff'
          : theme === 'minimal-dark'
            ? '#27272a'
            : '#7c3aed';

  const trackBgStyle = lightMode
    ? (theme === 'green'
        ? 'rgba(34, 197, 94, 0.08)'
        : theme === 'red'
          ? 'rgba(239, 68, 68, 0.08)'
          : theme === 'amber'
            ? 'rgba(245, 158, 11, 0.08)'
            : 'rgba(0, 0, 0, 0.04)')
    : '#1b1c21';

  const trackBgImage = undefined;

  const labelColor = lightMode
    ? (theme === 'green'
        ? '#15803d'
        : theme === 'red'
          ? '#b91c1c'
          : theme === 'amber'
            ? '#b45309'
            : '#27272a')
    : 'rgba(255, 255, 255, 0.75)';


  const thumbWidth = 44;
  const padding = 4;
  const maxDrag = Math.max(0, containerWidth - thumbWidth - (padding * 2));

  const opacity = useTransform(x, [0, maxDrag * 0.8], [1, 0]);

  const handleDragEnd = (_e: any, info: any) => {
    setIsDragging(false);
    const reachedThreshold = maxDrag > 20 && (info.offset.x >= maxDrag * 0.95);

    if (reachedThreshold) {
      setIsConfirmed(true);
      if (navigator.vibrate) navigator.vibrate(50);
      onConfirm();
      setTimeout(() => {
        setIsConfirmed(false);
        x.set(0);
      }, 2000);
    } else {
      x.set(0);
    }
  };

  const handleDragStart = () => {
    setIsDragging(true);
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-[52px] rounded-[99px] overflow-hidden transition-all duration-300 ${isConfirmed ? 'scale-[1.02]' : ''} will-animate`}
      style={{
        backgroundColor: trackBgStyle,
        backgroundImage: trackBgImage,
        border: trackBorder
      }}
    >
      {!isConfirmed && isDragging && (
        <div
          className="absolute inset-0 pointer-events-none z-0"
          style={{
            background: theme === 'red'
              ? 'linear-gradient(90deg, transparent 0%, rgba(239, 68, 68, 0.15) 50%, transparent 100%)'
              : theme === 'amber'
                ? 'linear-gradient(90deg, transparent 0%, rgba(245, 158, 11, 0.15) 50%, transparent 100%)'
                : theme === 'purple'
                  ? 'linear-gradient(90deg, transparent 0%, rgba(168, 85, 247, 0.15) 50%, transparent 100%)'
                  : theme === 'minimal-light'
                    ? 'linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.1) 50%, transparent 100%)'
                    : theme === 'minimal-dark'
                      ? 'linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.05) 50%, transparent 100%)'
                      : 'linear-gradient(90deg, transparent 0%, rgba(34,197,94,0.12) 50%, transparent 100%)',
          }}
        />
      )}

      {/* Removed hand-drawn blueprints and route doodles */}

      <motion.div
        className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none"
        style={{ opacity: isConfirmed ? 0 : opacity }}
      >
        <span className="font-dm font-semibold text-[13px] tracking-wider uppercase" style={{ color: labelColor }}>
          {label}
        </span>
      </motion.div>

      <div
        className="absolute inset-0 flex items-center justify-center transition-opacity duration-200 z-10 pointer-events-none"
        style={{ opacity: isConfirmed ? 1 : 0 }}
      >
        <span 
          className="font-dm font-semibold text-[13px] tracking-wider uppercase"
          style={{ color: theme === 'minimal-light' ? '#09090b' : '#ffffff' }}
        >
          {successText}
        </span>
      </div>

      <motion.div
        drag={!isConfirmed ? "x" : false}
        dragConstraints={{ left: 0, right: maxDrag }}
        dragElastic={0}
        dragMomentum={false}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        animate={{
          width: isConfirmed ? containerWidth - (padding * 2) : thumbWidth,
          backgroundColor: isConfirmed ? successColor : undefined
        }}
        transition={{ type: "spring", stiffness: 300, damping: 25, duration: 0.35 }}
        className="absolute flex items-center justify-center z-20 overflow-visible"
        style={{
          x,
          left: padding,
          top: padding,
          height: '44px',
          borderRadius: '99px',
          backgroundImage: isConfirmed ? undefined : `linear-gradient(${thumbBgColor}, ${thumbBgColor})`,
          boxShadow: thumbShadow,
          cursor: isConfirmed ? 'default' : 'grab',
          touchAction: 'none'
        }}
      >
        <div
          className="flex items-center shrink-0 w-[44px] justify-center absolute left-0 h-full origin-center"
          style={{
            animation: isConfirmed ? 'confirmBurst 0.3s ease-out forwards' : isDragging ? 'dragVibrate 0.08s linear infinite' : 'none'
          }}
        >
          {icon || (
            <div className="flex">
              <ChevronRight size={18} className={`${theme === 'minimal-light' ? 'text-zinc-950' : 'text-white'} ml-1`} />
              <ChevronRight size={18} className={`${theme === 'minimal-light' ? 'text-zinc-950/50' : 'text-white/50'} -ml-3`} />
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
