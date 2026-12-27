import { create } from 'zustand';
import { VSCODE_STARTER_TEMPLATES, VSCODE_WORKSPACE_ROOT } from '@/apps/vscode/vscodeTemplates';
import {
  getHostImportReadMode,
  inferFileIcon,
  resolveMimeTypeForFile,
} from '@/core/vfs/fileAssociations';
import { clearVfsDb, loadVfsNodes, saveVfsNodes } from '@/core/vfs/indexedDbAdapter';
import { PORTFOLIO } from '../data/portfolio';
import type { IconKey, VfsClipboard, VfsMimeType, VfsNode } from '../types/os';

export const VFS_ROOT_PATH = 'C:';
export const VFS_DESKTOP_PATH = 'C:/Desktop';
export const VFS_DOWNLOADS_PATH = 'C:/Downloads';
export const VFS_DOCUMENTS_PATH = 'C:/My Documents';
export const VFS_PROJECTS_PATH = 'C:/Projects';
export const VFS_PICTURES_PATH = 'C:/Pictures';
export const VFS_MUSIC_PATH = 'C:/Music';
export const VFS_VIDEOS_PATH = 'C:/Videos';
export const VFS_KON_VIDEOS_PATH = 'C:/Videos/K-ON!';
export const VFS_WORKSPACE_PATH = VSCODE_WORKSPACE_ROOT;
export const VFS_RECYCLE_PATH = 'C:/Recycle Bin';

const RAW_BASE_URL = import.meta.env.BASE_URL || './';
const ASSET_BASE_URL = RAW_BASE_URL.endsWith('/') ? RAW_BASE_URL : `${RAW_BASE_URL}/`;
const MAX_INLINE_VIDEO_DATAURL_BYTES = 20 * 1024 * 1024;
const PERSIST_DEBOUNCE_MS = 220;

let persistTimer: number | null = null;
let hydrationInFlight: Promise<void> | null = null;

function cancelPendingPersist(): void {
  if (persistTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(persistTimer);
    persistTimer = null;
  }
}

function schedulePersist(nodes: Record<string, VfsNode>): void {
  if (typeof window === 'undefined') return;
  cancelPendingPersist();
  persistTimer = window.setTimeout(() => {
    persistTimer = null;
    void saveVfsNodes(Object.values(nodes));
  }, PERSIST_DEBOUNCE_MS);
}

export function normalizeVfsPath(rawPath: string): string {
  const unified = rawPath.trim().replace(/\\/g, '/').replace(/\/+/g, '/');
  if (
    unified === '' ||
    unified === '/' ||
    unified.toUpperCase() === 'C:' ||
    unified.toUpperCase() === 'C:/'
  ) {
    return VFS_ROOT_PATH;
  }
  const withoutTrailing = unified.endsWith('/') ? unified.slice(0, -1) : unified;
  if (/^[a-zA-Z]:/.test(withoutTrailing)) {
    return `C:${withoutTrailing.slice(2)}`;
  }
  return `${VFS_ROOT_PATH}/${withoutTrailing.replace(/^\/+/, '')}`;
}

export function joinVfsPath(parentPath: string, name: string): string {
  const normalizedParent = normalizeVfsPath(parentPath);
  const cleanName = name.trim().replace(/[\\/]+/g, '');
  if (!cleanName) return normalizedParent;
  return `${normalizedParent}/${cleanName}`;
}

function isDescendantOrSelf(ancestorPath: string, candidatePath: string): boolean {
  const a = normalizeVfsPath(ancestorPath);
  const c = normalizeVfsPath(candidatePath);
  return c === a || c.startsWith(`${a}/`);
}

function inferIcon(name: string, type: 'folder' | 'file', mimeType?: VfsMimeType): IconKey {
  return inferFileIcon(name, type, mimeType);
}

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

function splitFileName(name: string): { stem: string; ext: string } {
  const lastDot = name.lastIndexOf('.');
  if (lastDot <= 0) {
    return { stem: name, ext: '' };
  }
  return {
    stem: name.slice(0, lastDot),
    ext: name.slice(lastDot),
  };
}

function deduplicateNodeName(
  parentPath: string,
  originalName: string,
  existingNodes: Record<string, VfsNode>,
  isFolder = false,
): string {
  const clean = originalName.trim().replace(/[\\/]+/g, '') || (isFolder ? 'New Folder' : 'Imported_File.txt');
  if (!existingNodes[joinVfsPath(parentPath, clean)]) {
    return clean;
  }

  const { stem, ext } = isFolder ? { stem: clean, ext: '' } : splitFileName(clean);
  let counter = 2;
  while (counter < 1000) {
    const candidate = `${stem} (${counter})${ext}`;
    if (!existingNodes[joinVfsPath(parentPath, candidate)]) {
      return candidate;
    }
    counter += 1;
  }

  return `${stem} (${Date.now()})${ext}`;
}

function readHostFileContent(file: File, mode: 'text' | 'dataUrl'): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = () => {
        resolve(typeof reader.result === 'string' ? reader.result : null);
      };
      reader.onerror = () => resolve(null);
      if (mode === 'dataUrl') {
        reader.readAsDataURL(file);
      } else {
        reader.readAsText(file, 'utf-8');
      }
    } catch {
      resolve(null);
    }
  });
}

