import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppComponentProps } from '../registryComponents';
import { AppMenuBar, type MenuConfig } from '../../components/window/AppMenuBar';
import { useWindowStore } from '../../stores/useWindowStore';
import { retroAudio } from '../../core/audio/retroAudio';

type DifficultyKey = 'beginner' | 'intermediate' | 'expert';
type GameStatus = 'idle' | 'playing' | 'won' | 'lost';
type FlagState = 'none' | 'flag' | 'question';

interface DifficultyConfig {
  label: string;
  rows: number;
  cols: number;
  mines: number;
  cellSize: number;
}

const DIFFICULTIES: Record<DifficultyKey, DifficultyConfig> = {
  beginner: { label: 'Beginner (9x9, 10 mines)', rows: 9, cols: 9, mines: 10, cellSize: 24 },
  intermediate: { label: 'Intermediate (16x16, 40 mines)', rows: 16, cols: 16, mines: 40, cellSize: 20 },
  expert: { label: 'Expert (30x16, 99 mines)', rows: 16, cols: 30, mines: 99, cellSize: 20 },
};

const NUMBER_COLORS: Record<number, string> = {
  1: '#0000FF',
  2: '#008000',
  3: '#FF0000',
  4: '#000080',
  5: '#800000',
  6: '#008080',
  7: '#000000',
  8: '#808080',
};

interface Cell {
  row: number;
  col: number;
  isMine: boolean;
  isRevealed: boolean;
  flagState: FlagState;
  neighborMines: number;
  isTriggeredMine: boolean;
}

function createEmptyBoard(rows: number, cols: number): Cell[][] {
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => ({
      row,
      col,
      isMine: false,
      isRevealed: false,
      flagState: 'none',
      neighborMines: 0,
      isTriggeredMine: false,
    })),
  );
}

function cloneBoard(board: Cell[][]): Cell[][] {
  return board.map((row) => row.map((cell) => ({ ...cell })));
}

function getNeighbors(row: number, col: number, rows: number, cols: number): Array<[number, number]> {
  const result: Array<[number, number]> = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        result.push([nr, nc]);
      }
    }
  }
  return result;
}

function plantMines(
  board: Cell[][],
  mineCount: number,
  safeRow: number,
  safeCol: number,
): Cell[][] {
  const rows = board.length;
  const cols = board[0].length;
  const next = cloneBoard(board);

  const candidates: Array<[number, number]> = [];
  const preferClearZone = rows * cols - 9 >= mineCount;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const inSafeZone = preferClearZone
        ? Math.abs(r - safeRow) <= 1 && Math.abs(c - safeCol) <= 1
        : r === safeRow && c === safeCol;
      if (!inSafeZone) {
        candidates.push([r, c]);
      }
    }
  }

  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  for (let i = 0; i < Math.min(mineCount, candidates.length); i++) {
    const [r, c] = candidates[i];
    next[r][c].isMine = true;
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (next[r][c].isMine) continue;
      let count = 0;
      for (const [nr, nc] of getNeighbors(r, c, rows, cols)) {
        if (next[nr][nc].isMine) count++;
      }
      next[r][c].neighborMines = count;
    }
  }

  return next;
}

function floodReveal(board: Cell[][], startRow: number, startCol: number): Cell[][] {
  const rows = board.length;
  const cols = board[0].length;
  const next = cloneBoard(board);
  const queue: Array<[number, number]> = [[startRow, startCol]];
  const visited = new Set<string>([`${startRow},${startCol}`]);

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    const [r, c] = current;
    const cell = next[r][c];
    if (cell.isRevealed || cell.flagState === 'flag' || cell.isMine) continue;

    cell.isRevealed = true;
    cell.flagState = 'none';

    if (cell.neighborMines === 0) {
      for (const [nr, nc] of getNeighbors(r, c, rows, cols)) {
        const key = `${nr},${nc}`;
        if (!visited.has(key)) {
          visited.add(key);
          queue.push([nr, nc]);
        }
      }
    }
  }

  return next;
}

function formatLed(value: number): string {
  if (value < 0) {
    const abs = Math.min(99, Math.abs(value));
    return `-${String(abs).padStart(2, '0')}`;
  }
  return String(Math.min(999, value)).padStart(3, '0');
}

