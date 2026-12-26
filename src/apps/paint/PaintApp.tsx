import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { AppComponentProps } from '@/apps/registryComponents';
import { XpIcon } from '@/components/icons/XpIcons';
import { AppMenuBar } from '@/components/window/AppMenuBar';
import { retroAudio } from '@/core/audio/retroAudio';
import { useSystemStore } from '@/stores/useSystemStore';
import {
  VFS_DESKTOP_PATH,
  VFS_DOCUMENTS_PATH,
  VFS_PICTURES_PATH,
  useVfsStore,
} from '@/stores/useVfsStore';
import { useWindowStore } from '@/stores/useWindowStore';

type PaintTool =
  | 'pencil'
  | 'brush'
  | 'eraser'
  | 'fill'
  | 'line'
  | 'rectangle'
  | 'ellipse'
  | 'eyedropper';

const CANVAS_WIDTH = 640;
const CANVAS_HEIGHT = 400;
const MAX_HISTORY = 20;

const XP_PALETTE: ReadonlyArray<string> = [
  '#000000',
  '#808080',
  '#800000',
  '#808000',
  '#008000',
  '#008080',
  '#000080',
  '#800080',
  '#808040',
  '#004040',
  '#0080FF',
  '#004080',
  '#8000FF',
  '#804000',
  '#FFFFFF',
  '#C0C0C0',
  '#FF0000',
  '#FFFF00',
  '#00FF00',
  '#00FFFF',
  '#0000FF',
  '#FF00FF',
  '#FFFF80',
  '#00FF80',
  '#80FFFF',
  '#8080FF',
  '#FF0080',
  '#FF8040',
];

const STROKE_SIZES: ReadonlyArray<number> = [1, 3, 5, 8];

const TOOL_META: ReadonlyArray<{ id: PaintTool; label: string; hint: string }> = [
  { id: 'pencil', label: 'Pencil', hint: 'Draw a crisp free-form line.' },
  { id: 'brush', label: 'Brush', hint: 'Paint with a smooth round brush.' },
  { id: 'eraser', label: 'Eraser', hint: 'Erase to the secondary background color.' },
  { id: 'fill', label: 'Fill With Color', hint: 'Click an area to flood-fill with color.' },
  { id: 'line', label: 'Line', hint: 'Drag to draw a straight line.' },
  { id: 'rectangle', label: 'Rectangle', hint: 'Drag to draw a rectangle outline.' },
  { id: 'ellipse', label: 'Ellipse', hint: 'Drag to draw an ellipse outline.' },
  { id: 'eyedropper', label: 'Pick Color', hint: 'Left-click for primary color, right-click for secondary.' },
];

function hexToRgba(hex: string): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return [r, g, b, 255];
}

