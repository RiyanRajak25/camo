"use client";

import React, { useEffect, useRef } from "react";
import { gsap } from "gsap";

export const SpeederLoader: React.FC = () => {
  const carGroupRef = useRef<SVGGElement>(null);

  useEffect(() => {
    if (!carGroupRef.current) return;

    // Smooth suspension bounce — entire car group moves together
    gsap.to(carGroupRef.current, {
      y: 1.2,
      duration: 0.85,
      ease: "sine.inOut",
      repeat: -1,
      yoyo: true,
    });

    // Very subtle forward pitch (nose slightly down when accelerating right)
    gsap.to(carGroupRef.current, {
      rotation: 0.4,
      transformOrigin: "80px 40px",
      duration: 1.6,
      ease: "power1.inOut",
      repeat: -1,
      yoyo: true,
    });
  }, []);

  return (
    <div className="relative h-20 w-full overflow-hidden flex items-center justify-center pointer-events-none select-none">
      {/* Compact canvas */}
      <div className="relative w-[160px] h-[60px]">

        {/* ── Speed trails emerging from the rear (left side) ── */}
        <div className="absolute left-0 top-[72%] -translate-y-1/2 flex flex-col gap-[5px]">
          <div className="h-[2px] w-20 bg-emerald-400/30 rounded-full animate-[exhaust_0.6s_linear_infinite]" />
          <div className="h-[1.5px] w-14 bg-emerald-500/20 rounded-full animate-[exhaust_0.9s_linear_infinite] [animation-delay:0.3s]" />
        </div>

        {/* ── Road lines (right to left, car moves right) ── */}
        <div className="absolute inset-x-0 bottom-[6px] pointer-events-none flex flex-col gap-[4px]">
          <div className="h-[1px] w-full bg-emerald-500/15 animate-[road_0.8s_linear_infinite]" />
          <div className="h-[1px] w-full bg-emerald-500/10 animate-[road_0.6s_linear_infinite] [animation-delay:0.2s]" />
        </div>

        {/* ── The Car SVG ── */}
        <svg
          viewBox="0 0 220 75"
          className="w-full h-full drop-shadow-[0_8px_24px_rgba(16,185,129,0.35)]"
          preserveAspectRatio="xMidYMid meet"
        >
          {/* Ground shadow */}
          <ellipse cx="110" cy="68" rx="95" ry="4" fill="rgba(0,0,0,0.18)" />

          {/* ── Animated group: body + wheels move together ── */}
          <g ref={carGroupRef}>

            {/* ════ CAR BODY ════
                Reference shape:
                  - Vertical flat back on the LEFT  (x=18)
                  - Flat roof going right            (y=12)
                  - Short sloped windshield          (drops from y=12 to y=28 over ~30px)
                  - Short front hood                 (y=28, runs to ~x=200)
                  - Front bumper drops down          (x=200 to x=205)
                  - Flat undercarriage               (y=57)
                  - Wheel arches cut into bottom
            */}
            <path
              d={`
                M 18 57
                L 18 28
                C 18 12, 30 12, 50 12
                L 140 12
                C 158 12, 170 20, 178 28
                L 205 28
                C 210 28, 212 31, 212 36
                L 212 57
                L 190 57
                A 14 14 0 0 0 162 57
                L 72 57
                A 14 14 0 0 0 44 57
                L 18 57 Z
              `}
              fill="rgb(0, 212, 146)"
            />

            {/* ════ WINDOWS ════
                Two panes: rear (large trapezoid) + front (sloped triangle)
                separated by a B-pillar
            */}
            {/* Rear window pane — large, nearly rectangular */}
            <path
              d="M 48 15 L 128 15 L 128 27 L 36 27 C 36 20, 42 15, 48 15 Z"
              fill="rgba(0,0,0,0.5)"
            />
            {/* Front window pane — sloped parallelogram */}
            <path
              d="M 133 15 L 158 15 C 168 15, 176 22, 178 27 L 133 27 Z"
              fill="rgba(0,0,0,0.5)"
            />

            {/* B-pillar (divider between windows) */}
            <rect x="129" y="13" width="3" height="15" fill="rgb(0, 212, 146)" />

            {/* ════ LIGHTS ════ */}
            {/* Rear taillight — white vertical bar on left edge */}
            <rect x="15" y="34" width="4" height="12" rx="1" fill="white" opacity="0.9" />
            {/* Front headlight — amber on right edge, pulsing */}
            <rect x="208" y="33" width="4" height="10" rx="1" fill="#f59e0b" className="animate-pulse" />

            {/* ════ WHEELS ════
                Rear wheel: cx=57, cy=57
                Front wheel: cx=176, cy=57
                Both r=13 (large, prominent like the reference)
            */}
            <g className="wheels">
              {/* Rear wheel */}
              <circle cx="57" cy="57" r="13" fill="#0a0a0a" />
              <g
                className="animate-[spin_0.35s_linear_infinite]"
                style={{ transformOrigin: "57px 57px" }}
              >
                {/* Spokes */}
                <line x1="57" y1="46" x2="57" y2="68" stroke="rgba(160,160,160,0.5)" strokeWidth="1.5" />
                <line x1="46" y1="57" x2="68" y2="57" stroke="rgba(160,160,160,0.5)" strokeWidth="1.5" />
                <line x1="49.2" y1="49.2" x2="64.8" y2="64.8" stroke="rgba(160,160,160,0.5)" strokeWidth="1.5" />
                <line x1="64.8" y1="49.2" x2="49.2" y2="64.8" stroke="rgba(160,160,160,0.5)" strokeWidth="1.5" />
              </g>
              {/* Hubcap */}
              <circle cx="57" cy="57" r="4" fill="rgb(0, 212, 146)" />

              {/* Front wheel */}
              <circle cx="176" cy="57" r="13" fill="#0a0a0a" />
              <g
                className="animate-[spin_0.35s_linear_infinite]"
                style={{ transformOrigin: "176px 57px" }}
              >
                {/* Spokes */}
                <line x1="176" y1="46" x2="176" y2="68" stroke="rgba(160,160,160,0.5)" strokeWidth="1.5" />
                <line x1="165" y1="57" x2="187" y2="57" stroke="rgba(160,160,160,0.5)" strokeWidth="1.5" />
                <line x1="168.2" y1="49.2" x2="183.8" y2="64.8" stroke="rgba(160,160,160,0.5)" strokeWidth="1.5" />
                <line x1="183.8" y1="49.2" x2="168.2" y2="64.8" stroke="rgba(160,160,160,0.5)" strokeWidth="1.5" />
              </g>
              {/* Hubcap */}
              <circle cx="176" cy="57" r="4" fill="rgb(0, 212, 146)" />
            </g>

          </g>
        </svg>

      </div>

      <style>{`
        @keyframes exhaust {
          0%   { transform: translateX(0px);    opacity: 0;   }
          30%  { opacity: 0.6; }
          100% { transform: translateX(-120px); opacity: 0;   }
        }
        @keyframes road {
          0%   { transform: translateX(0%);    opacity: 0;   }
          10%  { opacity: 1; }
          90%  { opacity: 1; }
          100% { transform: translateX(-100%); opacity: 0;   }
        }
        @keyframes spin {
          from { transform: rotate(0deg);   }
          to   { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};
