import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'motion/react';

export function AnimatedProgressRing({
  value,
  size = 54,
  strokeWidth = 5,
  strokeId,
  fromColor = '#7C3AED',
  toColor = '#06B6D4',
}: {
  value: number;
  size?: number;
  strokeWidth?: number;
  strokeId: string;
  fromColor?: string;
  toColor?: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  const targetOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={strokeId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={fromColor} />
            <stop offset="100%" stopColor={toColor} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          className="text-slate-200/80 dark:text-slate-800"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${strokeId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: targetOffset }}
          transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <span className="absolute font-mono tabular-nums text-xs font-bold text-slate-900 dark:text-white">
        {clamped}%
      </span>
    </div>
  );
}

export function AnimatedCounter({ value, suffix = '' }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (!inView) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || value <= 0) {
      setDisplay(value);
      return;
    }

    let raf = 0;
    const duration = 800;
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(value * eased));
      if (progress < 1) {
        raf = requestAnimationFrame(step);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [inView, value]);

  return (
    <span ref={ref} className="font-mono tabular-nums">
      {display}
      {suffix}
    </span>
  );
}

export type FeatureIconVariant =
  | 'adaptive-interview'
  | 'interview-dna'
  | 'resume-intelligence'
  | 'coding-assessment'
  | 'learning-coach'
  | 'evidence-evaluation'
  | 'step-upload'
  | 'step-interview'
  | 'step-profile'
  | 'step-coach';

export function IsometricIcon3D({ variant }: { variant: FeatureIconVariant }) {
  return (
    <motion.div
      whileHover={{ y: -3, rotate: -1 }}
      transition={{ duration: 0.2 }}
      className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-600/12 via-blue-500/10 to-cyan-500/15 dark:from-violet-500/20 dark:via-blue-500/15 dark:to-cyan-500/20 border border-violet-300/50 dark:border-cyan-400/25 flex items-center justify-center shadow-sm shadow-violet-600/10 shrink-0"
    >
      <svg viewBox="0 0 44 44" className="w-7 h-7" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={`grad-${variant}`} x1="4" y1="4" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7C3AED" />
            <stop offset="55%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
        </defs>

        {(variant === 'adaptive-interview' || variant === 'step-interview') && (
          <>
            {/* Layered 3D Audio Capsule & Holographic Wave */}
            <rect x="15" y="7" width="14" height="20" rx="7" fill={`url(#grad-${variant})`} fillOpacity="0.22" stroke={`url(#grad-${variant})`} strokeWidth="2" />
            <path d="M11 21C11 27.075 15.925 32 22 32C28.075 32 33 27.075 33 21" stroke={`url(#grad-${variant})`} strokeWidth="2" strokeLinecap="round" />
            <path d="M22 32V37M16 37H28" stroke="#06B6D4" strokeWidth="2" strokeLinecap="round" />
            <path d="M6 16V22M38 14V24" stroke="#8B5CF6" strokeWidth="2" strokeLinecap="round" />
          </>
        )}

        {(variant === 'interview-dna' || variant === 'step-profile') && (
          <>
            {/* Isometric Double Helix / Radar Prism */}
            <polygon points="22,5 36,13 36,29 22,37 8,29 8,13" fill={`url(#grad-${variant})`} fillOpacity="0.16" stroke={`url(#grad-${variant})`} strokeWidth="2" />
            <polygon points="22,12 30,16.5 30,25.5 22,30 14,25.5 14,16.5" fill="#06B6D4" fillOpacity="0.24" stroke="#06B6D4" strokeWidth="1.75" />
            <circle cx="22" cy="21" r="3" fill="#7C3AED" />
          </>
        )}

        {(variant === 'resume-intelligence' || variant === 'step-upload') && (
          <>
            {/* Stacked Isometric Document Layers + Scan Beam */}
            <rect x="11" y="7" width="20" height="26" rx="4" fill={`url(#grad-${variant})`} fillOpacity="0.18" stroke={`url(#grad-${variant})`} strokeWidth="2" />
            <rect x="15" y="11" width="20" height="26" rx="4" fill="currentColor" className="text-white/75 dark:text-slate-900/75" stroke="#06B6D4" strokeWidth="1.8" />
            <path d="M19 19H31M19 24H28M19 29H25" stroke={`url(#grad-${variant})`} strokeWidth="2" strokeLinecap="round" />
          </>
        )}

        {variant === 'coding-assessment' && (
          <>
            {/* Isometric Code Terminal Cube */}
            <rect x="6" y="9" width="32" height="26" rx="5" fill={`url(#grad-${variant})`} fillOpacity="0.18" stroke={`url(#grad-${variant})`} strokeWidth="2" />
            <path d="M16 17L11 22L16 27M28 17L33 22L28 27M24 15L20 29" stroke={`url(#grad-${variant})`} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}

        {(variant === 'learning-coach' || variant === 'step-coach') && (
          <>
            {/* Ascending 3D Trajectory Steps + Spark Node */}
            <path d="M8 31L16 23L22 27L34 13" stroke={`url(#grad-${variant})`} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M27 13H34V20" stroke="#06B6D4" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="8" y="34" width="28" height="3" rx="1.5" fill={`url(#grad-${variant})`} fillOpacity="0.35" />
            <circle cx="16" cy="23" r="2.5" fill="#7C3AED" />
            <circle cx="22" cy="27" r="2.5" fill="#3B82F6" />
          </>
        )}

        {variant === 'evidence-evaluation' && (
          <>
            {/* Isometric Verification Shield + Rubric Check */}
            <path
              d="M22 6L35 11.5V22.5C35 29.8 29.6 35.6 22 38C14.4 35.6 9 29.8 9 22.5V11.5L22 6Z"
              fill={`url(#grad-${variant})`}
              fillOpacity="0.18"
              stroke={`url(#grad-${variant})`}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M16.5 22L20.2 25.7L28 17.8" stroke="#06B6D4" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
      </svg>
    </motion.div>
  );
}
