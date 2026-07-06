import React from 'react';
import styled from 'styled-components';
import { motion } from 'motion/react';

/**
 * CaMo Splash Screen
 * All 4 letters in a single wide SVG, rendered in solid theme emerald green.
 * Compact and centered sizing, with readable slow draw animation.
 */
export function SplashScreen() {
  return (
    <motion.div
      key="splash-screen"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.05, filter: 'blur(10px)' }}
      transition={{ duration: 0.6, ease: 'easeInOut' }}
    >
      <StyledSplash>
        {/* Subtle dot-grid background texture */}
        <div className="bg-dots" />

        {/*
          Single SVG, viewBox = "0 0 272 64"
          4 letters × 64px wide + 3 × 8px gap = 272
          Each letter is translated by multiples of 72 (64 + 8 gap)
        */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 272 64"
          className="camo-svg"
        >
          {/* ── C at x=0 ── */}
          <path
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeWidth={6}
            stroke="#10b981"
            d="M 52,14 C 44,4 24,2 12,12 C 0,22 0,42 12,52 C 24,62 44,60 52,50"
            className="dash"
            pathLength={360}
          />

          {/* ── a at x=72 ── */}
          <g transform="translate(72,0)">
            <path
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeWidth={6}
              stroke="#10b981"
              d="M 50,58 L 50,22 C 50,8 14,8 14,36 C 14,58 50,62 50,44"
              className="dash"
              pathLength={360}
            />
          </g>

          {/* ── M at x=144 ── */}
          <g transform="translate(144,0)">
            <path
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeWidth={6}
              stroke="#10b981"
              d="M 4,58 L 4,6 L 32,40 L 60,6 L 60,58"
              className="dash"
              pathLength={360}
            />
          </g>

          {/* ── o at x=216 ── */}
          <g transform="translate(216,0)">
            <path
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeWidth={6.5}
              stroke="#10b981"
              d="M 32 32 m 0 -22 a 22 22 0 1 1 0 44 a 22 22 0 1 1 0 -44"
              className="dash"
              pathLength={360}
            />
          </g>
        </svg>

        {/* Version label */}
        <div className="version-tag">CampusMobility v1.1</div>
      </StyledSplash>
    </motion.div>
  );
}

const StyledSplash = styled.div`
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #000000;
  overflow: hidden;

  /* Subtle dot-grid background */
  .bg-dots {
    position: absolute;
    inset: 0;
    background-image: radial-gradient(circle, rgba(255,255,255,0.05) 1px, transparent 1px);
    background-size: 24px 24px;
    pointer-events: none;
  }

  /* The single wide SVG — sized nicely for a compact centered look */
  .camo-svg {
    position: relative;
    z-index: 1;
    width: min(70vw, 420px);
    height: auto;
  }

  /* Version label */
  .version-tag {
    position: absolute;
    bottom: 2rem;
    font-size: 10px;
    color: #3f3f46;
    font-family: monospace;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    opacity: 0.5;
  }

  /* ── Dash-draw (C, a, M, o) — 7s with long hold ── */
  .dash {
    animation:
      dashArray 7s ease-in-out infinite,
      dashOffset 7s linear infinite;
  }

  /* Draw in (0–35%), hold fully visible (35–75%), erase (75–100%) */
  @keyframes dashArray {
    0%   { stroke-dasharray: 0 1 359 0; }
    35%  { stroke-dasharray: 0 359 1 0; }
    75%  { stroke-dasharray: 0 359 1 0; }
    100% { stroke-dasharray: 359 1 0 0; }
  }

  @keyframes dashOffset {
    0%   { stroke-dashoffset: 365; }
    100% { stroke-dashoffset: 5; }
  }
`;

export default SplashScreen;
