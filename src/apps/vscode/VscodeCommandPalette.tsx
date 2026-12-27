import React, { useEffect, useId, useMemo, useRef, useState } from 'react';

export interface VscodePaletteCommand {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  run: () => void;
}

export interface VscodeCommandPaletteProps {
  open: boolean;
  theme: 'dark' | 'light';
  commands: VscodePaletteCommand[];
  onClose: () => void;
}

function scoreCommand(command: VscodePaletteCommand, rawQuery: string): number | null {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return 1;

  const label = command.label.toLowerCase();
  const category = command.category.toLowerCase();
  const combined = `${category}: ${label}`;
  const shortcut = (command.shortcut ?? '').toLowerCase();

  if (label === query) return 1000;
  if (label.startsWith(query)) return 850 - label.length;
  const labelIdx = label.indexOf(query);
  if (labelIdx >= 0) return 700 - labelIdx * 2 - label.length * 0.1;

  const combinedIdx = combined.indexOf(query);
  if (combinedIdx >= 0) return 550 - combinedIdx * 2;

  if (shortcut && shortcut.includes(query)) return 400;

  // Subsequence fuzzy match across "category: label"
  let qIdx = 0;
  let score = 0;
  let consecutive = 0;
  for (let i = 0; i < combined.length && qIdx < query.length; i += 1) {
    if (combined[i] === query[qIdx]) {
      consecutive += 1;
      const isBoundary =
        i === 0 ||
        combined[i - 1] === ' ' ||
        combined[i - 1] === ':' ||
        combined[i - 1] === '/' ||
        combined[i - 1] === '-';
      score += 10 + consecutive * 6 + (isBoundary ? 12 : 0);
      qIdx += 1;
    } else {
      consecutive = 0;
    }
  }

  return qIdx === query.length ? score : null;
}

