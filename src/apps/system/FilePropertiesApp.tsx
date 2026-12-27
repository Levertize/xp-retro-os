import React, { useEffect, useMemo, useState } from 'react';
import type { AppComponentProps } from '@/apps/registryComponents';
import { XpIcon } from '@/components/icons/XpIcons';
import { retroAudio } from '@/core/audio/retroAudio';
import {
  getDefaultProgramInfo,
  getFileTypeDescription,
} from '@/core/vfs/fileAssociations';
import { useSystemStore } from '@/stores/useSystemStore';
import {
  normalizeVfsPath,
  useVfsStore,
  VFS_RECYCLE_PATH,
  VFS_ROOT_PATH,
} from '@/stores/useVfsStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type { IconKey, VfsNode } from '@/types/os';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(2)} KB (${bytes.toLocaleString()} bytes)`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB (${bytes.toLocaleString()} bytes)`;
}

function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDosLocation(parentPath: string | null): string {
  if (!parentPath) return 'My Computer';
  if (parentPath === VFS_ROOT_PATH) return 'C:\\';
  return parentPath.replace(/\//g, '\\');
}

function describeType(node: VfsNode): string {
  return getFileTypeDescription(node.name, node.mimeType, node.type, node.path);
}

export function FilePropertiesApp({ window: win }: AppComponentProps): React.ReactElement {
  const rawTargetPath =
    typeof win.params?.targetPath === 'string' && win.params.targetPath.trim().length > 0
      ? normalizeVfsPath(win.params.targetPath)
      : null;

  const defaultImageApp = useSystemStore((s) => s.defaultImageApp);
  const defaultTextApp = useSystemStore((s) => s.defaultTextApp);
  const nodes = useVfsStore((s) => s.nodes);
  const renameNode = useVfsStore((s) => s.renameNode);
  const updateNodeAttributes = useVfsStore((s) => s.updateNodeAttributes);
  const getFolderStats = useVfsStore((s) => s.getFolderStats);
  const restoreFromRecycleBin = useVfsStore((s) => s.restoreFromRecycleBin);
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const updateWindowTitle = useWindowStore((s) => s.updateWindowTitle);

  const [trackedPath, setTrackedPath] = useState<string | null>(rawTargetPath);

  useEffect(() => {
    setTrackedPath(rawTargetPath);
  }, [rawTargetPath]);

  const node = trackedPath ? nodes[trackedPath] ?? null : null;
  const isProtectedRoot =
    node !== null && (node.path === VFS_ROOT_PATH || node.path === VFS_RECYCLE_PATH);

  const [draftName, setDraftName] = useState<string>(node?.name ?? '');
  const [draftReadOnly, setDraftReadOnly] = useState<boolean>(Boolean(node?.readOnly));
  const [draftHidden, setDraftHidden] = useState<boolean>(Boolean(node?.hidden));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!node) return;
    setDraftName(node.name);
    setDraftReadOnly(Boolean(node.readOnly));
    setDraftHidden(Boolean(node.hidden));
    setErrorMsg(null);
    updateWindowTitle(win.id, `${node.name} Properties`);
  }, [node, updateWindowTitle, win.id]);

  const folderStats = useMemo(() => {
    if (!node || node.type !== 'folder') return null;
    return getFolderStats(node.path);
  }, [getFolderStats, node, nodes]);

  const opensWithInfo = useMemo(() => {
    if (!node || node.type !== 'file') return null;
    return getDefaultProgramInfo(node, { defaultImageApp, defaultTextApp });
  }, [defaultImageApp, defaultTextApp, node]);

  const hasChanges = Boolean(
    node &&
      (draftName.trim() !== node.name ||
        draftReadOnly !== Boolean(node.readOnly) ||
        draftHidden !== Boolean(node.hidden)),
  );

  const applyChanges = (): boolean => {
    if (!node) return true;
    setErrorMsg(null);
    setStatusMsg(null);

    let activePath = node.path;
    const trimmedName = draftName.trim();

    if (!isProtectedRoot && !node.readOnly && trimmedName && trimmedName !== node.name) {
      const renamed = renameNode(node.path, trimmedName);
      if (!renamed) {
        retroAudio.playError();
        setErrorMsg(`Cannot rename to "${trimmedName}". Name may already exist.`);
        return false;
      }
      activePath = renamed.path;
      setTrackedPath(renamed.path);
    }

    if (!isProtectedRoot) {
      updateNodeAttributes(activePath, {
        readOnly: draftReadOnly,
        hidden: draftHidden,
      });
    }

    retroAudio.playClick();
    setStatusMsg('Properties updated.');
    return true;
  };

  const handleOk = () => {
    if (hasChanges && !applyChanges()) {
      return;
    }
    retroAudio.playClick();
    closeWindow(win.id);
  };

  const handleRestore = () => {
    if (!node || node.parentPath !== VFS_RECYCLE_PATH) return;
    retroAudio.playClick();
    restoreFromRecycleBin(node.path);
    closeWindow(win.id);
  };

  const fallbackLabel =
    typeof win.params?.titleOverride === 'string'
      ? win.params.titleOverride
      : 'Desktop Shortcut';

  return (
    <div className="flex h-full w-full flex-col justify-between bg-[var(--xp-surface)] p-3 text-[var(--xp-ink)]">
      <div className="flex min-h-0 flex-1 flex-col">
        <div role="tablist" aria-label="Properties Tabs" className="xp-tabs">
          <button
            type="button"
            role="tab"
            aria-selected={true}
            className="xp-tab xp-tab--active"
          >
            General
          </button>
        </div>

        <div role="tabpanel" className="xp-tabpanel xp-scrollbar flex-1 space-y-3 overflow-y-auto text-[12px]">
          {node ? (
            <>
              {/* Header Icon + Name Input */}
              <div className="flex items-center gap-3 border-b border-[var(--xp-surface-dim)] pb-3">
                <XpIcon
                  name={(node.icon ?? (node.type === 'folder' ? 'folder' : 'txt-file')) as IconKey}
                  size={32}
                  className="shrink-0"
                />
                <input
                  type="text"
                  aria-label="Item name"
                  value={draftName}
                  disabled={isProtectedRoot || Boolean(node.readOnly)}
                  onChange={(e) => {
                    setDraftName(e.target.value);
                    setErrorMsg(null);
                  }}
                  className="xp-input flex-1"
                />
              </div>

              {/* Details Table */}
              <dl className="m-0 grid grid-cols-[96px_1fr] gap-y-1.5 border-b border-[var(--xp-surface-dim)] pb-3">
                <dt className="text-[var(--xp-ink-muted)]">
                  {node.type === 'file' ? 'Type of file:' : 'Type:'}
                </dt>
                <dd className="m-0">{describeType(node)}</dd>

                {opensWithInfo && (
                  <>
                    <dt className="text-[var(--xp-ink-muted)]">Opens with:</dt>
                    <dd className="m-0 flex items-center gap-1.5">
                      <XpIcon name={opensWithInfo.icon} size={15} className="shrink-0" />
                      <span className="truncate">{opensWithInfo.label}</span>
                    </dd>
                  </>
                )}

                <dt className="text-[var(--xp-ink-muted)]">Location:</dt>
                <dd className="m-0 break-all font-mono text-[11px]">
                  {formatDosLocation(node.parentPath)}
                </dd>

                {node.inRecycleBin && node.originalParentPath && (
                  <>
                    <dt className="text-[var(--xp-ink-muted)]">Origin:</dt>
                    <dd className="m-0 break-all font-mono text-[11px]">
                      {formatDosLocation(node.originalParentPath)}
                    </dd>
                  </>
                )}

                <dt className="text-[var(--xp-ink-muted)]">Size:</dt>
                <dd className="m-0 tabular-nums">
                  {node.type === 'folder' && folderStats
                    ? `${formatBytes(folderStats.totalBytes)}`
                    : formatBytes(node.size)}
                </dd>

                {node.type === 'folder' && folderStats && (
                  <>
                    <dt className="text-[var(--xp-ink-muted)]">Contains:</dt>
                    <dd className="m-0 tabular-nums">
                      {folderStats.fileCount} {folderStats.fileCount === 1 ? 'File' : 'Files'},{' '}
                      {folderStats.folderCount}{' '}
                      {folderStats.folderCount === 1 ? 'Folder' : 'Folders'}
                    </dd>
                  </>
                )}
              </dl>

              {/* Timestamps */}
              <dl className="m-0 grid grid-cols-[88px_1fr] gap-y-1.5 border-b border-[var(--xp-surface-dim)] pb-3">
                <dt className="text-[var(--xp-ink-muted)]">Created:</dt>
                <dd className="m-0 tabular-nums text-[11px]">{formatDateTime(node.createdAt)}</dd>
                <dt className="text-[var(--xp-ink-muted)]">Modified:</dt>
                <dd className="m-0 tabular-nums text-[11px]">{formatDateTime(node.updatedAt)}</dd>
              </dl>

              {/* Attributes */}
              <div className="flex items-center gap-4">
                <span className="w-[80px] text-[var(--xp-ink-muted)]">Attributes:</span>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    disabled={isProtectedRoot}
                    checked={draftReadOnly}
                    onChange={(e) => setDraftReadOnly(e.target.checked)}
                  />
                  <span>Read-only</span>
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    disabled={isProtectedRoot}
                    checked={draftHidden}
                    onChange={(e) => setDraftHidden(e.target.checked)}
                  />
                  <span>Hidden</span>
                </label>
              </div>

              {node.parentPath === VFS_RECYCLE_PATH && (
                <div className="pt-1">
                  <button type="button" onClick={handleRestore} className="xp-button">
                    <XpIcon name="restore-os" size={15} />
                    <span>Restore to Original Folder</span>
                  </button>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="border border-[#B85446] bg-[#FFF4F2] px-2 py-1 text-[11px] text-[#7A180D]"
                >
                  {errorMsg}
                </div>
              )}

              {statusMsg && !errorMsg && (
                <div className="text-[11px] font-bold text-[#2A7B1C]">{statusMsg}</div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-3 border-b border-[var(--xp-surface-dim)] pb-3">
                <XpIcon name="properties" size={32} />
                <div>
                  <div className="font-bold">{fallbackLabel}</div>
                  <div className="text-[11px] text-[var(--xp-ink-muted)]">
                    Built-in Windows XP System Shortcut
                  </div>
                </div>
              </div>
              <dl className="m-0 grid grid-cols-[92px_1fr] gap-y-1.5">
                <dt className="text-[var(--xp-ink-muted)]">Type:</dt>
                <dd className="m-0">Application Shortcut</dd>
                <dt className="text-[var(--xp-ink-muted)]">Location:</dt>
                <dd className="m-0">Desktop</dd>
                <dt className="text-[var(--xp-ink-muted)]">Storage:</dt>
                <dd className="m-0">Portfolio OS Registry</dd>
              </dl>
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
          onClick={applyChanges}
          className="xp-button min-w-[74px]"
        >
          Apply
        </button>
      </footer>
    </div>
  );
}

export default FilePropertiesApp;
