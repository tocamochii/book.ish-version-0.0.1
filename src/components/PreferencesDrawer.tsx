import React, { useState } from 'react';
import {
  User,
  Palette,
  Settings,
  X,
  Sun,
  Moon,
  Check,
  Download,
  RotateCcw,
  Keyboard,
  Trash2,
  Cloud,
  RefreshCw,
  LogOut,
  MailCheck,
  Loader2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ACCENT_SWATCHES,
  AutosaveInterval,
  DEFAULT_PREFERENCES,
  ManuscriptFontFamily,
  ManuscriptFontSize,
  ManuscriptLineSpacing,
  UserPreferences,
} from '../utils/preferences';
import { playTypingPreviewBurst, setTypewriterVolume } from '../utils/typewriterAudio';
import { WriterProfile } from '../utils/storageRepository';

export type PreferencesSection = 'profile' | 'personalization' | 'settings';

interface PreferencesDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  theme: 'light' | 'dark';
  onSetTheme: (theme: 'light' | 'dark') => void;
  preferences: UserPreferences;
  onUpdatePreferences: (next: UserPreferences) => void;
  libraryCount: number;
  totalLibraryWords: number;
  onExportLibraryJson: () => void;
  trashedCount?: number;
  onOpenTrash?: () => void;
  activeProfile?: WriterProfile;
  profiles?: WriterProfile[];
  onSwitchProfile?: (profileId: string) => void;
  onCreateProfile?: (label: string) => void;
  initialSection?: PreferencesSection;
  isSignedIn?: boolean;
  userEmail?: string | null;
  isEmailVerified?: boolean;
  isCloudSynced?: boolean;
  saveStatus?: 'saved' | 'saving' | 'error' | 'unverified';
  lastSavedAt?: string | null;
  onSignInClick?: () => void;
  onSignOutClick?: () => void;
  onSyncNow?: () => void;
  onResendVerification?: () => Promise<void>;
  onRefreshVerification?: () => Promise<boolean>;
}

