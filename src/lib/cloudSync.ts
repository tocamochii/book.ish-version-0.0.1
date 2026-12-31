import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { BookStudioData, StoryLibraryItem } from '../types';
import {
  AccentColorId,
  AutosaveInterval,
  DEFAULT_PREFERENCES,
  ManuscriptFontFamily,
  ManuscriptFontSize,
  ManuscriptLineSpacing,
  UserPreferences,
} from '../utils/preferences';
import { db, handleFirestoreError, OperationType } from './firebase';

const VALID_ACCENTS: AccentColorId[] = ['forest', 'terracotta', 'plum', 'slate', 'amber', 'darkpink'];
const VALID_FONT_SIZES: ManuscriptFontSize[] = ['compact', 'comfortable', 'large'];
const VALID_LINE_SPACINGS: ManuscriptLineSpacing[] = ['compact', 'comfortable', 'airy'];
const VALID_FONT_FAMILIES: ManuscriptFontFamily[] = ['serif', 'sans', 'mono'];
const VALID_AUTOSAVE_INTERVALS: AutosaveInterval[] = ['5s', '30s', 'manual'];
const ALLOWED_BOOK_DATA_KEYS = new Set([
  'book_metadata',
  'narrator_card',
  'character_cards',
  'script_segments',
  'scenes',
  'plotlines',
  'plot_cards',
  'story_notes',
  'writing_goals',
  'chapter_characters',
]);

export interface CloudUserProfile {
  ownerId: string;
  displayName: string;
  authorBio: string;
  email: string;
  accentColor: AccentColorId;
  theme: 'light' | 'dark';
  autoFadeWhileTyping: boolean;
  manuscriptFontSize: ManuscriptFontSize;
  typewriterSound: boolean;
  typewriterScroll: boolean;
  dimInactiveParagraphs: boolean;
  dailyWordGoal: number;
  showWordGoalCounter: boolean;
  lineSpacing: ManuscriptLineSpacing;
  fontFamily: ManuscriptFontFamily;
  spellcheck: boolean;
  smartQuotes: boolean;
  autosaveInterval: AutosaveInterval;
  typewriterVolume: number;
  typewriterMuteOnBlur: boolean;
  reducedMotion: boolean;
  updatedAt?: string;
}

