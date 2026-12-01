import React from 'react';
import { FRANCHISE_MAP } from '../data/franchises';
import { FranchiseId } from '../types/auction';

interface FranchiseLogoProps {
  id: FranchiseId;
  size?: number;
  className?: string;
}

export const FranchiseLogo: React.FC<FranchiseLogoProps> = ({
  id,
  size = 44,
  className = '',
}) => {
  const meta = FRANCHISE_MAP[id];
  const gradId = `shield-grad-${id}`;
  const textColor = id === 'CSK' ? '#0B1120' : '#FFFFFF';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 drop-shadow-md ${className}`}
      aria-label={meta.name}
    >
      <defs>
        <linearGradient id={gradId} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={meta.color} />
          <stop offset="100%" stopColor={meta.secondaryColor} />
        </linearGradient>
      </defs>

      {/* Outer championship shield */}
      <path
        d="M32 4L56 13V31C56 45.5 45.2 55.8 32 60C18.8 55.8 8 45.5 8 31V13L32 4Z"
        fill={`url(#${gradId})`}
        stroke="#F59E0B"
        strokeWidth="2"
      />

      {/* Inner bevel shield */}
      <path
        d="M32 9L51 16.2V30.8C51 42.3 42.3 50.7 32 54.4C21.7 50.7 13 42.3 13 30.8V16.2L32 9Z"
        fill="none"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.2"
      />

      {/* Top crown / star accent */}
      <path
        d="M32 13.5L34.1 17.7L38.7 18.4L35.3 21.6L36.1 26.2L32 24L27.9 26.2L28.7 21.6L25.3 18.4L29.9 17.7L32 13.5Z"
        fill={id === 'CSK' ? '#1E3A8A' : '#FACC15'}
        opacity="0.9"
      />

      {/* Franchise Monogram */}
      <text
        x="32"
        y="42"
        textAnchor="middle"
        fill={textColor}
        fontFamily="Rajdhani, Inter, sans-serif"
        fontWeight="800"
        fontSize={id.length > 3 ? '13.5' : '16'}
        letterSpacing="0.8"
      >
        {id}
      </text>
    </svg>
  );
};
