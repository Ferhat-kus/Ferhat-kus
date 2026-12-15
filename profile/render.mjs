import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const root = path.resolve(import.meta.dirname, '..');
const config = JSON.parse(await fs.readFile(path.join(root, 'profile/config.json'), 'utf8'));

// --- load data (real or sample) ---
let data = null;
try {
  data = JSON.parse(await fs.readFile(path.join(root, 'profile/data/github.json'), 'utf8'));
} catch {}
const sample = !data;
if (!data) {
  // sample data shaped like real
  const days = [];
  const start = new Date(); start.setDate(start.getDate() - 364);
  for (let i = 0; i < 365; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const count = Math.random() < 0.35 ? 0 : Math.floor(Math.random() * 12) + 1;
    days.push({ date: d.toISOString().slice(0,10), contributionCount: count, weekday: d.getDay() });
  }
  data = {
    sample: true,
    username: config.username,
    name: config.name,
    followers: 17,
    publicRepos: 20,
    totalStars: 6,
    totalCommits: 420,
    totalPRs: 18,
    totalIssues: 12,
    totalContributions: days.reduce((a,d)=>a+d.contributionCount,0),
    currentStreak: 4,
    longestStreak: 17,
    longestStreakStart: days[100]?.date,
    longestStreakEnd: days[116]?.date,
    languages: [
      { name: 'TypeScript', color: '#3178c6', percent: 38 },
      { name: 'Vue', color: '#41b883', percent: 24 },
      { name: 'JavaScript', color: '#f1e05a', percent: 18 },
      { name: 'Dart', color: '#00B4AB', percent: 10 },
      { name: 'Java', color: '#b07219', percent: 6 },
      { name: 'Python', color: '#3572A5', percent: 4 },
    ],
    contributionDays: days
  };
}

// --- themes ---
const themes = {
  dark: {
    name: 'dark',
    bg: '#0d1117',
    bg2: '#161b22',
    border: '#30363d',
    text: '#e6edf3',
    muted: '#8b949e',
    dim: '#484f58',
    accent: '#39d353',
    accent2: '#2ea043',
    accentDim: '#1a4a2e',
    empty: '#161b22',
    levels: ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'],
    // avatar shades (dark on light feel -> in dark mode lighter = higher)
    avatarShades: ['#0d1117','#0e4429','#006d32','#26a641','#39d353','#7ee787','#aff5b4'],
  },
  light: {
    name: 'light',
    bg: '#ffffff',
    bg2: '#f6f8fa',
    border: '#d0d7de',
    text: '#1f2328',
    muted: '#656d76',
    dim: '#8c959f',
    accent: '#1a7f37',
    accent2: '#2da44e',
    accentDim: '#aceebb',
    empty: '#ebedf0',
    levels: ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'],
    avatarShades: ['#ffffff','#9be9a8','#40c463','#30a14e','#216e39','#1a7f37','#0e4429'],
  }
};

// --- font handling ---
let fontB64 = null;
async function loadFont(subsetText) {
  // Try to find JetBrains Mono TTF locally or download
  const candidates = [
    '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf',
    '/usr/share/fonts/jetbrains-mono/JetBrainsMono-Regular.ttf',
    '/usr/share/fonts/TTF/JetBrainsMono-Regular.ttf',
    '/usr/share/fonts/JetBrainsMono-Regular.ttf',
  ];
  let fontBuf = null;
  for (const c of candidates) {
    try { fontBuf = await fs.readFile(c); break; } catch {}
  }
  if (!fontBuf) {
    // download from google fonts (static ttf)
    const url = 'https://fonts.gstatic.com/s/jetbrainsmono/v20/tDbY2o-flEEny0FZhsfKu5WU4zr3E_BX0PnT8RD8yKxjPQ.ttf';
    const res = await fetch(url);
    if (!res.ok) throw new Error('Could not fetch font: ' + res.status);
    fontBuf = Buffer.from(await res.arrayBuffer());
  }
  // subset
  const chars = [...new Set(subsetText.split(''))].join('');
  try {
    const sub = await subsetFont(fontBuf, chars, { targetFormat: 'woff2' });
    return `data:font/woff2;base64,${Buffer.from(sub).toString('base64')}`;
  } catch (e) {
    // fallback to full ttf base64 (bigger but works)
    return `data:font/ttf;base64,${fontBuf.toString('base64')}`;
  }
}

function fontFace(b64) {
  if (!b64) return '';
  const fmt = b64.includes('font/woff2') ? 'woff2' : 'truetype';
  return `@font-face{font-family:'JBM';src:url('${b64}') format('${fmt}');font-weight:400 700;font-style:normal;font-display:block;}`;
}

// --- helpers ---
const esc = (s='') => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const clamp = (n,a,b)=>Math.max(a,Math.min(b,n));

function hashStr(s) {
  let h = 0;
  for (let i=0;i<s.length;i++) h = ((h<<5)-h) + s.charCodeAt(i) | 0;
  return Math.abs(h).toString(16).slice(0,7).padStart(7,'0');
}

