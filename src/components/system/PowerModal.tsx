import React, { useCallback, useEffect, useRef, useState } from 'react';
import { XpIcon } from '@/components/icons/XpIcons';
import { retroAudio } from '@/core/audio/retroAudio';
import { useSystemStore } from '@/stores/useSystemStore';
import { useWindowStore } from '@/stores/useWindowStore';

export function PowerModal(): React.ReactElement | null {
  const activeModal = useSystemStore((s) => s.activeModal);
  const isStandingBy = useSystemStore((s) => s.isStandingBy);
  const isPoweredOff = useSystemStore((s) => s.isPoweredOff);
  const setActiveModal = useSystemStore((s) => s.setActiveModal);
  const setStandingBy = useSystemStore((s) => s.setStandingBy);
  const setPoweredOff = useSystemStore((s) => s.setPoweredOff);
  const setBootMode = useSystemStore((s) => s.setBootMode);
  const setBootStage = useSystemStore((s) => s.setBootStage);
  const logOut = useSystemStore((s) => s.logOut);

  const endAllProcesses = useWindowStore((s) => s.endAllProcesses);

  const [isShuttingDown, setIsShuttingDown] = useState(false);
  const shutdownTimerRef = useRef<number | null>(null);
  const standbyEnteredAtRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (shutdownTimerRef.current !== null) {
        window.clearTimeout(shutdownTimerRef.current);
      }
    };
  }, []);

  // Escape closes Turn Off / Log Off modals
  useEffect(() => {
    if (!activeModal) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setActiveModal(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeModal, setActiveModal]);

  // Wake from Stand By on click or keypress after 350ms grace window
  useEffect(() => {
    if (!isStandingBy) return;
    standbyEnteredAtRef.current = Date.now();

    const wake = () => {
      if (Date.now() - standbyEnteredAtRef.current < 350) return;
      retroAudio.playClick();
      setStandingBy(false);
    };

    window.addEventListener('keydown', wake);
    window.addEventListener('pointerdown', wake);
    return () => {
      window.removeEventListener('keydown', wake);
      window.removeEventListener('pointerdown', wake);
    };
  }, [isStandingBy, setStandingBy]);

  const handleStandBy = useCallback(() => {
    retroAudio.playClick();
    setStandingBy(true);
  }, [setStandingBy]);

  const handleTurnOff = useCallback(() => {
    retroAudio.playShutdown();
    setActiveModal(null);
    endAllProcesses();
    setIsShuttingDown(true);

    if (shutdownTimerRef.current !== null) {
      window.clearTimeout(shutdownTimerRef.current);
    }
    shutdownTimerRef.current = window.setTimeout(() => {
      setIsShuttingDown(false);
      setPoweredOff(true);
      shutdownTimerRef.current = null;
    }, 1150);
  }, [endAllProcesses, setActiveModal, setPoweredOff]);

  const handleRestart = useCallback(() => {
    retroAudio.playShutdown();
    setActiveModal(null);
    endAllProcesses();
    setBootMode('normal');
    setBootStage('bios');
  }, [endAllProcesses, setActiveModal, setBootMode, setBootStage]);

  const handleSwitchUser = useCallback(() => {
    retroAudio.playClick();
    logOut();
  }, [logOut]);

  const handleLogOff = useCallback(() => {
    retroAudio.playShutdown();
    endAllProcesses();
    logOut();
  }, [endAllProcesses, logOut]);

  const handlePowerOn = useCallback(() => {
    retroAudio.playBeep();
    setPoweredOff(false);
    setBootMode('normal');
    endAllProcesses();
    setBootStage('bios');
  }, [endAllProcesses, setBootMode, setBootStage, setPoweredOff]);

  // 1. Dark Stand By Sleep Screen
  if (isStandingBy) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Computer is in Stand By mode"
        className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-[#000000] p-6 text-center text-[#9EA8BA] select-none"
        style={{ zIndex: 'var(--z-power-modal)', fontFamily: 'var(--font-mono)' }}
      >
        <div className="flex items-center gap-2 text-[13px] text-[#FFAA33]">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#FFAA33]" />
          <span>System in Stand By</span>
        </div>
        <p className="m-0 text-[12px] text-[#7D8798]">
          Click anywhere or press any key to resume your Windows XP session.
        </p>
      </div>
    );
  }

  // 2. Classic Royal-Blue Shutting Down Screen
  if (isShuttingDown) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed inset-0 flex flex-col justify-between bg-[#5A7EDC] text-[#FFFFFF] select-none"
        style={{ zIndex: 'var(--z-power-modal)' }}
      >
        <div
          className="relative h-[84px] shrink-0"
          style={{ background: 'linear-gradient(180deg, #002C8F 0%, #0038AD 100%)' }}
        >
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[2px]"
            style={{
              background:
                'linear-gradient(90deg, rgba(255,255,255,0.08) 0%, #FFFFFF 38%, #FF7A00 68%, rgba(255,122,0,0.05) 100%)',
            }}
          />
        </div>

        <div
          className="flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center"
          style={{
            background:
              'radial-gradient(ellipse at 25% 25%, #8FB8FF 0%, #5B81DE 42%, #3D60BF 100%)',
          }}
        >
          <div className="flex items-center gap-3.5">
            <XpIcon name="xp-flag" size={56} />
            <div className="text-left" style={{ fontFamily: 'var(--font-display)' }}>
              <div className="flex items-start leading-none">
                <span className="text-[34px] font-bold text-[#FFFFFF]">Windows</span>
                <span className="ml-1 text-[18px] font-extrabold text-[#FF8A1F]">XP</span>
              </div>
              <div className="text-[13px] text-[#E5EEFF]">Portfolio Edition</div>
            </div>
          </div>
          <p
            className="m-0 text-[18px] font-bold text-[#FFFFFF]"
            style={{
              fontFamily: 'var(--font-display)',
              textShadow: '0 1px 3px rgba(0, 22, 84, 0.5)',
            }}
          >
            Windows is shutting down...
          </p>
        </div>

        <div
          className="relative h-[78px] shrink-0"
          style={{ background: 'linear-gradient(180deg, #0038AD 0%, #002882 100%)' }}
        >
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[2px]"
            style={{
              background:
                'linear-gradient(90deg, rgba(255,122,0,0.12) 0%, #FF7A00 32%, #FFFFFF 64%, rgba(255,255,255,0.08) 100%)',
            }}
          />
        </div>
      </div>
    );
  }

  // 3. Dark CRT Powered-Off Screen
  if (isPoweredOff) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Computer Powered Off"
        className="fixed inset-0 flex flex-col items-center justify-center gap-6 bg-[#040507] p-6 text-center select-none"
        style={{ zIndex: 'var(--z-power-modal)', fontFamily: 'var(--font-mono)' }}
      >
        <p className="m-0 text-[15px] font-bold text-[#FF9933]">
          It is now safe to turn off your computer.
        </p>
        <button
          type="button"
          onClick={handlePowerOn}
          className="inline-flex cursor-pointer items-center gap-2.5 rounded-[4px] border border-[#5D6A82] bg-[#131824] px-5 py-2.5 text-[13px] font-bold text-[#FFFFFF] shadow-[0_2px_10px_rgba(0,0,0,0.6)] hover:border-[#8DB7FF] hover:bg-[#1C2840] focus-visible:outline-2 focus-visible:outline-[#3D95FF]"
        >
          <XpIcon name="turn-off" size={20} />
          <span>Power On Computer</span>
        </button>
      </div>
    );
  }

  // 4. Turn Off Computer / Log Off Windows Modal
  if (!activeModal) {
    return null;
  }

  const isTurnOffModal = activeModal === 'turn-off';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="power-modal-title"
      className="fixed inset-0 flex items-center justify-center bg-black/20 p-4 select-none"
      style={{ zIndex: 'var(--z-power-modal)' }}
      onClick={() => setActiveModal(null)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[356px] overflow-hidden rounded-[6px] border-2 border-[#002882] shadow-[4px_6px_20px_rgba(0,0,0,0.55)]"
      >
        {/* Top Royal Blue Header */}
        <div
          className="flex items-center justify-between px-4 py-2.5 text-[#FFFFFF]"
          style={{ background: 'linear-gradient(180deg, #0035A8 0%, #002780 100%)' }}
        >
          <h2
            id="power-modal-title"
            className="m-0 text-[16px] font-bold tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {isTurnOffModal ? 'Turn off computer' : 'Log Off Windows'}
          </h2>
          <XpIcon name="xp-flag" size={26} />
        </div>

        {/* Orange/White XP Hairline */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full"
          style={{
            background:
              'linear-gradient(90deg, rgba(255,255,255,0.12) 0%, #FFFFFF 35%, #FF7A00 68%, rgba(255,122,0,0.1) 100%)',
          }}
        />

        {/* Center Cornflower Blue Action Area */}
        <div
          className="flex items-center justify-center gap-6 px-6 py-7 text-[#FFFFFF]"
          style={{
            background:
              'radial-gradient(ellipse at 30% 20%, #7BA7F7 0%, #527AD9 58%, #3F63C4 100%)',
          }}
        >
          {isTurnOffModal ? (
            <>
              <button
                type="button"
                onClick={handleStandBy}
                className="group flex w-[80px] cursor-pointer flex-col items-center gap-2 rounded-[4px] p-2 text-center hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-[#FFE082]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-[5px] border border-white/70 bg-black/15 shadow-[0_2px_4px_rgba(0,0,0,0.3)] group-hover:brightness-110">
                  <XpIcon name="standby" size={32} />
                </span>
                <span className="text-[12px] font-bold">Stand By</span>
              </button>

              <button
                type="button"
                onClick={handleTurnOff}
                className="group flex w-[80px] cursor-pointer flex-col items-center gap-2 rounded-[4px] p-2 text-center hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-[#FFE082]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-[5px] border border-white/70 bg-black/15 shadow-[0_2px_4px_rgba(0,0,0,0.3)] group-hover:brightness-110">
                  <XpIcon name="turn-off" size={32} />
                </span>
                <span className="text-[12px] font-bold">Turn Off</span>
              </button>

              <button
                type="button"
                onClick={handleRestart}
                className="group flex w-[80px] cursor-pointer flex-col items-center gap-2 rounded-[4px] p-2 text-center hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-[#FFE082]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-[5px] border border-white/70 bg-black/15 shadow-[0_2px_4px_rgba(0,0,0,0.3)] group-hover:brightness-110">
                  <XpIcon name="restart" size={32} />
                </span>
                <span className="text-[12px] font-bold">Restart</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleSwitchUser}
                className="group flex w-[96px] cursor-pointer flex-col items-center gap-2 rounded-[4px] p-2 text-center hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-[#FFE082]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-[5px] border border-white/70 bg-black/15 shadow-[0_2px_4px_rgba(0,0,0,0.3)] group-hover:brightness-110">
                  <XpIcon name="user-recruiter" size={32} />
                </span>
                <span className="text-[12px] font-bold">Switch User</span>
              </button>

              <button
                type="button"
                onClick={handleLogOff}
                className="group flex w-[96px] cursor-pointer flex-col items-center gap-2 rounded-[4px] p-2 text-center hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-[#FFE082]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-[5px] border border-white/70 bg-black/15 shadow-[0_2px_4px_rgba(0,0,0,0.3)] group-hover:brightness-110">
                  <XpIcon name="log-off" size={32} />
                </span>
                <span className="text-[12px] font-bold">Log Off</span>
              </button>
            </>
          )}
        </div>

        {/* Bottom Royal Blue Footer */}
        <div
          className="flex items-center justify-end px-4 py-2.5"
          style={{ background: 'linear-gradient(180deg, #0035A8 0%, #002780 100%)' }}
        >
          <button
            type="button"
            onClick={() => {
              retroAudio.playClick();
              setActiveModal(null);
            }}
            className="xp-button min-w-[74px] text-[12px]"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default PowerModal;
