import React, { useId } from 'react';

export type XpIconName =
  | 'my-computer'
  | 'about-me'
  | 'folder'
  | 'folder-open'
  | 'txt-file'
  | 'image-file'
  | 'recycle-bin'
  | 'cv-doc'
  | 'notepad'
  | 'cmd'
  | 'paint'
  | 'photo-viewer'
  | 'minesweeper'
  | 'winamp'
  | 'ie6'
  | 'calculator'
  | 'display-properties'
  | 'task-manager'
  | 'run'
  | 'xp-flag'
  | 'user-recruiter'
  | 'user-guest'
  | 'log-off'
  | 'turn-off'
  | 'restore-os'
  | 'volume-on'
  | 'volume-muted'
  | 'network'
  | 'warning'
  | 'error'
  | 'info'
  | 'search'
  | 'back'
  | 'forward'
  | 'up'
  | 'network-disconnected'
  | 'volume-mixer'
  | 'clock-calendar'
  | 'show-desktop'
  | 'screen-saver'
  | 'properties'
  | 'bios-chip'
  | 'standby'
  | 'restart'
  | 'history'
  | 'favorites'
  | 'settings'
  | 'recap'
  | 'vlc'
  | 'vscode'
  | 'home'
  | 'gallery'
  | 'downloads'
  | 'music'
  | 'videos'
  | 'hard-drive'
  | 'desktop-folder'
  | 'documents-folder'
  | 'pictures-folder';

export interface XpIconProps {
  name: XpIconName;
  size?: number;
  className?: string;
}

