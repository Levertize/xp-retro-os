import React, { Suspense, lazy } from 'react';
import type { AppComponentProps } from '../registryComponents';

const LazyVscodeApp = lazy(() =>
  import('./VscodeApp').then((module) => ({ default: module.VscodeApp })),
);

const VscodeLoadingFallback: React.FC = () => (
  <div
    className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#1E1E1E] text-[#CCCCCC] select-none"
    role="status"
    aria-live="polite"
  >
    <svg
      className="h-10 w-10"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <path d="M29 6L35 9V31L29 34L12 20L29 6Z" fill="#007ACC" />
      <path d="M6 13L11 10L29 26L29 34L6 13Z" fill="#1F9CF0" />
      <path d="M6 27L11 30L29 14L29 6L6 27Z" fill="#39AEFF" />
    </svg>
    <div className="flex flex-col items-center gap-1">
      <span className="font-mono text-xs tracking-wide text-[#E0E0E0]">
        Loading Visual Studio Code...
      </span>
      <span className="font-mono text-[11px] text-[#858585]">
        Initializing editor workspace
      </span>
    </div>
  </div>
);

export const VscodeAppLazy: React.FC<AppComponentProps> = (props) => (
  <Suspense fallback={<VscodeLoadingFallback />}>
    <LazyVscodeApp {...props} />
  </Suspense>
);