function seedRand(seed) {
  let t = seed + 0x6D2B79F5;
  return function() {
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 5x7 pixel font for uppercase + digits + space + few symbols
const PIXEL_FONT = {
  'A':["01110","10001","10001","11111","10001","10001","10001"],
  'B':["11110","10001","11110","10001","10001","10001","11110"],
  'C':["01110","10001","10000","10000","10000","10001","01110"],
  'D':["11110","10001","10001","10001","10001","10001","11110"],
  'E':["11111","10000","11110","10000","10000","10000","11111"],
  'F':["11111","10000","11110","10000","10000","10000","10000"],
  'G':["01110","10001","10000","10111","10001","10001","01110"],
  'H':["10001","10001","11111","10001","10001","10001","10001"],
  'I':["01110","00100","00100","00100","00100","00100","01110"],
  'J':["00111","00010","00010","00010","00010","10010","01100"],
  'K':["10001","10010","11100","10010","10001","10001","10001"],
  'L':["10000","10000","10000","10000","10000","10000","11111"],
  'M':["10001","11011","10101","10101","10001","10001","10001"],
  'N':["10001","11001","10101","10011","10001","10001","10001"],
  'O':["01110","10001","10001","10001","10001","10001","01110"],
  'P':["11110","10001","10001","11110","10000","10000","10000"],
  'Q':["01110","10001","10001","10001","10101","10010","01101"],
  'R':["11110","10001","10001","11110","10100","10010","10001"],
  'S':["01111","10000","10000","01110","00001","00001","11110"],
  'T':["11111","00100","00100","00100","00100","00100","00100"],
  'U':["10001","10001","10001","10001","10001","10001","01110"],
  'V':["10001","10001","10001","10001","10001","01010","00100"],
  'W':["10001","10001","10001","10101","10101","10101","01010"],
  'X':["10001","10001","01010","00100","01010","10001","10001"],
  'Y':["10001","10001","01010","00100","00100","00100","00100"],
  'Z':["11111","00001","00010","00100","01000","10000","11111"],
  ' ': ["00000","00000","00000","00000","00000","00000","00000"],
  '-': ["00000","00000","00000","11111","00000","00000","00000"],
  '_': ["00000","00000","00000","00000","00000","00000","11111"],
  '.': ["00000","00000","00000","00000","00000","00110","00110"],
};
function getGlyph(ch) {
  return PIXEL_FONT[ch.toUpperCase()] || PIXEL_FONT[' '];
}

// --- avatar to pixel grid ---
async function buildAvatarGrid(size = 40, explicitPath = null) {
  let avatarPath = null;
  if (explicitPath) {
    avatarPath = path.isAbsolute(explicitPath) ? explicitPath : path.join(root, explicitPath);
    try { await fs.access(avatarPath); } catch { throw new Error(`Avatar image not found: ${avatarPath}`); }
  } else {
    const candidates = ['profile/avatar.png', 'profile/avatar.jpg', 'profile/avatar.jpeg'];
    for (const rel of candidates) {
      const p = path.join(root, rel);
      try { await fs.access(p); avatarPath = p; break; } catch {}
    }
  }
  if (!avatarPath) throw new Error('No avatar image found (expected profile/avatar.png or avatar.jpg)');
  try {
    let pipeline = sharp(avatarPath).resize(size, size, { fit: 'cover', position: 'attention' });
    // RGBA keeps transparency (bgremoved.png), so transparent background becomes empty squares.
    const { data: buf, info } = await pipeline.raw().toBuffer({ resolveWithObject: true });
    const channels = info.channels;
    const hasAlpha = channels === 4 || channels === 2;
    // normalize luminance of visible pixels to 0..6 levels
    let min = 255, max = 0;
    for (let i=0; i<size*size; i++) {
      const p = i * channels;
      const alpha = hasAlpha ? buf[p + channels - 1] : 255;
      if (alpha < 32) continue;
      const v = 0.2126*buf[p] + 0.7152*buf[p+1] + 0.0722*buf[p+2];
      if (v < min) min = v;
      if (v > max) max = v;
    }
    const range = Math.max(1, max-min);
    const cells = [];
    for (let y=0;y<size;y++) {
      for (let x=0;x<size;x++) {
        const p = (y*size + x) * channels;
        const alpha = hasAlpha ? buf[p + channels - 1] : 255;
        if (alpha < 100) {
          // transparent background = empty square
          cells.push({x,y,level:0});
          continue;
        }
        const v = 0.2126*buf[p] + 0.7152*buf[p+1] + 0.0722*buf[p+2];
        const norm = (v - min) / range; // 0 dark .. 1 light
        // Preserve relative brightness: dark hair/shadows -> low glyph levels, highlights -> high levels.
        let level = Math.max(1, Math.min(6, Math.round(norm * 5) + 1));
        // faded edges
        if (alpha < 180) level = Math.max(1, Math.round(level * (alpha / 180)));
        cells.push({x,y,level});
      }
    }
    return { size, cells };
  } catch (e) {
    console.warn('Avatar load failed:', e.message);
    // fallback: generate a simple placeholder face-like pattern
    const cells = [];
    const rand = seedRand(42);
    for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
      const dx = x-size/2, dy = y-size/2;
      const d = Math.sqrt(dx*dx+dy*dy)/(size/2);
      let level = d < 0.7 ? Math.floor(rand()*3)+3 : (rand()>0.8?1:0);
      cells.push({x,y,level});
    }
    return { size, cells };
  }
}

// --- icon helper ---
function getIconSvg(slugName, color = '#fff') {
  // try exact key matches
  const key = 'si' + slugName.replace(/[^a-zA-Z0-9]/g,'').replace(/^./, c=>c.toUpperCase());
  // search by slug
  const all = Object.values(simpleIcons);
  const lower = slugName.toLowerCase();
  const found = all.find(i => i.slug === lower || i.title.toLowerCase() === lower || i.slug === lower.replace(/\./g,'dot').replace(/\s+/g,''));
  if (found) {
    return { path: found.path, hex: '#' + found.hex, title: found.title };
  }
  // manual map
  const map = {
    'typescript':'siTypescript','javascript':'siJavascript','vue.js':'siVuedotjs','vue':'siVuedotjs',
    'nuxt':'siNuxtdotjs','nuxt.js':'siNuxtdotjs','react native':'siReact','react':'siReact',
    'flutter':'siFlutter','node.js':'siNodedotjs','node':'siNodedotjs','supabase':'siSupabase',
    'python':'siPython','tailwind css':'siTailwindcss','tailwind':'siTailwindcss','strapi':'siStrapi',
    'git':'siGit','github':'siGithub','figma':'siFigma','html5':'siHtml5','css3':'siCss3','css':'siCss3','html':'siHtml5'
  };
  const k = map[lower];
  if (k && simpleIcons[k]) {
    const ic = simpleIcons[k];
    return { path: ic.path, hex: '#'+ic.hex, title: ic.title };
  }
  return null;
}

function iconDataUri(name, size=24) {
  const ic = getIconSvg(name);
  if (!ic) return null;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="#${ic.hex.replace('#','')}"><path d="${ic.path}"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

function iconMarkup(name, x, y, size=24, color=null) {
  const ic = getIconSvg(name);
  if (!ic) {
    // fallback: simple circle with letter
    const letter = esc(name[0] || '?');
    return `<g transform="translate(${x},${y})"><rect width="${size}" height="${size}" rx="4" fill="#30363d"/><text x="${size/2}" y="${size/2+4}" text-anchor="middle" font-size="10" fill="#8b949e" font-family="monospace">${letter}</text></g>`;
  }
  const fill = color || '#' + ic.hex.replace('#','');
  return `<g transform="translate(${x},${y})"><svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}"><path d="${ic.path}"/></svg></g>`;
}

// --- common SVG wrapper ---
function svgOpen(w, h, theme, fontB64, extraCss='', body='') {
  const bg = theme.bg;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">
<defs>
<style>
${fontFace(fontB64)}
*{box-sizing:border-box;}
text{font-family:'JBM','JetBrains Mono','Courier New',monospace;}
.muted{fill:${theme.muted};}
.text{fill:${theme.text};}
.accent{fill:${theme.accent};}
${extraCss}
@media (prefers-reduced-motion: reduce) {
  * { animation: none !important; transition: none !important; }
  .build { opacity: 1 !important; transform: none !important; }
  .fadein { opacity: 1 !important; }
}
</style>
</defs>
<rect width="${w}" height="${h}" rx="12" fill="${bg}"/>
<rect x="0.5" y="0.5" width="${w-1}" height="${h-1}" rx="12" fill="none" stroke="${theme.border}" stroke-opacity="0.6"/>
${body}
</svg>`;
}

// --- HEADER ---
function renderHeader(theme, fontB64, avatarGrid, label = null) {
  const w = 1280, h = 420;
  const pad = 48;
  const cell = 8;
  const gap = 1;
  const gridW = avatarGrid.size * (cell + gap);
  const gridH = avatarGrid.size * (cell + gap);
  const gridX = pad;
  const gridY = Math.round((h - gridH) / 2);

  // build avatar squares
  let avatarRects = '';
  const totalAnim = 10; // seconds loop
  for (const c of avatarGrid.cells) {
    const shade = theme.avatarShades[c.level] || theme.avatarShades[0];
    const px = gridX + c.x * (cell + gap);
    const py = gridY + c.y * (cell + gap);
    const delay = ((c.x * 0.03) + (c.y * 0.02)).toFixed(3);
    // pop-in ripple
    avatarRects += `<rect class="sq" x="${px}" y="${py}" width="${cell}" height="${cell}" rx="2" fill="${shade}" style="animation-delay:${delay}s"/>`;
  }

  // name as pixel text on a contribution-like grid
  const name = (config.name || 'FERHAT').toUpperCase().slice(0, 8);
  const letters = name.split('');
  // build name grid mask
  const charW = 5, charH = 7, charGap = 1;
  const nameCols = letters.length * (charW + charGap) - charGap;
  const nameRows = charH;
  const nCell = 10;
  const nGap = 2;
  const nameGridW = nameCols * (nCell + nGap);
  const nameGridH = nameRows * (nCell + nGap);
  const nameX = gridX + gridW + 70;
  const nameY = 110;

  // determine which cells are "on" for the name
  const onSet = new Set();
  letters.forEach((ch, ci) => {
    const glyph = getGlyph(ch);
    for (let row=0; row<charH; row++) {
      const line = glyph[row] || '00000';
      for (let col=0; col<charW; col++) {
        if (line[col] === '1') {
          onSet.add(`${ci*(charW+charGap) + col},${row}`);
        }
      }
    }
  });

  // draw name grid background (random-ish contribution graph)
  const rand = seedRand(7);
  let nameGrid = '';
  for (let row=0; row<nameRows; row++) {
    for (let col=0; col<nameCols; col++) {
      const key = `${col},${row}`;
      const isOn = onSet.has(key);
      const px = nameX + col * (nCell + nGap);
      const py = nameY + row * (nCell + nGap);
      const baseLevel = Math.floor(rand() * 2); // 0-1 for background
      const baseColor = theme.levels[baseLevel];
      const onColor = theme.levels[4];
      const midColor = theme.levels[2];
      // animation: start as random, reveal to name, hold, fade back
      const revealDelay = (col * 0.06 + row * 0.01).toFixed(3);
      const clearDelay = (6.5 + col * 0.03).toFixed(3);
      if (isOn) {
        nameGrid += `<rect x="${px}" y="${py}" width="${nCell}" height="${nCell}" rx="2" fill="${baseColor}">
  <animate attributeName="fill" values="${baseColor};${baseColor};${onColor};${onColor};${midColor};${baseColor}" keyTimes="0;0.08;0.22;0.72;0.82;1" dur="12s" begin="${revealDelay}s" repeatCount="indefinite"/>
</rect>`;
      } else {
        // background cells: subtle pulse
        const dim = theme.levels[0];
        nameGrid += `<rect x="${px}" y="${py}" width="${nCell}" height="${nCell}" rx="2" fill="${dim}" opacity="0.7">
  <animate attributeName="opacity" values="0.5;0.5;0.25;0.25;0.5;0.5" keyTimes="0;0.1;0.25;0.72;0.85;1" dur="12s" begin="${revealDelay}s" repeatCount="indefinite"/>
</rect>`;
      }
    }
  }

  // sweep highlight over name
  const sweep = `<g style="animation:sweep 12s linear infinite">
    <rect x="${nameX - 40}" y="${nameY - 10}" width="60" height="${nameGridH + 20}" rx="6" fill="url(#sweepGrad)" opacity="0.35"/>
  </g>`;

  const roleY = nameY + nameGridH + 40;
  const locY = roleY + 32;
  const role = esc(config.role || 'Full-stack developer');
  const loc = esc(config.location || '');

  const extraCss = `
    .sq { opacity: 0; animation: popin 0.4s ease-out forwards; }
    @keyframes popin { 0%{opacity:0; transform:scale(0.3)} 60%{opacity:1; transform:scale(1.05)} 100%{opacity:1; transform:scale(1)} }
    @keyframes sweep { 0%{transform:translateX(-80px); opacity:0} 10%{opacity:0} 20%{opacity:0.8} 55%{opacity:0.8} 65%{opacity:0; transform:translateX(${nameGridW + 100}px)} 100%{opacity:0; transform:translateX(${nameGridW + 100}px)} }
    .roleline { opacity:0; animation: fadeUp 0.8s ease-out forwards; animation-delay: 1.2s; }
    .locline  { opacity:0; animation: fadeUp 0.8s ease-out forwards; animation-delay: 1.6s; }
    @keyframes fadeUp { from{opacity:0; transform:translateY(8px)} to{opacity:1; transform:translateY(0)} }
  `;

  const defs = `
<defs>
  <linearGradient id="sweepGrad" x1="0" x2="1" y1="0" y2="0">
    <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0"/>
    <stop offset="50%" stop-color="${theme.levels[3]}" stop-opacity="0.5"/>
    <stop offset="100%" stop-color="${theme.accent}" stop-opacity="0"/>
  </linearGradient>
  <clipPath id="avatarClip"><rect x="${gridX-2}" y="${gridY-2}" width="${gridW+4}" height="${gridH+4}" rx="6"/></clipPath>
</defs>`;

  const body = `
${defs}
<style>${extraCss}</style>
<!-- avatar grid -->
<g clip-path="url(#avatarClip)">
  <rect x="${gridX-4}" y="${gridY-4}" width="${gridW+8}" height="${gridH+8}" rx="6" fill="${theme.bg2}"/>
  ${avatarRects}
</g>
<!-- name grid -->
<g>
  ${nameGrid}
  ${sweep}
</g>
<!-- text -->
<text class="roleline" x="${nameX}" y="${roleY}" font-size="22" fill="${theme.muted}">${role}</text>
<text class="locline" x="${nameX}" y="${locY}" font-size="16" fill="${theme.dim}">📍 ${loc}</text>
<!-- decorative corner squares -->
${cornerDots(w,h,theme)}
${label ? `<g>
  <rect x="${w-150}" y="24" width="112" height="52" rx="10" fill="${theme.bg2}" stroke="${theme.accent}" stroke-opacity="0.8"/>
  <text x="${w-94}" y="59" text-anchor="middle" font-size="26" fill="${theme.accent}" font-weight="700">${esc(label)}</text>
</g>` : ''}
`;
  return svgOpen(w, h, theme, fontB64, '', body);
}

function cornerDots(w,h,theme) {
  const dots = [];
  const coords = [[w-60,30],[w-40,30],[w-20,30],[w-60,50],[w-40,50],[w-60,70]];
  for (const [x,y] of coords) dots.push(`<rect x="${x}" y="${y}" width="10" height="10" rx="2" fill="${theme.accent}" opacity="0.25"/>`);
  return dots.join('');
}

// --- ABOUT (git log) ---
function renderAbout(theme, fontB64) {
  const w = 1280, h = 340;
  const pad = 48;
  const lines = (config.about || []).slice(0, 5);
  // compute hashes from text
  const commits = lines.map((msg, i) => {
    const hsh = hashStr(msg + i);
    const label = i === 0 ? '(HEAD -> main)' : '';
    const age = i === 0 ? 'now' : i === 1 ? '1 week ago' : i === 2 ? '1 month ago' : '2023';
    return { hash: hsh, msg, label, age };
  });

  const rowH = 46;
  const startY = 90;
  const dotX = pad + 30;
  const textX = pad + 70;
  const hashX = textX;
  const msgX = textX + 110;
  const labelColor = theme.accent;

  let rows = '';
  commits.forEach((c, i) => {
    const y = startY + i * rowH;
    const delay = (0.6 + i * 0.6).toFixed(2);
    const revealAt = (8 + (i*0.15)/12).toFixed(3); // not used directly; we use keyTimes
    // build animation: appear sequentially, hold, disappear, repeat
    // use CSS animation with keyframe steps
    const begin = `${(0.3 + i*0.7).toFixed(2)}s`;
    rows += `
  <g class="commit-row" style="animation: rowReveal 12s ease-out infinite; animation-delay:${(i*0.6).toFixed(2)}s">
    <circle cx="${dotX}" cy="${y-4}" r="5" fill="${i===0?theme.accent:theme.levels[2]}" stroke="${theme.bg}" stroke-width="2"/>
    <text x="${hashX}" y="${y}" font-size="16" fill="#d29922">${esc(c.hash)}</text>
    ${c.label ? `<text x="${msgX - 5}" y="${y}" font-size="16" fill="${labelColor}">${esc(c.label)}</text>` : ''}
    <text x="${msgX + (c.label ? (c.label.length*9.8 + 10) : 0)}" y="${y}" font-size="16" fill="${theme.text}">${esc(c.msg)}</text>
    <text x="${w - pad - 10}" y="${y}" font-size="14" fill="${theme.muted}" text-anchor="end">${esc(c.age)}</text>
  </g>`;
  });

  // vertical branch line drawing down
  const lineTop = startY - 20;
  const lineBottom = startY + (commits.length - 1) * rowH + 10;
  const lineLen = lineBottom - lineTop;
  const branchLine = `
  <line x1="${dotX}" y1="${lineTop}" x2="${dotX}" y2="${lineBottom}" stroke="${theme.levels[2]}" stroke-width="2" stroke-dasharray="${lineLen}" stroke-dashoffset="${lineLen}">
    <animate attributeName="stroke-dashoffset" values="${lineLen};${lineLen};0;0;${lineLen};${lineLen}" keyTimes="0;0.02;0.35;0.78;0.9;1" dur="12s" repeatCount="indefinite"/>
  </line>`;

  const extraCss = `
    .commit-row { opacity:0; }
    @keyframes rowReveal {
      0% { opacity:0; transform: translateX(-8px); }
      6% { opacity:1; transform: translateX(0); }
      75% { opacity:1; transform: translateX(0); }
      88% { opacity:0; transform: translateX(0); }
      100% { opacity:0; }
    }
  `;

  const title = `<text x="${pad}" y="52" font-size="20" fill="${theme.muted}">$ git log --oneline --graph</text>`;
  const body = `<style>${extraCss}</style>${title}${branchLine}${rows}`;
  return svgOpen(w, h, theme, fontB64, '', body);
}

// --- STACK ---
function renderStack(theme, fontB64) {
  const w = 1280, h = 320;
  const pad = 48;
  const items = (config.stack || []).slice(0, 16);
  const cols = 8;
  const tileW = 132;
  const tileH = 90;
  const gapX = 18;
  const gapY = 18;
  const startX = pad;
  const startY = 80;

  let tiles = '';
  items.forEach((name, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const delay = (0.2 + i * 0.12).toFixed(2);
    const ic = getIconSvg(name);
    const iconSize = 28;
    const iconX = (tileW - iconSize) / 2;
    const iconY = 16;
    const label = esc(name.length > 12 ? name.slice(0,11)+'…' : name);

    let iconEl;
    if (ic) {
      iconEl = `<svg x="${iconX}" y="${iconY}" width="${iconSize}" height="${iconSize}" viewBox="0 0 24 24" fill="#${ic.hex.replace('#','')}"><path d="${ic.path}"/></svg>`;
    } else {
      iconEl = `<text x="${tileW/2}" y="${iconY+22}" text-anchor="middle" font-size="20" fill="${theme.muted}">◇</text>`;
    }

    tiles += `
  <g class="tile" style="animation: flipIn 10s ease-out infinite; animation-delay:${delay}s">
    <g transform="translate(${x},${y})">
      <rect width="${tileW}" height="${tileH}" rx="10" fill="${theme.bg2}" stroke="${theme.border}" stroke-opacity="0.7"/>
      ${iconEl}
      <text x="${tileW/2}" y="${tileH - 16}" text-anchor="middle" font-size="13" fill="${theme.text}">${label}</text>
    </g>
  </g>`;
  });

  const extraCss = `
    .tile { opacity:0; transform-origin: center; }
    @keyframes flipIn {
      0% { opacity:0; transform: scale(0.6) translateY(10px); }
      5% { opacity:1; transform: scale(1.02) translateY(-2px); }
      8% { opacity:1; transform: scale(1) translateY(0); }
      75% { opacity:1; transform: scale(1) translateY(0); }
      90% { opacity:0; transform: scale(0.96) translateY(4px); }
      100% { opacity:0; }
    }
  `;

  const title = `<text x="${pad}" y="52" font-size="20" fill="${theme.muted}">$ ls ./stack</text>`;
  const body = `<style>${extraCss}</style>${title}${tiles}`;
  return svgOpen(w, h, theme, fontB64, '', body);
}

// --- STATS ---
function renderStats(theme, fontB64) {
  const w = 630, h = 360;
  const pad = 36;
  const stats = [
    { label: 'Commits', value: data.totalCommits || 0 },
    { label: 'PRs', value: data.totalPRs || 0 },
    { label: 'Issues', value: data.totalIssues || 0 },
    { label: 'Stars', value: data.totalStars || 0 },
    { label: 'Repos', value: data.publicRepos || 0 },
  ];
  const maxVal = Math.max(...stats.map(s=>s.value), 1);
  // log scale for tower height
  const maxH = 160;
  const baseY = 270;
  const barW = 60;
  const gap = 40;
  const totalW = stats.length * barW + (stats.length-1)*gap;
  const startX = (w - totalW) / 2;
  const blockH = 12;
  const blockGap = 3;

  let bars = '';
  stats.forEach((s, i) => {
    const x = startX + i * (barW + gap);
    // log scale: at least 1 block if >0
    const norm = s.value > 0 ? (Math.log10(s.value + 1) / Math.log10(maxVal + 1)) : 0;
    const towerH = Math.max(s.value > 0 ? blockH : 0, Math.round(norm * maxH));
    const blocks = Math.max(s.value > 0 ? 1 : 0, Math.floor(towerH / (blockH + blockGap)));
    const delay = (0.3 + i * 0.2).toFixed(2);

    // stack blocks from bottom up
    for (let b=0; b<blocks; b++) {
      const by = baseY - (b+1) * (blockH + blockGap);
      const bDelay = (0.3 + i*0.2 + b*0.05).toFixed(2);
      const levelIdx = Math.min(4, 1 + Math.floor((b / Math.max(1, blocks-1)) * 3));
      const color = theme.levels[levelIdx];
      bars += `<rect x="${x}" y="${by}" width="${barW}" height="${blockH}" rx="2" fill="${color}" class="block" style="animation-delay:${bDelay}s"/>`;
    }

    // value label on top
    const topY = baseY - blocks * (blockH + blockGap) - 10;
    bars += `<text x="${x + barW/2}" y="${topY}" text-anchor="middle" font-size="18" fill="${theme.text}" font-weight="700" class="val" style="animation-delay:${(0.6+i*0.2).toFixed(2)}s">${s.value}</text>`;
    // label
    bars += `<text x="${x + barW/2}" y="${baseY + 28}" text-anchor="middle" font-size="13" fill="${theme.muted}">${esc(s.label)}</text>`;
  });

  const extraCss = `
    .block { opacity:0; transform: translateY(-20px); animation: dropIn 10s ease-out infinite; }
    .val { opacity:0; animation: fadeUp 10s ease-out infinite; }
    @keyframes dropIn {
      0% { opacity:0; transform: translateY(-30px); }
      6% { opacity:1; transform: translateY(2px); }
      8% { opacity:1; transform: translateY(0); }
      75% { opacity:1; transform: translateY(0); }
      90% { opacity:0; }
      100% { opacity:0; }
    }
    @keyframes fadeUp {
      0% { opacity:0; transform: translateY(6px); }
      8% { opacity:1; transform: translateY(0); }
      75% { opacity:1; }
      90% { opacity:0; }
      100% { opacity:0; }
    }
  `;

  const title = `<text x="${pad}" y="48" font-size="18" fill="${theme.muted}">$ git stats</text>`;
  const sampleNote = sample ? `<text x="${w-pad}" y="48" font-size="12" fill="${theme.dim}" text-anchor="end">sample data</text>` : '';
  const body = `<style>${extraCss}</style>${title}${sampleNote}${bars}
  <line x1="${pad}" y1="${baseY+2}" x2="${w-pad}" y2="${baseY+2}" stroke="${theme.border}" stroke-width="1"/>`;
  return svgOpen(w, h, theme, fontB64, '', body);
}

// --- LANGUAGES ---
function renderLanguages(theme, fontB64) {
  const w = 630, h = 360;
  const pad = 36;
  const langs = (data.languages || []).slice(0, 6);
  // 10x10 grid = 100 squares
  const gridCols = 10, gridRows = 10;
  const cell = 18;
  const gap = 4;
  const gridW = gridCols*(cell+gap) - gap;
  const gridH = gridRows*(cell+gap) - gap;
  const gridX = pad;
  const gridY = 80;

  // build 100 cells assigned to languages by percent
  const cells = [];
  let remaining = 100;
  const counts = langs.map((l, i) => {
    const c = (i === langs.length-1) ? remaining : Math.round(l.percent);
    remaining -= c;
    return c;
  });
  // fix rounding
  let sum = counts.reduce((a,b)=>a+b,0);
  if (counts.length) counts[0] += (100 - sum);

  const colorList = [];
  langs.forEach((l, i) => {
    for (let k=0;k<counts[i];k++) colorList.push(l.color || theme.levels[(i%4)+1]);
  });
  while (colorList.length < 100) colorList.push(theme.levels[0]);

  // order cells row by row left-to-right
  let rects = '';
  for (let row=0; row<gridRows; row++) {
    for (let col=0; col<gridCols; col++) {
      const idx = row*gridCols + col;
      const x = gridX + col*(cell+gap);
      const y = gridY + row*(cell+gap);
      const color = colorList[idx];
      const delay = (0.3 + idx * 0.02).toFixed(3);
      rects += `<rect class="lc" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${color}" style="animation-delay:${delay}s"/>`;
    }
  }

  // legend
  let legend = '';
  const legendX = gridX + gridW + 30;
  const legendY = gridY + 10;
  langs.forEach((l, i) => {
    const ly = legendY + i * 34;
    const pct = counts[i] ?? l.percent;
    legend += `
    <g class="leg" style="animation-delay:${(0.8 + i*0.15).toFixed(2)}s">
      <rect x="${legendX}" y="${ly-10}" width="14" height="14" rx="3" fill="${l.color || theme.levels[2]}"/>
      <text x="${legendX+22}" y="${ly+2}" font-size="14" fill="${theme.text}">${esc(l.name)}</text>
      <text x="${w-pad}" y="${ly+2}" font-size="13" fill="${theme.muted}" text-anchor="end">${pct}%</text>
    </g>`;
  });

  const extraCss = `
    .lc { opacity:0; transform: scale(0.3); transform-box: fill-box; transform-origin: center; animation: popIn 10s ease-out infinite; }
    .leg { opacity:0; animation: fadeUp 10s ease-out infinite; }
    @keyframes popIn {
      0% { opacity:0; transform: scale(0.3); }
      4% { opacity:1; transform: scale(1.05); }
      6% { opacity:1; transform: scale(1); }
      75% { opacity:1; transform: scale(1); }
      90% { opacity:0; }
      100% { opacity:0; }
    }
    @keyframes fadeUp {
      0% { opacity:0; transform: translateY(6px); }
      6% { opacity:1; transform: translateY(0); }
      75% { opacity:1; }
      90% { opacity:0; }
      100% { opacity:0; }
    }
  `;

  const title = `<text x="${pad}" y="48" font-size="18" fill="${theme.muted}">$ top languages</text>`;
  const sampleNote = sample ? `<text x="${w-pad}" y="48" font-size="12" fill="${theme.dim}" text-anchor="end">sample data</text>` : '';
  const body = `<style>${extraCss}</style>${title}${sampleNote}${rects}${legend}`;
  return svgOpen(w, h, theme, fontB64, '', body);
}

