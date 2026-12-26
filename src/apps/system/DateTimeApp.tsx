import React, { useEffect, useMemo, useState } from 'react';
import type { AppComponentProps } from '@/apps/registryComponents';
import { XpIcon } from '@/components/icons/XpIcons';
import { retroAudio } from '@/core/audio/retroAudio';
import { useSystemStore } from '@/stores/useSystemStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type { ClockFormat } from '@/types/os';

type DateTimeTab = 'date-time' | 'time-zone';

const MONTHS: ReadonlyArray<string> = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS: ReadonlyArray<string> = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function formatDigitalClock(date: Date, format: ClockFormat): string {
  const hours = date.getHours();
  const mins = String(date.getMinutes()).padStart(2, '0');
  const secs = String(date.getSeconds()).padStart(2, '0');
  if (format === '24h') {
    return `${String(hours).padStart(2, '0')}:${mins}:${secs}`;
  }
  const period = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${h12}:${mins}:${secs} ${period}`;
}

function formatUtcOffset(date: Date): string {
  const offsetMin = -date.getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMin);
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${hh}:${mm}`;
}

function AnalogClockFace({ now }: { now: Date }): React.ReactElement {
  const seconds = now.getSeconds();
  const minutes = now.getMinutes() + seconds / 60;
  const hours = (now.getHours() % 12) + minutes / 60;

  const secondAngle = seconds * 6;
  const minuteAngle = minutes * 6;
  const hourAngle = hours * 30;

  return (
    <svg
      width="124"
      height="124"
      viewBox="0 0 120 120"
      aria-label={`Analog clock showing ${now.toLocaleTimeString()}`}
      className="block"
    >
      <circle cx="60" cy="60" r="56" fill="#ECE9D8" stroke="#716F64" strokeWidth="2" />
      <circle cx="60" cy="60" r="52" fill="#FFFFFF" stroke="#ACA899" strokeWidth="1" />

      {Array.from({ length: 12 }, (_, idx) => {
        const angle = (idx * 30 * Math.PI) / 180;
        const isMajor = idx % 3 === 0;
        const rOuter = 47;
        const rInner = isMajor ? 40 : 43;
        const x1 = 60 + Math.sin(angle) * rInner;
        const y1 = 60 - Math.cos(angle) * rInner;
        const x2 = 60 + Math.sin(angle) * rOuter;
        const y2 = 60 - Math.cos(angle) * rOuter;
        return (
          <line
            key={idx}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={isMajor ? '#0054E3' : '#434655'}
            strokeWidth={isMajor ? 2.4 : 1.3}
            strokeLinecap="round"
          />
        );
      })}

      {/* Hour Hand */}
      <line
        x1="60"
        y1="60"
        x2="60"
        y2="31"
        stroke="#191B24"
        strokeWidth="3.2"
        strokeLinecap="round"
        transform={`rotate(${hourAngle} 60 60)`}
      />

      {/* Minute Hand */}
      <line
        x1="60"
        y1="60"
        x2="60"
        y2="20"
        stroke="#191B24"
        strokeWidth="2.1"
        strokeLinecap="round"
        transform={`rotate(${minuteAngle} 60 60)`}
      />

      {/* Second Hand */}
      <line
        x1="60"
        y1="68"
        x2="60"
        y2="17"
        stroke="#D94A27"
        strokeWidth="1.2"
        strokeLinecap="round"
        transform={`rotate(${secondAngle} 60 60)`}
      />

      <circle cx="60" cy="60" r="3.2" fill="#0054E3" stroke="#FFFFFF" strokeWidth="1" />
    </svg>
  );
}

