import React, { useState, useMemo } from 'react';
import {
  BookStudioData,
  Chapter,
  ContentRating,
  PublishingStyle,
  StoryCategory,
  StoryStatus,
} from '../types';
import { getTotalManuscriptWords } from '../utils/manuscript';
import {
  ARCHIVE_WARNING_OPTIONS,
  PUBLISHING_STYLE_OPTIONS,
  RATING_OPTIONS,
  STARTER_TAG_GROUPS,
  STATUS_OPTIONS,
  extractManuscriptExcerpt,
  formatExportSummaryBlock,
  formatProgressCard,
  normalizeTagValue,
} from '../utils/publishing';
import { COVER_PRESETS, generatePresetCoverDataUri } from '../utils/coverPresets';
import { EditorialCover } from './EditorialCover';
import {
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  Eye,
  Pencil,
  Save,
  Globe,
  Layers,
  FileText,
  BookMarked,
  Tag,
  Sparkles,
  Copy,
  Check,
  X,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';

interface BookManagerProps {
  data: BookStudioData;
  onUpdateData: (newData: BookStudioData) => void;
  onNavigateToWriter: () => void;
  onNavigateToReader: () => void;
  onClose?: () => void;
}

export const BookManager: React.FC<BookManagerProps> = ({
  data,
  onUpdateData,
  onNavigateToWriter,
  onNavigateToReader,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'details' | 'publishing' | 'toc' | 'notes'>('details');
  const [title, setTitle] = useState(data.book_metadata.title);
  const [description, setDescription] = useState(data.book_metadata.blurb ?? '');
  const [language, setLanguage] = useState(data.book_metadata.language || 'English');
  const [storyType, setStoryType] = useState<StoryCategory>(data.book_metadata.category || 'Fiction');
  const [primaryGenre, setPrimaryGenre] = useState(data.book_metadata.genre || 'Sci-Fi / Mystery');
  const [secondaryGenre, setSecondaryGenre] = useState(data.book_metadata.secondary_genre || 'Thriller');
  const [tertiaryGenre, setTertiaryGenre] = useState(data.book_metadata.tertiary_genre || 'Drama');
  const [storyNotes, setStoryNotes] = useState(data.story_notes || '');
  const [coverUrl, setCoverUrl] = useState(data.book_metadata.cover_image_url);
  const [coverPresetId, setCoverPresetId] = useState<string | undefined>(
    data.book_metadata.cover_preset_id
  );
  const [showCoverInput, setShowCoverInput] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Publishing & Tags metadata state
  const [publishingStyle, setPublishingStyle] = useState<PublishingStyle>(
    data.book_metadata.publishing_style || 'both'
  );
  const [rating, setRating] = useState<ContentRating>(data.book_metadata.rating || 'Not Rated');
  const [status, setStatus] = useState<StoryStatus>(data.book_metadata.status || 'Draft');
  const [fandom, setFandom] = useState(data.book_metadata.fandom || '');
  const [pairings, setPairings] = useState<string[]>(data.book_metadata.pairings || []);
  const [pairingInput, setPairingInput] = useState('');
  const [archiveWarnings, setArchiveWarnings] = useState<string[]>(
    data.book_metadata.archive_warnings || []
  );
  const [tags, setTags] = useState<string[]>(data.book_metadata.tags || []);
  const [tagInput, setTagInput] = useState('');

  // Gemini tag suggestion state
  const [suggestedTags, setSuggestedTags] = useState<string[]>([]);
  const [suggestNote, setSuggestNote] = useState('');
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);

  // Export block copy state
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedProgress, setCopiedProgress] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const totalWords = useMemo(() => getTotalManuscriptWords(data), [data]);

  const showAo3Fields = publishingStyle === 'ao3' || publishingStyle === 'both';
  const showWattpadHint = publishingStyle === 'wattpad' || publishingStyle === 'both';

  const addTagValue = (raw: string) => {
    const cleaned = normalizeTagValue(raw);
    if (!cleaned) return;
    setTags((prev) =>
      prev.some((t) => t.toLowerCase() === cleaned.toLowerCase()) ? prev : [...prev, cleaned]
    );
  };

  const toggleTagValue = (raw: string) => {
    const cleaned = normalizeTagValue(raw);
    if (!cleaned) return;
    setTags((prev) =>
      prev.some((t) => t.toLowerCase() === cleaned.toLowerCase())
        ? prev.filter((t) => t.toLowerCase() !== cleaned.toLowerCase())
        : [...prev, cleaned]
    );
  };

  const removeTagValue = (target: string) => {
    setTags((prev) => prev.filter((t) => t !== target));
  };

  const addPairingValue = (raw: string) => {
    const cleaned = normalizeTagValue(raw);
    if (!cleaned) return;
    setPairings((prev) =>
      prev.some((p) => p.toLowerCase() === cleaned.toLowerCase()) ? prev : [...prev, cleaned]
    );
  };

  const toggleArchiveWarning = (warning: string) => {
    setArchiveWarnings((prev) =>
      prev.includes(warning) ? prev.filter((w) => w !== warning) : [...prev, warning]
    );
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (tagInput.trim()) {
        addTagValue(tagInput);
        setTagInput('');
      }
    } else if (e.key === 'Backspace' && !tagInput && tags.length > 0) {
      setTags((prev) => prev.slice(0, -1));
    }
  };

  const handlePairingKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (pairingInput.trim()) {
        addPairingValue(pairingInput);
        setPairingInput('');
      }
    } else if (e.key === 'Backspace' && !pairingInput && pairings.length > 0) {
      setPairings((prev) => prev.slice(0, -1));
    }
  };

  const handleSuggestTags = async () => {
    setSuggestError(null);
    const excerpt = extractManuscriptExcerpt(data, 2800);
    if (!description.trim() && !excerpt.trim()) {
      setSuggestError('Add a blurb or write a bit in your manuscript first.');
      return;
    }
    setSuggestLoading(true);
    try {
      const res = await fetch('/api/cowriter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'suggest_tags',
          selectedText: excerpt,
          contextText: excerpt.slice(0, 1500),
          blurb: description.trim(),
          genre: primaryGenre,
          fandom: fandom.trim(),
          publishingStyle,
          existingTags: tags,
          storyNotes,
          characterCards: data.character_cards,
          plotCards: data.plot_cards || [],
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || 'Could not suggest tags.');
      }
      const nextSuggestions: string[] = Array.isArray(json.suggestedTags) ? json.suggestedTags : [];
      if (nextSuggestions.length === 0) {
        setSuggestError('No new tag ideas returned. Try adding more detail to your blurb or draft.');
      }
      setSuggestedTags(nextSuggestions);
      setSuggestNote(json.notes || '');
    } catch (err) {
      setSuggestError(err instanceof Error ? err.message : 'Failed to suggest tags.');
    } finally {
      setSuggestLoading(false);
    }
  };

  const handleCopySummaryBlock = async () => {
    setCopyError(null);
    const formatted = formatExportSummaryBlock(data, totalWords, {
      title: title.trim() || 'Untitled Story',
      blurb: description.trim(),
      genre: primaryGenre,
      secondary_genre: secondaryGenre,
      tertiary_genre: tertiaryGenre,
      publishing_style: publishingStyle,
      rating,
      status,
      fandom: fandom.trim(),
      pairings,
      archive_warnings: archiveWarnings,
      tags,
    });
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      setCopyError('Clipboard permission unavailable in this browser.');
    }
  };

  const handleCopyProgressCard = async () => {
    setCopyError(null);
    const formatted = formatProgressCard(data, totalWords, {
      title: title.trim() || 'Untitled Story',
      rating,
      status,
      tags,
    });
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedProgress(true);
      window.setTimeout(() => setCopiedProgress(false), 2000);
    } catch {
      setCopyError('Clipboard permission unavailable in this browser.');
    }
  };

  const handleSave = () => {
    onUpdateData({
      ...data,
      story_notes: storyNotes,
      book_metadata: {
        ...data.book_metadata,
        title: title.trim() || 'Untitled Novel',
        blurb: description.trim(),
        language,
        category: storyType,
        genre: primaryGenre,
        secondary_genre: secondaryGenre,
        tertiary_genre: tertiaryGenre,
        cover_image_url: coverUrl,
        cover_preset_id: coverPresetId,
        publishing_style: publishingStyle,
        rating,
        status,
        fandom: fandom.trim(),
        pairings,
        archive_warnings: archiveWarnings,
        tags,
      },
    });
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  const handleAddChapter = () => {
    const nextNum = data.book_metadata.chapters.length + 1;
    const newChapter: Chapter = {
      chapter_id: `ch_${Date.now()}`,
      chapter_number: nextNum,
      title: `Chapter ${nextNum}`,
    };

    onUpdateData({
      ...data,
      book_metadata: {
        ...data.book_metadata,
        chapters: [...data.book_metadata.chapters, newChapter],
      },
    });
  };

  const handleDeleteChapter = (chId: string) => {
    if (data.book_metadata.chapters.length <= 1) return;
    onUpdateData({
      ...data,
      book_metadata: {
        ...data.book_metadata,
        chapters: data.book_metadata.chapters.filter((c) => c.chapter_id !== chId),
      },
    });
  };

  const handleUpdateChapterTitle = (chId: string, newTitle: string) => {
    onUpdateData({
      ...data,
      book_metadata: {
        ...data.book_metadata,
        chapters: data.book_metadata.chapters.map((c) =>
          c.chapter_id === chId ? { ...c, title: newTitle } : c
        ),
      },
    });
  };

  return (
    <div className="space-y-6 text-[var(--ink-primary)]">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-end gap-2.5">
        {savedSuccess && (
          <span className="text-xs font-medium text-[var(--accent)] flex items-center gap-1 mr-2">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Saved</span>
          </span>
        )}
        <button
          type="button"
          onClick={onClose || onNavigateToWriter}
          className="h-9 px-4 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:bg-[var(--surface-muted)] text-[var(--ink-secondary)] text-xs font-medium transition-colors"
        >
          Close
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="h-9 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] text-xs font-semibold transition-colors flex items-center gap-1.5"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Save Details</span>
        </button>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Cover Preview */}
        <div className="lg:col-span-4 flex flex-col items-center space-y-4">
          <div className="relative group w-48 aspect-[3/4] rounded-xl overflow-hidden border border-[var(--hairline)] bg-[var(--surface-muted)]">
            <EditorialCover
              url={coverUrl}
              presetId={coverPresetId}
              title={title || 'Untitled Novel'}
              genre={primaryGenre}
            />
            <button
              type="button"
              onClick={() => setShowCoverInput(!showCoverInput)}
              className="absolute top-2.5 right-2.5 p-2 rounded-lg bg-[var(--surface-bg)]/90 border border-[var(--hairline)] text-[var(--ink-primary)] hover:border-[var(--accent)] transition-colors"
              title="Change Cover URL"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </div>

          {showCoverInput && (
            <div className="w-full space-y-1.5">
              <label className="text-[11px] font-medium text-[var(--ink-muted)] block">
                Cover Image URL
              </label>
              <input
                type="text"
                value={coverUrl}
                onChange={(e) => {
                  setCoverUrl(e.target.value);
                  if (e.target.value && !e.target.value.startsWith('data:image/svg+xml')) {
                    setCoverPresetId(undefined);
                  }
                }}
                placeholder="/path/or/image-url.jpg"
                className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg p-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          )}

          {/* Unified Editorial Cover Presets */}
          <div className="w-full max-w-[12.5rem] space-y-2">
            <span className="text-[11px] font-medium text-[var(--ink-muted)] block text-center">
              Cover Presets
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {COVER_PRESETS.map((preset) => {
                const isSelected = coverPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    title={`Apply ${preset.label} cover`}
                    aria-pressed={isSelected}
                    onClick={() => {
                      const uri = generatePresetCoverDataUri(preset, title, primaryGenre);
                      setCoverPresetId(preset.id);
                      setCoverUrl(uri);
                    }}
                    className={`relative aspect-[3/4] rounded-md border overflow-hidden transition-colors ${
                      isSelected
                        ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
                        : 'border-[var(--hairline)] hover:border-[var(--ink-muted)]'
                    }`}
                    style={{
                      background: `linear-gradient(155deg, ${preset.bgStart}, ${preset.bgEnd})`,
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 w-1.5"
                      style={{
                        background: 'linear-gradient(90deg, rgba(0,0,0,0.28), transparent)',
                      }}
                    />
                    <span
                      className="relative w-full h-full flex items-end justify-center p-1 text-[7.5px] font-medium tracking-wider uppercase truncate"
                      style={{ color: preset.accent }}
                    >
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={onNavigateToReader}
            className="w-full max-w-[12rem] h-9 px-4 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:bg-[var(--surface-muted)] text-[var(--ink-primary)] text-xs font-medium transition-colors flex items-center justify-center gap-2"
          >
            <Eye className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Open in Reader</span>
          </button>
        </div>

        {/* Right: Tabbed Form */}
        <div className="lg:col-span-8 space-y-5">
          <div className="flex items-center gap-5 overflow-x-auto border-b border-[var(--hairline)] text-xs font-medium">
            {[
              { id: 'details' as const, label: 'Details', icon: BookMarked },
              { id: 'publishing' as const, label: 'Publishing & Tags', icon: Tag },
              { id: 'toc' as const, label: 'Chapters', icon: Layers },
              { id: 'notes' as const, label: 'Story Notes', icon: FileText },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`pb-2.5 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-[var(--accent)] text-[var(--ink-primary)] font-semibold'
                      : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {activeTab === 'details' && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-[var(--ink-secondary)] block mb-1.5">
                  Story Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-3 py-2 text-sm font-manuscript font-medium text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-[var(--ink-secondary)] block mb-1.5">
                  Synopsis
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)] leading-relaxed resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-[var(--ink-secondary)] flex items-center gap-1.5 mb-1.5">
                    <Globe className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                    <span>Language</span>
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                  >
                    <option value="English">English</option>
                    <option value="Spanish">Spanish</option>
                    <option value="French">French</option>
                    <option value="German">German</option>
                    <option value="Japanese">Japanese</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-[var(--ink-secondary)] block mb-1.5">
                    Category
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['Fiction', 'Fanfic', 'Nonfiction', 'Poetry'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setStoryType(type)}
                        className={`py-2 px-1 rounded-lg text-[11px] font-medium border transition-colors ${
                          storyType === type
                            ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-contrast)]'
                            : 'bg-[var(--canvas-bg)] border-[var(--hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[var(--hairline)]">
                <div>
                  <span className="text-[11px] text-[var(--ink-muted)] block mb-1">Primary Genre</span>
                  <select
                    value={primaryGenre}
                    onChange={(e) => setPrimaryGenre(e.target.value)}
                    className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-2.5 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                  >
                    <option value="Sci-Fi / Mystery">Sci-Fi / Mystery</option>
                    <option value="Romance">Romance</option>
                    <option value="Fantasy">Fantasy</option>
                    <option value="Thriller">Thriller</option>
                    <option value="Gothic Horror">Gothic Horror</option>
                    <option value="Young Adult">Young Adult</option>
                    <option value="Fiction">Fiction</option>
                  </select>
                </div>
                <div>
                  <span className="text-[11px] text-[var(--ink-muted)] block mb-1">Secondary</span>
                  <select
                    value={secondaryGenre}
                    onChange={(e) => setSecondaryGenre(e.target.value)}
                    className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-2.5 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                  >
                    <option value="Thriller">Thriller</option>
                    <option value="Drama">Drama</option>
                    <option value="Action">Action</option>
                    <option value="Adventure">Adventure</option>
                  </select>
                </div>
                <div>
                  <span className="text-[11px] text-[var(--ink-muted)] block mb-1">Tertiary</span>
                  <select
                    value={tertiaryGenre}
                    onChange={(e) => setTertiaryGenre(e.target.value)}
                    className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-2.5 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                  >
                    <option value="Drama">Drama</option>
                    <option value="Supernatural">Supernatural</option>
                    <option value="Dystopian">Dystopian</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'publishing' && (
            <div className="space-y-5">
              {/* Publishing Style Preset */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">
                    Publishing Style
                  </label>
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    Adjusts which helper fields are highlighted
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {PUBLISHING_STYLE_OPTIONS.map((opt) => {
                    const isSelected = publishingStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPublishingStyle(opt.id)}
                        className={`p-2.5 rounded-lg border text-left transition-colors ${
                          isSelected
                            ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--ink-primary)]'
                            : 'bg-[var(--canvas-bg)] border-[var(--hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        <span className={`block text-xs font-semibold ${isSelected ? 'text-[var(--accent)]' : ''}`}>
                          {opt.label}
                        </span>
                        <span className="block text-[10px] text-[var(--ink-muted)] mt-0.5 leading-snug">
                          {opt.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Rating & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-[var(--ink-secondary)] block mb-1.5">
                    Rating
                  </label>
                  <select
                    value={rating}
                    onChange={(e) => setRating(e.target.value as ContentRating)}
                    className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                  >
                    {RATING_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-[var(--ink-secondary)] block mb-1.5">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as StoryStatus)}
                    className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* AO3-focused fields: Fandom, Pairings & Archive Warnings */}
              {showAo3Fields && (
                <div className="p-3.5 rounded-xl border border-[var(--hairline)] bg-[var(--canvas-bg)]/60 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent)]">
                      AO3 Draft Helpers
                    </span>
                    <span className="text-[10px] text-[var(--ink-muted)]">Optional</span>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-[var(--ink-secondary)] block mb-1">
                      Fandom
                    </label>
                    <input
                      type="text"
                      value={fandom}
                      onChange={(e) => setFandom(e.target.value)}
                      placeholder="Original Work, or enter fandom name…"
                      className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-[var(--ink-secondary)] block mb-1">
                      Relationships / Pairings
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] focus-within:border-[var(--accent)] transition-colors">
                      {pairings.map((pairing) => (
                        <span
                          key={pairing}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--surface-muted)] border border-[var(--hairline)] text-[11px] text-[var(--ink-primary)]"
                        >
                          <span>{pairing}</span>
                          <button
                            type="button"
                            onClick={() => setPairings((prev) => prev.filter((p) => p !== pairing))}
                            className="text-[var(--ink-muted)] hover:text-rose-500"
                            aria-label={`Remove ${pairing}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                      <input
                        type="text"
                        value={pairingInput}
                        onChange={(e) => setPairingInput(e.target.value)}
                        onKeyDown={handlePairingKeyDown}
                        onBlur={() => {
                          if (pairingInput.trim()) {
                            addPairingValue(pairingInput);
                            setPairingInput('');
                          }
                        }}
                        placeholder={pairings.length === 0 ? 'e.g. Elena / Marcus (Enter to add)' : 'Add pairing…'}
                        className="flex-1 min-w-[140px] bg-transparent text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/60 focus:outline-none py-0.5"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-[var(--ink-secondary)] block">
                      Archive Warnings
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {ARCHIVE_WARNING_OPTIONS.map((warning) => {
                        const active = archiveWarnings.includes(warning);
                        return (
                          <button
                            key={warning}
                            type="button"
                            onClick={() => toggleArchiveWarning(warning)}
                            className={`px-2 py-1 rounded-md text-[10px] font-medium border transition-colors ${
                              active
                                ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-contrast)]'
                                : 'bg-[var(--canvas-bg)] border-[var(--hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            {warning}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Tags / Tropes Chip Input */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">
                    Tags &amp; Tropes
                    <span className="ml-1.5 font-stats font-normal text-[var(--ink-muted)]">
                      ({tags.length})
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={handleSuggestTags}
                    disabled={suggestLoading}
                    className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-soft)] hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] text-[var(--accent)] text-[11px] font-semibold transition-colors disabled:opacity-50"
                  >
                    {suggestLoading ? (
                      <RefreshCw className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3" />
                    )}
                    <span>{suggestLoading ? 'Suggesting…' : 'Suggest Tags'}</span>
                  </button>
                </div>

                {showWattpadHint && (
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    Press Enter or comma to add tags. Combine tropes, pacing, POV, and mood for stronger discovery.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] focus-within:border-[var(--accent)] transition-colors min-h-[44px]">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-medium"
                    >
                      <span>{tag}</span>
                      <button
                        type="button"
                        onClick={() => removeTagValue(tag)}
                        className="hover:text-rose-500 transition-colors"
                        aria-label={`Remove ${tag}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={handleTagKeyDown}
                    onBlur={() => {
                      if (tagInput.trim()) {
                        addTagValue(tagInput);
                        setTagInput('');
                      }
                    }}
                    placeholder={tags.length === 0 ? 'Add a tag and press Enter…' : 'Add tag…'}
                    className="flex-1 min-w-[140px] bg-transparent text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/60 focus:outline-none py-0.5"
                  />
                </div>

                {/* Gemini Co-Writer Suggestions */}
                {suggestError && (
                  <div className="flex items-start gap-1.5 text-[11px] text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/25 rounded-lg px-2.5 py-2">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{suggestError}</span>
                  </div>
                )}

                {suggestedTags.length > 0 && (
                  <div className="p-3 rounded-lg border border-[var(--accent)]/25 bg-[var(--accent-soft)]/40 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[var(--accent)] flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        Suggested Tags (click to add/remove)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSuggestedTags([]);
                          setSuggestNote('');
                        }}
                        className="text-[10px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      >
                        Clear
                      </button>
                    </div>
                    {suggestNote && (
                      <p className="text-[11px] text-[var(--ink-muted)] leading-snug">{suggestNote}</p>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      {suggestedTags.map((sTag) => {
                        const isAdded = tags.some((t) => t.toLowerCase() === sTag.toLowerCase());
                        return (
                          <button
                            key={sTag}
                            type="button"
                            onClick={() => toggleTagValue(sTag)}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                              isAdded
                                ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-contrast)]'
                                : 'bg-[var(--canvas-bg)] border-[var(--hairline)] text-[var(--ink-primary)] hover:border-[var(--accent)]'
                            }`}
                          >
                            {isAdded ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3 text-[var(--accent)]" />}
                            <span>{sTag}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Starter Tag Chips */}
              <div className="space-y-2.5 pt-2 border-t border-[var(--hairline)]">
                <span className="text-[11px] font-medium text-[var(--ink-muted)] block">
                  Starter Tags
                </span>
                <div className="space-y-2">
                  {STARTER_TAG_GROUPS.map((group) => (
                    <div key={group.category} className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)] w-14 shrink-0">
                        {group.category}
                      </span>
                      {group.tags.map((chip) => {
                        const isAdded = tags.some((t) => t.toLowerCase() === chip.toLowerCase());
                        return (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => toggleTagValue(chip)}
                            className={`px-2 py-0.5 rounded-md text-[11px] border transition-colors ${
                              isAdded
                                ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-contrast)] font-medium'
                                : 'bg-[var(--canvas-bg)] border-[var(--hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--accent)]/60'
                            }`}
                          >
                            {chip}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              {/* Export Helper */}
              <div className="pt-3 border-t border-[var(--hairline)] flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <span className="text-xs font-medium text-[var(--ink-primary)] block">
                    Export Summary Block
                  </span>
                  <span className="text-[11px] text-[var(--ink-muted)] block">
                    Formats title, rating, tags, {totalWords.toLocaleString()} words, and blurb for pasting.
                  </span>
                  {copyError && (
                    <span className="text-[11px] text-amber-700 dark:text-amber-400 block">
                      {copyError}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyProgressCard}
                    className="h-9 px-3 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--accent)] text-xs font-medium text-[var(--ink-primary)] inline-flex items-center gap-1.5 transition-colors shrink-0"
                  >
                    {copiedProgress ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                        <span>Copied Card</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[var(--accent)]" />
                        <span>Copy Progress Card</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopySummaryBlock}
                    className="h-9 px-3.5 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--accent)] text-xs font-medium text-[var(--ink-primary)] inline-flex items-center gap-1.5 transition-colors shrink-0"
                  >
                    {copiedSummary ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                        <span>Copied Block</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[var(--accent)]" />
                        <span>Copy AO3 / Summary Block</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'toc' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-2">
                <span className="text-xs text-[var(--ink-muted)] font-stats">
                  {data.book_metadata.chapters.length} chapters
                </span>
                <button
                  type="button"
                  onClick={handleAddChapter}
                  className="h-8 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] text-xs font-medium flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Chapter</span>
                </button>
              </div>

              <div className="space-y-2">
                {data.book_metadata.chapters.map((ch) => (
                  <div
                    key={ch.chapter_id}
                    className="bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-3 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <span className="font-stats text-xs text-[var(--ink-muted)] w-6 shrink-0">
                        {ch.chapter_number}.
                      </span>
                      <input
                        type="text"
                        value={ch.title}
                        onChange={(e) => handleUpdateChapterTitle(ch.chapter_id, e.target.value)}
                        className="bg-transparent border-b border-transparent focus:border-[var(--accent)] text-xs font-medium text-[var(--ink-primary)] focus:outline-none flex-1 min-w-0"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={onNavigateToWriter}
                        className="p-1.5 rounded-md text-[var(--ink-muted)] hover:text-[var(--accent)] hover:bg-[var(--surface-muted)]"
                        title="Write Chapter"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {data.book_metadata.chapters.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteChapter(ch.chapter_id)}
                          className="p-1.5 rounded-md text-[var(--ink-muted)] hover:text-rose-600 hover:bg-rose-500/10"
                          title="Delete Chapter"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'notes' && (
            <div className="space-y-4">
              {/* Compact Metadata Preview */}
              <div className="p-3.5 rounded-lg bg-[var(--canvas-bg)] border border-[var(--hairline)] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-[10px] font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)] mr-1">
                      {publishingStyle === 'ao3'
                        ? 'AO3'
                        : publishingStyle === 'wattpad'
                        ? 'Wattpad'
                        : 'AO3 / Wattpad'}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[var(--surface-muted)] text-[var(--ink-secondary)] font-medium">
                      {rating}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[var(--surface-muted)] text-[var(--ink-secondary)] font-medium">
                      {status}
                    </span>
                    {fandom && (
                      <span className="text-[var(--ink-muted)] truncate max-w-[180px]">
                        · {fandom}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopySummaryBlock}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--hairline)] hover:border-[var(--accent)] text-[10px] font-medium text-[var(--ink-primary)] transition-colors shrink-0"
                  >
                    {copiedSummary ? (
                      <>
                        <Check className="w-3 h-3 text-[var(--accent)]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 text-[var(--accent)]" />
                        <span>Copy Summary Block</span>
                      </>
                    )}
                  </button>
                </div>
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {tags.slice(0, 8).map((tag) => (
                      <span
                        key={tag}
                        className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-medium"
                      >
                        {tag}
                      </span>
                    ))}
                    {tags.length > 8 && (
                      <span className="text-[10px] text-[var(--ink-muted)] font-stats px-1 py-0.5">
                        +{tags.length - 8}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {(description || data.book_metadata.blurb) && (
                <div className="p-3.5 rounded-lg bg-[var(--canvas-bg)] border border-[var(--hairline)] space-y-1">
                  <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)] block">
                    Blurb / Synopsis
                  </span>
                  <p className="text-xs text-[var(--ink-primary)] leading-relaxed whitespace-pre-wrap">
                    {description || data.book_metadata.blurb}
                  </p>
                </div>
              )}
              <div className="space-y-2">
                <label className="text-xs font-medium text-[var(--ink-secondary)] block">
                  Global Story Notes & World-Building
                </label>
                <textarea
                  value={storyNotes}
                  onChange={(e) => setStoryNotes(e.target.value)}
                  rows={8}
                  placeholder="Themes, canon facts, timeline notes, and lore…"
                  className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg p-3 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)] leading-relaxed resize-none"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