// --- STREAK / CONTRIBUTIONS ---
function renderStreak(theme, fontB64) {
  const w = 1280, h = 360;
  const pad = 48;
  const days = data.contributionDays || [];
  // build week columns (GitHub style: 53 weeks x 7 days)
  const weeks = [];
  let currentWeek = [];
  // align to Sunday start
  if (days.length > 0) {
    const firstDay = new Date(days[0].date).getDay(); // 0=Sun
    for (let i=0;i<firstDay;i++) currentWeek.push(null);
  }
  for (const d of days) {
    currentWeek.push(d);
    if (currentWeek.length === 7) { weeks.push(currentWeek); currentWeek = []; }
  }
  if (currentWeek.length) { while(currentWeek.length<7) currentWeek.push(null); weeks.push(currentWeek); }

  const cell = 11;
  const gap = 3;
  const gridX = pad;
  const gridY = 90;
  const cols = weeks.length;
  const gridW = cols * (cell+gap);

  // determine longest streak range for highlight
  const longestStart = data.longestStreakStart;
  const longestEnd = data.longestStreakEnd;
  function inLongest(dateStr) {
    if (!longestStart || !longestEnd || !dateStr) return false;
    return dateStr >= longestStart && dateStr <= longestEnd;
  }

  function levelFor(count) {
    if (!count || count <= 0) return 0;
    if (count === 1) return 1;
    if (count <= 3) return 2;
    if (count <= 6) return 3;
    return 4;
  }

  let rects = '';
  let longestSeqIndex = 0;
  const totalLongest = data.longestStreak || 0;

  weeks.forEach((week, wi) => {
    week.forEach((d, di) => {
      if (!d) return;
      const x = gridX + wi * (cell+gap);
      const y = gridY + di * (cell+gap);
      const lvl = levelFor(d.contributionCount);
      const color = theme.levels[lvl];
      const isLong = inLongest(d.date);
      const baseDelay = (0.2 + wi*0.015 + di*0.005).toFixed(3);

      if (isLong) {
        const seq = longestSeqIndex++;
        const hiDelay = (2.5 + seq * (2.5 / Math.max(1,totalLongest))).toFixed(3);
        rects += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${color}" class="cg">
  <animate attributeName="fill" values="${color};${color};#f78166;#f78166;${color};${color}" keyTimes="0;0.15;0.25;0.75;0.88;1" dur="12s" begin="${hiDelay}s" repeatCount="indefinite"/>
  <animate attributeName="opacity" values="0.3;1;1;1;1;0.3" keyTimes="0;0.08;0.2;0.75;0.9;1" dur="12s" begin="0s" repeatCount="indefinite"/>
</rect>`;
      } else {
        rects += `<rect class="cg" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${color}" style="animation-delay:${baseDelay}s"/>`;
      }
    });
  });

  // stats on the right
  const statsX = gridX + gridW + 50;
  const statsY = gridY + 10;
  const statItems = [
    { label: 'Total', value: String(data.totalContributions || 0) },
    { label: 'Current streak', value: `${data.currentStreak || 0} days` },
    { label: 'Longest streak', value: `${data.longestStreak || 0} days` },
  ];
  let statText = '';
  statItems.forEach((s, i) => {
    const y = statsY + i * 60;
    statText += `
    <text x="${statsX}" y="${y}" font-size="14" fill="${theme.muted}">${esc(s.label)}</text>
    <text x="${statsX}" y="${y+28}" font-size="28" fill="${theme.text}" font-weight="700">${esc(s.value)}</text>`;
  });

  const rangeText = (longestStart && longestEnd)
    ? `<text x="${statsX}" y="${statsY + 188}" font-size="12" fill="${theme.dim}">${esc(longestStart)} → ${esc(longestEnd)}</text>`
    : '';

  const extraCss = `
    .cg { opacity:0; animation: cellIn 12s ease-out infinite; }
    @keyframes cellIn {
      0% { opacity:0; }
      5% { opacity:1; }
      78% { opacity:1; }
      92% { opacity:0.2; }
      100% { opacity:0; }
    }
  `;

  const title = `<text x="${pad}" y="48" font-size="18" fill="${theme.muted}">$ git streak --year</text>`;
  const sampleNote = sample ? `<text x="${w-pad}" y="48" font-size="12" fill="${theme.dim}" text-anchor="end">sample data</text>` : '';
  const body = `<style>${extraCss}</style>${title}${sampleNote}
  <g>${rects}</g>
  <g>${statText}${rangeText}</g>`;
  return svgOpen(w, h, theme, fontB64, '', body);
}

