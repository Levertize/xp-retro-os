import React, { useCallback, useEffect, useState } from 'react';
import { retroAudio } from '@/core/audio/retroAudio';
import { useSystemStore } from '@/stores/useSystemStore';

interface BootMenuOption {
  id: string;
  label: string;
  description: string;
  action: 'safe' | 'safe-cmd' | 'normal' | 'bios-setup';
}

const BOOT_OPTIONS: ReadonlyArray<BootMenuOption> = [
  {
    id: 'opt-safe',
    label: 'Safe Mode',
    description: 'Starts Windows XP with minimal black wallpaper and 4-corner Safe Mode diagnostics.',
    action: 'safe',
  },
  {
    id: 'opt-safe-cmd',
    label: 'Safe Mode with Command Prompt',
    description: 'Boots directly into Safe Mode Command Prompt (type "start explorer" to load full desktop).',
    action: 'safe-cmd',
  },
  {
    id: 'opt-normal',
    label: 'Start Windows Normally',
    description: 'Starts Windows XP Portfolio Edition with full Luna desktop shell and saved themes.',
    action: 'normal',
  },
  {
    id: 'opt-bios',
    label: 'Enter BIOS Setup Utility',
    description: 'Opens Phoenix - AwardBIOS CMOS Setup Utility to configure hardware and boot options.',
    action: 'bios-setup',
  },
];

export function BootMenuScreen(): React.ReactElement {
  const setBootMode = useSystemStore((s) => s.setBootMode);
  const setBootStage = useSystemStore((s) => s.setBootStage);

  const [selectedIndex, setSelectedIndex] = useState<number>(2);

  const executeOption = useCallback(
    (option: BootMenuOption) => {
      retroAudio.playClick();
      if (option.action === 'bios-setup') {
        setBootStage('bios-setup');
        return;
      }
      setBootMode(option.action);
      setBootStage('loading');
    },
    [setBootMode, setBootStage],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % BOOT_OPTIONS.length);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + BOOT_OPTIONS.length) % BOOT_OPTIONS.length);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        executeOption(BOOT_OPTIONS[selectedIndex]);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        setBootMode('normal');
        setBootStage('loading');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [executeOption, selectedIndex, setBootMode, setBootStage]);

  const activeOption = BOOT_OPTIONS[selectedIndex] ?? BOOT_OPTIONS[2];

  return (
    <div
      className="flex h-full w-full flex-col justify-between bg-[#000000] p-6 text-[#D8D8D8] select-none sm:p-10"
      style={{ fontFamily: 'var(--font-mono)' }}
      role="region"
      aria-label="Windows Advanced Options Menu"
    >
      <div className="max-w-2xl space-y-6 text-[13px] leading-6">
        <div className="space-y-1">
          <h1 className="m-0 text-[15px] font-bold text-[#FFFFFF]">
            Windows Advanced Options Menu
          </h1>
          <p className="m-0 text-[#B8B8B8]">Please select an option:</p>
        </div>

        <div className="flex flex-col gap-1.5 pl-4" role="listbox" aria-label="Boot options">
          {BOOT_OPTIONS.map((option, idx) => {
            const isSelected = idx === selectedIndex;
            return (
              <button
                key={option.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => executeOption(option)}
                className="w-full max-w-[440px] cursor-pointer px-3 py-1 text-left text-[13px] focus-visible:outline-2 focus-visible:outline-[#FFFFFF]"
                style={
                  isSelected
                    ? { backgroundColor: '#E8E8E8', color: '#000000', fontWeight: 700 }
                    : { backgroundColor: 'transparent', color: '#D8D8D8', fontWeight: 400 }
                }
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <p className="pt-2 text-[12px] text-[#A8A8A8]">{activeOption.description}</p>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-[#2E2E2E] pt-4 text-[12px] text-[#B0B0B0]">
        <div>
          Use the up and down arrow keys to move the highlight to your choice, then press ENTER.
        </div>
        <button
          type="button"
          onClick={() => executeOption(activeOption)}
          className="cursor-pointer border border-[#888888] bg-[#1A1A1A] px-3.5 py-1.5 text-[12px] font-bold text-[#FFFFFF] hover:bg-[#333333] focus-visible:outline-2 focus-visible:outline-[#FFFFFF]"
        >
          Boot Selected (ENTER)
        </button>
      </footer>
    </div>
  );
}

export default BootMenuScreen;