function renderIconGraphic(name: XpIconName, idPrefix: string): React.ReactNode {
  const g = (suffix: string) => `${idPrefix}-${suffix}`;

  switch (name) {
    case 'my-computer':
      return (
        <>
          <defs>
            <linearGradient id={g('crt-case')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F4F6FA" />
              <stop offset="55%" stopColor="#D7DFEC" />
              <stop offset="100%" stopColor="#9FAEC4" />
            </linearGradient>
            <linearGradient id={g('crt-screen')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6EC5FF" />
              <stop offset="45%" stopColor="#2C7CE5" />
              <stop offset="100%" stopColor="#124296" />
            </linearGradient>
            <linearGradient id={g('crt-base')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ECEFF5" />
              <stop offset="100%" stopColor="#9BA8BC" />
            </linearGradient>
          </defs>
          {/* Desktop tower base */}
          <rect x="3" y="23" width="26" height="6" rx="1.2" fill={`url(#${g('crt-base')})`} stroke="#45546A" strokeWidth="1.2" />
          <line x1="6" y1="26" x2="17" y2="26" stroke="#64748B" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="24.5" cy="26" r="1.2" fill="#3CC13B" stroke="#1B661A" strokeWidth="0.6" />
          {/* Monitor neck */}
          <path d="M12 20.5h8l1.5 2.5h-11z" fill="#B4C1D4" stroke="#45546A" strokeWidth="1" />
          {/* Monitor casing */}
          <rect x="4" y="3" width="24" height="18" rx="2.2" fill={`url(#${g('crt-case')})`} stroke="#3B4B63" strokeWidth="1.3" />
          {/* Glossy CRT screen */}
          <rect x="6.5" y="5.5" width="19" height="12.5" rx="1" fill={`url(#${g('crt-screen')})`} stroke="#193A75" strokeWidth="1" />
          {/* Screen highlight reflection */}
          <path d="M7.5 6.5h17v4.5c-5 1-11 2.2-17 1.5z" fill="#FFFFFF" opacity="0.28" />
          {/* Mini Bliss hill inside monitor */}
          <path d="M7 17.5c4-3.2 10-3.8 18-1.5v1.5H7z" fill="#5CC435" opacity="0.85" />
          <circle cx="24" cy="19.3" r="0.8" fill="#46D145" />
        </>
      );

    case 'about-me':
      return (
        <>
          <defs>
            <linearGradient id={g('badge-bg')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#65B8FF" />
              <stop offset="55%" stopColor="#2673DC" />
              <stop offset="100%" stopColor="#14459E" />
            </linearGradient>
            <linearGradient id={g('head')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFE1BD" />
              <stop offset="100%" stopColor="#E4A972" />
            </linearGradient>
            <linearGradient id={g('shirt')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#9ED4FF" />
              <stop offset="100%" stopColor="#2F7CE0" />
            </linearGradient>
          </defs>
          <rect x="3" y="3" width="26" height="26" rx="4.5" fill={`url(#${g('badge-bg')})`} stroke="#143D82" strokeWidth="1.4" />
          <path d="M4.5 6.5A2.5 2.5 0 017 4h18a2.5 2.5 0 012.5 2.5V13c-7 2.2-16 2.2-23 0z" fill="#FFFFFF" opacity="0.24" />
          {/* Shoulders */}
          <path d="M7.5 27c.8-5.5 4.2-8.2 8.5-8.2s7.7 2.7 8.5 8.2z" fill={`url(#${g('shirt')})`} stroke="#163F7A" strokeWidth="1.2" />
          {/* Collar */}
          <path d="M13 19.2l3 3 3-3" fill="#FFFFFF" stroke="#163F7A" strokeWidth="0.9" strokeLinejoin="round" />
          {/* Head */}
          <circle cx="16" cy="12.2" r="4.6" fill={`url(#${g('head')})`} stroke="#7C4D25" strokeWidth="1.2" />
          {/* Hair highlight */}
          <path d="M11.6 11.4c.5-3 2.5-4.3 4.8-4.3 2.1 0 3.7 1.3 4.1 3.7-1.7-1.1-3.4-1.3-5.2-1.1-1.4.2-2.6.8-3.7 1.7z" fill="#5A391E" />
          {/* Golden star badge */}
          <path
            d="M25.5 4.5l1.1 2.2 2.4.3-1.8 1.7.4 2.4-2.1-1.1-2.1 1.1.4-2.4-1.8-1.7 2.4-.3z"
            fill="#FFE259"
            stroke="#A86E08"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
        </>
      );

    case 'folder':
      return (
        <>
          <defs>
            <linearGradient id={g('f-back')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FBE178" />
              <stop offset="100%" stopColor="#D49B2A" />
            </linearGradient>
            <linearGradient id={g('f-front')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF0A8" />
              <stop offset="22%" stopColor="#F5D05A" />
              <stop offset="100%" stopColor="#D49B2A" />
            </linearGradient>
          </defs>
          {/* Back tab */}
          <path
            d="M3 8.2C3 7 3.9 6 5.1 6h6.4c.8 0 1.4.4 1.9 1l1.2 1.5h12.3c1.1 0 2 .9 2 2v14.8c0 1.1-.9 2-2 2H5c-1.1 0-2-.9-2-2V8.2z"
            fill={`url(#${g('f-back')})`}
            stroke="#9A6A12"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Crisp white paper hint */}
          <rect x="5.5" y="9.5" width="21" height="4" rx="0.6" fill="#FFFFFF" stroke="#C5A35A" strokeWidth="0.7" />
          {/* Front flap */}
          <path
            d="M2.6 12.2c0-.9.7-1.7 1.7-1.7h23.4c1 0 1.7.8 1.7 1.7l-.9 13.4c-.1 1-.9 1.7-1.9 1.7H5.4c-1 0-1.8-.7-1.9-1.7l-.9-13.4z"
            fill={`url(#${g('f-front')})`}
            stroke="#9A6A12"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Top glossy bevel */}
          <line x1="4.5" y1="11.8" x2="27.5" y2="11.8" stroke="#FFF9D6" strokeWidth="1.2" strokeLinecap="round" />
        </>
      );

    case 'folder-open':
      return (
        <>
          <defs>
            <linearGradient id={g('fo-back')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F9DC6D" />
              <stop offset="100%" stopColor="#C98F21" />
            </linearGradient>
            <linearGradient id={g('fo-front')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF2B0" />
              <stop offset="30%" stopColor="#F5D05A" />
              <stop offset="100%" stopColor="#D49B2A" />
            </linearGradient>
          </defs>
          {/* Upright back */}
          <path
            d="M3.5 7.5c0-1 .8-1.8 1.8-1.8h6.2c.7 0 1.3.3 1.7.9l1.2 1.4h11.3c1 0 1.8.8 1.8 1.8v14.7c0 1-.8 1.8-1.8 1.8H5.3c-1 0-1.8-.8-1.8-1.8V7.5z"
            fill={`url(#${g('fo-back')})`}
            stroke="#9A6A12"
            strokeWidth="1.3"
          />
          {/* White document peeking */}
          <path d="M6.5 9.8h17l.6 6.2H6z" fill="#FFFFFF" stroke="#B79E68" strokeWidth="0.9" />
          <line x1="9" y1="12.2" x2="20" y2="12.2" stroke="#9EB2CC" strokeWidth="1" />
          {/* Tilted open front flap */}
          <path
            d="M2.2 14.8c-.2-.9.5-1.8 1.5-1.8h24.8c1 0 1.7.9 1.4 1.8l-2.6 10.2c-.2.8-.9 1.4-1.8 1.4H5.3c-.9 0-1.6-.6-1.8-1.4l-1.3-10.2z"
            fill={`url(#${g('fo-front')})`}
            stroke="#9A6A12"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <line x1="4.4" y1="14.4" x2="27.8" y2="14.4" stroke="#FFF9D6" strokeWidth="1.2" strokeLinecap="round" />
        </>
      );

    case 'txt-file':
      return (
        <>
          <defs>
            <linearGradient id={g('doc')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#DCE8F7" />
            </linearGradient>
          </defs>
          <path
            d="M6 3h13.5L26 9.5V28a1 1 0 01-1 1H6a1 1 0 01-1-1V4a1 1 0 011-1z"
            fill={`url(#${g('doc')})`}
            stroke="#4F6B94"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path d="M19.5 3v6.5H26" fill="#C7D9F1" stroke="#4F6B94" strokeWidth="1.2" strokeLinejoin="round" />
          <line x1="9" y1="12.5" x2="22" y2="12.5" stroke="#5E79A0" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="9" y1="16.2" x2="22" y2="16.2" stroke="#5E79A0" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="9" y1="19.9" x2="22" y2="19.9" stroke="#5E79A0" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="9" y1="23.6" x2="17" y2="23.6" stroke="#5E79A0" strokeWidth="1.4" strokeLinecap="round" />
        </>
      );

    case 'image-file':
      return (
        <>
          <defs>
            <linearGradient id={g('img-doc')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E1ECF8" />
            </linearGradient>
            <linearGradient id={g('img-sky')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B93F5" />
              <stop offset="100%" stopColor="#B8E0FF" />
            </linearGradient>
          </defs>
          <path
            d="M5.5 3h14L26.5 10v18a1 1 0 01-1 1h-20a1 1 0 01-1-1V4a1 1 0 011-1z"
            fill={`url(#${g('img-doc')})`}
            stroke="#4F6B94"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path d="M19.5 3v7h7" fill="#C8DCF4" stroke="#4F6B94" strokeWidth="1.2" strokeLinejoin="round" />
          {/* Embedded miniature landscape */}
          <rect x="8" y="12" width="15" height="12.5" rx="0.8" fill={`url(#${g('img-sky')})`} stroke="#3B5B84" strokeWidth="1" />
          <circle cx="19.5" cy="15.3" r="1.7" fill="#FFE45E" />
          <path d="M8.5 24l4.5-6 3.5 3.6 2.5-2.6 3.5 5z" fill="#3B8E26" />
          <path d="M8.5 24c4-2.4 9.5-2.6 14-.8V24z" fill="#68C83E" />
        </>
      );

    case 'recycle-bin':
      return (
        <>
          <defs>
            <linearGradient id={g('bin-body')} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#C4D8EE" />
              <stop offset="45%" stopColor="#EFF6FD" />
              <stop offset="100%" stopColor="#8AA9CC" />
            </linearGradient>
            <linearGradient id={g('bin-rim')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F5FAFF" />
              <stop offset="100%" stopColor="#94B3D6" />
            </linearGradient>
          </defs>
          {/* Crumpled paper inside */}
          <path d="M9.5 8l3-3 3.5 2 3-2.5 3.5 3.5-2 2.5H11z" fill="#FFFFFF" stroke="#859AB3" strokeWidth="1" strokeLinejoin="round" />
          {/* Bin body */}
          <path
            d="M6.5 9.5h19l-2.2 17.8c-.2 1.2-1.2 2-2.4 2h-9.8c-1.2 0-2.2-.8-2.4-2L6.5 9.5z"
            fill={`url(#${g('bin-body')})`}
            stroke="#446284"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Subtle glass ribs */}
          <line x1="11" y1="12" x2="12" y2="27.5" stroke="#7A9BC0" strokeWidth="0.9" opacity="0.65" />
          <line x1="21" y1="12" x2="20" y2="27.5" stroke="#7A9BC0" strokeWidth="0.9" opacity="0.65" />
          {/* Rim */}
          <ellipse cx="16" cy="9.5" rx="10" ry="2.6" fill={`url(#${g('bin-rim')})`} stroke="#446284" strokeWidth="1.3" />
          {/* Classic green recycle triangle mark */}
          <path d="M16 14.5l3 5.2h-6z" fill="none" stroke="#2D9C2E" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M13 21.8h6" stroke="#2D9C2E" strokeWidth="1.7" strokeLinecap="round" />
        </>
      );

    case 'cv-doc':
      return (
        <>
          <defs>
            <linearGradient id={g('cv-page')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E4EEFA" />
            </linearGradient>
            <linearGradient id={g('cv-bar')} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1D56C2" />
              <stop offset="100%" stopColor="#4A8FF0" />
            </linearGradient>
          </defs>
          <path
            d="M5.5 3h14L26 9.5V28a1 1 0 01-1 1H5.5a1 1 0 01-1-1V4a1 1 0 011-1z"
            fill={`url(#${g('cv-page')})`}
            stroke="#3C5A8A"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path d="M19.5 3v6.5H26" fill="#C2D8F2" stroke="#3C5A8A" strokeWidth="1.2" strokeLinejoin="round" />
          {/* Blue header stripe */}
          <rect x="7.5" y="7" width="10" height="3.2" rx="0.6" fill={`url(#${g('cv-bar')})`} />
          {/* Resume lines */}
          <rect x="7.5" y="12.5" width="4.5" height="4.5" rx="0.6" fill="#7FB8F7" stroke="#3263A8" strokeWidth="0.8" />
          <line x1="14" y1="13.5" x2="22.5" y2="13.5" stroke="#486896" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="14" y1="16.2" x2="21.5" y2="16.2" stroke="#486896" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="7.5" y1="20.2" x2="22.5" y2="20.2" stroke="#486896" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="7.5" y1="23.4" x2="17.5" y2="23.4" stroke="#486896" strokeWidth="1.3" strokeLinecap="round" />
          {/* Gold credential seal */}
          <circle cx="22.5" cy="24" r="3.6" fill="#F8C846" stroke="#9B660B" strokeWidth="1.1" />
          <path d="M21 24l1 1.2 2.2-2.3" fill="none" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case 'notepad':
      return (
        <>
          <defs>
            <linearGradient id={g('np-cover')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8DE0F2" />
              <stop offset="100%" stopColor="#359BB8" />
            </linearGradient>
            <linearGradient id={g('np-page')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E6F1F8" />
            </linearGradient>
          </defs>
          {/* Back cover */}
          <rect x="6" y="5" width="20" height="24" rx="1.6" fill={`url(#${g('np-cover')})`} stroke="#205C73" strokeWidth="1.3" />
          {/* White lined paper */}
          <rect x="8" y="8" width="16" height="19" rx="0.8" fill={`url(#${g('np-page')})`} stroke="#5F87A0" strokeWidth="0.9" />
          {/* Spiral rings */}
          <path d="M9 3.5v3.5M12.5 3.5v3.5M16 3.5v3.5M19.5 3.5v3.5M23 3.5v3.5" stroke="#2D4A5E" strokeWidth="1.6" strokeLinecap="round" />
          {/* Lined text */}
          <line x1="10.5" y1="12" x2="21.5" y2="12" stroke="#6B98B8" strokeWidth="1.1" />
          <line x1="10.5" y1="15.5" x2="21.5" y2="15.5" stroke="#6B98B8" strokeWidth="1.1" />
          <line x1="10.5" y1="19" x2="19" y2="19" stroke="#6B98B8" strokeWidth="1.1" />
          <line x1="10.5" y1="22.5" x2="17" y2="22.5" stroke="#6B98B8" strokeWidth="1.1" />
          {/* Angled yellow pencil */}
          <path d="M19 23.5l8-8 2.3 2.3-8 8-3 .7z" fill="#F8C840" stroke="#7A520B" strokeWidth="1" strokeLinejoin="round" />
          <path d="M26.2 14.7l1.8-1.8 2.3 2.3-1.8 1.8z" fill="#E87878" stroke="#7A3131" strokeWidth="0.9" />
        </>
      );

    case 'cmd':
      return (
        <>
          <defs>
            <linearGradient id={g('cmd-bar')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B87F5" />
              <stop offset="100%" stopColor="#1B52B8" />
            </linearGradient>
          </defs>
          <rect x="2.5" y="4.5" width="27" height="23" rx="2.2" fill="#ECE9D8" stroke="#19428F" strokeWidth="1.3" />
          <path d="M3 6.5c0-.9.7-1.5 1.5-1.5h23c.8 0 1.5.6 1.5 1.5V10H3z" fill={`url(#${g('cmd-bar')})`} />
          <rect x="25" y="6.3" width="2.4" height="2.4" rx="0.4" fill="#E34B32" />
          {/* Black console screen */}
          <rect x="4.5" y="11" width="23" height="14.5" fill="#0E1218" stroke="#4D5D73" strokeWidth="0.9" />
          {/* Vector C:\_ prompt */}
          <path d="M10.5 15.2a2.5 2.5 0 100 4.2" fill="none" stroke="#E6EEF8" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="12.8" cy="16.2" r="0.7" fill="#E6EEF8" />
          <circle cx="12.8" cy="18.6" r="0.7" fill="#E6EEF8" />
          <line x1="15" y1="14.6" x2="17.2" y2="20" stroke="#E6EEF8" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="19" y1="19.8" x2="23.5" y2="19.8" stroke="#7DFF88" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );

    case 'paint':
      return (
        <>
          <defs>
            <linearGradient id={g('palette')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FBE5B8" />
              <stop offset="100%" stopColor="#D9A05B" />
            </linearGradient>
          </defs>
          {/* Wooden artist palette */}
          <path
            d="M15.8 5C9.2 5 4 9.8 4 15.8c0 5.6 4.4 10.2 10.3 10.2 2.2 0 3.7-1.1 3.7-2.6 0-1.1-.7-1.8-.7-2.6 0-1 .8-1.7 1.9-1.7h2.4c3.6 0 6.4-2.5 6.4-6C28 8.4 22.5 5 15.8 5zm-3.2 16.8a1.9 1.9 0 110-3.8 1.9 1.9 0 010 3.8z"
            fill={`url(#${g('palette')})`}
            stroke="#7A4C18"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Paint dabs */}
          <circle cx="10.2" cy="12" r="2.1" fill="#E6392E" stroke="#8F1D16" strokeWidth="0.7" />
          <circle cx="15.4" cy="9.4" r="2" fill="#F8C828" stroke="#9C7308" strokeWidth="0.7" />
          <circle cx="21" cy="10.8" r="2" fill="#2A7CE5" stroke="#15478E" strokeWidth="0.7" />
          <circle cx="23.2" cy="15.2" r="1.8" fill="#46B832" stroke="#1E6914" strokeWidth="0.7" />
          {/* Angled brush */}
          <path d="M18.2 21.5l8.8-11 2 1.6-8.8 11z" fill="#3B82D6" stroke="#1A457A" strokeWidth="0.9" />
          <path d="M16.2 24.4c.5-2.1 1.7-3 3.2-2.6.6 1.5-.3 3.1-2.5 3.6-.5.1-.9-.4-.7-1z" fill="#E84B3C" stroke="#7A1D15" strokeWidth="0.8" />
        </>
      );

    case 'minesweeper':
      return (
        <>
          <defs>
            <radialGradient id={g('mine')} cx="35%" cy="32%" r="65%">
              <stop offset="0%" stopColor="#778496" />
              <stop offset="35%" stopColor="#2A313D" />
              <stop offset="100%" stopColor="#0E1218" />
            </radialGradient>
          </defs>
          {/* Spikes */}
          <path
            d="M16 3v26M3 16h26M6.8 6.8l18.4 18.4M25.2 6.8L6.8 25.2"
            stroke="#1A2029"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          {/* Mine sphere */}
          <circle cx="16" cy="16" r="8.5" fill={`url(#${g('mine')})`} stroke="#0B0E14" strokeWidth="1.3" />
          {/* Glossy specular shine */}
          <ellipse cx="13" cy="12.8" rx="2.4" ry="1.8" transform="rotate(-25 13 12.8)" fill="#FFFFFF" opacity="0.85" />
          <circle cx="18.8" cy="18.6" r="1.4" fill="#FF3B30" opacity="0.75" />
        </>
      );

    case 'winamp':
      return (
        <>
          <defs>
            <linearGradient id={g('wa-bg')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#485060" />
              <stop offset="100%" stopColor="#1A1E26" />
            </linearGradient>
            <linearGradient id={g('wa-bolt')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF078" />
              <stop offset="48%" stopColor="#F5A623" />
              <stop offset="100%" stopColor="#D15808" />
            </linearGradient>
          </defs>
          <rect x="3" y="3" width="26" height="26" rx="4" fill={`url(#${g('wa-bg')})`} stroke="#0F131A" strokeWidth="1.4" />
          <rect x="4.5" y="4.5" width="23" height="23" rx="3" fill="none" stroke="#8592A6" strokeWidth="0.9" opacity="0.65" />
          {/* Classic lightning bolt */}
          <path
            d="M18.2 5.5L9.5 17.2h5.8l-2 9.3 9.4-12h-6z"
            fill={`url(#${g('wa-bolt')})`}
            stroke="#7A2E04"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </>
      );

    case 'ie6':
      return (
        <>
          <defs>
            <linearGradient id={g('ie-blue')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#72CEFF" />
              <stop offset="45%" stopColor="#1D7BE0" />
              <stop offset="100%" stopColor="#0E4499" />
            </linearGradient>
            <linearGradient id={g('ie-ring')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF080" />
              <stop offset="55%" stopColor="#F2B424" />
              <stop offset="100%" stopColor="#C47808" />
            </linearGradient>
          </defs>
          {/* Back of golden swoosh */}
          <path
            d="M6.2 22.8c-2.6-3.2-1.4-9.3 3.7-13.6 5.2-4.4 12.1-5.6 15.2-2.7"
            fill="none"
            stroke={`url(#${g('ie-ring')})`}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          {/* Classic glossy blue e */}
          <path
            d="M24.2 17.2c.2-5.4-3.3-9.5-8.4-9.5-5.3 0-9.1 4-9.1 9.1 0 5.3 3.8 9.2 9.3 9.2 3.8 0 6.7-1.7 8-4.5h-4.7c-.8 1-1.9 1.5-3.3 1.5-2.6 0-4.4-1.5-4.7-4h12.9v-1.8zm-12.8-1.7c.4-2.3 2.1-3.9 4.4-3.9 2.2 0 3.8 1.5 4.1 3.9h-8.5z"
            fill={`url(#${g('ie-blue')})`}
            stroke="#0D367A"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Front of golden orbital ring */}
          <path
            d="M25.6 7.4c2.8 3.2 1.2 9.6-4.1 14-5.1 4.2-11.9 5.3-15.1 2.2"
            fill="none"
            stroke={`url(#${g('ie-ring')})`}
            strokeWidth="2.9"
            strokeLinecap="round"
          />
        </>
      );

    case 'calculator':
      return (
        <>
          <defs>
            <linearGradient id={g('calc-body')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#DCE6F5" />
              <stop offset="100%" stopColor="#8BA2C2" />
            </linearGradient>
          </defs>
          <rect x="6" y="3" width="20" height="26" rx="2.4" fill={`url(#${g('calc-body')})`} stroke="#384D6B" strokeWidth="1.3" />
          {/* LCD screen */}
          <rect x="8.8" y="5.8" width="14.4" height="5.4" rx="0.8" fill="#CDE5B8" stroke="#4D6644" strokeWidth="1" />
          <line x1="17" y1="8.5" x2="21.2" y2="8.5" stroke="#2D4A24" strokeWidth="1.4" strokeLinecap="round" />
          {/* Keys */}
          <rect x="8.8" y="13.5" width="3.5" height="3" rx="0.5" fill="#F8FAFC" stroke="#4F6380" strokeWidth="0.7" />
          <rect x="14.2" y="13.5" width="3.5" height="3" rx="0.5" fill="#F8FAFC" stroke="#4F6380" strokeWidth="0.7" />
          <rect x="19.6" y="13.5" width="3.5" height="3" rx="0.5" fill="#E35846" stroke="#8C2518" strokeWidth="0.7" />
          <rect x="8.8" y="18.2" width="3.5" height="3" rx="0.5" fill="#F8FAFC" stroke="#4F6380" strokeWidth="0.7" />
          <rect x="14.2" y="18.2" width="3.5" height="3" rx="0.5" fill="#F8FAFC" stroke="#4F6380" strokeWidth="0.7" />
          <rect x="19.6" y="18.2" width="3.5" height="3" rx="0.5" fill="#468BE0" stroke="#1E4B8A" strokeWidth="0.7" />
          <rect x="8.8" y="22.9" width="8.9" height="3" rx="0.5" fill="#F8FAFC" stroke="#4F6380" strokeWidth="0.7" />
          <rect x="19.6" y="22.9" width="3.5" height="3" rx="0.5" fill="#468BE0" stroke="#1E4B8A" strokeWidth="0.7" />
        </>
      );

    case 'display-properties':
      return (
        <>
          <defs>
            <linearGradient id={g('dp-case')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F5F7FA" />
              <stop offset="100%" stopColor="#A6B4C8" />
            </linearGradient>
            <linearGradient id={g('dp-sky')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2D82EB" />
              <stop offset="100%" stopColor="#9ED4FF" />
            </linearGradient>
          </defs>
          {/* Stand */}
          <path d="M12.5 22.5h7l2 4.5h-11z" fill="#B2C0D4" stroke="#46566E" strokeWidth="1.1" strokeLinejoin="round" />
          <rect x="8" y="26.5" width="16" height="2.4" rx="1" fill="#CFD9E8" stroke="#46566E" strokeWidth="1.1" />
          {/* Monitor */}
          <rect x="3.5" y="3.5" width="25" height="19" rx="2.2" fill={`url(#${g('dp-case')})`} stroke="#3F4F66" strokeWidth="1.3" />
          {/* Bliss preview */}
          <rect x="6" y="6" width="20" height="14" rx="0.9" fill={`url(#${g('dp-sky')})`} stroke="#1E447A" strokeWidth="1" />
          <ellipse cx="12" cy="9.5" rx="3.2" ry="1.3" fill="#FFFFFF" opacity="0.88" />
          <path d="M6.5 19.5c5.5-4 12.5-4.5 19-1.5v1.5z" fill="#5CC435" />
          {/* Swatch badge */}
          <circle cx="24" cy="21" r="4.5" fill="#FFFFFF" stroke="#3F4F66" strokeWidth="1.1" />
          <path d="M24 16.5a4.5 4.5 0 014.5 4.5H24z" fill="#F25022" />
          <path d="M24 21h4.5a4.5 4.5 0 01-4.5 4.5z" fill="#FFB900" />
          <path d="M24 21v4.5a4.5 4.5 0 01-4.5-4.5z" fill="#00A4EF" />
          <path d="M24 21h-4.5a4.5 4.5 0 014.5-4.5z" fill="#7FBA00" />
        </>
      );

    case 'task-manager':
      return (
        <>
          <defs>
            <linearGradient id={g('tm-bar')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B87F5" />
              <stop offset="100%" stopColor="#1B52B8" />
            </linearGradient>
          </defs>
          <rect x="2.5" y="4" width="27" height="24" rx="2.2" fill="#ECE9D8" stroke="#1C4694" strokeWidth="1.3" />
          <path d="M3 6c0-.8.7-1.5 1.5-1.5h23c.8 0 1.5.7 1.5 1.5v3.5H3z" fill={`url(#${g('tm-bar')})`} />
          {/* Dark green graph screen */}
          <rect x="5" y="11" width="22" height="14.5" fill="#081E0A" stroke="#4D6650" strokeWidth="1" />
          {/* Grid lines */}
          <line x1="5" y1="15.8" x2="27" y2="15.8" stroke="#184C1E" strokeWidth="0.7" />
          <line x1="5" y1="20.6" x2="27" y2="20.6" stroke="#184C1E" strokeWidth="0.7" />
          <line x1="12.3" y1="11" x2="12.3" y2="25.5" stroke="#184C1E" strokeWidth="0.7" />
          <line x1="19.6" y1="11" x2="19.6" y2="25.5" stroke="#184C1E" strokeWidth="0.7" />
          {/* Bright green CPU waveform */}
          <polyline
            points="6,22 9.5,20.5 12,15 15,21.5 18.5,13.5 21.5,19 26,16.5"
            fill="none"
            stroke="#36FF54"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'run':
      return (
        <>
          <defs>
            <linearGradient id={g('run-bar')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B87F5" />
              <stop offset="100%" stopColor="#1B52B8" />
            </linearGradient>
          </defs>
          {/* Golden speed lines */}
          <line x1="2.5" y1="12" x2="9" y2="12" stroke="#F59B1A" strokeWidth="2" strokeLinecap="round" />
          <line x1="4" y1="16.5" x2="9" y2="16.5" stroke="#F8C840" strokeWidth="2" strokeLinecap="round" />
          <line x1="2.5" y1="21" x2="9" y2="21" stroke="#E06D10" strokeWidth="2" strokeLinecap="round" />
          {/* Flying mini window */}
          <rect x="9.5" y="6.5" width="19.5" height="18.5" rx="2" fill="#F5F3E8" stroke="#1C4794" strokeWidth="1.3" />
          <path d="M10 8.2c0-.7.6-1.2 1.2-1.2h16.6c.7 0 1.2.5 1.2 1.2V11H10z" fill={`url(#${g('run-bar')})`} />
          <rect x="12.2" y="13.5" width="14" height="2.4" rx="0.5" fill="#9BB8DE" />
          <rect x="12.2" y="18" width="9" height="4" rx="0.6" fill="#46B832" stroke="#226B16" strokeWidth="0.8" />
        </>
      );

    case 'xp-flag':
      return (
        <>
          <defs>
            <linearGradient id={g('xp-r')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FF7A4D" />
              <stop offset="100%" stopColor="#D93514" />
            </linearGradient>
            <linearGradient id={g('xp-g')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#A6E22E" />
              <stop offset="100%" stopColor="#589B00" />
            </linearGradient>
            <linearGradient id={g('xp-b')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#5AC8FF" />
              <stop offset="100%" stopColor="#0078D7" />
            </linearGradient>
            <linearGradient id={g('xp-y')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFE14D" />
              <stop offset="100%" stopColor="#E69500" />
            </linearGradient>
          </defs>
          {/* Red pane */}
          <path d="M5.2 6.8c3.8-1.6 7.4-1.6 10.6 0l-2 8.2c-3.2-1.4-6.8-1.4-10.6 0z" fill={`url(#${g('xp-r')})`} stroke="#9C2208" strokeWidth="0.8" strokeLinejoin="round" />
          {/* Green pane */}
          <path d="M17.6 7.4c3.4 1.5 7 1.5 10.8 0l-2 8.2c-3.8 1.5-7.4 1.5-10.8 0z" fill={`url(#${g('xp-g')})`} stroke="#3B6E00" strokeWidth="0.8" strokeLinejoin="round" />
          {/* Blue pane */}
          <path d="M3 16.8c3.8-1.4 7.4-1.4 10.6 0l-2 8.2c-3.2-1.4-6.8-1.4-10.6 0z" fill={`url(#${g('xp-b')})`} stroke="#005299" strokeWidth="0.8" strokeLinejoin="round" />
          {/* Yellow pane */}
          <path d="M15.4 17.4c3.4 1.5 7 1.5 10.8 0l-2 8.2c-3.8 1.5-7.4 1.5-10.8 0z" fill={`url(#${g('xp-y')})`} stroke="#A66A00" strokeWidth="0.8" strokeLinejoin="round" />
        </>
      );

    case 'user-recruiter':
      return (
        <>
          <defs>
            <linearGradient id={g('ur-bg')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#72C4FF" />
              <stop offset="100%" stopColor="#1D5FC4" />
            </linearGradient>
            <linearGradient id={g('ur-skin')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFE4C4" />
              <stop offset="100%" stopColor="#E0A46C" />
            </linearGradient>
          </defs>
          <rect x="2.5" y="2.5" width="27" height="27" rx="4" fill={`url(#${g('ur-bg')})`} stroke="#FFFFFF" strokeWidth="1.8" />
          <rect x="2" y="2" width="28" height="28" rx="4.5" fill="none" stroke="#1E4A8F" strokeWidth="1" />
          {/* Suit & tie */}
          <path d="M6.8 28.5c1-5.8 4.4-8.7 9.2-8.7s8.2 2.9 9.2 8.7z" fill="#223A5E" stroke="#132238" strokeWidth="1.1" />
          <path d="M13.3 20l2.7 3.6 2.7-3.6z" fill="#FFFFFF" />
          <path d="M16 21.8l1.2 4.6-1.2 1.6-1.2-1.6z" fill="#D93B2B" />
          {/* Head */}
          <circle cx="16" cy="12.5" r="4.8" fill={`url(#${g('ur-skin')})`} stroke="#7D4C24" strokeWidth="1.1" />
          <path d="M11.3 11.8c.4-3.1 2.4-4.5 4.8-4.5 2.4 0 4.2 1.4 4.5 4.3-1.6-1.2-3.2-1.5-5-1.3-1.5.2-2.9.6-4.3 1.5z" fill="#3B291E" />
        </>
      );

    case 'user-guest':
      return (
        <>
          <defs>
            <linearGradient id={g('ug-bg')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#9EE08A" />
              <stop offset="100%" stopColor="#2B8A3E" />
            </linearGradient>
            <linearGradient id={g('ug-fig')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF7DB" />
              <stop offset="100%" stopColor="#E6B84C" />
            </linearGradient>
          </defs>
          <rect x="2.5" y="2.5" width="27" height="27" rx="4" fill={`url(#${g('ug-bg')})`} stroke="#FFFFFF" strokeWidth="1.8" />
          <rect x="2" y="2" width="28" height="28" rx="4.5" fill="none" stroke="#1E662C" strokeWidth="1" />
          {/* Stylized glossy guest pawn/figure */}
          <path d="M8.5 27.5c.8-5 3.6-7.7 7.5-7.7s6.7 2.7 7.5 7.7z" fill={`url(#${g('ug-fig')})`} stroke="#8A5E10" strokeWidth="1.2" />
          <circle cx="16" cy="12.5" r="4.7" fill={`url(#${g('ug-fig')})`} stroke="#8A5E10" strokeWidth="1.2" />
          <ellipse cx="14.5" cy="10.8" rx="1.5" ry="1" fill="#FFFFFF" opacity="0.7" />
        </>
      );

    case 'log-off':
      return (
        <>
          <defs>
            <linearGradient id={g('lo-btn')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFE173" />
              <stop offset="48%" stopColor="#F0A51A" />
              <stop offset="100%" stopColor="#C46A08" />
            </linearGradient>
          </defs>
          <rect x="3" y="3" width="26" height="26" rx="5.5" fill={`url(#${g('lo-btn')})`} stroke="#8F4B05" strokeWidth="1.4" />
          <path d="M5 6.8C5 5.4 6 4.5 7.5 4.5h17c1.5 0 2.5.9 2.5 2.3V13c-6.5 2-15.5 2-22 0z" fill="#FFFFFF" opacity="0.34" />
          {/* Classic key */}
          <circle cx="11.5" cy="16" r="4" fill="none" stroke="#FFFFFF" strokeWidth="2.4" />
          <path d="M15.3 16h9.2M21 16v3.2M24 16v2.5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
        </>
      );

    case 'turn-off':
      return (
        <>
          <defs>
            <linearGradient id={g('to-btn')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF7A66" />
              <stop offset="48%" stopColor="#DF3722" />
              <stop offset="100%" stopColor="#9C140A" />
            </linearGradient>
          </defs>
          <rect x="3" y="3" width="26" height="26" rx="5.5" fill={`url(#${g('to-btn')})`} stroke="#750E08" strokeWidth="1.4" />
          <path d="M5 6.8C5 5.4 6 4.5 7.5 4.5h17c1.5 0 2.5.9 2.5 2.3V13c-6.5 2-15.5 2-22 0z" fill="#FFFFFF" opacity="0.3" />
          {/* Power glyph */}
          <path d="M11.6 10.7a6.6 6.6 0 108.8 0" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
          <line x1="16" y1="8.2" x2="16" y2="15.8" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
        </>
      );

    case 'restore-os':
      return (
        <>
          <defs>
            <linearGradient id={g('rs-bg')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6CD656" />
              <stop offset="100%" stopColor="#1E7D1C" />
            </linearGradient>
          </defs>
          {/* Calendar/checkpoint card */}
          <rect x="9" y="7" width="17" height="19" rx="2" fill="#FFFFFF" stroke="#2D5A99" strokeWidth="1.3" />
          <rect x="9" y="7" width="17" height="5" rx="1.5" fill="#2C7CE5" />
          <line x1="12.5" y1="15.5" x2="22.5" y2="15.5" stroke="#85A5CC" strokeWidth="1.3" />
          <line x1="12.5" y1="19" x2="22.5" y2="19" stroke="#85A5CC" strokeWidth="1.3" />
          <line x1="12.5" y1="22.5" x2="19.5" y2="22.5" stroke="#85A5CC" strokeWidth="1.3" />
          {/* Rewind circular arrow badge */}
          <circle cx="11.5" cy="19.5" r="7.5" fill={`url(#${g('rs-bg')})`} stroke="#145212" strokeWidth="1.3" />
          <path d="M14.8 18.8a3.8 3.8 0 11-3.8-3.2" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          <path d="M11.2 13l-2.8 2.6 2.9 2.2z" fill="#FFFFFF" />
        </>
      );

    case 'volume-on':
      return (
        <>
          <defs>
            <linearGradient id={g('vol-cone')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E6F0FA" />
              <stop offset="50%" stopColor="#9AB5D4" />
              <stop offset="100%" stopColor="#587599" />
            </linearGradient>
          </defs>
          {/* Speaker */}
          <path
            d="M4.5 12.2h4.8l6.7-5.5v18.6l-6.7-5.5H4.5a1 1 0 01-1-1v-5.6a1 1 0 011-1z"
            fill={`url(#${g('vol-cone')})`}
            stroke="#2E445E"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Sound waves */}
          <path d="M19.5 12.2a5.2 5.2 0 010 7.6" fill="none" stroke="#2473D9" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M22.8 9.2a9.4 9.4 0 010 13.6" fill="none" stroke="#2473D9" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M26 6.4a13.4 13.4 0 010 19.2" fill="none" stroke="#5AA2F5" strokeWidth="1.7" strokeLinecap="round" />
        </>
      );

    case 'volume-muted':
      return (
        <>
          <defs>
            <linearGradient id={g('volm-cone')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E6F0FA" />
              <stop offset="50%" stopColor="#9AB5D4" />
              <stop offset="100%" stopColor="#587599" />
            </linearGradient>
          </defs>
          <path
            d="M4.5 12.2h4.8l6.7-5.5v18.6l-6.7-5.5H4.5a1 1 0 01-1-1v-5.6a1 1 0 011-1z"
            fill={`url(#${g('volm-cone')})`}
            stroke="#2E445E"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Red mute badge */}
          <circle cx="23.5" cy="16" r="6" fill="#E33A29" stroke="#8C170C" strokeWidth="1.2" />
          <path d="M21 13.5l5 5M26 13.5l-5 5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </>
      );

    case 'network':
      return (
        <>
          <defs>
            <linearGradient id={g('net-scr')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#72E5FF" />
              <stop offset="100%" stopColor="#1A6FD9" />
            </linearGradient>
          </defs>
          {/* LAN cable */}
          <path d="M11 21v4.5h12" fill="none" stroke="#3F5673" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="17" cy="25.5" r="1.6" fill="#46D145" stroke="#1E6B1E" strokeWidth="0.7" />
          {/* Rear CRT */}
          <rect x="3.5" y="4.5" width="14.5" height="12" rx="1.6" fill="#DCE5F2" stroke="#3B4F6B" strokeWidth="1.2" />
          <rect x="5.4" y="6.4" width="10.7" height="7.8" rx="0.6" fill={`url(#${g('net-scr')})`} stroke="#17447D" strokeWidth="0.8" />
          <path d="M8.5 16.5h4.5l1 2.2h-6.5z" fill="#AEBCCE" stroke="#3B4F6B" strokeWidth="0.9" />
          {/* Front CRT */}
          <rect x="14" y="11.5" width="14.5" height="12" rx="1.6" fill="#EFF4FA" stroke="#3B4F6B" strokeWidth="1.2" />
          <rect x="15.9" y="13.4" width="10.7" height="7.8" rx="0.6" fill={`url(#${g('net-scr')})`} stroke="#17447D" strokeWidth="0.8" />
          <path d="M19 23.5h4.5l1 2.2h-6.5z" fill="#AEBCCE" stroke="#3B4F6B" strokeWidth="0.9" />
        </>
      );

    case 'warning':
      return (
        <>
          <defs>
            <linearGradient id={g('warn-bg')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF078" />
              <stop offset="55%" stopColor="#F5C024" />
              <stop offset="100%" stopColor="#D48806" />
            </linearGradient>
          </defs>
          <path
            d="M14.7 4.4c.6-1.1 2-1.1 2.6 0l11.6 20.8c.6 1-.1 2.3-1.3 2.3H4.4c-1.2 0-1.9-1.3-1.3-2.3L14.7 4.4z"
            fill={`url(#${g('warn-bg')})`}
            stroke="#8A5300"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M16 6.2l6.2 11c-4 .9-8.4.9-12.4 0z" fill="#FFFFFF" opacity="0.28" />
          <line x1="16" y1="11.5" x2="16" y2="19.5" stroke="#261B07" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="16" cy="23.5" r="1.6" fill="#261B07" />
        </>
      );

    case 'error':
      return (
        <>
          <defs>
            <linearGradient id={g('err-bg')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF7A66" />
              <stop offset="52%" stopColor="#DF2B1E" />
              <stop offset="100%" stopColor="#991008" />
            </linearGradient>
          </defs>
          <circle cx="16" cy="16" r="13" fill={`url(#${g('err-bg')})`} stroke="#750B05" strokeWidth="1.4" />
          <ellipse cx="16" cy="9.5" rx="9" ry="4.5" fill="#FFFFFF" opacity="0.32" />
          <path d="M11 11l10 10M21 11L11 21" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
        </>
      );

    case 'info':
      return (
        <>
          <defs>
            <linearGradient id={g('info-bg')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#72C4FF" />
              <stop offset="52%" stopColor="#2473DE" />
              <stop offset="100%" stopColor="#124296" />
            </linearGradient>
          </defs>
          <circle cx="16" cy="16" r="13" fill={`url(#${g('info-bg')})`} stroke="#0F3578" strokeWidth="1.4" />
          <ellipse cx="16" cy="9.5" rx="9" ry="4.5" fill="#FFFFFF" opacity="0.34" />
          <circle cx="16" cy="10.4" r="1.8" fill="#FFFFFF" />
          <path d="M14.2 14.5h3.2v8.2h1.6v1.8h-6v-1.8h1.6v-6.4h-.4z" fill="#FFFFFF" />
        </>
      );

    case 'search':
      return (
        <>
          <defs>
            <radialGradient id={g('lens')} cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="45%" stopColor="#9EDBFF" />
              <stop offset="100%" stopColor="#4298E8" />
            </radialGradient>
            <linearGradient id={g('handle')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E6AE55" />
              <stop offset="100%" stopColor="#8C5312" />
            </linearGradient>
          </defs>
          {/* Handle */}
          <path d="M19.5 19.5l8 8" stroke="#5E3508" strokeWidth="4.6" strokeLinecap="round" />
          <path d="M19.5 19.5l8 8" stroke={`url(#${g('handle')})`} strokeWidth="2.8" strokeLinecap="round" />
          {/* Rim and glass */}
          <circle cx="13.5" cy="13.5" r="9" fill={`url(#${g('lens')})`} stroke="#4C637D" strokeWidth="2.2" />
          <path d="M8.5 11.2a5.5 5.5 0 016.2-3.4" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.88" />
        </>
      );

    case 'back':
      return (
        <>
          <defs>
            <linearGradient id={g('nav-g')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8CE667" />
              <stop offset="48%" stopColor="#3AB026" />
              <stop offset="100%" stopColor="#1D6E12" />
            </linearGradient>
          </defs>
          <circle cx="16" cy="16" r="13" fill={`url(#${g('nav-g')})`} stroke="#14520D" strokeWidth="1.4" />
          <ellipse cx="16" cy="9.5" rx="9" ry="4.5" fill="#FFFFFF" opacity="0.34" />
          <path d="M16.5 9.8L9.8 16l6.7 6.2v-3.8h6.2v-4.8h-6.2z" fill="#FFFFFF" stroke="#185E10" strokeWidth="0.8" strokeLinejoin="round" />
        </>
      );

    case 'forward':
      return (
        <>
          <defs>
            <linearGradient id={g('nav-gf')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8CE667" />
              <stop offset="48%" stopColor="#3AB026" />
              <stop offset="100%" stopColor="#1D6E12" />
            </linearGradient>
          </defs>
          <circle cx="16" cy="16" r="13" fill={`url(#${g('nav-gf')})`} stroke="#14520D" strokeWidth="1.4" />
          <ellipse cx="16" cy="9.5" rx="9" ry="4.5" fill="#FFFFFF" opacity="0.34" />
          <path d="M15.5 9.8l6.7 6.2-6.7 6.2v-3.8H9.3v-4.8h6.2z" fill="#FFFFFF" stroke="#185E10" strokeWidth="0.8" strokeLinejoin="round" />
        </>
      );

    case 'up':
      return (
        <>
          <defs>
            <linearGradient id={g('up-f')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF0A8" />
              <stop offset="100%" stopColor="#D49B2A" />
            </linearGradient>
            <linearGradient id={g('up-a')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7CE05A" />
              <stop offset="100%" stopColor="#218015" />
            </linearGradient>
          </defs>
          {/* Base folder */}
          <path
            d="M3.5 10c0-1 .8-1.8 1.8-1.8h5.8l1.6 1.8h12.8c1 0 1.8.8 1.8 1.8v13.4c0 1-.8 1.8-1.8 1.8H5.3c-1 0-1.8-.8-1.8-1.8V10z"
            fill={`url(#${g('up-f')})`}
            stroke="#9A6A12"
            strokeWidth="1.3"
          />
          {/* Green up-folder arrow */}
          <path
            d="M17.5 11.5l5.5 6h-3.3v5.2c0 1.4-1.1 2.3-2.5 2.3h-4.7v-3.5h3.7v-4h-3.2z"
            fill={`url(#${g('up-a')})`}
            stroke="#13520C"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
        </>
      );

    case 'network-disconnected':
      return (
        <>
          <defs>
            <linearGradient id={g('netoff-scr')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#9EB0C4" />
              <stop offset="100%" stopColor="#56667A" />
            </linearGradient>
          </defs>
          {/* Unplugged LAN cable */}
          <path d="M11 21v4.5h8" fill="none" stroke="#627387" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          {/* Rear CRT */}
          <rect x="3.5" y="4.5" width="14.5" height="12" rx="1.6" fill="#DCE5F2" stroke="#3B4F6B" strokeWidth="1.2" />
          <rect x="5.4" y="6.4" width="10.7" height="7.8" rx="0.6" fill={`url(#${g('netoff-scr')})`} stroke="#3B4A5E" strokeWidth="0.8" />
          <path d="M8.5 16.5h4.5l1 2.2h-6.5z" fill="#AEBCCE" stroke="#3B4F6B" strokeWidth="0.9" />
          {/* Front CRT */}
          <rect x="13" y="10.5" width="14" height="11.5" rx="1.6" fill="#EFF4FA" stroke="#3B4F6B" strokeWidth="1.2" />
          <rect x="14.9" y="12.4" width="10.2" height="7.4" rx="0.6" fill={`url(#${g('netoff-scr')})`} stroke="#3B4A5E" strokeWidth="0.8" />
          {/* Crimson X badge */}
          <circle cx="24" cy="23.5" r="5.6" fill="#E33A29" stroke="#8C170C" strokeWidth="1.2" />
          <path d="M21.6 21.1l4.8 4.8M26.4 21.1l-4.8 4.8" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </>
      );

    case 'volume-mixer':
      return (
        <>
          <defs>
            <linearGradient id={g('mix-bg')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F5F3EA" />
              <stop offset="100%" stopColor="#CFCBBA" />
            </linearGradient>
            <linearGradient id={g('mix-knob')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6EC0FF" />
              <stop offset="100%" stopColor="#1B5EC4" />
            </linearGradient>
          </defs>
          <rect x="3" y="4" width="26" height="24" rx="2.4" fill={`url(#${g('mix-bg')})`} stroke="#45556B" strokeWidth="1.3" />
          {/* 3 sunken fader tracks */}
          <rect x="7.8" y="7.5" width="2.4" height="17" rx="1" fill="#4B5B70" />
          <rect x="14.8" y="7.5" width="2.4" height="17" rx="1" fill="#4B5B70" />
          <rect x="21.8" y="7.5" width="2.4" height="17" rx="1" fill="#4B5B70" />
          {/* 3 glossy XP fader knobs */}
          <rect x="5.8" y="10.5" width="6.4" height="4.2" rx="1" fill={`url(#${g('mix-knob')})`} stroke="#143D7A" strokeWidth="1" />
          <rect x="12.8" y="16.2" width="6.4" height="4.2" rx="1" fill={`url(#${g('mix-knob')})`} stroke="#143D7A" strokeWidth="1" />
          <rect x="19.8" y="12.2" width="6.4" height="4.2" rx="1" fill={`url(#${g('mix-knob')})`} stroke="#143D7A" strokeWidth="1" />
        </>
      );

    case 'clock-calendar':
      return (
        <>
          <defs>
            <linearGradient id={g('cal-top')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#58A8FF" />
              <stop offset="100%" stopColor="#1E5CC4" />
            </linearGradient>
            <radialGradient id={g('clk-face')} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#D7E5F7" />
            </radialGradient>
          </defs>
          {/* Calendar base */}
          <rect x="3.5" y="5" width="19.5" height="19" rx="1.8" fill="#FFFFFF" stroke="#3F5980" strokeWidth="1.2" />
          <path d="M3.5 6.8c0-1 .8-1.8 1.8-1.8h15.9c1 0 1.8.8 1.8 1.8V10H3.5z" fill={`url(#${g('cal-top')})`} />
          <line x1="8" y1="3.2" x2="8" y2="6.5" stroke="#2D4263" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="18.5" y1="3.2" x2="18.5" y2="6.5" stroke="#2D4263" strokeWidth="1.6" strokeLinecap="round" />
          {/* Calendar grid marks */}
          <rect x="6.5" y="12.5" width="3" height="2.4" fill="#8AA6CC" />
          <rect x="11.2" y="12.5" width="3" height="2.4" fill="#8AA6CC" />
          <rect x="6.5" y="16.8" width="3" height="2.4" fill="#D94A27" />
          <rect x="11.2" y="16.8" width="3" height="2.4" fill="#8AA6CC" />
          {/* Analog clock overlay */}
          <circle cx="21.5" cy="21" r="7.6" fill={`url(#${g('clk-face')})`} stroke="#2B4B7C" strokeWidth="1.4" />
          <line x1="21.5" y1="21" x2="21.5" y2="16.2" stroke="#192A45" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="21.5" y1="21" x2="25" y2="22.4" stroke="#D93B2B" strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="21.5" cy="21" r="1" fill="#192A45" />
        </>
      );

    case 'show-desktop':
      return (
        <>
          <defs>
            <linearGradient id={g('sd-pad')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6EC5FF" />
              <stop offset="100%" stopColor="#266ED6" />
            </linearGradient>
          </defs>
          {/* Classic XP desk blotter */}
          <path
            d="M3 10.5L9.5 6.5h19.5l-4.5 18H3z"
            fill={`url(#${g('sd-pad')})`}
            stroke="#164285"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Corner leather tabs */}
          <path d="M3 10.5l4.2-2.6 1.2 4.1L3 13.5z" fill="#1B4EA0" />
          <path d="M24.5 24.5l-4.2-1 2.8-3.8 2.1.6z" fill="#1B4EA0" />
          {/* Small white notepad sheet */}
          <rect x="6.5" y="13" width="11" height="8.5" rx="0.6" fill="#FFFFFF" stroke="#4D6E9E" strokeWidth="0.9" />
          <line x1="8.5" y1="16" x2="15.5" y2="16" stroke="#8CA8CC" strokeWidth="1" />
          <line x1="8.5" y1="18.8" x2="14" y2="18.8" stroke="#8CA8CC" strokeWidth="1" />
          {/* Golden pencil resting diagonally */}
          <path d="M16.5 19.5l9.5-9.5 2.2 2.2-9.5 9.5-3 .8z" fill="#F8C840" stroke="#7A520B" strokeWidth="1" strokeLinejoin="round" />
        </>
      );

    case 'screen-saver':
      return (
        <>
          <defs>
            <linearGradient id={g('ss-case')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F4F6FA" />
              <stop offset="100%" stopColor="#9FAEC4" />
            </linearGradient>
            <linearGradient id={g('ss-sky')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#091338" />
              <stop offset="100%" stopColor="#1F3E8C" />
            </linearGradient>
          </defs>
          {/* Stand */}
          <path d="M12.5 22.5h7l2 4.5h-11z" fill="#B2C0D4" stroke="#46566E" strokeWidth="1.1" strokeLinejoin="round" />
          <rect x="8.5" y="26.5" width="15" height="2.4" rx="1" fill="#CFD9E8" stroke="#46566E" strokeWidth="1.1" />
          {/* CRT bezel */}
          <rect x="3.5" y="3.5" width="25" height="19" rx="2.2" fill={`url(#${g('ss-case')})`} stroke="#3F4F66" strokeWidth="1.3" />
          {/* Starry night screen */}
          <rect x="6" y="6" width="20" height="14" rx="0.9" fill={`url(#${g('ss-sky')})`} stroke="#14295E" strokeWidth="1" />
          {/* Crescent moon & stars */}
          <path d="M21.2 9a3 3 0 102.4 4.8 2.4 2.4 0 11-2.4-4.8z" fill="#FFE673" />
          <circle cx="10.2" cy="9.8" r="1" fill="#FFFFFF" />
          <circle cx="14.8" cy="12" r="0.9" fill="#8CD6FF" />
          <circle cx="11.6" cy="15.8" r="1.1" fill="#FFE673" />
          <line x1="8" y1="14" x2="12.5" y2="12.2" stroke="#6EC5FF" strokeWidth="1" strokeLinecap="round" opacity="0.85" />
          <line x1="15.5" y1="16.5" x2="22" y2="14.5" stroke="#8CD6FF" strokeWidth="1" strokeLinecap="round" opacity="0.75" />
        </>
      );

    case 'properties':
      return (
        <>
          <defs>
            <linearGradient id={g('prop-doc')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#DCE8F7" />
            </linearGradient>
            <linearGradient id={g('prop-badge')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#65B8FF" />
              <stop offset="100%" stopColor="#1B56BD" />
            </linearGradient>
          </defs>
          <path
            d="M5 3h13.5L24.5 9v18a1 1 0 01-1 1H5a1 1 0 01-1-1V4a1 1 0 011-1z"
            fill={`url(#${g('prop-doc')})`}
            stroke="#4B6791"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path d="M18.5 3v6h6" fill="#C2D8F2" stroke="#4B6791" strokeWidth="1.2" strokeLinejoin="round" />
          <line x1="8" y1="12" x2="18.5" y2="12" stroke="#6280A8" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="8" y1="15.8" x2="16" y2="15.8" stroke="#6280A8" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="8" y1="19.6" x2="14" y2="19.6" stroke="#6280A8" strokeWidth="1.4" strokeLinecap="round" />
          {/* Glossy blue gear/inspection badge */}
          <circle cx="22" cy="22" r="6.8" fill={`url(#${g('prop-badge')})`} stroke="#11387A" strokeWidth="1.2" />
          <path d="M19.2 22.1l2 2.1 3.8-4.2" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case 'bios-chip':
      return (
        <>
          <defs>
            <linearGradient id={g('chip-body')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#434D5E" />
              <stop offset="100%" stopColor="#181D26" />
            </linearGradient>
          </defs>
          {/* Metallic IC pins */}
          <path
            d="M10.5 3v4M14 3v4M18 3v4M21.5 3v4M10.5 25v4M14 25v4M18 25v4M21.5 25v4M3 10.5h4M3 14h4M3 18h4M3 21.5h4M25 10.5h4M25 14h4M25 18h4M25 21.5h4"
            stroke="#B4C2D4"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          {/* Ceramic package */}
          <rect x="7" y="7" width="18" height="18" rx="2" fill={`url(#${g('chip-body')})`} stroke="#0D1117" strokeWidth="1.3" />
          <rect x="10.2" y="10.2" width="11.6" height="11.6" rx="1" fill="#232B38" stroke="#6B7D96" strokeWidth="0.9" />
          {/* Alignment pin-1 gold dot & trace */}
          <circle cx="12.6" cy="12.6" r="1.3" fill="#F5C024" />
          <path d="M15.5 13h4M12.5 17h7M15.5 19.6h4" stroke="#65E874" strokeWidth="1.2" strokeLinecap="round" />
        </>
      );

    case 'standby':
      return (
        <>
          <defs>
            <linearGradient id={g('sb-btn')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFE173" />
              <stop offset="48%" stopColor="#F0A51A" />
              <stop offset="100%" stopColor="#C46A08" />
            </linearGradient>
          </defs>
          <rect x="3" y="3" width="26" height="26" rx="5.5" fill={`url(#${g('sb-btn')})`} stroke="#8F4B05" strokeWidth="1.4" />
          <path d="M5 6.8C5 5.4 6 4.5 7.5 4.5h17c1.5 0 2.5.9 2.5 2.3V13c-6.5 2-15.5 2-22 0z" fill="#FFFFFF" opacity="0.34" />
          {/* Crisp white crescent moon */}
          <path
            d="M17.8 9.2a7 7 0 105.4 11.4 5.6 5.6 0 11-5.4-11.4z"
            fill="#FFFFFF"
          />
        </>
      );

    case 'restart':
      return (
        <>
          <defs>
            <linearGradient id={g('rst-btn')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8CE667" />
              <stop offset="48%" stopColor="#3AB026" />
              <stop offset="100%" stopColor="#1D6E12" />
            </linearGradient>
          </defs>
          <rect x="3" y="3" width="26" height="26" rx="5.5" fill={`url(#${g('rst-btn')})`} stroke="#14520D" strokeWidth="1.4" />
          <path d="M5 6.8C5 5.4 6 4.5 7.5 4.5h17c1.5 0 2.5.9 2.5 2.3V13c-6.5 2-15.5 2-22 0z" fill="#FFFFFF" opacity="0.32" />
          {/* Circular restart arrow */}
          <path
            d="M21.2 14.5A5.6 5.6 0 1019 20.6"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path d="M21.6 10.5l1.4 4.8-4.8-.6z" fill="#FFFFFF" />
        </>
      );

    case 'history':
      return (
        <>
          <defs>
            <linearGradient id={g('hist-f')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF0A8" />
              <stop offset="100%" stopColor="#D49B2A" />
            </linearGradient>
            <linearGradient id={g('hist-clk')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#82E062" />
              <stop offset="100%" stopColor="#238218" />
            </linearGradient>
          </defs>
          {/* Base folder */}
          <path
            d="M3 8.5c0-1 .8-1.8 1.8-1.8h5.5l1.6 1.8h12.2c1 0 1.8.8 1.8 1.8v12.8c0 1-.8 1.8-1.8 1.8H4.8c-1 0-1.8-.8-1.8-1.8V8.5z"
            fill={`url(#${g('hist-f')})`}
            stroke="#9A6A12"
            strokeWidth="1.2"
          />
          {/* Green history clock badge */}
          <circle cx="20.5" cy="20" r="8" fill={`url(#${g('hist-clk')})`} stroke="#14520D" strokeWidth="1.2" />
          <circle cx="20.5" cy="20" r="5.5" fill="#FFFFFF" />
          <line x1="20.5" y1="20" x2="20.5" y2="16.4" stroke="#1E4B1A" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="20.5" y1="20" x2="23.4" y2="21.2" stroke="#1E4B1A" strokeWidth="1.4" strokeLinecap="round" />
        </>
      );

    case 'photo-viewer':
      return (
        <>
          <defs>
            <linearGradient id={g('pv-sky')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6BB8FF" />
              <stop offset="100%" stopColor="#D6ECFF" />
            </linearGradient>
            <linearGradient id={g('pv-hill')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#72CC3E" />
              <stop offset="100%" stopColor="#2B8619" />
            </linearGradient>
          </defs>
          {/* Classic XP picture frame */}
          <rect x="2.5" y="4.5" width="23" height="19" rx="1.8" fill="#FFFFFF" stroke="#4D6180" strokeWidth="1.4" />
          <rect x="4.5" y="6.5" width="19" height="15" fill={`url(#${g('pv-sky')})`} />
          <circle cx="9.5" cy="10.2" r="2.2" fill="#FFE052" />
          <path d="M4.5 17.8 Q11 12.5 16.5 16.4 Q20 13.8 23.5 16.8 L23.5 21.5 L4.5 21.5 Z" fill={`url(#${g('pv-hill')})`} />
          {/* Viewer magnifier lens badge */}
          <path d="M24.2 24.2l4.4 4.4" stroke="#6E4412" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="21" cy="21" r="5.6" fill="#E6F4FF" fillOpacity="0.88" stroke="#2D579A" strokeWidth="1.8" />
          <path d="M18.2 19.6a3.4 3.4 0 013.6-2.1" fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
        </>
      );

    case 'settings':
      return (
        <>
          <defs>
            <linearGradient id={g('set-gear')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#9AC8FF" />
              <stop offset="50%" stopColor="#2B74E4" />
              <stop offset="100%" stopColor="#0E3D96" />
            </linearGradient>
          </defs>
          <path
            d="M14 2.5h4l.8 3.1a9.8 9.8 0 012.5 1l2.7-1.6 2.8 2.8-1.6 2.7c.4.8.8 1.6 1 2.5l3.1.8v4l-3.1.8a9.8 9.8 0 01-1 2.5l1.6 2.7-2.8 2.8-2.7-1.6a9.8 9.8 0 01-2.5 1l-.8 3.1h-4l-.8-3.1a9.8 9.8 0 01-2.5-1L8 26.6l-2.8-2.8 1.6-2.7a9.8 9.8 0 01-1-2.5l-3.1-.8v-4l3.1-.8a9.8 9.8 0 011-2.5L5.2 7.8 8 5l2.7 1.6a9.8 9.8 0 012.5-1z"
            fill={`url(#${g('set-gear')})`}
            stroke="#09296B"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="16" r="5.2" fill="#ECE9D8" stroke="#09296B" strokeWidth="1.3" />
          <circle cx="16" cy="16" r="2.2" fill="#2B74E4" />
        </>
      );

    case 'favorites':
      return (
        <>
          <defs>
            <linearGradient id={g('fav-star')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF591" />
              <stop offset="45%" stopColor="#F7C222" />
              <stop offset="100%" stopColor="#CC7E06" />
            </linearGradient>
          </defs>
          <path
            d="M16 3.2l3.8 7.8 8.6 1.2-6.2 6.1 1.5 8.5L16 22.8l-7.7 4 1.5-8.5-6.2-6.1 8.6-1.2z"
            fill={`url(#${g('fav-star')})`}
            stroke="#8F5304"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M16 5.6l2.4 5 5.4.8-3.8 3.6c-2.5-.6-5.5-.6-8 0l-3.8-3.6 5.4-.8z"
            fill="#FFFFFF"
            opacity="0.34"
          />
        </>
      );

    case 'recap':
      return (
        <>
          <defs>
            <linearGradient id={g('rec-body')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B7DF5" />
              <stop offset="52%" stopColor="#1B52C6" />
              <stop offset="100%" stopColor="#0E2E85" />
            </linearGradient>
            <linearGradient id={g('rec-clap')} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#263B6B" />
              <stop offset="100%" stopColor="#13224A" />
            </linearGradient>
            <linearGradient id={g('rec-star')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF59D" />
              <stop offset="50%" stopColor="#FFCA28" />
              <stop offset="100%" stopColor="#E68A00" />
            </linearGradient>
          </defs>
          {/* Tilted clapperboard top arm */}
          <path
            d="M3.5 9.2L25.2 4.4c.8-.2 1.6.3 1.8 1.1l.8 3.2-23.2 5.1-.8-3.2c-.2-.8.3-1.6 1.1-1.8z"
            fill={`url(#${g('rec-clap')})`}
            stroke="#0A1A42"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Crisp angled white clap stripes */}
          <path d="M7.6 8.3l3.1-.7 1.4 3.5-3.1.7z" fill="#FFFFFF" />
          <path d="M14.2 6.8l3.1-.7 1.4 3.5-3.1.7z" fill="#FFFFFF" />
          <path d="M20.8 5.4l3.1-.7 1.4 3.5-3.1.7z" fill="#FFFFFF" />
          {/* Glossy Luna blue clapperboard slate */}
          <rect
            x="3.5"
            y="12.5"
            width="23"
            height="15.5"
            rx="2"
            fill={`url(#${g('rec-body')})`}
            stroke="#0A2364"
            strokeWidth="1.3"
          />
          {/* Top glossy bevel highlight */}
          <path d="M4.8 13.8h20.4v4.5c-6.5 1.4-13.9 1.4-20.4 0z" fill="#FFFFFF" opacity="0.22" />
          {/* Play triangle + film reel detail inside slate */}
          <path
            d="M11.8 16.6l7.8 4.2-7.8 4.2z"
            fill="#FFFFFF"
            stroke="#0E348C"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          {/* Sparkle star badge at bottom-right */}
          <path
            d="M25.5 17.5l1.5 3.1 3.4.5-2.5 2.4.6 3.4-3-1.6-3 1.6.6-3.4-2.5-2.4 3.4-.5z"
            fill={`url(#${g('rec-star')})`}
            stroke="#8F5304"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
        </>
      );

    case 'vlc':
      return (
        <>
          {/* Geometric VLC traffic cone matching Stitch Opsi 2 */}
          <path
            d="M16 3.5L23.5 25H8.5L16 3.5Z"
            fill="#FF7A1A"
            stroke="#7A2E00"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Reflective white bands */}
          <path d="M13.3 11.5H18.7L19.9 15H12.1L13.3 11.5Z" fill="#FFFFFF" />
          <path d="M10.8 18.5H21.2L22.4 22H9.6L10.8 18.5Z" fill="#FFFFFF" />
          {/* Crisp cone border over stripes */}
          <path
            d="M16 3.5L23.5 25H8.5L16 3.5Z"
            fill="none"
            stroke="#7A2E00"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Clean geometric base */}
          <rect
            x="5.5"
            y="25"
            width="21"
            height="3.5"
            rx="1"
            fill="#FF7A1A"
            stroke="#7A2E00"
            strokeWidth="1.4"
          />
        </>
      );

    case 'vscode':
      return (
        <>
          {/* Crisp geometric VS Code ribbon matching Stitch Opsi 1 */}
          <path
            d="M4.8 10.4L8.8 8L23.2 20.8V27.2L4.8 10.4Z"
            fill="#0066B8"
            strokeLinejoin="round"
          />
          <path
            d="M4.8 21.6L8.8 24L23.2 11.2V4.8L4.8 21.6Z"
            fill="#39AEFF"
            strokeLinejoin="round"
          />
          <path
            d="M23.2 4.8L28 7.2V24.8L23.2 27.2V4.8Z"
            fill="#007ACC"
            strokeLinejoin="round"
          />
        </>
      );

    case 'home':
      return (
        <>
          <defs>
            <linearGradient id={g('hm-roof')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F59E3D" />
              <stop offset="100%" stopColor="#C25614" />
            </linearGradient>
            <linearGradient id={g('hm-wall')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#DCE6F5" />
            </linearGradient>
          </defs>
          {/* Chimney */}
          <rect x="21" y="6.5" width="3.5" height="6.5" rx="0.5" fill="#C46B3B" stroke="#7A3814" strokeWidth="1" />
          {/* House body */}
          <path
            d="M6.5 14.5h19v13a1.2 1.2 0 01-1.2 1.2H7.7a1.2 1.2 0 01-1.2-1.2v-13z"
            fill={`url(#${g('hm-wall')})`}
            stroke="#465D80"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Pitched roof */}
          <path
            d="M3 16L16 4.5L29 16h-3.4L16 7.6L6.4 16H3z"
            fill={`url(#${g('hm-roof')})`}
            stroke="#85350A"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Door */}
          <rect x="13.2" y="19.5" width="5.6" height="9.2" rx="0.8" fill="#5A8CE0" stroke="#224C94" strokeWidth="1.1" />
          <circle cx="17.2" cy="24.2" r="0.7" fill="#FFE066" />
          {/* Attic window */}
          <rect x="14" y="12.5" width="4" height="3.6" rx="0.6" fill="#8CD0FF" stroke="#2D5A94" strokeWidth="0.9" />
        </>
      );

    case 'gallery':
      return (
        <>
          <defs>
            <linearGradient id={g('gal-sky')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B93F5" />
              <stop offset="100%" stopColor="#BCE4FF" />
            </linearGradient>
            <linearGradient id={g('gal-hill')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6CD43B" />
              <stop offset="100%" stopColor="#2A7E18" />
            </linearGradient>
          </defs>
          {/* Back stacked photo */}
          <rect x="7.5" y="4" width="21" height="17" rx="1.6" fill="#EBF2FA" stroke="#4D6891" strokeWidth="1.2" />
          <rect x="9.5" y="6" width="17" height="13" fill="#A6CEF5" />
          {/* Front main gallery photo */}
          <rect x="3.5" y="10" width="22" height="18" rx="1.8" fill="#FFFFFF" stroke="#2F5387" strokeWidth="1.3" />
          <rect x="5.5" y="12" width="18" height="14" rx="0.6" fill={`url(#${g('gal-sky')})`} />
          <circle cx="10.2" cy="15.8" r="2" fill="#FFE259" />
          <path d="M5.5 26l5.2-6.5 3.6 3.5 3.5-4.2 5.7 7.2z" fill={`url(#${g('gal-hill')})`} />
        </>
      );

    case 'downloads':
      return (
        <>
          <defs>
            <linearGradient id={g('dl-arrow')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7DE35B" />
              <stop offset="55%" stopColor="#32A822" />
              <stop offset="100%" stopColor="#1B6E12" />
            </linearGradient>
            <linearGradient id={g('dl-tray')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#72B8F8" />
              <stop offset="100%" stopColor="#2664C2" />
            </linearGradient>
          </defs>
          {/* Tray base */}
          <path
            d="M4.5 21.5h3.8v3.2h15.4v-3.2h3.8v5.5a1.5 1.5 0 01-1.5 1.5H6a1.5 1.5 0 01-1.5-1.5v-5.5z"
            fill={`url(#${g('dl-tray')})`}
            stroke="#143D82"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Crisp green download arrow */}
          <path
            d="M12.2 4.5h7.6v9.5h4.7L16 23.2 7.5 14h4.7V4.5z"
            fill={`url(#${g('dl-arrow')})`}
            stroke="#13520C"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <line x1="14.2" y1="6.3" x2="14.2" y2="14" stroke="#C8FFAE" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
        </>
      );

    case 'music':
      return (
        <>
          <defs>
            <linearGradient id={g('mus-bg')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FF8A6B" />
              <stop offset="55%" stopColor="#E64A45" />
              <stop offset="100%" stopColor="#A62228" />
            </linearGradient>
          </defs>
          <circle cx="16" cy="16" r="12.8" fill={`url(#${g('mus-bg')})`} stroke="#7A161A" strokeWidth="1.3" />
          <ellipse cx="16" cy="9.5" rx="8.5" ry="4" fill="#FFFFFF" opacity="0.28" />
          {/* Crisp eighth notes */}
          <path
            d="M13 21.2V10.6l9.5-2.1v10.2"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line x1="13" y1="13.8" x2="22.5" y2="11.8" stroke="#FFFFFF" strokeWidth="2" />
          <ellipse cx="10.8" cy="21.5" rx="2.7" ry="2" fill="#FFFFFF" />
          <ellipse cx="20.3" cy="19.3" rx="2.7" ry="2" fill="#FFFFFF" />
        </>
      );

    case 'videos':
      return (
        <>
          <defs>
            <linearGradient id={g('vid-bg')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#9C7AF5" />
              <stop offset="55%" stopColor="#6542CC" />
              <stop offset="100%" stopColor="#3F218F" />
            </linearGradient>
          </defs>
          {/* Filmstrip frame */}
          <rect x="3.5" y="5" width="25" height="22" rx="2.4" fill={`url(#${g('vid-bg')})`} stroke="#2B1466" strokeWidth="1.3" />
          {/* Sprocket holes left & right */}
          <rect x="5.4" y="7.5" width="2.4" height="2.4" rx="0.4" fill="#EDE7FF" />
          <rect x="5.4" y="14.8" width="2.4" height="2.4" rx="0.4" fill="#EDE7FF" />
          <rect x="5.4" y="22.1" width="2.4" height="2.4" rx="0.4" fill="#EDE7FF" />
          <rect x="24.2" y="7.5" width="2.4" height="2.4" rx="0.4" fill="#EDE7FF" />
          <rect x="24.2" y="14.8" width="2.4" height="2.4" rx="0.4" fill="#EDE7FF" />
          <rect x="24.2" y="22.1" width="2.4" height="2.4" rx="0.4" fill="#EDE7FF" />
          {/* Center play glyph */}
          <path d="M13 11.2l8.5 4.8-8.5 4.8z" fill="#FFFFFF" stroke="#2D156E" strokeWidth="0.8" strokeLinejoin="round" />
        </>
      );

    case 'hard-drive':
      return (
        <>
          <defs>
            <linearGradient id={g('hdd-top')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F5F7FA" />
              <stop offset="55%" stopColor="#CFD8E6" />
              <stop offset="100%" stopColor="#9AA9BE" />
            </linearGradient>
            <linearGradient id={g('hdd-front')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8595AB" />
              <stop offset="100%" stopColor="#4F5E73" />
            </linearGradient>
          </defs>
          {/* Metallic angled drive casing top */}
          <path
            d="M6.5 9.5L25.5 9.5L29 18.2H3L6.5 9.5Z"
            fill={`url(#${g('hdd-top')})`}
            stroke="#45556B"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Brushed front faceplate */}
          <rect x="3" y="18.2" width="26" height="6.8" rx="1.2" fill={`url(#${g('hdd-front')})`} stroke="#2F3B4D" strokeWidth="1.3" />
          {/* Recessed ventilation slot */}
          <rect x="6" y="20.7" width="12.5" height="1.8" rx="0.6" fill="#253040" />
          {/* Green LED indicator */}
          <circle cx="24.2" cy="21.6" r="1.5" fill="#46E046" stroke="#186618" strokeWidth="0.7" />
          {/* Subtle platter accent on top */}
          <ellipse cx="16" cy="13.8" rx="5.5" ry="1.8" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.75" />
          {/* Tiny Windows OS system drive badge */}
          <rect x="5" y="4.5" width="3.2" height="3.2" rx="0.4" fill="#F25022" />
          <rect x="8.8" y="4.5" width="3.2" height="3.2" rx="0.4" fill="#7FBA00" />
          <rect x="5" y="8.2" width="3.2" height="3.2" rx="0.4" fill="#00A4EF" />
          <rect x="8.8" y="8.2" width="3.2" height="3.2" rx="0.4" fill="#FFB900" />
        </>
      );

    case 'desktop-folder':
      return (
        <>
          <defs>
            <linearGradient id={g('dsk-scr')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B93F5" />
              <stop offset="100%" stopColor="#9ED4FF" />
            </linearGradient>
          </defs>
          {/* LCD bezel */}
          <rect x="3" y="5" width="26" height="18" rx="2" fill="#E3E9F2" stroke="#3B506B" strokeWidth="1.3" />
          {/* Bliss sky + hill */}
          <rect x="5" y="7" width="22" height="12.5" fill={`url(#${g('dsk-scr')})`} />
          <path d="M5 19.5c5.5-3.6 13-4.2 22-1.4v1.4H5z" fill="#5CC435" />
          {/* Luna blue mini taskbar */}
          <rect x="5" y="19.5" width="22" height="2" fill="#1E5CD6" />
          <rect x="5" y="19.5" width="5" height="2" fill="#3BA832" />
          {/* Monitor stand */}
          <path d="M13 23h6l1.5 3.8h-9z" fill="#A6B4C8" stroke="#3B506B" strokeWidth="1.1" strokeLinejoin="round" />
          <line x1="9" y1="27.2" x2="23" y2="27.2" stroke="#3B506B" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );

    case 'documents-folder':
      return (
        <>
          <defs>
            <linearGradient id={g('docf-page')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E1ECF8" />
            </linearGradient>
          </defs>
          <path
            d="M6 3h13.5L26 9.5V28a1 1 0 01-1 1H6a1 1 0 01-1-1V4a1 1 0 011-1z"
            fill={`url(#${g('docf-page')})`}
            stroke="#44628E"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path d="M19.5 3v6.5H26" fill="#BFD6F2" stroke="#44628E" strokeWidth="1.2" strokeLinejoin="round" />
          <rect x="8.5" y="8" width="8.5" height="2.6" rx="0.5" fill="#2A72DE" />
          <line x1="8.5" y1="14" x2="22.5" y2="14" stroke="#5E7CA6" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="8.5" y1="17.8" x2="22.5" y2="17.8" stroke="#5E7CA6" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="8.5" y1="21.6" x2="18.5" y2="21.6" stroke="#5E7CA6" strokeWidth="1.4" strokeLinecap="round" />
        </>
      );

    case 'pictures-folder':
      return (
        <>
          <defs>
            <linearGradient id={g('picf-sky')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#318CE7" />
              <stop offset="100%" stopColor="#B8E0FF" />
            </linearGradient>
            <linearGradient id={g('picf-hill')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6CD43B" />
              <stop offset="100%" stopColor="#287E16" />
            </linearGradient>
          </defs>
          <rect x="3" y="5" width="26" height="22" rx="2" fill="#FFFFFF" stroke="#3F5C87" strokeWidth="1.4" />
          <rect x="5.2" y="7.2" width="21.6" height="17.6" rx="0.8" fill={`url(#${g('picf-sky')})`} />
          <circle cx="10.8" cy="11.8" r="2.3" fill="#FFE45E" />
          <path d="M5.2 24.8l6.2-8.2 4.2 4.4 4.2-5.4 7 9.2z" fill={`url(#${g('picf-hill')})`} />
        </>
      );
  }
}

export function XpIcon({ name, size = 32, className }: XpIconProps): React.ReactElement {
  const rawId = useId();
  const safePrefix = `xp-${name}-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      focusable="false"
      xmlns="http://www.w3.org/2000/svg"
    >
      {renderIconGraphic(name, safePrefix)}
    </svg>
  );
}

export default XpIcon;