const SECTIONS: { id: PreferencesSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'personalization', label: 'Theme', icon: Palette },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const PreferencesDrawer: React.FC<PreferencesDrawerProps> = ({
  isOpen,
  onClose,
  theme,
  onSetTheme,
  preferences,
  onUpdatePreferences,
  libraryCount,
  totalLibraryWords,
  onExportLibraryJson,
  trashedCount = 0,
  onOpenTrash,
  activeProfile,
  profiles = [],
  onSwitchProfile,
  onCreateProfile,
  initialSection,
  isSignedIn = false,
  userEmail = null,
  isEmailVerified = false,
  isCloudSynced = false,
  saveStatus = 'saved',
  lastSavedAt = null,
  onSignInClick,
  onSignOutClick,
  onSyncNow,
  onResendVerification,
  onRefreshVerification,
}) => {
  const [activeSection, setActiveSection] = useState<PreferencesSection>(
    initialSection || 'personalization'
  );
  const [newProfileName, setNewProfileName] = useState('');
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);

  React.useEffect(() => {
    if (isOpen && initialSection) {
      setActiveSection(initialSection);
    }
  }, [isOpen, initialSection]);

  const initials = (preferences.displayName || 'W')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Preferences"
        >
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-[min(320px,88vw)] h-full bg-[var(--surface-bg)] border-r border-[var(--hairline)] flex flex-col"
          >
            {/* Drawer Header with book.ish wordmark */}
            <div className="h-14 px-5 border-b border-[var(--hairline)] flex items-center justify-between shrink-0">
              <span className="font-manuscript text-lg font-semibold tracking-tight text-[var(--ink-primary)]">
                book<span className="text-[var(--accent)]">.ish</span>
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close preferences"
                className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Section Rail */}
            <div className="px-4 py-2.5 border-b border-[var(--hairline)] flex items-center gap-1 shrink-0 bg-[var(--surface-muted)]/40">
              {SECTIONS.map((sec) => {
                const Icon = sec.icon;
                const isActive = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setActiveSection(sec.id)}
                    className={`flex-1 h-8 px-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      isActive
                        ? 'bg-[var(--surface-bg)] text-[var(--ink-primary)] shadow-xs border border-[var(--hairline)] font-semibold'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[var(--accent)]' : ''}`} />
                    <span>{sec.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Section Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {activeSection === 'profile' && (
                <div className="space-y-5">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] font-manuscript text-lg font-semibold flex items-center justify-center shrink-0">
                      {initials || 'W'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--ink-primary)] truncate">
                        {preferences.displayName || 'Writer'}
                      </div>
                      {isSignedIn && userEmail && (
                        <div className="text-[11px] text-[var(--ink-secondary)] truncate">
                          {userEmail}
                        </div>
                      )}
                      <div className="text-[11px] text-[var(--ink-muted)] font-stats">
                        {libraryCount} {libraryCount === 1 ? 'story' : 'stories'} ·{' '}
                        {totalLibraryWords.toLocaleString()} words
                      </div>
                    </div>
                  </div>

                  {/* Cloud Account & Live Sync Status */}
                  <div className="p-3.5 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] space-y-3">
                    {isSignedIn ? (
                      <>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-primary)]">
                            <Cloud className="w-3.5 h-3.5 text-[var(--accent)]" />
                            <span>
                              {saveStatus === 'saving'
                                ? 'Saving to cloud...'
                                : isCloudSynced
                                ? 'Cloud sync active'
                                : 'Email verification pending'}
                            </span>
                          </span>
                          {lastSavedAt && saveStatus !== 'saving' && isCloudSynced && (
                            <span className="font-stats text-[10.5px] text-[var(--ink-muted)] whitespace-nowrap">
                              Saved{' '}
                              {new Date(lastSavedAt).toLocaleTimeString([], {
                                hour: 'numeric',
                                minute: '2-digit',
                              })}
                            </span>
                          )}
                        </div>

                        {!isEmailVerified && (
                          <div className="space-y-2 text-[11px] text-[var(--ink-secondary)] leading-relaxed pt-1 border-t border-[var(--hairline)]">
                            <p>
                              Verify your email to turn on cloud sync across devices. Your drafts remain safely saved locally.
                            </p>
                            {verifyNotice && (
                              <p className="text-[var(--accent)] font-medium">{verifyNotice}</p>
                            )}
                            <div className="flex items-center gap-2">
                              {onRefreshVerification && (
                                <button
                                  type="button"
                                  disabled={verifyBusy}
                                  onClick={async () => {
                                    setVerifyBusy(true);
                                    setVerifyNotice(null);
                                    try {
                                      const verified = await onRefreshVerification();
                                      setVerifyNotice(
                                        verified
                                          ? 'Verified! Syncing your library now.'
                                          : 'Still waiting for verification—check your inbox.'
                                      );
                                    } finally {
                                      setVerifyBusy(false);
                                    }
                                  }}
                                  className="h-7 px-2.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] text-[11px] font-medium inline-flex items-center gap-1 disabled:opacity-60"
                                >
                                  {verifyBusy ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <MailCheck className="w-3 h-3" />
                                  )}
                                  <span>I&apos;ve verified</span>
                                </button>
                              )}
                              {onResendVerification && (
                                <button
                                  type="button"
                                  disabled={verifyBusy}
                                  onClick={async () => {
                                    setVerifyBusy(true);
                                    setVerifyNotice(null);
                                    try {
                                      await onResendVerification();
                                      setVerifyNotice('Verification email sent.');
                                    } catch {
                                      setVerifyNotice('Could not resend right now. Try again shortly.');
                                    } finally {
                                      setVerifyBusy(false);
                                    }
                                  }}
                                  className="h-7 px-2.5 rounded-md border border-[var(--hairline)] bg-[var(--surface-bg)] text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-60"
                                >
                                  Resend email
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="flex items-center gap-2 pt-1">
                          {isCloudSynced && onSyncNow && (
                            <button
                              type="button"
                              onClick={onSyncNow}
                              disabled={saveStatus === 'saving'}
                              className="flex-1 h-8 px-3 rounded-md border border-[var(--hairline)] bg-[var(--surface-bg)] hover:border-[var(--accent)] text-xs font-medium text-[var(--ink-primary)] inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                            >
                              <RefreshCw
                                className={`w-3.5 h-3.5 text-[var(--accent)] ${
                                  saveStatus === 'saving' ? 'animate-spin' : ''
                                }`}
                              />
                              <span>Sync now</span>
                            </button>
                          )}
                          {onSignOutClick && (
                            <button
                              type="button"
                              onClick={onSignOutClick}
                              className="h-8 px-3 rounded-md text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] inline-flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <LogOut className="w-3.5 h-3.5" />
                              <span>Sign out</span>
                            </button>
                          )}
                        </div>
                        <p className="text-[10.5px] text-[var(--ink-muted)]">
                          Signing out safely keeps your local drafts on this device.
                        </p>
                      </>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-[var(--ink-primary)]">
                            Guest / Local mode
                          </div>
                          <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                            Sign in to privately sync your manuscripts, scratchpads, covers, and preferences across sessions.
                          </p>
                        </div>
                        {onSignInClick && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onSignInClick();
                            }}
                            className="w-full h-8 px-3 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] text-xs font-semibold transition-colors"
                          >
                            Sign in / Create Account
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="pref-display-name"
                      className="text-xs font-semibold text-[var(--ink-secondary)] block"
                    >
                      Pen name
                    </label>
                    <input
                      id="pref-display-name"
                      type="text"
                      value={preferences.displayName}
                      onChange={(e) =>
                        onUpdatePreferences({ ...preferences, displayName: e.target.value })
                      }
                      placeholder="Your name or pen name"
                      className="w-full h-9 px-3 rounded-lg bg-[var(--canvas-bg)] border border-[var(--hairline)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="pref-author-bio"
                      className="text-xs font-semibold text-[var(--ink-secondary)] block"
                    >
                      Author note
                    </label>
                    <textarea
                      id="pref-author-bio"
                      rows={4}
                      value={preferences.authorBio}
                      onChange={(e) =>
                        onUpdatePreferences({ ...preferences, authorBio: e.target.value })
                      }
                      placeholder="Short bio or current writing focus…"
                      className="w-full p-3 rounded-lg bg-[var(--canvas-bg)] border border-[var(--hairline)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)] resize-none leading-relaxed"
                    />
                  </div>

                  <div className="pt-3 border-t border-[var(--hairline)] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                        Active storage profile
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-medium">
                        {activeProfile?.label || 'Guest / Local'}
                      </span>
                    </div>

                    {profiles.length > 1 && onSwitchProfile && (
                      <select
                        value={activeProfile?.id || 'guest_local'}
                        onChange={(e) => onSwitchProfile(e.target.value)}
                        aria-label="Switch local profile"
                        className="w-full h-8 px-2.5 rounded-lg bg-[var(--canvas-bg)] border border-[var(--hairline)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                      >
                        {profiles.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label} {p.isLocal ? '(Local)' : ''}
                          </option>
                        ))}
                      </select>
                    )}

                    {onCreateProfile && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!newProfileName.trim()) return;
                          onCreateProfile(newProfileName.trim());
                          setNewProfileName('');
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          value={newProfileName}
                          onChange={(e) => setNewProfileName(e.target.value)}
                          placeholder="New local profile…"
                          className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-[var(--canvas-bg)] border border-[var(--hairline)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)]"
                        />
                        <button
                          type="submit"
                          disabled={!newProfileName.trim()}
                          className="h-8 px-2.5 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--accent)] text-xs font-medium text-[var(--ink-primary)] disabled:opacity-45 shrink-0"
                        >
                          Add
                        </button>
                      </form>
                    )}

                    <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                      Stories and clips are scoped to this profile in browser storage, ready for future cloud sync.
                    </p>
                  </div>
                </div>
              )}

              {activeSection === 'personalization' && (
                <div className="space-y-6">
                  {/* Appearance (Light / Dark) */}
                  <div className="space-y-2.5">
                    <span className="text-xs font-semibold text-[var(--ink-secondary)] block">
                      Appearance
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => onSetTheme('light')}
                        className={`p-3 rounded-xl border text-left transition-all space-y-2 ${
                          theme === 'light'
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--ink-muted)]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="w-6 h-6 rounded-md bg-[#FAF9F6] border border-[#E5E1D8] flex items-center justify-center text-[#222222]">
                            <Sun className="w-3.5 h-3.5" />
                          </span>
                          {theme === 'light' && (
                            <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                          )}
                        </div>
                        <div className="text-xs font-semibold text-[var(--ink-primary)]">Light</div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onSetTheme('dark')}
                        className={`p-3 rounded-xl border text-left transition-all space-y-2 ${
                          theme === 'dark'
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--ink-muted)]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="w-6 h-6 rounded-md bg-[#18181B] border border-[#2E2E35] flex items-center justify-center text-[#E4E4E7]">
                            <Moon className="w-3.5 h-3.5" />
                          </span>
                          {theme === 'dark' && (
                            <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                          )}
                        </div>
                        <div className="text-xs font-semibold text-[var(--ink-primary)]">Dark</div>
                      </button>
                    </div>
                  </div>

                  {/* Accent Color Swatches */}
                  <div className="space-y-2.5">
                    <span className="text-xs font-semibold text-[var(--ink-secondary)] block">
                      Accent color
                    </span>
                    <div className="space-y-1.5">
                      {ACCENT_SWATCHES.map((swatch) => {
                        const isSelected = preferences.accentColor === swatch.id;
                        const displayHex = theme === 'dark' ? swatch.darkHex : swatch.lightHex;
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            onClick={() =>
                              onUpdatePreferences({ ...preferences, accentColor: swatch.id })
                            }
                            className={`w-full px-3 py-2.5 rounded-xl border flex items-center justify-between transition-colors ${
                              isSelected
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                                : 'border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--ink-muted)]/50'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className="w-5 h-5 rounded-full shrink-0 border border-black/10 dark:border-white/15 flex items-center justify-center"
                                style={{ backgroundColor: displayHex }}
                              >
                                {isSelected && (
                                  <Check
                                    className="w-3 h-3"
                                    style={{
                                      color: theme === 'dark' ? '#18181B' : '#FFFFFF',
                                    }}
                                  />
                                )}
                              </span>
                              <span className="text-xs font-medium text-[var(--ink-primary)]">
                                {swatch.label}
                              </span>
                            </div>
                            <span className="font-stats text-[10px] text-[var(--ink-muted)] uppercase">
                              {displayHex}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mini live brand preview */}
                  <div className="p-3.5 rounded-xl bg-[var(--canvas-bg)] border border-[var(--hairline)] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-manuscript text-base font-semibold text-[var(--ink-primary)]">
                        book<span className="text-[var(--accent)]">.ish</span>
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-[var(--accent)] text-[var(--accent-contrast)] text-[10px] font-semibold">
                        + New Story
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                      <div className="h-full w-2/3 rounded-full bg-[var(--accent)]" />
                    </div>
                  </div>
                </div>
              )}

              {activeSection === 'settings' && (
                <div className="space-y-6">
                  {/* 1. Writing & Focus */}
                  <section className="space-y-4">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)] pb-1.5 border-b border-[var(--hairline)]">
                      Writing &amp; Focus
                    </h3>

                    <SettingToggleRow
                      label="Fade UI while typing"
                      description="Hide toolbars and binder until you move the pointer."
                      checked={preferences.autoFadeWhileTyping}
                      onToggle={() =>
                        onUpdatePreferences({
                          ...preferences,
                          autoFadeWhileTyping: !preferences.autoFadeWhileTyping,
                        })
                      }
                    />

                    <SettingToggleRow
                      label="Center active line"
                      description="Keep the line you’re typing near the middle of the screen."
                      checked={preferences.typewriterScroll}
                      onToggle={() =>
                        onUpdatePreferences({
                          ...preferences,
                          typewriterScroll: !preferences.typewriterScroll,
                        })
                      }
                    />

                    <SettingToggleRow
                      label="Dim inactive paragraphs"
                      description="Soften surrounding paragraphs while focusing on the active one."
                      checked={preferences.dimInactiveParagraphs}
                      onToggle={() =>
                        onUpdatePreferences({
                          ...preferences,
                          dimInactiveParagraphs: !preferences.dimInactiveParagraphs,
                        })
                      }
                    />

                    {/* Daily word goal */}
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="pref-daily-word-goal"
                          className="text-xs font-semibold text-[var(--ink-primary)]"
                        >
                          Daily word goal
                        </label>
                        <div className="flex items-center gap-1">
                          {[250, 500, 1000].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() =>
                                onUpdatePreferences({ ...preferences, dailyWordGoal: preset })
                              }
                              className={`px-1.5 py-0.5 rounded font-stats text-[10px] border transition-colors ${
                                preferences.dailyWordGoal === preset
                                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                                  : 'border-[var(--hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                              }`}
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                      </div>
                      <input
                        id="pref-daily-word-goal"
                        type="number"
                        min={0}
                        max={50000}
                        step={50}
                        value={preferences.dailyWordGoal}
                        onChange={(e) => {
                          const raw = parseInt(e.target.value, 10);
                          onUpdatePreferences({
                            ...preferences,
                            dailyWordGoal: Number.isFinite(raw) ? Math.max(0, Math.min(50000, raw)) : 0,
                          });
                        }}
                        className="w-full h-8 px-2.5 rounded-lg bg-[var(--canvas-bg)] border border-[var(--hairline)] font-stats text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                      />
                    </div>

                    <SettingToggleRow
                      label="Show word goal counter"
                      description="Display today’s progress in the editor footer."
                      checked={preferences.showWordGoalCounter}
                      onToggle={() =>
                        onUpdatePreferences({
                          ...preferences,
                          showWordGoalCounter: !preferences.showWordGoalCounter,
                        })
                      }
                    />

                    {/* Manuscript text size */}
                    <div className="space-y-1.5 pt-1">
                      <span className="text-xs font-semibold text-[var(--ink-secondary)] block">
                        Text size
                      </span>
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--canvas-bg)] border border-[var(--hairline)]">
                        {(
                          [
                            { id: 'compact', label: 'Small' },
                            { id: 'comfortable', label: 'Medium' },
                            { id: 'large', label: 'Large' },
                          ] as { id: ManuscriptFontSize; label: string }[]
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              onUpdatePreferences({ ...preferences, manuscriptFontSize: opt.id })
                            }
                            className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                              preferences.manuscriptFontSize === opt.id
                                ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Line spacing */}
                    <div className="space-y-1.5">
                      <span className="text-xs font-semibold text-[var(--ink-secondary)] block">
                        Line spacing
                      </span>
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--canvas-bg)] border border-[var(--hairline)]">
                        {(
                          [
                            { id: 'compact', label: 'Compact' },
                            { id: 'comfortable', label: 'Comfortable' },
                            { id: 'airy', label: 'Airy' },
                          ] as { id: ManuscriptLineSpacing; label: string }[]
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              onUpdatePreferences({ ...preferences, lineSpacing: opt.id })
                            }
                            className={`py-1.5 rounded-md text-[11px] font-medium transition-colors ${
                              preferences.lineSpacing === opt.id
                                ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Font family */}
                    <div className="space-y-1.5">
                      <span className="text-xs font-semibold text-[var(--ink-secondary)] block">
                        Font family
                      </span>
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--canvas-bg)] border border-[var(--hairline)]">
                        {(
                          [
                            { id: 'serif', label: 'Serif', cls: 'font-manuscript' },
                            { id: 'sans', label: 'Sans', cls: 'font-ui' },
                            { id: 'mono', label: 'Mono', cls: 'font-stats' },
                          ] as { id: ManuscriptFontFamily; label: string; cls: string }[]
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            title={
                              opt.id === 'serif'
                                ? 'Editorial Serif'
                                : opt.id === 'sans'
                                ? 'Clean Sans'
                                : 'Mono'
                            }
                            onClick={() =>
                              onUpdatePreferences({ ...preferences, fontFamily: opt.id })
                            }
                            className={`py-1.5 rounded-md text-xs font-medium transition-colors ${opt.cls} ${
                              preferences.fontFamily === opt.id
                                ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </section>

                  {/* 2. Editor Mechanics */}
                  <section className="space-y-4">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)] pb-1.5 border-b border-[var(--hairline)]">
                      Editor Mechanics
                    </h3>

                    <SettingToggleRow
                      label="Spellcheck"
                      description="Underline misspelled words in titles and prose."
                      checked={preferences.spellcheck}
                      onToggle={() =>
                        onUpdatePreferences({
                          ...preferences,
                          spellcheck: !preferences.spellcheck,
                        })
                      }
                    />

                    <SettingToggleRow
                      label="Smart quotes & punctuation"
                      description="Convert straight quotes, -- to em dash, and ... to ellipsis."
                      checked={preferences.smartQuotes}
                      onToggle={() =>
                        onUpdatePreferences({
                          ...preferences,
                          smartQuotes: !preferences.smartQuotes,
                        })
                      }
                    />

                    {/* Autosave interval */}
                    <div className="space-y-1.5 pt-0.5">
                      <span className="text-xs font-semibold text-[var(--ink-secondary)] block">
                        Autosave interval
                      </span>
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--canvas-bg)] border border-[var(--hairline)]">
                        {(
                          [
                            { id: '5s', label: '5s' },
                            { id: '30s', label: '30s' },
                            { id: 'manual', label: 'Manual sync' },
                          ] as { id: AutosaveInterval; label: string }[]
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              onUpdatePreferences({ ...preferences, autosaveInterval: opt.id })
                            }
                            className={`py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                              preferences.autosaveInterval === opt.id
                                ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <p className="text-[10.5px] text-[var(--ink-muted)] leading-snug">
                        {preferences.autosaveInterval === 'manual'
                          ? 'Changes still save locally; cloud sync runs only when you press Sync now.'
                          : `Drafts save locally right away and sync to cloud ${preferences.autosaveInterval} after pausing.`}
                      </p>
                    </div>
                  </section>

                  {/* 3. Audio & Motion */}
                  <section className="space-y-4">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)] pb-1.5 border-b border-[var(--hairline)]">
                      Audio &amp; Motion
                    </h3>

                    <div className="space-y-3">
                      <SettingToggleRow
                        label="Thocky keyboard sound"
                        description="Crisp mechanical keystrokes while writing."
                        checked={preferences.typewriterSound}
                        onToggle={() => {
                          const next = !preferences.typewriterSound;
                          onUpdatePreferences({ ...preferences, typewriterSound: next });
                          if (next) {
                            setTypewriterVolume(preferences.typewriterVolume);
                            playTypingPreviewBurst();
                          }
                        }}
                      />

                      {preferences.typewriterSound && (
                        <div className="p-3 rounded-lg bg-[var(--canvas-bg)] border border-[var(--hairline)] space-y-3">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-[11px]">
                              <label
                                htmlFor="pref-typewriter-volume"
                                className="font-medium text-[var(--ink-secondary)]"
                              >
                                Keystroke volume
                              </label>
                              <span className="font-stats text-[var(--ink-muted)]">
                                {Math.round(preferences.typewriterVolume * 100)}%
                              </span>
                            </div>
                            <input
                              id="pref-typewriter-volume"
                              type="range"
                              min={0}
                              max={1}
                              step={0.05}
                              value={preferences.typewriterVolume}
                              onChange={(e) => {
                                const nextVol = parseFloat(e.target.value);
                                setTypewriterVolume(nextVol);
                                onUpdatePreferences({ ...preferences, typewriterVolume: nextVol });
                              }}
                              className="paper-slider w-full"
                            />
                          </div>

                          <div className="flex items-center justify-between gap-3 pt-1 border-t border-[var(--hairline)]/70">
                            <span className="text-[11px] text-[var(--ink-secondary)]">
                              Mute when tab unfocused
                            </span>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={preferences.typewriterMuteOnBlur}
                              aria-label="Mute keyboard sound when tab unfocused"
                              onClick={() =>
                                onUpdatePreferences({
                                  ...preferences,
                                  typewriterMuteOnBlur: !preferences.typewriterMuteOnBlur,
                                })
                              }
                              className={`w-8 h-4.5 rounded-full p-0.5 transition-colors shrink-0 ${
                                preferences.typewriterMuteOnBlur
                                  ? 'bg-[var(--accent)]'
                                  : 'bg-[var(--surface-muted)] border border-[var(--hairline)]'
                              }`}
                            >
                              <span
                                className={`block w-3.5 h-3.5 rounded-full bg-white shadow-xs transition-transform ${
                                  preferences.typewriterMuteOnBlur ? 'translate-x-3.5' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <SettingToggleRow
                      label="Reduced motion"
                      description="Minimize drawer, modal, and transition animations."
                      checked={preferences.reducedMotion}
                      onToggle={() =>
                        onUpdatePreferences({
                          ...preferences,
                          reducedMotion: !preferences.reducedMotion,
                        })
                      }
                    />
                  </section>

                  {/* 4. Backup & Reset */}
                  <div className="pt-4 border-t border-[var(--hairline)] space-y-2">
                    <button
                      type="button"
                      onClick={onExportLibraryJson}
                      className="w-full h-9 px-3 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--accent)] text-xs font-medium text-[var(--ink-primary)] flex items-center justify-center gap-2 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
                      <span>Export library backup</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onUpdatePreferences({
                          ...DEFAULT_PREFERENCES,
                          displayName: preferences.displayName,
                          authorBio: preferences.authorBio,
                        });
                      }}
                      className="w-full h-9 px-3 rounded-lg text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] flex items-center justify-center gap-2 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset appearance defaults</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Pinned Quick Writing Session Controls */}
            {(activeSection !== 'settings' || (trashedCount > 0 && onOpenTrash)) && (
              <div className="border-t border-[var(--hairline)] bg-[var(--surface-muted)]/35 shrink-0 divide-y divide-[var(--hairline)]/70">
                {trashedCount > 0 && onOpenTrash && (
                  <button
                    type="button"
                    onClick={onOpenTrash}
                    className="w-full px-5 py-3 flex items-center justify-between gap-2 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]/60 transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Trash2 className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                      <span>Trash</span>
                    </span>
                    <span className="font-stats text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--canvas-bg)] border border-[var(--hairline)] text-[var(--ink-secondary)]">
                      {trashedCount}
                    </span>
                  </button>
                )}

                {activeSection !== 'settings' && (
                  <div className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <Keyboard className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
                      <span className="text-xs font-medium text-[var(--ink-secondary)] truncate">
                        Thocky keyboard sound
                      </span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={preferences.typewriterSound}
                      aria-label="Toggle thocky keyboard sound"
                      onClick={() => {
                        const next = !preferences.typewriterSound;
                        onUpdatePreferences({ ...preferences, typewriterSound: next });
                        if (next) {
                          setTypewriterVolume(preferences.typewriterVolume);
                          playTypingPreviewBurst();
                        }
                      }}
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                        preferences.typewriterSound
                          ? 'bg-[var(--accent)]'
                          : 'bg-[var(--canvas-bg)] border border-[var(--hairline)]'
                      }`}
                    >
                      <span
                        className={`block w-3.5 h-3.5 rounded-full bg-white shadow-xs transition-transform ${
                          preferences.typewriterSound ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                )}
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};

interface SettingToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}

const SettingToggleRow: React.FC<SettingToggleRowProps> = ({
  label,
  description,
  checked,
  onToggle,
}) => (
  <div className="flex items-center justify-between gap-3">
    <div className="min-w-0">
      <div className="text-xs font-semibold text-[var(--ink-primary)]">{label}</div>
      <p className="text-[11px] text-[var(--ink-muted)] mt-0.5 leading-snug">{description}</p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`w-10 h-5.5 rounded-full p-0.5 transition-colors shrink-0 ${
        checked
          ? 'bg-[var(--accent)]'
          : 'bg-[var(--surface-muted)] border border-[var(--hairline)]'
      }`}
    >
      <span
        className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-[18px]' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);
