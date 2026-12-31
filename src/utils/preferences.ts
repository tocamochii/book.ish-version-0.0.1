export type AccentColorId = 'forest' | 'terracotta' | 'plum' | 'slate' | 'amber' | 'darkpink';

export interface AccentSwatch {
  id: AccentColorId;
  label: string;
  lightHex: string;
  darkHex: string;
}

export const ACCENT_SWATCHES: AccentSwatch[] = [
  { id: 'forest', label: 'Forest', lightHex: '#2E6B62', darkHex: '#56A89B' },
  { id: 'terracotta', label: 'Terracotta', lightHex: '#B34E32', darkHex: '#E28267' },
  { id: 'plum', label: 'Plum', lightHex: '#7D3C67', darkHex: '#C77FB0' },
  { id: 'slate', label: 'Slate Blue', lightHex: '#3A5F8A', darkHex: '#76A4D6' },
  { id: 'amber', label: 'Amber', lightHex: '#9A5F0A', darkHex: '#E2A948' },
  { id: 'darkpink', label: 'Rose', lightHex: '#9E1F54', darkHex: '#E26D9A' },
];

export type ManuscriptFontSize = 'compact' | 'comfortable' | 'large';
export type ManuscriptLineSpacing = 'compact' | 'comfortable' | 'airy';
export type ManuscriptFontFamily = 'serif' | 'sans' | 'mono';
export type AutosaveInterval = '5s' | '30s' | 'manual';

export interface UserPreferences {
  displayName: string;
  authorBio: string;
  accentColor: AccentColorId;
  autoFadeWhileTyping: boolean;
  manuscriptFontSize: ManuscriptFontSize;
  typewriterSound: boolean;
  typewriterScroll: boolean;
  // Writing & Focus
  dimInactiveParagraphs: boolean;
  dailyWordGoal: number;
  showWordGoalCounter: boolean;
  lineSpacing: ManuscriptLineSpacing;
  fontFamily: ManuscriptFontFamily;
  // Editor Mechanics
  spellcheck: boolean;
  smartQuotes: boolean;
  autosaveInterval: AutosaveInterval;
  // Audio & Motion
  typewriterVolume: number;
  typewriterMuteOnBlur: boolean;
  reducedMotion: boolean;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  displayName: 'Writer',
  authorBio: '',
  accentColor: 'forest',
  autoFadeWhileTyping: true,
  manuscriptFontSize: 'comfortable',
  typewriterSound: false,
  typewriterScroll: false,
  dimInactiveParagraphs: false,
  dailyWordGoal: 500,
  showWordGoalCounter: true,
  lineSpacing: 'comfortable',
  fontFamily: 'serif',
  spellcheck: true,
  smartQuotes: true,
  autosaveInterval: '5s',
  typewriterVolume: 0.72,
  typewriterMuteOnBlur: true,
  reducedMotion: false,
};

const STORAGE_KEY = 'bookish_preferences';
const ACCENT_STORAGE_KEY = 'bookish_accent_color';

const VALID_FONT_SIZES: ManuscriptFontSize[] = ['compact', 'comfortable', 'large'];
const VALID_LINE_SPACINGS: ManuscriptLineSpacing[] = ['compact', 'comfortable', 'airy'];
const VALID_FONT_FAMILIES: ManuscriptFontFamily[] = ['serif', 'sans', 'mono'];
const VALID_AUTOSAVE_INTERVALS: AutosaveInterval[] = ['5s', '30s', 'manual'];

function getProfileStorageKey(profileId?: string): string {
  if (!profileId || profileId === 'guest_local') return STORAGE_KEY;
  return `${STORAGE_KEY}_${profileId}`;
}

