import React, { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export type StoryTemplateId = 'blank' | 'one_shot' | 'multi_chapter' | 'scene_sketch';

const STORY_TEMPLATES: { id: StoryTemplateId; label: string; hint: string }[] = [
  { id: 'blank', label: 'Blank', hint: '1 clean chapter' },
  { id: 'one_shot', label: 'One-Shot', hint: 'Single sitting' },
  { id: 'multi_chapter', label: 'Multi-Chapter Fic', hint: '3 chapters · AO3' },
  { id: 'scene_sketch', label: 'Scene Sketch', hint: 'Quick beat notes' },
];

interface NewStoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateStory: (title: string, blurb: string, template: StoryTemplateId) => void;
}

export const NewStoryModal: React.FC<NewStoryModalProps> = ({
  isOpen,
  onClose,
  onCreateStory,
}) => {
  const [title, setTitle] = useState('');
  const [blurb, setBlurb] = useState('');
  const [template, setTemplate] = useState<StoryTemplateId>('blank');
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTitle('');
      setBlurb('');
      setTemplate('blank');
      const frame = requestAnimationFrame(() => {
        titleInputRef.current?.focus();
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;
    onCreateStory(trimmedTitle, blurb.trim(), template);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-story-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-2xl p-6 sm:p-7 shadow-2xl space-y-5"
          >
            {/* Header matching Book Info modal */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--hairline)]">
              <div>
                <h2
                  id="new-story-modal-title"
                  className="font-manuscript text-2xl font-semibold text-[var(--ink-primary)] tracking-tight"
                >
                  New Story
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  Start writing right away. Add cover art, genres, and details anytime in Book Info.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close New Story dialog"
                className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="new-story-title"
                  className="text-xs font-medium text-[var(--ink-secondary)] block"
                >
                  Title <span className="text-[var(--accent)]">*</span>
                </label>
                <input
                  ref={titleInputRef}
                  id="new-story-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter your story title…"
                  className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-3 py-2.5 text-sm font-manuscript font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/60 focus:outline-none focus:border-[var(--accent)] transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--ink-secondary)]">
                    Starter Template
                  </span>
                  <span className="text-[11px] text-[var(--ink-muted)]">Optional</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {STORY_TEMPLATES.map((tpl) => {
                    const active = template === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setTemplate(tpl.id)}
                        className={`p-2 rounded-lg border text-left transition-colors ${
                          active
                            ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--ink-primary)]'
                            : 'bg-[var(--canvas-bg)] border-[var(--hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--accent)]/50'
                        }`}
                      >
                        <span className={`block text-[11px] font-semibold leading-tight ${active ? 'text-[var(--accent)]' : ''}`}>
                          {tpl.label}
                        </span>
                        <span className="block text-[10px] text-[var(--ink-muted)] mt-0.5 leading-tight">
                          {tpl.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="new-story-blurb"
                  className="text-xs font-medium text-[var(--ink-secondary)] flex items-center justify-between"
                >
                  <span>Blurb / Synopsis</span>
                  <span className="text-[11px] font-normal text-[var(--ink-muted)]">Optional</span>
                </label>
                <textarea
                  id="new-story-blurb"
                  value={blurb}
                  onChange={(e) => setBlurb(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && title.trim()) {
                      handleSubmit();
                    }
                  }}
                  rows={3}
                  placeholder="A quick hook, premise, or idea to get you started…"
                  className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-3 py-2.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/60 focus:outline-none focus:border-[var(--accent)] leading-relaxed resize-none transition-colors"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--hairline)]">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-4 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!title.trim()}
                  className="h-9 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] text-xs font-semibold transition-colors disabled:opacity-45"
                >
                  Create Story
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
