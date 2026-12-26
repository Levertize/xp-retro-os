import React, { useCallback, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useSystemStore } from '../../stores/useSystemStore';
import { BiosScreen } from './BiosScreen';
import { XpLoadingScreen } from './XpLoadingScreen';
import { WelcomeLoginScreen } from './WelcomeLoginScreen';

export function BootFlow(): React.ReactElement | null {
  const bootStage = useSystemStore((s) => s.bootStage);
  const setBootStage = useSystemStore((s) => s.setBootStage);
  const skipBoot = useSystemStore((s) => s.skipBoot);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (bootStage === 'desktop') return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        skipBoot();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [bootStage, skipBoot]);

  useEffect(() => {
    if (bootStage === 'desktop' || !stageRef.current) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        stageRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.24, ease: 'power1.out' },
      );
    }, stageRef);

    return () => {
      ctx.revert();
    };
  }, [bootStage]);

  const handleBiosComplete = useCallback(() => {
    setBootStage('loading');
  }, [setBootStage]);

  const handleLoadingComplete = useCallback(() => {
    setBootStage('login');
  }, [setBootStage]);

  if (bootStage === 'desktop') {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[var(--z-boot)] h-full w-full overflow-hidden bg-[#000000]"
    >
      <div ref={stageRef} key={bootStage} className="h-full w-full">
        {bootStage === 'bios' ? (
          <BiosScreen onComplete={handleBiosComplete} onSkip={skipBoot} />
        ) : bootStage === 'loading' ? (
          <XpLoadingScreen onComplete={handleLoadingComplete} onSkip={skipBoot} />
        ) : (
          <WelcomeLoginScreen />
        )}
      </div>
    </div>
  );
}

export default BootFlow;
