import React, { useCallback, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useSystemStore } from '../../stores/useSystemStore';
import { BiosScreen } from './BiosScreen';
import { BiosSetupScreen } from './BiosSetupScreen';
import { BootMenuScreen } from './BootMenuScreen';
import { XpLoadingScreen } from './XpLoadingScreen';
import { WelcomeLoginScreen } from './WelcomeLoginScreen';

export function BootFlow(): React.ReactElement | null {
  const bootStage = useSystemStore((s) => s.bootStage);
  const activeModal = useSystemStore((s) => s.activeModal);
  const setBootStage = useSystemStore((s) => s.setBootStage);
  const skipBoot = useSystemStore((s) => s.skipBoot);
  const stageRef = useRef<HTMLDivElement>(null);

  // CRITICAL: Only bind Escape -> skipBoot() during 'bios' and 'loading'
  // NEVER during 'bios-setup', 'boot-menu', or 'login' where Escape navigates menus/modals.
  useEffect(() => {
    if (bootStage !== 'bios' && bootStage !== 'loading') return;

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
        { opacity: 1, duration: 0.22, ease: 'power1.out' },
      );
    }, stageRef);

    return () => {
      ctx.revert();
    };
  }, [bootStage]);

  const handleBiosComplete = useCallback(() => {
    setBootStage('loading');
  }, [setBootStage]);

  const handleEnterBiosSetup = useCallback(() => {
    setBootStage('bios-setup');
  }, [setBootStage]);

  const handleEnterBootMenu = useCallback(() => {
    setBootStage('boot-menu');
  }, [setBootStage]);

  const handleLoadingComplete = useCallback(() => {
    const mode = useSystemStore.getState().bootMode;
    if (mode === 'safe-cmd') {
      setBootStage('desktop');
      return;
    }
    setBootStage('login');
  }, [setBootStage]);

  if (bootStage === 'desktop') {
    return null;
  }

  return (
    <div
      className={`xp-desktop-shell fixed inset-0 z-[var(--z-boot)] h-full w-full overflow-hidden bg-[#000000] ${
        activeModal !== null ? 'xp-desktop-shell--grayscale' : ''
      }`}
    >
      <div ref={stageRef} key={bootStage} className="h-full w-full">
        {bootStage === 'bios' ? (
          <BiosScreen
            onComplete={handleBiosComplete}
            onSkip={skipBoot}
            onEnterBiosSetup={handleEnterBiosSetup}
            onEnterBootMenu={handleEnterBootMenu}
          />
        ) : bootStage === 'bios-setup' ? (
          <BiosSetupScreen />
        ) : bootStage === 'boot-menu' ? (
          <BootMenuScreen />
        ) : bootStage === 'loading' ? (
          <XpLoadingScreen
            onComplete={handleLoadingComplete}
            onSkip={skipBoot}
            onEnterBootMenu={handleEnterBootMenu}
          />
        ) : (
          <WelcomeLoginScreen />
        )}
      </div>
    </div>
  );
}

export default BootFlow;