export const VscodeCommandPalette: React.FC<VscodeCommandPaletteProps> = ({
  open,
  theme,
  commands,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listboxId = useId();

  const filteredCommands = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return commands;

    const scored: Array<{ cmd: VscodePaletteCommand; score: number; index: number }> = [];
    commands.forEach((cmd, index) => {
      const s = scoreCommand(cmd, trimmed);
      if (s !== null) {
        scored.push({ cmd, score: s, index });
      }
    });

    scored.sort((a, b) => b.score - a.score || a.index - b.index);
    return scored.map((entry) => entry.cmd);
  }, [commands, query]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    if (activeIndex >= filteredCommands.length && filteredCommands.length > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, filteredCommands.length, open]);

  useEffect(() => {
    if (!open) return;
    const activeEl = itemRefs.current[activeIndex];
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, open, filteredCommands.length]);

  useEffect(() => {
    if (!open) return;
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown, true);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  const isDark = theme === 'dark';

  const paletteStyle: React.CSSProperties = {
    backgroundColor: isDark ? '#252526' : '#FFFFFF',
    color: isDark ? '#CCCCCC' : '#1F1F1F',
    border: `1px solid ${isDark ? '#3C3C3C' : '#D0D0D0'}`,
    boxShadow: isDark
      ? '0 8px 24px rgba(0, 0, 0, 0.55)'
      : '0 8px 24px rgba(0, 0, 0, 0.18)',
  };

  const executeCommand = (cmd: VscodePaletteCommand) => {
    onClose();
    cmd.run();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredCommands.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % filteredCommands.length);
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredCommands.length === 0) return;
      setActiveIndex((prev) =>
        prev - 1 < 0 ? filteredCommands.length - 1 : prev - 1,
      );
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredCommands[activeIndex];
      if (target) {
        executeCommand(target);
      }
    }
  };

  const activeCommand = filteredCommands[activeIndex];
  const activeDescendantId = activeCommand
    ? `${listboxId}-opt-${activeCommand.id}`
    : undefined;

  return (
    <div
      className="absolute inset-0 z-50 flex items-start justify-center px-3 pt-2"
      style={{
        backgroundColor: isDark ? 'rgba(0, 0, 0, 0.28)' : 'rgba(0, 0, 0, 0.12)',
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
        className="w-full max-w-[560px] overflow-hidden rounded-xs"
        style={paletteStyle}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-2 px-2.5 py-2"
          style={{
            borderBottom: `1px solid ${isDark ? '#3C3C3C' : '#D0D0D0'}`,
          }}
        >
          <span
            aria-hidden="true"
            className="select-none font-mono text-xs font-bold"
            style={{ color: isDark ? '#3794FF' : '#005FB8' }}
          >
            &gt;
          </span>
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listboxId}
            aria-activedescendant={activeDescendantId}
            aria-autocomplete="list"
            aria-label="Type a command"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Type a command..."
            spellCheck={false}
            autoComplete="off"
            className="w-full rounded-xs px-2 py-1 text-xs focus:outline-2 focus:outline-offset-0"
            style={{
              backgroundColor: isDark ? '#1E1E1E' : '#F7F7F7',
              color: isDark ? '#FFFFFF' : '#1F1F1F',
              border: `1px solid ${isDark ? '#3C3C3C' : '#CCCCCC'}`,
              outlineColor: isDark ? '#007ACC' : '#005FB8',
              fontFamily: "'Fragment Mono', Consolas, monospace",
            }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Command Palette"
            className="shrink-0 rounded-xs px-1.5 py-0.5 text-[11px] font-mono focus:outline-2 focus:outline-offset-1"
            style={{
              backgroundColor: isDark ? '#2D2D2D' : '#F0F0F0',
              color: isDark ? '#CCCCCC' : '#444444',
              border: `1px solid ${isDark ? '#3C3C3C' : '#CCCCCC'}`,
              outlineColor: isDark ? '#007ACC' : '#005FB8',
            }}
          >
            Esc
          </button>
        </div>

        <div
          id={listboxId}
          role="listbox"
          aria-label="Available commands"
          className="max-h-[300px] overflow-y-auto py-1"
        >
          {filteredCommands.length === 0 ? (
            <div
              role="status"
              className="px-3 py-4 text-center text-xs"
              style={{ color: isDark ? '#A0A0A0' : '#616161' }}
            >
              No matching commands
            </div>
          ) : (
            filteredCommands.map((cmd, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={cmd.id}
                  id={`${listboxId}-opt-${cmd.id}`}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => executeCommand(cmd)}
                  className="flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left text-xs focus:outline-2 focus:outline-offset-[-2px]"
                  style={{
                    backgroundColor: isSelected
                      ? isDark
                        ? '#04395E'
                        : '#0060C0'
                      : 'transparent',
                    color: isSelected
                      ? '#FFFFFF'
                      : isDark
                        ? '#CCCCCC'
                        : '#1F1F1F',
                    outlineColor: isDark ? '#3794FF' : '#005FB8',
                  }}
                >
                  <span className="flex min-w-0 items-center gap-1.5 truncate">
                    <span
                      className="shrink-0 font-mono text-[11px]"
                      style={{
                        color: isSelected
                          ? isDark
                            ? '#B5D7F7'
                            : '#DCEEFF'
                          : isDark
                            ? '#9E9E9E'
                            : '#616161',
                      }}
                    >
                      {cmd.category}:
                    </span>
                    <span className="truncate font-medium">{cmd.label}</span>
                  </span>
                  {cmd.shortcut ? (
                    <kbd
                      className="shrink-0 rounded-xs px-1.5 py-0.5 font-mono text-[10px]"
                      style={{
                        backgroundColor: isSelected
                          ? isDark
                            ? '#0A4B78'
                            : '#004B96'
                          : isDark
                            ? '#1E1E1E'
                            : '#F3F3F3',
                        color: isSelected
                          ? '#FFFFFF'
                          : isDark
                            ? '#BDBDBD'
                            : '#444444',
                        border: `1px solid ${
                          isSelected
                            ? isDark
                              ? '#1E6FA8'
                              : '#3385D6'
                            : isDark
                              ? '#3C3C3C'
                              : '#D0D0D0'
                        }`,
                      }}
                    >
                      {cmd.shortcut}
                    </kbd>
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
