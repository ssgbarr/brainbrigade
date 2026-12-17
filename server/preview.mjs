import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fontDir = path.join(__dirname, 'fonts');
const FONT_FILES = [
  'DMSans-Regular.ttf',
  'DMSans-Medium.ttf',
  'DMSans-Bold.ttf',
  'DMSans-ExtraBold.ttf',
  'Fraunces-Bold.ttf',
  'Fraunces-ExtraBold.ttf',
].map((file) => path.join(fontDir, file));

const GAME_META = {
  memory: { name: 'Memory Grid', accent: '#C6E85C' },
  math: { name: 'Number Crunch', accent: '#FF7A4D' },
  focus: { name: 'Colour Clash', accent: '#B7A6FF' },
  sequence: { name: 'Pattern Pulse', accent: '#7CC7F2' },
  reaction: { name: 'Reflex Rush', accent: '#FFD166' },
  words: { name: 'Word Wave', accent: '#F7A8C4' },
};

const DIFFICULTY_LABEL = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
const LEVEL_TITLES = ['Bright Spark', 'Sharp Mind', 'Quick Thinker', 'Focus Pro', 'Strategist', 'Mastermind', 'Brain Legend'];
const BRAND_ACCENT = '#1F6F5C';
const INK = '#1B1A17';
const CREAM = '#FFFDF8';
const SITE_DESCRIPTION =
  'BrainBrigade is a social brain-training app. Play quick memory, math, focus and logic games, team up with friends, earn rewards and share your wins.';

const cardCache = new Map();
const CARD_CACHE_LIMIT = 80;

function first(value) {
  if (Array.isArray(value)) return value[0];
  return value;
}

function cleanText(value, maxLength, fallback = '') {
  const raw = first(value);
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
    .trim();
  return cleaned || fallback;
}

function cleanCode(value) {
  const raw = first(value);
  if (typeof raw !== 'string') return '';
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

function parseNumber(value, min, max) {
  const raw = first(value);
  if (raw === undefined || raw === null || raw === '') return null;
  const number = Number(raw);
  if (!Number.isFinite(number)) return null;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function isTruthy(value) {
  return ['1', 'true', 'yes', 'on'].includes(String(first(value) ?? '').toLowerCase());
}

function isLightColor(hex) {
  const clean = String(hex || '').replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some((value) => Number.isNaN(value))) return false;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.56;
}

function levelTitle(level) {
  return LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, Math.max(0, level - 1))] || LEVEL_TITLES[0];
}

function pts(value) {
  return `${value.toLocaleString('en-US')} pts`;
}

function gameFor(value) {
  const id = cleanText(value, 20).toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(GAME_META, id)) return null;
  return { id, ...GAME_META[id] };
}

function difficultyFor(value) {
  const id = cleanText(value, 12).toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(DIFFICULTY_LABEL, id)) return 'normal';
  return id;
}

function sitePreview() {
  return {
    kind: 'site',
    title: 'BrainBrigade — Train your brain together',
    description: SITE_DESCRIPTION,
    imageAlt: 'BrainBrigade — Sharpen your mind. Together.',
    eyebrow: 'BRAIN TRAINING, WITH YOUR PEOPLE',
    cardTitle: 'Sharpen your mind. Together.',
    stat: '6 games · 3 levels',
    subtitle: 'Quick games for memory, speed, focus, logic, reactions and words.',
    accent: BRAND_ACCENT,
  };
}

function progressPreview(params) {
  const name = cleanText(first(params.name), 18, 'A friend');
  const level = parseNumber(params.level, 1, 99) ?? 1;
  const xp = parseNumber(params.xp, 0, 9_999_999) ?? 0;
  const streak = parseNumber(params.streak, 0, 9_999) ?? 0;
  const badges = parseNumber(params.badges, 0, 99) ?? 0;
  const sessions = parseNumber(params.sessions, 0, 99_999) ?? 0;
  const title = levelTitle(level);
  const xpText = xp.toLocaleString('en-US');
  return {
    kind: 'result',
    title: `${name} is Level ${level} · ${title}`,
    description: `${name} reached Level ${level} on BrainBrigade with ${xpText} XP, a ${streak}-day streak and ${badges} badges. Train your brain together.`,
    imageAlt: `${name} is Level ${level}, ${title}, with ${xpText} XP on BrainBrigade.`,
    eyebrow: 'MY BRAINBRIGADE PROGRESS',
    cardTitle: `${name} is Level ${level} · ${title}`,
    stat: `${xpText} XP`,
    subtitle: `${streak}-day streak · ${badges} badges · ${sessions} sessions`,
    accent: BRAND_ACCENT,
  };
}

