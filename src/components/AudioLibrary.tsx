import React, { useState } from 'react';
import { AudioSynthesisResult } from '../types';
import { AudioPlayer } from './AudioPlayer';
import { Library, Search, Trash2, Mic, Users } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface AudioLibraryProps {
  history: AudioSynthesisResult[];
  onDeleteClip: (id: string) => void;
  onClearLibrary: () => void;
}

export const AudioLibrary: React.FC<AudioLibraryProps> = ({
  history,
  onDeleteClip,
  onClearLibrary,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'single' | 'multi'>('all');

  const filteredHistory = history.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.text.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesMode = filterMode === 'all' || item.mode === filterMode;
    return matchesSearch && matchesMode;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[var(--hairline)]">
        <div>
          <h1 className="font-manuscript text-3xl font-semibold text-[var(--ink-primary)] tracking-tight">
            Audio Clips
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            Synthesized voice clips generated during this session
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search clips…"
              className="w-full h-9 bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-lg pl-9 pr-3 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="flex items-center p-0.5 rounded-lg bg-[var(--surface-bg)] border border-[var(--hairline)] text-xs font-medium">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                filterMode === 'all'
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              All ({history.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('single')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md transition-colors ${
                filterMode === 'single'
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Mic className="w-3 h-3" />
              <span>Single</span>
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('multi')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md transition-colors ${
                filterMode === 'multi'
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Users className="w-3 h-3" />
              <span>Dialogue</span>
            </button>
          </div>

          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearLibrary}
              className="h-9 px-3 rounded-lg border border-[var(--hairline)] bg-[var(--surface-bg)] text-[var(--ink-secondary)] hover:text-rose-600 hover:bg-rose-500/10 text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {filteredHistory.length === 0 ? (
        <div className="bg-[var(--surface-bg)] border border-dashed border-[var(--hairline)] rounded-xl p-14 text-center space-y-2">
          <Library className="w-6 h-6 text-[var(--ink-muted)] mx-auto mb-2" />
          <p className="font-manuscript text-lg text-[var(--ink-primary)]">No audio clips yet</p>
          <p className="text-xs text-[var(--ink-muted)] max-w-sm mx-auto">
            {history.length === 0
              ? 'Preview voices in the Reader or Character Studio to build your clip library.'
              : 'No audio clips match your search.'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <AnimatePresence>
            {filteredHistory.map((item) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97 }}
                className="relative group"
              >
                <button
                  type="button"
                  onClick={() => onDeleteClip(item.id)}
                  className="absolute top-4 right-4 z-10 opacity-0 group-hover:opacity-100 p-2 rounded-lg bg-[var(--surface-bg)] text-[var(--ink-muted)] hover:text-rose-600 border border-[var(--hairline)] shadow-sm transition-all"
                  title="Delete clip"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>

                <AudioPlayer
                  audioUrl={item.audioUrl}
                  title={item.title}
                  subtitle={`${item.timestamp} · ${item.mode === 'single' ? 'Single Speaker' : 'Dialogue'} (${item.voicesUsed.join(', ')})`}
                  textToCopy={item.text}
                  voicesUsed={item.voicesUsed}
                  autoPlay={false}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};
