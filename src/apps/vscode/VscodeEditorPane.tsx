import React, { useEffect, useRef } from 'react';
import { basicSetup, EditorView } from 'codemirror';
import {
  Annotation,
  Compartment,
  EditorState,
  Prec,
  type Extension,
} from '@codemirror/state';
import { keymap, type ViewUpdate } from '@codemirror/view';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { javascript } from '@codemirror/lang-javascript';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { oneDark } from '@codemirror/theme-one-dark';

export type VscodeCursorPos = {
  line: number;
  col: number;
  selectionLen: number;
};

export interface VscodeEditorPaneProps {
  filePath: string;
  content: string;
  theme: 'dark' | 'light';
  wordWrap: boolean;
  fontSize: number;
  onChange: (next: string) => void;
  onCursorChange?: (pos: VscodeCursorPos) => void;
  onSaveShortcut?: () => void;
  onRunShortcut?: () => void;
}

const externalSyncAnnotation = Annotation.define<boolean>();

const EDITOR_FONT_STACK = "'Fragment Mono', Consolas, monospace";

function getLanguageExtension(filePath: string): Extension {
  const normalized = filePath.replace(/\\/g, '/').toLowerCase();
  const fileName = normalized.slice(normalized.lastIndexOf('/') + 1);
  const dotIndex = fileName.lastIndexOf('.');
  if (dotIndex < 0) return [];
  const ext = fileName.slice(dotIndex);

  switch (ext) {
    case '.html':
    case '.htm':
    case '.svg':
      return html();
    case '.css':
      return css();
    case '.js':
    case '.mjs':
    case '.jsx':
      return javascript({ jsx: true });
    case '.ts':
    case '.tsx':
      return javascript({ typescript: true, jsx: true });
    case '.json':
      return json();
    case '.md':
      return markdown();
    default:
      return [];
  }
}

const darkPlusTheme = Prec.high(
  EditorView.theme(
    {
      '&': {
        height: '100%',
        backgroundColor: '#1E1E1E',
        color: '#D4D4D4',
        fontFamily: EDITOR_FONT_STACK,
      },
      '&.cm-focused': {
        outline: '2px solid #007ACC',
        outlineOffset: '-2px',
      },
      '.cm-scroller': {
        overflow: 'auto',
        fontFamily: EDITOR_FONT_STACK,
        lineHeight: '1.6',
      },
      '.cm-content': {
        caretColor: '#AEAFAD',
        padding: '8px 0',
      },
      '.cm-cursor, .cm-dropCursor': {
        borderLeftColor: '#AEAFAD',
      },
      '.cm-gutters': {
        backgroundColor: '#1E1E1E',
        color: '#858585',
        borderRight: '1px solid #2B2B2B',
        minWidth: '44px',
      },
      '.cm-lineNumbers .cm-gutterElement': {
        color: '#858585',
        padding: '0 10px 0 8px',
      },
      '.cm-foldGutter .cm-gutterElement': {
        color: '#858585',
        padding: '0 4px',
      },
      '.cm-activeLine': {
        backgroundColor: '#282828',
      },
      '.cm-activeLineGutter': {
        backgroundColor: '#282828',
        color: '#C6C6C6',
      },
      '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection':
        {
          backgroundColor: '#264F78',
        },
      '.cm-selectionMatch': {
        backgroundColor: 'rgba(38, 79, 120, 0.55)',
      },
      '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': {
        backgroundColor: 'rgba(0, 122, 204, 0.35)',
        outline: '1px solid #515C6A',
      },
      '.cm-panels': {
        backgroundColor: '#252526',
        color: '#CCCCCC',
        borderColor: '#2B2B2B',
      },
      '.cm-panels.cm-panels-top': {
        borderBottom: '1px solid #2B2B2B',
      },
      '.cm-panels.cm-panels-bottom': {
        borderTop: '1px solid #2B2B2B',
      },
      '.cm-searchMatch': {
        backgroundColor: 'rgba(234, 92, 0, 0.33)',
        outline: '1px solid #EA5C00',
      },
      '.cm-searchMatch.cm-searchMatch-selected': {
        backgroundColor: 'rgba(234, 92, 0, 0.6)',
      },
      '.cm-tooltip': {
        backgroundColor: '#252526',
        border: '1px solid #3C3C3C',
        color: '#CCCCCC',
      },
      '.cm-tooltip-autocomplete > ul > li[aria-selected]': {
        backgroundColor: '#04395E',
        color: '#FFFFFF',
      },
      '.cm-foldPlaceholder': {
        backgroundColor: '#2A2D2E',
        border: '1px solid #3C3C3C',
        color: '#A0A0A0',
      },
    },
    { dark: true },
  ),
);

