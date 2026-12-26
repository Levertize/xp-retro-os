import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as ContextMenu from '@radix-ui/react-context-menu';
import { DesktopWallpaper } from '@/components/desktop/BlissWallpaper';
import { XpIcon } from '@/components/icons/XpIcons';
import { retroAudio } from '@/core/audio/retroAudio';
import { PORTFOLIO } from '@/data/portfolio';
import { useDesktopStore, type DesktopIconPos } from '@/stores/useDesktopStore';
import { useSystemStore } from '@/stores/useSystemStore';
import {
  joinVfsPath,
  normalizeVfsPath,
  useVfsStore,
  VFS_DESKTOP_PATH,
} from '@/stores/useVfsStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type { AppId, DesktopIconItem, VfsNode, WindowParams } from '@/types/os';

interface MarqueeRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface IconDragState {
  draggedIds: string[];
  dx: number;
  dy: number;
  dropTargetId: string | null;
}

const IMAGE_EXT_REGEX = /\.(png|jpe?g|bmp|gif|webp|avif|svg)$/i;
const DRAG_THRESHOLD_PX = 5;

const GRID_MARGIN = 16;
const ICON_WIDTH = 96;
const ICON_HEIGHT = 86;
const CELL_WIDTH = 108;
const CELL_HEIGHT = 98;
const TASKBAR_FALLBACK_HEIGHT = 30;

function isImageNode(node: VfsNode): boolean {
  return Boolean(node.mimeType?.startsWith('image/') || IMAGE_EXT_REGEX.test(node.name));
}

function getUniqueDesktopName(
  baseName: string,
  extension: string,
  nodes: Record<string, VfsNode>,
): string {
  const firstCandidate = `${baseName}${extension}`;
  if (!nodes[joinVfsPath(VFS_DESKTOP_PATH, firstCandidate)]) {
    return firstCandidate;
  }

  let index = 2;
  while (index < 1000) {
    const candidate = `${baseName} (${index})${extension}`;
    if (!nodes[joinVfsPath(VFS_DESKTOP_PATH, candidate)]) {
      return candidate;
    }
    index += 1;
  }

  return `${baseName} (${Date.now()})${extension}`;
}

function mapVfsNodeToDesktopIcon(node: VfsNode): DesktopIconItem {
  if (node.type === 'folder') {
    return {
      id: node.id,
      label: node.name,
      icon: node.icon ?? 'folder',
      appId: 'explorer',
      vfsPath: node.path,
      params: { folderPath: node.path },
    };
  }

  if (isImageNode(node)) {
    return {
      id: node.id,
      label: node.name,
      icon: node.icon ?? 'image-file',
      appId: 'paint',
      vfsPath: node.path,
      params: { filePath: node.path },
    };
  }

  return {
    id: node.id,
    label: node.name,
    icon: node.icon ?? 'txt-file',
    appId: 'notepad',
    vfsPath: node.path,
    params: { filePath: node.path },
  };
}

function hasHostFiles(dataTransfer: DataTransfer | null): boolean {
  if (!dataTransfer) return false;
  return Array.from(dataTransfer.types).includes('Files');
}

function cellKey(col: number, row: number): string {
  return `${col},${row}`;
}

function cellToPos(col: number, row: number): DesktopIconPos {
  return {
    x: GRID_MARGIN + col * CELL_WIDTH,
    y: GRID_MARGIN + row * CELL_HEIGHT,
  };
}

function posToNearestCell(
  x: number,
  y: number,
  maxCols: number,
  maxRows: number,
): { col: number; row: number } {
  const col = Math.max(0, Math.min(maxCols - 1, Math.round((x - GRID_MARGIN) / CELL_WIDTH)));
  const row = Math.max(0, Math.min(maxRows - 1, Math.round((y - GRID_MARGIN) / CELL_HEIGHT)));
  return { col, row };
}

