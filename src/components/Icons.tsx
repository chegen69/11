import React from 'react';

export function AamozaCrest({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="goldRing" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFE28A" />
          <stop offset="55%" stopColor="#F5C451" />
          <stop offset="100%" stopColor="#B87614" />
        </linearGradient>
        <linearGradient id="tealCore" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#14635A" />
          <stop offset="100%" stopColor="#082E29" />
        </linearGradient>
      </defs>
      {/* Octagonal Shamseh star */}
      <polygon
        points="48,4 61,17 79,17 79,35 92,48 79,61 79,79 61,79 48,92 35,79 17,79 17,61 4,48 17,35 17,17 35,17"
        fill="url(#goldRing)"
        stroke="#4D2F04"
        strokeWidth="2.5"
      />
      <circle cx="48" cy="48" r="31" fill="url(#tealCore)" stroke="#FFE28A" strokeWidth="2.5" />
      {/* Persian arch / book motif */}
      <path
        d="M32 58 V41 C32 33 48 26 48 26 C48 26 64 33 64 41 V58 C57 54 51 54 48 58 C45 54 39 54 32 58 Z"
        fill="#FBF4E4"
        stroke="#F5C451"
        strokeWidth="2"
      />
      <line x1="48" y1="29" x2="48" y2="57" stroke="#14635A" strokeWidth="2" strokeLinecap="round" />
      <circle cx="48" cy="18" r="3" fill="#FFF3C4" />
    </svg>
  );
}

export function CoinEmblem({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="#F5C451" stroke="#5A3905" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="7.5" fill="#FFD966" stroke="#B67512" strokeWidth="1.2" />
      <path d="M12 7 L15 12 L12 17 L9 12 Z" fill="#9E6209" />
      <path d="M12 8.2 L13.8 12 L12 15.8 L10.2 12 Z" fill="#FFF3C4" />
    </svg>
  );
}

export function StarEmblem({
  filled,
  className = 'w-6 h-6',
}: {
  filled: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 2.4 L14.9 8.4 L21.5 9.3 L16.7 13.9 L17.9 20.5 L12 17.3 L6.1 20.5 L7.3 13.9 L2.5 9.3 L9.1 8.4 Z"
        fill={filled ? '#F5C451' : 'rgba(255,255,255,0.12)'}
        stroke={filled ? '#6A4304' : 'rgba(255,255,255,0.28)'}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
