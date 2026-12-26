import React, { useId } from 'react';
import type { WallpaperPosition } from '@/types/os';

export type WallpaperKey = 'bliss' | 'autumn' | 'starry' | 'teal';

export interface DesktopWallpaperProps {
  wallpaper: WallpaperKey | string;
  position?: WallpaperPosition;
  className?: string;
}

const STAR_COORDS: ReadonlyArray<{ cx: number; cy: number; r: number; o: number }> = [
  { cx: 112, cy: 96, r: 1.6, o: 0.9 },
  { cx: 234, cy: 170, r: 1.2, o: 0.7 },
  { cx: 348, cy: 84, r: 2.1, o: 0.95 },
  { cx: 460, cy: 230, r: 1.3, o: 0.65 },
  { cx: 520, cy: 118, r: 1.5, o: 0.85 },
  { cx: 615, cy: 290, r: 1.1, o: 0.6 },
  { cx: 690, cy: 76, r: 1.8, o: 0.9 },
  { cx: 780, cy: 192, r: 1.4, o: 0.75 },
  { cx: 865, cy: 124, r: 2.2, o: 0.95 },
  { cx: 940, cy: 268, r: 1.2, o: 0.65 },
  { cx: 1035, cy: 94, r: 1.6, o: 0.88 },
  { cx: 1125, cy: 205, r: 1.3, o: 0.72 },
  { cx: 1210, cy: 140, r: 1.9, o: 0.92 },
  { cx: 1295, cy: 310, r: 1.1, o: 0.55 },
  { cx: 1380, cy: 82, r: 1.5, o: 0.85 },
  { cx: 1475, cy: 245, r: 1.2, o: 0.7 },
  { cx: 1595, cy: 110, r: 1.8, o: 0.9 },
  { cx: 1715, cy: 280, r: 1.4, o: 0.78 },
  { cx: 1810, cy: 142, r: 2.0, o: 0.92 },
  { cx: 1860, cy: 320, r: 1.2, o: 0.62 },
  { cx: 180, cy: 365, r: 1.3, o: 0.55 },
  { cx: 390, cy: 395, r: 1.6, o: 0.68 },
  { cx: 740, cy: 380, r: 1.2, o: 0.58 },
  { cx: 1090, cy: 360, r: 1.5, o: 0.66 },
  { cx: 1410, cy: 395, r: 1.3, o: 0.58 },
  { cx: 1650, cy: 410, r: 1.5, o: 0.65 },
];