export function DateTimeApp({ window: win }: AppComponentProps): React.ReactElement {
  const currentClockFormat = useSystemStore((s) => s.clockFormat);
  const setClockFormat = useSystemStore((s) => s.setClockFormat);
  const closeWindow = useWindowStore((s) => s.closeWindow);

  const [activeTab, setActiveTab] = useState<DateTimeTab>('date-time');
  const [now, setNow] = useState<Date>(() => new Date());
  const [viewYear, setViewYear] = useState<number>(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => new Date().getMonth());
  const [selectedDay, setSelectedDay] = useState<number>(() => new Date().getDate());
  const [draftFormat, setDraftFormat] = useState<ClockFormat>(currentClockFormat);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push(d);
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [viewMonth, viewYear]);

  const timeZoneName = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local System Time';
    } catch {
      return 'Local System Time';
    }
  }, []);

  const hasChanges = draftFormat !== currentClockFormat;

  const handleApply = () => {
    setClockFormat(draftFormat);
    retroAudio.playClick();
  };

  const handleOk = () => {
    if (hasChanges) {
      setClockFormat(draftFormat);
    }
    retroAudio.playClick();
    closeWindow(win.id);
  };

  const handleJumpToday = () => {
    const today = new Date();
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDay(today.getDate());
    retroAudio.playClick();
  };

  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth();
  const todayDate = now.getDate();

  return (
    <div className="flex h-full w-full flex-col justify-between bg-[var(--xp-surface)] p-3 text-[var(--xp-ink)]">
      <div className="flex min-h-0 flex-1 flex-col">
        <div role="tablist" aria-label="Date and Time Tabs" className="xp-tabs">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'date-time'}
            onClick={() => {
              retroAudio.playClick();
              setActiveTab('date-time');
            }}
            className={`xp-tab ${activeTab === 'date-time' ? 'xp-tab--active' : ''}`}
          >
            Date &amp; Time
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'time-zone'}
            onClick={() => {
              retroAudio.playClick();
              setActiveTab('time-zone');
            }}
            className={`xp-tab ${activeTab === 'time-zone' ? 'xp-tab--active' : ''}`}
          >
            Time Zone
          </button>
        </div>

        <div role="tabpanel" className="xp-tabpanel xp-scrollbar flex-1 overflow-y-auto text-[12px]">
          {activeTab === 'date-time' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {/* Date Fieldset */}
              <fieldset className="xp-fieldset flex flex-col gap-2 bg-[var(--xp-surface-lowest)]">
                <legend>Date</legend>
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Month"
                    value={viewMonth}
                    onChange={(e) => setViewMonth(Number(e.target.value))}
                    className="xp-select flex-1 py-0.5 text-[11px]"
                  >
                    {MONTHS.map((name, idx) => (
                      <option key={name} value={idx}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Year"
                    type="number"
                    min={1980}
                    max={2099}
                    value={viewYear}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      if (Number.isFinite(next) && next >= 1980 && next <= 2099) {
                        setViewYear(next);
                      }
                    }}
                    className="xp-input w-[64px] py-0.5 text-[11px] tabular-nums"
                  />
                </div>

                <div className="xp-bevel-inset bg-white p-1">
                  <div className="grid grid-cols-7 border-b border-[var(--xp-surface-dim)] pb-0.5 text-center text-[10px] font-bold text-[var(--xp-primary-dark)]">
                    {WEEKDAYS.map((day, idx) => (
                      <span key={idx}>{day}</span>
                    ))}
                  </div>
                  <div className="mt-1 grid grid-cols-7 gap-[1px] text-center text-[11px] tabular-nums">
                    {calendarCells.map((day, idx) => {
                      if (day === null) {
                        return <span key={`empty-${idx}`} className="h-5" />;
                      }
                      const isToday =
                        viewYear === todayYear && viewMonth === todayMonth && day === todayDate;
                      const isSelected = day === selectedDay;
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => setSelectedDay(day)}
                          className={[
                            'h-5 w-full border text-[11px] leading-none',
                            isSelected
                              ? 'border-[var(--xp-primary-dark)] bg-[var(--xp-selection-bg)] font-bold text-white'
                              : isToday
                                ? 'border-[#D94A27] bg-[#FFF4F2] font-bold text-[#191B24]'
                                : 'border-transparent bg-transparent text-[#191B24] hover:bg-[#EAF2FD]',
                          ].join(' ')}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-[var(--xp-ink-muted)]">
                    {MONTHS[viewMonth].slice(0, 3)} {selectedDay}, {viewYear}
                  </span>
                  <button
                    type="button"
                    onClick={handleJumpToday}
                    className="xp-button min-h-[20px] px-2 py-0 text-[11px]"
                  >
                    Today
                  </button>
                </div>
              </fieldset>

              {/* Time Fieldset */}
              <fieldset className="xp-fieldset flex flex-col items-center justify-between gap-2 bg-[var(--xp-surface-lowest)]">
                <legend>Time</legend>
                <AnalogClockFace now={now} />

                <div className="xp-bevel-inset w-full bg-white px-2 py-1 text-center font-mono text-[13px] font-bold tabular-nums">
                  {formatDigitalClock(now, draftFormat)}
                </div>

                <div className="w-full space-y-1 pt-0.5 text-[11px]">
                  <div className="font-bold text-[var(--xp-ink-muted)]">Taskbar clock format:</div>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      name={`clock-fmt-${win.id}`}
                      checked={draftFormat === '12h'}
                      onChange={() => setDraftFormat('12h')}
                    />
                    <span>12-hour (AM/PM)</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      name={`clock-fmt-${win.id}`}
                      checked={draftFormat === '24h'}
                      onChange={() => setDraftFormat('24h')}
                    />
                    <span>24-hour</span>
                  </label>
                </div>
              </fieldset>
            </div>
          )}

          {activeTab === 'time-zone' && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 border-b border-[var(--xp-surface-dim)] pb-2.5">
                <XpIcon name="clock-calendar" size={32} />
                <div>
                  <div className="font-bold text-[var(--xp-primary-dark)]">
                    System Time Zone Information
                  </div>
                  <div className="text-[11px] text-[var(--xp-ink-muted)]">
                    Synchronized directly with your browser environment clock.
                  </div>
                </div>
              </div>

              <fieldset className="xp-fieldset bg-[var(--xp-surface-lowest)]">
                <legend>Detected Zone</legend>
                <dl className="m-0 grid grid-cols-[108px_1fr] gap-y-2">
                  <dt className="text-[var(--xp-ink-muted)]">Time Zone:</dt>
                  <dd className="m-0 font-bold">{timeZoneName}</dd>
                  <dt className="text-[var(--xp-ink-muted)]">UTC Offset:</dt>
                  <dd className="m-0 tabular-nums">{formatUtcOffset(now)}</dd>
                  <dt className="text-[var(--xp-ink-muted)]">Local Date:</dt>
                  <dd className="m-0">
                    {now.toLocaleDateString('en-US', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </dd>
                  <dt className="text-[var(--xp-ink-muted)]">Current Time:</dt>
                  <dd className="m-0 tabular-nums">{formatDigitalClock(now, draftFormat)}</dd>
                </dl>
              </fieldset>
            </div>
          )}
        </div>
      </div>

      <footer className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={handleOk}
          className="xp-button xp-button--primary min-w-[74px]"
        >
          OK
        </button>
        <button
          type="button"
          onClick={() => {
            retroAudio.playClick();
            closeWindow(win.id);
          }}
          className="xp-button min-w-[74px]"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!hasChanges}
          onClick={handleApply}
          className="xp-button min-w-[74px]"
        >
          Apply
        </button>
      </footer>
    </div>
  );
}

export default DateTimeApp;
