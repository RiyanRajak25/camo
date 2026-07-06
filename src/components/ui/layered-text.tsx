"use client"

import { useEffect, useRef } from "react"
import { gsap } from "gsap"
import type React from "react"

interface LayeredTextProps {
  lines?: Array<{ top: string; bottom: string }>
  fontSize?: string
  fontSizeMd?: string
  lineHeight?: number
  lineHeightMd?: number
  className?: string
}

export function LayeredText({
  lines = [
    { top: "\u00A0", bottom: "SHARE" },
    { top: "SHARE", bottom: "RIDE" },
    { top: "RIDE", bottom: "CAMPUS" },
    { top: "CAMPUS", bottom: "TOGETHER" },
    { top: "TOGETHER", bottom: "PLANET" },
    { top: "PLANET", bottom: "SAVE" },
    { top: "SAVE", bottom: "\u00A0" },
  ],
  fontSize = "110px",
  fontSizeMd = "44px",
  lineHeight = 100,
  lineHeightMd = 45,
  className = "",
}: LayeredTextProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const timelineRef = useRef<gsap.core.Timeline | null>(null)

  const calculateTranslateX = (index: number) => {
    const baseOffset = 45
    const baseOffsetMd = 20
    const centerIndex = Math.floor(lines.length / 2)
    return {
      desktop: (index - centerIndex) * baseOffset,
      mobile: (index - centerIndex) * baseOffsetMd,
    }
  }

  useEffect(() => {
    if (!containerRef.current) return

    const container = containerRef.current
    const items = container.querySelectorAll(".layered-text-item")
    const paragraphs = container.querySelectorAll(".layered-text-p")

    // Clean up any existing timeline
    if (timelineRef.current) {
      timelineRef.current.kill()
    }

    timelineRef.current = gsap.timeline({ 
      paused: true,
      defaults: { duration: 1.5, ease: "expo.out" }
    })

    // 1. Reveal (y-motion)
    timelineRef.current.to(paragraphs, {
      y: window.innerWidth >= 768 ? -lineHeight : -lineHeightMd,
      stagger: 0.12,
    }, 0)

    // 2. Stair Slide (x-motion)
    timelineRef.current.to(items, {
      x: (i) => {
        const tx = calculateTranslateX(i)
        const stairWidth = window.innerWidth >= 768 ? 80 : 40
        return window.innerWidth >= 768 ? tx.desktop + stairWidth : tx.mobile + stairWidth
      },
      stagger: 0.12,
    }, 0)

    // 3. Dynamic Skew (Perspective feel)
    timelineRef.current.to(items, {
      skewX: (i) => (i % 2 === 0 ? "2deg" : "-2deg"),
      scaleY: (i) => (i % 2 === 0 ? 0.7 : 1.4),
      stagger: 0.12,
    }, 0)

    // 4. Opacity Glow
    timelineRef.current.fromTo(items, 
      { opacity: 0.4 },
      { opacity: 1, stagger: 0.12 },
      0
    )

    const handleMouseEnter = () => {
      timelineRef.current?.play()
    }

    const handleMouseLeave = () => {
      timelineRef.current?.reverse()
    }

    // Touch logic for mobile mobile smoothness
    let isTouched = false
    const handleTouchStart = () => {
      isTouched = true
      timelineRef.current?.play()
    }
    
    container.addEventListener("mouseenter", handleMouseEnter)
    container.addEventListener("mouseleave", handleMouseLeave)
    container.addEventListener("touchstart", handleTouchStart, { passive: true })

    return () => {
      container.removeEventListener("mouseenter", handleMouseEnter)
      container.removeEventListener("mouseleave", handleMouseLeave)
      container.removeEventListener("touchstart", handleTouchStart)
      timelineRef.current?.kill()
    }
  }, [lines, lineHeight, lineHeightMd])

  return (
    <div
      ref={containerRef}
      className={`mx-auto font-sans font-black tracking-[-4px] md:tracking-[-1px] uppercase text-white antialiased cursor-pointer select-none layered-text-container ${className}`}
      style={{ 
        fontSize, 
        "--md-font-size": fontSizeMd,
        perspective: "1200px",
        transformStyle: "preserve-3d"
      } as React.CSSProperties}
    >
      <ul className="list-none p-0 m-0 flex flex-col items-center">
        {lines.map((line, index) => {
          const translateX = calculateTranslateX(index)
          return (
            <li
              key={index}
              className={`
                overflow-hidden relative layered-text-item will-change-transform
                ${
                  index % 2 === 0
                    ? "[transform:skew(60deg,-30deg)_scaleY(0.66667)]"
                    : "[transform:skew(0deg,-30deg)_scaleY(1.33333)]"
                }
              `}
              style={
                {
                  height: `${lineHeight}px`,
                  transform: `translateX(${translateX.desktop}px) skew(${index % 2 === 0 ? "60deg, -30deg" : "0deg, -30deg"}) scaleY(${index % 2 === 0 ? "0.66667" : "1.33333"})`,
                  "--md-height": `${lineHeightMd}px`,
                  "--md-translateX": `translateX(${translateX.mobile}px)`,
                  transition: "opacity 0.5s ease",
                  opacity: 0.4
                } as React.CSSProperties
              }
            >
              <p
                className="px-[25px] align-top whitespace-nowrap m-0 layered-text-p sm:px-[15px]"
                style={
                  {
                    height: `${lineHeight}px`,
                    lineHeight: `${lineHeight - 10}px`,
                  } as React.CSSProperties
                }
              >
                {line.top}
              </p>
              <p
                className="px-[25px] align-top whitespace-nowrap m-0 layered-text-p sm:px-[15px]"
                style={
                  {
                    height: `${lineHeight}px`,
                    lineHeight: `${lineHeight - 10}px`,
                  } as React.CSSProperties
                }
              >
                {line.bottom}
              </p>
            </li>
          )
        })}
      </ul>
      <style>{`
        @media (max-width: 767px) {
          .layered-text-container {
            font-size: var(--md-font-size) !important;
          }
          .layered-text-item {
            height: var(--md-height) !important;
          }
          .layered-text-p {
            height: var(--md-height) !important;
            line-height: calc(var(--md-height) - 4px) !important;
          }
        }
      `}</style>
    </div>
  )
}