const lightPlusTheme = Prec.high(
  EditorView.theme(
    {
      '&': {
        height: '100%',
        backgroundColor: '#FFFFFF',
        color: '#1F1F1F',
        fontFamily: EDITOR_FONT_STACK,
      },
      '&.cm-focused': {
        outline: '2px solid #005FB8',
        outlineOffset: '-2px',
      },
      '.cm-scroller': {
        overflow: 'auto',
        fontFamily: EDITOR_FONT_STACK,
        lineHeight: '1.6',
      },
      '.cm-content': {
        caretColor: '#000000',
        padding: '8px 0',
      },
      '.cm-cursor, .cm-dropCursor': {
        borderLeftColor: '#000000',
      },
      '.cm-gutters': {
        backgroundColor: '#F7F7F7',
        color: '#6A6A6A',
        borderRight: '1px solid #E5E5E5',
        minWidth: '44px',
      },
      '.cm-lineNumbers .cm-gutterElement': {
        color: '#6A6A6A',
        padding: '0 10px 0 8px',
      },
      '.cm-foldGutter .cm-gutterElement': {
        color: '#6A6A6A',
        padding: '0 4px',
      },
      '.cm-activeLine': {
        backgroundColor: '#E8F2FF',
      },
      '.cm-activeLineGutter': {
        backgroundColor: '#E8F2FF',
        color: '#1F1F1F',
      },
      '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection':
        {
          backgroundColor: '#ADD6FF',
        },
      '.cm-selectionMatch': {
        backgroundColor: 'rgba(173, 214, 255, 0.55)',
      },
      '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': {
        backgroundColor: 'rgba(0, 95, 184, 0.16)',
        outline: '1px solid #B9B9B9',
      },
      '.cm-panels': {
        backgroundColor: '#F3F3F3',
        color: '#1F1F1F',
        borderColor: '#D0D0D0',
      },
      '.cm-panels.cm-panels-top': {
        borderBottom: '1px solid #D0D0D0',
      },
      '.cm-panels.cm-panels-bottom': {
        borderTop: '1px solid #D0D0D0',
      },
      '.cm-searchMatch': {
        backgroundColor: 'rgba(234, 92, 0, 0.22)',
        outline: '1px solid #C85A00',
      },
      '.cm-searchMatch.cm-searchMatch-selected': {
        backgroundColor: 'rgba(234, 92, 0, 0.45)',
      },
      '.cm-tooltip': {
        backgroundColor: '#FFFFFF',
        border: '1px solid #D0D0D0',
        color: '#1F1F1F',
      },
      '.cm-tooltip-autocomplete > ul > li[aria-selected]': {
        backgroundColor: '#0060C0',
        color: '#FFFFFF',
      },
      '.cm-foldPlaceholder': {
        backgroundColor: '#EEEEEE',
        border: '1px solid #D0D0D0',
        color: '#616161',
      },
    },
    { dark: false },
  ),
);

function getThemeExtension(theme: 'dark' | 'light'): Extension {
  return theme === 'dark' ? [oneDark, darkPlusTheme] : lightPlusTheme;
}

function getWordWrapExtension(wordWrap: boolean): Extension {
  return wordWrap ? EditorView.lineWrapping : [];
}

function getFontSizeExtension(fontSize: number): Extension {
  const clamped = Math.max(10, Math.min(28, Math.round(fontSize)));
  return EditorView.theme({
    '&': { fontSize: `${clamped}px` },
    '.cm-scroller': { fontSize: `${clamped}px` },
  });
}

function computeCursorPos(state: EditorState): VscodeCursorPos {
  const sel = state.selection.main;
  const line = state.doc.lineAt(sel.head);
  return {
    line: line.number,
    col: sel.head - line.from + 1,
    selectionLen: Math.abs(sel.to - sel.from),
  };
}

