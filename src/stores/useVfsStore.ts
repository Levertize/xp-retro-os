import { create } from 'zustand';
import { clearVfsDb, loadVfsNodes, saveVfsNodes } from '@/core/vfs/indexedDbAdapter';
import { PORTFOLIO } from '../data/portfolio';
import type { IconKey, VfsMimeType, VfsNode } from '../types/os';

export const VFS_ROOT_PATH = 'C:';
export const VFS_DESKTOP_PATH = 'C:/Desktop';
export const VFS_DOCUMENTS_PATH = 'C:/My Documents';
export const VFS_PROJECTS_PATH = 'C:/Projects';
export const VFS_PICTURES_PATH = 'C:/Pictures';
export const VFS_RECYCLE_PATH = 'C:/Recycle Bin';

const SUPPORTED_TEXT_EXT = /\.(txt|md|json)$/i;
const SUPPORTED_IMAGE_EXT = /\.(png|jpg|jpeg|webp|gif|avif|bmp|svg)$/i;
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
  if (unified === '' || unified === '/' || unified.toUpperCase() === 'C:' || unified.toUpperCase() === 'C:/') {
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

function inferIcon(name: string, type: 'folder' | 'file', mimeType?: VfsMimeType): IconKey {
  if (type === 'folder') {
    return name === 'Recycle Bin' ? 'recycle-bin' : 'folder';
  }
  if (mimeType?.startsWith('image/') || /\.(png|jpg|jpeg|bmp|gif|webp)$/i.test(name)) {
    return 'image-file';
  }
  if (name.toUpperCase().includes('CV')) {
    return 'cv-doc';
  }
  return 'txt-file';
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

function deduplicateFileName(
  parentPath: string,
  originalName: string,
  existingNodes: Record<string, VfsNode>,
): string {
  const clean = originalName.trim().replace(/[\\/]+/g, '') || 'Imported_File.txt';
  if (!existingNodes[joinVfsPath(parentPath, clean)]) {
    return clean;
  }

  const { stem, ext } = splitFileName(clean);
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
  if (/\.md$/i.test(fileName)) return 'text/markdown';
  if (/\.png$/i.test(fileName) || fileType === 'image/png') return 'image/png';
  if (/\.(jpg|jpeg|webp|gif)$/i.test(fileName) || fileType.startsWith('image/')) {
    return 'image/jpeg';
  }
  return 'text/plain';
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

  addFolder(VFS_ROOT_PATH, 'Local Disk (C:)', null, 'my-computer');
  addFolder(VFS_DESKTOP_PATH, 'Desktop', VFS_ROOT_PATH, 'folder');
  addFolder(VFS_DOCUMENTS_PATH, 'My Documents', VFS_ROOT_PATH, 'folder');
  addFolder(VFS_PROJECTS_PATH, 'Projects', VFS_ROOT_PATH, 'folder');
  addFolder(VFS_PICTURES_PATH, 'Pictures', VFS_ROOT_PATH, 'folder');
  addFolder(VFS_RECYCLE_PATH, 'Recycle Bin', VFS_ROOT_PATH, 'recycle-bin');

  addFile(VFS_DESKTOP_PATH, 'README_CV.txt', PORTFOLIO.readmeCvText, 'text/plain', 'cv-doc');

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
  addFile(VFS_PROJECTS_PATH, 'INDEX.txt', `PORTFOLIO PROJECTS\n==================\n\n${projectsOverview}\n`);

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

  return nodes;
}

export interface VfsStoreState {
  nodes: Record<string, VfsNode>;
  hydrated: boolean;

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
  renameNode: (path: string, newName: string) => VfsNode | null;
  deleteNode: (path: string, permanent?: boolean) => void;
  restoreFromRecycleBin: (path: string) => void;
  emptyRecycleBin: () => void;
  resetVfs: () => void;
  resetToDefault: () => void;
  hydrateFromNodes: (nodes: Record<string, VfsNode>) => void;
}

export const useVfsStore = create<VfsStoreState>((set, get) => ({
  nodes: createSeedVfsNodes(),
  hydrated: false,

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

          // Guarantee essential system folders always exist
          const requiredFolders = [
            VFS_ROOT_PATH,
            VFS_DESKTOP_PATH,
            VFS_DOCUMENTS_PATH,
            VFS_PROJECTS_PATH,
            VFS_PICTURES_PATH,
            VFS_RECYCLE_PATH,
          ];
          for (const folderPath of requiredFolders) {
            if (!hydratedMap[folderPath] && seedDefaults[folderPath]) {
              hydratedMap[folderPath] = seedDefaults[folderPath];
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
      const isText = SUPPORTED_TEXT_EXT.test(file.name);
      const isImage = SUPPORTED_IMAGE_EXT.test(file.name);
      if (!isText && !isImage) continue;

      const content = await readHostFileContent(file, isImage ? 'dataUrl' : 'text');
      if (content === null) continue;

      const uniqueName = deduplicateFileName(effectiveParent, file.name, workingNodes);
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
    const nextNodes: Record<string, VfsNode> = {};
    const prefix = `${normalized}/`;

    for (const [key, node] of Object.entries(get().nodes)) {
      if (key === normalized) {
        nextNodes[nextPath] = {
          ...node,
          name: cleanName,
          path: nextPath,
          icon: inferIcon(cleanName, node.type, node.mimeType),
          updatedAt: now,
        };
      } else if (key.startsWith(prefix)) {
        const suffix = key.slice(prefix.length);
        const childNewPath = `${nextPath}/${suffix}`;
        const childParent = node.parentPath
          ? node.parentPath === normalized
            ? nextPath
            : `${nextPath}/${node.parentPath.slice(prefix.length)}`
          : null;
        nextNodes[childNewPath] = {
          ...node,
          path: childNewPath,
          parentPath: childParent,
          updatedAt: now,
        };
      } else {
        nextNodes[key] = node;
      }
    }

    set({ nodes: nextNodes });
    schedulePersist(nextNodes);
    return nextNodes[nextPath] ?? null;
  },

  deleteNode: (path, permanent = false) => {
    const normalized = normalizeVfsPath(path);
    const target = get().nodes[normalized];
    if (!target || target.readOnly) return;

    if (permanent || target.parentPath === VFS_RECYCLE_PATH) {
      const prefix = `${normalized}/`;
      const nextNodes: Record<string, VfsNode> = {};
      for (const [key, node] of Object.entries(get().nodes)) {
        if (key === normalized || key.startsWith(prefix)) continue;
        nextNodes[key] = node;
      }
      set({ nodes: nextNodes });
      schedulePersist(nextNodes);
      return;
    }

    const recycledPath = joinVfsPath(VFS_RECYCLE_PATH, target.name);
    const prefix = `${normalized}/`;
    const nextNodes: Record<string, VfsNode> = {};
    const now = Date.now();

    for (const [key, node] of Object.entries(get().nodes)) {
      if (key === normalized) {
        nextNodes[recycledPath] = {
          ...node,
          path: recycledPath,
          parentPath: VFS_RECYCLE_PATH,
          inRecycleBin: true,
          originalParentPath: target.parentPath ?? VFS_DOCUMENTS_PATH,
          updatedAt: now,
        };
      } else if (key.startsWith(prefix)) {
        const suffix = key.slice(prefix.length);
        const childNewPath = `${recycledPath}/${suffix}`;
        const childParent =
          node.parentPath === normalized
            ? recycledPath
            : `${recycledPath}/${(node.parentPath ?? '').slice(prefix.length)}`;
        nextNodes[childNewPath] = {
          ...node,
          path: childNewPath,
          parentPath: childParent,
          inRecycleBin: true,
          updatedAt: now,
        };
      } else {
        nextNodes[key] = node;
      }
    }

    set({ nodes: nextNodes });
    schedulePersist(nextNodes);
  },

  restoreFromRecycleBin: (path) => {
    const normalized = normalizeVfsPath(path);
    const target = get().nodes[normalized];
    if (!target || target.parentPath !== VFS_RECYCLE_PATH) return;

    const destinationParent =
      target.originalParentPath && get().nodes[target.originalParentPath]
        ? target.originalParentPath
        : VFS_DOCUMENTS_PATH;
    const restoredPath = joinVfsPath(destinationParent, target.name);
    const prefix = `${normalized}/`;
    const nextNodes: Record<string, VfsNode> = {};
    const now = Date.now();

    for (const [key, node] of Object.entries(get().nodes)) {
      if (key === normalized) {
        nextNodes[restoredPath] = {
          ...node,
          path: restoredPath,
          parentPath: destinationParent,
          inRecycleBin: false,
          originalParentPath: undefined,
          updatedAt: now,
        };
      } else if (key.startsWith(prefix)) {
        const suffix = key.slice(prefix.length);
        const childNewPath = `${restoredPath}/${suffix}`;
        const childParent =
          node.parentPath === normalized
            ? restoredPath
            : `${restoredPath}/${(node.parentPath ?? '').slice(prefix.length)}`;
        nextNodes[childNewPath] = {
          ...node,
          path: childNewPath,
          parentPath: childParent,
          inRecycleBin: false,
          updatedAt: now,
        };
      } else {
        nextNodes[key] = node;
      }
    }

    set({ nodes: nextNodes });
    schedulePersist(nextNodes);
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