function resultPreview(params, game) {
  const name = cleanText(first(params.name), 18, 'A friend');
  const daily = isTruthy(params.daily);
  const difficulty = difficultyFor(params.difficulty);
  const difficultyLabel = DIFFICULTY_LABEL[difficulty];
  const score = parseNumber(params.score, 0, 999_999);
  const accuracy = parseNumber(params.accuracy, 0, 100);
  const accent = game?.accent ?? BRAND_ACCENT;
  const gameName = game?.name ?? 'BrainBrigade';
  const accuracyText = accuracy !== null ? `${accuracy}% accuracy` : '';
  if (!game || score === null) {
    const title = `${name} played ${gameName}`;
    return {
      kind: 'result',
      title,
      description: `${name} played ${gameName} on BrainBrigade. Pick a game, choose a level, and train your brain too.`,
      imageAlt: title,
      eyebrow: 'BRAINBRIGADE RESULT',
      cardTitle: title,
      stat: gameName === 'BrainBrigade' ? 'Your turn' : gameName,
      subtitle: 'Play a quick brain game on BrainBrigade.',
      accent,
    };
  }
  const scoreText = pts(score);
  const title = daily
    ? `${name} scored ${scoreText} in the Daily Challenge`
    : `${name} scored ${scoreText} in ${game.name}`;
  const description = daily
    ? `${name} scored ${scoreText} in the ${game.name} Daily Challenge${accuracyText ? ` with ${accuracyText}` : ''} on BrainBrigade. Think you can beat it?`
    : `${name} scored ${scoreText} in ${game.name} (${difficultyLabel})${accuracyText ? ` with ${accuracyText}` : ''} on BrainBrigade. Think you can beat it?`;
  return {
    kind: 'result',
    title,
    description,
    imageAlt: title,
    eyebrow: daily
      ? `DAILY CHALLENGE · ${game.name.toUpperCase()}`
      : `${game.name.toUpperCase()} · ${difficultyLabel.toUpperCase()} · SOLO RESULT`,
    cardTitle: daily ? `${name} scored ${scoreText} in the Daily Challenge` : `${name} scored ${scoreText} in ${game.name}`,
    stat: scoreText,
    subtitle: `${accuracyText ? `${accuracyText} · ` : ''}Think you can beat it?`,
    accent,
  };
}

function challengePreview(params, game) {
  const name = cleanText(first(params.name), 18, 'A friend');
  const daily = isTruthy(params.daily);
  const difficulty = difficultyFor(params.difficulty);
  const difficultyLabel = DIFFICULTY_LABEL[difficulty];
  const score = parseNumber(params.score, 0, 999_999);
  const accuracy = parseNumber(params.accuracy, 0, 100);
  const accent = game?.accent ?? BRAND_ACCENT;
  const gameName = game?.name ?? 'Daily Challenge';
  const scoreText = score !== null ? pts(score) : '';
  const accuracyText = accuracy !== null ? `${accuracy}% accuracy` : '';
  const title =
    score !== null
      ? daily
        ? `Can you beat ${name}'s ${scoreText} in the Daily Challenge?`
        : `Can you beat ${name}'s ${scoreText} in ${gameName}?`
      : `Can you beat ${name} in ${gameName}?`;
  const description =
    score !== null
      ? `${name} scored ${scoreText} in ${gameName}${daily ? ' Daily Challenge' : ` (${difficultyLabel})`}${accuracyText ? ` with ${accuracyText}` : ''} on BrainBrigade. Open the link and try to beat it.`
      : `${name} wants you to take on ${gameName} on BrainBrigade. Open the link and play.`;
  return {
    kind: 'challenge',
    title,
    description,
    imageAlt: title,
    eyebrow: daily
      ? game
        ? `DAILY CHALLENGE · ${game.name.toUpperCase()} · CHALLENGE`
        : 'DAILY CHALLENGE · CHALLENGE A FRIEND'
      : `CHALLENGE · ${gameName.toUpperCase()} · ${difficultyLabel.toUpperCase()}`,
    cardTitle: `Can you beat ${name}?`,
    stat: scoreText || 'Your turn',
    subtitle: game ? `${game.name} · ${daily ? 'Daily Challenge' : difficultyLabel}` : 'Daily Challenge · Your turn',
    accent,
  };
}

