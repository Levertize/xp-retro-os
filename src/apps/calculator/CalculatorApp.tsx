import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppComponentProps } from '../registryComponents';
import { AppMenuBar, type MenuConfig } from '../../components/window/AppMenuBar';
import { useContextMenuStore } from '../../stores/useContextMenuStore';
import { useWindowStore } from '../../stores/useWindowStore';
import { retroAudio } from '../../core/audio/retroAudio';

type Operator = '+' | '-' | '*' | '/';

function formatCalcNumber(num: number): string {
  if (!Number.isFinite(num)) return 'Cannot divide by zero.';
  if (Object.is(num, -0)) return '0';
  const rounded = Number(num.toPrecision(12));
  return String(rounded);
}

function formatDisplayWithGrouping(raw: string, grouped: boolean): string {
  if (!grouped) return raw;
  if (!/^-?\d+(\.\d*)?$/.test(raw)) return raw;
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const dotIdx = unsigned.indexOf('.');
  const intPart = dotIdx === -1 ? unsigned : unsigned.slice(0, dotIdx);
  const fracPart = dotIdx === -1 ? '' : unsigned.slice(dotIdx);
  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}${groupedInt}${fracPart}`;
}

function applyOperator(left: number, right: number, op: Operator): number | 'DIV_ZERO' {
  switch (op) {
    case '+':
      return left + right;
    case '-':
      return left - right;
    case '*':
      return left * right;
    case '/':
      return right === 0 ? 'DIV_ZERO' : left / right;
  }
}

export function CalculatorApp({ window: win }: AppComponentProps): React.ReactElement {
  const isActiveWindow = useWindowStore((s) => s.activeWindowId === win.id);
  const openMenu = useContextMenuStore((s) => s.openMenu);

  const [display, setDisplay] = useState<string>('0');
  const [accumulator, setAccumulator] = useState<number | null>(null);
  const [pendingOp, setPendingOp] = useState<Operator | null>(null);
  const [waitingForOperand, setWaitingForOperand] = useState<boolean>(false);
  const [lastOp, setLastOp] = useState<Operator | null>(null);
  const [lastOperand, setLastOperand] = useState<number | null>(null);
  const [memory, setMemory] = useState<number>(0);
  const [hasError, setHasError] = useState<boolean>(false);
  const [digitGrouping, setDigitGrouping] = useState<boolean>(false);
  const [aboutOpen, setAboutOpen] = useState<boolean>(false);

  const clearAll = useCallback(() => {
    setDisplay('0');
    setAccumulator(null);
    setPendingOp(null);
    setWaitingForOperand(false);
    setLastOp(null);
    setLastOperand(null);
    setHasError(false);
  }, []);

  const clearEntry = useCallback(() => {
    setDisplay('0');
    setHasError(false);
    setWaitingForOperand(false);
  }, []);

  const inputDigit = useCallback(
    (digit: string) => {
      if (hasError) {
        setDisplay(digit);
        setAccumulator(null);
        setPendingOp(null);
        setWaitingForOperand(false);
        setHasError(false);
        return;
      }

      if (waitingForOperand) {
        setDisplay(digit);
        setWaitingForOperand(false);
      } else {
        setDisplay((prev) => (prev === '0' ? digit : prev.length < 16 ? prev + digit : prev));
      }
    },
    [hasError, waitingForOperand],
  );

  const inputDecimal = useCallback(() => {
    if (hasError) {
      setDisplay('0.');
      setHasError(false);
      setWaitingForOperand(false);
      return;
    }
    if (waitingForOperand) {
      setDisplay('0.');
      setWaitingForOperand(false);
      return;
    }
    setDisplay((prev) => (prev.includes('.') ? prev : `${prev}.`));
  }, [hasError, waitingForOperand]);

  const handleBackspace = useCallback(() => {
    if (hasError) {
      clearAll();
      return;
    }
    if (waitingForOperand) return;
    setDisplay((prev) => {
      if (prev.length <= 1 || (prev.length === 2 && prev.startsWith('-'))) {
        return '0';
      }
      return prev.slice(0, -1);
    });
  }, [clearAll, hasError, waitingForOperand]);

  const handleOperator = useCallback(
    (nextOp: Operator) => {
      if (hasError) return;
      const inputValue = Number(display);

      if (accumulator === null) {
        setAccumulator(inputValue);
      } else if (pendingOp && !waitingForOperand) {
        const res = applyOperator(accumulator, inputValue, pendingOp);
        if (res === 'DIV_ZERO') {
          retroAudio.playError();
          setDisplay('Cannot divide by zero.');
          setHasError(true);
          setAccumulator(null);
          setPendingOp(null);
          return;
        }
        setAccumulator(res);
        setDisplay(formatCalcNumber(res));
      }

      setPendingOp(nextOp);
      setWaitingForOperand(true);
    },
    [accumulator, display, hasError, pendingOp, waitingForOperand],
  );

  const handleEquals = useCallback(() => {
    if (hasError) return;
    const inputValue = Number(display);

    if (pendingOp !== null && accumulator !== null) {
      const right = waitingForOperand ? accumulator : inputValue;
      const res = applyOperator(accumulator, right, pendingOp);
      if (res === 'DIV_ZERO') {
        retroAudio.playError();
        setDisplay('Cannot divide by zero.');
        setHasError(true);
        setAccumulator(null);
        setPendingOp(null);
        return;
      }
      setDisplay(formatCalcNumber(res));
      setAccumulator(null);
      setLastOp(pendingOp);
      setLastOperand(right);
      setPendingOp(null);
      setWaitingForOperand(true);
    } else if (lastOp !== null && lastOperand !== null) {
      const res = applyOperator(inputValue, lastOperand, lastOp);
      if (res === 'DIV_ZERO') {
        retroAudio.playError();
        setDisplay('Cannot divide by zero.');
        setHasError(true);
        return;
      }
      setDisplay(formatCalcNumber(res));
      setWaitingForOperand(true);
    }
  }, [accumulator, display, hasError, lastOp, lastOperand, pendingOp, waitingForOperand]);

  const handleUnary = useCallback(
    (kind: 'negate' | 'sqrt' | 'percent' | 'reciprocal') => {
      if (hasError) return;
      const val = Number(display);

      if (kind === 'negate') {
        setDisplay(formatCalcNumber(-val));
        return;
      }
      if (kind === 'sqrt') {
        if (val < 0) {
          retroAudio.playError();
          setDisplay('Invalid input');
          setHasError(true);
          return;
        }
        setDisplay(formatCalcNumber(Math.sqrt(val)));
        setWaitingForOperand(true);
        return;
      }
      if (kind === 'reciprocal') {
        if (val === 0) {
          retroAudio.playError();
          setDisplay('Cannot divide by zero.');
          setHasError(true);
          return;
        }
        setDisplay(formatCalcNumber(1 / val));
        setWaitingForOperand(true);
        return;
      }
      if (kind === 'percent') {
        const base = accumulator !== null ? accumulator : 1;
        const pct = accumulator !== null ? (base * val) / 100 : val / 100;
        setDisplay(formatCalcNumber(pct));
        setWaitingForOperand(true);
      }
    },
    [accumulator, display, hasError],
  );

  const handleMemory = useCallback(
    (action: 'MC' | 'MR' | 'MS' | 'M+') => {
      if (hasError && action !== 'MC') return;
      const val = Number(display);
      switch (action) {
        case 'MC':
          setMemory(0);
          break;
        case 'MR':
          setDisplay(formatCalcNumber(memory));
          setWaitingForOperand(true);
          break;
        case 'MS':
          setMemory(val);
          setWaitingForOperand(true);
          break;
        case 'M+':
          setMemory((prev) => prev + val);
          setWaitingForOperand(true);
          break;
      }
    },
    [display, hasError, memory],
  );

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(display);
    } catch {
      // Ignore clipboard permission errors.
    }
  }, [display]);

  const handlePaste = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      const parsed = Number(text.trim());
      if (Number.isFinite(parsed)) {
        setDisplay(formatCalcNumber(parsed));
        setHasError(false);
        setWaitingForOperand(false);
      }
    } catch {
      // Ignore clipboard permission errors.
    }
  }, []);

  // Keyboard support when Calculator window is active
  useEffect(() => {
    if (!isActiveWindow) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'c') {
        event.preventDefault();
        void handleCopy();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'v') {
        event.preventDefault();
        void handlePaste();
        return;
      }

      if (event.key >= '0' && event.key <= '9') {
        event.preventDefault();
        retroAudio.playClick();
        inputDigit(event.key);
      } else if (event.key === '.') {
        event.preventDefault();
        retroAudio.playClick();
        inputDecimal();
      } else if (event.key === '+' || event.key === '-' || event.key === '*' || event.key === '/') {
        event.preventDefault();
        retroAudio.playClick();
        handleOperator(event.key);
      } else if (event.key === 'Enter' || event.key === '=') {
        event.preventDefault();
        retroAudio.playClick();
        handleEquals();
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        retroAudio.playClick();
        handleBackspace();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        retroAudio.playClick();
        clearAll();
      } else if (event.key === 'Delete') {
        event.preventDefault();
        retroAudio.playClick();
        clearEntry();
      } else if (event.key === '%') {
        event.preventDefault();
        retroAudio.playClick();
        handleUnary('percent');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    clearAll,
    clearEntry,
    handleBackspace,
    handleCopy,
    handleEquals,
    handleOperator,
    handlePaste,
    handleUnary,
    inputDecimal,
    inputDigit,
    isActiveWindow,
  ]);

  const menus: MenuConfig[] = useMemo(
    () => [
      {
        label: 'Edit',
        items: [
          { label: 'Copy', shortcut: 'Ctrl+C', onSelect: () => void handleCopy() },
          { label: 'Paste', shortcut: 'Ctrl+V', onSelect: () => void handlePaste() },
        ],
      },
      {
        label: 'View',
        items: [
          { label: 'Standard', checked: true, onSelect: () => {} },
          { type: 'separator' },
          {
            label: 'Digit Grouping',
            checked: digitGrouping,
            onSelect: () => {
              retroAudio.playClick();
              setDigitGrouping((prev) => !prev);
            },
          },
        ],
      },
      {
        label: 'Help',
        items: [
          {
            label: 'About Calculator',
            onSelect: () => {
              retroAudio.playClick();
              setAboutOpen((prev) => !prev);
            },
          },
        ],
      },
    ],
    [digitGrouping, handleCopy, handlePaste],
  );

  const formattedDisplay = useMemo(
    () => formatDisplayWithGrouping(display, digitGrouping),
    [digitGrouping, display],
  );

  const handleDisplayContextMenu = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.shiftKey) return;
    event.preventDefault();
    event.stopPropagation();
    openMenu(event.clientX, event.clientY, [
      {
        id: 'calc-ctx-copy',
        label: 'Copy',
        shortcut: 'Ctrl+C',
        onSelect: () => void handleCopy(),
      },
      {
        id: 'calc-ctx-paste',
        label: 'Paste',
        shortcut: 'Ctrl+V',
        onSelect: () => void handlePaste(),
      },
      { type: 'separator', id: 'calc-ctx-sep' },
      {
        id: 'calc-ctx-clear',
        label: 'Clear',
        shortcut: 'Esc',
        onSelect: () => {
          retroAudio.playClick();
          clearAll();
        },
      },
    ]);
  };

  const clickAction = (fn: () => void) => () => {
    retroAudio.playClick();
    fn();
  };

  const blueBtn = 'xp-button h-[28px] px-0 font-bold text-[#003399]';
  const redBtn = 'xp-button h-[28px] px-0 font-bold text-[#C41E1E]';

  return (
    <div className="flex h-full w-full flex-col bg-[var(--xp-surface)] text-[var(--xp-ink)] select-none">
      <AppMenuBar menus={menus} />

      {aboutOpen && (
        <div className="flex items-center justify-between gap-2 border-b border-[var(--xp-bevel-shadow)] bg-[#F7F6F0] px-2.5 py-1 text-[11px]">
          <span>Windows XP Standard Calculator</span>
          <button
            type="button"
            onClick={() => setAboutOpen(false)}
            className="xp-button min-h-[20px] px-2 py-0"
          >
            OK
          </button>
        </div>
      )}

      <div className="flex flex-1 flex-col gap-2.5 p-2.5">
        {/* Recessed White Numeric Display */}
        <div
          data-xp-context="app-handled"
          onContextMenu={handleDisplayContextMenu}
          className="xp-bevel-inset tabular-nums flex h-[32px] items-center justify-end overflow-hidden bg-[#FFFFFF] px-2.5 text-right text-[16px] font-bold text-[#111318]"
          style={{ fontFamily: 'var(--font-mono)' }}
          role="status"
          aria-live="polite"
          aria-label="Calculator display"
        >
          <span className="truncate">{formattedDisplay}</span>
        </div>

        {/* Memory Indicator + Backspace / CE / C Row */}
        <div className="grid grid-cols-[38px_1fr_1fr_1fr] items-center gap-1.5">
          <div
            className="xp-bevel-inset flex h-[28px] items-center justify-center bg-[var(--xp-surface)] text-[12px] font-bold text-[#191B24]"
            aria-label={memory !== 0 ? 'Memory active' : 'Memory empty'}
          >
            {memory !== 0 ? 'M' : ''}
          </div>
          <button type="button" onClick={clickAction(handleBackspace)} className={redBtn}>
            Backspace
          </button>
          <button type="button" onClick={clickAction(clearEntry)} className={redBtn}>
            CE
          </button>
          <button type="button" onClick={clickAction(clearAll)} className={redBtn}>
            C
          </button>
        </div>

        {/* Main 4x6 Classic Keypad */}
        <div className="grid flex-1 grid-cols-[38px_1fr_1fr_1fr_1fr_1fr] gap-1.5">
          {/* Row 1 */}
          <button type="button" onClick={clickAction(() => handleMemory('MC'))} className={redBtn}>
            MC
          </button>
          <button type="button" onClick={clickAction(() => inputDigit('7'))} className={blueBtn}>
            7
          </button>
          <button type="button" onClick={clickAction(() => inputDigit('8'))} className={blueBtn}>
            8
          </button>
          <button type="button" onClick={clickAction(() => inputDigit('9'))} className={blueBtn}>
            9
          </button>
          <button type="button" onClick={clickAction(() => handleOperator('/'))} className={redBtn}>
            /
          </button>
          <button type="button" onClick={clickAction(() => handleUnary('sqrt'))} className={blueBtn}>
            sqrt
          </button>

          {/* Row 2 */}
          <button type="button" onClick={clickAction(() => handleMemory('MR'))} className={redBtn}>
            MR
          </button>
          <button type="button" onClick={clickAction(() => inputDigit('4'))} className={blueBtn}>
            4
          </button>
          <button type="button" onClick={clickAction(() => inputDigit('5'))} className={blueBtn}>
            5
          </button>
          <button type="button" onClick={clickAction(() => inputDigit('6'))} className={blueBtn}>
            6
          </button>
          <button type="button" onClick={clickAction(() => handleOperator('*'))} className={redBtn}>
            *
          </button>
          <button type="button" onClick={clickAction(() => handleUnary('percent'))} className={blueBtn}>
            %
          </button>

          {/* Row 3 */}
          <button type="button" onClick={clickAction(() => handleMemory('MS'))} className={redBtn}>
            MS
          </button>
          <button type="button" onClick={clickAction(() => inputDigit('1'))} className={blueBtn}>
            1
          </button>
          <button type="button" onClick={clickAction(() => inputDigit('2'))} className={blueBtn}>
            2
          </button>
          <button type="button" onClick={clickAction(() => inputDigit('3'))} className={blueBtn}>
            3
          </button>
          <button type="button" onClick={clickAction(() => handleOperator('-'))} className={redBtn}>
            -
          </button>
          <button type="button" onClick={clickAction(() => handleUnary('reciprocal'))} className={blueBtn}>
            1/x
          </button>

          {/* Row 4 */}
          <button type="button" onClick={clickAction(() => handleMemory('M+'))} className={redBtn}>
            M+
          </button>
          <button type="button" onClick={clickAction(() => inputDigit('0'))} className={blueBtn}>
            0
          </button>
          <button type="button" onClick={clickAction(() => handleUnary('negate'))} className={blueBtn}>
            +/-
          </button>
          <button type="button" onClick={clickAction(inputDecimal)} className={blueBtn}>
            .
          </button>
          <button type="button" onClick={clickAction(() => handleOperator('+'))} className={redBtn}>
            +
          </button>
          <button type="button" onClick={clickAction(handleEquals)} className={redBtn}>
            =
          </button>
        </div>
      </div>
    </div>
  );
}

export default CalculatorApp;
