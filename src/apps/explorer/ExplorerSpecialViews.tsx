import React, { useMemo, useState } from 'react';
import { XpIcon } from '@/components/icons/XpIcons';
import { retroAudio } from '@/core/audio/retroAudio';
import { getFileTypeDescription } from '@/core/vfs/fileAssociations';
import { useSystemStore } from '@/stores/useSystemStore';
import {
  VFS_DESKTOP_PATH,
  VFS_DOCUMENTS_PATH,
  VFS_DOWNLOADS_PATH,
  VFS_MUSIC_PATH,
  VFS_PICTURES_PATH,
  VFS_PROJECTS_PATH,
  VFS_RECYCLE_PATH,
  VFS_ROOT_PATH,
  VFS_VIDEOS_PATH,
  VFS_WORKSPACE_PATH,
} from '@/stores/useVfsStore';
import type { AppId, IconKey, VfsNode, WindowParams } from '@/types/os';

export const VIRTUAL_HOME_PATH = 'virtual://home';
export const VIRTUAL_GALLERY_PATH = 'virtual://gallery';
export const VIRTUAL_THIS_PC_PATH = 'virtual://this-pc';
export const VIRTUAL_NETWORK_PATH = 'virtual://network';

export interface QuickAccessEntry {
  label: string;
  path: string;
  icon: IconKey;
}

export const PINNED_QUICK_ACCESS: ReadonlyArray<QuickAccessEntry> = [
  { label: 'Desktop', path: VFS_DESKTOP_PATH, icon: 'desktop-folder' },
  { label: 'Downloads', path: VFS_DOWNLOADS_PATH, icon: 'downloads' },
  { label: 'Documents', path: VFS_DOCUMENTS_PATH, icon: 'documents-folder' },
  { label: 'Pictures', path: VFS_PICTURES_PATH, icon: 'pictures-folder' },
  { label: 'Music', path: VFS_MUSIC_PATH, icon: 'music' },
  { label: 'Videos', path: VFS_VIDEOS_PATH, icon: 'videos' },
  { label: 'Projects', path: VFS_PROJECTS_PATH, icon: 'folder' },
  { label: 'Workspace', path: VFS_WORKSPACE_PATH, icon: 'folder' },
];

const VIRTUAL_DRIVE_QUOTA_GB = 40.0;
const BASE_OS_FOOTPRINT_GB = 1.84;
const GALLERY_IMAGE_EXT_REGEX = /\.(png|jpe?g|webp|gif|bmp|avif|ico)$/i;