export const VscodeEditorPane: React.FC<VscodeEditorPaneProps> = ({
  filePath,
  content,
  theme,
  wordWrap,
  fontSize,
  onChange,
  onCursorChange,
  onSaveShortcut,
  onRunShortcut,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);

  const languageCompRef = useRef<Compartment>(new Compartment());
  const themeCompRef = useRef<Compartment>(new Compartment());
  const wordWrapCompRef = useRef<Compartment>(new Compartment());
  const fontSizeCompRef = useRef<Compartment>(new Compartment());

  const onChangeRef = useRef(onChange);
  const onCursorChangeRef = useRef(onCursorChange);
  const onSaveShortcutRef = useRef(onSaveShortcut);
  const onRunShortcutRef = useRef(onRunShortcut);

  const prevFilePathRef = useRef<string>(filePath);
  const lastCursorRef = useRef<VscodeCursorPos | null>(null);

  onChangeRef.current = onChange;
  onCursorChangeRef.current = onCursorChange;
  onSaveShortcutRef.current = onSaveShortcut;
  onRunShortcutRef.current = onRunShortcut;

  const emitCursorPos = (state: EditorState, force = false) => {
    const next = computeCursorPos(state);
    const prev = lastCursorRef.current;
    if (
      force ||
      !prev ||
      prev.line !== next.line ||
      prev.col !== next.col ||
      prev.selectionLen !== next.selectionLen
    ) {
      lastCursorRef.current = next;
      onCursorChangeRef.current?.(next);
    }
  };

  const buildExtensions = (
    currentFilePath: string,
    currentTheme: 'dark' | 'light',
    currentWordWrap: boolean,
    currentFontSize: number,
  ): Extension[] => {
    const shortcutKeymap = Prec.highest(
      keymap.of([
        {
          key: 'Mod-s',
          preventDefault: true,
          run: () => {
            onSaveShortcutRef.current?.();
            return true;
          },
        },
        {
          key: 'Mod-Enter',
          preventDefault: true,
          run: () => {
            onRunShortcutRef.current?.();
            return true;
          },
        },
        {
          key: 'F5',
          preventDefault: true,
          run: () => {
            onRunShortcutRef.current?.();
            return true;
          },
        },
      ]),
    );

    const updateListener = EditorView.updateListener.of((update: ViewUpdate) => {
      if (update.docChanged) {
        const isExternal = update.transactions.some((tr) =>
          tr.annotation(externalSyncAnnotation),
        );
        if (!isExternal) {
          onChangeRef.current(update.state.doc.toString());
        }
      }
      if (update.selectionSet || update.docChanged) {
        emitCursorPos(update.state);
      }
    });

    return [
      shortcutKeymap,
      basicSetup,
      languageCompRef.current.of(getLanguageExtension(currentFilePath)),
      themeCompRef.current.of(getThemeExtension(currentTheme)),
      wordWrapCompRef.current.of(getWordWrapExtension(currentWordWrap)),
      fontSizeCompRef.current.of(getFontSizeExtension(currentFontSize)),
      updateListener,
    ];
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const initialState = EditorState.create({
      doc: content,
      extensions: buildExtensions(filePath, theme, wordWrap, fontSize),
    });

    const view = new EditorView({
      state: initialState,
      parent: host,
    });

    viewRef.current = view;
    prevFilePathRef.current = filePath;
    emitCursorPos(view.state, true);

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Mount once and drive updates via compartments and state sync effects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    if (prevFilePathRef.current !== filePath) {
      prevFilePathRef.current = filePath;
      const nextState = EditorState.create({
        doc: content,
        selection: { anchor: 0 },
        extensions: buildExtensions(filePath, theme, wordWrap, fontSize),
      });
      view.setState(nextState);
      view.scrollDOM.scrollTop = 0;
      view.scrollDOM.scrollLeft = 0;
      emitCursorPos(view.state, true);
      return;
    }

    const currentDoc = view.state.doc.toString();
    if (content !== currentDoc) {
      const prevHead = Math.min(view.state.selection.main.head, content.length);
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: content },
        selection: { anchor: prevHead },
        annotations: externalSyncAnnotation.of(true),
      });
      emitCursorPos(view.state);
    }
    // Theme, wordWrap, and fontSize have dedicated compartment effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filePath, content]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: themeCompRef.current.reconfigure(getThemeExtension(theme)),
    });
  }, [theme]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: wordWrapCompRef.current.reconfigure(getWordWrapExtension(wordWrap)),
    });
  }, [wordWrap]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: fontSizeCompRef.current.reconfigure(getFontSizeExtension(fontSize)),
    });
  }, [fontSize]);

  return (
    <div
      ref={hostRef}
      data-vscode-editor-theme={theme}
      aria-label={`Code editor for ${filePath}`}
      className="h-full w-full overflow-hidden"
      style={{
        backgroundColor: theme === 'dark' ? '#1E1E1E' : '#FFFFFF',
      }}
    />
  );
};