function resolveImportedMimeType(fileName: string, fileType: string): VfsMimeType {
  return resolveMimeTypeForFile(fileName, fileType);
}

export function createSeedVfsNodes(): Record<string, VfsNode> {
  const now = Date.now();
  const nodes: Record<string, VfsNode> = {};

  const addFolder = (path: string, name: string, parentPath: string | null, icon?: IconKey) => {
    const normalized = normalizeVfsPath(path);
    nodes[normalized] = {
      id: `folder:${normalized}`,
      name,
      path: normalized,
      parentPath: parentPath ? normalizeVfsPath(parentPath) : null,
      type: 'folder',
      icon: icon ?? inferIcon(name, 'folder'),
      size: 0,
      createdAt: now,
      updatedAt: now,
      readOnly: normalized === VFS_ROOT_PATH || normalized === VFS_RECYCLE_PATH,
    };
  };

  const addFile = (
    parentPath: string,
    name: string,
    content: string,
    mimeType: VfsMimeType = 'text/plain',
    icon?: IconKey,
  ) => {
    const normalizedParent = normalizeVfsPath(parentPath);
    const fullPath = joinVfsPath(normalizedParent, name);
    nodes[fullPath] = {
      id: `file:${fullPath}`,
      name,
      path: fullPath,
      parentPath: normalizedParent,
      type: 'file',
      content,
      mimeType,
      icon: icon ?? inferIcon(name, 'file', mimeType),
      size: byteLength(content),
      createdAt: now,
      updatedAt: now,
    };
  };

  addFolder(VFS_ROOT_PATH, 'Local Disk (C:)', null, 'hard-drive');
  addFolder(VFS_DESKTOP_PATH, 'Desktop', VFS_ROOT_PATH, 'desktop-folder');
  addFolder(VFS_DOWNLOADS_PATH, 'Downloads', VFS_ROOT_PATH, 'downloads');
  addFolder(VFS_DOCUMENTS_PATH, 'My Documents', VFS_ROOT_PATH, 'documents-folder');
  addFolder(VFS_PROJECTS_PATH, 'Projects', VFS_ROOT_PATH, 'folder');
  addFolder(VFS_PICTURES_PATH, 'Pictures', VFS_ROOT_PATH, 'pictures-folder');
  addFolder(VFS_MUSIC_PATH, 'Music', VFS_ROOT_PATH, 'music');
  addFolder(VFS_VIDEOS_PATH, 'Videos', VFS_ROOT_PATH, 'videos');
  addFolder(VFS_KON_VIDEOS_PATH, 'K-ON!', VFS_VIDEOS_PATH, 'folder');
  addFolder(VFS_WORKSPACE_PATH, 'Workspace', VFS_ROOT_PATH, 'folder');
  addFolder(VFS_RECYCLE_PATH, 'Recycle Bin', VFS_ROOT_PATH, 'recycle-bin');

  addFile(VFS_DESKTOP_PATH, 'README_CV.txt', PORTFOLIO.readmeCvText, 'text/plain', 'cv-doc');
  addFile(VFS_DOCUMENTS_PATH, 'CV_Resume.rtf', PORTFOLIO.readmeCvText, 'application/rtf', 'cv-doc');

  addFile(
    VFS_DOWNLOADS_PATH,
    'README_Downloads.txt',
    [
      'DOWNLOADS FOLDER (C:\\Downloads)',
      '================================',
      '',
      'Files saved or imported from your host computer can be organized here.',
      'Drag and drop .txt, .md, .png, .jpg, .mp4, .mp3, or web project files',
      'directly into any Windows Explorer window to store them in IndexedDB.',
    ].join('\n'),
  );

  addFile(
    VFS_DOWNLOADS_PATH,
    'Iqbal_Portfolio_Notes.txt',
    [
      `${PORTFOLIO.profile.fullName} (@Levertize)`,
      `${PORTFOLIO.profile.role}`,
      `Location: ${PORTFOLIO.profile.location}`,
      '',
      'Highlights:',
      '- Web & Interactive UI: React 19, Next.js, TypeScript, Tailwind CSS, Three.js',
      '- Backend & Data: Node.js, Express, Supabase, PostgreSQL, Prisma, SQLite',
      '- Mobile: Kotlin, Jetpack Compose, Material 3',
      '',
      `GitHub: ${PORTFOLIO.profile.githubUrl}`,
      `LinkedIn: ${PORTFOLIO.profile.linkedinUrl}`,
    ].join('\n'),
  );

  const konMusicTracks: ReadonlyArray<{
    fileName: string;
    trackId: string;
    title: string;
    size: number;
  }> = [
    {
      fileName: 'Fuwa_Fuwa_Time.mp3',
      trackId: 'htt-fuwa-fuwa',
      title: 'Fuwa Fuwa Time (Ho-Kago Tea Time)',
      size: 4128512,
    },
    {
      fileName: 'Dont_Say_Lazy.mp3',
      trackId: 'htt-dont-say-lazy',
      title: "Don't Say Lazy (Ho-Kago Tea Time)",
      size: 4562944,
    },
    {
      fileName: 'Cagayake_GIRLS.mp3',
      trackId: 'htt-cagayake-girls',
      title: 'Cagayake! GIRLS (Ho-Kago Tea Time)',
      size: 3940352,
    },
  ];

  for (const track of konMusicTracks) {
    const fullPath = joinVfsPath(VFS_MUSIC_PATH, track.fileName);
    nodes[fullPath] = {
      id: `file:${fullPath}`,
      name: track.fileName,
      path: fullPath,
      parentPath: VFS_MUSIC_PATH,
      type: 'file',
      content: `Winamp Audio Track: ${track.title}`,
      mimeType: 'audio/mpeg',
      icon: 'winamp',
      size: track.size,
      createdAt: now,
      updatedAt: now,
      targetAppId: 'winamp',
      targetParams: { trackId: track.trackId },
    };
  }

  addFile(
    VFS_DOCUMENTS_PATH,
    'Welcome.txt',
    [
      `Welcome to ${PORTFOLIO.profile.fullName}'s Windows XP Portfolio OS.`,
      '',
      'Quick Tour:',
      '- Open "About Me" to inspect experience, skills, and system specs.',
      '- Open "My Projects" or Internet Explorer 6 to read project case studies.',
      '- Edit and save text files in Notepad, or draw and set wallpapers in Paint.',
      '- Open Command Prompt and type "help" to explore via CLI.',
      '- Open Display Properties from the desktop context menu to switch Luna themes.',
    ].join('\n'),
  );

  const skillsText = PORTFOLIO.skills
    .map((group) => `${group.category}\n${'-'.repeat(group.category.length)}\n${group.items.join(', ')}`)
    .join('\n\n');
  addFile(VFS_DOCUMENTS_PATH, 'Skills_Matrix.txt', skillsText);

  const projectsOverview = PORTFOLIO.projects
    .map(
      (project, index) =>
        `${index + 1}. ${project.name} (${project.year})\n   ${project.tagline}\n   URL: ${project.ie6Url}\n   Stack: ${project.stack.join(', ')}`,
    )
    .join('\n\n');
  addFile(
    VFS_PROJECTS_PATH,
    'INDEX.txt',
    `PORTFOLIO PROJECTS\n==================\n\n${projectsOverview}\n`,
  );

  for (const project of PORTFOLIO.projects) {
    const fileName = `${project.name.replace(/\s+/g, '_')}.txt`;
    const body = [
      `${project.name} (${project.year})`,
      '='.repeat(project.name.length + 7),
      '',
      project.summary,
      '',
      'Key Highlights:',
      ...project.highlights.map((item) => `- ${item}`),
      '',
      'Architecture Notes:',
      project.architectureNotes,
      '',
      `Stack: ${project.stack.join(', ')}`,
      `IE6 Address: ${project.ie6Url}`,
      `Repository: ${project.repoUrl}`,
      `Demo: ${project.demoUrl}`,
    ].join('\n');
    addFile(VFS_PROJECTS_PATH, fileName, body);
  }

  const konBuiltInVideos: ReadonlyArray<{
    id: string;
    fileName: string;
    title: string;
    size: number;
  }> = [
    {
      id: 'ill-sing-miracle',
      fileName: 'ill-sing-miracle.mp4',
      title: "I'll Sing! MIRACLE",
      size: 62745922,
    },
    {
      id: 'rainbow-jakkajan',
      fileName: 'rainbow-jakkajan.mp4',
      title: 'Rainbow JakkaJan',
      size: 20841654,
    },
    {
      id: 'yui-perfect-pitch',
      fileName: 'yui-perfect-pitch.mp4',
      title: 'Yui Has Perfect Pitch',
      size: 3216072,
    },
    {
      id: 'yui-sandwiches',
      fileName: 'yui-sandwiches.mp4',
      title: 'Yui Tries to Eat Sandwiches',
      size: 2964600,
    },
  ];

  const samplePictures: ReadonlyArray<{
    fileName: string;
    src: string;
    mimeType: VfsMimeType;
    size: number;
  }> = [
    {
      fileName: 'KON_Live_Stage.jpg',
      src: `${ASSET_BASE_URL}videos/kon/posters/ill-sing-miracle.jpg`,
      mimeType: 'image/jpeg',
      size: 142800,
    },
    {
      fileName: 'KON_Yui_Moment.jpg',
      src: `${ASSET_BASE_URL}videos/kon/posters/yui-perfect-pitch.jpg`,
      mimeType: 'image/jpeg',
      size: 118400,
    },
    {
      fileName: 'Windows_XP_Desktop.png',
      src: `${ASSET_BASE_URL}og-preview.png`,
      mimeType: 'image/png',
      size: 248600,
    },
  ];

  for (const pic of samplePictures) {
    const fullPath = joinVfsPath(VFS_PICTURES_PATH, pic.fileName);
    nodes[fullPath] = {
      id: `file:${fullPath}`,
      name: pic.fileName,
      path: fullPath,
      parentPath: VFS_PICTURES_PATH,
      type: 'file',
      content: pic.src,
      mimeType: pic.mimeType,
      icon: 'image-file',
      size: pic.size,
      createdAt: now,
      updatedAt: now,
    };
  }

  for (const video of konBuiltInVideos) {
    const fullPath = joinVfsPath(VFS_KON_VIDEOS_PATH, video.fileName);
    nodes[fullPath] = {
      id: `file:${fullPath}`,
      name: video.fileName,
      path: fullPath,
      parentPath: VFS_KON_VIDEOS_PATH,
      type: 'file',
      content: `${ASSET_BASE_URL}videos/kon/${video.fileName}`,
      mimeType: 'video/mp4',
      icon: 'vlc',
      size: video.size,
      createdAt: now,
      updatedAt: now,
      targetAppId: 'vlc',
      targetParams: { videoId: video.id },
    };
  }

  for (const template of VSCODE_STARTER_TEMPLATES) {
    const projectPath = joinVfsPath(VFS_WORKSPACE_PATH, template.folderName);
    addFolder(projectPath, template.folderName, VFS_WORKSPACE_PATH, 'folder');

    for (const [relativePath, fileContent] of Object.entries(template.files)) {
      const parts = relativePath.split('/').filter(Boolean);
      let currentParent = projectPath;
      for (let i = 0; i < parts.length - 1; i += 1) {
        const subFolderName = parts[i];
        const subFolderPath = joinVfsPath(currentParent, subFolderName);
        if (!nodes[subFolderPath]) {
          addFolder(subFolderPath, subFolderName, currentParent, 'folder');
        }
        currentParent = subFolderPath;
      }

      const fileName = parts[parts.length - 1];
      if (!fileName) continue;
      const mimeType = resolveImportedMimeType(fileName, '');
      addFile(currentParent, fileName, fileContent, mimeType);
    }
  }

  return nodes;
}