// --- PROJECTS ---
function renderProjectCard(project, index, theme, fontB64) {
  const w = 630, h = 200;
  const pad = 30;
  const delay = (0.3 + index * 0.2).toFixed(2);
  const name = esc(project.name || 'Project');
  const desc = esc(project.description || '');
  const lang = esc(project.language || '');
  const tags = (project.tags || []).slice(0,3);

  // wrap description roughly
  const maxChars = 46;
  const words = (project.description || '').split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > maxChars) { lines.push(line.trim()); line = word; }
    else line = (line + ' ' + word).trim();
  }
  if (line) lines.push(line);
  const descLines = lines.slice(0, 2).map((l,i)=>`<text x="${pad}" y="${78 + i*22}" font-size="14" fill="${theme.muted}">${esc(l)}</text>`).join('');

  const tagY = h - 32;
  let tagEls = '';
  let tx = pad;
  tags.forEach((t, i) => {
    const tw = t.length * 8 + 18;
    tagEls += `<g><rect x="${tx}" y="${tagY-14}" width="${tw}" height="22" rx="11" fill="${theme.bg2}" stroke="${theme.border}"/><text x="${tx+9}" y="${tagY+1}" font-size="11" fill="${theme.muted}">${esc(t)}</text></g>`;
    tx += tw + 8;
  });

  const langDot = lang ? `<circle cx="${w-pad-60}" cy="${tagY-3}" r="5" fill="${langColor(lang)}"/><text x="${w-pad-50}" y="${tagY+1}" font-size="12" fill="${theme.muted}">${lang}</text>` : '';

  const extraCss = `
    .card { opacity:0; animation: cardIn 10s ease-out infinite; animation-delay:${delay}s; }
    @keyframes cardIn {
      0% { opacity:0; transform: translateY(10px); }
      6% { opacity:1; transform: translateY(0); }
      75% { opacity:1; }
      90% { opacity:0; }
      100% { opacity:0; }
    }
  `;

  const body = `<style>${extraCss}</style>
  <g class="card">
    <text x="${pad}" y="44" font-size="22" fill="${theme.text}" font-weight="700">${name}</text>
    <text x="${w-pad}" y="44" font-size="16" fill="${theme.dim}" text-anchor="end">↗</text>
    ${descLines}
    ${tagEls}
    ${langDot}
  </g>`;
  return svgOpen(w, h, theme, fontB64, '', body);
}

