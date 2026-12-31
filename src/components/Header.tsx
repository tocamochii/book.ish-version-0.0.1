import React from 'react';
import { Sun, Moon, ArrowLeft, Upload, Plus, Menu, Cloud, Check, Loader2, AlertCircle } from 'lucide-react';

export type ActiveTabType =
  | 'story_library'
  | 'grammarly_editor'
  | 'book_details'
  | 'chapter_writer'
  | 'plot_grid'
  | 'characters'
  | 'reader'
  | 'library';

export type SyncIndicatorState = 'saved' | 'saving' | 'error' | 'unverified';

interface HeaderProps {
  bookTitle: string;
  activeTab: ActiveTabType;
  setActiveTab: (tab: ActiveTabType) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  isFocusFading?: boolean;
  onImportClick?: () => void;
  onNewStoryClick?: () => void;
  onOpenPreferences?: () => void;
  saveStatus?: SyncIndicatorState;
  lastSavedAt?: string | null;
  isCloudSynced?: boolean;
  isSignedIn?: boolean;
  userDisplayName?: string;
  userInitials?: string;
  onSignInClick?: () => void;
  onOpenProfile?: () => void;
}

function formatSyncTime(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const Header: React.FC<HeaderProps> = ({
  bookTitle,
  activeTab,
  setActiveTab,
  theme,
  onToggleTheme,
  isFocusFading = false,
  onImportClick,
  onNewStoryClick,
  onOpenPreferences,
  saveStatus = 'saved',
  lastSavedAt = null,
  isCloudSynced = false,
}) => {
  const isLibraryView = activeTab === 'story_library' || activeTab === 'book_details';
  const timeLabel = formatSyncTime(lastSavedAt);

  return (
    <header
      className={`focus-chrome sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-[var(--hairline)] bg-[var(--canvas-bg)]/95 backdrop-blur-sm ${
        isFocusFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="max-w-[1440px] mx-auto h-full flex items-center justify-between gap-4">
        {/* Left Zone: Preferences Menu Trigger + Wordmark (Library) or Back + Book Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          {onOpenPreferences && (
            <button
              type="button"
              onClick={onOpenPreferences}
              aria-label="Open preferences"
              title="Profile, theme & settings"
              className="h-8 w-8 rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors flex items-center justify-center shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
          )}

          {isLibraryView ? (
            <button
              type="button"
              onClick={() => setActiveTab('story_library')}
              className="font-manuscript text-lg font-semibold tracking-tight text-[var(--ink-primary)] hover:opacity-80 transition-opacity whitespace-nowrap shrink-0"
            >
              book<span className="text-[var(--accent)]">.ish</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('story_library')}
                className="h-8 px-2.5 rounded-lg text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                title="Back to Library"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Library</span>
              </button>
              <span className="h-4 w-px bg-[var(--hairline)] shrink-0" aria-hidden="true" />
              <h1
                className="font-manuscript text-sm sm:text-base font-semibold tracking-tight text-[var(--ink-primary)] truncate"
                title={bookTitle || 'Untitled Novel'}
              >
                {bookTitle || 'Untitled Novel'}
              </h1>
            </>
          )}
        </div>

        {/* Right Zone: Quiet live save timestamp, account state, primary actions, theme */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Quiet live cloud/local save timestamp */}
          <div
            className="hidden md:flex items-center gap-1.5 pr-1 text-[11px] text-[var(--ink-muted)] whitespace-nowrap shrink-0"
            aria-live="polite"
            title={
              saveStatus === 'saving'
                ? 'Saving your latest changes…'
                : isCloudSynced
                ? 'Synced to your private cloud account'
                : saveStatus === 'unverified'
                ? 'Saved locally · Verify your email to enable cloud sync'
                : 'Saved locally on this device'
            }
          >
            {saveStatus === 'saving' ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin text-[var(--accent)]" />
                <span>Saving...</span>
              </>
            ) : saveStatus === 'error' ? (
              <>
                <AlertCircle className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                <span className="text-amber-700 dark:text-amber-400">Sync paused</span>
              </>
            ) : saveStatus === 'unverified' ? (
              <>
                <Check className="w-3 h-3 text-[var(--ink-muted)]" />
                <span className="font-stats">Saved locally{timeLabel ? ` · ${timeLabel}` : ''}</span>
              </>
            ) : isCloudSynced ? (
              <>
                <Cloud className="w-3 h-3 text-[var(--accent)]" />
                <span className="font-stats">
                  Saved to cloud{timeLabel ? ` · ${timeLabel}` : ''}
                </span>
              </>
            ) : timeLabel ? (
              <span className="font-stats">Saved · {timeLabel}</span>
            ) : null}
          </div>

          {isLibraryView && onImportClick && (
            <button
              type="button"
              onClick={onImportClick}
              className="h-9 px-3 rounded-lg border border-[var(--hairline)] bg-[var(--surface-bg)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--ink-muted)]/50 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Import</span>
            </button>
          )}

          {isLibraryView && onNewStoryClick && (
            <button
              type="button"
              onClick={onNewStoryClick}
              className="h-9 px-3.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Story</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to warm paper light mode' : 'Switch to slate dark mode'}
            className="h-9 w-9 sm:w-auto sm:px-2.5 rounded-lg border border-[var(--hairline)] bg-[var(--surface-bg)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--ink-muted)]/50 transition-colors duration-150 flex items-center justify-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5" />
            ) : (
              <Moon className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