export interface FolderStats {
  fileCount: number;
  folderCount: number;
  totalBytes: number;
}

export interface VfsStoreState {
  nodes: Record<string, VfsNode>;
  hydrated: boolean;
  clipboard: VfsClipboard;

  hydrateVfs: () => Promise<void>;
  importHostFiles: (files: FileList | File[], targetDir: string) => Promise<VfsNode[]>;
  getNode: (path: string) => VfsNode | undefined;
  listChildren: (folderPath: string) => VfsNode[];
  createFile: (
    parentPath: string,
    name: string,
    content: string,
    mimeType?: VfsMimeType,
  ) => VfsNode;
  createFolder: (parentPath: string, name: string) => VfsNode;
  updateFileContent: (path: string, content: string) => void;
  updateNodeAttributes: (
    path: string,
    patch: { readOnly?: boolean; hidden?: boolean },
  ) => void;
  getFolderStats: (path: string) => FolderStats;
  renameNode: (path: string, newName: string) => VfsNode | null;
  moveNode: (srcPath: string, destFolderPath: string) => VfsNode | null;
  copyNode: (srcPath: string, destFolderPath: string) => VfsNode | null;
  setClipboard: (mode: 'cut' | 'copy', paths: string[]) => void;
  clearClipboard: () => void;
  pasteClipboard: (targetDir: string) => VfsNode[];
  deleteNode: (path: string, permanent?: boolean) => void;
  restoreFromRecycleBin: (path: string) => void;
  restoreAllFromRecycleBin: () => void;
  emptyRecycleBin: () => void;
  resetVfs: () => void;
  resetToDefault: () => void;
  hydrateFromNodes: (nodes: Record<string, VfsNode>) => void;
}

