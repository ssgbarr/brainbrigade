import type { SharePayload } from '../types';

export interface ShareLinkOptions {
  room?: string | null;
  result?: string;
  challenge?: string;
  game?: string;
  difficulty?: string;
  score?: number;
  accuracy?: number;
  name?: string;
  daily?: boolean;
  seed?: number;
  level?: number;
  xp?: number;
  streak?: number;
  badges?: number;
  sessions?: number;
  team?: string;
}

export function appUrl(options?: string | ShareLinkOptions | null): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  const values: ShareLinkOptions = typeof options === 'string' ? { room: options } : options ?? {};
  const params = new URLSearchParams();
  const set = (key: string, value: string | number | null | undefined) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  };
  if (values.room) params.set('room', values.room.toUpperCase());
  set('result', values.result);
  set('challenge', values.challenge);
  set('game', values.game);
  set('difficulty', values.difficulty);
  set('score', values.score);
  set('accuracy', values.accuracy);
  set('name', values.name);
  if (values.daily) params.set('daily', '1');
  set('seed', values.seed);
  set('level', values.level);
  set('xp', values.xp);
  set('streak', values.streak);
  set('badges', values.badges);
  set('sessions', values.sessions);
  set('team', values.team);
  const query = params.toString();
  if (query) url.search = query;
  return url.toString();
}

export function shareText(payload: SharePayload): string {
  return `${payload.caption}\n${payload.url ?? appUrl()}`;
}

/** Pick dark or light text for a coloured background. */
export function isLightColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some((value) => Number.isNaN(value))) return true;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.56;
}

export function accentTextColor(hex: string): string {
  return isLightColor(hex) ? '#1B1A17' : '#FFFDF8';
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* Fall through to the older copy method. */
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth || !line) {
      line = test;
    } else {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (lines.length === maxLines && words.length > 0) {
    const joinedWords = lines.join(' ').split(/\s+/).length;
    if (joinedWords < words.length) {
      let last = lines[maxLines - 1];
      while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
      lines[maxLines - 1] = `${last.replace(/[\s,.;:]+$/, '')}…`;
    }
  }
  return lines;
}

/** Draw a square, social-ready result card on a canvas. */
export async function renderShareImage(payload: SharePayload): Promise<HTMLCanvasElement> {
  try {
    await document.fonts.ready;
  } catch {
    /* Fonts may not be ready. The fallback fonts still work. */
  }

  const size = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const display = '"Fraunces Variable", "Fraunces", Georgia, serif';
  const body = '"DM Sans Variable", "DM Sans", system-ui, sans-serif';
  const ink = '#1B1A17';
  const cream = '#FFFDF8';
  const accent = payload.accent || '#FF6B3D';
  const accentText = accentTextColor(accent);

  // Background + playful shapes.
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.arc(965, 42, 265, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(28, 1040, 215, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(27, 26, 23, 0.14)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(1020, 1020, 120 + i * 46, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Brand row.
  ctx.fillStyle = cream;
  ctx.beginPath();
  ctx.arc(110, 98, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1B1A17';
  ctx.font = `800 34px ${body}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('bb', 110, 100);
  ctx.textAlign = 'left';
  ctx.fillStyle = accentText;
  ctx.font = `700 42px ${body}`;
  ctx.fillText('BrainBrigade', 156, 100);
  ctx.textAlign = 'right';
  ctx.font = `600 27px ${body}`;
  ctx.globalAlpha = 0.86;
  ctx.fillText('Train together', 1008, 100);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  // Main card.
  ctx.save();
  ctx.shadowColor = 'rgba(27, 26, 23, 0.22)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 18;
  roundedRect(ctx, 72, 172, 936, 748, 56);
  ctx.fillStyle = cream;
  ctx.fill();
  ctx.restore();

  // Measure first so the text sits in the middle of the card.
  const titleFont = `700 76px ${display}`;
  ctx.font = titleFont;
  const titleLines = wrapLines(ctx, payload.title, 812, 2);
  const subtitleFont = `500 33px ${body}`;
  ctx.font = subtitleFont;
  const subtitleLines = wrapLines(ctx, payload.subtitle, 812, 2);
  const titleHeight = 96 + (titleLines.length - 1) * 82;
  const scoreOffset = titleHeight + 148;
  const textEnd = scoreOffset + 94 + (subtitleLines.length - 1) * 44 + 10;
  const contentHeight = Math.max(textEnd, scoreOffset + 40);
  const top = 172 + Math.max(56, (748 - contentHeight) / 2);

  // Eyebrow.
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(132, top + 16, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#625B4D';
  ctx.font = `700 27px ${body}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(payload.eyebrow.toUpperCase(), 156, top + 17);

  // Title.
  ctx.fillStyle = ink;
  ctx.font = titleFont;
  ctx.textBaseline = 'alphabetic';
  let cursorY = top + 96;
  for (const line of titleLines) {
    ctx.fillText(line, 128, cursorY);
    cursorY += 82;
  }

  // Score.
  const scoreBase = top + scoreOffset;
  ctx.fillStyle = ink;
  ctx.font = `800 132px ${display}`;
  let scoreSize = 132;
  while (ctx.measureText(payload.score).width > 820 && scoreSize > 64) {
    scoreSize -= 6;
    ctx.font = `800 ${scoreSize}px ${display}`;
  }
  ctx.fillText(payload.score, 124, scoreBase);
  const scoreWidth = Math.min(820, ctx.measureText(payload.score).width);
  roundedRect(ctx, 128, scoreBase + 26, Math.min(scoreWidth, 240), 12, 6);
  ctx.fillStyle = accent;
  ctx.fill();

  // Subtitle.
  ctx.fillStyle = '#4B463D';
  ctx.font = subtitleFont;
  let subY = scoreBase + 94;
  for (const line of subtitleLines) {
    ctx.fillText(line, 128, subY);
    subY += 44;
  }

  // Footer.
  ctx.fillStyle = accentText;
  ctx.font = `600 32px ${body}`;
  ctx.fillText('Your brain needs a squad.', 76, 1016);
  ctx.textAlign = 'right';
  ctx.globalAlpha = 0.86;
  ctx.font = `700 29px ${body}`;
  ctx.fillText('6 games · 3 levels · 1 squad', 1006, 1016);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  return canvas;
}

export async function downloadShareImage(payload: SharePayload, fileName = 'brainbrigade-result.png'): Promise<boolean> {
  try {
    const canvas = await renderShareImage(payload);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return false;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch {
    return false;
  }
}
