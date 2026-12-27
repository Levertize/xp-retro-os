import {
  CHIBI_PROFILE_LIST,
  EDITORIAL_LIGHT_TOKENS,
  FALLBACK_GITHUB_REPOS,
  RECAP_BUILT_IN_APPS_COUNT,
  RECAP_PROFILE_SUMMARY,
  RECAP_PROJECTS,
  RECAP_TOTAL_TECH_COUNT,
} from '@/apps/recap/recapData';

export interface RecapCardExportParams {
  repoCount: number;
  computerName: string;
}

const CARD_WIDTH = 1200;
const CARD_HEIGHT = 675;
const OUTPUT_FILENAME = 'Iqbal_Who_Am_I_2026.png';

const FONT_DISPLAY = '"Plus Jakarta Sans", "PT Sans", Tahoma, sans-serif';
const FONT_BODY = '"PT Sans", Tahoma, sans-serif';
const FONT_MONO = '"Fragment Mono", "Consolas", monospace';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function loadChibiSpriteWithFallback(
  recapUrl: string,
  fallbackUrl: string,
): Promise<HTMLImageElement | null> {
  const primary = await loadImage(recapUrl);
  if (primary) return primary;
  return loadImage(fallbackUrl);
}

async function waitForFontsBriefly(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.ready) return;
  await Promise.race([
    document.fonts.ready.then(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, 250)),
  ]);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawHairline(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string = EDITORIAL_LIGHT_TOKENS.hairline,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x1 + 0.5, y1 + 0.5);
  ctx.lineTo(x2 + 0.5, y2 + 0.5);
  ctx.stroke();
  ctx.restore();
}

function triggerDownloadFromBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadRecapCardPng(params: RecapCardExportParams): Promise<boolean> {
  if (typeof document === 'undefined') return false;

  await waitForFontsBriefly();

  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const T = EDITORIAL_LIGHT_TOKENS;

  // 1. Warm Editorial Light Gallery Paper Canvas
  ctx.fillStyle = T.canvas;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Subtle architectural outer hairline border (1px crisp)
  ctx.strokeStyle = T.hairline;
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, 20.5, 20.5, CARD_WIDTH - 41, CARD_HEIGHT - 41, 10);
  ctx.stroke();

  // 2. Quiet Top Editorial Masthead
  ctx.fillStyle = T.accent;
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.fillText('WHO AM I / 2026', 56, 58);

  const brandWidth = ctx.measureText('WHO AM I / 2026').width;
  ctx.fillStyle = T.muted;
  ctx.font = `400 13px ${FONT_MONO}`;
  ctx.fillText(`  /  ${RECAP_PROFILE_SUMMARY.handle}`, 56 + brandWidth, 58);

  const computerLabel = params.computerName || RECAP_PROFILE_SUMMARY.computerName;
  ctx.textAlign = 'right';
  ctx.fillStyle = T.muted;
  ctx.font = `400 12px ${FONT_MONO}`;
  ctx.fillText(`${computerLabel}  /  WINDOWS XP PORTFOLIO OS`, CARD_WIDTH - 56, 58);
  ctx.textAlign = 'left';

  drawHairline(ctx, 56, 76, CARD_WIDTH - 56, 76);

  // 3. Open Editorial Identity Block
  ctx.fillStyle = T.accent;
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.fillText('INTERACTIVE PROFILE  /  UNIVERSITAS MUHAMMADIYAH PURWOKERTO', 56, 114);

  ctx.fillStyle = T.ink;
  ctx.font = `800 44px ${FONT_DISPLAY}`;
  ctx.fillText(RECAP_PROFILE_SUMMARY.fullName, 56, 166);

  ctx.fillStyle = T.muted;
  ctx.font = `400 17px ${FONT_BODY}`;
  ctx.fillText(
    `${RECAP_PROFILE_SUMMARY.role}  /  ${RECAP_PROFILE_SUMMARY.location}`,
    56,
    198,
  );

  // 4. Unboxed Typographic Telemetry Row (4 Columns Separated by 1px Hairlines)
  const safeRepos =
    Number.isFinite(params.repoCount) && params.repoCount > 0
      ? Math.round(params.repoCount)
      : FALLBACK_GITHUB_REPOS;

  const stats: ReadonlyArray<{ value: string; label: string; isAccent?: boolean }> = [
    { value: `${safeRepos}+`, label: 'Public GitHub Repos' },
    { value: String(RECAP_PROJECTS.length), label: 'Featured Projects', isAccent: true },
    { value: String(RECAP_TOTAL_TECH_COUNT), label: 'Core Technologies' },
    { value: String(RECAP_BUILT_IN_APPS_COUNT), label: 'Built-in XP Apps' },
  ];

  const statsTop = 224;
  const statsBottom = 326;
  const contentWidth = CARD_WIDTH - 112;
  const colWidth = contentWidth / stats.length;

  drawHairline(ctx, 56, statsTop, CARD_WIDTH - 56, statsTop);
  drawHairline(ctx, 56, statsBottom, CARD_WIDTH - 56, statsBottom);

  stats.forEach((stat, idx) => {
    const colX = 56 + idx * colWidth;
    if (idx > 0) {
      drawHairline(ctx, colX, statsTop + 16, colX, statsBottom - 16);
    }
    const textX = idx === 0 ? colX : colX + 24;

    ctx.fillStyle = stat.isAccent ? T.accent : T.ink;
    ctx.font = `800 40px ${FONT_DISPLAY}`;
    ctx.fillText(stat.value, textX, statsTop + 56);

    ctx.fillStyle = T.muted;
    ctx.font = `400 14px ${FONT_BODY}`;
    ctx.fillText(stat.label, textX, statsTop + 82);
  });

  // 5. Core Stack Pills & Quiet Featured Builds Line
  ctx.fillStyle = T.muted;
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillText('CORE STACK HIGHLIGHTS', 56, 356);

  let pillX = 56;
  const pillY = 368;
  ctx.font = `400 13px ${FONT_BODY}`;

  for (const tech of RECAP_PROFILE_SUMMARY.topStackPreview) {
    const textW = ctx.measureText(tech).width;
    const pillW = Math.ceil(textW + 26);
    if (pillX + pillW > CARD_WIDTH - 56) break;

    ctx.fillStyle = T.white;
    drawRoundedRect(ctx, pillX, pillY, pillW, 28, 14);
    ctx.fill();
    ctx.strokeStyle = T.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = T.ink;
    ctx.fillText(tech, pillX + 13, pillY + 19);
    pillX += pillW + 8;
  }

  const featuredIndexText = RECAP_PROJECTS.map((project) => project.name).join('  /  ');
  ctx.fillStyle = T.muted;
  ctx.font = `400 12px ${FONT_BODY}`;
  ctx.fillText(featuredIndexText, 56, 418, CARD_WIDTH - 112);

  // 6. Open Editorial Chibi Cast Stage (#F3F1EA surface, 1px #E4E0D6 border)
  const stageX = 56;
  const stageY = 438;
  const stageW = CARD_WIDTH - 112;
  const stageH = 156;

  ctx.fillStyle = T.surface;
  drawRoundedRect(ctx, stageX, stageY, stageW, stageH, 10);
  ctx.fill();
  ctx.strokeStyle = T.hairline;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = T.muted;
  ctx.font = `400 11px ${FONT_MONO}`;
  ctx.fillText('CHIBI CAST: YUI / MIO / RITSU / MUGI / AZUSA', stageX + 20, stageY + 24);

  ctx.textAlign = 'right';
  ctx.fillStyle = T.accent;
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillText('ENCORE STAGE', stageX + stageW - 20, stageY + 24);
  ctx.textAlign = 'left';

  const loadedSprites = await Promise.all(
    CHIBI_PROFILE_LIST.map((chibi) =>
      loadChibiSpriteWithFallback(chibi.recapSprite, chibi.fallbackSprite),
    ),
  );

  const innerStageW = stageW - 80;
  const slotWidth = innerStageW / CHIBI_PROFILE_LIST.length;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  CHIBI_PROFILE_LIST.forEach((chibi, idx) => {
    const sprite = loadedSprites[idx];
    const centerX = stageX + 40 + slotWidth * idx + slotWidth / 2;

    // Subtle soft ground oval beneath chibi feet
    ctx.save();
    ctx.fillStyle = T.hairline;
    ctx.beginPath();
    ctx.ellipse(centerX, stageY + 118, 28, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (sprite) {
      const targetSize = 86;
      const aspect = sprite.width > 0 && sprite.height > 0 ? sprite.width / sprite.height : 1;
      const drawW = aspect >= 1 ? targetSize : Math.round(targetSize * aspect);
      const drawH = aspect >= 1 ? Math.round(targetSize / aspect) : targetSize;
      ctx.drawImage(
        sprite,
        Math.round(centerX - drawW / 2),
        Math.round(stageY + 34 + (84 - drawH)),
        drawW,
        drawH,
      );
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = chibi.accentHex;
    ctx.font = `700 12px ${FONT_MONO}`;
    ctx.fillText(chibi.shortName.toUpperCase(), centerX, stageY + 140);
  });

  ctx.restore();
  ctx.textAlign = 'left';

  // 7. Quiet Footer Metadata Line
  ctx.fillStyle = T.muted;
  ctx.font = `400 12px ${FONT_MONO}`;
  ctx.fillText('github.com/Levertize  /  linkedin.com/in/iqballdwi', 56, 628);

  ctx.textAlign = 'right';
  ctx.fillStyle = T.muted;
  ctx.font = `400 12px ${FONT_BODY}`;
  ctx.fillText('Who Am I Interactive Profile  /  Windows XP Portfolio OS', CARD_WIDTH - 56, 628);
  ctx.textAlign = 'left';

  // 8. Trigger Real PNG File Download
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) {
        triggerDownloadFromBlob(blob, OUTPUT_FILENAME);
        resolve(true);
        return;
      }

      try {
        const dataUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = OUTPUT_FILENAME;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        resolve(true);
      } catch {
        resolve(false);
      }
    }, 'image/png');
  });
}