function relocateSubtree(
  allNodes: Record<string, VfsNode>,
  srcPath: string,
  destFolderPath: string,
  targetName: string,
  now: number,
  extraRootPatch?: Partial<VfsNode>,
  extraChildPatch?: Partial<VfsNode>,
): Record<string, VfsNode> {
  const normalizedSrc = normalizeVfsPath(srcPath);
  const normalizedDest = normalizeVfsPath(destFolderPath);
  const newRootPath = joinVfsPath(normalizedDest, targetName);
  const prefix = `${normalizedSrc}/`;
  const nextNodes: Record<string, VfsNode> = {};

  for (const [key, node] of Object.entries(allNodes)) {
    if (key === normalizedSrc) {
      nextNodes[newRootPath] = {
        ...node,
        name: targetName,
        path: newRootPath,
        parentPath: normalizedDest,
        icon: inferIcon(targetName, node.type, node.mimeType),
        updatedAt: now,
        ...extraRootPatch,
      };
    } else if (key.startsWith(prefix)) {
      const suffix = key.slice(prefix.length);
      const childNewPath = `${newRootPath}/${suffix}`;
      const childParent =
        node.parentPath === normalizedSrc
          ? newRootPath
          : `${newRootPath}/${(node.parentPath ?? '').slice(prefix.length)}`;
      nextNodes[childNewPath] = {
        ...node,
        path: childNewPath,
        parentPath: childParent,
        updatedAt: now,
        ...extraChildPatch,
      };
    } else {
      nextNodes[key] = node;
    }
  }

  return nextNodes;
}