function formatBytesShort(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatFolderDisplayPath(parentPath: string | null): string {
  if (!parentPath || parentPath === VFS_ROOT_PATH) return 'C:\\';
  return parentPath.replace(/\//g, '\\');
}

function isRenderableImageNode(node: VfsNode): boolean {
  if (node.type !== 'file') return false;
  if (node.inRecycleBin || node.parentPath === VFS_RECYCLE_PATH) return false;
  if (!node.content) return false;
  if (/\.svg$/i.test(node.name) || node.mimeType === 'image/svg+xml') return false;
  const looksLikeImg = Boolean(
    node.mimeType?.startsWith('image/') ||
      GALLERY_IMAGE_EXT_REGEX.test(node.name) ||
      node.content.startsWith('data:image/'),
  );
  if (!looksLikeImg) return false;
  return (
    node.content.startsWith('data:image/') ||
    node.content.startsWith('blob:') ||
    node.content.startsWith('http://') ||
    node.content.startsWith('https://') ||
    node.content.startsWith('/') ||
    node.content.startsWith('./')
  );
}

function SectionChevron({ expanded }: { expanded: boolean }): React.ReactElement {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 10 10"
      aria-hidden="true"
      className="shrink-0 text-[#215DC6]"
    >
      {expanded ? (
        <path d="M1.5 3L5 6.8L8.5 3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M3 1.5L6.8 5L3 8.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

interface SectionHeaderProps {
  title: string;
  count: number;
  expanded: boolean;
  onToggle: () => void;
}

function ExplorerSectionHeader({
  title,
  count,
  expanded,
  onToggle,
}: SectionHeaderProps): React.ReactElement {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      className="mb-2 flex w-full cursor-pointer items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-[#316AC5]"
    >
      <SectionChevron expanded={expanded} />
      <span className="shrink-0 text-[12px] font-bold text-[#003399]">
        {title} ({count})
      </span>
      <span
        aria-hidden="true"
        className="h-px flex-1"
        style={{
          background: 'linear-gradient(90deg, #9EB8E2 0%, #E3EAF4 85%, transparent 100%)',
        }}
      />
    </button>
  );
}

/* ============================================================================
 * 1. THIS PC VIEW (virtual://this-pc)
 * ============================================================================ */

interface ThisPcViewProps {
  nodes: Record<string, VfsNode>;
  onNavigate: (path: string) => void;
  onOpenProperties: (targetPath: string) => void;
}

export function ThisPcView({
  nodes,
  onNavigate,
  onOpenProperties,
}: ThisPcViewProps): React.ReactElement {
  const [foldersExpanded, setFoldersExpanded] = useState(true);
  const [drivesExpanded, setDrivesExpanded] = useState(true);
  const [selectedDrive, setSelectedDrive] = useState(false);

  const folderCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of PINNED_QUICK_ACCESS) {
      map[item.path] = 0;
    }
    for (const node of Object.values(nodes)) {
      if (node.parentPath && map[node.parentPath] !== undefined) {
        map[node.parentPath] += 1;
      }
    }
    return map;
  }, [nodes]);

  const driveStats = useMemo(() => {
    let fileCount = 0;
    let folderCount = 0;
    let vfsBytes = 0;

    for (const node of Object.values(nodes)) {
      if (node.path === VFS_ROOT_PATH) continue;
      if (node.type === 'folder') {
        folderCount += 1;
      } else {
        fileCount += 1;
        vfsBytes += node.size;
      }
    }

    const vfsGb = vfsBytes / (1024 * 1024 * 1024);
    const usedGb = Math.min(VIRTUAL_DRIVE_QUOTA_GB - 0.1, BASE_OS_FOOTPRINT_GB + vfsGb);
    const freeGb = Math.max(0.1, VIRTUAL_DRIVE_QUOTA_GB - usedGb);
    const usedPercent = Math.min(96, Math.max(4, (usedGb / VIRTUAL_DRIVE_QUOTA_GB) * 100));

    return {
      fileCount,
      folderCount,
      vfsBytes,
      usedGb,
      freeGb,
      usedPercent,
    };
  }, [nodes]);

  return (
    <div
      className="flex flex-col gap-5"
      onClick={() => setSelectedDrive(false)}
    >
      {/* Folders Section */}
      <section aria-label="This PC Folders">
        <ExplorerSectionHeader
          title="Folders"
          count={PINNED_QUICK_ACCESS.length}
          expanded={foldersExpanded}
          onToggle={() => setFoldersExpanded((prev) => !prev)}
        />
        {foldersExpanded && (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-2">
            {PINNED_QUICK_ACCESS.map((entry) => {
              const count = folderCounts[entry.path] ?? 0;
              return (
                <button
                  key={entry.path}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    retroAudio.playClick();
                    onNavigate(entry.path);
                  }}
                  className="flex cursor-pointer items-center gap-2.5 rounded-[3px] border border-transparent bg-[#FAFBFC] px-2.5 py-2 text-left transition-colors hover:border-[#A4C4EB] hover:bg-[#EBF3FD] focus-visible:outline-2 focus-visible:outline-[#316AC5]"
                >
                  <XpIcon name={entry.icon} size={32} className="shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-bold text-[#191B24]">
                      {entry.label}
                    </div>
                    <div className="truncate text-[11px] tabular-nums text-[#5B6070]">
                      {count} {count === 1 ? 'item' : 'items'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Devices and drives Section */}
      <section aria-label="Devices and drives">
        <ExplorerSectionHeader
          title="Devices and drives"
          count={1}
          expanded={drivesExpanded}
          onToggle={() => setDrivesExpanded((prev) => !prev)}
        />
        {drivesExpanded && (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(276px,1fr))] gap-3">
            <button
              type="button"
              aria-pressed={selectedDrive}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedDrive(true);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                retroAudio.playClick();
                onNavigate(VFS_ROOT_PATH);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  retroAudio.playClick();
                  onNavigate(VFS_ROOT_PATH);
                } else if (e.altKey && e.key === 'Enter') {
                  e.preventDefault();
                  onOpenProperties(VFS_ROOT_PATH);
                }
              }}
              className={`flex cursor-pointer items-center gap-3 rounded-[3px] border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#316AC5] ${
                selectedDrive
                  ? 'border-[#316AC5] bg-[#E3EDF8]'
                  : 'border-[#D5DDE8] bg-[#FAFBFC] hover:border-[#9CC0EA] hover:bg-[#EBF3FD]'
              }`}
            >
              <XpIcon name="hard-drive" size={40} className="shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[12px] font-bold text-[#191B24]">
                    Local Disk (C:)
                  </span>
                  <span className="shrink-0 rounded-[2px] border border-[#C6CEDB] bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#434655]">
                    NTFS
                  </span>
                </div>

                {/* Live Used/Free Storage Bar */}
                <div
                  className="mt-1.5 h-[11px] w-full overflow-hidden rounded-[1px] border border-[#96A4B8] bg-[#ECE9D8]"
                  role="progressbar"
                  aria-label="Local Disk (C:) storage used"
                  aria-valuenow={Math.round(driveStats.usedPercent)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full"
                    style={{
                      width: `${driveStats.usedPercent.toFixed(1)}%`,
                      background: 'linear-gradient(180deg, #5BA8FF 0%, #267AE6 55%, #1A5BBF 100%)',
                    }}
                  />
                </div>

                <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 text-[11px] tabular-nums text-[#434655]">
                  <span>
                    {driveStats.freeGb.toFixed(1)} GB free of {VIRTUAL_DRIVE_QUOTA_GB.toFixed(1)} GB
                  </span>
                  <span className="text-[10px] text-[#5B6070]">
                    VFS: {formatBytesShort(driveStats.vfsBytes)}
                  </span>
                </div>

                <div className="mt-0.5 text-[10px] tabular-nums text-[#5B6070]">
                  {driveStats.fileCount} files, {driveStats.folderCount} folders (double-click to open)
                </div>
              </div>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

/* ============================================================================
 * 2. HOME VIEW (virtual://home)
 * ============================================================================ */

interface HomeViewProps {
  nodes: Record<string, VfsNode>;
  onNavigate: (path: string) => void;
  onOpenNode: (node: VfsNode) => void;
}

export function HomeView({
  nodes,
  onNavigate,
  onOpenNode,
}: HomeViewProps): React.ReactElement {
  const [quickExpanded, setQuickExpanded] = useState(true);
  const [recentExpanded, setRecentExpanded] = useState(true);
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);

  const folderCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of PINNED_QUICK_ACCESS) {
      map[item.path] = 0;
    }
    for (const node of Object.values(nodes)) {
      if (node.parentPath && map[node.parentPath] !== undefined) {
        map[node.parentPath] += 1;
      }
    }
    return map;
  }, [nodes]);

  const featuredFiles = useMemo<VfsNode[]>(() => {
    const allFiles = Object.values(nodes).filter(
      (node) =>
        node.type === 'file' &&
        !node.inRecycleBin &&
        node.parentPath !== VFS_RECYCLE_PATH,
    );

    const priorityPaths = new Set([
      'C:/Desktop/README_CV.txt',
      'C:/My Documents/CV_Resume.rtf',
      'C:/Downloads/Iqbal_Portfolio_Notes.txt',
      'C:/Music/Fuwa_Fuwa_Time.mp3',
      'C:/Videos/K-ON!/ill-sing-miracle.mp4',
      'C:/Pictures/KON_Live_Stage.jpg',
      'C:/Workspace/hello-portfolio/index.html',
      'C:/Projects/INDEX.txt',
    ]);

    return allFiles
      .sort((a, b) => {
        if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt;
        const aPrio = priorityPaths.has(a.path) ? 1 : 0;
        const bPrio = priorityPaths.has(b.path) ? 1 : 0;
        if (aPrio !== bPrio) return bPrio - aPrio;
        return a.name.localeCompare(b.name);
      })
      .slice(0, 12);
  }, [nodes]);

  return (
    <div
      className="flex flex-col gap-5"
      onClick={() => setSelectedFilePath(null)}
    >
      {/* Quick Access Pinned Folders */}
      <section aria-label="Quick Access Folders">
        <ExplorerSectionHeader
          title="Quick access"
          count={PINNED_QUICK_ACCESS.length}
          expanded={quickExpanded}
          onToggle={() => setQuickExpanded((prev) => !prev)}
        />
        {quickExpanded && (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2">
            {PINNED_QUICK_ACCESS.map((entry) => {
              const count = folderCounts[entry.path] ?? 0;
              return (
                <button
                  key={entry.path}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    retroAudio.playClick();
                    onNavigate(entry.path);
                  }}
                  className="flex cursor-pointer items-center gap-2.5 rounded-[3px] border border-[#E2E6EE] bg-[#FAFBFC] px-2.5 py-2 text-left hover:border-[#9CC0EA] hover:bg-[#EBF3FD] focus-visible:outline-2 focus-visible:outline-[#316AC5]"
                >
                  <XpIcon name={entry.icon} size={28} className="shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-bold text-[#191B24]">
                      {entry.label}
                    </div>
                    <div className="truncate text-[10px] tabular-nums text-[#5B6070]">
                      {count} {count === 1 ? 'item' : 'items'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent & Featured Files */}
      <section aria-label="Recent and Featured Files">
        <ExplorerSectionHeader
          title="Recent & Featured Files"
          count={featuredFiles.length}
          expanded={recentExpanded}
          onToggle={() => setRecentExpanded((prev) => !prev)}
        />
        {recentExpanded && (
          <div className="overflow-x-auto rounded-[2px] border border-[#D4D8E0]">
            <table className="w-full border-collapse text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#D4D8E0] bg-[#ECE9D8] text-[11px] font-bold text-[#191B24]">
                  <th className="px-2.5 py-1.5">Name</th>
                  <th className="hidden px-2.5 py-1.5 sm:table-cell">Location</th>
                  <th className="hidden px-2.5 py-1.5 md:table-cell">Type</th>
                  <th className="w-[82px] px-2.5 py-1.5 text-right">Size</th>
                </tr>
              </thead>
              <tbody>
                {featuredFiles.map((file) => {
                  const isSelected = selectedFilePath === file.path;
                  return (
                    <tr
                      key={file.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedFilePath(file.path);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onOpenNode(file);
                      }}
                      className={`cursor-pointer border-b border-[#EEF1F5] last:border-b-0 ${
                        isSelected
                          ? 'bg-[#316AC5] text-white'
                          : 'hover:bg-[#EBF3FD] text-[#191B24]'
                      }`}
                    >
                      <td className="px-2.5 py-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenNode(file);
                          }}
                          className="flex w-full cursor-pointer items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-[#316AC5]"
                        >
                          <XpIcon name={file.icon ?? 'txt-file'} size={16} className="shrink-0" />
                          <span className="truncate font-medium">{file.name}</span>
                        </button>
                      </td>
                      <td
                        className={`hidden max-w-[180px] truncate px-2.5 py-1.5 text-[11px] sm:table-cell ${
                          isSelected ? 'text-white/90' : 'text-[#5B6070]'
                        }`}
                      >
                        {formatFolderDisplayPath(file.parentPath)}
                      </td>
                      <td
                        className={`hidden px-2.5 py-1.5 text-[11px] md:table-cell ${
                          isSelected ? 'text-white/90' : 'text-[#5B6070]'
                        }`}
                      >
                        {getFileTypeDescription(file.name, file.mimeType, file.type, file.path)}
                      </td>
                      <td className="px-2.5 py-1.5 text-right text-[11px] tabular-nums">
                        {formatBytesShort(file.size)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

/* ============================================================================
 * 3. GALLERY VIEW (virtual://gallery)
 * ============================================================================ */

interface GalleryViewProps {
  nodes: Record<string, VfsNode>;
  onOpenPhoto: (filePath: string) => void;
  onTriggerUploadToPictures: () => void;
  onOpenPhotoViewerApp: () => void;
}

export function GalleryView({
  nodes,
  onOpenPhoto,
  onTriggerUploadToPictures,
  onOpenPhotoViewerApp,
}: GalleryViewProps): React.ReactElement {
  const [selectedPhotoPath, setSelectedPhotoPath] = useState<string | null>(null);

  const imageNodes = useMemo<VfsNode[]>(() => {
    return Object.values(nodes)
      .filter((node) => isRenderableImageNode(node))
      .sort((a, b) => b.updatedAt - a.updatedAt || a.name.localeCompare(b.name));
  }, [nodes]);

  return (
    <div
      className="flex flex-col gap-3"
      onClick={() => setSelectedPhotoPath(null)}
    >
      {/* Top Gallery Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2EC] pb-2">
        <div className="flex items-center gap-2">
          <XpIcon name="gallery" size={20} className="shrink-0" />
          <div>
            <div className="text-[12px] font-bold text-[#003399]">
              All Photos ({imageNodes.length})
            </div>
            <div className="text-[11px] text-[#5B6070]">
              Double-click any photo to open in Windows Picture and Fax Viewer
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTriggerUploadToPictures();
            }}
            className="xp-button min-h-[24px] px-2.5 py-0.5 text-[11px]"
          >
            Upload Photo
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              retroAudio.playClick();
              onOpenPhotoViewerApp();
            }}
            className="xp-button min-h-[24px] px-2.5 py-0.5 text-[11px]"
          >
            Photo Viewer
          </button>
        </div>
      </div>

      {imageNodes.length === 0 ? (
        <div className="flex min-h-[200px] flex-col items-center justify-center gap-2 text-center text-[12px] text-[#5B6070]">
          <XpIcon name="gallery" size={38} />
          <div className="font-bold text-[#191B24]">No photos in your library yet.</div>
          <div>Upload PNG, JPG, or WebP images to C:\Pictures to see them here.</div>
          <button
            type="button"
            onClick={onTriggerUploadToPictures}
            className="xp-button mt-1 px-3 py-1 text-[11px]"
          >
            Upload Photo from PC
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-3">
          {imageNodes.map((imgNode) => {
            const isSelected = selectedPhotoPath === imgNode.path;
            return (
              <button
                key={imgNode.id}
                type="button"
                aria-pressed={isSelected}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedPhotoPath(imgNode.path);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  retroAudio.playClick();
                  onOpenPhoto(imgNode.path);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    retroAudio.playClick();
                    onOpenPhoto(imgNode.path);
                  }
                }}
                className={`group flex cursor-pointer flex-col overflow-hidden rounded-[3px] border text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#316AC5] ${
                  isSelected
                    ? 'border-[#316AC5] bg-[#E3EDF8]'
                    : 'border-[#D5DCE6] bg-[#FAFBFC] hover:border-[#95BBE8] hover:bg-[#EBF3FD]'
                }`}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#E1E6EE] bg-[#EDF1F7]">
                  <img
                    src={imgNode.content}
                    alt={imgNode.name}
                    loading="eager"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-col gap-0.5 px-2 py-1.5">
                  <span className="truncate text-[12px] font-bold text-[#191B24]">
                    {imgNode.name}
                  </span>
                  <div className="flex items-center justify-between gap-1 text-[10px] text-[#5B6070]">
                    <span className="truncate">
                      {formatFolderDisplayPath(imgNode.parentPath)}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatBytesShort(imgNode.size)}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 4. NETWORK VIEW (virtual://network)
 * ============================================================================ */

export interface NetworkTargetItem {
  id: string;
  name: string;
  subtitle: string;
  endpoint: string;
  icon: IconKey;
  appId: AppId;
  params?: WindowParams;
}

export const NETWORK_TARGETS: ReadonlyArray<NetworkTargetItem> = [
  {
    id: 'net-xp-luna-iqbal',
    name: 'XP-LUNA-IQBAL',
    subtitle: 'Local Workstation (Workgroup: LEVERTIZE)',
    endpoint: 'System Properties / About Me',
    icon: 'my-computer',
    appId: 'about-me',
  },
  {
    id: 'net-local-live-server',
    name: 'Local Live Server (localhost:5500)',
    subtitle: 'VS Code Workspace HTTP Preview Server',
    endpoint: 'http://localhost:5500/hello-portfolio/',
    icon: 'ie6',
    appId: 'ie6',
    params: { url: 'http://localhost:5500/hello-portfolio/' },
  },
  {
    id: 'net-github-levertize',
    name: 'GitHub (@Levertize)',
    subtitle: 'Remote Source Control & Portfolio Repositories',
    endpoint: 'https://github.com/Levertize',
    icon: 'ie6',
    appId: 'ie6',
    params: { url: 'https://github.com/Levertize' },
  },
  {
    id: 'net-lan-adapter',
    name: 'Local Area Connection',
    subtitle: 'Realtek PCIe Virtual Ethernet Adapter',
    endpoint: '100.0 Mbps Adapter Status',
    icon: 'network',
    appId: 'network-status',
  },
];

interface NetworkViewProps {
  onLaunchApp: (appId: AppId, params?: WindowParams) => void;
}

export function NetworkView({ onLaunchApp }: NetworkViewProps): React.ReactElement {
  const networkConnected = useSystemStore((s) => s.networkEnabled);
  const computerName = useSystemStore((s) => s.computerName) || 'XP-LUNA-IQBAL';
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [computersExpanded, setComputersExpanded] = useState(true);
  const [connectionsExpanded, setConnectionsExpanded] = useState(true);

  const items = useMemo(
    () =>
      NETWORK_TARGETS.map((item) =>
        item.id === 'net-xp-luna-iqbal' ? { ...item, name: computerName } : item,
      ),
    [computerName],
  );
  const computers = items.slice(0, 2);
  const connections = items.slice(2);

  const renderCard = (item: NetworkTargetItem) => {
    const isSelected = selectedId === item.id;
    const effectiveIcon: IconKey =
      item.id === 'net-lan-adapter' && !networkConnected ? 'network-disconnected' : item.icon;

    return (
      <div
        key={item.id}
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          setSelectedId(item.id);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          retroAudio.playClick();
          onLaunchApp(item.appId, item.params);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            retroAudio.playClick();
            onLaunchApp(item.appId, item.params);
          }
        }}
        className={`flex cursor-pointer items-center justify-between gap-3 rounded-[3px] border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#316AC5] ${
          isSelected
            ? 'border-[#316AC5] bg-[#E3EDF8]'
            : 'border-[#D5DDE8] bg-[#FAFBFC] hover:border-[#9CC0EA] hover:bg-[#EBF3FD]'
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <XpIcon name={effectiveIcon} size={32} className="shrink-0" />
          <div className="min-w-0">
            <div className="truncate text-[12px] font-bold text-[#191B24]">{item.name}</div>
            <div className="truncate text-[11px] text-[#5B6070]">{item.subtitle}</div>
            <div className="truncate text-[10px] text-[#215DC6]">{item.endpoint}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            retroAudio.playClick();
            onLaunchApp(item.appId, item.params);
          }}
          className="xp-button min-h-[24px] shrink-0 px-2.5 py-0.5 text-[11px]"
        >
          Open
        </button>
      </div>
    );
  };

  return (
    <div
      className="flex flex-col gap-5"
      onClick={() => setSelectedId(null)}
    >
      <div className="flex items-center justify-between gap-2 rounded-[2px] border border-[#D4D8E0] bg-[#F5F7FA] px-3 py-2 text-[11px] text-[#434655]">
        <div className="flex items-center gap-2">
          <XpIcon name={networkConnected ? 'network' : 'network-disconnected'} size={18} />
          <span>
            Status:{' '}
            <strong className={networkConnected ? 'text-[#1E7A1E]' : 'text-[#B3261E]'}>
              {networkConnected ? 'Connected (LEVERTIZE Workgroup)' : 'Disconnected'}
            </strong>
          </span>
        </div>
        <span className="hidden text-[10px] text-[#5B6070] sm:inline">
          Double-click or press Open to launch resource
        </span>
      </div>

      <section aria-label="Network Computers and Servers">
        <ExplorerSectionHeader
          title="Computers & Local Servers"
          count={computers.length}
          expanded={computersExpanded}
          onToggle={() => setComputersExpanded((prev) => !prev)}
        />
        {computersExpanded && (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-2.5">
            {computers.map(renderCard)}
          </div>
        )}
      </section>

      <section aria-label="Online Resources and Adapters">
        <ExplorerSectionHeader
          title="Online Resources & Adapters"
          count={connections.length}
          expanded={connectionsExpanded}
          onToggle={() => setConnectionsExpanded((prev) => !prev)}
        />
        {connectionsExpanded && (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-2.5">
            {connections.map(renderCard)}
          </div>
        )}
      </section>
    </div>
  );
}