function squadResultPreview(params, room) {
  const team = cleanText(first(params.team) ?? first(params.name), 26, room?.name || 'Our squad');
  const code = cleanCode(first(params.room)) || room?.code || '';
  const game =
    gameFor(params.game) ||
    (room?.selectedGameId && GAME_META[room.selectedGameId]
      ? { id: room.selectedGameId, ...GAME_META[room.selectedGameId] }
      : null);
  const difficulty = cleanText(first(params.difficulty), 12).toLowerCase();
  const difficultyLabel =
    DIFFICULTY_LABEL[difficulty] || (room ? DIFFICULTY_LABEL[room.selectedDifficulty] || 'Normal' : 'Normal');
  const score = parseNumber(params.score, 0, 999_999);
  const accent = game?.accent ?? BRAND_ACCENT;
  const gameName = game?.name ?? 'a squad round';
  const scoreText = score !== null ? pts(score) : '';
  const title =
    game && score !== null
      ? `${team} scored ${scoreText} in ${game.name}`
      : `${team} finished a squad round`;
  const description =
    game && score !== null
      ? `${team} scored ${scoreText} in ${game.name} (${difficultyLabel}) on BrainBrigade.${code ? ` Join the squad with code ${code}.` : ''}`
      : `${team} finished a live squad round on BrainBrigade.${code ? ` Join with code ${code}.` : ''}`;
  return {
    kind: 'squad',
    title,
    description,
    imageAlt: title,
    eyebrow: game
      ? `SQUAD RESULT · ${game.name.toUpperCase()} · ${difficultyLabel.toUpperCase()}`
      : 'SQUAD RESULT · LIVE ROOM',
    cardTitle: title,
    stat: scoreText || 'Team win',
    subtitle: code ? `Join with code ${code} · ${difficultyLabel}` : `${difficultyLabel} squad round`,
    accent,
  };
}

function roomPreview(params, room, code) {
  const roomName = room?.name ? cleanText(room.name, 26, '') : '';
  const members = room ? (Array.isArray(room.members) ? room.members : [...room.members.values()]) : [];
  const online = room ? members.filter((member) => member.connected).length : null;
  const gameId = room?.selectedGameId;
  const game = gameId && GAME_META[gameId] ? { id: gameId, ...GAME_META[gameId] } : null;
  const difficultyLabel = room ? DIFFICULTY_LABEL[room.selectedDifficulty] || 'Normal' : 'Normal';
  const title = roomName ? `Join ${roomName} on BrainBrigade` : 'Join my squad on BrainBrigade';
  const description = roomName
    ? `Squad code ${code}.${online !== null ? ` ${online} ${online === 1 ? 'player' : 'players'} online.` : ''} Play ${game?.name ?? 'brain games'}${game ? ` (${difficultyLabel})` : ''} together in a live room.`
    : `Squad code ${code}. Open the link to join the room and play live brain games with friends.`;
  return {
    kind: 'room',
    title,
    description,
    imageAlt: title,
    eyebrow: `SQUAD ROOM · CODE ${code}`,
    cardTitle: roomName ? `Join ${roomName}` : 'Join my squad',
    stat: code,
    subtitle: room && game ? `${game.name} · ${difficultyLabel}${online !== null ? ` · ${online} online` : ''}` : 'Open the link to join the live room',
    accent: game?.accent ?? BRAND_ACCENT,
  };
}

