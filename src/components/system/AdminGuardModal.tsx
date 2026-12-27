import React from 'react';
import { XpIcon } from '@/components/icons/XpIcons';
import { retroAudio } from '@/core/audio/retroAudio';
import { useSystemStore } from '@/stores/useSystemStore';
import { useWindowStore } from '@/stores/useWindowStore';

export function AdminGuardModal(): React.ReactElement | null {
  const adminGuardPrompt = useSystemStore((s) => s.adminGuardPrompt);
  const dismissAdminGuard = useSystemStore((s) => s.dismissAdminGuard);
  const switchUser = useSystemStore((s) => s.switchUser);

  if (!adminGuardPrompt) return null;

  const handleSwitchToAdmin = () => {
    retroAudio.playStartup();
    useWindowStore.getState().endAllProcesses();
    switchUser('Recruiter');
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="xp-admin-guard-title"
      aria-describedby="xp-admin-guard-desc"
      className="fixed inset-0 z-[9990] flex items-center justify-center bg-black/45 p-4 select-none"
    >
      <div className="xp-window xp-window--active w-full max-w-[404px] overflow-hidden">
        <header className="xp-titlebar xp-titlebar--active">
          <div className="xp-titlebar-title">
            <XpIcon name="warning" size={16} className="shrink-0" />
            <span id="xp-admin-guard-title" className="truncate">
              Windows XP Security - Administrator Required
            </span>
          </div>
          <div className="xp-caption-controls">
            <button
              type="button"
              onClick={dismissAdminGuard}
              aria-label="Close security notice"
              className="xp-caption-btn xp-caption-btn--close"
            >
              <svg width="9" height="9" viewBox="0 0 9 9" aria-hidden="true">
                <path
                  d="M1.4 0.7L4.5 3.8L7.6 0.7L8.3 1.4L5.2 4.5L8.3 7.6L7.6 8.3L4.5 5.2L1.4 8.3L0.7 7.6L3.8 4.5L0.7 1.4Z"
                  fill="currentColor"
                />
              </svg>
            </button>
          </div>
        </header>

        <div className="space-y-4 bg-[var(--xp-surface)] p-4 text-[12px] text-[var(--xp-ink)]">
          <div className="flex items-start gap-3">
            <XpIcon name="warning" size={34} className="shrink-0" />
            <div id="xp-admin-guard-desc" className="space-y-1.5 leading-[1.45]">
              <p className="m-0 font-bold text-[#003399]">
                Administrator privileges are required to perform &ldquo;{adminGuardPrompt.actionLabel}&rdquo;.
              </p>
              <p className="m-0 text-[var(--xp-ink)]">
                You are currently signed in as <strong>Guest (Limited Sandbox Account)</strong>.
                Guest sessions can freely use apps, games, Winamp, and customize their own visual
                theme, while core system actions are reserved for <strong>Recruiter (Administrator)</strong>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#D4D0C8] pt-3">
            <button
              type="button"
              onClick={handleSwitchToAdmin}
              className="xp-button xp-button--primary font-bold"
            >
              Switch to Recruiter (Admin)
            </button>
            <button
              type="button"
              onClick={() => {
                retroAudio.playClick();
                dismissAdminGuard();
              }}
              className="xp-button min-w-[74px]"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminGuardModal;