function cloneSubtree(
  allNodes: Record<string, VfsNode>,
  srcPath: string,
  destFolderPath: string,
  targetName: string,
  now: number,
): { nextNodes: Record<string, VfsNode>; createdRoot: VfsNode | null } {
  const normalizedSrc = normalizeVfsPath(srcPath);
  const normalizedDest = normalizeVfsPath(destFolderPath);
  const sourceNode = allNodes[normalizedSrc];
  if (!sourceNode) return { nextNodes: allNodes, createdRoot: null };

  const newRootPath = joinVfsPath(normalizedDest, targetName);
  const prefix = `${normalizedSrc}/`;
  const nextNodes: Record<string, VfsNode> = { ...allNodes };

  const rootClone: VfsNode = {
    ...sourceNode,
    id: `${sourceNode.type}:${newRootPath}:${now}:${Math.random().toString(36).slice(2, 7)}`,
    name: targetName,
    path: newRootPath,
    parentPath: normalizedDest,
    icon: inferIcon(targetName, sourceNode.type, sourceNode.mimeType),
    createdAt: now,
    updatedAt: now,
    readOnly: false,
    inRecycleBin: normalizedDest === VFS_RECYCLE_PATH,
    originalParentPath: undefined,
    originalName: undefined,
  };
  nextNodes[newRootPath] = rootClone;

  for (const [key, node] of Object.entries(allNodes)) {
    if (!key.startsWith(prefix)) continue;
    const suffix = key.slice(prefix.length);
    const childNewPath = `${newRootPath}/${suffix}`;
    const childParent =
      node.parentPath === normalizedSrc
        ? newRootPath
        : `${newRootPath}/${(node.parentPath ?? '').slice(prefix.length)}`;

    nextNodes[childNewPath] = {
      ...node,
      id: `${node.type}:${childNewPath}:${now}:${Math.random().toString(36).slice(2, 7)}`,
      path: childNewPath,
      parentPath: childParent,
      createdAt: now,
      updatedAt: now,
      readOnly: false,
      inRecycleBin: normalizedDest === VFS_RECYCLE_PATH,
      originalParentPath: undefined,
      originalName: undefined,
    };
  }

  return { nextNodes, createdRoot: rootClone };
}