function langColor(name) {
  const map = { 'TypeScript':'#3178c6','JavaScript':'#f1e05a','Vue':'#41b883','Python':'#3572A5','Dart':'#00B4AB','Java':'#b07219','HTML':'#e34c26','CSS':'#563d7c','SCSS':'#c6538c' };
  return map[name] || '#8b949e';
}

function renderProjectsHeading(theme, fontB64) {
  const w = 1280, h = 70;
  const body = `<text x="48" y="45" font-size="20" fill="${theme.muted}">$ ls ./projects --featured</text>`;
  return svgOpen(w, h, theme, fontB64, '', body);
}

// --- LINKS ---
function renderLinkCard(label, url, iconName, theme, fontB64, index) {
  const w = 300, h = 80;
  const pad = 20;
  const delay = (0.2 + index * 0.15).toFixed(2);
  const ic = getIconSvg(iconName);
  let iconEl = '';
  if (ic) {
    iconEl = `<svg x="${pad}" y="${(h-24)/2}" width="24" height="24" viewBox="0 0 24 24" fill="${theme.text}"><path d="${ic.path}"/></svg>`;
  } else if (iconName === 'mail') {
    iconEl = `<text x="${pad}" y="${h/2+7}" font-size="22" fill="${theme.text}">✉</text>`;
  } else {
    iconEl = `<circle cx="${pad+12}" cy="${h/2}" r="10" fill="${theme.levels[2]}"/>`;
  }
  const display = esc(label);
  const extraCss = `
    .lnk { opacity:0; animation: fadeUp 10s ease-out infinite; animation-delay:${delay}s; }
    @keyframes fadeUp { 0%{opacity:0; transform:translateY(6px)} 8%{opacity:1; transform:translateY(0)} 75%{opacity:1} 90%{opacity:0} 100%{opacity:0} }
  `;
  const body = `<style>${extraCss}</style>
  <g class="lnk">
    <rect x="1" y="1" width="${w-2}" height="${h-2}" rx="10" fill="${theme.bg2}" stroke="${theme.border}"/>
    ${iconEl}
    <text x="${pad + 38}" y="${h/2+5}" font-size="16" fill="${theme.text}">${display}</text>
    <text x="${w-pad}" y="${h/2+5}" font-size="14" fill="${theme.dim}" text-anchor="end">↗</text>
  </g>`;
  return svgOpen(w, h, theme, fontB64, '', body);
}

