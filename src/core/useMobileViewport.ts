import { useEffect, useState } from 'react';

export interface ViewportInfo {
  width: number;
  height: number;
  isPortraitMobile: boolean;
  isCompactViewport: boolean;
  isCoarsePointer: boolean;
}

export function isCompactViewportNow(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 920 || window.innerHeight < 520;
}

export function readViewportInfo(): ViewportInfo {
  if (typeof window === 'undefined') {
    return {
      width: 1440,
      height: 900,
      isPortraitMobile: false,
      isCompactViewport: false,
      isCoarsePointer: false,
    };
  }

  const width = window.innerWidth;
  const height = window.innerHeight;
  const isCoarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  return {
    width,
    height,
    isPortraitMobile: width < 768 && height > width,
    isCompactViewport: width < 920 || height < 520,
    isCoarsePointer,
  };
}

export function useViewportInfo(): ViewportInfo {
  const [info, setInfo] = useState<ViewportInfo>(() => readViewportInfo());

  useEffect(() => {
    const update = () => {
      setInfo(readViewportInfo());
    };

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return info;
}
