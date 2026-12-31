import React, { useState, useEffect } from 'react';
import { BookStudioData, StoryLibraryItem } from '../types';
import { BookManager } from './BookManager';
import { EditorialCover } from './EditorialCover';
import {
  Search,
  MoreHorizontal,
  BookOpen,
  Copy,
  Trash2,
  LayoutGrid,
  X,
  RotateCcw,
  AlertTriangle,
  ArrowLeft,
  RefreshCw,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const LIBRARY_WELCOME_QUOTES: string[] = [
  'Settle in—every unfinished sentence is still waiting warmly for you.',
  'A quiet page holds no hurry; write one honest line and let the rest follow.',
  'Your stories don’t need to be perfect today, only kept alive.',
  'Welcome back to your shelf—small paragraphs build whole worlds.',
  'Take a slow breath, pick up a thread, and see where the characters wander.',
  'Even a handful of messy notes counts as coming back to the craft.',
  'The desk is yours—linger over a scene, tinker with a line, or begin anew.',
  'Good drafts grow quietly, one returning visit at a time.',
  'Leave the noise at the door; your favorite worlds are right here.',
  'Begin wherever your mind feels lightest—you can always rearrange later.',
];

const WELCOME_QUOTE_INDEX_KEY = 'bookish_library_quote_idx';
const DESK_NOTE_STORAGE_KEY = 'bookish_desk_note';

function pickNextWelcomeQuote(): string {
  try {
    const raw = localStorage.getItem(WELCOME_QUOTE_INDEX_KEY);
    const prev = raw !== null ? parseInt(raw, 10) : -1;
    const next =
      Number.isFinite(prev) && prev >= 0
        ? (prev + 1) % LIBRARY_WELCOME_QUOTES.length
        : Math.floor(Math.random() * LIBRARY_WELCOME_QUOTES.length);
    localStorage.setItem(WELCOME_QUOTE_INDEX_KEY, String(next));
    return LIBRARY_WELCOME_QUOTES[next];
  } catch {
    return LIBRARY_WELCOME_QUOTES[0];
  }
}

interface StoryLibraryProps {
  libraryItems: StoryLibraryItem[];
  activeBookId: string;
  onSelectBook: (bookId: string) => void;
  onMoveToTrash: (bookId: string) => void;
  onRestoreBook: (bookId: string) => void;
  onDeleteBookForever: (bookId: string) => void;
  onDuplicateBook: (bookId: string) => void;
  onImportBookJson: (jsonString: string) => void;
  onNavigateToTab: (tab: 'book_details' | 'grammarly_editor' | 'reader' | 'plot_grid' | 'library') => void;
  onUpdateBookData?: (bookId: string, newData: BookStudioData) => void;
  showImportModal?: boolean;
  onCloseImportModal?: () => void;
  view?: 'active' | 'trash';
  onViewChange?: (view: 'active' | 'trash') => void;
  isSignedIn?: boolean;
  isCloudSynced?: boolean;
  saveStatus?: 'saved' | 'saving' | 'error' | 'unverified';
  lastSavedAt?: string | null;
  userDisplayName?: string;
  userInitials?: string;
  onSyncNow?: () => void;
  onOpenProfile?: () => void;
  onSignInClick?: () => void;
}

export const StoryLibrary: React.FC<StoryLibraryProps> = ({
  libraryItems,
  activeBookId,
  onSelectBook,
  onMoveToTrash,
  onRestoreBook,
  onDeleteBookForever,
  onDuplicateBook,
  onImportBookJson,
  onNavigateToTab,
  onUpdateBookData,
  showImportModal = false,
  onCloseImportModal,
  view: controlledView,
  onViewChange,
  isSignedIn = false,
  isCloudSynced = false,
  saveStatus = 'saved',
  userDisplayName = 'Writer',
  userInitials = 'W',
  onSyncNow,
  onOpenProfile,
  onSignInClick,
}) => {
  const [internalView, setInternalView] = useState<'active' | 'trash'>('active');
  const view = controlledView ?? internalView;
  const setView = (next: 'active' | 'trash') => {
    setInternalView(next);
    onViewChange?.(next);
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [welcomeQuote, setWelcomeQuote] = useState<string>(() => pickNextWelcomeQuote());
  const quoteMountedRef = React.useRef(false);

  // Quiet inline focus note persisted locally
  const [focusNote, setFocusNote] = useState<string>(() => {
    try {
      return localStorage.getItem(DESK_NOTE_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [isEditingFocusNote, setIsEditingFocusNote] = useState(false);
  const [focusNoteDraft, setFocusNoteDraft] = useState('');
  const focusNoteInputRef = React.useRef<HTMLInputElement | null>(null);

  // Ensure Library always opens scrolled to the top so heading clears the sticky top bar
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    if (isEditingFocusNote) {
      focusNoteInputRef.current?.focus();
      focusNoteInputRef.current?.select();
    }
  }, [isEditingFocusNote]);

  const startEditingFocusNote = () => {
    setFocusNoteDraft(focusNote);
    setIsEditingFocusNote(true);
  };

  const commitFocusNote = () => {
    const trimmed = focusNoteDraft.trim();
    setFocusNote(trimmed);
    setIsEditingFocusNote(false);
    try {
      if (trimmed) {
        localStorage.setItem(DESK_NOTE_STORAGE_KEY, trimmed);
      } else {
        localStorage.removeItem(DESK_NOTE_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors for optional note
    }
  };

  useEffect(() => {
    if (!quoteMountedRef.current) {
      quoteMountedRef.current = true;
      return;
    }
    if (view === 'active') {
      setWelcomeQuote((prev) => {
        const next = pickNextWelcomeQuote();
        return next === prev
          ? LIBRARY_WELCOME_QUOTES[(LIBRARY_WELCOME_QUOTES.indexOf(prev) + 1) % LIBRARY_WELCOME_QUOTES.length]
          : next;
      });
    }
  }, [view]);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [openMenuBookId, setOpenMenuBookId] = useState<string | null>(null);
  const [infoModalBookItem, setInfoModalBookItem] = useState<StoryLibraryItem | null>(null);

  // Delete confirmation modal state
  const [deleteTargetItem, setDeleteTargetItem] = useState<StoryLibraryItem | null>(null);
  const [confirmPermanentDelete, setConfirmPermanentDelete] = useState(false);

  useEffect(() => {
    const closeMenu = () => setOpenMenuBookId(null);
    if (openMenuBookId) {
      window.addEventListener('click', closeMenu);
      return () => window.removeEventListener('click', closeMenu);
    }
  }, [openMenuBookId]);

  // Escape closes delete confirmation modal
  useEffect(() => {
    if (!deleteTargetItem) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDeleteTargetItem(null);
        setConfirmPermanentDelete(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [deleteTargetItem]);

  const activeItems = libraryItems.filter((item) => !item.deletedAt);
  const trashedItems = libraryItems.filter((item) => Boolean(item.deletedAt));

  // Derive the most recently edited active story/chapter for the slim "Jump back in" line
  const lastEditedItem = React.useMemo(() => {
    if (activeItems.length === 0) return null;
    return [...activeItems].sort((a, b) => {
      const aMs = new Date(a.updatedAt || 0).getTime() || 0;
      const bMs = new Date(b.updatedAt || 0).getTime() || 0;
      return bMs - aMs;
    })[0];
  }, [activeItems]);

  const lastEditedChapterLabel = React.useMemo(() => {
    if (!lastEditedItem) return '';
    const chapters = lastEditedItem.data.book_metadata.chapters || [];
    if (chapters.length === 0) return '';
    const withContent = [...chapters].reverse().find((ch) => Boolean(ch.body && ch.body.trim().length > 0));
    const target = withContent || chapters[0];
    return target?.title?.trim() || `Chapter ${target?.number ?? 1}`;
  }, [lastEditedItem]);

  const currentList = view === 'trash' ? trashedItems : activeItems;
  const filteredItems = currentList.filter((item) => {
    const q = searchQuery.toLowerCase();
    return (
      item.data.book_metadata.title.toLowerCase().includes(q) ||
      item.data.book_metadata.genre.toLowerCase().includes(q)
    );
  });

  const handleImportSubmit = () => {
    setImportError(null);
    try {
      onImportBookJson(importText);
      onCloseImportModal?.();
      setImportText('');
    } catch {
      setImportError('Invalid story JSON format. Please check the payload and try again.');
    }
  };

  const formatDate = (iso?: string | null) => {
    if (!iso) return 'Unknown';
    try {
      const date = new Date(iso);
      return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return '';
    }
  };

  const openDeleteModal = (item: StoryLibraryItem, startPermanent = false) => {
    setDeleteTargetItem(item);
    setConfirmPermanentDelete(startPermanent);
    setOpenMenuBookId(null);
  };

  const getBookCounts = (item: StoryLibraryItem) => {
    const chCount = item.data.book_metadata.chapters.length;
    const sceneCount = item.data.scenes?.length || chCount;
    const charCount = item.data.character_cards.length;
    return { chCount, sceneCount, charCount };
  };

  const getAutoDeleteLabel = (deletedAt?: string | null) => {
    if (!deletedAt) return 'Auto-deletes in 30 days';
    const deletedMs = new Date(deletedAt).getTime();
    if (Number.isNaN(deletedMs)) return 'Auto-deletes in 30 days';
    const msPerDay = 24 * 60 * 60 * 1000;
    const daysElapsed = Math.floor((Date.now() - deletedMs) / msPerDay);
    const daysRemaining = Math.max(0, 30 - daysElapsed);
    if (daysRemaining === 0) return 'Auto-deletes today';
    return `Auto-deletes in ${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'}`;
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b-2 border-[var(--hairline)]">
        <div className="space-y-1">
          {view === 'trash' && (
            <button
              type="button"
              onClick={() => setView('active')}
              className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] inline-flex items-center gap-1 transition-colors mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Library</span>
            </button>
          )}
          <h1 className="font-manuscript text-3xl sm:text-[34px] leading-tight font-semibold tracking-tight text-[var(--ink-primary)] scroll-mt-20">
            {view === 'trash' ? 'Trash' : 'Your Library'}
          </h1>
          {view !== 'trash' && (
            <p className="font-manuscript italic text-[13.5px] text-[var(--ink-secondary)] leading-relaxed">
              &ldquo;{welcomeQuote}&rdquo;
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-xs sm:text-[13px] text-[var(--ink-muted)]">
            {view === 'trash' ? (
              <span>
                {trashedItems.length} {trashedItems.length === 1 ? 'story' : 'stories'} · Items are permanently removed after 30 days
              </span>
            ) : (
              <>
                {isSignedIn ? (
                  <button
                    type="button"
                    onClick={onOpenProfile}
                    className="inline-flex items-center gap-1.5 text-[var(--ink-primary)] hover:text-[var(--accent)] transition-colors font-medium"
                  >
                    <span className="w-5 h-5 rounded-sm bg-[var(--accent)] text-[var(--accent-contrast)] font-manuscript text-[10px] font-semibold inline-flex items-center justify-center shrink-0">
                      {userInitials}
                    </span>
                    <span>{userDisplayName}</span>
                  </button>
                ) : (
                  <span>
                    {activeItems.length} {activeItems.length === 1 ? 'manuscript' : 'manuscripts'}
                  </span>
                )}
                {isSignedIn && isCloudSynced && onSyncNow && (
                  <>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={onSyncNow}
                      disabled={saveStatus === 'saving'}
                      className="inline-flex items-center gap-1 text-xs text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${saveStatus === 'saving' ? 'animate-spin' : ''}`} />
                      <span>{saveStatus === 'saving' ? 'Syncing...' : 'Sync now'}</span>
                    </button>
                  </>
                )}
                {isSignedIn && !isCloudSynced && saveStatus === 'unverified' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={onOpenProfile}
                      className="text-xs text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors"
                    >
                      Verify email to sync
                    </button>
                  </>
                )}
                {!isSignedIn && onSignInClick && (
                  <>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={onSignInClick}
                      className="text-xs text-[var(--accent)] hover:underline underline-offset-2 font-medium"
                    >
                      Sign in to sync
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 self-stretch sm:self-auto">
          <div className="relative flex-1 sm:flex-initial sm:w-60">
            <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder={view === 'trash' ? 'Filter trash…' : 'Filter by title or genre…'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[var(--surface-bg)] border border-[var(--hairline)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
            />
          </div>

          {view === 'active' && trashedItems.length > 0 && (
            <button
              type="button"
              onClick={() => setView('trash')}
              className="h-9 px-2.5 rounded-lg text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              title="Open Trash"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Trash</span>
              <span className="font-stats text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--surface-muted)] border border-[var(--hairline)] text-[var(--ink-secondary)]">
                {trashedItems.length}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Slim, borderless Jump Back In line + quiet inline focus note */}
      {view === 'active' && !searchQuery.trim() && lastEditedItem && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-6 text-xs leading-relaxed">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
            <span className="text-[var(--ink-muted)] shrink-0">Jump back in</span>
            <span aria-hidden="true" className="text-[var(--ink-muted)]">·</span>
            <button
              type="button"
              onClick={() => {
                onSelectBook(lastEditedItem.id);
                onNavigateToTab('grammarly_editor');
              }}
              className="inline-flex items-baseline gap-1.5 min-w-0 text-left group/resume"
            >
              <span className="font-manuscript font-medium text-[13px] text-[var(--ink-primary)] group-hover/resume:text-[var(--accent)] transition-colors truncate max-w-[240px] sm:max-w-[280px]">
                {lastEditedItem.data.book_metadata.title}
              </span>
              {lastEditedChapterLabel && (
                <span className="text-[var(--ink-muted)] truncate max-w-[160px] hidden sm:inline">
                  / {lastEditedChapterLabel}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectBook(lastEditedItem.id);
                onNavigateToTab('grammarly_editor');
              }}
              className="text-[var(--accent)] hover:underline underline-offset-2 font-medium shrink-0"
            >
              Resume
            </button>
          </div>

          {/* Quiet inline focus note (no borders, no icons) */}
          <div className="shrink-0 sm:max-w-[260px] w-full sm:w-auto">
            {isEditingFocusNote ? (
              <input
                ref={focusNoteInputRef}
                type="text"
                value={focusNoteDraft}
                maxLength={80}
                placeholder="Current focus…"
                aria-label="Current focus note"
                onChange={(e) => setFocusNoteDraft(e.target.value)}
                onBlur={commitFocusNote}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitFocusNote();
                  } else if (e.key === 'Escape') {
                    setIsEditingFocusNote(false);
                  }
                }}
                className="w-full sm:w-56 bg-transparent border-b border-[var(--hairline)] focus:border-[var(--accent)] text-xs font-manuscript italic text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] sm:text-right py-0.5 focus:outline-none transition-colors"
              />
            ) : (
              <button
                type="button"
                onClick={startEditingFocusNote}
                title="Click to set a quiet focus note"
                className={`block w-full sm:text-right font-manuscript italic text-xs truncate transition-colors ${
                  focusNote
                    ? 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    : 'text-[var(--ink-muted)]/80 hover:text-[var(--ink-secondary)]'
                }`}
              >
                {focusNote || 'Current focus…'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Trash View */}
      {view === 'trash' ? (
        filteredItems.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-[var(--hairline)] rounded-xl space-y-1.5">
            <Trash2 className="w-6 h-6 text-[var(--ink-muted)] mx-auto mb-2" />
            <p className="font-manuscript text-lg text-[var(--ink-primary)]">Trash is empty</p>
            <p className="text-xs text-[var(--ink-muted)]">
              Deleted stories appear here for 30 days before permanent removal.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredItems.map((item) => {
              const metadata = item.data.book_metadata;
              const { chCount, sceneCount, charCount } = getBookCounts(item);
              return (
                <div
                  key={item.id}
                  className="bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-12 h-16 rounded-lg overflow-hidden shrink-0 border border-[var(--hairline)]">
                      <EditorialCover
                        url={metadata.cover_image_url}
                        presetId={metadata.cover_preset_id}
                        title={metadata.title}
                        genre={metadata.genre}
                        compact
                      />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h2 className="font-manuscript text-base font-semibold text-[var(--ink-primary)] truncate">
                        {metadata.title}
                      </h2>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--ink-muted)] font-stats">
                        <span>Updated {formatDate(item.updatedAt)}</span>
                        <span>·</span>
                        <span>
                          {charCount} {charCount === 1 ? 'character' : 'characters'}
                        </span>
                        <span>·</span>
                        <span>
                          {chCount} ch, {sceneCount} {sceneCount === 1 ? 'scene' : 'scenes'}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)]">
                        {getAutoDeleteLabel(item.deletedAt)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => onRestoreBook(item.id)}
                      className="h-9 px-3.5 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--accent)] text-xs font-medium text-[var(--ink-primary)] flex items-center gap-1.5 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[var(--accent)]" />
                      <span>Restore</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openDeleteModal(item, true)}
                      className="h-9 px-3.5 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/40 flex items-center gap-1.5 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Forever</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : filteredItems.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-[var(--hairline)] rounded-xl space-y-2">
          <p className="font-manuscript text-lg text-[var(--ink-primary)]">
            {activeItems.length === 0 ? 'No active stories' : 'No matching stories'}
          </p>
          <p className="text-xs text-[var(--ink-muted)]">
            {activeItems.length === 0
              ? 'Start a new story or restore one from Trash.'
              : 'Try a different search or start a new manuscript.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-6">
          {filteredItems.map((item) => {
            const metadata = item.data.book_metadata;
            const isActive = item.id === activeBookId;
            const { chCount, sceneCount } = getBookCounts(item);
            const updatedLabel = formatDate(item.updatedAt);

            return (
              <article key={item.id} className="group flex flex-col">
                {/* Cover Container (shorter editorial scale so a second row sits cleanly in view) */}
                <button
                  type="button"
                  onClick={() => {
                    onSelectBook(item.id);
                    onNavigateToTab('grammarly_editor');
                  }}
                  className={`relative w-full aspect-[5/6] rounded-lg overflow-hidden text-left border transition-colors duration-150 ${
                    isActive
                      ? 'border-[var(--accent)]'
                      : 'border-[var(--hairline)] hover:border-[var(--ink-muted)]/60'
                  }`}
                >
                  <EditorialCover
                    url={metadata.cover_image_url}
                    presetId={metadata.cover_preset_id}
                    title={metadata.title}
                    genre={metadata.genre}
                  />
                </button>

                {/* Metadata Below Cover */}
                <div className="pt-2.5 flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-[11px] font-medium text-[var(--ink-muted)] flex items-center gap-1.5 truncate">
                      <span>{metadata.genre}</span>
                      {updatedLabel && (
                        <>
                          <span>·</span>
                          <span>Updated {updatedLabel}</span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onSelectBook(item.id);
                        onNavigateToTab('grammarly_editor');
                      }}
                      className="font-manuscript text-[16px] leading-snug font-semibold text-[var(--ink-primary)] hover:text-[var(--accent)] transition-colors text-left truncate block w-full"
                    >
                      {metadata.title}
                    </button>

                    <div className="text-[11px] text-[var(--ink-secondary)] font-stats flex items-center gap-1.5">
                      <span>{item.stats.wordCount.toLocaleString()} words</span>
                      <span className="text-[var(--ink-muted)]">·</span>
                      <span>
                        {chCount} ch, {sceneCount} {sceneCount === 1 ? 'scene' : 'scenes'}
                      </span>
                    </div>
                  </div>

                  {/* Three-Dot Menu (hidden until hover/focus on desktop) */}
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuBookId(openMenuBookId === item.id ? null : item.id);
                      }}
                      aria-label={`Options for ${metadata.title}`}
                      className={`p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-all duration-150 ${
                        openMenuBookId === item.id
                          ? 'opacity-100'
                          : 'sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 focus:opacity-100'
                      }`}
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>

                    <AnimatePresence>
                      {openMenuBookId === item.id && (
                        <motion.div
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 4 }}
                          transition={{ duration: 0.12 }}
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-0 top-9 z-20 w-44 rounded-xl bg-[var(--surface-bg)] border border-[var(--hairline)] shadow-xl p-1.5 space-y-0.5"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectBook(item.id);
                              setInfoModalBookItem(item);
                              setOpenMenuBookId(null);
                            }}
                            className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] flex items-center gap-2 transition-colors"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-[var(--accent)]" />
                            <span>Book Info</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onSelectBook(item.id);
                              onNavigateToTab('plot_grid');
                              setOpenMenuBookId(null);
                            }}
                            className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] flex items-center gap-2 transition-colors"
                          >
                            <LayoutGrid className="w-3.5 h-3.5" />
                            <span>Plot Grid</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onDuplicateBook(item.id);
                              setOpenMenuBookId(null);
                            }}
                            className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] flex items-center gap-2 transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>Duplicate</span>
                          </button>

                          <div className="my-1 border-t border-[var(--hairline)]" />
                          <button
                            type="button"
                            onClick={() => openDeleteModal(item, false)}
                            className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-2 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteTargetItem && (() => {
          const { chCount, sceneCount, charCount } = getBookCounts(deleteTargetItem);
          const meta = deleteTargetItem.data.book_metadata;
          const isAlreadyInTrash = Boolean(deleteTargetItem.deletedAt);

          return (
            <div
              className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={() => {
                setDeleteTargetItem(null);
                setConfirmPermanentDelete(false);
              }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-modal-title"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-2xl p-6 shadow-2xl space-y-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h2
                      id="delete-modal-title"
                      className="font-manuscript text-xl font-semibold text-[var(--ink-primary)] leading-snug"
                    >
                      {confirmPermanentDelete
                        ? `Permanently delete ${meta.title}?`
                        : `Are you sure you want to delete ${meta.title}?`}
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {confirmPermanentDelete
                        ? 'This action cannot be undone. All chapters, scenes, notes, and characters in this story will be erased forever.'
                        : 'Moving to Trash keeps your story recoverable until you decide to permanently delete it.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteTargetItem(null);
                      setConfirmPermanentDelete(false);
                    }}
                    aria-label="Cancel delete"
                    className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Book Summary Card */}
                <div className="p-3.5 rounded-xl bg-[var(--canvas-bg)] border border-[var(--hairline)] flex items-center gap-3.5">
                  <div className="w-12 h-16 rounded-lg overflow-hidden shrink-0 border border-[var(--hairline)]">
                    <EditorialCover
                      url={meta.cover_image_url}
                      presetId={meta.cover_preset_id}
                      title={meta.title}
                      genre={meta.genre}
                      compact
                    />
                  </div>
                  <div className="min-w-0 space-y-1 text-xs">
                    <div className="font-manuscript font-semibold text-[var(--ink-primary)] truncate">
                      {meta.title}
                    </div>
                    <div className="text-[var(--ink-muted)] font-stats">
                      Updated {formatDate(deleteTargetItem.updatedAt)}
                    </div>
                    <div className="text-[var(--ink-secondary)] font-stats flex flex-wrap gap-x-2">
                      <span>
                        {charCount} {charCount === 1 ? 'character' : 'characters'}
                      </span>
                      <span className="text-[var(--ink-muted)]">·</span>
                      <span>
                        {chCount} ch, {sceneCount} {sceneCount === 1 ? 'scene' : 'scenes'}
                      </span>
                    </div>
                  </div>
                </div>

                {confirmPermanentDelete && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>Warning: Permanently deleted stories cannot be restored.</span>
                  </div>
                )}

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmPermanentDelete && !isAlreadyInTrash) {
                        setConfirmPermanentDelete(false);
                      } else {
                        setDeleteTargetItem(null);
                        setConfirmPermanentDelete(false);
                      }
                    }}
                    className="h-9 px-3.5 rounded-lg border border-[var(--hairline)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors"
                  >
                    {confirmPermanentDelete && !isAlreadyInTrash ? 'Back' : 'Cancel'}
                  </button>

                  {!confirmPermanentDelete && !isAlreadyInTrash && (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirmPermanentDelete(true)}
                        className="h-9 px-3.5 rounded-lg border border-rose-500/30 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      >
                        Delete Forever
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onMoveToTrash(deleteTargetItem.id);
                          setDeleteTargetItem(null);
                          setConfirmPermanentDelete(false);
                        }}
                        className="h-9 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] text-xs font-semibold transition-colors"
                      >
                        Move to Trash
                      </button>
                    </>
                  )}

                  {confirmPermanentDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteBookForever(deleteTargetItem.id);
                        setDeleteTargetItem(null);
                        setConfirmPermanentDelete(false);
                      }}
                      className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Yes, Delete Forever</span>
                    </button>
                  )}
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* Import Story JSON Modal */}
      <AnimatePresence>
        {showImportModal && (
          <div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => {
              setImportError(null);
              onCloseImportModal?.();
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-manuscript text-xl font-semibold text-[var(--ink-primary)]">
                  Import Story JSON
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setImportError(null);
                    onCloseImportModal?.();
                  }}
                  className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[var(--ink-muted)]">
                Paste a valid manuscript JSON payload to add it to your library.
              </p>

              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={8}
                placeholder="Paste JSON here…"
                className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-xl p-3 text-xs font-stats text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)] resize-none"
              />

              {importError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{importError}</p>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setImportError(null);
                    onCloseImportModal?.();
                  }}
                  className="h-9 px-4 rounded-lg border border-[var(--hairline)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleImportSubmit}
                  disabled={!importText.trim()}
                  className="h-9 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] text-xs font-semibold disabled:opacity-50"
                >
                  Import Story
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Book Info Pop-Up Modal (exclusive entry point via card ... menu) */}
      <AnimatePresence>
        {infoModalBookItem && (
          <div
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
            onClick={() => setInfoModalBookItem(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.18 }}
              className="w-full max-w-5xl bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6 my-8 max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-4 border-b border-[var(--hairline)]">
                <div>
                  <h2 className="font-manuscript text-2xl font-semibold text-[var(--ink-primary)]">
                    Book Info
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                    Metadata, cover art, and chapters for{' '}
                    <span className="text-[var(--ink-primary)] font-medium">
                      {infoModalBookItem.data.book_metadata.title}
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setInfoModalBookItem(null)}
                  className="p-2 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors"
                  aria-label="Close Book Info"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <BookManager
                data={infoModalBookItem.data}
                onUpdateData={(newData) => {
                  if (onUpdateBookData) {
                    onUpdateBookData(infoModalBookItem.id, newData);
                  }
                  setInfoModalBookItem({
                    ...infoModalBookItem,
                    data: newData,
                  });
                }}
                onNavigateToWriter={() => {
                  onSelectBook(infoModalBookItem.id);
                  setInfoModalBookItem(null);
                  onNavigateToTab('grammarly_editor');
                }}
                onNavigateToReader={() => {
                  onSelectBook(infoModalBookItem.id);
                  setInfoModalBookItem(null);
                  onNavigateToTab('reader');
                }}
                onClose={() => setInfoModalBookItem(null)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

