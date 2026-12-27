import React, { useState } from 'react';
import { XpIcon } from '../icons/XpIcons';
import { useSystemStore } from '../../stores/useSystemStore';
import { retroAudio } from '../../core/audio/retroAudio';
import type { UserAccount } from '../../types/os';

interface AccountOption {
  account: UserAccount;
  icon: 'user-recruiter' | 'user-guest';
  roleBadge: string;
  subtitle: string;
  highlights: string;
}

const ACCOUNTS: ReadonlyArray<AccountOption> = [
  {
    account: 'Recruiter',
    icon: 'user-recruiter',
    roleBadge: 'Administrator',
    subtitle: 'Career & Portfolio Focus (Luna Blue)',
    highlights: 'About Me, WordPad CV/PDF, Live GitHub Projects & Full System Controls',
  },
  {
    account: 'Guest',
    icon: 'user-guest',
    roleBadge: 'Limited Sandbox',
    subtitle: 'Retro Fun & Music Mode (Olive Green)',
    highlights: 'Winamp K-ON! Player, Minesweeper, Paint Studio, Photo Viewer & YouTube Retro',
  },
];

export function WelcomeLoginScreen(): React.ReactElement {
  const bootMode = useSystemStore((s) => s.bootMode);
  const logIn = useSystemStore((s) => s.logIn);
  const skipBoot = useSystemStore((s) => s.skipBoot);
  const setActiveModal = useSystemStore((s) => s.setActiveModal);
  const [selectedUser, setSelectedUser] = useState<UserAccount>('Recruiter');

  const handleLogin = (account: UserAccount) => {
    retroAudio.playStartup();
    logIn(account);
  };

  const handleTurnOff = () => {
    retroAudio.playClick();
    setActiveModal('turn-off');
  };

  const handleSkipToDesktop = () => {
    retroAudio.playStartup();
    skipBoot();
  };

  return (
    <div
      className="flex h-full w-full flex-col justify-between overflow-hidden bg-[#5A7EDC] text-[#FFFFFF] select-none"
      role="region"
      aria-label="Windows XP Welcome Login Screen"
    >
      {/* Top deep royal blue bar */}
      <header
        className="relative flex h-[48px] shrink-0 items-center justify-between px-5 sm:h-[84px] sm:px-8"
        style={{
          background: 'linear-gradient(180deg, #002C8F 0%, #0038AD 100%)',
        }}
      >
        <div>
          {bootMode !== 'normal' && (
            <span
              className="rounded-[3px] border border-white/40 bg-[#001D66] px-2.5 py-1 text-[11px] font-bold tracking-wide text-[#FFE082]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Safe Mode
            </span>
          )}
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[2px]"
          style={{
            background:
              'linear-gradient(90deg, rgba(255,255,255,0.08) 0%, #FFFFFF 38%, #FF7A00 68%, rgba(255,122,0,0.05) 100%)',
          }}
        />
      </header>

      {/* Center cornflower-blue split panel */}
      <main
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4 py-4 sm:px-6 sm:py-8"
        style={{
          background:
            'radial-gradient(ellipse at 18% 18%, #8FB8FF 0%, #6389E5 34%, #4B6FCF 74%, #3D60BF 100%)',
        }}
      >
        <div className="mx-auto grid w-full max-w-[920px] grid-cols-1 items-center gap-5 md:grid-cols-[1fr_2px_1fr] md:gap-10">
          {/* Left branding & instruction column */}
          <div className="flex flex-col items-center text-center md:items-end md:text-right">
            <div className="flex items-center gap-3.5">
              <XpIcon name="xp-flag" size={60} />
              <div className="text-left">
                <div
                  className="flex items-start leading-none"
                  style={{
                    fontFamily: 'var(--font-display)',
                    textShadow: '0 2px 6px rgba(0, 26, 92, 0.45)',
                  }}
                >
                  <span className="text-[38px] font-bold tracking-tight text-[#FFFFFF]">
                    Windows
                  </span>
                  <span className="ml-1 text-[20px] font-extrabold text-[#FF8A1F]">
                    XP
                  </span>
                </div>
                <p
                  className="mt-0.5 text-[14px] font-semibold text-[#E5EEFF]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Portfolio Edition
                </p>
              </div>
            </div>

            <p
              className="mt-6 text-[18px] font-semibold text-[#FFFFFF]"
              style={{
                fontFamily: 'var(--font-display)',
                textShadow: '0 1px 3px rgba(0, 22, 84, 0.5)',
              }}
            >
              To begin, click your user name
            </p>
          </div>

          {/* Center vertical light divider */}
          <div
            aria-hidden="true"
            className="hidden h-[280px] w-[1px] md:block"
            style={{
              background:
                'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.62) 50%, rgba(255,255,255,0) 100%)',
            }}
          />

          {/* Right user account cards */}
          <div className="flex flex-col gap-4" role="list" aria-label="User accounts">
            {ACCOUNTS.map(({ account, icon, roleBadge, subtitle, highlights }) => {
              const isHighlighted = selectedUser === account;

              return (
                <button
                  key={account}
                  type="button"
                  onMouseEnter={() => setSelectedUser(account)}
                  onFocus={() => setSelectedUser(account)}
                  onClick={() => handleLogin(account)}
                  className="group flex w-full max-w-[400px] cursor-pointer items-center gap-4 rounded-[8px] px-3.5 py-3 text-left transition-all focus-visible:outline-2 focus-visible:outline-[#FFE082]"
                  style={
                    isHighlighted
                      ? {
                          background:
                            'linear-gradient(90deg, #1644B2 0%, #2457CB 62%, rgba(36, 87, 203, 0.08) 100%)',
                          borderTop: '1px solid rgba(255, 255, 255, 0.65)',
                          borderBottom: '1px solid rgba(255, 255, 255, 0.35)',
                          borderLeft: '1px solid rgba(255, 255, 255, 0.65)',
                          borderRight: '1px solid transparent',
                          boxShadow: '0 2px 8px rgba(0, 24, 92, 0.25)',
                        }
                      : {
                          background: 'transparent',
                          border: '1px solid transparent',
                        }
                  }
                >
                  <span
                    className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-[5px] p-[2px] transition-colors"
                    style={{
                      backgroundColor: isHighlighted ? '#F7C768' : 'rgba(255, 255, 255, 0.72)',
                      boxShadow: isHighlighted
                        ? '0 0 0 1px #D48C12, 0 2px 6px rgba(0, 18, 66, 0.4)'
                        : '0 2px 5px rgba(0, 18, 66, 0.3)',
                    }}
                  >
                    <XpIcon name={icon} size={52} />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span
                        className="text-[20px] font-bold leading-6 text-[#FFFFFF]"
                        style={{
                          fontFamily: 'var(--font-display)',
                          textShadow: '0 1px 2px rgba(0, 20, 75, 0.55)',
                        }}
                      >
                        {account}
                      </span>
                      <span
                        className={`rounded-[3px] px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          account === 'Recruiter'
                            ? 'bg-[#FFE082] text-[#0B225C]'
                            : 'bg-[#C4E8B0] text-[#1A430D]'
                        }`}
                      >
                        {roleBadge}
                      </span>
                    </span>
                    <span
                      className="mt-0.5 block text-[12px] font-semibold"
                      style={{
                        color: isHighlighted ? '#CBE2FF' : '#D9E8FF',
                      }}
                    >
                      {subtitle}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-[#D3E3FF]/90">
                      {highlights}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </main>

      {/* Bottom deep royal blue bar */}
      <footer
        className="relative flex min-h-[54px] shrink-0 flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:min-h-[78px] sm:px-8 sm:py-4"
        style={{
          background: 'linear-gradient(180deg, #0038AD 0%, #002882 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[2px]"
          style={{
            background:
              'linear-gradient(90deg, rgba(255,122,0,0.12) 0%, #FF7A00 32%, #FFFFFF 64%, rgba(255,255,255,0.08) 100%)',
          }}
        />

        <button
          type="button"
          onClick={handleTurnOff}
          className="inline-flex cursor-pointer items-center gap-2.5 rounded-[4px] px-2.5 py-1.5 text-[14px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#1148C2] focus-visible:outline-2 focus-visible:outline-[#FFE082]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          <XpIcon name="turn-off" size={24} />
          <span>Turn off computer</span>
        </button>

        <div className="flex flex-wrap items-center gap-4">
          <p className="hidden text-[12px] text-[#BBD4FF] lg:block">
            After you log on, you can explore portfolio projects, apps, and Luna themes.
          </p>
          <button
            type="button"
            onClick={handleSkipToDesktop}
            className="cursor-pointer rounded-[3px] border border-[#6EA2FF] bg-[#164EC4] px-3.5 py-1.5 text-[12px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#1F5EDB] focus-visible:outline-2 focus-visible:outline-[#FFE082]"
          >
            Skip to Desktop
          </button>
        </div>
      </footer>
    </div>
  );
}

export default WelcomeLoginScreen;
