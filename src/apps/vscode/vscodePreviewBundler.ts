import type { VfsNode } from '@/types/os';

export type VscodeConsoleLevel = 'log' | 'info' | 'warn' | 'error';

export interface VscodeConsoleEntry {
  id: string;
  level: VscodeConsoleLevel;
  args: string[];
  timestamp: string;
  source?: string;
}

export interface BuildVscodePreviewParams {
  projectPath: string;
  entryFile?: string;
  nodes: Record<string, VfsNode>;
  bridgeChannelId?: string;
  standaloneExport?: boolean;
}

export interface BuildVscodePreviewResult {
  html: string;
  entryPath: string;
  warnings: string[];
  title: string;
}

const EXTERNAL_REF_RE = /^(?:[a-zA-Z][a-zA-Z\d+\-.]*:|\/\/|#)/;

function normalizePath(rawPath: string): string {
  const unified = rawPath.trim().replace(/\\/g, '/').replace(/\/+/g, '/');
  if (
    unified === '' ||
    unified === '/' ||
    unified.toUpperCase() === 'C:' ||
    unified.toUpperCase() === 'C:/'
  ) {
    return 'C:';
  }
  const withoutTrailing = unified.endsWith('/') ? unified.slice(0, -1) : unified;
  if (/^[a-zA-Z]:/.test(withoutTrailing)) {
    return `C:${withoutTrailing.slice(2)}`;
  }
  return `C:/${withoutTrailing.replace(/^\/+/, '')}`;
}

function getParentDir(filePath: string): string {
  const normalized = normalizePath(filePath);
  const idx = normalized.lastIndexOf('/');
  return idx <= 1 ? 'C:' : normalized.slice(0, idx);
}

function getBaseName(filePath: string): string {
  const normalized = normalizePath(filePath);
  const idx = normalized.lastIndexOf('/');
  return idx === -1 ? normalized : normalized.slice(idx + 1);
}

function getFileExt(filePath: string): string {
  const base = getBaseName(filePath);
  const dot = base.lastIndexOf('.');
  return dot <= 0 ? '' : base.slice(dot).toLowerCase();
}

function stripQueryAndHash(ref: string): string {
  const hashIdx = ref.indexOf('#');
  const withoutHash = hashIdx >= 0 ? ref.slice(0, hashIdx) : ref;
  const queryIdx = withoutHash.indexOf('?');
  return queryIdx >= 0 ? withoutHash.slice(0, queryIdx) : withoutHash;
}

function resolveRelativeVfsPath(baseDir: string, projectDir: string, rawRef: string): string {
  const cleaned = stripQueryAndHash(rawRef.trim()).replace(/\\/g, '/');
  if (/^[a-zA-Z]:\//.test(cleaned)) {
    return normalizePath(cleaned);
  }

  const anchor = cleaned.startsWith('/') ? normalizePath(projectDir) : normalizePath(baseDir);
  const anchorParts = anchor.split('/').filter(Boolean);
  const drive = anchorParts[0] || 'C:';
  const stack = anchorParts.slice(1);
  const refParts = cleaned.replace(/^\/+/, '').split('/');

  for (const part of refParts) {
    if (!part || part === '.') {
      continue;
    }
    if (part === '..') {
      if (stack.length > 0) {
        stack.pop();
      }
      continue;
    }
    stack.push(part);
  }

  return stack.length > 0 ? `${drive}/${stack.join('/')}` : drive;
}

function buildActiveNodeLookup(nodes: Record<string, VfsNode>): {
  exact: Map<string, VfsNode>;
  lower: Map<string, VfsNode>;
  list: VfsNode[];
} {
  const exact = new Map<string, VfsNode>();
  const lower = new Map<string, VfsNode>();
  const list: VfsNode[] = [];

  for (const node of Object.values(nodes)) {
    if (!node || node.inRecycleBin) {
      continue;
    }
    const norm = normalizePath(node.path);
    exact.set(norm, node);
    lower.set(norm.toLowerCase(), node);
    list.push(node);
  }

  return { exact, lower, list };
}

function findFileNode(
  lookup: { exact: Map<string, VfsNode>; lower: Map<string, VfsNode> },
  candidatePath: string,
): VfsNode | undefined {
  const norm = normalizePath(candidatePath);
  const direct = lookup.exact.get(norm) ?? lookup.lower.get(norm.toLowerCase());
  return direct && direct.type === 'file' ? direct : undefined;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeStyleContent(css: string): string {
  return css.replace(/<\/style/gi, '<\\/style');
}

function escapeScriptContent(js: string): string {
  return js.replace(/<\/script/gi, '<\\/script');
}

function parseAttributes(rawAttrs: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null = attrRe.exec(rawAttrs);
  while (match !== null) {
    const key = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[key] = val;
    match = attrRe.exec(rawAttrs);
  }
  return attrs;
}

function createConsoleBridgeScript(channelId: string, entryLabel: string): string {
  const safeChannel = JSON.stringify(channelId).replace(/</g, '\\u003c');
  const safeEntry = JSON.stringify(entryLabel).replace(/</g, '\\u003c');

  return `<script data-vscode-bridge="true">
(function () {
  var CHANNEL_ID = ${safeChannel};
  var DEFAULT_SOURCE = ${safeEntry};

  function serializeArg(value, depth, seen) {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    var kind = typeof value;
    if (kind === 'string') return value;
    if (kind === 'number' || kind === 'boolean' || kind === 'bigint') return String(value);
    if (kind === 'symbol') return value.toString();
    if (kind === 'function') return '[Function ' + (value.name || 'anonymous') + ']';
    if (value instanceof Error) {
      return value.stack ? String(value.stack) : (value.name + ': ' + value.message);
    }
    if (typeof Node !== 'undefined' && value instanceof Node) {
      return '<' + String(value.nodeName || 'node').toLowerCase() + '>';
    }
    if (depth > 3) return '[Object]';
    if (!seen) seen = [];
    if (seen.indexOf(value) !== -1) return '[Circular]';
    var nextSeen = seen.concat([value]);
    try {
      if (Array.isArray(value)) {
        var items = value.slice(0, 20).map(function (item) {
          return serializeArg(item, depth + 1, nextSeen);
        });
        if (value.length > 20) items.push('...(' + (value.length - 20) + ' more)');
        return '[' + items.join(', ') + ']';
      }
      var keys = Object.keys(value);
      var pairs = keys.slice(0, 20).map(function (k) {
        return k + ': ' + serializeArg(value[k], depth + 1, nextSeen);
      });
      if (keys.length > 20) pairs.push('...');
      return '{' + pairs.join(', ') + '}';
    } catch (_err) {
      return String(value);
    }
  }

  function postEntry(level, args, source) {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            type: 'vscode-console',
            channelId: CHANNEL_ID,
            level: level,
            args: args,
            source: source || DEFAULT_SOURCE
          },
          '*'
        );
      }
    } catch (_err) {
      // Ignore cross-origin postMessage errors.
    }
  }

  ['log', 'info', 'warn', 'error'].forEach(function (level) {
    var original = console[level];
    console[level] = function () {
      var list = [];
      for (var i = 0; i < arguments.length; i += 1) {
        list.push(serializeArg(arguments[i], 0, []));
      }
      postEntry(level, list, DEFAULT_SOURCE);
      if (typeof original === 'function') {
        return original.apply(console, arguments);
      }
      return undefined;
    };
  });

  window.addEventListener('error', function (event) {
    var location = DEFAULT_SOURCE;
    if (event && (event.lineno || event.colno)) {
      location = DEFAULT_SOURCE + ':' + (event.lineno || 0) + ':' + (event.colno || 0);
    }
    var msg = event && event.message ? String(event.message) : 'Uncaught runtime error';
    postEntry('error', [msg], location);
  });

  window.addEventListener('unhandledrejection', function (event) {
    var reason = event && 'reason' in event ? serializeArg(event.reason, 0, []) : 'Unhandled promise rejection';
    postEntry('error', ['UnhandledRejection: ' + reason], 'unhandledrejection');
  });
})();
</script>`;
}

function injectIntoHead(html: string, snippet: string): string {
  const headOpenMatch = /<head(?:\s[^>]*)?>/i.exec(html);
  if (headOpenMatch) {
    const insertAt = headOpenMatch.index + headOpenMatch[0].length;
    return `${html.slice(0, insertAt)}\n${snippet}\n${html.slice(insertAt)}`;
  }

  const htmlOpenMatch = /<html(?:\s[^>]*)?>/i.exec(html);
  if (htmlOpenMatch) {
    const insertAt = htmlOpenMatch.index + htmlOpenMatch[0].length;
    return `${html.slice(0, insertAt)}\n<head>\n${snippet}\n</head>\n${html.slice(insertAt)}`;
  }

  return `${snippet}\n${html}`;
}

function formatInlineMarkdown(escapedText: string): string {
  const codeTokens: string[] = [];
  let text = escapedText.replace(/`([^`]+)`/g, (_match, code: string) => {
    const idx = codeTokens.length;
    codeTokens.push(`<code>${code}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label: string, rawHref: string) => {
    const trimmed = rawHref.trim();
    const safeHref = /^(?:https?:\/\/|mailto:|#|\/|\.)/i.test(trimmed) ? trimmed : '#';
    const targetAttr = /^https?:\/\//i.test(safeHref) ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${safeHref}"${targetAttr}>${label}</a>`;
  });

  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  text = text.replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s).,!?:;])/g, '$1<em>$2</em>');
  text = text.replace(/(^|[\s(])_([^_\n]+)_(?=$|[\s).,!?:;])/g, '$1<em>$2</em>');

  return text.replace(/\u0000CODE(\d+)\u0000/g, (_match, idxStr: string) => {
    const idx = Number(idxStr);
    return codeTokens[idx] ?? '';
  });
}

