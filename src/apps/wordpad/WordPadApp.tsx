import React, { useEffect, useState } from 'react';
import type { AppComponentProps } from '@/apps/registryComponents';
import { XpIcon } from '@/components/icons/XpIcons';
import { AppMenuBar, type MenuConfig } from '@/components/window/AppMenuBar';
import { retroAudio } from '@/core/audio/retroAudio';
import { buildDeepLinkUrl } from '@/core/deepLink';
import { useGithubStatsStore } from '@/core/github/githubSync';
import { PORTFOLIO } from '@/data/portfolio';
import { useWindowStore } from '@/stores/useWindowStore';

type ZoomLevel = 90 | 100 | 115;

function downloadPlainTextCv(): void {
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

export function WordPadApp({ window: win }: AppComponentProps): React.ReactElement {
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const activeWindowId = useWindowStore((s) => s.activeWindowId);

  const ghUser = useGithubStatsStore((s) => s.user);
  const ghRepos = useGithubStatsStore((s) => s.repos);
  const syncGithubStats = useGithubStatsStore((s) => s.syncGithubStats);

  const [zoom, setZoom] = useState<ZoomLevel>(100);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Ready. Use Print / Save PDF for a clean 1-page print layout.',
  );
  const [aboutOpen, setAboutOpen] = useState(false);

  const { profile, skills, experience, projects } = PORTFOLIO;

  useEffect(() => {
    void syncGithubStats();
  }, [syncGithubStats]);

  const handlePrintPdf = () => {
    retroAudio.playClick();
    setStatusMessage('Opening system print dialog (choose "Save as PDF")...');
    document.body.classList.add('xp-printing-cv');
    const cleanup = () => {
      document.body.classList.remove('xp-printing-cv');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    window.setTimeout(cleanup, 1200);
  };

  useEffect(() => {
    if (activeWindowId !== win.id) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'p') {
        event.preventDefault();
        handlePrintPdf();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeWindowId, win.id]);

  const handleCopyPlainText = async () => {
    retroAudio.playClick();
    try {
      await navigator.clipboard.writeText(PORTFOLIO.readmeCvText);
      setStatusMessage('Copied full plain-text CV to clipboard.');
    } catch {
      setStatusMessage('Clipboard unavailable in this browser context.');
    }
  };

  const handleCopyFastLink = async () => {
    retroAudio.playClick();
    const url = buildDeepLinkUrl({ skip: true, app: 'wordpad' });
    try {
      await navigator.clipboard.writeText(url);
      setStatusMessage('Copied direct recruiter CV link (?skip=1&app=wordpad).');
    } catch {
      setStatusMessage(url);
    }
  };

  const menus: MenuConfig[] = [
    {
      label: 'File',
      items: [
        { label: 'Print / Save as PDF...', shortcut: 'Ctrl+P', onSelect: handlePrintPdf },
        { label: 'Download Plain Text (.txt)', onSelect: () => { retroAudio.playClick(); downloadPlainTextCv(); setStatusMessage('Downloaded plain-text CV.'); } },
        { type: 'separator' },
        { label: 'Exit', onSelect: () => closeWindow(win.id) },
      ],
    },
    {
      label: 'Edit',
      items: [
        { label: 'Copy Full Resume Text', onSelect: () => void handleCopyPlainText() },
        { label: 'Copy Direct Recruiter Link', onSelect: () => void handleCopyFastLink() },
      ],
    },
    {
      label: 'View',
      items: [
        { label: 'Zoom 90%', checked: zoom === 90, onSelect: () => setZoom(90) },
        { label: 'Zoom 100%', checked: zoom === 100, onSelect: () => setZoom(100) },
        { label: 'Zoom 115%', checked: zoom === 115, onSelect: () => setZoom(115) },
      ],
    },
    {
      label: 'Help',
      items: [{ label: 'About WordPad', onSelect: () => setAboutOpen(true) }],
    },
  ];

  const scaleFactor = zoom / 100;

  return (
    <div className="flex h-full w-full flex-col bg-[var(--xp-surface)] text-[var(--xp-ink)]">
      <div className="xp-no-print">
        <AppMenuBar menus={menus} />

        {/* Classic WordPad Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--xp-bevel-shadow)] bg-[var(--xp-surface)] px-2 py-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrintPdf}
              className="xp-button xp-button--primary px-2.5 py-0.5 text-[12px]"
            >
              <XpIcon name="cv-doc" size={14} />
              <span>Print / Save as PDF</span>
            </button>
            <button
              type="button"
              onClick={() => {
                retroAudio.playClick();
                downloadPlainTextCv();
                setStatusMessage('Downloaded plain-text CV.');
              }}
              className="xp-button px-2 py-0.5 text-[12px]"
            >
              <span>Download .txt</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyFastLink()}
              className="xp-button px-2 py-0.5 text-[12px]"
            >
              <span>Copy Direct CV Link</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[11px]">
            <label className="flex items-center gap-1">
              <span className="text-[var(--xp-ink-muted)]">Zoom:</span>
              <select
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value) as ZoomLevel)}
                className="xp-select py-0 text-[11px]"
                aria-label="Document zoom"
              >
                <option value={90}>90%</option>
                <option value={100}>100%</option>
                <option value={115}>115%</option>
              </select>
            </label>
          </div>
        </div>

        {/* Classic WordPad Ruler Bar */}
        <div
          aria-hidden="true"
          className="flex h-[18px] items-end justify-between border-b border-[var(--xp-bevel-shadow)] bg-[#F7F6F0] px-6 font-mono text-[9px] text-[#716F64]"
        >
          {['0', '1', '2', '3', '4', '5', '6', '7'].map((inch) => (
            <span key={inch} className="inline-flex flex-col items-center leading-none">
              <span>{inch}</span>
              <span className="mt-0.5 block h-1.5 w-px bg-[#716F64]" />
            </span>
          ))}
        </div>
      </div>

      {/* Document Viewport */}
      <div className="xp-scrollbar xp-print-cv-viewport flex-1 overflow-auto bg-[#808080] p-4 sm:p-6">
        <article
          className="xp-print-cv-sheet mx-auto max-w-[720px] border border-[#404040] bg-[#FFFFFF] px-8 py-7 text-[#191B24] shadow-[3px_4px_10px_rgba(0,0,0,0.35)]"
          style={{
            transform: scaleFactor !== 1 ? `scale(${scaleFactor})` : undefined,
            transformOrigin: 'top center',
          }}
        >
          {/* CV Header */}
          <header className="border-b-2 border-[#003FAF] pb-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h1 className="m-0 text-[22px] font-bold tracking-tight text-[#111318]">
                {profile.fullName}
              </h1>
              <span className="text-[12px] font-bold text-[#003FAF]">
                {profile.location}
              </span>
            </div>
            <p className="mt-1 mb-2 text-[13px] font-bold text-[#434655]">{profile.role}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#2F3542]">
              <span>Email: {profile.email}</span>
              <a
                href={profile.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[#003FAF] underline"
              >
                github.com/Levertize
              </a>
              <a
                href={profile.linkedinUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[#003FAF] underline"
              >
                linkedin.com/in/iqballdwi
              </a>
              {ghUser ? (
                <span className="tabular-nums text-[#2A7B1C]">
                  ({ghUser.publicRepos} Public GitHub Repos)
                </span>
              ) : null}
            </div>
          </header>

          {/* Summary */}
          <section className="mt-4">
            <h2 className="m-0 mb-1.5 border-b border-[#D4D0C8] pb-0.5 text-[12px] font-bold uppercase tracking-wider text-[#003FAF]">
              Profile Summary
            </h2>
            <p className="m-0 text-[12px] leading-[18px] text-[#191B24]">
              {profile.summary} {profile.bioParagraphs[0]}
            </p>
          </section>

          {/* Education & Experience */}
          <section className="mt-4">
            <h2 className="m-0 mb-2 border-b border-[#D4D0C8] pb-0.5 text-[12px] font-bold uppercase tracking-wider text-[#003FAF]">
              Education &amp; Experience
            </h2>
            <div className="space-y-3">
              {experience.map((item) => (
                <div key={item.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="text-[13px] font-bold text-[#111318]">
                      {item.company} | {item.role}
                    </div>
                    <div className="tabular-nums text-[11px] font-bold text-[#434655]">
                      {item.period} ({item.location})
                    </div>
                  </div>
                  <ul className="mt-1 mb-0 list-disc space-y-0.5 pl-4 text-[11.5px] leading-[17px] text-[#242833]">
                    {item.highlights.map((bullet, idx) => (
                      <li key={idx}>{bullet}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          {/* Technical Skills */}
          <section className="mt-4">
            <h2 className="m-0 mb-1.5 border-b border-[#D4D0C8] pb-0.5 text-[12px] font-bold uppercase tracking-wider text-[#003FAF]">
              Technical Skills
            </h2>
            <div className="space-y-1 text-[11.5px] leading-[17px]">
              {skills.map((group) => (
                <div key={group.category}>
                  <span className="font-bold text-[#111318]">{group.category}: </span>
                  <span className="text-[#242833]">{group.items.join(', ')}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Selected Projects */}
          <section className="mt-4">
            <h2 className="m-0 mb-2 border-b border-[#D4D0C8] pb-0.5 text-[12px] font-bold uppercase tracking-wider text-[#003FAF]">
              Selected Projects ({projects.length})
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {projects.map((proj) => {
                const liveRepo = ghRepos[proj.repoUrl.split('/').pop()?.toLowerCase() ?? ''];
                return (
                  <div
                    key={proj.id}
                    className="border border-[#E2DFD5] bg-[#FAFAF7] p-2.5 text-[11px]"
                  >
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="font-bold text-[#111318]">
                        {proj.name} ({proj.year})
                      </span>
                      {liveRepo && liveRepo.stars > 0 ? (
                        <span className="tabular-nums text-[10px] font-bold text-[#003FAF]">
                          {liveRepo.stars} star{liveRepo.stars === 1 ? '' : 's'}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 mb-1 leading-[15px] text-[#434655]">{proj.tagline}</p>
                    <div className="text-[10px] text-[#2F3542]">
                      <strong>Stack:</strong> {proj.stack.slice(0, 5).join(', ')}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-2 text-[10px]">
                      <a
                        href={proj.repoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#003FAF] underline"
                      >
                        GitHub
                      </a>
                      {proj.demoUrl !== proj.repoUrl ? (
                        <a
                          href={proj.demoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#2A7B1C] underline"
                        >
                          Live Demo
                        </a>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </article>
      </div>

      {/* Status Bar */}
      <footer className="xp-no-print flex items-center justify-between border-t border-[var(--xp-bevel-shadow)] bg-[var(--xp-surface)] px-2.5 py-1 text-[11px] text-[var(--xp-ink-muted)]">
        <span className="truncate">{statusMessage}</span>
        <span className="shrink-0 tabular-nums">Zoom: {zoom}%</span>
      </footer>

      {aboutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="About WordPad"
          className="xp-no-print fixed inset-0 z-[9500] flex items-center justify-center bg-black/25 p-4"
        >
          <div className="xp-bevel-outset w-[320px] rounded-[4px] bg-[var(--xp-surface)] p-4 text-[12px] shadow-[2px_4px_12px_rgba(0,0,0,0.35)]">
            <div className="mb-2 flex items-center gap-2.5 font-bold">
              <XpIcon name="cv-doc" size={24} />
              <span>WordPad CV Viewer</span>
            </div>
            <p className="m-0 text-[var(--xp-ink-muted)]">
              Classic Windows XP formatted resume reader for {profile.fullName}. Press Ctrl+P or click Print / Save as PDF for a clean 1-page print export.
            </p>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setAboutOpen(false)}
                className="xp-button xp-button--primary min-w-[72px]"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default WordPadApp;
