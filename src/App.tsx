import React, { useState, useEffect, useCallback, useRef, Suspense, lazy } from 'react';
import { MotionConfig } from 'motion/react';
import { AlertTriangle, Download, RotateCcw, X } from 'lucide-react';
import { Header, ActiveTabType } from './components/Header';
import { StoryLibrary } from './components/StoryLibrary';
import { ChapterEditor } from './components/ChapterEditor';
const PlotGrid = lazy(() => import('./components/PlotGrid').then((m) => ({ default: m.PlotGrid })));
const CharacterStudio = lazy(() =>
  import('./components/CharacterStudio').then((m) => ({ default: m.CharacterStudio }))
);
const Reader3DView = lazy(() =>
  import('./components/Reader3DView').then((m) => ({ default: m.Reader3DView }))
);
import { PreferencesDrawer, PreferencesSection } from './components/PreferencesDrawer';
import { NewStoryModal, StoryTemplateId } from './components/NewStoryModal';
import { AuthModal } from './components/AuthModal';
import { useAuth } from './components/AuthContext';
import {
  loadCloudStories,
  loadCloudUserProfile,
  syncLibraryToCloud,
  deleteCloudStory,
} from './lib/cloudSync';
import { DEFAULT_BOOK_DATA, INITIAL_LIBRARY_ITEMS } from './data/sampleBooks';
import { BookStudioData, AudioSynthesisResult, StoryLibraryItem } from './types';
import { ensureBookStructure, getTotalManuscriptWords } from './utils/manuscript';
import {
  getAutosaveDebounceMs,
  loadPreferences,
  normalizePreferences,
  savePreferences,
  UserPreferences,
} from './utils/preferences';
import { libraryRepository, WriterProfile } from './utils/storageRepository';
import { setTypewriterMuteOnBlur, setTypewriterVolume } from './utils/typewriterAudio';

const TRASH_RETENTION_DAYS = 30;
const TRASH_RETENTION_MS = TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;

function purgeExpiredTrash(items: StoryLibraryItem[]): StoryLibraryItem[] {
  const cutoff = Date.now() - TRASH_RETENTION_MS;
  return items.filter((item) => {
    if (!item.deletedAt) return true;
    const deletedMs = new Date(item.deletedAt).getTime();
    if (Number.isNaN(deletedMs)) return true;
    return deletedMs > cutoff;
  });
}

function normalizeLibraryItems(items: StoryLibraryItem[]): StoryLibraryItem[] {
  return purgeExpiredTrash(items).map((item) => {
    const structured = ensureBookStructure(item.data);
    const wordCount = getTotalManuscriptWords(structured);
    return {
      ...item,
      data: structured,
      stats: {
        ...item.stats,
        wordCount,
        estimatedListenMinutes: Math.max(1, Math.ceil(wordCount / 150)),
      },
    };
  });
}

