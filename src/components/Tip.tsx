import React from 'react';

interface TipProps {
  text: string;
  children: React.ReactNode;
  className?: string;
  position?: 'top' | 'bottom';
  align?: 'left' | 'right';
}

export const Tip: React.FC<TipProps> = ({
  text,
  children,
  className = '',
  position = 'top',
  align = 'left',
}) => (
  <div className={`relative group ${className}`}>
    {children}
    <div
      role="tooltip"
      className={`shell-tip pointer-events-none absolute z-30 w-max max-w-[240px] rounded-md bg-slate-900 text-[#faf9f6] border border-slate-700/80 px-2.5 py-1 text-[11px] leading-snug shadow-md opacity-0 group-hover:opacity-100 transition-opacity duration-150 ${
        align === 'right' ? 'right-0' : 'left-0'
      } ${
        position === 'bottom'
          ? 'top-full mt-1.5'
          : '-top-2 -translate-y-full'
      }`}
    >
      {text}
    </div>
  </div>
);
