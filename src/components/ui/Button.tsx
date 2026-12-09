import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'light' | 'burgundy' | 'outline' | 'ghost' | 'icon';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  magnetic?: boolean;
  loading?: boolean;
  disabled?: boolean;
  href?: string;
  onClick?: React.MouseEventHandler<HTMLButtonElement | HTMLAnchorElement>;
  type?: 'button' | 'submit' | 'reset';
  className?: string;
  children: React.ReactNode;
  ariaLabel?: string;
  title?: string;
}

const VARIANT_CLASSES: Record<ButtonVariant, { base: string; sweep: string }> = {
  primary: {
    base: 'bg-[#C97848] text-white border border-[#C97848] shadow-[0_10px_28px_rgba(201,120,72,0.32)]',
    sweep: 'bg-[#B36235]',
  },
  light: {
    base: 'bg-[#F5EFE4] text-[#15221B] border border-[#F5EFE4] shadow-[0_10px_30px_rgba(0,0,0,0.22)]',
    sweep: 'bg-[#E6B98A]',
  },
  burgundy: {
    base: 'bg-[#8E2934] text-white border border-[#8E2934] shadow-[0_12px_30px_rgba(142,41,52,0.34)]',
    sweep: 'bg-[#A63340]',
  },
  outline: {
    base: 'bg-[#1E3127]/75 text-[#F5EFE4] border border-[#F5EFE4]/20 hover:border-[#E6B98A]/60',
    sweep: 'bg-[#284134]',
  },
  ghost: {
    base: 'bg-transparent text-[#F5EFE4]/85 border border-transparent hover:text-white',
    sweep: 'bg-white/10',
  },
  icon: {
    base: 'bg-[#15221B]/85 text-[#F5EFE4] border border-[#F5EFE4]/18 hover:border-[#E6B98A]/55 backdrop-blur-md',
    sweep: 'bg-[#C97848]',
  },
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[38px] px-4 py-2 text-xs',
  md: 'min-h-[44px] px-5 py-2.5 text-xs sm:text-sm',
  lg: 'min-h-[48px] px-6 py-3.5 text-sm',
};

const ICON_SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'w-9 h-9',
  md: 'w-11 h-11',
  lg: 'w-12 h-12',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  magnetic = false,
  loading = false,
  disabled = false,
  href,
  onClick,
  type = 'button',
  className = '',
  children,
  ariaLabel,
  title,
}) => {
  const elRef = useRef<HTMLButtonElement | HTMLAnchorElement | null>(null);
  const [canMagnet, setCanMagnet] = useState(false);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const springX = useSpring(rawX, { stiffness: 320, damping: 24 });
  const springY = useSpring(rawY, { stiffness: 320, damping: 24 });

  useEffect(() => {
    if (!magnetic) return;
    const fine = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setCanMagnet(fine && !reduced);
  }, [magnetic]);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!canMagnet || !elRef.current || disabled || loading) return;
    const r = elRef.current.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    rawX.set(dx * 0.16);
    rawY.set(dy * 0.16);
  };

  const handleMouseLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  const vStyle = VARIANT_CLASSES[variant];
  const sClass = variant === 'icon' ? ICON_SIZE_CLASSES[size] : SIZE_CLASSES[size];

  const sharedClasses = [
    'group/btn relative inline-flex items-center justify-center gap-2 rounded-full font-semibold overflow-hidden select-none',
    'transition-transform duration-150 active:scale-[0.97]',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B98A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#15221B]',
    disabled || loading ? 'opacity-50 cursor-not-allowed pointer-events-none' : 'cursor-pointer',
    vStyle.base,
    sClass,
    className,
  ].join(' ');

  const innerContent = (
    <>
      {/* Sweep-in hover background */}
      <span
        aria-hidden="true"
        className={`absolute inset-0 -translate-x-full group-hover/btn:translate-x-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${vStyle.sweep}`}
      />
      {/* Content */}
      <span
        className={`relative z-10 inline-flex items-center justify-center gap-2 transition-opacity ${
          loading ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {children}
      </span>
      {loading && (
        <span className="absolute inset-0 z-20 flex items-center justify-center">
          <Loader2 className="w-4 h-4 animate-spin" />
        </span>
      )}
    </>
  );

  if (href) {
    return (
      <motion.a
        ref={elRef as React.Ref<HTMLAnchorElement>}
        href={href}
        onClick={onClick}
        style={canMagnet ? { x: springX, y: springY } : undefined}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        aria-label={ariaLabel}
        title={title}
        className={sharedClasses}
      >
        {innerContent}
      </motion.a>
    );
  }

  return (
    <motion.button
      ref={elRef as React.Ref<HTMLButtonElement>}
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      style={canMagnet ? { x: springX, y: springY } : undefined}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      aria-label={ariaLabel}
      title={title}
      className={sharedClasses}
    >
      {innerContent}
    </motion.button>
  );
};