const BOOK_WORKSPACE_TABS: { id: ActiveTabType; label: string }[] = [
  { id: 'chapter_writer', label: 'Write' },
  { id: 'plot_grid', label: 'Plot Grid' },
  { id: 'characters', label: 'Characters' },
  { id: 'reader', label: 'Reader' },
];

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('book_studio_theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const {
    user,
    authReady,
    signOutUser,
    refreshUser,
    resendVerificationEmail,
  } = useAuth();
  const isSignedIn = Boolean(user);
  const isCloudVerified = Boolean(user && user.emailVerified);

  const [profiles, setProfiles] = useState<WriterProfile[]>(() => libraryRepository.getProfiles());
  const [activeProfile, setActiveProfile] = useState<WriterProfile>(() =>
    libraryRepository.getActiveProfile()
  );

  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    loadPreferences(libraryRepository.getActiveProfile().id)
  );
  const [showPreferencesDrawer, setShowPreferencesDrawer] = useState(false);
  const [preferencesInitialSection, setPreferencesInitialSection] =
    useState<PreferencesSection>('personalization');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authModalDefaultTab, setAuthModalDefaultTab] = useState<'signin' | 'signup'>('signin');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('book_studio_theme', theme);
    } catch {
      // Ignore storage quota issues
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-accent', preferences.accentColor);
    document.documentElement.setAttribute(
      'data-reduced-motion',
      preferences.reducedMotion ? 'true' : 'false'
    );
    setTypewriterVolume(preferences.typewriterVolume);
    setTypewriterMuteOnBlur(preferences.typewriterMuteOnBlur);
    savePreferences(preferences, activeProfile.id);
  }, [preferences, activeProfile.id]);

  const [libraryItems, setLibraryItems] = useState<StoryLibraryItem[]>(() => {
    const profile = libraryRepository.getActiveProfile();
    return normalizeLibraryItems(
      libraryRepository.loadLibrary(profile.id, INITIAL_LIBRARY_ITEMS)
    );
  });

  const [activeBookId, setActiveBookId] = useState<string>(() => {
    return libraryItems[0]?.id || 'story_default_1';
  });

  const activeBookItem = libraryItems.find((item) => item.id === activeBookId) || libraryItems[0];
  const data = ensureBookStructure(activeBookItem?.data || DEFAULT_BOOK_DATA);

  const [viewMode, setViewMode] = useState<'3d_page_curl' | 'scroll'>(
    data.book_metadata.view_mode_preference || '3d_page_curl'
  );

  const [activeTab, setActiveTabState] = useState<ActiveTabType>('story_library');
  const [libraryView, setLibraryView] = useState<'active' | 'trash'>('active');
  const [isFocusFading, setIsFocusFading] = useState(false);
  const [editorTarget, setEditorTarget] = useState<{ chapterId: string; sceneId?: string } | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showNewStoryModal, setShowNewStoryModal] = useState(false);

  // Debounced auto-save & live cloud sync status
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error' | 'unverified'>('saved');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);
  const [dismissedSaveError, setDismissedSaveError] = useState(false);
  const [backupNudgeDismissed, setBackupNudgeDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bookish_backup_nudge_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const libraryItemsRef = useRef<StoryLibraryItem[]>(libraryItems);
  const activeProfileIdRef = useRef<string>(activeProfile.id);
  const preferencesRef = useRef<UserPreferences>(preferences);
  const themeRef = useRef<'light' | 'dark'>(theme);
  const saveTimerRef = useRef<number | null>(null);
  const cloudSyncTimerRef = useRef<number | null>(null);
  const hasMountedRef = useRef(false);
  const isDirtyRef = useRef(false);
  const cloudHydratedUidRef = useRef<string | null>(null);
  const skipNextCloudPushRef = useRef(false);
  const deletedCloudIdsRef = useRef<string[]>([]);
  const trashToastTimerRef = useRef<number | null>(null);
  const [trashToast, setTrashToast] = useState<{ bookId: string; title: string } | null>(null);

  const setActiveTab = useCallback((tab: ActiveTabType) => {
    // Route any legacy 'library' (audio) target into Reader inside the active book
    const normalized: ActiveTabType = tab === 'library' ? 'reader' : tab;
    setActiveTabState(normalized);
    if (normalized === 'story_library') {
      setLibraryView('active');
      setLibraryItems((prev) => purgeExpiredTrash(prev));
    }
    if (normalized !== 'chapter_writer' && normalized !== 'grammarly_editor') {
      setIsFocusFading(false);
    }
  }, []);

  const [history, setHistory] = useState<AudioSynthesisResult[]>(() => {
    const profile = libraryRepository.getActiveProfile();
    return libraryRepository.loadAudioHistory(profile.id);
  });

  const isSignedInRef = useRef<boolean>(isSignedIn);
  const isCloudVerifiedRef = useRef<boolean>(isCloudVerified);
  useEffect(() => {
    isSignedInRef.current = isSignedIn;
    isCloudVerifiedRef.current = isCloudVerified;
  }, [isSignedIn, isCloudVerified]);

  const persistLibraryNow = useCallback((items: StoryLibraryItem[], profileId?: string) => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const targetProfileId = profileId || activeProfileIdRef.current;
    try {
      libraryRepository.saveLibrary(targetProfileId, items);
      isDirtyRef.current = false;
      setSaveStatus(isSignedInRef.current && !isCloudVerifiedRef.current ? 'unverified' : 'saved');
      setLastSavedAt(new Date().toISOString());
      setSaveErrorMessage(null);
    } catch (e) {
      const err = e as Error & { name?: string };
      const isQuota =
        err?.name === 'QuotaExceededError' ||
        err?.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        /quota/i.test(err?.message || '');
      setSaveStatus('error');
      setSaveErrorMessage(
        isQuota
          ? 'Browser storage is full. Export a JSON backup to avoid losing recent edits.'
          : 'Could not save to browser storage. Export a JSON backup to keep your work safe.'
      );
      setDismissedSaveError(false);
      console.warn('LocalStorage save failed:', e);
    }
  }, []);

  useEffect(() => {
    preferencesRef.current = preferences;
  }, [preferences]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  const performCloudSync = useCallback(
    async (
      uid: string,
      email: string,
      itemsToSync: StoryLibraryItem[],
      prefsToSync: UserPreferences,
      themeToSync: 'light' | 'dark'
    ) => {
      setSaveStatus('saving');
      const deletedIds = [...deletedCloudIdsRef.current];
      try {
        const syncedAt = await syncLibraryToCloud(
          uid,
          email,
          prefsToSync,
          themeToSync,
          itemsToSync,
          deletedIds
        );
        deletedCloudIdsRef.current = deletedCloudIdsRef.current.filter(
          (id) => !deletedIds.includes(id)
        );
        setLastSavedAt(syncedAt);
        setSaveStatus('saved');
        setSaveErrorMessage(null);
      } catch (e) {
        setSaveStatus('error');
        setSaveErrorMessage(
          'Cloud sync paused temporarily. Your drafts are safely saved locally on this device.'
        );
        setDismissedSaveError(false);
        console.warn('Cloud sync failed:', e);
      }
    },
    []
  );

  // Hydrate profile & stories from Firestore when a verified user signs in
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      cloudHydratedUidRef.current = null;
      return;
    }
    if (!user.emailVerified) {
      setSaveStatus('unverified');
      return;
    }
    if (cloudHydratedUidRef.current === user.uid) return;
    cloudHydratedUidRef.current = user.uid;

    let cancelled = false;
    (async () => {
      setSaveStatus('saving');
      try {
        const [cloudProfile, cloudStories] = await Promise.all([
          loadCloudUserProfile(user.uid),
          loadCloudStories(user.uid),
        ]);
        if (cancelled) return;

        const currentLocalItems = libraryItemsRef.current;
        const userPrefs = preferencesRef.current;
        const currentTheme = themeRef.current;

        if (!cloudProfile) {
          // Brand-new cloud account: carry over local pen name / preferences / drafts safely
          const seedPrefs: UserPreferences = {
            ...userPrefs,
            displayName:
              userPrefs.displayName && userPrefs.displayName !== 'Writer'
                ? userPrefs.displayName
                : user.displayName || user.email?.split('@')[0] || 'Writer',
          };
          setPreferences(seedPrefs);
          await performCloudSync(
            user.uid,
            user.email || '',
            currentLocalItems,
            seedPrefs,
            currentTheme
          );
          return;
        }

        // Apply saved cloud profile & preferences
        const hydratedPrefs = normalizePreferences(cloudProfile);
        skipNextCloudPushRef.current = true;
        setPreferences(hydratedPrefs);
        setTheme(cloudProfile.theme);

        // Merge cloud stories with any local drafts (preferring newest updatedAt)
        const mergedMap = new Map<string, StoryLibraryItem>();
        for (const item of cloudStories) {
          mergedMap.set(item.id, item);
        }
        let hasLocalAdditions = false;
        for (const localItem of currentLocalItems) {
          const existingCloud = mergedMap.get(localItem.id);
          if (!existingCloud) {
            if (cloudStories.length === 0 || localItem.id.startsWith('story_custom_') || localItem.id.startsWith('story_imp_') || localItem.id.startsWith('story_dup_')) {
              mergedMap.set(localItem.id, localItem);
              hasLocalAdditions = true;
            }
          } else {
            const localMs = new Date(localItem.updatedAt || 0).getTime();
            const cloudMs = new Date(existingCloud.updatedAt || 0).getTime();
            if (localMs > cloudMs) {
              mergedMap.set(localItem.id, localItem);
              hasLocalAdditions = true;
            }
          }
        }
        const nextMerged = normalizeLibraryItems(Array.from(mergedMap.values())).sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
        if (nextMerged.length > 0) {
          skipNextCloudPushRef.current = true;
          libraryRepository.saveLibrary(activeProfileIdRef.current, nextMerged);
          setLibraryItems(nextMerged);
          setActiveBookId((prev) =>
            nextMerged.some((b) => b.id === prev) ? prev : nextMerged[0]?.id || prev
          );
        }
        if (hasLocalAdditions) {
          await performCloudSync(
            user.uid,
            user.email || '',
            nextMerged,
            hydratedPrefs,
            cloudProfile.theme
          );
        } else {
          setLastSavedAt(cloudProfile.updatedAt || new Date().toISOString());
          setSaveStatus('saved');
          setSaveErrorMessage(null);
        }
      } catch (e) {
        if (cancelled) return;
        console.warn('Cloud hydration failed:', e);
        setSaveStatus('error');
        setSaveErrorMessage(
          'Could not reach cloud storage right now. Your local drafts remain available.'
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user, performCloudSync]);

  // Local auto-save + debounced cloud sync for manuscripts
  useEffect(() => {
    libraryItemsRef.current = libraryItems;
    activeProfileIdRef.current = activeProfile.id;
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    isDirtyRef.current = true;
    setSaveStatus('saving');
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      persistLibraryNow(libraryItemsRef.current, activeProfileIdRef.current);
      const debounceMs = getAutosaveDebounceMs(preferencesRef.current.autosaveInterval);
      if (isCloudVerified && user && !skipNextCloudPushRef.current && debounceMs !== null) {
        if (cloudSyncTimerRef.current !== null) {
          window.clearTimeout(cloudSyncTimerRef.current);
        }
        cloudSyncTimerRef.current = window.setTimeout(() => {
          void performCloudSync(
            user.uid,
            user.email || '',
            libraryItemsRef.current,
            preferencesRef.current,
            themeRef.current
          );
        }, debounceMs);
      }
      if (skipNextCloudPushRef.current) {
        skipNextCloudPushRef.current = false;
      }
    }, 600);
  }, [libraryItems, activeProfile.id, persistLibraryNow, isCloudVerified, user, performCloudSync]);

  // Debounced cloud sync when preferences or theme change for signed-in verified users
  useEffect(() => {
    if (!hasMountedRef.current || !isCloudVerified || !user) return;
    if (cloudHydratedUidRef.current !== user.uid) return;
    if (skipNextCloudPushRef.current) {
      skipNextCloudPushRef.current = false;
      return;
    }
    const debounceMs = getAutosaveDebounceMs(preferences.autosaveInterval);
    if (debounceMs === null) return;
    if (cloudSyncTimerRef.current !== null) {
      window.clearTimeout(cloudSyncTimerRef.current);
    }
    cloudSyncTimerRef.current = window.setTimeout(() => {
      void performCloudSync(
        user.uid,
        user.email || '',
        libraryItemsRef.current,
        preferencesRef.current,
        themeRef.current
      );
    }, Math.min(debounceMs, 5000));
  }, [preferences, theme, isCloudVerified, user, performCloudSync]);

  useEffect(() => {
    const flushSave = () => {
      if (isDirtyRef.current) {
        persistLibraryNow(libraryItemsRef.current, activeProfileIdRef.current);
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushSave();
      }
    };
    window.addEventListener('blur', flushSave);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', flushSave);
    return () => {
      window.removeEventListener('blur', flushSave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', flushSave);
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      if (cloudSyncTimerRef.current !== null) {
        window.clearTimeout(cloudSyncTimerRef.current);
      }
      if (trashToastTimerRef.current !== null) {
        window.clearTimeout(trashToastTimerRef.current);
      }
      flushSave();
    };
  }, [persistLibraryNow]);

  useEffect(() => {
    libraryRepository.saveAudioHistory(activeProfile.id, history);
  }, [history, activeProfile.id]);

  const handleSwitchProfile = (profileId: string) => {
    if (isDirtyRef.current) {
      persistLibraryNow(libraryItemsRef.current, activeProfileIdRef.current);
    }
    const nextProfile = libraryRepository.switchProfile(profileId);
    activeProfileIdRef.current = nextProfile.id;
    const nextItems = normalizeLibraryItems(
      libraryRepository.loadLibrary(nextProfile.id, INITIAL_LIBRARY_ITEMS)
    );
    const nextHistory = libraryRepository.loadAudioHistory(nextProfile.id);
    setActiveProfile(nextProfile);
    setProfiles(libraryRepository.getProfiles());
    setPreferences(loadPreferences(nextProfile.id));
    hasMountedRef.current = false;
    setLibraryItems(nextItems);
    setHistory(nextHistory);
    setActiveBookId(nextItems[0]?.id || 'story_default_1');
    setActiveTab('story_library');
  };

  const handleCreateProfile = (label: string) => {
    if (isDirtyRef.current) {
      persistLibraryNow(libraryItemsRef.current, activeProfileIdRef.current);
    }
    const nextProfile = libraryRepository.createProfile(label);
    activeProfileIdRef.current = nextProfile.id;
    setProfiles(libraryRepository.getProfiles());
    setActiveProfile(nextProfile);
    setPreferences(loadPreferences(nextProfile.id));
    hasMountedRef.current = false;
    setLibraryItems([]);
    setHistory([]);
    setActiveTab('story_library');
  };

  const handleUpdateBookDataById = (bookId: string, newData: BookStudioData) => {
    const structured = ensureBookStructure(newData);
    const wordCount = getTotalManuscriptWords(structured);
    setLibraryItems((prev) =>
      prev.map((item) =>
        item.id === bookId
          ? {
              ...item,
              data: structured,
              updatedAt: new Date().toISOString(),
              stats: {
                ...item.stats,
                wordCount,
                estimatedListenMinutes: Math.max(1, Math.ceil(wordCount / 150)),
              },
            }
          : item
      )
    );
  };

  const handleUpdateActiveBookData = (newData: BookStudioData) => {
    handleUpdateBookDataById(activeBookId, newData);
  };

  const handleSelectBook = (bookId: string) => {
    setActiveBookId(bookId);
    const found = libraryItems.find((item) => item.id === bookId);
    if (found) {
      setViewMode(found.data.book_metadata.view_mode_preference || '3d_page_curl');
    }
  };

  const handleCreateStoryFromModal = (
    title: string,
    blurb: string,
    template: StoryTemplateId = 'blank'
  ) => {
    const newId = `story_custom_${Date.now()}`;
    const now = new Date().toISOString();
    const trimmedTitle = title.trim();
    const trimmedBlurb = blurb.trim();

    const baseChapters =
      template === 'multi_chapter'
        ? [
            { chapter_id: 'ch_01', chapter_number: 1, title: 'Chapter 1' },
            { chapter_id: 'ch_02', chapter_number: 2, title: 'Chapter 2' },
            { chapter_id: 'ch_03', chapter_number: 3, title: 'Chapter 3' },
          ]
        : [
            {
              chapter_id: 'ch_01',
              chapter_number: 1,
              title:
                template === 'one_shot'
                  ? 'One-Shot'
                  : template === 'scene_sketch'
                  ? 'Sketch 1'
                  : 'Chapter 1',
            },
          ];

    const seedNotes =
      template === 'scene_sketch'
        ? `${trimmedBlurb ? `${trimmedBlurb}\n\n` : ''}Setting:\nMood:\nKey beat:\nLines to keep:`
        : trimmedBlurb;

    const structured = ensureBookStructure({
      book_metadata: {
        title: trimmedTitle,
        genre: 'Fiction',
        blurb: trimmedBlurb,
        cover_image_url: '',
        view_mode_preference: '3d_page_curl',
        chapters: baseChapters,
        publishing_style: template === 'multi_chapter' ? 'ao3' : 'both',
        status: template === 'blank' ? 'Draft' : 'WIP',
        tags: template === 'one_shot' ? ['Single Sitting'] : [],
      },
      narrator_card: DEFAULT_BOOK_DATA.narrator_card,
      character_cards: [],
      script_segments: baseChapters.map((ch, idx) => ({
        segment_id: idx + 1,
        chapter_id: ch.chapter_id,
        type: 'narration' as const,
        character_id: 'char_narrator_master',
        text: '',
      })),
      story_notes: seedNotes,
    });
    const wordCount = getTotalManuscriptWords(structured);

    const newItem: StoryLibraryItem = {
      id: newId,
      data: structured,
      createdAt: now,
      updatedAt: now,
      stats: {
        viewsCount: 0,
        likesCount: 0,
        wordCount,
        estimatedListenMinutes: Math.max(1, Math.ceil(wordCount / 150)),
      },
    };

    setLibraryItems((prev) => [newItem, ...prev]);
    setActiveBookId(newId);
    setEditorTarget({ chapterId: 'ch_01' });
    setActiveTab('chapter_writer');
  };

  const handleMoveToTrash = (bookId: string) => {
    const target = libraryItems.find((i) => i.id === bookId);
    const now = new Date().toISOString();
    setLibraryItems((prev) => {
      const next = prev.map((i) => (i.id === bookId ? { ...i, deletedAt: now } : i));
      if (activeBookId === bookId) {
        const nextActive = next.find((i) => !i.deletedAt);
        if (nextActive) setActiveBookId(nextActive.id);
      }
      return next;
    });
    if (target) {
      setTrashToast({ bookId, title: target.data.book_metadata.title || 'Story' });
      if (trashToastTimerRef.current !== null) {
        window.clearTimeout(trashToastTimerRef.current);
      }
      trashToastTimerRef.current = window.setTimeout(() => {
        setTrashToast(null);
      }, 5500);
    }
  };

  const handleRestoreBook = (bookId: string) => {
    setLibraryItems((prev) =>
      prev.map((i) => (i.id === bookId ? { ...i, deletedAt: null } : i))
    );
    setTrashToast((curr) => (curr?.bookId === bookId ? null : curr));
  };

  const handleDeleteBookForever = (bookId: string) => {
    if (isCloudVerified && user) {
      if (!deletedCloudIdsRef.current.includes(bookId)) {
        deletedCloudIdsRef.current.push(bookId);
      }
      void deleteCloudStory(user.uid, bookId)
        .then(() => {
          deletedCloudIdsRef.current = deletedCloudIdsRef.current.filter((id) => id !== bookId);
        })
        .catch((e) => console.warn('Cloud story delete failed:', e));
    }
    setLibraryItems((prev) => {
      const remaining = prev.filter((i) => i.id !== bookId);
      if (activeBookId === bookId) {
        const nextActive = remaining.find((i) => !i.deletedAt) || remaining[0];
        if (nextActive) setActiveBookId(nextActive.id);
      }
      return remaining;
    });
  };

  const handleDuplicateBook = (bookId: string) => {
    const target = libraryItems.find((i) => i.id === bookId);
    if (!target) return;

    const dupId = `story_dup_${Date.now()}`;
    const structured = ensureBookStructure({
      ...target.data,
      book_metadata: {
        ...target.data.book_metadata,
        title: `${target.data.book_metadata.title} (Copy)`,
      },
    });
    const dupItem: StoryLibraryItem = {
      ...target,
      id: dupId,
      data: structured,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setLibraryItems((prev) => [dupItem, ...prev]);
    setActiveBookId(dupId);
  };

  const handleImportBookJson = (jsonString: string) => {
    const parsedData: BookStudioData = ensureBookStructure(JSON.parse(jsonString));
    const newId = `story_imp_${Date.now()}`;
    const wordCount = getTotalManuscriptWords(parsedData);
    const newItem: StoryLibraryItem = {
      id: newId,
      data: parsedData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      stats: {
        viewsCount: 0,
        likesCount: 0,
        wordCount,
        estimatedListenMinutes: Math.max(1, Math.ceil(wordCount / 150)),
      },
    };

    setLibraryItems((prev) => [newItem, ...prev]);
    setActiveBookId(newId);
    setActiveTab('chapter_writer');
  };

  const handleAudioGenerated = (result: AudioSynthesisResult) => {
    setHistory((prev) => [result, ...prev]);
  };

  const handleDeleteClip = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearLibrary = () => {
    setHistory([]);
  };

  const handleOpenSceneFromPlotGrid = (chapterId: string, sceneId?: string) => {
    setEditorTarget({ chapterId, sceneId });
    setActiveTab('chapter_writer');
  };

  const handleExportLibraryJson = () => {
    try {
      const payload = JSON.stringify(libraryItems, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bookish-library-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setBackupNudgeDismissed(true);
      try {
        localStorage.setItem('bookish_backup_nudge_dismissed', '1');
      } catch {
        // Ignore storage errors
      }
    } catch {
      // Ignore download errors
    }
  };

  const dismissBackupNudge = () => {
    setBackupNudgeDismissed(true);
    try {
      localStorage.setItem('bookish_backup_nudge_dismissed', '1');
    } catch {
      // Ignore storage errors
    }
  };

  const activeLibraryItems = libraryItems.filter((item) => !item.deletedAt);
  const trashedLibraryItems = libraryItems.filter((item) => Boolean(item.deletedAt));
  const totalLibraryWords = activeLibraryItems.reduce((sum, item) => sum + (item.stats?.wordCount || 0), 0);

  const isLibraryView = activeTab === 'story_library' || activeTab === 'book_details';
  const isWriteMode = activeTab === 'chapter_writer' || activeTab === 'grammarly_editor';
  const isFullBleedWorkspace = isWriteMode || activeTab === 'plot_grid';
  const effectiveFocusFade = isFocusFading && isWriteMode && preferences.autoFadeWhileTyping;

  const effectiveDisplayName =
    preferences.displayName && preferences.displayName !== 'Writer'
      ? preferences.displayName
      : user?.displayName || user?.email?.split('@')[0] || 'Writer';
  const effectiveInitials = effectiveDisplayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'W';

  const handleSyncNow = () => {
    if (!user || !user.emailVerified) return;
    if (cloudSyncTimerRef.current !== null) {
      window.clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = null;
    }
    persistLibraryNow(libraryItemsRef.current, activeProfileIdRef.current);
    void performCloudSync(
      user.uid,
      user.email || '',
      libraryItemsRef.current,
      preferencesRef.current,
      themeRef.current
    );
  };

  const handleSignOut = async () => {
    if (isDirtyRef.current) {
      persistLibraryNow(libraryItemsRef.current, activeProfileIdRef.current);
    }
    if (cloudSyncTimerRef.current !== null) {
      window.clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = null;
    }
    cloudHydratedUidRef.current = null;
    await signOutUser();
    setSaveStatus('saved');
    setSaveErrorMessage(null);
  };

  const openProfileDrawer = () => {
    setPreferencesInitialSection('profile');
    setShowPreferencesDrawer(true);
  };

  const openAuthModal = (tab: 'signin' | 'signup' = 'signin') => {
    setAuthModalDefaultTab(tab);
    setShowAuthModal(true);
  };

  return (
    <MotionConfig reducedMotion={preferences.reducedMotion ? 'always' : 'user'}>
      <div className="min-h-screen bg-[var(--canvas-bg)] text-[var(--ink-primary)] flex flex-col font-ui transition-colors duration-200 selection:bg-[var(--accent-soft)] selection:text-[var(--ink-primary)]">
      <Header
        bookTitle={data.book_metadata.title}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        isFocusFading={effectiveFocusFade}
        onImportClick={() => setShowImportModal(true)}
        onNewStoryClick={() => setShowNewStoryModal(true)}
        onOpenPreferences={() => {
          setPreferencesInitialSection('personalization');
          setShowPreferencesDrawer(true);
        }}
        saveStatus={saveStatus}
        lastSavedAt={lastSavedAt}
        isCloudSynced={isCloudVerified}
        isSignedIn={isSignedIn}
        userDisplayName={effectiveDisplayName}
        userInitials={effectiveInitials}
        onSignInClick={() => openAuthModal('signin')}
        onOpenProfile={openProfileDrawer}
      />

      {/* Active Book Workspace View Tabs (scoped strictly to the open book) */}
      {!isLibraryView && (
        <nav
          aria-label="Book workspace views"
          className={`focus-chrome h-10 px-5 sm:px-6 border-b border-[var(--hairline)] bg-[var(--canvas-bg)]/95 backdrop-blur-sm sticky top-14 z-20 ${
            effectiveFocusFade ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <div className="max-w-[1440px] mx-auto h-full flex items-center gap-6 overflow-x-auto text-xs font-medium">
            {BOOK_WORKSPACE_TABS.map((tab) => {
              const isActive =
                activeTab === tab.id || (tab.id === 'chapter_writer' && activeTab === 'grammarly_editor');
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative h-full flex items-center whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'text-[var(--ink-primary)] font-semibold'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {tab.label}
                  {isActive && (
                    <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[var(--accent)]" />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Non-blocking storage error notice with quick JSON export */}
      {saveStatus === 'error' && !dismissedSaveError && (
        <div
          role="alert"
          className="px-5 sm:px-6 py-2.5 bg-amber-500/12 border-b border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="truncate sm:whitespace-normal">
              {saveErrorMessage || 'Could not save changes to browser storage.'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportLibraryJson}
              className="inline-flex items-center gap-1.5 h-7 px-3 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-medium transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => setDismissedSaveError(true)}
              aria-label="Dismiss save warning"
              className="p-1 rounded-md hover:bg-amber-500/20 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Non-intrusive backup nudge after first ~500 words */}
      {saveStatus !== 'error' &&
        !backupNudgeDismissed &&
        !isLibraryView &&
        (activeBookItem?.stats?.wordCount || 0) >= 500 && (
          <div
            className={`focus-chrome px-5 sm:px-6 py-2 bg-[var(--accent-soft)]/60 border-b border-[var(--hairline)] text-xs flex flex-wrap items-center justify-between gap-2.5 ${
              effectiveFocusFade ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
            <span className="text-[var(--ink-secondary)]">
              Over 500 words drafted — consider saving a quick JSON backup of your library.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportLibraryJson}
                className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-md border border-[var(--hairline)] bg-[var(--surface-bg)] hover:border-[var(--accent)] text-[11px] font-medium text-[var(--ink-primary)] transition-colors"
              >
                <Download className="w-3 h-3 text-[var(--accent)]" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={dismissBackupNudge}
                aria-label="Dismiss backup reminder"
                className="p-1 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

      {isFullBleedWorkspace ? (
        <main className="flex-1 flex flex-col min-h-0">
          {isWriteMode && (
            <ChapterEditor
              data={data}
              onUpdateData={handleUpdateActiveBookData}
              onNavigateToReader={() => setActiveTab('reader')}
              onNavigateToLibrary={() => setActiveTab('story_library')}
              onNavigateToPlotGrid={() => setActiveTab('plot_grid')}
              onAudioGenerated={handleAudioGenerated}
              audioHistory={history}
              onDeleteAudioClip={handleDeleteClip}
              isFocusFading={effectiveFocusFade}
              onFocusFadeChange={(fading) => {
                if (!preferences.autoFadeWhileTyping && fading) return;
                setIsFocusFading(fading);
              }}
              manuscriptFontSize={preferences.manuscriptFontSize}
              lineSpacing={preferences.lineSpacing}
              fontFamily={preferences.fontFamily}
              dimInactiveParagraphs={preferences.dimInactiveParagraphs}
              dailyWordGoal={preferences.dailyWordGoal}
              showWordGoalCounter={preferences.showWordGoalCounter}
              spellcheck={preferences.spellcheck}
              smartQuotes={preferences.smartQuotes}
              autosaveInterval={preferences.autosaveInterval}
              typewriterSound={preferences.typewriterSound}
              typewriterScroll={preferences.typewriterScroll}
              initialChapterId={editorTarget?.chapterId || null}
              initialSceneId={editorTarget?.sceneId || null}
              onConsumeInitialTarget={() => setEditorTarget(null)}
              saveStatus={saveStatus}
              lastSavedAt={lastSavedAt}
              saveErrorMessage={saveErrorMessage}
              onExportBackup={handleExportLibraryJson}
              isCloudSynced={isCloudVerified}
            />
          )}

          {activeTab === 'plot_grid' && (
            <Suspense
              fallback={
                <div className="flex-1 flex items-center justify-center p-12 text-xs text-[var(--ink-muted)]">
                  Loading Plot Grid…
                </div>
              }
            >
              <PlotGrid
                data={data}
                onUpdateData={handleUpdateActiveBookData}
                onOpenScene={handleOpenSceneFromPlotGrid}
              />
            </Suspense>
          )}
        </main>
      ) : (
        <main
          className={`flex-1 w-full mx-auto px-5 sm:px-8 scroll-mt-16 ${
            isLibraryView ? 'max-w-[920px] pt-7 sm:pt-9 pb-10' : 'max-w-6xl py-10'
          }`}
        >
          {isLibraryView && (
            <StoryLibrary
              libraryItems={libraryItems}
              activeBookId={activeBookId}
              onSelectBook={handleSelectBook}
              onMoveToTrash={handleMoveToTrash}
              onRestoreBook={handleRestoreBook}
              onDeleteBookForever={handleDeleteBookForever}
              onDuplicateBook={handleDuplicateBook}
              onImportBookJson={handleImportBookJson}
              onUpdateBookData={handleUpdateBookDataById}
              showImportModal={showImportModal}
              onCloseImportModal={() => setShowImportModal(false)}
              view={libraryView}
              onViewChange={(nextView) => {
                if (nextView === 'trash') {
                  setLibraryItems((prev) => purgeExpiredTrash(prev));
                }
                setLibraryView(nextView);
              }}
              onNavigateToTab={(tab) => {
                if (tab === 'grammarly_editor') setActiveTab('chapter_writer');
                if (tab === 'reader') setActiveTab('reader');
                if (tab === 'plot_grid') setActiveTab('plot_grid');
                if (tab === 'library') setActiveTab('reader');
              }}
              isSignedIn={isSignedIn}
              isCloudSynced={isCloudVerified}
              saveStatus={saveStatus}
              lastSavedAt={lastSavedAt}
              userDisplayName={effectiveDisplayName}
              userInitials={effectiveInitials}
              onSyncNow={handleSyncNow}
              onOpenProfile={openProfileDrawer}
              onSignInClick={() => openAuthModal('signin')}
            />
          )}

          {activeTab === 'characters' && (
            <Suspense
              fallback={
                <div className="flex items-center justify-center p-12 text-xs text-[var(--ink-muted)]">
                  Loading Characters…
                </div>
              }
            >
              <CharacterStudio
                data={data}
                onUpdateData={handleUpdateActiveBookData}
              />
            </Suspense>
          )}

          {activeTab === 'reader' && (
            <Suspense
              fallback={
                <div className="flex items-center justify-center p-12 text-xs text-[var(--ink-muted)]">
                  Loading Reader…
                </div>
              }
            >
              <Reader3DView
                data={data}
                viewMode={viewMode}
                onUpdateData={handleUpdateActiveBookData}
                onAudioGenerated={handleAudioGenerated}
                onNavigateHome={() => setActiveTab('story_library')}
                audioHistory={history}
                onDeleteAudioClip={handleDeleteClip}
                onClearAudioLibrary={handleClearLibrary}
              />
            </Suspense>
          )}
        </main>
      )}

      <PreferencesDrawer
        isOpen={showPreferencesDrawer}
        onClose={() => setShowPreferencesDrawer(false)}
        theme={theme}
        onSetTheme={setTheme}
        preferences={preferences}
        onUpdatePreferences={setPreferences}
        libraryCount={activeLibraryItems.length}
        totalLibraryWords={totalLibraryWords}
        onExportLibraryJson={handleExportLibraryJson}
        trashedCount={trashedLibraryItems.length}
        onOpenTrash={() => {
          setLibraryItems((prev) => purgeExpiredTrash(prev));
          setActiveTabState('story_library');
          setLibraryView('trash');
          setIsFocusFading(false);
          setShowPreferencesDrawer(false);
        }}
        activeProfile={activeProfile}
        profiles={profiles}
        onSwitchProfile={handleSwitchProfile}
        onCreateProfile={handleCreateProfile}
        initialSection={preferencesInitialSection}
        isSignedIn={isSignedIn}
        userEmail={user?.email || null}
        isEmailVerified={Boolean(user?.emailVerified)}
        isCloudSynced={isCloudVerified}
        saveStatus={saveStatus}
        lastSavedAt={lastSavedAt}
        onSignInClick={() => openAuthModal('signin')}
        onSignOutClick={handleSignOut}
        onSyncNow={handleSyncNow}
        onResendVerification={resendVerificationEmail}
        onRefreshVerification={async () => {
          const verified = await refreshUser();
          if (verified) {
            cloudHydratedUidRef.current = null;
          }
          return verified;
        }}
      />
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        defaultTab={authModalDefaultTab}
        initialPenName={preferences.displayName}
        initialAuthorNote={preferences.authorBio}
        onAuthSuccess={(penNameOverride) => {
          if (penNameOverride && penNameOverride.trim()) {
            setPreferences((prev) => ({ ...prev, displayName: penNameOverride.trim() }));
          }
        }}
      />
      <NewStoryModal
        isOpen={showNewStoryModal}
        onClose={() => setShowNewStoryModal(false)}
        onCreateStory={handleCreateStoryFromModal}
      />

      {/* Brief "Moved to Trash — Undo" toast */}
      {trashToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#222222] dark:bg-[#2C2C32] text-[#FAF9F6] shadow-xl border border-white/10 text-xs flex items-center gap-3 max-w-[calc(100vw-2rem)]"
        >
          <span className="truncate">
            Moved &ldquo;{trashToast.title}&rdquo; to Trash
          </span>
          <button
            type="button"
            onClick={() => handleRestoreBook(trashToast.bookId)}
            className="inline-flex items-center gap-1 font-semibold text-[#9BE0D5] hover:underline shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            Undo
          </button>
          <button
            type="button"
            onClick={() => setTrashToast(null)}
            aria-label="Dismiss notification"
            className="p-0.5 rounded hover:bg-white/10 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      </div>
    </MotionConfig>
  );
}