function findNearestFreeCell(
  targetCol: number,
  targetRow: number,
  maxCols: number,
  maxRows: number,
  occupied: Set<string>,
): { col: number; row: number } {
  if (!occupied.has(cellKey(targetCol, targetRow))) {
    return { col: targetCol, row: targetRow };
  }

  let best: { col: number; row: number; dist: number } | null = null;
  for (let col = 0; col < maxCols; col += 1) {
    for (let row = 0; row < maxRows; row += 1) {
      if (occupied.has(cellKey(col, row))) continue;
      const dist = Math.hypot(col - targetCol, row - targetRow);
      if (!best || dist < best.dist) {
        best = { col, row, dist };
      }
    }
  }

  return best ? { col: best.col, row: best.row } : { col: targetCol, row: targetRow };
}

function clampIconPos(x: number, y: number, containerW: number, containerH: number): DesktopIconPos {
  const maxX = Math.max(GRID_MARGIN, containerW - ICON_WIDTH - GRID_MARGIN);
  const maxY = Math.max(GRID_MARGIN, containerH - ICON_HEIGHT - GRID_MARGIN);
  return {
    x: Math.round(Math.max(GRID_MARGIN, Math.min(maxX, x))),
    y: Math.round(Math.max(GRID_MARGIN, Math.min(maxY, y))),
  };
}