// --- FOOTER ---
function renderFooter(theme, fontB64) {
  const w = 1280, h = 160;
  const pad = 48;
  const total = 24;
  const sq = 14;
  const gap = 6;
  const barX = pad;
  const barY = 95;
  let squares = '';
  for (let i=0;i<total;i++) {
    const x = barX + i*(sq+gap);
    const delay = (1.2 + i * 0.12).toFixed(2);
    const empty = theme.levels[0];
    const fill = theme.levels[4];
    squares += `<rect x="${x}" y="${barY}" width="${sq}" height="${sq}" rx="2" fill="${empty}">
  <animate attributeName="fill" values="${empty};${empty};${fill};${fill};${fill};${empty}" keyTimes="0;0.05;0.12;0.72;0.88;1" dur="10s" begin="${delay}s" repeatCount="indefinite"/>
</rect>`;
  }

  const extraCss = `
    .cmd { opacity:0; animation: fadeUp 10s ease-out infinite; animation-delay:0.2s; }
    .done { opacity:0; animation: doneReveal 10s ease-out infinite; }
    @keyframes fadeUp { 0%{opacity:0; transform:translateY(6px)} 6%{opacity:1; transform:translateY(0)} 75%{opacity:1} 90%{opacity:0} 100%{opacity:0} }
    @keyframes doneReveal {
      0%{opacity:0} 45%{opacity:0} 50%{opacity:1} 78%{opacity:1} 90%{opacity:0} 100%{opacity:0}
    }
  `;

  const body = `<style>${extraCss}</style>
  <text class="cmd" x="${pad}" y="58" font-size="20" fill="${theme.text}"><tspan fill="${theme.accent}">$</tspan> git push origin main</text>
  ${squares}
  <text class="done" x="${barX + total*(sq+gap) + 20}" y="${barY + 12}" font-size="16" fill="${theme.accent}">✓ Everything up-to-date.</text>`;
  return svgOpen(w, h, theme, fontB64, '', body);
}

