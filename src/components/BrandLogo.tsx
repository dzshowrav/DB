import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
  color?: string;
}

export function BrandLogo({ size = 28, className = "", color = "#d08970" }: BrandLogoProps) {
  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 100 100" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      id="brand-logo-svg"
    >
      {/* Central rings */}
      <circle cx="50" cy="50" r="10" stroke={color} strokeWidth="4.5" />
      <circle cx="50" cy="50" r="3.5" fill={color} />

      {/* Arm 1: Straight UP */}
      <line x1="50" y1="40" x2="50" y2="20" stroke={color} strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="50" cy="20" r="5.5" stroke={color} strokeWidth="3.5" fill="#15171a" />

      {/* Arm 2: UP-RIGHT (approx 30 deg) */}
      <line x1="58.6" y1="45" x2="73" y2="33" stroke={color} strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="73" cy="33" r="5.5" stroke={color} strokeWidth="3.5" fill="#15171a" />

      {/* Arm 3: RIGHT (approx 0 deg) */}
      <line x1="60" y1="50" x2="78" y2="50" stroke={color} strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="78" cy="50" r="5.5" stroke={color} strokeWidth="3.5" fill="#15171a" />

      {/* Arm 4: DOWN-RIGHT (approx 315 deg/320 deg) */}
      <line x1="57" y1="57" x2="70" y2="76" stroke={color} strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="70" cy="76" r="5.5" stroke={color} strokeWidth="3.5" fill="#15171a" />

      {/* Arm 5: DOWN-LEFT (approx 220 deg) */}
      <line x1="43" y1="57" x2="26" y2="66" stroke={color} strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="26" cy="66" r="5.5" stroke={color} strokeWidth="3.5" fill="#15171a" />

      {/* Arm 6: UP-LEFT (approx 145 deg) */}
      <line x1="43" y1="43" x2="28" y2="34" stroke={color} strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="28" cy="34" r="5.5" stroke={color} strokeWidth="3.5" fill="#15171a" />
    </svg>
  );
}
