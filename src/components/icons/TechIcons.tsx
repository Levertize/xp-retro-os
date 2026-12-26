import React from 'react';

export interface TechIconProps {
  name: string;
  size?: number;
  className?: string;
}

export function TechIcon({
  name,
  size = 16,
  className = '',
}: TechIconProps): React.ReactElement {
  const key = name.trim().toLowerCase();
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 16 16',
    'aria-hidden': true as const,
    className: `shrink-0 ${className}`.trim(),
  };

  if (key.includes('typescript')) {
    return (
      <svg {...common}>
        <rect x="1" y="1" width="14" height="14" rx="2" fill="#3178C6" />
        <path d="M4.2 7.2h4.2v1.2H6.9V13H5.6V8.4H4.2V7.2Z" fill="#FFFFFF" />
        <path
          d="M9.1 11.4c.4.3 1 .5 1.6.5.6 0 1-.2 1-.6 0-.4-.3-.5-1-.8-1-.3-1.6-.8-1.6-1.7 0-1 .8-1.7 2-1.7.7 0 1.3.2 1.7.4l-.4 1.1c-.3-.2-.7-.3-1.2-.3-.5 0-.8.2-.8.5 0 .3.3.5 1.1.8 1 .4 1.6.9 1.6 1.8 0 1-.8 1.8-2.2 1.8-.8 0-1.5-.2-2-.5l.2-1.3Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (key.includes('javascript')) {
    return (
      <svg {...common}>
        <rect x="1" y="1" width="14" height="14" rx="2" fill="#F7DF1E" stroke="#C7B000" strokeWidth="0.6" />
        <path d="M6.4 7.1h1.3v4c0 1.4-.7 2.1-1.9 2.1-.6 0-1.1-.1-1.4-.3l.3-1.1c.2.1.5.2.8.2.5 0 .9-.2.9-1V7.1Z" fill="#191B24" />
        <path
          d="M9 11.4c.4.3 1 .5 1.6.5.6 0 1-.2 1-.6 0-.4-.3-.5-1-.8-1-.3-1.6-.8-1.6-1.7 0-1 .8-1.7 2-1.7.7 0 1.3.2 1.6.4l-.4 1.1c-.3-.2-.7-.3-1.2-.3-.5 0-.8.2-.8.5 0 .3.3.5 1.1.8 1 .4 1.6.9 1.6 1.8 0 1-.8 1.8-2.2 1.8-.8 0-1.5-.2-2-.5l.3-1.3Z"
          fill="#191B24"
        />
      </svg>
    );
  }

  if (key.includes('kotlin')) {
    return (
      <svg {...common}>
        <polygon points="2,2 14,2 8,8 14,14 2,14" fill="#7F52FF" />
        <polygon points="2,2 9,2 2,9" fill="#0095D5" />
        <polygon points="8,8 14,2 9,2 2,9 2,14" fill="#E44857" opacity="0.88" />
      </svg>
    );
  }

  if (key.includes('php')) {
    return (
      <svg {...common}>
        <ellipse cx="8" cy="8" rx="7.2" ry="4.8" fill="#777BB4" stroke="#4F5B93" strokeWidth="0.7" />
        <text
          x="8"
          y="10.2"
          textAnchor="middle"
          fontSize="6.1"
          fontWeight="700"
          fontFamily="sans-serif"
          fill="#FFFFFF"
        >
          php
        </text>
      </svg>
    );
  }

  if (key.includes('python')) {
    return (
      <svg {...common}>
        <path d="M8 1.5c-2.5 0-2.4 1.1-2.4 1.1v1.2h2.5v.5H4.4S2.5 4.1 2.5 6.8s1.6 2.6 1.6 2.6h1v-1.3s-.1-1.6 1.6-1.6h2.6s1.5 0 1.5-1.5V2.8s.2-1.3-2.8-1.3Z" fill="#3776AB" />
        <circle cx="6.7" cy="2.9" r="0.55" fill="#FFFFFF" />
        <path d="M8 14.5c2.5 0 2.4-1.1 2.4-1.1v-1.2H7.9v-.5h3.7s1.9.2 1.9-2.5-1.6-2.6-1.6-2.6h-1v1.3s.1 1.6-1.6 1.6H6.7s-1.5 0-1.5 1.5v2.2s-.2 1.3 2.8 1.3Z" fill="#FFD43B" stroke="#C99A00" strokeWidth="0.35" />
        <circle cx="9.3" cy="13.1" r="0.55" fill="#191B24" />
      </svg>
    );
  }

  if (key.includes('html')) {
    return (
      <svg {...common}>
        <polygon points="2.2,1.5 13.8,1.5 12.7,13.2 8,14.6 3.3,13.2" fill="#E34F26" />
        <polygon points="8,2.6 12.6,2.6 11.7,12.3 8,13.4" fill="#EF652A" />
        <path d="M4.8 4.4h6.4l-.2 1.4H6.3l.1 1.4h4.4l-.4 4.1-2.4.7-2.4-.7-.2-1.9h1.4l.1 1 1.1.3 1.1-.3.1-1.8H5.1L4.8 4.4Z" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key.includes('css') && !key.includes('tailwind')) {
    return (
      <svg {...common}>
        <polygon points="2.2,1.5 13.8,1.5 12.7,13.2 8,14.6 3.3,13.2" fill="#1572B6" />
        <polygon points="8,2.6 12.6,2.6 11.7,12.3 8,13.4" fill="#33A9DC" />
        <path d="M4.9 4.4h6.2l-.6 6.8-2.5.8-2.5-.8-.2-1.8h1.4l.1.9 1.2.3 1.2-.3.2-1.7H5.4l-.1-1.3h4.2l.1-1.5H5L4.9 4.4Z" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key === 'sql' || key.includes('database')) {
    return (
      <svg {...common}>
        <ellipse cx="8" cy="3.6" rx="5.2" ry="2" fill="#336791" />
        <path d="M2.8 3.6v3.1c0 1.1 2.3 2 5.2 2s5.2-.9 5.2-2V3.6" fill="#4A82B0" stroke="#244B6B" strokeWidth="0.6" />
        <path d="M2.8 6.7v3.1c0 1.1 2.3 2 5.2 2s5.2-.9 5.2-2V6.7" fill="#336791" stroke="#244B6B" strokeWidth="0.6" />
        <path d="M2.8 9.8v2.6c0 1.1 2.3 2 5.2 2s5.2-.9 5.2-2V9.8" fill="#244B6B" stroke="#1A364D" strokeWidth="0.6" />
        <ellipse cx="8" cy="3.6" rx="5.2" ry="1.8" fill="#6AA1CF" stroke="#244B6B" strokeWidth="0.5" />
      </svg>
    );
  }

  if (key.includes('next')) {
    return (
      <svg {...common}>
        <circle cx="8" cy="8" r="7" fill="#111111" />
        <path d="M5.2 11.5V4.8h1.2l4.8 6.9a5.8 5.8 0 0 1-1.1.7L6.4 7v4.5H5.2Z" fill="#FFFFFF" />
        <rect x="9.7" y="4.8" width="1.1" height="4.4" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key.includes('react')) {
    return (
      <svg {...common}>
        <circle cx="8" cy="8" r="1.4" fill="#0097B2" />
        <ellipse cx="8" cy="8" rx="6.6" ry="2.5" fill="none" stroke="#0097B2" strokeWidth="1" />
        <ellipse cx="8" cy="8" rx="6.6" ry="2.5" transform="rotate(60 8 8)" fill="none" stroke="#0097B2" strokeWidth="1" />
        <ellipse cx="8" cy="8" rx="6.6" ry="2.5" transform="rotate(120 8 8)" fill="none" stroke="#0097B2" strokeWidth="1" />
      </svg>
    );
  }

  if (key.includes('vite')) {
    return (
      <svg {...common}>
        <polygon points="1.8,3.2 8,14.5 14.2,3.2 8,4.6" fill="#646CFF" />
        <polygon points="9.8,1.8 5.6,8.2 8.2,8.2 6.8,13.6 11.4,6.4 8.8,6.4" fill="#FFCA28" stroke="#D99B00" strokeWidth="0.4" />
      </svg>
    );
  }

  if (key.includes('tailwind')) {
    return (
      <svg {...common}>
        <path
          d="M8 4C5.8 4 4.5 5.1 4 7.2c.8-1.1 1.7-1.5 2.8-1.2.6.2 1 .6 1.5 1.1.8.8 1.7 1.7 3.7 1.7 2.2 0 3.5-1.1 4-3.2-.8 1.1-1.7 1.5-2.8 1.2-.6-.2-1-.6-1.5-1.1C10.9 4.9 10 4 8 4ZM4 8.8C1.8 8.8.5 9.9 0 12c.8-1.1 1.7-1.5 2.8-1.2.6.2 1 .6 1.5 1.1.8.8 1.7 1.7 3.7 1.7 2.2 0 3.5-1.1 4-3.2-.8 1.1-1.7 1.5-2.8 1.2-.6-.2-1-.6-1.5-1.1-.8-.8-1.7-1.7-3.7-1.7Z"
          fill="#06B6D4"
        />
      </svg>
    );
  }

  if (key.includes('laravel')) {
    return (
      <svg {...common}>
        <path
          d="M2.2 3.2L5 1.8l2.8 1.4v4.4l2.4-1.2 3.6 1.8v3.2L8.4 14.2 2.2 11V3.2Z"
          fill="none"
          stroke="#FF2D20"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <path d="M5 1.8v6.8l3.4 1.8 5.4-2.2" fill="none" stroke="#FF2D20" strokeWidth="1" />
      </svg>
    );
  }

  if (key.includes('bootstrap')) {
    return (
      <svg {...common}>
        <rect x="1.2" y="1.5" width="13.6" height="13" rx="3" fill="#7952B3" />
        <text
          x="8"
          y="11.4"
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="700"
          fontFamily="sans-serif"
          fill="#FFFFFF"
        >
          B
        </text>
      </svg>
    );
  }

  if (key.includes('three') || key.includes('glsl')) {
    return (
      <svg {...common}>
        <polygon points="2.2,2.4 14.2,5.6 5.4,14.2" fill="none" stroke="#191B24" strokeWidth="1.2" strokeLinejoin="round" />
        <polygon points="5.2,6.6 10.6,8 6.6,11.6" fill="none" stroke="#191B24" strokeWidth="1" strokeLinejoin="round" />
        <line x1="2.2" y1="2.4" x2="10.6" y2="8" stroke="#0054E3" strokeWidth="0.9" />
      </svg>
    );
  }

  if (key.includes('audio')) {
    return (
      <svg {...common}>
        <rect x="1.5" y="7" width="2" height="5" rx="0.5" fill="#0054E3" />
        <rect x="4.6" y="4" width="2" height="10" rx="0.5" fill="#1E88E5" />
        <rect x="7.7" y="2" width="2" height="12" rx="0.5" fill="#2A7B1C" />
        <rect x="10.8" y="5" width="2" height="8" rx="0.5" fill="#1E88E5" />
        <rect x="13.6" y="7.5" width="1.6" height="4" rx="0.5" fill="#0054E3" />
      </svg>
    );
  }

  if (key.includes('gsap')) {
    return (
      <svg {...common}>
        <circle cx="8" cy="8" r="7" fill="#1B6E22" />
        <path
          d="M11.6 6.2A3.9 3.9 0 1 0 11.8 9.2H8.2V7.8h5v.5a5 5 0 1 1-1.6-2.1Z"
          fill="#88CE02"
        />
        <text
          x="8"
          y="10.4"
          textAnchor="middle"
          fontSize="6"
          fontWeight="700"
          fontFamily="sans-serif"
          fill="#FFFFFF"
        >
          GS
        </text>
      </svg>
    );
  }

  if (key.includes('node')) {
    return (
      <svg {...common}>
        <polygon points="8,1.2 14,4.6 14,11.4 8,14.8 2,11.4 2,4.6" fill="#339933" />
        <text
          x="8"
          y="10.1"
          textAnchor="middle"
          fontSize="6.2"
          fontWeight="700"
          fontFamily="sans-serif"
          fill="#FFFFFF"
        >
          JS
        </text>
      </svg>
    );
  }

  if (key.includes('supabase') || key.includes('postgres')) {
    return (
      <svg {...common}>
        <path d="M9 1.6L3 9.2h4.7L7 14.4l6-7.6H8.3L9 1.6Z" fill="#3ECF8E" stroke="#1E7D54" strokeWidth="0.6" strokeLinejoin="round" />
      </svg>
    );
  }

  if (key.includes('prisma') || key.includes('sqlite')) {
    return (
      <svg {...common}>
        <polygon points="8.3,1.6 13.6,12.2 6.8,14.4 2.4,11.3" fill="#2D3748" />
        <polygon points="8.5,3.4 12.1,11.4 7.4,13" fill="#5A67D8" />
      </svg>
    );
  }

  if (key.includes('compose') || key.includes('jetpack')) {
    return (
      <svg {...common}>
        <polygon points="8,1.4 14.2,5 14.2,11 8,14.6 1.8,11 1.8,5" fill="#4285F4" />
        <polygon points="8,4.6 11.4,6.6 11.4,9.8 8,11.6 4.6,9.8 4.6,6.6" fill="#3DDC84" />
        <polygon points="8,6.4 9.8,7.4 8,8.6 6.2,7.4" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key.includes('android')) {
    return (
      <svg {...common}>
        <line x1="5.2" y1="3" x2="6.3" y2="5" stroke="#2CA864" strokeWidth="1" strokeLinecap="round" />
        <line x1="10.8" y1="3" x2="9.7" y2="5" stroke="#2CA864" strokeWidth="1" strokeLinecap="round" />
        <path d="M3 11.5a5 5 0 0 1 10 0H3Z" fill="#3DDC84" stroke="#248F53" strokeWidth="0.5" />
        <circle cx="6" cy="9.1" r="0.7" fill="#FFFFFF" />
        <circle cx="10" cy="9.1" r="0.7" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key.includes('turbo')) {
    return (
      <svg {...common}>
        <circle cx="8" cy="8" r="6.5" fill="none" stroke="#EF4444" strokeWidth="1.8" strokeDasharray="19 5" />
        <circle cx="8" cy="8" r="3.6" fill="none" stroke="#3B82F6" strokeWidth="1.6" />
        <circle cx="8" cy="8" r="1.4" fill="#191B24" />
      </svg>
    );
  }

  if (key.includes('git')) {
    return (
      <svg {...common}>
        <rect x="3" y="3" width="10" height="10" rx="1.6" transform="rotate(45 8 8)" fill="#F05032" />
        <circle cx="6.7" cy="6.2" r="1" fill="#FFFFFF" />
        <circle cx="9.8" cy="8" r="1" fill="#FFFFFF" />
        <circle cx="6.7" cy="10.4" r="1" fill="#FFFFFF" />
        <path d="M6.7 6.2v4.2M6.7 6.5l3.1 1.5" stroke="#FFFFFF" strokeWidth="1" />
      </svg>
    );
  }

  if (key.includes('figma')) {
    return (
      <svg {...common}>
        <path d="M5.6 1.5H8v4.3H5.6a2.15 2.15 0 1 1 0-4.3Z" fill="#F24E1E" />
        <path d="M8 1.5h2.4a2.15 2.15 0 1 1 0 4.3H8V1.5Z" fill="#FF7262" />
        <path d="M5.6 5.8H8v4.3H5.6a2.15 2.15 0 1 1 0-4.3Z" fill="#A259FF" />
        <circle cx="10.2" cy="8" r="2.15" fill="#1ABCFE" />
        <path d="M5.6 10.1H8v2.2a2.15 2.15 0 1 1-2.4-2.2Z" fill="#0ACF83" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <rect x="2" y="2" width="12" height="12" rx="2" fill="#0054E3" />
      <circle cx="8" cy="8" r="2.5" fill="#FFFFFF" />
    </svg>
  );
}

export default TechIcon;