// --- README builder ---
async function buildReadme(themesList) {
  // links
  const links = [];
  const L = config.links || {};
  if (L.instagram) links.push({ label: 'Instagram', url: L.instagram, icon: 'instagram', file: 'link-instagram' });
  if (L.github)    links.push({ label: 'GitHub',    url: L.github,    icon: 'github',    file: 'link-github' });
  if (L.linkedin)  links.push({ label: 'LinkedIn',  url: L.linkedin,  icon: 'linkedin',  file: 'link-linkedin' });
  if (L.email)     links.push({ label: 'Email',     url: `mailto:${L.email}`, icon: 'mail', file: 'link-email' });

  const projects = (config.projects || []).slice(0,4);

  function pic(name, alt, width='100%') {
    return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${name}-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="./profile/cards/${name}-light.svg">
  <img alt="${esc(alt)}" src="./profile/cards/${name}-dark.svg" width="${width}">
</picture>`;
  }

  let md = '';
  md += `<div align="center">\n\n`;
  md += pic('header', `${config.name} - profile header`, '100%') + '\n\n';
  md += `</div>\n\n`;

  // temporary numbered avatar candidates - same header size, numbered in the card
  try {
    const avatarsDir = path.join(root, 'profile/avatars');
    const files = (await fs.readdir(avatarsDir)).filter(f => /\.(png|jpe?g)$/i.test(f)).sort();
    if (files.length) {
      md += `<div align="center">\n`;
      md += `**Avatar candidates (pick one number):**\n\n`;
      files.forEach((f, i) => {
        const num = String(i + 1);
        md += pic(`header-${num}`, `Avatar candidate ${num}`, '100%') + '\n\n';
      });
      md += `</div>\n\n`;
    }
  } catch {}

  md += pic('about', 'About me - git log style', '100%') + '\n\n';
  md += pic('stack', 'Tech stack', '100%') + '\n\n';

  md += `<div align="center">\n`;
  md += `<picture><source media="(prefers-color-scheme: dark)" srcset="./profile/cards/stats-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./profile/cards/stats-light.svg"><img alt="GitHub stats" src="./profile/cards/stats-dark.svg" width="49%"></picture>\n`;
  md += `<picture><source media="(prefers-color-scheme: dark)" srcset="./profile/cards/langs-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./profile/cards/langs-light.svg"><img alt="Top languages" src="./profile/cards/langs-dark.svg" width="49%"></picture>\n`;
  md += `</div>\n\n`;

  md += pic('streak', 'Contribution streak', '100%') + '\n\n';
  md += pic('projects-heading', 'Featured projects', '100%') + '\n\n';

  // project cards in pairs, each wrapped in link
  md += `<div align="center">\n`;
  projects.forEach((p, i) => {
    const file = `project-${i+1}`;
    const img = `<picture><source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${file}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./profile/cards/${file}-light.svg"><img alt="${esc(p.name)}" src="./profile/cards/${file}-dark.svg" width="49%"></picture>`;
    md += `<a href="${esc(p.url)}">${img}</a>\n`;
  });
  md += `</div>\n\n`;

  // links row
  md += `<div align="center">\n`;
  links.forEach(l => {
    const img = `<picture><source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${l.file}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./profile/cards/${l.file}-light.svg"><img alt="${esc(l.label)}" src="./profile/cards/${l.file}-dark.svg" height="64"></picture>`;
    md += `<a href="${esc(l.url)}">${img}</a>\n`;
  });
  md += `</div>\n\n`;

  md += pic('footer', 'Footer', '100%') + '\n';

  // small note (comment) for maintenance
  md += `\n<!-- Generated from profile/config.json by profile/render.mjs. Edit config.json, then run: node profile/render.mjs -->\n`;
  return md;
}