/**
 * Recursively strips `undefined` values so Firestore accepts native Maps/Lists cleanly.
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object' && !(value instanceof Date) && !(value instanceof Timestamp)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function sanitizeBookDataForCloud(bookData: BookStudioData): Record<string, unknown> {
  const cleaned = stripUndefined(bookData) as unknown as Record<string, unknown>;
  const filtered: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(cleaned)) {
    if (ALLOWED_BOOK_DATA_KEYS.has(key)) {
      filtered[key] = val;
    }
  }
  // Never store giant base64 image blobs inside Firestore documents (1MB limit)
  const meta = filtered.book_metadata as Record<string, unknown> | undefined;
  if (meta && typeof meta.cover_image_url === 'string' && meta.cover_image_url.length > 16000) {
    meta.cover_image_url = '';
  }
  if (Array.isArray(filtered.character_cards)) {
    filtered.character_cards = (filtered.character_cards as Record<string, unknown>[]).slice(0, 150);
  }
  if (Array.isArray(filtered.script_segments)) {
    filtered.script_segments = (filtered.script_segments as Record<string, unknown>[]).slice(0, 2000);
  }
  return filtered;
}

function sanitizeStoryId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `story_${Date.now()}`;
}

function buildProfilePayload(
  uid: string,
  email: string,
  prefs: UserPreferences,
  theme: 'light' | 'dark'
) {
  const accentColor: AccentColorId = VALID_ACCENTS.includes(prefs.accentColor)
    ? prefs.accentColor
    : 'forest';
  const manuscriptFontSize: ManuscriptFontSize = VALID_FONT_SIZES.includes(prefs.manuscriptFontSize)
    ? prefs.manuscriptFontSize
    : 'comfortable';
  const lineSpacing: ManuscriptLineSpacing = VALID_LINE_SPACINGS.includes(prefs.lineSpacing)
    ? prefs.lineSpacing
    : DEFAULT_PREFERENCES.lineSpacing;
  const fontFamily: ManuscriptFontFamily = VALID_FONT_FAMILIES.includes(prefs.fontFamily)
    ? prefs.fontFamily
    : DEFAULT_PREFERENCES.fontFamily;
  const autosaveInterval: AutosaveInterval = VALID_AUTOSAVE_INTERVALS.includes(prefs.autosaveInterval)
    ? prefs.autosaveInterval
    : DEFAULT_PREFERENCES.autosaveInterval;
  const dailyWordGoal = Math.max(
    0,
    Math.min(50000, Math.round(Number.isFinite(prefs.dailyWordGoal) ? prefs.dailyWordGoal : DEFAULT_PREFERENCES.dailyWordGoal))
  );
  const typewriterVolume = Math.max(
    0,
    Math.min(1, Math.round((Number.isFinite(prefs.typewriterVolume) ? prefs.typewriterVolume : DEFAULT_PREFERENCES.typewriterVolume) * 100) / 100)
  );
  const displayName = (prefs.displayName || email.split('@')[0] || 'Writer').trim().slice(0, 80) || 'Writer';
  return {
    ownerId: uid,
    displayName,
    authorBio: (prefs.authorBio || '').slice(0, 500),
    email: (email || '').slice(0, 254),
    accentColor,
    theme: theme === 'dark' ? ('dark' as const) : ('light' as const),
    autoFadeWhileTyping: Boolean(prefs.autoFadeWhileTyping),
    manuscriptFontSize,
    typewriterSound: Boolean(prefs.typewriterSound),
    typewriterScroll: Boolean(prefs.typewriterScroll),
    dimInactiveParagraphs: Boolean(prefs.dimInactiveParagraphs),
    dailyWordGoal,
    showWordGoalCounter: Boolean(prefs.showWordGoalCounter),
    lineSpacing,
    fontFamily,
    spellcheck: Boolean(prefs.spellcheck),
    smartQuotes: Boolean(prefs.smartQuotes),
    autosaveInterval,
    typewriterVolume,
    typewriterMuteOnBlur: Boolean(prefs.typewriterMuteOnBlur),
    reducedMotion: Boolean(prefs.reducedMotion),
  };
}

export async function loadCloudUserProfile(uid: string): Promise<CloudUserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      ownerId: String(d.ownerId || uid),
      displayName: String(d.displayName || 'Writer'),
      authorBio: String(d.authorBio || ''),
      email: String(d.email || ''),
      accentColor: VALID_ACCENTS.includes(d.accentColor) ? d.accentColor : 'forest',
      theme: d.theme === 'dark' ? 'dark' : 'light',
      autoFadeWhileTyping: Boolean(d.autoFadeWhileTyping),
      manuscriptFontSize: VALID_FONT_SIZES.includes(d.manuscriptFontSize)
        ? d.manuscriptFontSize
        : 'comfortable',
      typewriterSound: Boolean(d.typewriterSound),
      typewriterScroll: Boolean(d.typewriterScroll),
      dimInactiveParagraphs: Boolean(d.dimInactiveParagraphs),
      dailyWordGoal:
        typeof d.dailyWordGoal === 'number' && Number.isFinite(d.dailyWordGoal)
          ? Math.max(0, Math.min(50000, Math.round(d.dailyWordGoal)))
          : DEFAULT_PREFERENCES.dailyWordGoal,
      showWordGoalCounter:
        typeof d.showWordGoalCounter === 'boolean'
          ? d.showWordGoalCounter
          : DEFAULT_PREFERENCES.showWordGoalCounter,
      lineSpacing: VALID_LINE_SPACINGS.includes(d.lineSpacing)
        ? d.lineSpacing
        : DEFAULT_PREFERENCES.lineSpacing,
      fontFamily: VALID_FONT_FAMILIES.includes(d.fontFamily)
        ? d.fontFamily
        : DEFAULT_PREFERENCES.fontFamily,
      spellcheck:
        typeof d.spellcheck === 'boolean' ? d.spellcheck : DEFAULT_PREFERENCES.spellcheck,
      smartQuotes:
        typeof d.smartQuotes === 'boolean' ? d.smartQuotes : DEFAULT_PREFERENCES.smartQuotes,
      autosaveInterval: VALID_AUTOSAVE_INTERVALS.includes(d.autosaveInterval)
        ? d.autosaveInterval
        : DEFAULT_PREFERENCES.autosaveInterval,
      typewriterVolume:
        typeof d.typewriterVolume === 'number' && Number.isFinite(d.typewriterVolume)
          ? Math.max(0, Math.min(1, d.typewriterVolume))
          : DEFAULT_PREFERENCES.typewriterVolume,
      typewriterMuteOnBlur:
        typeof d.typewriterMuteOnBlur === 'boolean'
          ? d.typewriterMuteOnBlur
          : DEFAULT_PREFERENCES.typewriterMuteOnBlur,
      reducedMotion: Boolean(d.reducedMotion),
      updatedAt:
        d.updatedAt instanceof Timestamp
          ? d.updatedAt.toDate().toISOString()
          : typeof d.updatedAt === 'string'
          ? d.updatedAt
          : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudUserProfile(
  uid: string,
  email: string,
  prefs: UserPreferences,
  theme: 'light' | 'dark'
): Promise<string> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const payload = buildProfilePayload(uid, email, prefs, theme);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        displayName: payload.displayName,
        authorBio: payload.authorBio,
        email: payload.email,
        accentColor: payload.accentColor,
        theme: payload.theme,
        autoFadeWhileTyping: payload.autoFadeWhileTyping,
        manuscriptFontSize: payload.manuscriptFontSize,
        typewriterSound: payload.typewriterSound,
        typewriterScroll: payload.typewriterScroll,
        dimInactiveParagraphs: payload.dimInactiveParagraphs,
        dailyWordGoal: payload.dailyWordGoal,
        showWordGoalCounter: payload.showWordGoalCounter,
        lineSpacing: payload.lineSpacing,
        fontFamily: payload.fontFamily,
        spellcheck: payload.spellcheck,
        smartQuotes: payload.smartQuotes,
        autosaveInterval: payload.autosaveInterval,
        typewriterVolume: payload.typewriterVolume,
        typewriterMuteOnBlur: payload.typewriterMuteOnBlur,
        reducedMotion: payload.reducedMotion,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return new Date().toISOString();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCloudStories(uid: string): Promise<StoryLibraryItem[]> {
  const path = `users/${uid}/stories`;
  try {
    const q = query(
      collection(db, 'users', uid, 'stories'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    const items: StoryLibraryItem[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (!d || !d.data) return;
      const updatedIso =
        typeof d.clientUpdatedAt === 'string' && d.clientUpdatedAt
          ? d.clientUpdatedAt
          : d.updatedAt instanceof Timestamp
          ? d.updatedAt.toDate().toISOString()
          : new Date().toISOString();
      const createdIso =
        typeof d.clientCreatedAt === 'string' && d.clientCreatedAt
          ? d.clientCreatedAt
          : d.createdAt instanceof Timestamp
          ? d.createdAt.toDate().toISOString()
          : updatedIso;

      items.push({
        id: String(d.id || docSnap.id),
        data: d.data as BookStudioData,
        createdAt: createdIso,
        updatedAt: updatedIso,
        deletedAt: typeof d.deletedAt === 'string' ? d.deletedAt : null,
        stats: {
          viewsCount: typeof d.viewsCount === 'number' ? d.viewsCount : 0,
          likesCount: typeof d.likesCount === 'number' ? d.likesCount : 0,
          wordCount: typeof d.wordCount === 'number' ? d.wordCount : 0,
          estimatedListenMinutes:
            typeof d.estimatedListenMinutes === 'number' ? d.estimatedListenMinutes : 1,
        },
      });
    });
    return items.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertCloudStory(uid: string, item: StoryLibraryItem): Promise<void> {
  const storyId = sanitizeStoryId(item.id);
  const path = `users/${uid}/stories/${storyId}`;
  const ref = doc(db, 'users', uid, 'stories', storyId);

  const sanitizedData = sanitizeBookDataForCloud(item.data);
  const coverPresetId = (item.data.book_metadata.cover_preset_id || '').slice(0, 64);

  const sharedFields: Record<string, unknown> = {
    title: (item.data.book_metadata.title || 'Untitled Novel').slice(0, 200),
    genre: (item.data.book_metadata.genre || 'Fiction').slice(0, 80),
    deletedAt: item.deletedAt ? String(item.deletedAt).slice(0, 64) : null,
    clientUpdatedAt: String(item.updatedAt || new Date().toISOString()).slice(0, 64),
    wordCount: Math.max(0, Math.min(5000000, Math.round(item.stats?.wordCount || 0))),
    estimatedListenMinutes: Math.max(
      0,
      Math.min(100000, Math.round(item.stats?.estimatedListenMinutes || 1))
    ),
    viewsCount: Math.max(0, Math.round(item.stats?.viewsCount || 0)),
    likesCount: Math.max(0, Math.round(item.stats?.likesCount || 0)),
    data: sanitizedData,
    updatedAt: serverTimestamp(),
  };

  if (coverPresetId) {
    sharedFields.coverPresetId = coverPresetId;
  }

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, sharedFields);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        id: storyId,
        clientCreatedAt: String(item.createdAt || item.updatedAt || new Date().toISOString()).slice(
          0,
          64
        ),
        ...sharedFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudStory(uid: string, storyId: string): Promise<void> {
  const safeId = sanitizeStoryId(storyId);
  const path = `users/${uid}/stories/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'stories', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncLibraryToCloud(
  uid: string,
  email: string,
  prefs: UserPreferences,
  theme: 'light' | 'dark',
  items: StoryLibraryItem[],
  deletedIds: string[] = []
): Promise<string> {
  // Always ensure the parent /users/{uid} document exists before writing stories
  await saveCloudUserProfile(uid, email, prefs, theme);

  await Promise.all([
    ...items.map((item) => upsertCloudStory(uid, item)),
    ...deletedIds.map((id) => deleteCloudStory(uid, id)),
  ]);

  return new Date().toISOString();
}