export const useVfsStore = create<VfsStoreState>((set, get) => ({
  nodes: createSeedVfsNodes(),
  hydrated: false,
  clipboard: null,

  hydrateVfs: async () => {
    if (get().hydrated) return;
    if (hydrationInFlight) {
      return hydrationInFlight;
    }

    hydrationInFlight = (async () => {
      try {
        const persisted = await loadVfsNodes();
        if (persisted && persisted.length > 0) {
          const seedDefaults = createSeedVfsNodes();
          const hydratedMap: Record<string, VfsNode> = {};

          for (const node of persisted) {
            if (!node || typeof node.path !== 'string') continue;
            const normalized = normalizeVfsPath(node.path);
            hydratedMap[normalized] = {
              ...node,
              path: normalized,
              parentPath: node.parentPath ? normalizeVfsPath(node.parentPath) : null,
            };
          }

          const requiredFolders = [
            VFS_ROOT_PATH,
            VFS_DESKTOP_PATH,
            VFS_DOWNLOADS_PATH,
            VFS_DOCUMENTS_PATH,
            VFS_PROJECTS_PATH,
            VFS_PICTURES_PATH,
            VFS_MUSIC_PATH,
            VFS_VIDEOS_PATH,
            VFS_KON_VIDEOS_PATH,
            VFS_WORKSPACE_PATH,
            VFS_RECYCLE_PATH,
          ];
          const hadDownloadsFolder = Boolean(hydratedMap[VFS_DOWNLOADS_PATH]);
          const hadMusicFolder = Boolean(hydratedMap[VFS_MUSIC_PATH]);
          const hadVideosFolder = Boolean(hydratedMap[VFS_KON_VIDEOS_PATH]);
          const hadWorkspaceFolder = Boolean(hydratedMap[VFS_WORKSPACE_PATH]);
          const hasAnyPicture = Object.values(hydratedMap).some(
            (n) => n.parentPath === VFS_PICTURES_PATH,
          );
          for (const folderPath of requiredFolders) {
            if (!hydratedMap[folderPath] && seedDefaults[folderPath]) {
              hydratedMap[folderPath] = seedDefaults[folderPath];
            }
          }
          if (!hadDownloadsFolder) {
            for (const [nodePath, seedNode] of Object.entries(seedDefaults)) {
              if (seedNode.parentPath === VFS_DOWNLOADS_PATH && !hydratedMap[nodePath]) {
                hydratedMap[nodePath] = seedNode;
              }
            }
          }
          if (!hadMusicFolder) {
            for (const [nodePath, seedNode] of Object.entries(seedDefaults)) {
              if (seedNode.parentPath === VFS_MUSIC_PATH && !hydratedMap[nodePath]) {
                hydratedMap[nodePath] = seedNode;
              }
            }
          }
          const cvRtfPath = joinVfsPath(VFS_DOCUMENTS_PATH, 'CV_Resume.rtf');
          if (!hydratedMap[cvRtfPath] && seedDefaults[cvRtfPath]) {
            hydratedMap[cvRtfPath] = seedDefaults[cvRtfPath];
          }
          if (!hasAnyPicture) {
            for (const [nodePath, seedNode] of Object.entries(seedDefaults)) {
              if (seedNode.parentPath === VFS_PICTURES_PATH && !hydratedMap[nodePath]) {
                hydratedMap[nodePath] = seedNode;
              }
            }
          }
          if (!hadVideosFolder) {
            for (const [nodePath, seedNode] of Object.entries(seedDefaults)) {
              if (seedNode.parentPath === VFS_KON_VIDEOS_PATH && !hydratedMap[nodePath]) {
                hydratedMap[nodePath] = seedNode;
              }
            }
          } else {
            for (const [nodePath, seedNode] of Object.entries(seedDefaults)) {
              if (seedNode.parentPath === VFS_KON_VIDEOS_PATH && hydratedMap[nodePath]) {
                const existing = hydratedMap[nodePath];
                hydratedMap[nodePath] = {
                  ...existing,
                  mimeType: existing.mimeType ?? seedNode.mimeType,
                  icon: 'vlc',
                  targetAppId: existing.targetAppId ?? seedNode.targetAppId,
                  targetParams: existing.targetParams ?? seedNode.targetParams,
                  content:
                    existing.content && existing.content.startsWith('VLC Media File:')
                      ? seedNode.content
                      : existing.content ?? seedNode.content,
                };
              }
            }
          }
          if (!hadWorkspaceFolder) {
            const workspacePrefix = `${VFS_WORKSPACE_PATH}/`;
            for (const [nodePath, seedNode] of Object.entries(seedDefaults)) {
              if (
                (nodePath === VFS_WORKSPACE_PATH || nodePath.startsWith(workspacePrefix)) &&
                !hydratedMap[nodePath]
              ) {
                hydratedMap[nodePath] = seedNode;
              }
            }
          }

          set({ nodes: hydratedMap, hydrated: true });
        } else {
          const seedNodes = get().nodes;
          await saveVfsNodes(Object.values(seedNodes));
          set({ hydrated: true });
        }
      } catch {
        set({ hydrated: true });
      } finally {
        hydrationInFlight = null;
      }
    })();

    return hydrationInFlight;
  },

  importHostFiles: async (files, targetDir) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return [];

    const normalizedTarget = normalizeVfsPath(targetDir);
    const targetFolder = get().nodes[normalizedTarget];
    const effectiveParent =
      targetFolder && targetFolder.type === 'folder' ? normalizedTarget : VFS_DESKTOP_PATH;

    const importedNodes: VfsNode[] = [];
    const workingNodes: Record<string, VfsNode> = { ...get().nodes };

    for (const file of fileArray) {
      const readMode = getHostImportReadMode(file.name, file.type);
      if (!readMode) continue;

      let content: string | null = null;
      if (readMode === 'video') {
        content =
          file.size <= MAX_INLINE_VIDEO_DATAURL_BYTES
            ? await readHostFileContent(file, 'dataUrl')
            : URL.createObjectURL(file);
      } else {
        content = await readHostFileContent(file, readMode);
      }
      if (content === null) continue;

      const uniqueName = deduplicateNodeName(effectiveParent, file.name, workingNodes, false);
      const fullPath = joinVfsPath(effectiveParent, uniqueName);
      const mimeType = resolveImportedMimeType(uniqueName, file.type);
      const now = Date.now();

      const node: VfsNode = {
        id: `file:${fullPath}:${now}`,
        name: uniqueName,
        path: fullPath,
        parentPath: effectiveParent,
        type: 'file',
        content,
        mimeType,
        icon: inferIcon(uniqueName, 'file', mimeType),
        size: file.size > 0 ? file.size : byteLength(content),
        createdAt: now,
        updatedAt: now,
      };

      workingNodes[fullPath] = node;
      importedNodes.push(node);
    }

    if (importedNodes.length > 0) {
      set({ nodes: workingNodes });
      schedulePersist(workingNodes);
    }

    return importedNodes;
  },

  getNode: (path) => {
    const normalized = normalizeVfsPath(path);
    return get().nodes[normalized];
  },

  listChildren: (folderPath) => {
    const normalized = normalizeVfsPath(folderPath);
    return Object.values(get().nodes)
      .filter((node) => node.parentPath === normalized)
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  },

  createFile: (parentPath, name, content, mimeType = 'text/plain') => {
    const normalizedParent = normalizeVfsPath(parentPath);
    const fullPath = joinVfsPath(normalizedParent, name);
    const now = Date.now();
    const existing = get().nodes[fullPath];

    const node: VfsNode = {
      id: existing?.id ?? `file:${fullPath}:${now}`,
      name: name.trim(),
      path: fullPath,
      parentPath: normalizedParent,
      type: 'file',
      content,
      mimeType,
      icon: inferIcon(name, 'file', mimeType),
      size: byteLength(content),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    const nextNodes = {
      ...get().nodes,
      [fullPath]: node,
    };
    set({ nodes: nextNodes });
    schedulePersist(nextNodes);
    return node;
  },

  createFolder: (parentPath, name) => {
    const normalizedParent = normalizeVfsPath(parentPath);
    const fullPath = joinVfsPath(normalizedParent, name);
    const existing = get().nodes[fullPath];
    if (existing && existing.type === 'folder') {
      return existing;
    }

    const now = Date.now();
    const node: VfsNode = {
      id: `folder:${fullPath}:${now}`,
      name: name.trim(),
      path: fullPath,
      parentPath: normalizedParent,
      type: 'folder',
      icon: 'folder',
      size: 0,
      createdAt: now,
      updatedAt: now,
    };

    const nextNodes = {
      ...get().nodes,
      [fullPath]: node,
    };
    set({ nodes: nextNodes });
    schedulePersist(nextNodes);
    return node;
  },

  updateFileContent: (path, content) => {
    const normalized = normalizeVfsPath(path);
    const current = get().nodes;
    const target = current[normalized];
    if (!target || target.type !== 'file') return;

    const nextNodes: Record<string, VfsNode> = {
      ...current,
      [normalized]: {
        ...target,
        content,
        size: byteLength(content),
        updatedAt: Date.now(),
      },
    };
    set({ nodes: nextNodes });
    schedulePersist(nextNodes);
  },

  updateNodeAttributes: (path, patch) => {
    const normalized = normalizeVfsPath(path);
    const current = get().nodes;
    const target = current[normalized];
    if (!target) return;
    // Keep C: and Recycle Bin structurally protected
    const isProtectedSystemRoot =
      normalized === VFS_ROOT_PATH || normalized === VFS_RECYCLE_PATH;
    const nextReadOnly = isProtectedSystemRoot
      ? true
      : patch.readOnly !== undefined
        ? patch.readOnly
        : target.readOnly;
    const nextHidden = patch.hidden !== undefined ? patch.hidden : target.hidden;

    const nextNodes: Record<string, VfsNode> = {
      ...current,
      [normalized]: {
        ...target,
        readOnly: nextReadOnly,
        hidden: nextHidden,
        updatedAt: Date.now(),
      },
    };
    set({ nodes: nextNodes });
    schedulePersist(nextNodes);
  },

  getFolderStats: (path) => {
    const normalized = normalizeVfsPath(path);
    const allNodes = get().nodes;
    const target = allNodes[normalized];
    if (!target) {
      return { fileCount: 0, folderCount: 0, totalBytes: 0 };
    }
    if (target.type === 'file') {
      return { fileCount: 1, folderCount: 0, totalBytes: target.size };
    }

    const prefix = `${normalized}/`;
    let fileCount = 0;
    let folderCount = 0;
    let totalBytes = 0;

    for (const [key, node] of Object.entries(allNodes)) {
      if (!key.startsWith(prefix)) continue;
      if (node.type === 'folder') {
        folderCount += 1;
      } else {
        fileCount += 1;
        totalBytes += node.size;
      }
    }

    return { fileCount, folderCount, totalBytes };
  },

  renameNode: (path, newName) => {
    const normalized = normalizeVfsPath(path);
    const target = get().nodes[normalized];
    const cleanName = newName.trim().replace(/[\\/]+/g, '');
    if (!target || !target.parentPath || target.readOnly || !cleanName) {
      return null;
    }

    const nextPath = joinVfsPath(target.parentPath, cleanName);
    if (nextPath === normalized || get().nodes[nextPath]) {
      return null;
    }

    const now = Date.now();
    const nextNodes = relocateSubtree(get().nodes, normalized, target.parentPath, cleanName, now);
    set({ nodes: nextNodes });
    schedulePersist(nextNodes);
    return nextNodes[nextPath] ?? null;
  },

  moveNode: (srcPath, destFolderPath) => {
    const normalizedSrc = normalizeVfsPath(srcPath);
    const normalizedDest = normalizeVfsPath(destFolderPath);
    const allNodes = get().nodes;
    const source = allNodes[normalizedSrc];
    const destFolder = allNodes[normalizedDest];

    if (!source || source.readOnly || !destFolder || destFolder.type !== 'folder') {
      return null;
    }
    if (source.parentPath === normalizedDest) {
      return source;
    }
    if (source.type === 'folder' && isDescendantOrSelf(normalizedSrc, normalizedDest)) {
      return null;
    }

    const now = Date.now();
    const isMovingToRecycle = normalizedDest === VFS_RECYCLE_PATH;
    const uniqueName = deduplicateNodeName(
      normalizedDest,
      source.name,
      allNodes,
      source.type === 'folder',
    );
    const nextNodes = relocateSubtree(
      allNodes,
      normalizedSrc,
      normalizedDest,
      uniqueName,
      now,
      isMovingToRecycle
        ? {
            inRecycleBin: true,
            originalParentPath: source.parentPath ?? VFS_DOCUMENTS_PATH,
            originalName: source.originalName ?? source.name,
          }
        : {
            inRecycleBin: false,
            originalParentPath: undefined,
            originalName: undefined,
          },
      {
        inRecycleBin: isMovingToRecycle,
      },
    );

    const movedPath = joinVfsPath(normalizedDest, uniqueName);
    set({ nodes: nextNodes });
    schedulePersist(nextNodes);
    return nextNodes[movedPath] ?? null;
  },

  copyNode: (srcPath, destFolderPath) => {
    const normalizedSrc = normalizeVfsPath(srcPath);
    const normalizedDest = normalizeVfsPath(destFolderPath);
    const allNodes = get().nodes;
    const source = allNodes[normalizedSrc];
    const destFolder = allNodes[normalizedDest];

    if (!source || !destFolder || destFolder.type !== 'folder') {
      return null;
    }
    if (source.type === 'folder' && isDescendantOrSelf(normalizedSrc, normalizedDest)) {
      return null;
    }

    const now = Date.now();
    const uniqueName = deduplicateNodeName(
      normalizedDest,
      source.name,
      allNodes,
      source.type === 'folder',
    );
    const { nextNodes, createdRoot } = cloneSubtree(
      allNodes,
      normalizedSrc,
      normalizedDest,
      uniqueName,
      now,
    );

    if (!createdRoot) return null;
    set({ nodes: nextNodes });
    schedulePersist(nextNodes);
    return createdRoot;
  },

  setClipboard: (mode, paths) => {
    const normalized = Array.from(
      new Set(
        paths
          .map((p) => normalizeVfsPath(p))
          .filter((p) => {
            const node = get().nodes[p];
            if (!node) return false;
            if (mode === 'cut' && node.readOnly) return false;
            return true;
          }),
      ),
    );
    if (normalized.length === 0) {
      set({ clipboard: null });
      return;
    }
    set({ clipboard: { mode, paths: normalized } });
  },

  clearClipboard: () => set({ clipboard: null }),

  pasteClipboard: (targetDir) => {
    const clip = get().clipboard;
    if (!clip || clip.paths.length === 0) return [];

    const normalizedDest = normalizeVfsPath(targetDir);
    const destFolder = get().nodes[normalizedDest];
    if (!destFolder || destFolder.type !== 'folder') return [];

    const results: VfsNode[] = [];
    for (const srcPath of clip.paths) {
      const outcome =
        clip.mode === 'cut'
          ? get().moveNode(srcPath, normalizedDest)
          : get().copyNode(srcPath, normalizedDest);
      if (outcome) {
        results.push(outcome);
      }
    }

    if (clip.mode === 'cut') {
      set({ clipboard: null });
    }
    return results;
  },

  deleteNode: (path, permanent = false) => {
    const normalized = normalizeVfsPath(path);
    const allNodes = get().nodes;
    const target = allNodes[normalized];
    if (!target || target.readOnly) return;

    if (permanent || target.parentPath === VFS_RECYCLE_PATH) {
      const prefix = `${normalized}/`;
      const nextNodes: Record<string, VfsNode> = {};
      for (const [key, node] of Object.entries(allNodes)) {
        if (key === normalized || key.startsWith(prefix)) continue;
        nextNodes[key] = node;
      }
      set({ nodes: nextNodes });
      schedulePersist(nextNodes);
      return;
    }

    const now = Date.now();
    const recycledName = deduplicateNodeName(
      VFS_RECYCLE_PATH,
      target.name,
      allNodes,
      target.type === 'folder',
    );
    const nextNodes = relocateSubtree(
      allNodes,
      normalized,
      VFS_RECYCLE_PATH,
      recycledName,
      now,
      {
        inRecycleBin: true,
        originalParentPath: target.parentPath ?? VFS_DOCUMENTS_PATH,
        originalName: target.originalName ?? target.name,
      },
      {
        inRecycleBin: true,
      },
    );

    set({ nodes: nextNodes });
    schedulePersist(nextNodes);
  },

  restoreFromRecycleBin: (path) => {
    const normalized = normalizeVfsPath(path);
    const allNodes = get().nodes;
    const target = allNodes[normalized];
    if (!target || target.parentPath !== VFS_RECYCLE_PATH) return;

    const destinationParent =
      target.originalParentPath && allNodes[target.originalParentPath]
        ? target.originalParentPath
        : VFS_DOCUMENTS_PATH;
    const preferredName = target.originalName ?? target.name;
    const restoredName = deduplicateNodeName(
      destinationParent,
      preferredName,
      allNodes,
      target.type === 'folder',
    );
    const now = Date.now();

    const nextNodes = relocateSubtree(
      allNodes,
      normalized,
      destinationParent,
      restoredName,
      now,
      {
        inRecycleBin: false,
        originalParentPath: undefined,
        originalName: undefined,
      },
      {
        inRecycleBin: false,
      },
    );

    set({ nodes: nextNodes });
    schedulePersist(nextNodes);
  },

  restoreAllFromRecycleBin: () => {
    const recycledChildren = get().listChildren(VFS_RECYCLE_PATH);
    for (const item of recycledChildren) {
      get().restoreFromRecycleBin(item.path);
    }
  },

  emptyRecycleBin: () => {
    const state = get();
    const nextNodes: Record<string, VfsNode> = {};
    const prefix = `${VFS_RECYCLE_PATH}/`;
    for (const [key, node] of Object.entries(state.nodes)) {
      if (key.startsWith(prefix)) continue;
      nextNodes[key] = node;
    }
    set({ nodes: nextNodes });
    schedulePersist(nextNodes);
  },

  resetVfs: () => {
    cancelPendingPersist();
    const seedNodes = createSeedVfsNodes();
    set({
      nodes: seedNodes,
      hydrated: true,
      clipboard: null,
    });
    void clearVfsDb().then(() => saveVfsNodes(Object.values(seedNodes)));
  },

  resetToDefault: () => {
    get().resetVfs();
  },

  hydrateFromNodes: (nodes) => {
    set({
      nodes,
      hydrated: true,
    });
    schedulePersist(nodes);
  },
}));

// Auto-hydrate VFS from IndexedDB once on client boot
if (typeof window !== 'undefined') {
  void useVfsStore.getState().hydrateVfs();
}