export function buildPreview(params, options = {}) {
  const source = params || {};
  const getRoom = typeof options.getRoom === 'function' ? options.getRoom : () => null;
  const resultParam = cleanText(first(source.result), 24).toLowerCase();
  const challengeParam = cleanText(first(source.challenge), 24).toLowerCase();
  const code = cleanCode(first(source.room));
  const room = code ? getRoom(code) : null;

  if (resultParam) {
    if (resultParam === 'progress') return progressPreview(source);
    if (resultParam === 'squad') return squadResultPreview(source, room);
    const game = gameFor(resultParam);
    if (game) return resultPreview(source, game);
  }

  if (challengeParam) {
    let challengeGame = gameFor(challengeParam);
    const daily = isTruthy(source.daily) || challengeParam === 'daily';
    if (!challengeGame && challengeParam === 'daily') {
      challengeGame = gameFor(first(source.game));
    }
    if (challengeGame || challengeParam === 'daily') {
      return challengePreview(source, challengeGame);
    }
  }

  if (code) return roomPreview(source, room, code);

  return sitePreview();
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncateText(text, maxChars) {
  const value = String(text ?? '').trim();
  if (value.length <= maxChars) return value;
  return `${value.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

function wrapSvgText(text, maxChars, maxLines) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  let consumed = 0;
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length <= maxChars || !line) {
      line = candidate;
      consumed += 1;
    } else {
      lines.push(line);
      line = word;
      consumed += 1;
      if (lines.length === maxLines) break;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  const truncated = consumed < words.length;
  if (truncated) {
    lines[lines.length - 1] = truncateText(`${lines[lines.length - 1]}…`, maxChars);
  }
  return { lines, truncated };
}

function buildCardSvg(preview) {
  const accent = preview.accent || BRAND_ACCENT;
  const accentInk = isLightColor(accent) ? INK : CREAM;
  const eyebrow = truncateText(String(preview.eyebrow || '').toUpperCase(), 54);
  const stat = truncateText(preview.stat || '', 20);
  const subtitle = truncateText(preview.subtitle || '', 68);

  const titleText = String(preview.cardTitle || preview.title || '');
  let titleSize = titleText.length <= 24 ? 62 : titleText.length <= 38 ? 52 : 48;
  let layout = wrapSvgText(titleText, Math.floor(960 / (titleSize * 0.54)), 2);
  while (layout.truncated && titleSize > 38) {
    titleSize -= 4;
    layout = wrapSvgText(titleText, Math.floor(960 / (titleSize * 0.54)), 2);
  }
  const lineHeight = Math.round(titleSize * 1.12);
  const titleLines = layout.lines;

  const statSize = Math.min(108, Math.max(56, Math.floor(960 / Math.max(4, stat.length * 0.58))));
  const titleStart = 256;
  const titleSvg = titleLines
    .map(
      (line, index) =>
        `<text x="112" y="${titleStart + index * lineHeight}" font-family="Fraunces" font-weight="700" font-size="${titleSize}" fill="${INK}">${escapeXml(line)}</text>`,
    )
    .join('\n    ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <rect width="1200" height="630" fill="${escapeXml(accent)}" />
    <circle cx="1108" cy="18" r="226" fill="#FFFFFF" opacity="0.16" />
    <circle cx="18" cy="626" r="184" fill="#FFFFFF" opacity="0.13" />
    <circle cx="1084" cy="566" r="112" fill="none" stroke="${escapeXml(accentInk)}" stroke-opacity="0.12" stroke-width="3" />
    <circle cx="1084" cy="566" r="160" fill="none" stroke="${escapeXml(accentInk)}" stroke-opacity="0.09" stroke-width="3" />

    <circle cx="84" cy="66" r="27" fill="${CREAM}" />
    <text x="84" y="77" text-anchor="middle" font-family="DM Sans" font-weight="800" font-size="28" fill="${INK}">bb</text>
    <text x="124" y="77" font-family="DM Sans" font-weight="700" font-size="31" fill="${escapeXml(accentInk)}">BrainBrigade</text>
    <text x="1140" y="75" text-anchor="end" font-family="DM Sans" font-weight="500" font-size="22" fill="${escapeXml(accentInk)}" opacity="0.85">Train together</text>

    <rect x="56" y="136" width="1088" height="414" rx="40" fill="${INK}" opacity="0.12" />
    <rect x="56" y="126" width="1088" height="414" rx="40" fill="${CREAM}" />

    <circle cx="120" cy="172" r="7" fill="${escapeXml(accent)}" />
    <text x="138" y="180" font-family="DM Sans" font-weight="700" font-size="22" letter-spacing="1.5" fill="#625B4D">${escapeXml(eyebrow)}</text>

    ${titleSvg}

    <text x="112" y="446" font-family="Fraunces" font-weight="800" font-size="${statSize}" fill="${INK}">${escapeXml(stat)}</text>
    <rect x="112" y="470" width="124" height="10" rx="5" fill="${escapeXml(accent)}" />
    <text x="112" y="512" font-family="DM Sans" font-weight="500" font-size="27" fill="#4B463D">${escapeXml(subtitle)}</text>

    <text x="60" y="595" font-family="DM Sans" font-weight="700" font-size="23" fill="${escapeXml(accentInk)}">Your brain needs a squad.</text>
    <text x="1140" y="594" text-anchor="end" font-family="DM Sans" font-weight="500" font-size="20" fill="${escapeXml(accentInk)}" opacity="0.8">6 games · 3 levels · 1 squad</text>
  </svg>`;
}

export function renderPreviewPng(preview) {
  const svg = buildCardSvg(preview);
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 1200 },
    font: {
      fontFiles: FONT_FILES,
      loadSystemFonts: false,
      defaultFontFamily: 'DM Sans',
    },
  });
  return Buffer.from(resvg.render().asPng());
}

