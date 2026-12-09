import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface PreloaderProps {
  onComplete: () => void;
}

export const Preloader: React.FC<PreloaderProps> = ({ onComplete }) => {
  const [visible, setVisible] = useState(true);
  const [split, setSplit] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setVisible(false);
      onComplete();
      return;
    }

    // Clock sweep takes ~1.1s, then split curtains open cleanly by ~1.55s (well under 2.5s cap)
    const splitTimer = window.setTimeout(() => setSplit(true), 1050);
    const doneTimer = window.setTimeout(() => {
      setVisible(false);
      onComplete();
    }, 1650);

    // Hard safety cap at 2.3s
    const safetyTimer = window.setTimeout(() => {
      setVisible(false);
      onComplete();
    }, 2300);

    return () => {
      window.clearTimeout(splitTimer);
      window.clearTimeout(doneTimer);
      window.clearTimeout(safetyTimer);
    };
  }, [onComplete]);

  return (
    <AnimatePresence>
      {visible && (
        <div
          className="fixed inset-0 z-50 pointer-events-none overflow-hidden"
          aria-hidden="true"
        >
          {/* Top curtain half */}
          <motion.div
            initial={{ y: 0 }}
            animate={{ y: split ? '-100%' : 0 }}
            transition={{ duration: 0.62, ease: [0.76, 0, 0.24, 1] }}
            className="absolute top-0 left-0 right-0 h-1/2 bg-[#0F1914] border-b border-[#C97848]/20"
          />

          {/* Bottom curtain half */}
          <motion.div
            initial={{ y: 0 }}
            animate={{ y: split ? '100%' : 0 }}
            transition={{ duration: 0.62, ease: [0.76, 0, 0.24, 1] }}
            className="absolute bottom-0 left-0 right-0 h-1/2 bg-[#0F1914] border-t border-[#C97848]/20"
          />

          {/* Center SVG Glockenspiel Clock Dial Sweeping to 12:00 */}
          <motion.div
            initial={{ opacity: 1, scale: 0.96 }}
            animate={{ opacity: split ? 0 : 1, scale: split ? 1.06 : 1 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 flex flex-col items-center justify-center gap-4"
          >
            <div className="relative w-24 h-24">
              <svg viewBox="0 0 120 120" className="w-full h-full">
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="rgba(230,185,138,0.22)"
                  strokeWidth="2"
                />
                <motion.circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="#C97848"
                  strokeWidth="2.5"
                  strokeDasharray="327"
                  initial={{ strokeDashoffset: 327 }}
                  animate={{ strokeDashoffset: 0 }}
                  transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
                  transform="rotate(-90 60 60)"
                />
                {[0, 1, 2, 3].map((i) => (
                  <line
                    key={i}
                    x1="60"
                    y1="14"
                    x2="60"
                    y2="20"
                    stroke="#F5EFE4"
                    strokeWidth="2"
                    transform={`rotate(${i * 90} 60 60)`}
                  />
                ))}
                {/* Hour hand sweeping smoothly to 12:00 */}
                <motion.line
                  x1="60"
                  y1="60"
                  x2="60"
                  y2="34"
                  stroke="#F5EFE4"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  initial={{ rotate: 245, originX: '60px', originY: '60px' }}
                  animate={{ rotate: 360 }}
                  transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
                />
                {/* Minute hand sweeping rapidly to 12:00 */}
                <motion.line
                  x1="60"
                  y1="60"
                  x2="60"
                  y2="22"
                  stroke="#E6B98A"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  initial={{ rotate: 120, originX: '60px', originY: '60px' }}
                  animate={{ rotate: 360 }}
                  transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
                />
                <circle cx="60" cy="60" r="3.5" fill="#C97848" />
              </svg>
            </div>
            <div className="text-center">
              <div className="font-[var(--font-serif)] text-xl font-bold tracking-tight text-[#F5EFE4]">
                Café Glockenspiel
              </div>
              <div className="font-mono text-[10px] tracking-[0.26em] text-[#9AB29D] mt-1">
                MARIENPLATZ 28 · MÜNCHEN
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
