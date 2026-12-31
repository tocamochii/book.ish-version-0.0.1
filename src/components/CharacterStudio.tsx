import React, { useState, useEffect } from 'react';
import { BookStudioData, CharacterCard, NarratorCard } from '../types';
import { PREBUILT_VOICES } from '../data/sampleBooks';
import { AutoVoiceDirectorModal } from './AutoVoiceDirectorModal';
import { Plus, Trash2, Volume2, Sparkles, Lock, Palette, RefreshCw, Wand2, Link2, Unlink } from 'lucide-react';
import { motion } from 'motion/react';

interface CharacterStudioProps {
  data: BookStudioData;
  onUpdateData: (newData: BookStudioData) => void;
}

const COLOR_PALETTE = [
  '#2E6B62', '#C06546', '#5865C4', '#B8860B', '#9D4E7B', '#4A7C9B', '#5C7C47', '#A64B4B',
];

const CharacterAvatar: React.FC<{ url?: string; name: string; color: string }> = ({ url, name, color }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  const initials = (name || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  if (!url || failed) {
    return (
      <div
        className="w-11 h-11 rounded-xl flex items-center justify-center text-sm font-semibold text-white shrink-0"
        style={{ backgroundColor: color || '#2E6B62' }}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={url}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-11 h-11 rounded-xl object-cover border border-[var(--hairline)] shrink-0"
    />
  );
};

export const CharacterStudio: React.FC<CharacterStudioProps> = ({
  data,
  onUpdateData,
}) => {
  const chapters = data.book_metadata.chapters;
  const chapterMap = data.chapter_characters || {};

  const [selectedChapterFilter, setSelectedChapterFilter] = useState<string>('all');
  const [testingVoiceId, setTestingVoiceId] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [showAutoVoiceModal, setShowAutoVoiceModal] = useState(false);

  const isFilteredByChapter =
    selectedChapterFilter !== 'all' && chapters.some((c) => c.chapter_id === selectedChapterFilter);

  const activeChapter = isFilteredByChapter
    ? chapters.find((c) => c.chapter_id === selectedChapterFilter)
    : undefined;

  const assignedIdsForSelected = activeChapter
    ? chapterMap[activeChapter.chapter_id] || []
    : data.character_cards.map((c) => c.character_id);

  const visibleCharacters = activeChapter
    ? data.character_cards.filter((c) => assignedIdsForSelected.includes(c.character_id))
    : data.character_cards;

  const unlinkedCharacters = activeChapter
    ? data.character_cards.filter((c) => !assignedIdsForSelected.includes(c.character_id))
    : [];

  const getChaptersForCharacter = (charId: string) =>
    chapters.filter((ch) => (chapterMap[ch.chapter_id] || []).includes(charId));

  const handleUpdateNarrator = (updatedNarrator: NarratorCard) => {
    onUpdateData({
      ...data,
      narrator_card: updatedNarrator,
    });
  };

  const handleUpdateCharacter = (characterId: string, updatedChar: Partial<CharacterCard>) => {
    onUpdateData({
      ...data,
      character_cards: data.character_cards.map((c) =>
        c.character_id === characterId ? { ...c, ...updatedChar } : c
      ),
    });
  };

  const handleAddCharacter = () => {
    const newId = `char_${Date.now()}`;
    const nextColor = COLOR_PALETTE[data.character_cards.length % COLOR_PALETTE.length];
    const newChar: CharacterCard = {
      character_id: newId,
      identity: {
        name: `New Character ${data.character_cards.length + 1}`,
        role: 'Supporting Role',
        avatar_url: '',
        highlight_color: nextColor,
      },
      audio_config: {
        base_va_id: 'Zephyr',
        voice_style_prompt: 'Conversational, warm, and clear',
      },
      world_building_notes: '',
    };

    const nextChapterMap: Record<string, string[]> = { ...chapterMap };
    if (activeChapter) {
      nextChapterMap[activeChapter.chapter_id] = [
        ...(nextChapterMap[activeChapter.chapter_id] || []),
        newId,
      ];
    } else {
      chapters.forEach((ch) => {
        nextChapterMap[ch.chapter_id] = [...(nextChapterMap[ch.chapter_id] || []), newId];
      });
    }

    onUpdateData({
      ...data,
      character_cards: [...data.character_cards, newChar],
      chapter_characters: nextChapterMap,
    });
  };

  const handleLinkCharacterToChapter = (chapterId: string, characterId: string) => {
    const current = chapterMap[chapterId] || [];
    if (current.includes(characterId)) return;
    onUpdateData({
      ...data,
      chapter_characters: {
        ...chapterMap,
        [chapterId]: [...current, characterId],
      },
    });
  };

  const handleUnlinkCharacterFromChapter = (chapterId: string, characterId: string) => {
    const current = chapterMap[chapterId] || [];
    onUpdateData({
      ...data,
      chapter_characters: {
        ...chapterMap,
        [chapterId]: current.filter((id) => id !== characterId),
      },
    });
  };

  const handleDeleteCharacter = (characterId: string) => {
    const nextChapterMap: Record<string, string[]> = {};
    Object.keys(chapterMap).forEach((chId) => {
      nextChapterMap[chId] = (chapterMap[chId] || []).filter((id) => id !== characterId);
    });
    onUpdateData({
      ...data,
      character_cards: data.character_cards.filter((c) => c.character_id !== characterId),
      chapter_characters: nextChapterMap,
    });
  };

  const handleTestVoice = async (voice: string, stylePrompt: string, sampleText: string, cardKey: string) => {
    setVoiceError(null);
    setTestingVoiceId(cardKey);
    const textToSpeak = sampleText || 'This is a quick voice preview for your manuscript.';
    try {
      const res = await fetch('/api/speech/segment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: textToSpeak,
          voice,
          voiceStylePrompt: stylePrompt,
        }),
      });

      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || 'Voice sample failed');

      const audio = new Audio(resData.audioDataUri);
      await new Promise<void>((resolve, reject) => {
        audio.onended = () => resolve();
        audio.onerror = () => reject(new Error('Audio playback error'));
        audio.play().catch(reject);
      });
    } catch (err: any) {
      setVoiceError(err?.message || 'Voice preview failed. Please try again.');
    } finally {
      setTestingVoiceId(null);
    }
  };

  return (
    <div className="space-y-10">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[var(--hairline)]">
        <div>
          <h1 className="font-manuscript text-3xl font-semibold text-[var(--ink-primary)] tracking-tight">
            Characters & Voices
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            Lore notes double as continuity references for the Co-Writer and voice casting profiles for the Reader.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowAutoVoiceModal(true)}
            className="h-9 px-3.5 rounded-lg border border-[var(--hairline)] bg-[var(--surface-bg)] hover:border-[var(--accent)] text-xs font-medium text-[var(--ink-primary)] transition-colors flex items-center gap-1.5"
          >
            <Wand2 className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Auto-Cast Voices</span>
          </button>

          <button
            type="button"
            onClick={handleAddCharacter}
            className="h-9 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] text-xs font-semibold transition-colors flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Character</span>
          </button>
        </div>
      </div>

      {voiceError && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <span>{voiceError}</span>
          <button
            type="button"
            onClick={() => setVoiceError(null)}
            className="font-medium hover:underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Master Narrator Section */}
      <section className="bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-xl p-6 space-y-5 shadow-[0_2px_12px_-6px_rgba(0,0,0,0.08)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--hairline)]">
          <div>
            <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-[var(--accent)] block">
              Master Narrator
            </span>
            <h2 className="font-manuscript text-xl font-semibold text-[var(--ink-primary)] mt-0.5">
              {data.narrator_card.identity.name}
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Reads all unspoken narration, exposition, and scene descriptions.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              handleTestVoice(
                data.narrator_card.audio_config.base_va_id,
                data.narrator_card.audio_config.voice_style_prompt,
                'This is the narrator voice preview for your story.',
                'master_narrator'
              )
            }
            disabled={testingVoiceId === 'master_narrator'}
            className="h-9 px-3.5 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--accent)] text-[var(--ink-primary)] text-xs font-medium flex items-center gap-1.5 self-start sm:self-auto transition-colors disabled:opacity-60"
          >
            {testingVoiceId === 'master_narrator' ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[var(--accent)]" />
            )}
            <span>Preview Voice</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-4">
            <div>
              <label className="text-xs font-medium text-[var(--ink-secondary)] block mb-1">
                Narrator Name
              </label>
              <input
                type="text"
                value={data.narrator_card.identity.name}
                onChange={(e) =>
                  handleUpdateNarrator({
                    ...data.narrator_card,
                    identity: { ...data.narrator_card.identity, name: e.target.value },
                  })
                }
                className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[var(--ink-secondary)] flex items-center justify-between mb-1.5">
                <span className="flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                  <span>Highlight Color</span>
                </span>
                <span className="font-stats text-[11px] text-[var(--ink-muted)]">
                  {data.narrator_card.identity.highlight_color || '#6366F1'}
                </span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={data.narrator_card.identity.highlight_color || '#6366F1'}
                  onChange={(e) =>
                    handleUpdateNarrator({
                      ...data.narrator_card,
                      identity: {
                        ...data.narrator_card.identity,
                        highlight_color: e.target.value,
                      },
                    })
                  }
                  className="w-7 h-7 rounded-md border border-[var(--hairline)] bg-transparent cursor-pointer shrink-0"
                />
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_PALETTE.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() =>
                        handleUpdateNarrator({
                          ...data.narrator_card,
                          identity: {
                            ...data.narrator_card.identity,
                            highlight_color: col,
                          },
                        })
                      }
                      className={`w-5 h-5 rounded-full transition-transform ${
                        (data.narrator_card.identity.highlight_color || '#6366F1') === col
                          ? 'ring-2 ring-[var(--ink-primary)] ring-offset-2 ring-offset-[var(--surface-bg)] scale-105'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: col }}
                      aria-label={`Set narrator color to ${col}`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-medium text-[var(--ink-secondary)] block mb-1">
                  Gender
                </label>
                <select
                  value={data.narrator_card.identity.gender || 'Female'}
                  onChange={(e) =>
                    handleUpdateNarrator({
                      ...data.narrator_card,
                      identity: {
                        ...data.narrator_card.identity,
                        gender: e.target.value as 'Male' | 'Female' | 'Neutral',
                      },
                    })
                  }
                  className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-2.5 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Neutral">Neutral</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--ink-secondary)] block mb-1">
                  Accent
                </label>
                <input
                  type="text"
                  value={data.narrator_card.identity.accent || 'British Atmospheric'}
                  onChange={(e) =>
                    handleUpdateNarrator({
                      ...data.narrator_card,
                      identity: { ...data.narrator_card.identity, accent: e.target.value },
                    })
                  }
                  className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-2.5 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[var(--ink-secondary)] block mb-1">
                Voice Model
              </label>
              <div className="flex items-center gap-1.5">
                <select
                  value={data.narrator_card.audio_config.base_va_id}
                  onChange={(e) =>
                    handleUpdateNarrator({
                      ...data.narrator_card,
                      audio_config: {
                        ...data.narrator_card.audio_config,
                        base_va_id: e.target.value,
                      },
                    })
                  }
                  className="flex-1 min-w-0 bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                >
                  {PREBUILT_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.gender} · {v.tone})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    handleTestVoice(
                      data.narrator_card.audio_config.base_va_id,
                      data.narrator_card.audio_config.voice_style_prompt,
                      'This is the narrator voice preview for your story.',
                      'master_narrator'
                    )
                  }
                  disabled={testingVoiceId === 'master_narrator'}
                  title="Quick voice preview"
                  aria-label="Preview narrator voice"
                  className="h-8 w-8 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--accent)] text-[var(--ink-secondary)] hover:text-[var(--accent)] flex items-center justify-center shrink-0 transition-colors disabled:opacity-50"
                >
                  {testingVoiceId === 'master_narrator' ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-[var(--ink-secondary)] flex items-center gap-1.5 mb-1">
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Voice Direction</span>
            </label>
            <textarea
              value={data.narrator_card.audio_config.voice_style_prompt}
              onChange={(e) =>
                handleUpdateNarrator({
                  ...data.narrator_card,
                  audio_config: {
                    ...data.narrator_card.audio_config,
                    voice_style_prompt: e.target.value,
                  },
                })
              }
              rows={7}
              className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg p-3 text-xs text-[var(--ink-primary)] leading-relaxed focus:outline-none focus:border-[var(--accent)] resize-none"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-[var(--ink-secondary)] flex items-center justify-between mb-1">
              <span>Atmosphere Notes</span>
              <span className="text-[10px] text-[var(--ink-muted)] flex items-center gap-1">
                <Lock className="w-2.5 h-2.5" /> Reference only
              </span>
            </label>
            <textarea
              value={data.narrator_card.narrative_notes}
              onChange={(e) =>
                handleUpdateNarrator({
                  ...data.narrator_card,
                  narrative_notes: e.target.value,
                })
              }
              rows={7}
              placeholder="Tone, pacing, POV rules…"
              className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg p-3 text-xs text-[var(--ink-secondary)] leading-relaxed focus:outline-none focus:border-[var(--accent)] resize-none"
            />
          </div>
        </div>
      </section>

      {/* Character Roster Grid (Scoped Per Chapter) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-manuscript text-xl font-semibold text-[var(--ink-primary)]">
            {activeChapter
              ? `${activeChapter.title} Cast (${visibleCharacters.length})`
              : `All Book Characters (${data.character_cards.length})`}
          </h2>

          {activeChapter && unlinkedCharacters.length > 0 && (
            <div className="flex items-center gap-2">
              <Link2 className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) handleLinkCharacterToChapter(activeChapter.chapter_id, e.target.value);
                }}
                className="h-8 px-2.5 rounded-lg border border-[var(--hairline)] bg-[var(--surface-bg)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                aria-label="Link existing character to this chapter"
              >
                <option value="">Link existing character…</option>
                {unlinkedCharacters.map((c) => (
                  <option key={c.character_id} value={c.character_id}>
                    {c.identity.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Chapter Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-[var(--hairline)]">
          <button
            type="button"
            onClick={() => setSelectedChapterFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap border-b-2 -mb-[5px] transition-colors ${
              !activeChapter
                ? 'border-[var(--accent)] text-[var(--ink-primary)] font-semibold'
                : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            All Chapters ({data.character_cards.length})
          </button>
          {chapters.map((ch) => {
            const count = (chapterMap[ch.chapter_id] || []).length;
            const isSelected = activeChapter?.chapter_id === ch.chapter_id;
            return (
              <button
                key={ch.chapter_id}
                type="button"
                onClick={() => setSelectedChapterFilter(ch.chapter_id)}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap border-b-2 -mb-[5px] transition-colors ${
                  isSelected
                    ? 'border-[var(--accent)] text-[var(--ink-primary)] font-semibold'
                    : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                Ch. {ch.chapter_number}: {ch.title} ({count})
              </button>
            );
          })}
        </div>

        {visibleCharacters.length === 0 ? (
          <div className="py-12 px-6 text-center rounded-xl border border-dashed border-[var(--hairline)] bg-[var(--surface-bg)] space-y-2">
            <p className="font-manuscript text-base text-[var(--ink-primary)]">
              No characters assigned to {activeChapter?.title || 'this chapter'} yet
            </p>
            <p className="text-xs text-[var(--ink-muted)]">
              Add a new character or link an existing one from another chapter above.
            </p>
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {visibleCharacters.map((char) => {
            const linkedChapters = getChaptersForCharacter(char.character_id);
            return (
            <motion.div
              key={char.character_id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-xl p-5 space-y-4 shadow-[0_2px_10px_-6px_rgba(0,0,0,0.08)]"
              style={{ borderTop: `3px solid ${char.identity.highlight_color || '#2E6B62'}` }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <CharacterAvatar
                    url={char.identity.avatar_url}
                    name={char.identity.name}
                    color={char.identity.highlight_color || '#2E6B62'}
                  />
                  <div className="min-w-0 flex-1">
                    <input
                      type="text"
                      value={char.identity.name}
                      onChange={(e) =>
                        handleUpdateCharacter(char.character_id, {
                          identity: { ...char.identity, name: e.target.value },
                        })
                      }
                      className="w-full font-manuscript text-base font-semibold text-[var(--ink-primary)] bg-transparent border-b border-transparent focus:border-[var(--accent)] focus:outline-none truncate"
                    />
                    <input
                      type="text"
                      value={char.detectedAgeTone || char.identity.role}
                      onChange={(e) =>
                        handleUpdateCharacter(char.character_id, {
                          identity: { ...char.identity, role: e.target.value },
                        })
                      }
                      className="w-full text-xs text-[var(--ink-muted)] bg-transparent border-b border-transparent focus:border-[var(--accent)] focus:outline-none truncate"
                    />
                    {linkedChapters.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {linkedChapters.map((lc) => (
                          <span
                            key={lc.chapter_id}
                            className="px-1.5 py-0.5 rounded bg-[var(--surface-muted)] text-[10px] font-stats text-[var(--ink-muted)]"
                          >
                            Ch.{lc.chapter_number}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      handleTestVoice(
                        char.audio_config.base_va_id,
                        char.audio_config.voice_style_prompt,
                        `Hello, I am ${char.identity.name}.`,
                        char.character_id
                      )
                    }
                    disabled={testingVoiceId === char.character_id}
                    className="p-2 rounded-lg text-[var(--ink-secondary)] hover:text-[var(--accent)] hover:bg-[var(--surface-muted)] transition-colors"
                    title="Preview Voice"
                  >
                    {testingVoiceId === char.character_id ? (
                      <RefreshCw className="w-4 h-4 animate-spin text-[var(--accent)]" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                  {activeChapter && (
                    <button
                      type="button"
                      onClick={() =>
                        handleUnlinkCharacterFromChapter(activeChapter.chapter_id, char.character_id)
                      }
                      className="p-2 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors"
                      title={`Remove from ${activeChapter.title} (keeps character in book)`}
                    >
                      <Unlink className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteCharacter(char.character_id)}
                    className="p-2 rounded-lg text-[var(--ink-muted)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                    title="Delete character from book"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-[var(--ink-muted)] block mb-1">
                    Highlight Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={char.identity.highlight_color}
                      onChange={(e) =>
                        handleUpdateCharacter(char.character_id, {
                          identity: { ...char.identity, highlight_color: e.target.value },
                        })
                      }
                      className="w-7 h-7 rounded-md cursor-pointer bg-transparent border border-[var(--hairline)]"
                    />
                    <span className="text-xs font-stats text-[var(--ink-secondary)]">
                      {char.identity.highlight_color}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-[var(--ink-muted)] block mb-1">
                    Voice Model
                  </label>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={char.audio_config.base_va_id}
                      onChange={(e) =>
                        handleUpdateCharacter(char.character_id, {
                          audio_config: {
                            ...char.audio_config,
                            base_va_id: e.target.value,
                          },
                        })
                      }
                      className="flex-1 min-w-0 bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                    >
                      {PREBUILT_VOICES.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} ({v.gender})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        handleTestVoice(
                          char.audio_config.base_va_id,
                          char.audio_config.voice_style_prompt,
                          char.world_building_notes?.slice(0, 120) ||
                            `Hi, this is a voice preview for ${char.identity.name}.`,
                          char.character_id
                        )
                      }
                      disabled={testingVoiceId === char.character_id}
                      title="Quick voice preview"
                      aria-label={`Preview ${char.identity.name} voice`}
                      className="h-7 w-7 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--accent)] text-[var(--ink-secondary)] hover:text-[var(--accent)] flex items-center justify-center shrink-0 transition-colors disabled:opacity-50"
                    >
                      {testingVoiceId === char.character_id ? (
                        <RefreshCw className="w-3 h-3 animate-spin" />
                      ) : (
                        <Volume2 className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-medium text-[var(--ink-muted)] block mb-1">
                  Voice Direction
                </label>
                <input
                  type="text"
                  value={char.audio_config.voice_style_prompt}
                  onChange={(e) =>
                    handleUpdateCharacter(char.character_id, {
                      audio_config: {
                        ...char.audio_config,
                        voice_style_prompt: e.target.value,
                      },
                    })
                  }
                  className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-3 py-1.5 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div>
                <span className="text-[10px] font-medium text-[var(--ink-muted)] block mb-1.5">
                  Quick Tone Adjustments
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(char.suggestedTones || ['Warm & Candid', 'Whispered', 'Measured', 'Urgent']).map((tone, tIdx) => (
                    <button
                      key={tIdx}
                      type="button"
                      onClick={() =>
                        handleUpdateCharacter(char.character_id, {
                          audio_config: {
                            ...char.audio_config,
                            voice_style_prompt: `${tone}, ${char.audio_config.voice_style_prompt}`,
                          },
                        })
                      }
                      className="px-2 py-0.5 rounded-md bg-[var(--surface-muted)] hover:bg-[var(--accent-soft)] text-[var(--ink-secondary)] hover:text-[var(--accent)] text-[11px] transition-colors"
                    >
                      + {tone}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-medium text-[var(--ink-muted)] flex items-center justify-between mb-1">
                  <span>Character Notes & Continuity Facts</span>
                  <span className="text-[10px] flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5" /> Used by Co-Writer
                  </span>
                </label>
                <textarea
                  value={char.world_building_notes}
                  onChange={(e) =>
                    handleUpdateCharacter(char.character_id, {
                      world_building_notes: e.target.value,
                    })
                  }
                  rows={3}
                  placeholder="Appearance, eye color, secrets, relationships, speech habits…"
                  className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg p-2.5 text-xs text-[var(--ink-primary)] leading-relaxed focus:outline-none focus:border-[var(--accent)] resize-none"
                />
              </div>
            </motion.div>
            );
          })}
        </div>
        )}
      </section>

      <AutoVoiceDirectorModal
        isOpen={showAutoVoiceModal}
        onClose={() => setShowAutoVoiceModal(false)}
        data={data}
        onApplyVoices={(newNarrator, newChars) => {
          onUpdateData({
            ...data,
            narrator_card: newNarrator,
            character_cards: newChars,
          });
        }}
      />
    </div>
  );
};