function rgbaToHex(r: number, g: number, b: number): string {
  const toByte = (v: number) => v.toString(16).padStart(2, '0').toUpperCase();
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillHex: string,
): boolean {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sx >= width || sy < 0 || sy >= height) return false;

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const startIdx = (sy * width + sx) * 4;
  const targetR = data[startIdx];
  const targetG = data[startIdx + 1];
  const targetB = data[startIdx + 2];
  const targetA = data[startIdx + 3];

  const [fillR, fillG, fillB, fillA] = hexToRgba(fillHex);
  if (
    targetR === fillR &&
    targetG === fillG &&
    targetB === fillB &&
    targetA === fillA
  ) {
    return false;
  }

  const visited = new Uint8Array(width * height);
  const stack: number[] = [sy * width + sx];
  visited[sy * width + sx] = 1;

  const matchesTarget = (pixelIndex: number): boolean => {
    const offset = pixelIndex * 4;
    return (
      Math.abs(data[offset] - targetR) <= 12 &&
      Math.abs(data[offset + 1] - targetG) <= 12 &&
      Math.abs(data[offset + 2] - targetB) <= 12 &&
      Math.abs(data[offset + 3] - targetA) <= 12
    );
  };

  while (stack.length > 0) {
    const current = stack.pop()!;
    const offset = current * 4;
    data[offset] = fillR;
    data[offset + 1] = fillG;
    data[offset + 2] = fillB;
    data[offset + 3] = fillA;

    const cx = current % width;
    const cy = Math.floor(current / width);

    if (cx > 0) {
      const left = current - 1;
      if (!visited[left] && matchesTarget(left)) {
        visited[left] = 1;
        stack.push(left);
      }
    }
    if (cx < width - 1) {
      const right = current + 1;
      if (!visited[right] && matchesTarget(right)) {
        visited[right] = 1;
        stack.push(right);
      }
    }
    if (cy > 0) {
      const up = current - width;
      if (!visited[up] && matchesTarget(up)) {
        visited[up] = 1;
        stack.push(up);
      }
    }
    if (cy < height - 1) {
      const down = current + width;
      if (!visited[down] && matchesTarget(down)) {
        visited[down] = 1;
        stack.push(down);
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return true;
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  tool: 'line' | 'rectangle' | 'ellipse',
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  lineWidth: number,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'miter';
  ctx.beginPath();

  if (tool === 'line') {
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
  } else if (tool === 'rectangle') {
    const rx = Math.min(x0, x1);
    const ry = Math.min(y0, y1);
    const rw = Math.abs(x1 - x0);
    const rh = Math.abs(y1 - y0);
    ctx.rect(rx, ry, rw, rh);
  } else {
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const rx = Math.max(1, Math.abs(x1 - x0) / 2);
    const ry = Math.max(1, Math.abs(y1 - y0) / 2);
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  }

  ctx.stroke();
  ctx.restore();
}

function ToolGlyph({ tool }: { tool: PaintTool }) {
  switch (tool) {
    case 'pencil':
      return (
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M11.5 2L14 4.5L5.5 13L2 14L3 10.5L11.5 2Z" fill="#E3B341" stroke="#191B24" strokeWidth="1" />
          <path d="M2 14L4 13.3L2.7 12L2 14Z" fill="#191B24" />
        </svg>
      );
    case 'brush':
      return (
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M11 2L14 5L8 11L5 8L11 2Z" fill="#2A7CE5" stroke="#191B24" strokeWidth="1" />
          <path d="M5 8C3.2 8.5 2.5 10.2 2 13C4.8 12.8 6.8 12.2 8 11L5 8Z" fill="#191B24" />
        </svg>
      );
    case 'eraser':
      return (
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M7 3L13 9L9 13H4L2 11L7 3Z" fill="#F4A8B8" stroke="#191B24" strokeWidth="1" />
          <path d="M4.5 7L9 11.5" stroke="#191B24" strokeWidth="1" />
        </svg>
      );
    case 'fill':
      return (
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M7 2L12 7L7 12L2 7L7 2Z" fill="#D4D0C8" stroke="#191B24" strokeWidth="1" />
          <path d="M12.5 8.5C13.8 10 14 11.2 14 12C14 13.1 13.1 14 12 14C10.9 14 10 13.1 10 12C10 11.2 10.7 10 12.5 8.5Z" fill="#0054E3" />
        </svg>
      );
    case 'line':
      return (
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <line x1="2.5" y1="13.5" x2="13.5" y2="2.5" stroke="#191B24" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'rectangle':
      return (
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <rect x="2.5" y="3.5" width="11" height="9" fill="none" stroke="#191B24" strokeWidth="1.5" />
        </svg>
      );
    case 'ellipse':
      return (
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <ellipse cx="8" cy="8" rx="5.5" ry="4" fill="none" stroke="#191B24" strokeWidth="1.5" />
        </svg>
      );
    case 'eyedropper':
      return (
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M11 2L14 5L12 7L9 4L11 2Z" fill="#191B24" />
          <path d="M9.5 4.5L11.5 6.5L5.5 12.5L2.5 13.5L3.5 10.5L9.5 4.5Z" fill="#FFFFFF" stroke="#191B24" strokeWidth="1" />
        </svg>
      );
  }
}

export function PaintApp({ window: win }: AppComponentProps) {
  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const historyIndexRef = useRef<number>(-1);
  const isDrawingRef = useRef<boolean>(false);
  const startPointRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastPointRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const activeColorRef = useRef<string>('#000000');
  const sourceRawDataUrlRef = useRef<`data:image/${string}` | null>(null);

  const [tool, setTool] = useState<PaintTool>('brush');
  const [strokeSize, setStrokeSize] = useState<number>(3);
  const [primaryColor, setPrimaryColor] = useState<string>('#000000');
  const [secondaryColor, setSecondaryColor] = useState<string>('#FFFFFF');
  const [cursorCoords, setCursorCoords] = useState<{ x: number; y: number } | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('Ready to draw.');
  const [canUndo, setCanUndo] = useState<boolean>(false);
  const [canRedo, setCanRedo] = useState<boolean>(false);
  const [currentFileName, setCurrentFileName] = useState<string>('untitled.png');

  const [saveDialogOpen, setSaveDialogOpen] = useState<boolean>(false);
  const [saveFolder, setSaveFolder] = useState<string>(VFS_DESKTOP_PATH);
  const [saveName, setSaveName] = useState<string>('MyDrawing.png');
  const [aboutOpen, setAboutOpen] = useState<boolean>(false);

  const activeWindowId = useWindowStore((s) => s.activeWindowId);
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const updateWindowTitle = useWindowStore((s) => s.updateWindowTitle);
  const createFile = useVfsStore((s) => s.createFile);
  const getNode = useVfsStore((s) => s.getNode);
  const setWallpaper = useSystemStore((s) => s.setWallpaper);

  const syncHistoryFlags = useCallback(() => {
    setCanUndo(historyIndexRef.current > 0);
    setCanRedo(historyIndexRef.current < historyRef.current.length - 1);
  }, []);

  const pushSnapshot = useCallback(() => {
    const canvas = mainCanvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;

    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const trimmed = historyRef.current.slice(0, historyIndexRef.current + 1);
    trimmed.push(snap);
    if (trimmed.length > MAX_HISTORY) {
      trimmed.shift();
    }
    historyRef.current = trimmed;
    historyIndexRef.current = trimmed.length - 1;
    syncHistoryFlags();
  }, [syncHistoryFlags]);

  const fillCanvasWhite = useCallback((resetHistory: boolean) => {
    const canvas = mainCanvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (resetHistory) {
      const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
      historyRef.current = [snap];
      historyIndexRef.current = 0;
      syncHistoryFlags();
    } else {
      pushSnapshot();
    }
  }, [pushSnapshot, syncHistoryFlags]);

  useEffect(() => {
    fillCanvasWhite(true);

    const filePath = win.params?.filePath;
    if (!filePath) {
      sourceRawDataUrlRef.current = null;
      updateWindowTitle(win.id, 'untitled - Paint');
      return;
    }

    const node = getNode(filePath);
    if (!node || !node.content || !node.content.startsWith('data:image/')) {
      sourceRawDataUrlRef.current = null;
      return;
    }

    sourceRawDataUrlRef.current = node.content as `data:image/${string}`;

    const img = new Image();
    img.onload = () => {
      const canvas = mainCanvasRef.current;
      const ctx = canvas?.getContext('2d', { willReadFrequently: true });
      if (!canvas || !ctx) return;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const scale = Math.min(canvas.width / img.width, canvas.height / img.height, 1);
      const drawW = Math.round(img.width * scale);
      const drawH = Math.round(img.height * scale);
      const dx = Math.round((canvas.width - drawW) / 2);
      const dy = Math.round((canvas.height - drawH) / 2);
      ctx.drawImage(img, dx, dy, drawW, drawH);

      const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
      historyRef.current = [snap];
      historyIndexRef.current = 0;
      syncHistoryFlags();
      setCurrentFileName(node.name);
      setSaveName(node.name);
      updateWindowTitle(win.id, `${node.name} - Paint`);
      setStatusMessage(`Loaded ${node.path}`);
    };
    img.src = node.content;
  }, [fillCanvasWhite, getNode, syncHistoryFlags, updateWindowTitle, win.id, win.params?.filePath]);

  const handleUndo = useCallback(() => {
    if (historyIndexRef.current <= 0) return;
    const canvas = mainCanvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;

    historyIndexRef.current -= 1;
    ctx.putImageData(historyRef.current[historyIndexRef.current], 0, 0);
    syncHistoryFlags();
    setStatusMessage('Undid last action.');
  }, [syncHistoryFlags]);

  const handleRedo = useCallback(() => {
    if (historyIndexRef.current >= historyRef.current.length - 1) return;
    const canvas = mainCanvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;

    historyIndexRef.current += 1;
    ctx.putImageData(historyRef.current[historyIndexRef.current], 0, 0);
    syncHistoryFlags();
    setStatusMessage('Redid action.');
  }, [syncHistoryFlags]);

  const handleNewCanvas = useCallback(() => {
    fillCanvasWhite(true);
    sourceRawDataUrlRef.current = null;
    setCurrentFileName('untitled.png');
    updateWindowTitle(win.id, 'untitled - Paint');
    setStatusMessage('Created blank canvas.');
  }, [fillCanvasWhite, updateWindowTitle, win.id]);

  const handleSaveToVfs = useCallback(
    (folder: string, rawName: string) => {
      const canvas = mainCanvasRef.current;
      if (!canvas) return;
      const cleaned = rawName.trim() || 'Drawing.png';
      const finalName = cleaned.toLowerCase().endsWith('.png') ? cleaned : `${cleaned}.png`;
      const dataUrl = canvas.toDataURL('image/png');
      const saved = createFile(folder, finalName, dataUrl, 'image/png');
      setCurrentFileName(saved.name);
      setSaveName(saved.name);
      updateWindowTitle(win.id, `${saved.name} - Paint`);
      setStatusMessage(`Saved to ${saved.path}`);
      retroAudio.playClick();
    },
    [createFile, updateWindowTitle, win.id],
  );

  const handleQuickSaveDesktop = useCallback(() => {
    const baseName = currentFileName === 'untitled.png' ? 'Paint_Sketch.png' : currentFileName;
    handleSaveToVfs(VFS_DESKTOP_PATH, baseName);
  }, [currentFileName, handleSaveToVfs]);

  useEffect(() => {
    if (activeWindowId !== win.id) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleNewCanvas();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleQuickSaveDesktop();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeWindowId, handleNewCanvas, handleQuickSaveDesktop, handleRedo, handleUndo, win.id]);

  const getCanvasPoint = (e: ReactPointerEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const canvas = mainCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: Math.max(0, Math.min(canvas.width - 1, Math.round((e.clientX - rect.left) * scaleX))),
      y: Math.max(0, Math.min(canvas.height - 1, Math.round((e.clientY - rect.top) * scaleY))),
    };
  };

  const clearPreview = () => {
    const preview = previewCanvasRef.current;
    const pctx = preview?.getContext('2d');
    if (preview && pctx) {
      pctx.clearRect(0, 0, preview.width, preview.height);
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.button !== 2) return;
    e.preventDefault();

    const canvas = mainCanvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;

    const pt = getCanvasPoint(e);
    setCursorCoords(pt);

    const isSecondary = e.button === 2;
    const chosenColor = isSecondary ? secondaryColor : primaryColor;

    if (tool === 'eyedropper') {
      const pixel = ctx.getImageData(pt.x, pt.y, 1, 1).data;
      const sampled = rgbaToHex(pixel[0], pixel[1], pixel[2]);
      if (isSecondary) {
        setSecondaryColor(sampled);
      } else {
        setPrimaryColor(sampled);
      }
      setStatusMessage(`Picked color ${sampled}`);
      retroAudio.playClick();
      return;
    }

    if (tool === 'fill') {
      const changed = floodFillCanvas(ctx, pt.x, pt.y, chosenColor);
      if (changed) {
        pushSnapshot();
        setStatusMessage(`Filled region with ${chosenColor}`);
      }
      return;
    }

    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    startPointRef.current = pt;
    lastPointRef.current = pt;
    activeColorRef.current = tool === 'eraser' ? secondaryColor : chosenColor;

    if (tool === 'pencil' || tool === 'brush' || tool === 'eraser') {
      ctx.save();
      ctx.strokeStyle = activeColorRef.current;
      ctx.fillStyle = activeColorRef.current;
      const width =
        tool === 'pencil' ? Math.max(1, Math.min(strokeSize, 3)) : tool === 'eraser' ? strokeSize * 2 + 4 : strokeSize;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(0.5, width / 2), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    setCursorCoords(pt);

    if (!isDrawingRef.current) return;

    const canvas = mainCanvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;

    if (tool === 'pencil' || tool === 'brush' || tool === 'eraser') {
      ctx.save();
      ctx.strokeStyle = activeColorRef.current;
      const width =
        tool === 'pencil' ? Math.max(1, Math.min(strokeSize, 3)) : tool === 'eraser' ? strokeSize * 2 + 4 : strokeSize;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      ctx.restore();
      lastPointRef.current = pt;
      return;
    }

    if (tool === 'line' || tool === 'rectangle' || tool === 'ellipse') {
      const preview = previewCanvasRef.current;
      const pctx = preview?.getContext('2d');
      if (!preview || !pctx) return;
      pctx.clearRect(0, 0, preview.width, preview.height);
      drawShape(
        pctx,
        tool,
        startPointRef.current.x,
        startPointRef.current.y,
        pt.x,
        pt.y,
        activeColorRef.current,
        strokeSize,
      );
      lastPointRef.current = pt;
    }
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;

    const canvas = mainCanvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    if (!canvas || !ctx) return;

    const pt = getCanvasPoint(e);
    if (tool === 'line' || tool === 'rectangle' || tool === 'ellipse') {
      clearPreview();
      drawShape(
        ctx,
        tool,
        startPointRef.current.x,
        startPointRef.current.y,
        pt.x,
        pt.y,
        activeColorRef.current,
        strokeSize,
      );
    }

    pushSnapshot();
  };

  const handleExportPng = () => {
    const canvas = mainCanvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = currentFileName.toLowerCase().endsWith('.png')
      ? currentFileName
      : `${currentFileName}.png`;
    link.click();
    setStatusMessage(`Exported ${link.download}`);
    retroAudio.playClick();
  };

  const handleSetWallpaper = () => {
    // If an image was opened from VFS and not edited on the 640x400 canvas,
    // apply the untouched raw original image so zero quality is lost.
    if (historyIndexRef.current === 0 && sourceRawDataUrlRef.current) {
      setWallpaper(sourceRawDataUrlRef.current, { name: currentFileName });
      setStatusMessage(`Applied raw original ${currentFileName} as desktop wallpaper.`);
      retroAudio.playClick();
      return;
    }

    const canvas = mainCanvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png') as `data:image/${string}`;
    setWallpaper(dataUrl, {
      name: currentFileName,
      width: canvas.width,
      height: canvas.height,
    });
    setStatusMessage('Applied drawing as desktop wallpaper.');
    retroAudio.playClick();
  };

  const handleFlipHorizontal = () => {
    const canvas = mainCanvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;

    const temp = document.createElement('canvas');
    temp.width = canvas.width;
    temp.height = canvas.height;
    const tctx = temp.getContext('2d');
    if (!tctx) return;
    tctx.drawImage(canvas, 0, 0);

    ctx.save();
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(temp, 0, 0);
    ctx.restore();
    pushSnapshot();
    setStatusMessage('Flipped image horizontally.');
  };

  const handleInvertColors = () => {
    const canvas = mainCanvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;

    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = 255 - d[i];
      d[i + 1] = 255 - d[i + 1];
      d[i + 2] = 255 - d[i + 2];
    }
    ctx.putImageData(img, 0, 0);
    pushSnapshot();
    setStatusMessage('Inverted canvas colors.');
  };

  const activeToolMeta = TOOL_META.find((t) => t.id === tool) ?? TOOL_META[0];

  return (
    <div className="relative flex h-full flex-col bg-[var(--xp-surface)] text-[var(--xp-ink)]">
      <AppMenuBar
        menus={[
          {
            label: 'File',
            items: [
              {
                label: 'New',
                shortcut: 'Ctrl+N',
                onSelect: handleNewCanvas,
              },
              {
                label: 'Save to Desktop',
                shortcut: 'Ctrl+S',
                onSelect: handleQuickSaveDesktop,
              },
              {
                label: 'Save As...',
                onSelect: () => setSaveDialogOpen(true),
              },
              {
                label: 'Export PNG',
                onSelect: handleExportPng,
              },
              { type: 'separator' },
              {
                label: 'Set as Desktop Wallpaper',
                onSelect: handleSetWallpaper,
              },
              { type: 'separator' },
              {
                label: 'Exit',
                onSelect: () => closeWindow(win.id),
              },
            ],
          },
          {
            label: 'Edit',
            items: [
              { label: 'Undo', shortcut: 'Ctrl+Z', disabled: !canUndo, onSelect: handleUndo },
              { label: 'Redo', shortcut: 'Ctrl+Y', disabled: !canRedo, onSelect: handleRedo },
              { type: 'separator' },
              {
                label: 'Clear Canvas',
                onSelect: () => {
                  fillCanvasWhite(false);
                  setStatusMessage('Cleared canvas.');
                },
              },
            ],
          },
          {
            label: 'Image',
            items: [
              { label: 'Flip Horizontal', onSelect: handleFlipHorizontal },
              { label: 'Invert Colors', onSelect: handleInvertColors },
            ],
          },
          {
            label: 'Help',
            items: [{ label: 'About Paint', onSelect: () => setAboutOpen(true) }],
          },
        ]}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Classic 2-Column Tool Box */}
        <aside
          aria-label="Paint Tools"
          className="flex w-[64px] shrink-0 flex-col items-center gap-2 border-r border-[var(--xp-bevel-shadow)] bg-[var(--xp-surface)] p-1.5"
        >
          <div className="grid grid-cols-2 gap-1">
            {TOOL_META.map((item) => {
              const active = tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={item.label}
                  aria-pressed={active}
                  title={item.label}
                  onClick={() => {
                    setTool(item.id);
                    setStatusMessage(item.hint);
                  }}
                  className={[
                    'flex h-[26px] w-[26px] items-center justify-center p-0',
                    active
                      ? 'xp-bevel-inset bg-[var(--xp-surface-bright)]'
                      : 'xp-bevel-outset bg-[var(--xp-surface)] hover:bg-[var(--xp-surface-bright)]',
                  ].join(' ')}
                >
                  <ToolGlyph tool={item.id} />
                </button>
              );
            })}
          </div>

          <div
            aria-label="Stroke Width"
            className="xp-bevel-inset mt-1 flex w-full flex-col gap-1 bg-[var(--xp-surface-low)] p-1"
          >
            {STROKE_SIZES.map((size) => {
              const active = strokeSize === size;
              return (
                <button
                  key={size}
                  type="button"
                  aria-label={`Stroke width ${size} pixels`}
                  aria-pressed={active}
                  onClick={() => setStrokeSize(size)}
                  className={[
                    'flex h-4 w-full items-center justify-center px-1',
                    active ? 'bg-[var(--xp-selection-bg)]' : 'bg-transparent hover:bg-[var(--xp-surface-high)]',
                  ].join(' ')}
                >
                  <span
                    className="block w-full rounded-full"
                    style={{
                      height: `${size}px`,
                      backgroundColor: active ? '#FFFFFF' : '#191B24',
                    }}
                  />
                </button>
              );
            })}
          </div>
        </aside>

        {/* Scrollable Workspace & Canvas */}
        <div className="xp-scrollbar xp-bevel-inset flex min-h-0 flex-1 items-start justify-start overflow-auto bg-[#808080] p-3">
          <div
            className="relative shrink-0 bg-white shadow-[2px_2px_0_#404040]"
            style={{ width: CANVAS_WIDTH, height: CANVAS_HEIGHT }}
          >
            <canvas
              ref={mainCanvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              data-xp-context="app-handled"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={() => setCursorCoords(null)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              className="block cursor-crosshair touch-none"
            />
            <canvas
              ref={previewCanvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
            />
          </div>
        </div>
      </div>

      {/* Bottom 28-Color XP Swatch Bar */}
      <div className="flex items-center gap-2 border-t border-[var(--xp-bevel-shadow)] bg-[var(--xp-surface)] px-2 py-1.5">
        <div
          className="xp-bevel-inset relative h-[32px] w-[32px] shrink-0 bg-[var(--xp-surface-low)]"
          title="Primary (top-left) and Secondary (bottom-right) colors"
        >
          <span
            aria-label={`Secondary color ${secondaryColor}`}
            className="absolute right-1 bottom-1 h-4 w-4 border border-[#716F64]"
            style={{ backgroundColor: secondaryColor }}
          />
          <span
            aria-label={`Primary color ${primaryColor}`}
            className="absolute top-1 left-1 h-4 w-4 border border-[#FFFFFF] outline outline-1 outline-[#716F64]"
            style={{ backgroundColor: primaryColor }}
          />
        </div>

        <div
          role="group"
          aria-label="Color Palette"
          className="grid grid-cols-14 gap-[2px]"
        >
          {XP_PALETTE.map((hex) => (
            <button
              key={hex}
              type="button"
              data-xp-context="app-handled"
              aria-label={`Color ${hex}`}
              title={`Left click: Primary ${hex} | Right click: Secondary`}
              onClick={() => setPrimaryColor(hex)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setSecondaryColor(hex);
              }}
              className="xp-bevel-inset h-[15px] w-[16px] p-0"
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          <button type="button" className="xp-button" onClick={handleQuickSaveDesktop}>
            Save to Desktop
          </button>
          <button type="button" className="xp-button" onClick={handleSetWallpaper}>
            Set Wallpaper
          </button>
        </div>
      </div>

      {/* Status Bar */}
      <div className="xp-statusbar justify-between">
        <span className="xp-statusbar-pane flex-1 truncate">{statusMessage || activeToolMeta.hint}</span>
        <span className="xp-statusbar-pane w-[92px] text-center tabular-nums">
          {cursorCoords ? `${cursorCoords.x}, ${cursorCoords.y} px` : ''}
        </span>
        <span className="xp-statusbar-pane w-[86px] text-center tabular-nums">
          {CANVAS_WIDTH} x {CANVAS_HEIGHT}
        </span>
      </div>

      {/* Save As Dialog */}
      {saveDialogOpen && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/25 p-4">
          <div className="xp-window w-[320px]">
            <div className="xp-titlebar">
              <span className="xp-titlebar-title">Save As</span>
            </div>
            <form
              className="space-y-3 bg-[var(--xp-surface)] p-3 text-[12px]"
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveToVfs(saveFolder, saveName);
                setSaveDialogOpen(false);
              }}
            >
              <label className="block space-y-1">
                <span className="font-bold">Save in folder:</span>
                <select
                  value={saveFolder}
                  onChange={(e) => setSaveFolder(e.target.value)}
                  className="xp-select w-full"
                >
                  <option value={VFS_DESKTOP_PATH}>Desktop ({VFS_DESKTOP_PATH})</option>
                  <option value={VFS_PICTURES_PATH}>Pictures ({VFS_PICTURES_PATH})</option>
                  <option value={VFS_DOCUMENTS_PATH}>My Documents ({VFS_DOCUMENTS_PATH})</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-bold">File name:</span>
                <input
                  type="text"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  className="xp-input w-full"
                  autoFocus
                />
              </label>

              <div className="flex justify-end gap-2 pt-1">
                <button type="submit" className="xp-button xp-button--primary">
                  Save
                </button>
                <button
                  type="button"
                  className="xp-button"
                  onClick={() => setSaveDialogOpen(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* About Paint Dialog */}
      {aboutOpen && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/25 p-4">
          <div className="xp-window w-[300px]">
            <div className="xp-titlebar">
              <span className="xp-titlebar-title">About Paint</span>
            </div>
            <div className="space-y-3 bg-[var(--xp-surface)] p-4 text-[12px]">
              <div className="flex items-center gap-3">
                <XpIcon name="paint" size={32} />
                <div>
                  <p className="m-0 font-bold">Microsoft Paint (Portfolio Edition)</p>
                  <p className="m-0 text-[var(--xp-ink-muted)]">Version 5.1 Canvas Engine</p>
                </div>
              </div>
              <p className="m-0 text-[var(--xp-ink-muted)]">
                Draw on a 640x400 bitmap canvas, save PNGs into the virtual file system, or apply your artwork directly as the desktop wallpaper.
              </p>
              <div className="flex justify-end">
                <button
                  type="button"
                  className="xp-button xp-button--primary min-w-[70px]"
                  onClick={() => setAboutOpen(false)}
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