export function DesktopCanvas(): React.ReactElement {
  const wallpaper = useSystemStore((s) => s.wallpaper);
  const wallpaperPosition = useSystemStore((s) => s.wallpaperPosition);
  const setStartMenuOpen = useSystemStore((s) => s.setStartMenuOpen);

  const nodes = useVfsStore((s) => s.nodes);
  const createFile = useVfsStore((s) => s.createFile);
  const createFolder = useVfsStore((s) => s.createFolder);
  const deleteNode = useVfsStore((s) => s.deleteNode);
  const importHostFiles = useVfsStore((s) => s.importHostFiles);

  const selectedIconIds = useDesktopStore((s) => s.selectedIconIds);
  const iconPositions = useDesktopStore((s) => s.iconPositions);
  const alignToGrid = useDesktopStore((s) => s.alignToGrid);
  const selectIcon = useDesktopStore((s) => s.selectIcon);
  const clearSelection = useDesktopStore((s) => s.clearSelection);
  const setSelection = useDesktopStore((s) => s.setSelection);
  const setIconPositions = useDesktopStore((s) => s.setIconPositions);
  const resetIconPositions = useDesktopStore((s) => s.resetIconPositions);
  const toggleAlignToGrid = useDesktopStore((s) => s.toggleAlignToGrid);

  const openApp = useWindowStore((s) => s.openApp);

  const [marquee, setMarquee] = useState<MarqueeRect | null>(null);
  const [iconDrag, setIconDrag] = useState<IconDragState | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isFileDragOver, setIsFileDragOver] = useState(false);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight - TASKBAR_FALLBACK_HEIGHT : 870,
  }));

  const desktopRef = useRef<HTMLDivElement | null>(null);
  const iconElementsRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const refreshTimerRef = useRef<number | null>(null);
  const dragCounterRef = useRef(0);
  const suppressNextClickRef = useRef(false);

  useEffect(() => {
    const updateSize = () => {
      const rect = desktopRef.current?.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        setViewportSize({ w: rect.width, h: rect.height });
      } else {
        setViewportSize({
          w: window.innerWidth,
          h: Math.max(200, window.innerHeight - TASKBAR_FALLBACK_HEIGHT),
        });
      }
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const gridDimensions = useMemo(() => {
    const maxCols = Math.max(2, Math.floor((viewportSize.w - GRID_MARGIN * 2) / CELL_WIDTH));
    const maxRows = Math.max(2, Math.floor((viewportSize.h - GRID_MARGIN * 2) / CELL_HEIGHT));
    return { maxCols, maxRows };
  }, [viewportSize]);

  const desktopIcons = useMemo<DesktopIconItem[]>(() => {
    const representedVfsPaths = new Set<string>();
    const combined: DesktopIconItem[] = [];

    for (const item of PORTFOLIO.defaultDesktopIcons) {
      if (item.vfsPath) {
        const normalized = normalizeVfsPath(item.vfsPath);
        representedVfsPaths.add(normalized);
        if (!nodes[normalized]) {
          continue;
        }
      }
      combined.push(item);
    }

    const liveDesktopNodes = Object.values(nodes)
      .filter((node) => {
        if (node.parentPath !== VFS_DESKTOP_PATH) return false;
        return !representedVfsPaths.has(normalizeVfsPath(node.path));
      })
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

    for (const node of liveDesktopNodes) {
      combined.push(mapVfsNodeToDesktopIcon(node));
    }

    return combined;
  }, [nodes]);

  // Compute deterministic resolved positions for all icons (persisted overrides + auto-assigned grid defaults)
  const resolvedPositions = useMemo<Record<string, DesktopIconPos>>(() => {
    const { maxCols, maxRows } = gridDimensions;
    const occupied = new Set<string>();
    const result: Record<string, DesktopIconPos> = {};

    // First reserve cells for persisted custom positions
    for (const item of desktopIcons) {
      const saved = iconPositions[item.id];
      if (saved) {
        const clamped = clampIconPos(saved.x, saved.y, viewportSize.w, viewportSize.h);
        result[item.id] = clamped;
        const cell = posToNearestCell(clamped.x, clamped.y, maxCols, maxRows);
        occupied.add(cellKey(cell.col, cell.row));
      }
    }

    // Place remaining icons into their default gridCol/gridRow or next free column-first cell
    let cursorCol = 0;
    let cursorRow = 0;

    const takeNextFreeCell = (): { col: number; row: number } => {
      while (cursorCol < maxCols + 20) {
        const key = cellKey(cursorCol, cursorRow);
        const col = cursorCol;
        const row = cursorRow;
        cursorRow += 1;
        if (cursorRow >= maxRows) {
          cursorRow = 0;
          cursorCol += 1;
        }
        if (!occupied.has(key)) {
          occupied.add(key);
          return { col, row };
        }
      }
      return { col: 0, row: 0 };
    };

    for (const item of desktopIcons) {
      if (result[item.id]) continue;

      if (
        typeof item.gridCol === 'number' &&
        typeof item.gridRow === 'number' &&
        item.gridRow < maxRows &&
        item.gridCol < maxCols &&
        !occupied.has(cellKey(item.gridCol, item.gridRow))
      ) {
        occupied.add(cellKey(item.gridCol, item.gridRow));
        result[item.id] = cellToPos(item.gridCol, item.gridRow);
      } else {
        const free = takeNextFreeCell();
        result[item.id] = clampIconPos(
          cellToPos(free.col, free.row).x,
          cellToPos(free.col, free.row).y,
          viewportSize.w,
          viewportSize.h,
        );
      }
    }

    return result;
  }, [desktopIcons, gridDimensions, iconPositions, viewportSize]);

  const registerIconRef = useCallback(
    (id: string) => (el: HTMLButtonElement | null) => {
      if (el) {
        iconElementsRef.current.set(id, el);
      } else {
        iconElementsRef.current.delete(id);
      }
    },
    [],
  );

  const launchDesktopItem = useCallback(
    (item: DesktopIconItem) => {
      retroAudio.playClick();
      setStartMenuOpen(false);

      if (item.appId) {
        openApp(item.appId, item.params);
        return;
      }

      if (item.vfsPath) {
        const node = useVfsStore.getState().getNode(item.vfsPath);
        if (!node) return;

        let targetApp: AppId = 'notepad';
        let targetParams: WindowParams = { filePath: node.path };

        if (node.type === 'folder') {
          targetApp = 'explorer';
          targetParams = { folderPath: node.path };
        } else if (isImageNode(node)) {
          targetApp = 'paint';
          targetParams = { filePath: node.path };
        }

        openApp(targetApp, targetParams);
      }
    },
    [openApp, setStartMenuOpen],
  );

  // Global Alt+R shortcut to open the Run dialog without intercepting browser Ctrl+R / Cmd+R
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        event.key.toLowerCase() === 'r'
      ) {
        event.preventDefault();
        retroAudio.playClick();
        setStartMenuOpen(false);
        openApp('run');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openApp, setStartMenuOpen]);

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current !== null) {
        window.clearTimeout(refreshTimerRef.current);
      }
    };
  }, []);

  const handleDesktopPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;

      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-desktop-icon="true"]')) {
        return;
      }

      setStartMenuOpen(false);

      const additive = event.ctrlKey || event.metaKey || event.shiftKey;
      const baseSelection = additive ? useDesktopStore.getState().selectedIconIds : [];
      if (!additive) {
        clearSelection();
      }

      const originX = event.clientX;
      const originY = event.clientY;
      let dragging = false;

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const dx = moveEvent.clientX - originX;
        const dy = moveEvent.clientY - originY;

        if (!dragging && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) {
          return;
        }

        dragging = true;
        const left = Math.min(originX, moveEvent.clientX);
        const top = Math.min(originY, moveEvent.clientY);
        const width = Math.abs(dx);
        const height = Math.abs(dy);
        const right = left + width;
        const bottom = top + height;

        setMarquee({ left, top, width, height });

        const intersectingIds: string[] = [];
        iconElementsRef.current.forEach((buttonEl, iconId) => {
          const rect = buttonEl.getBoundingClientRect();
          const intersects =
            rect.left < right &&
            rect.right > left &&
            rect.top < bottom &&
            rect.bottom > top;
          if (intersects) {
            intersectingIds.push(iconId);
          }
        });

        setSelection(additive ? [...baseSelection, ...intersectingIds] : intersectingIds);
      };

      const finishDrag = () => {
        setMarquee(null);
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', finishDrag);
        window.removeEventListener('pointercancel', finishDrag);
      };

      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', finishDrag);
      window.addEventListener('pointercancel', finishDrag);
    },
    [clearSelection, setSelection, setStartMenuOpen],
  );

  // Real OS-style dragging of single or multiple desktop icons anywhere on the desktop
  const handleIconPointerDown = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>, item: DesktopIconItem) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      setStartMenuOpen(false);

      const additive = event.ctrlKey || event.metaKey || event.shiftKey;
      const currentSelected = useDesktopStore.getState().selectedIconIds;
      const alreadySelected = currentSelected.includes(item.id);

      let draggedIds: string[];
      if (additive) {
        draggedIds = alreadySelected ? currentSelected : [...currentSelected, item.id];
      } else if (alreadySelected && currentSelected.length > 1) {
        draggedIds = currentSelected;
      } else {
        selectIcon(item.id, false);
        draggedIds = [item.id];
      }

      const originX = event.clientX;
      const originY = event.clientY;
      const startPositions = new Map<string, DesktopIconPos>();
      for (const id of draggedIds) {
        const pos = resolvedPositions[id];
        if (pos) startPositions.set(id, pos);
      }

      const iconById = new Map(desktopIcons.map((icon) => [icon.id, icon]));
      const hasDraggableVfsFiles = draggedIds.some((id) => Boolean(iconById.get(id)?.vfsPath));

      let active = false;
      let latestDx = 0;
      let latestDy = 0;
      let latestDropTargetId: string | null = null;

      const findDropTarget = (clientX: number, clientY: number): string | null => {
        if (!hasDraggableVfsFiles) return null;
        const recycleEl = iconElementsRef.current.get('icon-recycle-bin');
        if (recycleEl && !draggedIds.includes('icon-recycle-bin')) {
          const rect = recycleEl.getBoundingClientRect();
          if (
            clientX >= rect.left &&
            clientX <= rect.right &&
            clientY >= rect.top &&
            clientY <= rect.bottom
          ) {
            return 'icon-recycle-bin';
          }
        }
        return null;
      };

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const dx = moveEvent.clientX - originX;
        const dy = moveEvent.clientY - originY;

        if (!active && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) {
          return;
        }

        active = true;
        latestDx = dx;
        latestDy = dy;
        latestDropTargetId = findDropTarget(moveEvent.clientX, moveEvent.clientY);

        setIconDrag({
          draggedIds,
          dx,
          dy,
          dropTargetId: latestDropTargetId,
        });
      };

      const finishDrag = () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', finishDrag);
        window.removeEventListener('pointercancel', finishDrag);
        setIconDrag(null);

        if (!active) return;

        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 0);

        // Drop VFS files into Recycle Bin if hovered over Recycle Bin
        if (latestDropTargetId === 'icon-recycle-bin') {
          let movedAny = false;
          for (const id of draggedIds) {
            const draggedIcon = iconById.get(id);
            if (draggedIcon?.vfsPath) {
              deleteNode(draggedIcon.vfsPath);
              movedAny = true;
            }
          }
          if (movedAny) {
            retroAudio.playClick();
            clearSelection();
            return;
          }
        }

        const containerRect = desktopRef.current?.getBoundingClientRect();
        const containerW = containerRect?.width || viewportSize.w;
        const containerH = containerRect?.height || viewportSize.h;
        const maxCols = Math.max(2, Math.floor((containerW - GRID_MARGIN * 2) / CELL_WIDTH));
        const maxRows = Math.max(2, Math.floor((containerH - GRID_MARGIN * 2) / CELL_HEIGHT));
        const shouldAlign = useDesktopStore.getState().alignToGrid;

        const updates: Record<string, DesktopIconPos> = {};

        if (shouldAlign) {
          const occupied = new Set<string>();
          for (const icon of desktopIcons) {
            if (draggedIds.includes(icon.id)) continue;
            const pos = resolvedPositions[icon.id];
            if (!pos) continue;
            const cell = posToNearestCell(pos.x, pos.y, maxCols, maxRows);
            occupied.add(cellKey(cell.col, cell.row));
          }

          for (const id of draggedIds) {
            const start = startPositions.get(id);
            if (!start) continue;
            const rawClamped = clampIconPos(
              start.x + latestDx,
              start.y + latestDy,
              containerW,
              containerH,
            );
            const desired = posToNearestCell(rawClamped.x, rawClamped.y, maxCols, maxRows);
            const free = findNearestFreeCell(desired.col, desired.row, maxCols, maxRows, occupied);
            occupied.add(cellKey(free.col, free.row));
            updates[id] = clampIconPos(
              cellToPos(free.col, free.row).x,
              cellToPos(free.col, free.row).y,
              containerW,
              containerH,
            );
          }
        } else {
          for (const id of draggedIds) {
            const start = startPositions.get(id);
            if (!start) continue;
            updates[id] = clampIconPos(
              start.x + latestDx,
              start.y + latestDy,
              containerW,
              containerH,
            );
          }
        }

        if (Object.keys(updates).length > 0) {
          setIconPositions(updates);
          setSelection(draggedIds);
        }
      };

      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', finishDrag);
      window.addEventListener('pointercancel', finishDrag);
    },
    [
      clearSelection,
      deleteNode,
      desktopIcons,
      resolvedPositions,
      selectIcon,
      setIconPositions,
      setSelection,
      setStartMenuOpen,
      viewportSize,
    ],
  );

  const handleDragEnter = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (!hasHostFiles(event.dataTransfer)) return;
    event.preventDefault();
    dragCounterRef.current += 1;
    setIsFileDragOver(true);
  }, []);

  const handleDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (!hasHostFiles(event.dataTransfer)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  }, []);

  const handleDragLeave = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (!hasHostFiles(event.dataTransfer)) return;
    event.preventDefault();
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) {
      setIsFileDragOver(false);
    }
  }, []);

  const handleDrop = useCallback(
    async (event: React.DragEvent<HTMLDivElement>) => {
      if (!hasHostFiles(event.dataTransfer)) return;
      event.preventDefault();
      dragCounterRef.current = 0;
      setIsFileDragOver(false);

      const files = event.dataTransfer.files;
      if (!files || files.length === 0) return;

      const imported = await importHostFiles(files, VFS_DESKTOP_PATH);
      if (imported.length > 0) {
        retroAudio.playClick();
        setSelection(imported.map((node) => node.id));
      } else {
        retroAudio.playError();
      }
    },
    [importHostFiles, setSelection],
  );

  const handleIconClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>, itemId: string) => {
      event.stopPropagation();
      if (suppressNextClickRef.current) return;
      setStartMenuOpen(false);
      const additive = event.ctrlKey || event.metaKey || event.shiftKey;
      selectIcon(itemId, additive);
    },
    [selectIcon, setStartMenuOpen],
  );

  const handleIconKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>, item: DesktopIconItem) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        launchDesktopItem(item);
      }
    },
    [launchDesktopItem],
  );

  const handleRefreshDesktop = useCallback(() => {
    retroAudio.playClick();
    clearSelection();
    setIsRefreshing(true);
    if (refreshTimerRef.current !== null) {
      window.clearTimeout(refreshTimerRef.current);
    }
    refreshTimerRef.current = window.setTimeout(() => {
      setIsRefreshing(false);
      refreshTimerRef.current = null;
    }, 90);
  }, [clearSelection]);

  const handleAutoArrangeIcons = useCallback(() => {
    retroAudio.playClick();
    resetIconPositions();
  }, [resetIconPositions]);

  const handleToggleAlignToGrid = useCallback(() => {
    retroAudio.playClick();
    toggleAlignToGrid();
  }, [toggleAlignToGrid]);

  const handleNewTextDocument = useCallback(() => {
    retroAudio.playClick();
    const currentNodes = useVfsStore.getState().nodes;
    const uniqueName = getUniqueDesktopName('New Text Document', '.txt', currentNodes);
    const created = createFile(VFS_DESKTOP_PATH, uniqueName, '', 'text/plain');
    selectIcon(created.id, false);
  }, [createFile, selectIcon]);

  const handleNewFolder = useCallback(() => {
    retroAudio.playClick();
    const currentNodes = useVfsStore.getState().nodes;
    const uniqueName = getUniqueDesktopName('New Folder', '', currentNodes);
    const created = createFolder(VFS_DESKTOP_PATH, uniqueName);
    selectIcon(created.id, false);
  }, [createFolder, selectIcon]);

  const handleOpenDisplayProperties = useCallback(() => {
    retroAudio.playClick();
    openApp('display-properties');
  }, [openApp]);

  const handleOpenCommandPrompt = useCallback(() => {
    retroAudio.playClick();
    openApp('cmd');
  }, [openApp]);

  const handleContextMenuOpenChange = useCallback(
    (open: boolean) => {
      if (open) {
        setStartMenuOpen(false);
      }
    },
    [setStartMenuOpen],
  );

  return (
    <ContextMenu.Root onOpenChange={handleContextMenuOpenChange}>
      <ContextMenu.Trigger asChild>
        <div
          ref={desktopRef}
          className="fixed inset-0 overflow-hidden select-none"
          style={{ bottom: 'var(--xp-taskbar-height)', zIndex: 'var(--z-wallpaper)' }}
          onPointerDown={handleDesktopPointerDown}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          aria-label="Windows XP Desktop"
        >
          <DesktopWallpaper wallpaper={wallpaper} position={wallpaperPosition} />

          <div
            role="grid"
            aria-label="Desktop icons"
            className="relative h-full w-full"
            style={{
              zIndex: 'var(--z-desktop-icons)',
              opacity: isRefreshing ? 0.35 : 1,
              transition: 'opacity 75ms linear',
            }}
          >
            {desktopIcons.map((item) => {
              const isSelected = selectedIconIds.includes(item.id);
              const isDragged = iconDrag?.draggedIds.includes(item.id) ?? false;
              const isDropTarget = iconDrag?.dropTargetId === item.id;
              const pos = resolvedPositions[item.id] ?? { x: GRID_MARGIN, y: GRID_MARGIN };

              return (
                <button
                  key={item.id}
                  ref={registerIconRef(item.id)}
                  type="button"
                  data-desktop-icon="true"
                  aria-pressed={isSelected}
                  onPointerDown={(event) => handleIconPointerDown(event, item)}
                  onClick={(event) => handleIconClick(event, item.id)}
                  onDoubleClick={() => {
                    if (!suppressNextClickRef.current) {
                      launchDesktopItem(item);
                    }
                  }}
                  onKeyDown={(event) => handleIconKeyDown(event, item)}
                  className={`xp-desktop-icon absolute cursor-pointer rounded-[2px] focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-1 ${
                    isSelected || isDropTarget ? 'xp-desktop-icon--selected' : ''
                  }`}
                  style={{
                    left: `${pos.x}px`,
                    top: `${pos.y}px`,
                    width: `${ICON_WIDTH}px`,
                    minHeight: `${ICON_HEIGHT}px`,
                    transform:
                      isDragged && iconDrag
                        ? `translate3d(${iconDrag.dx}px, ${iconDrag.dy}px, 0)`
                        : undefined,
                    opacity: isDragged ? 0.8 : 1,
                    zIndex: isDragged ? 20 : isSelected ? 2 : 1,
                    cursor: isDragged ? 'grabbing' : 'pointer',
                    touchAction: 'none',
                  }}
                >
                  <span
                    className="inline-flex h-9 w-9 items-center justify-center"
                    style={{
                      filter:
                        isSelected || isDropTarget
                          ? 'drop-shadow(0 1px 1px rgba(0, 0, 0, 0.55))'
                          : 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.5))',
                    }}
                  >
                    <XpIcon name={item.icon} size={32} />
                  </span>
                  <span
                    className="xp-desktop-icon-label line-clamp-2 max-w-[90px]"
                    style={{ wordBreak: 'normal', overflowWrap: 'break-word' }}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          {marquee && (
            <div
              className="xp-marquee"
              style={{
                left: `${marquee.left}px`,
                top: `${marquee.top}px`,
                width: `${marquee.width}px`,
                height: `${marquee.height}px`,
              }}
              aria-hidden="true"
            />
          )}

          {isFileDragOver && (
            <div
              className="pointer-events-none fixed inset-4 flex items-center justify-center border-2 border-dashed border-[#0054E3] bg-[#0054E3]/15"
              style={{
                bottom: 'calc(var(--xp-taskbar-height) + 16px)',
                zIndex: 'var(--z-marquee)',
              }}
              aria-live="polite"
            >
              <div className="xp-bevel-outset flex items-center gap-3 rounded-[4px] bg-[#ECE9D8] px-5 py-3 text-[#191B24] shadow-[2px_4px_12px_rgba(0,0,0,0.35)]">
                <XpIcon name="folder-open" size={32} />
                <div>
                  <div className="text-[13px] font-bold">
                    Drop files to copy to Desktop
                  </div>
                  <div className="text-[11px] text-[#434655]">
                    Supports .txt, .md, .json, .png, .jpg, .webp, and .gif
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </ContextMenu.Trigger>

      <ContextMenu.Portal>
        <ContextMenu.Content
          className="xp-menu-popup"
          style={{ zIndex: 'var(--z-context-menu)' }}
        >
          <ContextMenu.Item
            className="xp-menu-item cursor-pointer"
            onSelect={handleAutoArrangeIcons}
          >
            <span>Auto Arrange Icons</span>
          </ContextMenu.Item>

          <ContextMenu.Item
            className="xp-menu-item cursor-pointer justify-between"
            onSelect={handleToggleAlignToGrid}
          >
            <span>Align to Grid</span>
            <span className="ml-4 font-bold">{alignToGrid ? '✓' : ''}</span>
          </ContextMenu.Item>

          <ContextMenu.Item
            className="xp-menu-item cursor-pointer"
            onSelect={handleRefreshDesktop}
          >
            <span>Refresh</span>
          </ContextMenu.Item>

          <ContextMenu.Separator className="xp-menu-separator" />

          <ContextMenu.Item
            className="xp-menu-item cursor-pointer"
            onSelect={handleNewTextDocument}
          >
            <span>New Text Document</span>
          </ContextMenu.Item>

          <ContextMenu.Item
            className="xp-menu-item cursor-pointer"
            onSelect={handleNewFolder}
          >
            <span>New Folder</span>
          </ContextMenu.Item>

          <ContextMenu.Separator className="xp-menu-separator" />

          <ContextMenu.Item
            className="xp-menu-item cursor-pointer"
            onSelect={handleOpenDisplayProperties}
          >
            <span>Display Properties</span>
          </ContextMenu.Item>

          <ContextMenu.Item
            className="xp-menu-item cursor-pointer"
            onSelect={handleOpenCommandPrompt}
          >
            <span>Open Command Prompt</span>
          </ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}

export default DesktopCanvas;