export function normalizePreferences(raw: Partial<UserPreferences>, savedAccent?: AccentColorId | null): UserPreferences {
  const candidateAccent = savedAccent || raw.accentColor;
  const accentColor = ACCENT_SWATCHES.some((s) => s.id === candidateAccent)
    ? (candidateAccent as AccentColorId)
    : DEFAULT_PREFERENCES.accentColor;
  const manuscriptFontSize = VALID_FONT_SIZES.includes(raw.manuscriptFontSize as ManuscriptFontSize)
    ? (raw.manuscriptFontSize as ManuscriptFontSize)
    : DEFAULT_PREFERENCES.manuscriptFontSize;
  const lineSpacing = VALID_LINE_SPACINGS.includes(raw.lineSpacing as ManuscriptLineSpacing)
    ? (raw.lineSpacing as ManuscriptLineSpacing)
    : DEFAULT_PREFERENCES.lineSpacing;
  const fontFamily = VALID_FONT_FAMILIES.includes(raw.fontFamily as ManuscriptFontFamily)
    ? (raw.fontFamily as ManuscriptFontFamily)
    : DEFAULT_PREFERENCES.fontFamily;
  const autosaveInterval = VALID_AUTOSAVE_INTERVALS.includes(raw.autosaveInterval as AutosaveInterval)
    ? (raw.autosaveInterval as AutosaveInterval)
    : DEFAULT_PREFERENCES.autosaveInterval;
  const dailyWordGoalRaw = typeof raw.dailyWordGoal === 'number' && Number.isFinite(raw.dailyWordGoal)
    ? Math.round(raw.dailyWordGoal)
    : DEFAULT_PREFERENCES.dailyWordGoal;
  const dailyWordGoal = Math.max(0, Math.min(50000, dailyWordGoalRaw));
  const typewriterVolumeRaw =
    typeof raw.typewriterVolume === 'number' && Number.isFinite(raw.typewriterVolume)
      ? raw.typewriterVolume
      : DEFAULT_PREFERENCES.typewriterVolume;
  const typewriterVolume = Math.max(0, Math.min(1, Math.round(typewriterVolumeRaw * 100) / 100));

  return {
    displayName: typeof raw.displayName === 'string' && raw.displayName.trim() ? raw.displayName : DEFAULT_PREFERENCES.displayName,
    authorBio: typeof raw.authorBio === 'string' ? raw.authorBio : DEFAULT_PREFERENCES.authorBio,
    accentColor,
    autoFadeWhileTyping:
      typeof raw.autoFadeWhileTyping === 'boolean'
        ? raw.autoFadeWhileTyping
        : DEFAULT_PREFERENCES.autoFadeWhileTyping,
    manuscriptFontSize,
    typewriterSound: Boolean(raw.typewriterSound),
    typewriterScroll: Boolean(raw.typewriterScroll),
    dimInactiveParagraphs: Boolean(raw.dimInactiveParagraphs),
    dailyWordGoal,
    showWordGoalCounter:
      typeof raw.showWordGoalCounter === 'boolean'
        ? raw.showWordGoalCounter
        : DEFAULT_PREFERENCES.showWordGoalCounter,
    lineSpacing,
    fontFamily,
    spellcheck:
      typeof raw.spellcheck === 'boolean' ? raw.spellcheck : DEFAULT_PREFERENCES.spellcheck,
    smartQuotes:
      typeof raw.smartQuotes === 'boolean' ? raw.smartQuotes : DEFAULT_PREFERENCES.smartQuotes,
    autosaveInterval,
    typewriterVolume,
    typewriterMuteOnBlur:
      typeof raw.typewriterMuteOnBlur === 'boolean'
        ? raw.typewriterMuteOnBlur
        : DEFAULT_PREFERENCES.typewriterMuteOnBlur,
    reducedMotion: Boolean(raw.reducedMotion),
  };
}

export function loadPreferences(profileId?: string): UserPreferences {
  try {
    const key = getProfileStorageKey(profileId);
    const raw = localStorage.getItem(key) || (key !== STORAGE_KEY ? localStorage.getItem(STORAGE_KEY) : null);
    const savedAccent = (
      key === STORAGE_KEY ? localStorage.getItem(ACCENT_STORAGE_KEY) : null
    ) as AccentColorId | null;
    const parsed = raw ? (JSON.parse(raw) as Partial<UserPreferences>) : {};
    return normalizePreferences(parsed, savedAccent);
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: UserPreferences, profileId?: string): void {
  try {
    const key = getProfileStorageKey(profileId);
    localStorage.setItem(key, JSON.stringify(prefs));
    localStorage.setItem(ACCENT_STORAGE_KEY, prefs.accentColor);
  } catch {
    // Ignore storage quota issues
  }
}

export function getManuscriptFontSizePx(size: ManuscriptFontSize): number {
  if (size === 'compact') return 16;
  if (size === 'large') return 20;
  return 18;
}

export function getManuscriptLineHeight(spacing: ManuscriptLineSpacing): number {
  if (spacing === 'compact') return 1.5;
  if (spacing === 'airy') return 2.15;
  return 1.8;
}

export function getManuscriptFontClass(family: ManuscriptFontFamily): string {
  if (family === 'sans') return 'font-ui';
  if (family === 'mono') return 'font-stats';
  return 'font-manuscript';
}

export function getAutosaveDebounceMs(interval: AutosaveInterval): number | null {
  if (interval === 'manual') return null;
  if (interval === '30s') return 30000;
  return 5000;
}
