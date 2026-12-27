import React, { useMemo, useState } from 'react';
import type { AppComponentProps } from '../registryComponents';
import { PORTFOLIO } from '../../data/portfolio';
import { XpIcon } from '../../components/icons/XpIcons';
import { TechIcon } from '../../components/icons/TechIcons';
import { useWindowStore } from '../../stores/useWindowStore';
import { retroAudio } from '../../core/audio/retroAudio';
import { buildDeepLinkUrl } from '../../core/deepLink';
import { useGithubStatsStore } from '../../core/github/githubSync';

type AboutTabId = 'general' | 'skills' | 'experience' | 'links';

const TABS: ReadonlyArray<{ id: AboutTabId; label: string }> = [
  { id: 'general', label: 'General' },
  { id: 'skills', label: 'Skills' },
  { id: 'experience', label: 'Experience' },
  { id: 'links', label: 'Links' },
];

function resolveInitialTab(rawTab: unknown): AboutTabId {
  if (
    rawTab === 'general' ||
    rawTab === 'skills' ||
    rawTab === 'experience' ||
    rawTab === 'links'
  ) {
    return rawTab;
  }
  return 'general';
}

function downloadCvTextFile(): void {
  const blob = new Blob([PORTFOLIO.readmeCvText], {
    type: 'text/plain;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = PORTFOLIO.profile.fullName.replace(/\s+/g, '_');
  link.href = url;
  link.download = `${safeName}_CV.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function AboutMeApp({ window: win }: AppComponentProps): React.ReactElement {
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const openApp = useWindowStore((s) => s.openApp);

  const [activeTab, setActiveTab] = useState<AboutTabId>(() =>
    resolveInitialTab(win.params?.tab),
  );
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedFastLink, setCopiedFastLink] = useState(false);
  const ghUser = useGithubStatsStore((s) => s.user);
  const ghStatus = useGithubStatsStore((s) => s.status);

  const { profile, skills, experience } = PORTFOLIO;

  const tabIndex = useMemo(
    () => TABS.findIndex((t) => t.id === activeTab),
    [activeTab],
  );

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = TABS[(tabIndex + 1) % TABS.length];
      setActiveTab(next.id);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prev = TABS[(tabIndex - 1 + TABS.length) % TABS.length];
      setActiveTab(prev.id);
    }
  };

  const handleDownloadCv = () => {
    retroAudio.playClick();
    downloadCvTextFile();
  };

  const handleCopyEmail = async () => {
    retroAudio.playClick();
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      setCopiedEmail(false);
    }
  };

  const handleClose = () => {
    retroAudio.playClick();
    closeWindow(win.id);
  };

  return (
    <div className="flex h-full w-full flex-col bg-[var(--xp-surface)] p-3 text-[var(--xp-ink)]">
      {/* Classic XP Property Sheet Tabs */}
      <div className="xp-tabs" role="tablist" aria-label="About Me sections">
        {TABS.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`about-tab-${tab.id}`}
              aria-selected={isSelected}
              aria-controls={`about-panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => {
                retroAudio.playClick();
                setActiveTab(tab.id);
              }}
              onKeyDown={handleTabKeyDown}
              className={`xp-tab ${isSelected ? 'xp-tab--active' : ''}`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Active Tab Panel */}
      <div
        id={`about-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`about-tab-${activeTab}`}
        className="xp-tabpanel xp-scrollbar flex-1 overflow-y-auto"
      >
        {activeTab === 'general' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[132px_1fr]">
              {/* Left System & Profile Emblem */}
              <div className="flex flex-col items-center justify-center gap-2 border border-[#D8D4C5] bg-[var(--xp-surface-low)] p-3 text-center">
                <div className="relative flex items-center justify-center">
                  <XpIcon name="my-computer" size={64} />
                  <span className="absolute -right-2 -bottom-1">
                    <XpIcon name="about-me" size={26} />
                  </span>
                </div>
                <div className="pt-1 text-[11px] font-bold text-[var(--xp-primary-dark)]">
                  {profile.systemSpecs.computerName}
                </div>
                <div className="text-[11px] leading-4 text-[var(--xp-ink-muted)]">
                  {profile.location}
                </div>
              </div>

              {/* Right System Properties Readout */}
              <div className="space-y-2.5 text-[12px] leading-[17px]">
                <div>
                  <div className="font-bold text-[var(--xp-ink)]">System:</div>
                  <div className="pl-3">
                    <div>Windows XP Portfolio Edition</div>
                    <div className="text-[var(--xp-ink-muted)]">
                      {profile.systemSpecs.servicePack}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="font-bold text-[var(--xp-ink)]">
                    Registered to:
                  </div>
                  <div className="pl-3">
                    <div className="font-bold text-[var(--xp-primary-dark)]">
                      {profile.fullName}
                    </div>
                    <div>{profile.role}</div>
                    <div className="text-[var(--xp-ink-muted)]">
                      {profile.availability}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="font-bold text-[var(--xp-ink)]">Computer:</div>
                  <div className="pl-3 text-[var(--xp-ink-muted)]">
                    <div>{profile.systemSpecs.processor}</div>
                    <div>{profile.systemSpecs.memory}</div>
                  </div>
                </div>
              </div>
            </div>

            <fieldset className="xp-fieldset space-y-2 bg-[var(--xp-surface-lowest)]">
              <legend>Developer Overview</legend>
              <p className="text-[13px] font-bold leading-[18px] text-[var(--xp-ink)]">
                {profile.summary}
              </p>
              {profile.bioParagraphs.map((paragraph, index) => (
                <p
                  key={index}
                  className="text-[12px] leading-[18px] text-[var(--xp-ink-muted)]"
                >
                  {paragraph}
                </p>
              ))}
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    retroAudio.playClick();
                    openApp('explorer', { folderPath: 'C:/Projects' });
                  }}
                  className="xp-button"
                >
                  <XpIcon name="folder" size={16} />
                  <span>Browse My Projects</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    retroAudio.playClick();
                    openApp('wordpad');
                  }}
                  className="xp-button xp-button--primary"
                >
                  <XpIcon name="cv-doc" size={16} />
                  <span>Formatted CV / Print PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    retroAudio.playClick();
                    openApp('notepad', { filePath: 'C:/Desktop/README_CV.txt' });
                  }}
                  className="xp-button"
                >
                  <XpIcon name="notepad" size={16} />
                  <span>Open README_CV.txt</span>
                </button>
              </div>
            </fieldset>
          </div>
        )}

        {activeTab === 'skills' && (
          <div className="space-y-3">
            <p className="text-[12px] text-[var(--xp-ink-muted)]">
              Core languages, frameworks, and runtime technologies used in
              production systems.
            </p>
            {skills.map((group) => (
              <fieldset
                key={group.category}
                className="xp-fieldset bg-[var(--xp-surface-lowest)]"
              >
                <legend>{group.category}</legend>
                <div className="flex flex-wrap gap-1.5">
                  {group.items.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1.5 border border-[#ACA899] bg-[#F5F4EA] px-2.5 py-1 text-[12px] font-bold text-[#191B24]"
                      style={{
                        boxShadow: 'inset 1px 1px 0 #FFFFFF',
                      }}
                    >
                      <TechIcon name={skill} size={15} />
                      <span>{skill}</span>
                    </span>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
        )}

        {activeTab === 'experience' && (
          <div className="space-y-3">
            {experience.map((item) => (
              <fieldset
                key={item.id}
                className="xp-fieldset space-y-2 bg-[var(--xp-surface-lowest)]"
              >
                <legend>{item.company}</legend>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-[13px] font-bold text-[var(--xp-ink)]">
                    {item.role}
                  </div>
                  <div className="tabular-nums text-[11px] font-bold text-[var(--xp-primary-dark)]">
                    {item.period} | {item.location}
                  </div>
                </div>
                <p className="text-[12px] leading-[17px] text-[var(--xp-ink-muted)]">
                  {item.summary}
                </p>
                <ul className="list-disc space-y-1 pl-5 text-[12px] leading-[17px] text-[var(--xp-ink)]">
                  {item.highlights.map((bullet, idx) => (
                    <li key={idx}>{bullet}</li>
                  ))}
                </ul>
              </fieldset>
            ))}
          </div>
        )}

        {activeTab === 'links' && (
          <div className="space-y-4">
            <fieldset className="xp-fieldset space-y-3 bg-[var(--xp-surface-lowest)]">
              <legend>Profiles & Direct Contact</legend>
              <div className="space-y-2 text-[12px]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E2D5] pb-2">
                  <div>
                    <div className="font-bold text-[var(--xp-ink)]">
                      GitHub{' '}
                      {ghUser ? (
                        <span className="ml-1 font-normal tabular-nums text-[#2A7B1C]">
                          ({ghUser.publicRepos} public repos | {ghStatus})
                        </span>
                      ) : null}
                    </div>
                    <div className="text-[var(--xp-ink-muted)]">
                      {profile.githubUrl}
                    </div>
                  </div>
                  <a
                    href={profile.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="xp-button no-underline"
                  >
                    Open GitHub
                  </a>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E2D5] pb-2">
                  <div>
                    <div className="font-bold text-[var(--xp-ink)]">LinkedIn</div>
                    <div className="text-[var(--xp-ink-muted)]">
                      {profile.linkedinUrl}
                    </div>
                  </div>
                  <a
                    href={profile.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="xp-button no-underline"
                  >
                    Open LinkedIn
                  </a>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-[var(--xp-ink)]">Email</div>
                    <div className="text-[var(--xp-ink-muted)]">
                      {profile.email}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyEmail}
                      className="xp-button"
                    >
                      {copiedEmail ? 'Copied!' : 'Copy Email'}
                    </button>
                    <a
                      href={`mailto:${profile.email}`}
                      className="xp-button no-underline"
                    >
                      Send Email
                    </a>
                  </div>
                </div>
              </div>
            </fieldset>

            <fieldset className="xp-fieldset space-y-2.5 bg-[var(--xp-surface-lowest)]">
              <legend>Resume &amp; Recruiter Fast-Link</legend>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <XpIcon name="cv-doc" size={28} />
                  <div className="text-[12px]">
                    <div className="font-bold text-[var(--xp-ink)]">
                      Curriculum Vitae (Print PDF or Plain Text)
                    </div>
                    <div className="text-[var(--xp-ink-muted)]">
                      Open WordPad to print a 1-page PDF or download a .txt copy.
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      retroAudio.playClick();
                      openApp('wordpad');
                    }}
                    className="xp-button xp-button--primary"
                  >
                    Open CV / Print PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCv}
                    className="xp-button"
                  >
                    Download .txt
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E2D5] pt-2 text-[11px]">
                <span className="text-[var(--xp-ink-muted)]">
                  Direct HR link skips BIOS straight to About Me (<code>?skip=1&amp;app=about-me</code>).
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    retroAudio.playClick();
                    try {
                      await navigator.clipboard.writeText(
                        buildDeepLinkUrl({ skip: true, app: 'about-me' }),
                      );
                      setCopiedFastLink(true);
                      window.setTimeout(() => setCopiedFastLink(false), 2000);
                    } catch {
                      setCopiedFastLink(false);
                    }
                  }}
                  className="xp-button px-2 py-0.5 text-[11px]"
                >
                  {copiedFastLink ? 'Copied Fast-Link!' : 'Copy Recruiter Fast-Link'}
                </button>
              </div>
            </fieldset>
          </div>
        )}
      </div>

      {/* Classic XP Dialog Footer */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadCv}
            className="xp-button"
          >
            <XpIcon name="cv-doc" size={16} />
            <span>Download CV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              retroAudio.playClick();
              openApp('recap');
            }}
            className="xp-button"
          >
            <XpIcon name="recap" size={16} />
            <span>Watch My Recap</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="xp-button xp-button--primary min-w-[74px]"
          >
            OK
          </button>
          <button
            type="button"
            onClick={handleClose}
            className="xp-button min-w-[74px]"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default AboutMeApp;