function renderMarkdownToHtml(source: string): { bodyHtml: string; headingTitle?: string } {
  const normalized = source.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const output: string[] = [];

  let inCodeBlock = false;
  let codeLang = '';
  let codeLines: string[] = [];
  let inUl = false;
  let inOl = false;
  let inBlockquote = false;
  let paragraphLines: string[] = [];
  let headingTitle: string | undefined;

  const flushParagraph = (): void => {
    if (paragraphLines.length === 0) return;
    output.push(`<p>${formatInlineMarkdown(escapeHtml(paragraphLines.join(' ')))}</p>`);
    paragraphLines = [];
  };

  const closeListsAndQuotes = (): void => {
    if (inUl) {
      output.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      output.push('</ol>');
      inOl = false;
    }
    if (inBlockquote) {
      output.push('</blockquote>');
      inBlockquote = false;
    }
  };

  for (const rawLine of lines) {
    const fenceMatch = /^```([\w-]*)\s*$/.exec(rawLine.trim());
    if (fenceMatch) {
      flushParagraph();
      closeListsAndQuotes();
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeLang = fenceMatch[1] || '';
        codeLines = [];
      } else {
        const classAttr = codeLang ? ` class="lang-${escapeHtml(codeLang)}"` : '';
        output.push(`<pre><code${classAttr}>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        inCodeBlock = false;
        codeLang = '';
        codeLines = [];
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      continue;
    }

    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushParagraph();
      closeListsAndQuotes();
      continue;
    }

    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flushParagraph();
      closeListsAndQuotes();
      output.push('<hr>');
      continue;
    }

    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      flushParagraph();
      closeListsAndQuotes();
      const level = headingMatch[1].length;
      const content = headingMatch[2].trim();
      if (!headingTitle && level === 1) {
        headingTitle = content;
      }
      output.push(`<h${level}>${formatInlineMarkdown(escapeHtml(content))}</h${level}>`);
      continue;
    }

    const quoteMatch = /^>\s?(.*)$/.exec(trimmed);
    if (quoteMatch) {
      flushParagraph();
      if (inUl) {
        output.push('</ul>');
        inUl = false;
      }
      if (inOl) {
        output.push('</ol>');
        inOl = false;
      }
      if (!inBlockquote) {
        output.push('<blockquote>');
        inBlockquote = true;
      }
      output.push(`<p>${formatInlineMarkdown(escapeHtml(quoteMatch[1]))}</p>`);
      continue;
    }

    const ulMatch = /^[-*+]\s+(.+)$/.exec(trimmed);
    if (ulMatch) {
      flushParagraph();
      if (inOl) {
        output.push('</ol>');
        inOl = false;
      }
      if (inBlockquote) {
        output.push('</blockquote>');
        inBlockquote = false;
      }
      if (!inUl) {
        output.push('<ul>');
        inUl = true;
      }
      output.push(`<li>${formatInlineMarkdown(escapeHtml(ulMatch[1]))}</li>`);
      continue;
    }

    const olMatch = /^\d+\.\s+(.+)$/.exec(trimmed);
    if (olMatch) {
      flushParagraph();
      if (inUl) {
        output.push('</ul>');
        inUl = false;
      }
      if (inBlockquote) {
        output.push('</blockquote>');
        inBlockquote = false;
      }
      if (!inOl) {
        output.push('<ol>');
        inOl = true;
      }
      output.push(`<li>${formatInlineMarkdown(escapeHtml(olMatch[1]))}</li>`);
      continue;
    }

    closeListsAndQuotes();
    paragraphLines.push(trimmed);
  }

  if (inCodeBlock) {
    const classAttr = codeLang ? ` class="lang-${escapeHtml(codeLang)}"` : '';
    output.push(`<pre><code${classAttr}>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  }
  flushParagraph();
  closeListsAndQuotes();

  return { bodyHtml: output.join('\n'), headingTitle };
}

function buildMarkdownPreviewHtml(fileName: string, content: string): { html: string; title: string } {
  const { bodyHtml, headingTitle } = renderMarkdownToHtml(content);
  const title = headingTitle || fileName;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px 20px;
      background-color: #F4F5F8;
      color: #1A1D24;
      font-family: "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif;
      line-height: 1.65;
    }
    .doc {
      max-width: 760px;
      margin: 0 auto;
      background-color: #FFFFFF;
      border: 1px solid #E2E5EC;
      border-radius: 10px;
      padding: 28px 32px;
    }
    .doc-meta {
      margin: 0 0 16px;
      padding-bottom: 10px;
      border-bottom: 1px solid #EAECEF;
      font-family: "Fragment Mono", Consolas, monospace;
      font-size: 12px;
      color: #61697A;
    }
    h1, h2, h3, h4 {
      color: #111827;
      margin: 1.3em 0 0.5em;
      line-height: 1.3;
    }
    h1 { margin-top: 0; font-size: 24px; border-bottom: 1px solid #EAECEF; padding-bottom: 8px; }
    h2 { font-size: 18px; }
    h3 { font-size: 15px; }
    p { margin: 0.7em 0; font-size: 14px; color: #2B303B; }
    ul, ol { margin: 0.7em 0; padding-left: 22px; font-size: 14px; color: #2B303B; }
    li { margin: 0.3em 0; }
    a { color: #0066B8; text-decoration: underline; }
    code {
      font-family: "Fragment Mono", Consolas, monospace;
      font-size: 12.5px;
      background-color: #F1F3F8;
      color: #1E293B;
      padding: 2px 5px;
      border-radius: 4px;
    }
    pre {
      margin: 14px 0;
      padding: 14px 16px;
      background-color: #1E1E1E;
      color: #E0E0E0;
      border-radius: 8px;
      overflow-x: auto;
    }
    pre code {
      background: transparent;
      color: inherit;
      padding: 0;
      font-size: 12.5px;
    }
    blockquote {
      margin: 14px 0;
      padding: 8px 14px;
      border-left: 3px solid #0066B8;
      background-color: #F7F9FC;
      color: #424B5C;
    }
    blockquote p { margin: 0.25em 0; }
    hr { border: none; border-top: 1px solid #E2E5EC; margin: 20px 0; }
  </style>
</head>
<body>
  <article class="doc">
    <div class="doc-meta">Markdown Preview: ${escapeHtml(fileName)}</div>
    ${bodyHtml}
  </article>
</body>
</html>`;

  return { html, title };
}

function buildJsRunnerHtml(fileName: string, entryPath: string, code: string): { html: string; title: string } {
  const title = `JS Runner - ${fileName}`;
  const safeCode = escapeScriptContent(code);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      background-color: #181818;
      color: #E0E0E0;
      font-family: "Fragment Mono", Consolas, monospace;
      font-size: 13px;
    }
    .runner {
      max-width: 780px;
      margin: 0 auto;
      background-color: #1E1E1E;
      border: 1px solid #2B2B2B;
      border-radius: 8px;
      overflow: hidden;
    }
    .runner-header {
      padding: 10px 14px;
      background-color: #252526;
      border-bottom: 1px solid #2B2B2B;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 12px;
    }
    .runner-badge {
      padding: 2px 8px;
      border-radius: 4px;
      background-color: #0066B8;
      color: #FFFFFF;
      font-weight: 700;
    }
    .runner-output {
      list-style: none;
      margin: 0;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-height: 160px;
    }
    .line-log { color: #D4D4D4; }
    .line-info { color: #7AB8FF; }
    .line-warn { color: #F2C94C; }
    .line-error { color: #F48771; }
    .line-empty { color: #858585; }
  </style>
</head>
<body>
  <section class="runner">
    <header class="runner-header">
      <span>${escapeHtml(entryPath)}</span>
      <span class="runner-badge">JS Runner</span>
    </header>
    <ul id="runnerOutput" class="runner-output">
      <li class="line-empty">Executing script...</li>
    </ul>
  </section>
  <script>
    (function () {
      var listEl = document.getElementById('runnerOutput');
      var hasOutput = false;
      function appendLine(level, args) {
        if (!hasOutput) {
          listEl.innerHTML = '';
          hasOutput = true;
        }
        var li = document.createElement('li');
        li.className = 'line-' + level;
        var text = Array.prototype.slice.call(args).map(function (item) {
          if (typeof item === 'string') return item;
          try { return JSON.stringify(item); } catch (_e) { return String(item); }
        }).join(' ');
        li.textContent = '[' + level + '] ' + text;
        listEl.appendChild(li);
      }
      ['log', 'info', 'warn', 'error'].forEach(function (level) {
        var prev = console[level];
        console[level] = function () {
          appendLine(level, arguments);
          if (typeof prev === 'function') {
            return prev.apply(console, arguments);
          }
          return undefined;
        };
      });
      window.__vscodeRunnerDone = function () {
        if (!hasOutput) {
          listEl.innerHTML = '<li class="line-empty">Script finished with no console output.</li>';
        }
      };
    })();
  </script>
  <script data-vfs="${escapeHtml(entryPath)}">
try {
${safeCode}
} catch (err) {
  console.error(err);
} finally {
  if (typeof window.__vscodeRunnerDone === 'function') {
    window.__vscodeRunnerDone();
  }
}
  </script>
</body>
</html>`;

  return { html, title };
}

function buildPlainTextPreviewHtml(fileName: string, entryPath: string, content: string): { html: string; title: string } {
  const title = `Preview - ${fileName}`;
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <style>
    body {
      margin: 0;
      padding: 20px;
      background-color: #181818;
      color: #E0E0E0;
      font-family: "Fragment Mono", Consolas, monospace;
      font-size: 13px;
    }
    .meta {
      margin-bottom: 12px;
      color: #858585;
      font-size: 12px;
    }
    pre {
      margin: 0;
      padding: 16px;
      background-color: #1E1E1E;
      border: 1px solid #2B2B2B;
      border-radius: 8px;
      overflow-x: auto;
      line-height: 1.55;
      white-space: pre-wrap;
      word-break: break-word;
    }
  </style>
</head>
<body>
  <div class="meta">${escapeHtml(entryPath)}</div>
  <pre><code>${escapeHtml(content)}</code></pre>
</body>
</html>`;

  return { html, title };
}

function buildMissingProjectHtml(projectPath: string, detail: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Live Preview Unavailable</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background-color: #F4F5F8;
      color: #1A1D24;
      font-family: "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif;
    }
    .box {
      max-width: 440px;
      width: 100%;
      background-color: #FFFFFF;
      border: 1px solid #DDE2EC;
      border-radius: 10px;
      padding: 22px;
    }
    h1 { margin: 0 0 8px; font-size: 17px; }
    p { margin: 6px 0; font-size: 13px; color: #525866; line-height: 1.5; }
    code {
      font-family: "Fragment Mono", Consolas, monospace;
      font-size: 12px;
      background-color: #F1F3F8;
      padding: 2px 6px;
      border-radius: 4px;
    }
  </style>
</head>
<body>
  <section class="box">
    <h1>No previewable entry file found</h1>
    <p>${escapeHtml(detail)}</p>
    <p>Workspace folder: <code>${escapeHtml(projectPath)}</code></p>
  </section>
</body>
</html>`;
}

function resolveEntryNode(
  projectDir: string,
  entryFile: string | undefined,
  lookup: { exact: Map<string, VfsNode>; lower: Map<string, VfsNode>; list: VfsNode[] },
  warnings: string[],
): VfsNode | undefined {
  if (entryFile && entryFile.trim()) {
    const requested = resolveRelativeVfsPath(projectDir, projectDir, entryFile);
    const exactMatch = findFileNode(lookup, requested);
    if (exactMatch) {
      return exactMatch;
    }
    warnings.push(`Entry file "${entryFile}" was not found in ${projectDir}; falling back to project discovery.`);
  }

  const defaultIndex = findFileNode(lookup, `${projectDir}/index.html`);
  if (defaultIndex) {
    return defaultIndex;
  }

  const projectPrefix = `${projectDir.toLowerCase()}/`;
  const filesInProject = lookup.list
    .filter((node) => node.type === 'file' && normalizePath(node.path).toLowerCase().startsWith(projectPrefix))
    .sort((a, b) => a.path.localeCompare(b.path));

  const directHtml = filesInProject.find(
    (node) =>
      normalizePath(node.parentPath ?? '').toLowerCase() === projectDir.toLowerCase() &&
      /\.html?$/i.test(node.name),
  );
  if (directHtml) return directHtml;

  const anyHtml = filesInProject.find((node) => /\.html?$/i.test(node.name));
  if (anyHtml) return anyHtml;

  const anyMd = filesInProject.find((node) => /\.(?:md|markdown)$/i.test(node.name));
  if (anyMd) return anyMd;

  const anyJs = filesInProject.find((node) => /\.(?:js|mjs)$/i.test(node.name));
  if (anyJs) return anyJs;

  return filesInProject[0];
}

function bundleHtmlDocument(
  rawHtml: string,
  entryPath: string,
  projectDir: string,
  lookup: { exact: Map<string, VfsNode>; lower: Map<string, VfsNode> },
  warnings: string[],
): { html: string; title: string } {
  const entryDir = getParentDir(entryPath);

  const resolveAssetNode = (ref: string): { resolvedPath: string; node?: VfsNode } => {
    const primaryPath = resolveRelativeVfsPath(entryDir, projectDir, ref);
    const primaryNode = findFileNode(lookup, primaryPath);
    if (primaryNode) {
      return { resolvedPath: normalizePath(primaryNode.path), node: primaryNode };
    }
    if (entryDir.toLowerCase() !== projectDir.toLowerCase()) {
      const rootFallbackPath = resolveRelativeVfsPath(projectDir, projectDir, ref);
      const rootNode = findFileNode(lookup, rootFallbackPath);
      if (rootNode) {
        return { resolvedPath: normalizePath(rootNode.path), node: rootNode };
      }
    }
    return { resolvedPath: primaryPath, node: undefined };
  };

  let bundled = rawHtml.replace(/<link\b([^>]*?)\/?>/gi, (fullMatch, rawAttrs: string) => {
    const attrs = parseAttributes(rawAttrs);
    const rel = (attrs.rel || '').toLowerCase();
    const href = attrs.href;
    if (!rel.split(/\s+/).includes('stylesheet') || !href || EXTERNAL_REF_RE.test(href.trim())) {
      return fullMatch;
    }
    const { resolvedPath, node } = resolveAssetNode(href);
    if (!node) {
      warnings.push(`Missing stylesheet "${href}" (resolved to ${resolvedPath}).`);
      return `<!-- Missing stylesheet: ${escapeHtml(href)} -->`;
    }
    const cssText = escapeStyleContent(node.content ?? '');
    return `<style data-vfs="${escapeHtml(resolvedPath)}">\n${cssText}\n</style>`;
  });

  bundled = bundled.replace(
    /<script\b([^>]*?)>([\s\S]*?)<\/script>/gi,
    (fullMatch, rawAttrs: string) => {
      const attrs = parseAttributes(rawAttrs);
      const src = attrs.src;
      if (!src || EXTERNAL_REF_RE.test(src.trim())) {
        return fullMatch;
      }
      const { resolvedPath, node } = resolveAssetNode(src);
      if (!node) {
        warnings.push(`Missing script "${src}" (resolved to ${resolvedPath}).`);
        return `<!-- Missing script: ${escapeHtml(src)} -->`;
      }
      const typeAttr = attrs.type ? ` type="${escapeHtml(attrs.type)}"` : '';
      const jsText = escapeScriptContent(node.content ?? '');
      return `<script${typeAttr} data-vfs="${escapeHtml(resolvedPath)}">\n${jsText}\n</script>`;
    },
  );

  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(bundled);
  const title = titleMatch ? titleMatch[1].trim() : getBaseName(entryPath);

  return { html: bundled, title: title || getBaseName(entryPath) };
}

export function buildVscodePreviewDocument(
  params: BuildVscodePreviewParams,
): BuildVscodePreviewResult {
  const { projectPath, entryFile, nodes, bridgeChannelId, standaloneExport = false } = params;
  const warnings: string[] = [];
  const lookup = buildActiveNodeLookup(nodes);

  const normalizedProjectInput = normalizePath(projectPath);
  const directProjectNode =
    lookup.exact.get(normalizedProjectInput) ??
    lookup.lower.get(normalizedProjectInput.toLowerCase());

  const projectDir =
    directProjectNode && directProjectNode.type === 'file'
      ? getParentDir(directProjectNode.path)
      : normalizedProjectInput;

  const effectiveEntryFile =
    entryFile ??
    (directProjectNode && directProjectNode.type === 'file' ? directProjectNode.name : undefined);

  const entryNode = resolveEntryNode(projectDir, effectiveEntryFile, lookup, warnings);

  if (!entryNode) {
    const fallbackEntryPath = `${projectDir}/${effectiveEntryFile || 'index.html'}`;
    warnings.push(`No runnable file found inside ${projectDir}.`);
    let missingHtml = buildMissingProjectHtml(
      projectDir,
      'Create an index.html, README.md, or app.js file in this project folder to launch Live Preview.',
    );
    if (!standaloneExport && bridgeChannelId) {
      missingHtml = injectIntoHead(
        missingHtml,
        createConsoleBridgeScript(bridgeChannelId, getBaseName(fallbackEntryPath)),
      );
    }
    return {
      html: missingHtml,
      entryPath: fallbackEntryPath,
      warnings,
      title: 'Live Preview Unavailable',
    };
  }

  const entryPath = normalizePath(entryNode.path);
  const fileName = entryNode.name;
  const ext = getFileExt(entryPath);
  const rawContent = entryNode.content ?? '';

  let html: string;
  let title: string;

  if (ext === '.html' || ext === '.htm') {
    const bundled = bundleHtmlDocument(rawContent, entryPath, projectDir, lookup, warnings);
    html = bundled.html;
    title = bundled.title;
  } else if (ext === '.md' || ext === '.markdown') {
    const md = buildMarkdownPreviewHtml(fileName, rawContent);
    html = md.html;
    title = md.title;
  } else if (ext === '.js' || ext === '.mjs') {
    const runner = buildJsRunnerHtml(fileName, entryPath, rawContent);
    html = runner.html;
    title = runner.title;
  } else {
    const plain = buildPlainTextPreviewHtml(fileName, entryPath, rawContent);
    html = plain.html;
    title = plain.title;
  }

  if (!standaloneExport && bridgeChannelId) {
    html = injectIntoHead(html, createConsoleBridgeScript(bridgeChannelId, fileName));
  }

  return {
    html,
    entryPath,
    warnings,
    title,
  };
}

export function openPreviewInNewTab(html: string): boolean {
  if (typeof window === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return false;
  }

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const opened = window.open(blobUrl, '_blank');

  if (!opened) {
    URL.revokeObjectURL(blobUrl);
    return false;
  }

  try {
    opened.opener = null;
  } catch {
    // Ignore if browser disallows mutating opener.
  }

  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 60_000);

  return true;
}

export function downloadSingleFileHtml(html: string, filename: string): void {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined'
  ) {
    return;
  }

  const cleaned = filename.trim().replace(/[<>:"/\\|?*]+/g, '-') || 'preview.html';
  const safeFilename = /\.html?$/i.test(cleaned) ? cleaned : `${cleaned}.html`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = safeFilename;
  anchor.style.display = 'none';

  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 1_000);
}