export function getPreviewPng(preview) {
  const key = [preview.eyebrow, preview.cardTitle, preview.stat, preview.subtitle, preview.accent].join('|');
  const cached = cardCache.get(key);
  if (cached) return cached;
  const png = renderPreviewPng(preview);
  if (cardCache.size >= CARD_CACHE_LIMIT) {
    const oldest = cardCache.keys().next().value;
    if (oldest !== undefined) cardCache.delete(oldest);
  }
  cardCache.set(key, png);
  return png;
}

export function injectPreviewHtml(template, preview, options = {}) {
  const origin = options.origin || 'http://localhost';
  const requestUrl = options.url || '/';
  let pageUrl;
  try {
    pageUrl = new URL(requestUrl, origin).toString();
  } catch {
    pageUrl = `${origin}/`;
  }
  let imageUrl;
  try {
    const image = new URL('/og.png', origin);
    image.search = new URL(pageUrl).search;
    imageUrl = image.toString();
  } catch {
    imageUrl = `${origin}/og.png`;
  }
  const title = escapeHtml(preview.title);
  const description = escapeHtml(preview.description);
  const imageAlt = escapeHtml(preview.imageAlt || preview.title);
  const tags = [
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="BrainBrigade" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${escapeHtml(pageUrl)}" />`,
    `<meta property="og:image" content="${escapeHtml(imageUrl)}" />`,
    `<meta property="og:image:secure_url" content="${escapeHtml(imageUrl)}" />`,
    `<meta property="og:image:type" content="image/png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${imageAlt}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${escapeHtml(imageUrl)}" />`,
    `<meta name="twitter:image:alt" content="${imageAlt}" />`,
  ].join('\n    ');

  let html = String(template || '');
  const titleTag = `<title>${title}</title>`;
  if (/<title>[\s\S]*?<\/title>/i.test(html)) {
    html = html.replace(/<title>[\s\S]*?<\/title>/i, titleTag);
  } else {
    html = html.replace(/<\/head>/i, `  ${titleTag}\n</head>`);
  }

  const descriptionTag = `<meta name="description" content="${description}" />`;
  if (/<meta\s+name=["']description["'][^>]*>/i.test(html)) {
    html = html.replace(/<meta\s+name=["']description["'][^>]*>/i, descriptionTag);
  } else {
    html = html.replace(/<\/head>/i, `  ${descriptionTag}\n</head>`);
  }

  if (html.includes('<!--PREVIEW_META-->')) {
    html = html.replace('<!--PREVIEW_META-->', tags);
  } else {
    html = html.replace(/<\/head>/i, `  ${tags}\n</head>`);
  }
  return html;
}