async function main() {
  const cardsDir = path.join(root, 'profile/cards');
  await fs.mkdir(cardsDir, { recursive: true });

  // gather all text for font subset
  let allText = '';
  allText += (config.name||'') + (config.role||'') + (config.location||'');
  for (const a of (config.about||[])) allText += a;
  for (const s of (config.stack||[])) allText += s;
  for (const p of (config.projects||[])) allText += (p.name||'') + (p.description||'') + (p.language||'') + (p.tags||[]).join('');
  allText += 'git log --oneline --graph ls ./stack ./projects --featured git stats top languages git streak --year Total Current streak Longest streak days git push origin main Everything up-to-date. sample data ↗ ✉ 📍 $ ✓ (HEAD -> main) now 1 week ago 1 month ago 2023 Commits PRs Issues Stars Repos';
  allText += '0123456789%.,:-_/()[]#@+→ ';
  // include numbers from data
  allText += JSON.stringify(data);

  console.log('Loading font...');
  const fontB64 = await loadFont(allText);
  console.log('Font ready.');

  console.log('Building avatar grid...');
  const avatarGrid = await buildAvatarGrid(40);
  console.log('Avatar grid ready.');

  // candidate avatar grids for numbered preview (keeps the same header size; only the pixel source changes)
  const avatarsDir = path.join(root, 'profile/avatars');
  const candidateFiles = [];
  try {
    for (const f of await fs.readdir(avatarsDir)) {
      if (/\.(png|jpe?g)$/i.test(f)) candidateFiles.push(f);
    }
  } catch {}
  candidateFiles.sort();
  const candidateGrids = [];
  for (const f of candidateFiles) {
    try {
      const grid = await buildAvatarGrid(40, path.join('profile/avatars', f));
      candidateGrids.push({ file: f, label: String(candidateGrids.length + 1), grid });
    } catch (e) {
      console.warn('Skipping avatar candidate', f, e.message);
    }
  }
  console.log(`Prepared ${candidateGrids.length} numbered avatar candidates.`);

  const themeEntries = Object.entries(themes);

  for (const [name, theme] of themeEntries) {
    console.log('Rendering theme:', name);
    const write = async (file, content) => {
      await fs.writeFile(path.join(cardsDir, file), content);
      console.log('  wrote', file);
    };

    await write(`header-${name}.svg`, renderHeader(theme, fontB64, avatarGrid));
    for (const cand of candidateGrids) {
      await write(`header-${cand.label}-${name}.svg`, renderHeader(theme, fontB64, cand.grid, cand.label));
    }
    await write(`about-${name}.svg`, renderAbout(theme, fontB64));
    await write(`stack-${name}.svg`, renderStack(theme, fontB64));
    await write(`stats-${name}.svg`, renderStats(theme, fontB64));
    await write(`langs-${name}.svg`, renderLanguages(theme, fontB64));
    await write(`streak-${name}.svg`, renderStreak(theme, fontB64));
    await write(`projects-heading-${name}.svg`, renderProjectsHeading(theme, fontB64));

    const projects = (config.projects || []).slice(0,4);
    for (let i=0;i<projects.length;i++) {
      await write(`project-${i+1}-${name}.svg`, renderProjectCard(projects[i], i, theme, fontB64));
    }

    // links
    const L = config.links || {};
    const links = [];
    if (L.instagram) links.push({ label: 'Instagram', url: L.instagram, icon: 'instagram', file: 'link-instagram' });
    if (L.github)    links.push({ label: 'GitHub',    url: L.github,    icon: 'github',    file: 'link-github' });
    if (L.linkedin)  links.push({ label: 'LinkedIn',  url: L.linkedin,  icon: 'linkedin',  file: 'link-linkedin' });
    if (L.email)     links.push({ label: 'Email',     url: `mailto:${L.email}`, icon: 'mail', file: 'link-email' });
    for (let i=0;i<links.length;i++) {
      const l = links[i];
      await write(`${l.file}-${name}.svg`, renderLinkCard(l.label, l.url, l.icon, theme, fontB64, i));
    }

    await write(`footer-${name}.svg`, renderFooter(theme, fontB64));
  }

  const readme = await buildReadme();
  await fs.writeFile(path.join(root, 'README.md'), readme);
  console.log('Wrote README.md');
  console.log('Done. Sample mode:', sample);
}

main().catch(err => { console.error(err); process.exit(1); });