function SmileySvg({ mood }: { mood: 'happy' | 'surprised' | 'won' | 'lost' }): React.ReactElement {
  return (
    <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#FFDE2B" stroke="#222222" strokeWidth="1.5" />
      <circle cx="9.2" cy="8.5" r="2.2" fill="#FFF399" opacity="0.7" />
      {mood === 'happy' && (
        <>
          <circle cx="8.5" cy="9.5" r="1.4" fill="#1A1A1A" />
          <circle cx="15.5" cy="9.5" r="1.4" fill="#1A1A1A" />
          <path d="M7.5 14c1.2 2.4 7.8 2.4 9 0" fill="none" stroke="#1A1A1A" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {mood === 'surprised' && (
        <>
          <circle cx="8.5" cy="9.2" r="1.4" fill="#1A1A1A" />
          <circle cx="15.5" cy="9.2" r="1.4" fill="#1A1A1A" />
          <circle cx="12" cy="15.2" r="2.4" fill="none" stroke="#1A1A1A" strokeWidth="1.6" />
        </>
      )}
      {mood === 'won' && (
        <>
          <rect x="5.5" y="7.8" width="5.6" height="3.8" rx="1" fill="#111111" />
          <rect x="12.9" y="7.8" width="5.6" height="3.8" rx="1" fill="#111111" />
          <line x1="11" y1="9.2" x2="13" y2="9.2" stroke="#111111" strokeWidth="1.4" />
          <path d="M8 14.5c1.1 2 6.9 2 8 0" fill="none" stroke="#1A1A1A" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {mood === 'lost' && (
        <>
          <path d="M7 8l3 3M10 8l-3 3M14 8l3 3M17 8l-3 3" stroke="#1A1A1A" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M8 16.5c1.2-2.2 6.8-2.2 8 0" fill="none" stroke="#1A1A1A" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

function FlagSvg(): React.ReactElement {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true">
      <path d="M8.5 2.5L3 5.5l5.5 3z" fill="#E31E1E" stroke="#8C0D0D" strokeWidth="0.7" strokeLinejoin="round" />
      <line x1="8.5" y1="2.5" x2="8.5" y2="12.5" stroke="#1A1A1A" strokeWidth="1.5" />
      <rect x="4.5" y="12" width="8" height="2" fill="#1A1A1A" />
    </svg>
  );
}

function MineSvg({ crossed = false }: { crossed?: boolean }): React.ReactElement {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true">
      <path d="M8 1.5v13M1.5 8h13M3.4 3.4l9.2 9.2M12.6 3.4l-9.2 9.2" stroke="#111111" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="8" cy="8" r="4.2" fill="#151515" />
      <circle cx="6.5" cy="6.5" r="1.2" fill="#FFFFFF" />
      {crossed && (
        <path d="M2.5 2.5l11 11M13.5 2.5l-11 11" stroke="#E31E1E" strokeWidth="1.8" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function MinesweeperApp({ window: win }: AppComponentProps): React.ReactElement {
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const isActiveWindow = useWindowStore((s) => s.activeWindowId === win.id);

  const [difficulty, setDifficulty] = useState<DifficultyKey>('beginner');
  const config = DIFFICULTIES[difficulty];

  const [board, setBoard] = useState<Cell[][]>(() =>
    createEmptyBoard(config.rows, config.cols),
  );
  const [status, setStatus] = useState<GameStatus>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [isPressingCell, setIsPressingCell] = useState<boolean>(false);
  const [helpOpen, setHelpOpen] = useState<boolean>(false);

  const startNewGame = useCallback((nextDiff?: DifficultyKey) => {
    const chosen = nextDiff ?? difficulty;
    const cfg = DIFFICULTIES[chosen];
    if (nextDiff) {
      setDifficulty(chosen);
    }
    setBoard(createEmptyBoard(cfg.rows, cfg.cols));
    setStatus('idle');
    setElapsedSeconds(0);
    setIsPressingCell(false);
  }, [difficulty]);

  useEffect(() => {
    if (status !== 'playing') return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => Math.min(999, prev + 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => {
    if (!isActiveWindow) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'F2') {
        event.preventDefault();
        retroAudio.playClick();
        startNewGame();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isActiveWindow, startNewGame]);

  const flagCount = useMemo(() => {
    let flags = 0;
    for (const row of board) {
      for (const cell of row) {
        if (cell.flagState === 'flag') flags++;
      }
    }
    return flags;
  }, [board]);

  const remainingMines = config.mines - flagCount;

  const toggleFlag = (row: number, col: number) => {
    if (status === 'won' || status === 'lost') return;
    const target = board[row][col];
    if (target.isRevealed) return;

    retroAudio.playClick();
    const next = cloneBoard(board);
    const current = next[row][col].flagState;
    next[row][col].flagState =
      current === 'none' ? 'flag' : current === 'flag' ? 'question' : 'none';
    setBoard(next);
  };

  const chordReveal = (row: number, col: number) => {
    if (status !== 'playing') return;
    const cell = board[row][col];
    if (!cell.isRevealed || cell.neighborMines <= 0) return;

    const neighbors = getNeighbors(row, col, board.length, board[0].length);
    let flaggedCount = 0;
    const unrevealedUnflagged: Array<[number, number]> = [];

    for (const [nr, nc] of neighbors) {
      const neighbor = board[nr][nc];
      if (neighbor.flagState === 'flag') {
        flaggedCount += 1;
      } else if (!neighbor.isRevealed) {
        unrevealedUnflagged.push([nr, nc]);
      }
    }

    if (flaggedCount !== cell.neighborMines || unrevealedUnflagged.length === 0) {
      return;
    }

    const hitMines = unrevealedUnflagged.filter(([nr, nc]) => board[nr][nc].isMine);
    if (hitMines.length > 0) {
      retroAudio.playError();
      const revealedLoss = cloneBoard(board);
      for (const [mr, mc] of hitMines) {
        revealedLoss[mr][mc].isTriggeredMine = true;
      }
      for (const r of revealedLoss) {
        for (const c of r) {
          if (c.isMine) c.isRevealed = true;
        }
      }
      setBoard(revealedLoss);
      setStatus('lost');
      return;
    }

    retroAudio.playClick();
    let working = board;
    for (const [nr, nc] of unrevealedUnflagged) {
      if (!working[nr][nc].isRevealed && working[nr][nc].flagState !== 'flag') {
        working = floodReveal(working, nr, nc);
      }
    }

    let unrevealedSafe = 0;
    for (const r of working) {
      for (const c of r) {
        if (!c.isMine && !c.isRevealed) unrevealedSafe += 1;
      }
    }

    if (unrevealedSafe === 0) {
      for (const r of working) {
        for (const c of r) {
          if (c.isMine) c.flagState = 'flag';
        }
      }
      setBoard(working);
      setStatus('won');
      retroAudio.playStartup();
      return;
    }

    setBoard(working);
  };

  const revealCell = (row: number, col: number) => {
    if (status === 'won' || status === 'lost') return;
    const currentCell = board[row][col];
    if (currentCell.isRevealed) {
      chordReveal(row, col);
      return;
    }
    if (currentCell.flagState === 'flag') return;

    let workingBoard = board;
    if (status === 'idle') {
      workingBoard = plantMines(board, config.mines, row, col);
      setStatus('playing');
    }

    const target = workingBoard[row][col];

    if (target.isMine) {
      retroAudio.playError();
      const revealedLoss = cloneBoard(workingBoard);
      revealedLoss[row][col].isTriggeredMine = true;
      for (const r of revealedLoss) {
        for (const c of r) {
          if (c.isMine) {
            c.isRevealed = true;
          }
        }
      }
      setBoard(revealedLoss);
      setStatus('lost');
      return;
    }

    retroAudio.playClick();
    const afterReveal = floodReveal(workingBoard, row, col);

    let unrevealedSafe = 0;
    for (const r of afterReveal) {
      for (const c of r) {
        if (!c.isMine && !c.isRevealed) unrevealedSafe++;
      }
    }

    if (unrevealedSafe === 0) {
      for (const r of afterReveal) {
        for (const c of r) {
          if (c.isMine) {
            c.flagState = 'flag';
          }
        }
      }
      setBoard(afterReveal);
      setStatus('won');
      retroAudio.playStartup();
      return;
    }

    setBoard(afterReveal);
  };

  const menus: MenuConfig[] = useMemo(
    () => [
      {
        label: 'Game',
        items: [
          {
            label: 'New',
            shortcut: 'F2',
            onSelect: () => {
              retroAudio.playClick();
              startNewGame();
            },
          },
          { type: 'separator' },
          {
            label: 'Beginner (9x9)',
            checked: difficulty === 'beginner',
            onSelect: () => {
              retroAudio.playClick();
              startNewGame('beginner');
            },
          },
          {
            label: 'Intermediate (16x16)',
            checked: difficulty === 'intermediate',
            onSelect: () => {
              retroAudio.playClick();
              startNewGame('intermediate');
            },
          },
          {
            label: 'Expert (30x16)',
            checked: difficulty === 'expert',
            onSelect: () => {
              retroAudio.playClick();
              startNewGame('expert');
            },
          },
          { type: 'separator' },
          {
            label: 'Exit',
            onSelect: () => {
              retroAudio.playClick();
              closeWindow(win.id);
            },
          },
        ],
      },
      {
        label: 'Help',
        items: [
          {
            label: 'How to Play',
            onSelect: () => {
              retroAudio.playClick();
              setHelpOpen((prev) => !prev);
            },
          },
        ],
      },
    ],
    [closeWindow, difficulty, startNewGame, win.id],
  );

  const smileyMood =
    status === 'won'
      ? 'won'
      : status === 'lost'
        ? 'lost'
        : isPressingCell
          ? 'surprised'
          : 'happy';

  return (
    <div
      className="flex h-full w-full flex-col bg-[#C0C0C0] text-[#111111] select-none"
      onPointerUp={() => setIsPressingCell(false)}
      onPointerLeave={() => setIsPressingCell(false)}
    >
      <AppMenuBar menus={menus} />

      {helpOpen && (
        <div className="flex items-center justify-between gap-2 border-b border-[#808080] bg-[#ECE9D8] px-2.5 py-1.5 text-[11px] leading-4 text-[#191B24]">
          <span>
            Left-click reveals a square (first click is always safe). Right-click
            or Shift+Click flags mines. Click a revealed number when adjacent flags
            match to chord-open neighbors.
          </span>
          <button
            type="button"
            onClick={() => setHelpOpen(false)}
            className="xp-button shrink-0"
          >
            OK
          </button>
        </div>
      )}

      {/* Classic gray 3D outer housing */}
      <div
        className="flex flex-1 flex-col gap-2 overflow-hidden p-2"
        style={{
          borderTop: '2px solid #FFFFFF',
          borderLeft: '2px solid #FFFFFF',
          borderRight: '2px solid #808080',
          borderBottom: '2px solid #808080',
        }}
      >
        {/* Top recessed LED + Smiley bar */}
        <div
          className="flex items-center justify-between bg-[#C0C0C0] px-2 py-1.5"
          style={{
            borderTop: '2px solid #808080',
            borderLeft: '2px solid #808080',
            borderRight: '2px solid #FFFFFF',
            borderBottom: '2px solid #FFFFFF',
          }}
        >
          {/* Remaining Mines LED */}
          <div
            className="tabular-nums bg-[#0A0A0A] px-1.5 py-0.5 text-[20px] font-bold leading-6 tracking-[0.08em] text-[#FF1A1A]"
            style={{
              fontFamily: 'var(--font-mono)',
              borderTop: '1px solid #404040',
              borderLeft: '1px solid #404040',
              borderRight: '1px solid #FFFFFF',
              borderBottom: '1px solid #FFFFFF',
            }}
            aria-label={`Mines remaining: ${remainingMines}`}
          >
            {formatLed(remainingMines)}
          </div>

          {/* Smiley Reset Button */}
          <button
            type="button"
            onClick={() => {
              retroAudio.playClick();
              startNewGame();
            }}
            aria-label="Start new Minesweeper game"
            className="flex h-[28px] w-[28px] items-center justify-center bg-[#C0C0C0] active:translate-y-[1px]"
            style={{
              borderTop: '2px solid #FFFFFF',
              borderLeft: '2px solid #FFFFFF',
              borderRight: '2px solid #808080',
              borderBottom: '2px solid #808080',
            }}
          >
            <SmileySvg mood={smileyMood} />
          </button>

          {/* Timer LED */}
          <div
            className="tabular-nums bg-[#0A0A0A] px-1.5 py-0.5 text-[20px] font-bold leading-6 tracking-[0.08em] text-[#FF1A1A]"
            style={{
              fontFamily: 'var(--font-mono)',
              borderTop: '1px solid #404040',
              borderLeft: '1px solid #404040',
              borderRight: '1px solid #FFFFFF',
              borderBottom: '1px solid #FFFFFF',
            }}
            aria-label={`Elapsed time: ${elapsedSeconds} seconds`}
          >
            {formatLed(elapsedSeconds)}
          </div>
        </div>

        {/* Minefield Grid */}
        <div
          className="xp-scrollbar flex flex-1 items-center justify-center overflow-auto bg-[#B5B5B5] p-1"
          style={{
            borderTop: '3px solid #808080',
            borderLeft: '3px solid #808080',
            borderRight: '3px solid #FFFFFF',
            borderBottom: '3px solid #FFFFFF',
          }}
        >
          <div
            role="grid"
            data-xp-context="app-handled"
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            aria-label={`Minesweeper ${config.label}`}
            className="grid shrink-0 bg-[#808080]"
            style={{
              gridTemplateColumns: `repeat(${config.cols}, ${config.cellSize}px)`,
            }}
          >
            {board.map((row) =>
              row.map((cell) => {
                const isWrongFlag =
                  status === 'lost' && cell.flagState === 'flag' && !cell.isMine;

                return (
                  <button
                    key={`${cell.row}-${cell.col}`}
                    type="button"
                    role="gridcell"
                    data-xp-context="app-handled"
                    aria-label={
                      cell.isRevealed
                        ? cell.isMine
                          ? 'Mine'
                          : cell.neighborMines > 0
                            ? `${cell.neighborMines} adjacent mines`
                            : 'Empty'
                        : cell.flagState === 'flag'
                          ? 'Flagged cell'
                          : cell.flagState === 'question'
                            ? 'Question marked cell'
                            : 'Hidden cell'
                    }
                    onPointerDown={(e) => {
                      if (e.button === 0 && !cell.isRevealed && cell.flagState !== 'flag') {
                        setIsPressingCell(true);
                      } else if (e.button === 1 && cell.isRevealed) {
                        e.preventDefault();
                        chordReveal(cell.row, cell.col);
                      }
                    }}
                    onClick={(e) => {
                      if (e.shiftKey) {
                        toggleFlag(cell.row, cell.col);
                      } else {
                        revealCell(cell.row, cell.col);
                      }
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      toggleFlag(cell.row, cell.col);
                    }}
                    className="flex items-center justify-center p-0 font-bold leading-none focus-visible:z-10"
                    style={{
                      width: `${config.cellSize}px`,
                      height: `${config.cellSize}px`,
                      fontSize: config.cellSize >= 24 ? '14px' : '12px',
                      backgroundColor: cell.isTriggeredMine
                        ? '#FF0000'
                        : cell.isRevealed
                          ? '#C6C6C6'
                          : '#C0C0C0',
                      border: cell.isRevealed
                        ? '1px solid #8A8A8A'
                        : undefined,
                      borderTop: !cell.isRevealed ? '2px solid #FFFFFF' : undefined,
                      borderLeft: !cell.isRevealed ? '2px solid #FFFFFF' : undefined,
                      borderRight: !cell.isRevealed ? '2px solid #7B7B7B' : undefined,
                      borderBottom: !cell.isRevealed ? '2px solid #7B7B7B' : undefined,
                      color:
                        cell.isRevealed && cell.neighborMines > 0
                          ? NUMBER_COLORS[cell.neighborMines]
                          : '#111111',
                    }}
                  >
                    {cell.isRevealed ? (
                      cell.isMine ? (
                        <MineSvg />
                      ) : cell.neighborMines > 0 ? (
                        cell.neighborMines
                      ) : null
                    ) : isWrongFlag ? (
                      <MineSvg crossed />
                    ) : cell.flagState === 'flag' ? (
                      <FlagSvg />
                    ) : cell.flagState === 'question' ? (
                      <span className="font-bold text-[#111111]">?</span>
                    ) : null}
                  </button>
                );
              }),
            )}
          </div>
        </div>

        {/* Win / Loss / Hint Footer Banner */}
        <div className="flex items-center justify-between px-1 text-[11px] font-bold text-[#1D1D1D]">
          <span>
            {status === 'won'
              ? `Victory! Cleared in ${elapsedSeconds}s`
              : status === 'lost'
                ? 'Game Over. Click the smiley to retry.'
                : `${config.cols}x${config.rows} | ${config.mines} Mines`}
          </span>
          <span className="font-normal text-[#4A4A4A]">Right-click: Flag</span>
        </div>
      </div>
    </div>
  );
}

export default MinesweeperApp;
