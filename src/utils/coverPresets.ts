export interface CoverPreset {
  id: string;
  label: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  ink: string;
}

export const COVER_PRESETS: CoverPreset[] = [
  {
    id: 'sage_cloth',
    label: 'Sage',
    bgStart: '#3D5245',
    bgEnd: '#233229',
    accent: '#D8CCB8',
    ink: '#F4F1EA',
  },
  {
    id: 'warm_terracotta',
    label: 'Terracotta',
    bgStart: '#964935',
    bgEnd: '#5E291D',
    accent: '#EED8C0',
    ink: '#FAF4EC',
  },
  {
    id: 'midnight_slate',
    label: 'Midnight',
    bgStart: '#232B3A',
    bgEnd: '#121721',
    accent: '#C9B992',
    ink: '#EEF0F4',
  },
  {
    id: 'antique_cream',
    label: 'Antique',
    bgStart: '#EFE8DB',
    bgEnd: '#DFD4C0',
    accent: '#7A4F41',
    ink: '#2A2520',
  },
  {
    id: 'plum_dusk',
    label: 'Plum',
    bgStart: '#56364D',
    bgEnd: '#2F1B2A',
    accent: '#E2B8C7',
    ink: '#F7EFF3',
  },
  {
    id: 'coastal_mist',
    label: 'Coastal',
    bgStart: '#466373',
    bgEnd: '#293E4A',
    accent: '#D7E2E7',
    ink: '#F2F6F8',
  },
  {
    id: 'rose',
    label: 'Rose',
    bgStart: '#7C334B',
    bgEnd: '#461A2A',
    accent: '#E8C4CE',
    ink: '#FAF2F4',
  },
];

export function getCoverPresetById(id?: string | null): CoverPreset | undefined {
  if (!id) return undefined;
  return COVER_PRESETS.find((p) => p.id === id);
}

export function getDeterministicPreset(title: string): CoverPreset {
  const safe = title || 'Untitled';
  let hash = 0;
  for (let i = 0; i < safe.length; i++) {
    hash = (hash * 31 + safe.charCodeAt(i)) >>> 0;
  }
  return COVER_PRESETS[hash % COVER_PRESETS.length];
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapCoverTitle(raw: string, maxChars = 16, maxLines = 4): string[] {
  const words = (raw.trim() || 'Untitled Novel').split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word.length > maxChars ? `${word.slice(0, maxChars - 1)}…` : word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines.length > 0 ? lines : ['Untitled Novel'];
}

/**
 * Generates a cohesive "Untitled Novel" editorial cover SVG data URI:
 * - Deep rich gradient background
 * - Subtle bound-book left spine shading
 * - Crisp hairline inset editorial frame
 * - Uppercase genre kicker, refined serif title, horizontal accent rule + BOOK.ISH imprint
 */
export function generatePresetCoverDataUri(
  preset: CoverPreset,
  title: string,
  subtitle?: string
): string {
  const lines = wrapCoverTitle(title);
  const lineHeight = 36;
  const blockHeight = (lines.length - 1) * lineHeight;
  const startY = 274 - blockHeight / 2;

  const titleSvg = lines
    .map(
      (line, i) =>
        `<text x="36" y="${startY + i * lineHeight}" fill="${preset.ink}" font-family="Lora, Georgia, 'Times New Roman', serif" font-size="30" font-weight="600" letter-spacing="-0.2">${escapeXml(line)}</text>`
    )
    .join('');

  const sub = escapeXml((subtitle || 'Manuscript').trim().toUpperCase().slice(0, 28));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="533" viewBox="0 0 400 533">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0.85" y2="1">
        <stop offset="0%" stop-color="${preset.bgStart}"/>
        <stop offset="100%" stop-color="${preset.bgEnd}"/>
      </linearGradient>
      <linearGradient id="spine" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#000000" stop-opacity="0.28"/>
        <stop offset="55%" stop-color="#000000" stop-opacity="0.06"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.06"/>
      </linearGradient>
    </defs>
    <rect width="400" height="533" fill="url(#bg)"/>
    <rect x="0" y="0" width="22" height="533" fill="url(#spine)"/>
    <line x1="22" y1="0" x2="22" y2="533" stroke="#000000" stroke-opacity="0.14" stroke-width="1"/>
    <rect x="16" y="16" width="368" height="501" rx="4" fill="none" stroke="${preset.accent}" stroke-opacity="0.28" stroke-width="1.2"/>
    <text x="36" y="54" fill="${preset.accent}" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="600" letter-spacing="2.2">${sub}</text>
    ${titleSvg}
    <line x1="36" y1="484" x2="80" y2="484" stroke="${preset.accent}" stroke-width="2.4"/>
    <text x="92" y="488" fill="${preset.accent}" fill-opacity="0.84" font-family="system-ui, -apple-system, sans-serif" font-size="10.5" font-weight="500" letter-spacing="2.6">BOOK.ISH</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