function BlissScene({ idPrefix }: { idPrefix: string }): React.ReactElement {
  const g = (s: string) => `${idPrefix}-${s}`;

  return (
    <svg
      viewBox="0 0 1920 1080"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={g('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1D68D1" />
          <stop offset="28%" stopColor="#2A7CE5" />
          <stop offset="62%" stopColor="#6EB6FF" />
          <stop offset="86%" stopColor="#B9E0FF" />
          <stop offset="100%" stopColor="#E1F2FF" />
        </linearGradient>
        <linearGradient id={g('cloud-lit')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="72%" stopColor="#F4F9FF" />
          <stop offset="100%" stopColor="#C9DEF5" />
        </linearGradient>
        <linearGradient id={g('far-ridge')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#85B8E6" />
          <stop offset="100%" stopColor="#5D94A8" />
        </linearGradient>
        <linearGradient id={g('mid-hill')} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stopColor="#8CE046" />
          <stop offset="35%" stopColor="#7AD03A" />
          <stop offset="72%" stopColor="#4CA62A" />
          <stop offset="100%" stopColor="#2E7D1B" />
        </linearGradient>
        <linearGradient id={g('front-hill')} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#87DC44" />
          <stop offset="28%" stopColor="#7AD03A" />
          <stop offset="68%" stopColor="#4CA62A" />
          <stop offset="100%" stopColor="#2E7D1B" />
        </linearGradient>
        <radialGradient id={g('sun-wash')} cx="32%" cy="62%" r="55%">
          <stop offset="0%" stopColor="#B8F060" stopOpacity="0.45" />
          <stop offset="60%" stopColor="#7AD03A" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#2E7D1B" stopOpacity="0" />
        </radialGradient>
        <filter id={g('cloud-soft')} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
      </defs>

      {/* Vibrant azure sky */}
      <rect width="1920" height="1080" fill={`url(#${g('sky')})`} />

      {/* Soft distant cloud bank */}
      <g filter={`url(#${g('cloud-soft')})`} opacity="0.72">
        <ellipse cx="320" cy="480" rx="340" ry="52" fill="#FFFFFF" />
        <ellipse cx="960" cy="510" rx="440" ry="60" fill="#F2F8FF" />
        <ellipse cx="1640" cy="470" rx="360" ry="54" fill="#FFFFFF" />
      </g>

      {/* Sculpted cumulus clouds */}
      <g opacity="0.94">
        {/* Left cumulus */}
        <path
          d="M110 340c0-38 34-68 78-68 15 0 29 4 41 11 16-42 62-72 117-72 68 0 124 46 130 105 42 5 74 34 74 70 0 39-38 70-86 70H188c-46 0-78-30-78-68v-48z"
          fill={`url(#${g('cloud-lit')})`}
        />
        <ellipse cx="335" cy="272" rx="108" ry="54" fill="#FFFFFF" opacity="0.88" />
        <ellipse cx="215" cy="316" rx="88" ry="40" fill="#FFFFFF" opacity="0.82" />

        {/* Center-right sweeping cumulus */}
        <path
          d="M840 288c0-40 38-72 86-72 22 0 42 7 58 18 24-54 84-92 156-92 92 0 166 58 175 134 56 8 98 46 98 92 0 51-50 92-112 92H944c-58 0-104-38-104-86v-86z"
          fill={`url(#${g('cloud-lit')})`}
        />
        <ellipse cx="1135" cy="218" rx="145" ry="68" fill="#FFFFFF" opacity="0.92" />
        <ellipse cx="1295" cy="285" rx="120" ry="52" fill="#FFFFFF" opacity="0.85" />
        <ellipse cx="968" cy="286" rx="95" ry="44" fill="#FFFFFF" opacity="0.84" />

        {/* Far-right wispy cumulus */}
        <path
          d="M1500 365c0-26 26-48 58-48 16 0 30 5 41 13 18-32 56-53 101-53 60 0 109 36 116 84 34 6 60 28 60 56 0 31-31 56-70 56h-238c-38 0-68-24-68-54v-54z"
          fill={`url(#${g('cloud-lit')})`}
          opacity="0.88"
        />
      </g>

      {/* Distant blue-green horizon hills */}
      <path
        d="M0 645 Q310 560 660 618 T1360 600 T1920 572 L1920 1080 L0 1080 Z"
        fill={`url(#${g('far-ridge')})`}
        opacity="0.52"
      />

      {/* Mid-ground sweeping sunlit ridge */}
      <path
        d="M0 675 Q410 568 890 642 T1920 565 L1920 1080 L0 1080 Z"
        fill={`url(#${g('mid-hill')})`}
      />

      {/* Iconic Bliss foreground sunlit green meadow hill */}
      <path
        d="M-60 725 C340 545 780 560 1240 670 C1540 742 1765 730 1980 688 L1980 1120 L-60 1120 Z"
        fill={`url(#${g('front-hill')})`}
      />

      {/* Warm sunlight glow across the left crest */}
      <path
        d="M-60 725 C340 545 780 560 1240 670 C1540 742 1765 730 1980 688 L1980 1120 L-60 1120 Z"
        fill={`url(#${g('sun-wash')})`}
      />

      {/* Subtle meadow contour shading */}
      <path
        d="M0 890 C460 765 1040 795 1920 915 L1920 1080 L0 1080 Z"
        fill="#2E7D1B"
        opacity="0.28"
      />
      <path
        d="M0 785 C390 660 760 680 1180 780 C1490 854 1720 848 1920 818"
        fill="none"
        stroke="#A4EC60"
        strokeWidth="3"
        opacity="0.24"
      />
    </svg>
  );
}

function AutumnScene({ idPrefix }: { idPrefix: string }): React.ReactElement {
  const g = (s: string) => `${idPrefix}-${s}`;

  return (
    <svg
      viewBox="0 0 1920 1080"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={g('au-sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3565A0" />
          <stop offset="42%" stopColor="#729DC7" />
          <stop offset="76%" stopColor="#DFBE92" />
          <stop offset="100%" stopColor="#F8DCA8" />
        </linearGradient>
        <radialGradient id={g('au-sun')} cx="74%" cy="54%" r="36%">
          <stop offset="0%" stopColor="#FFF2C2" stopOpacity="0.88" />
          <stop offset="45%" stopColor="#F7BE68" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#F7BE68" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={g('au-hill1')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E6A13C" />
          <stop offset="55%" stopColor="#C4661B" />
          <stop offset="100%" stopColor="#7D320E" />
        </linearGradient>
        <linearGradient id={g('au-hill2')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#D98324" />
          <stop offset="50%" stopColor="#A84A14" />
          <stop offset="100%" stopColor="#5C220A" />
        </linearGradient>
      </defs>

      <rect width="1920" height="1080" fill={`url(#${g('au-sky')})`} />
      <rect width="1920" height="1080" fill={`url(#${g('au-sun')})`} />

      {/* Crisp autumn clouds */}
      <g opacity="0.72">
        <ellipse cx="420" cy="250" rx="260" ry="34" fill="#FFF4E0" />
        <ellipse cx="550" cy="235" rx="170" ry="28" fill="#FFFFFF" />
        <ellipse cx="1320" cy="290" rx="290" ry="32" fill="#FFECC9" />
      </g>

      {/* Distant hazy ridge */}
      <path
        d="M0 640 Q420 530 920 605 T1920 555 L1920 1080 L0 1080 Z"
        fill="#A47463"
        opacity="0.58"
      />

      {/* Mid golden hill */}
      <path
        d="M0 695 C460 580 940 615 1420 675 C1660 705 1820 695 1920 675 L1920 1080 L0 1080 Z"
        fill={`url(#${g('au-hill1')})`}
      />

      {/* Autumn foliage silhouettes along ridge */}
      <g opacity="0.92">
        <circle cx="240" cy="642" r="54" fill="#C73E1D" />
        <circle cx="295" cy="636" r="46" fill="#E38A24" />
        <circle cx="195" cy="656" r="38" fill="#9E2A16" />

        <circle cx="1510" cy="652" r="62" fill="#B8321A" />
        <circle cx="1585" cy="640" r="56" fill="#E89D2C" />
        <circle cx="1655" cy="658" r="48" fill="#CC5818" />
        <circle cx="1450" cy="668" r="42" fill="#8C2412" />
      </g>

      {/* Foreground amber rolling slope */}
      <path
        d="M-40 770 C390 665 890 735 1380 805 C1640 842 1810 822 1960 792 L1960 1120 L-40 1120 Z"
        fill={`url(#${g('au-hill2')})`}
      />

      {/* Sunlit leaf carpet shimmer */}
      <path
        d="M0 935 C520 845 1120 875 1920 965 L1920 1080 L0 1080 Z"
        fill="#4A1A07"
        opacity="0.34"
      />
    </svg>
  );
}

function StarryScene({ idPrefix }: { idPrefix: string }): React.ReactElement {
  const g = (s: string) => `${idPrefix}-${s}`;

  return (
    <svg
      viewBox="0 0 1920 1080"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={g('st-sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#060A1B" />
          <stop offset="42%" stopColor="#0E193E" />
          <stop offset="78%" stopColor="#1B2E66" />
          <stop offset="100%" stopColor="#2B4380" />
        </linearGradient>
        <radialGradient id={g('moon-glow')} cx="78%" cy="22%" r="24%">
          <stop offset="0%" stopColor="#CFE4FF" stopOpacity="0.38" />
          <stop offset="50%" stopColor="#6D98E8" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#101B42" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={g('nebula')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3B5EC4" stopOpacity="0" />
          <stop offset="50%" stopColor="#5882E0" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#3B5EC4" stopOpacity="0" />
        </linearGradient>
        <mask id={g('moon-mask')}>
          <rect width="1920" height="1080" fill="#FFFFFF" />
          <circle cx="1518" cy="224" r="50" fill="#000000" />
        </mask>
      </defs>

      <rect width="1920" height="1080" fill={`url(#${g('st-sky')})`} />
      <rect width="1920" height="1080" fill={`url(#${g('moon-glow')})`} />
      <ellipse cx="920" cy="260" rx="760" ry="110" transform="rotate(-14 920 260)" fill={`url(#${g('nebula')})`} />

      {/* Crisp night stars */}
      <g>
        {STAR_COORDS.map((star, index) => (
          <circle
            key={index}
            cx={star.cx}
            cy={star.cy}
            r={star.r}
            fill="#F0F6FF"
            opacity={star.o}
          />
        ))}
        {/* Prominent 4-point star sparkles */}
        <path d="M348 74l2 8 8 2-8 2-2 8-2-8-8-2 8-2z" fill="#FFFFFF" opacity="0.92" />
        <path d="M865 113l2.2 8.8 8.8 2.2-8.8 2.2-2.2 8.8-2.2-8.8-8.8-2.2 8.8-2.2z" fill="#E6F1FF" opacity="0.9" />
        <path d="M1210 132l1.8 6.2 6.2 1.8-6.2 1.8-1.8 6.2-1.8-6.2-6.2-1.8 6.2-1.8z" fill="#FFFFFF" opacity="0.88" />
      </g>

      {/* Luminous crescent moon */}
      <circle cx="1495" cy="238" r="56" fill="#F4F8FF" mask={`url(#${g('moon-mask')})`} />

      {/* Layered indigo night mountain ridges */}
      <path
        d="M0 720 L260 612 L520 688 L860 568 L1190 676 L1510 582 L1760 648 L1920 606 L1920 1080 L0 1080 Z"
        fill="#16244C"
      />
      <path
        d="M0 785 C340 695 690 735 1040 790 C1380 842 1670 765 1920 740 L1920 1080 L0 1080 Z"
        fill="#0D1633"
      />
      <path
        d="M0 870 C420 805 940 835 1440 885 C1670 908 1810 895 1920 878 L1920 1080 L0 1080 Z"
        fill="#070C1E"
      />
      {/* Subtle moonlight crest highlight */}
      <path
        d="M0 785 C340 695 690 735 1040 790 C1380 842 1670 765 1920 740"
        fill="none"
        stroke="#628AD8"
        strokeWidth="2.5"
        opacity="0.26"
      />
    </svg>
  );
}

export function DesktopWallpaper({
  wallpaper,
  position = 'fill',
  className = '',
}: DesktopWallpaperProps): React.ReactElement {
  const rawId = useId();
  const safePrefix = `wp-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const containerClass = `pointer-events-none select-none absolute inset-0 h-full w-full overflow-hidden ${className}`.trim();

  if (
    typeof wallpaper === 'string' &&
    (wallpaper.startsWith('data:image/') || wallpaper.startsWith('blob:'))
  ) {
    if (position === 'tile') {
      return (
        <div
          className={containerClass}
          style={{
            backgroundColor: '#1B2838',
            backgroundImage: `url("${wallpaper}")`,
            backgroundRepeat: 'repeat',
            backgroundPosition: 'top left',
            backgroundSize: 'auto',
          }}
          aria-hidden="true"
        />
      );
    }

    const fitClass =
      position === 'fit'
        ? 'object-contain object-center'
        : position === 'stretch'
          ? 'object-fill'
          : position === 'center'
            ? 'object-none object-center'
            : 'object-cover object-center';

    return (
      <div
        className={containerClass}
        style={{ backgroundColor: '#11161F' }}
        aria-hidden="true"
      >
        <img
          src={wallpaper}
          alt=""
          draggable={false}
          decoding="sync"
          className={`h-full w-full ${fitClass}`}
        />
      </div>
    );
  }

  if (wallpaper === 'teal') {
    return (
      <div
        className={containerClass}
        style={{ backgroundColor: '#008080' }}
        aria-hidden="true"
      />
    );
  }

  return (
    <div className={containerClass} aria-hidden="true">
      {wallpaper === 'autumn' ? (
        <AutumnScene idPrefix={safePrefix} />
      ) : wallpaper === 'starry' ? (
        <StarryScene idPrefix={safePrefix} />
      ) : (
        <BlissScene idPrefix={safePrefix} />
      )}
    </div>
  );
}

export default DesktopWallpaper;
