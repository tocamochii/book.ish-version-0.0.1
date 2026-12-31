import { AudioSynthesisResult, StoryLibraryItem } from '../types';

export interface WriterProfile {
  id: string;
  label: string;
  isLocal: boolean;
  createdAt: string;
}

export const DEFAULT_PROFILE: WriterProfile = {
  id: 'guest_local',
  label: 'Guest / Local',
  isLocal: true,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const PROFILES_KEY = 'bookish_profiles';
const ACTIVE_PROFILE_KEY = 'bookish_active_profile_id';
const LEGACY_LIBRARY_KEY = 'gemini_wattpad_library_items';
const LEGACY_AUDIO_KEY = 'gemini_speech_history';

function libraryKeyFor(profileId: string): string {
  return `bookish_${profileId}_library_items`;
}

function audioKeyFor(profileId: string): string {
  return `bookish_${profileId}_speech_history`;
}

/**
 * Clean repository abstraction so localStorage persistence can be swapped
 * for a cloud-backed implementation (e.g., Supabase or Firebase Auth + Firestore)
 * without rewriting UI components.
 */
export interface LibraryRepository {
  getProfiles(): WriterProfile[];
  getActiveProfile(): WriterProfile;
  switchProfile(profileId: string): WriterProfile;
  createProfile(label: string): WriterProfile;
  loadLibrary(profileId: string, fallback: StoryLibraryItem[]): StoryLibraryItem[];
  saveLibrary(profileId: string, items: StoryLibraryItem[]): void;
  loadAudioHistory(profileId: string): AudioSynthesisResult[];
  saveAudioHistory(profileId: string, history: AudioSynthesisResult[]): void;
}

function sanitizeProfileId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return cleaned || `profile_${Date.now()}`;
}

export class LocalStorageLibraryRepository implements LibraryRepository {
  getProfiles(): WriterProfile[] {
    try {
      const raw = localStorage.getItem(PROFILES_KEY);
      if (!raw) return [DEFAULT_PROFILE];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) return [DEFAULT_PROFILE];
      const hasDefault = parsed.some((p: WriterProfile) => p?.id === DEFAULT_PROFILE.id);
      return hasDefault ? parsed : [DEFAULT_PROFILE, ...parsed];
    } catch {
      return [DEFAULT_PROFILE];
    }
  }

  getActiveProfile(): WriterProfile {
    const profiles = this.getProfiles();
    try {
      const activeId = localStorage.getItem(ACTIVE_PROFILE_KEY);
      const found = profiles.find((p) => p.id === activeId);
      return found || DEFAULT_PROFILE;
    } catch {
      return DEFAULT_PROFILE;
    }
  }

  switchProfile(profileId: string): WriterProfile {
    const profiles = this.getProfiles();
    const target = profiles.find((p) => p.id === profileId) || DEFAULT_PROFILE;
    try {
      localStorage.setItem(ACTIVE_PROFILE_KEY, target.id);
    } catch {
      // Ignore storage quota issues
    }
    return target;
  }

  createProfile(label: string): WriterProfile {
    const trimmed = label.trim() || 'Local Writer';
    const existing = this.getProfiles();
    let id = sanitizeProfileId(trimmed);
    if (existing.some((p) => p.id === id)) {
      id = `${id}_${Date.now().toString(36).slice(-4)}`;
    }
    const nextProfile: WriterProfile = {
      id,
      label: trimmed,
      isLocal: true,
      createdAt: new Date().toISOString(),
    };
    const nextList = [...existing, nextProfile];
    try {
      localStorage.setItem(PROFILES_KEY, JSON.stringify(nextList));
      localStorage.setItem(ACTIVE_PROFILE_KEY, nextProfile.id);
    } catch {
      // Ignore storage quota issues
    }
    return nextProfile;
  }

  loadLibrary(profileId: string, fallback: StoryLibraryItem[]): StoryLibraryItem[] {
    try {
      const namespacedKey = libraryKeyFor(profileId);
      let raw = localStorage.getItem(namespacedKey);

      // Preserve existing data for Guest / Local from legacy pre-namespaced key
      if (raw === null && profileId === DEFAULT_PROFILE.id) {
        const legacy = localStorage.getItem(LEGACY_LIBRARY_KEY);
        if (legacy !== null) {
          raw = legacy;
        }
      }

      if (raw === null) {
        return profileId === DEFAULT_PROFILE.id ? fallback : [];
      }

      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch {
      return profileId === DEFAULT_PROFILE.id ? fallback : [];
    }
  }

  saveLibrary(profileId: string, items: StoryLibraryItem[]): void {
    const serialized = JSON.stringify(items);
    localStorage.setItem(libraryKeyFor(profileId), serialized);
  }

  loadAudioHistory(profileId: string): AudioSynthesisResult[] {
    try {
      let raw = localStorage.getItem(audioKeyFor(profileId));
      if (raw === null && profileId === DEFAULT_PROFILE.id) {
        raw = localStorage.getItem(LEGACY_AUDIO_KEY);
      }
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  saveAudioHistory(profileId: string, history: AudioSynthesisResult[]): void {
    try {
      localStorage.setItem(audioKeyFor(profileId), JSON.stringify(history));
    } catch (e) {
      console.warn('Audio history save failed:', e);
    }
  }
}

export const libraryRepository: LibraryRepository = new LocalStorageLibraryRepository();
