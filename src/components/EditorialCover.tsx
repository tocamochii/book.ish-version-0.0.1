import React from 'react';
import { CoverPreset, getCoverPresetById, getDeterministicPreset } from '../utils/coverPresets';

interface EditorialCoverProps {
  url?: string;
  presetId?: string;
  title: string;
  genre?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Reusable "Untitled Novel" editorial cover card.
 * Renders a rich bound-book gradient, subtle left spine shading,
 * crisp inset hairline frame, genre kicker, serif title, and book.ish imprint.
 * Falls back cleanly whenever a custom external image URL is empty or fails.
 */
export const EditorialCover: React.FC<EditorialCoverProps> = ({
  url,
  presetId,
  title,
  genre,
  compact = false,
  className = '',
}) => {
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [url]);

  const preset: CoverPreset =
    getCoverPresetById(presetId) || getDeterministicPreset(title || 'Untitled Novel');

  // If the user explicitly picked a preset cover (or has no custom uploaded URL or it failed),
  // render the unified editorial template directly so typography scales sharply at every size.
  const isPresetDataUri = Boolean(url && url.startsWith('data:image/svg+xml'));
  if (!url || failed || isPresetDataUri) {
    return (
      <div
        className={`relative w-full h-full flex flex-col justify-between overflow-hidden select-none ${
          compact ? 'p-2' : 'p-4 sm:p-[18px]'
        } ${className}`}
        style={{
          background: `linear-gradient(155deg, ${preset.bgStart}, ${preset.bgEnd})`,
          color: preset.ink,
        }}
      >
        {/* Subtle bound-book spine shading */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0"
          style={{
            width: compact ? '6px' : '14px',
            background:
              'linear-gradient(90deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0.06) 55%, rgba(255,255,255,0.06) 100%)',
            borderRight: '1px solid rgba(0,0,0,0.14)',
          }}
        />

        {/* Editorial inset hairline frame */}
        {!compact && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-2.5 rounded-[3px] border"
            style={{ borderColor: `${preset.accent}47` }}
          />
        )}

        {!compact && (
          <span
            className="relative text-[9px] uppercase tracking-[0.18em] font-semibold truncate pl-1.5"
            style={{ color: preset.accent }}
          >
            {genre || 'Manuscript'}
          </span>
        )}

        <span
          className={`relative font-manuscript font-semibold leading-[1.18] tracking-[-0.01em] ${
            compact
              ? 'text-[9.5px] line-clamp-3 pl-0.5'
              : 'text-[17px] sm:text-[18px] line-clamp-4 pl-1.5 pr-1'
          }`}
          style={{ textWrap: 'balance' } as React.CSSProperties}
        >
          {title || 'Untitled Novel'}
        </span>

        <div className={`relative flex items-center gap-2 ${compact ? 'pl-0.5' : 'pl-1.5'}`}>
          <span
            className={`shrink-0 ${compact ? 'h-[1.5px] w-3' : 'h-[2px] w-6'}`}
            style={{ backgroundColor: preset.accent }}
          />
          {!compact && (
            <span
              className="text-[8.5px] uppercase tracking-[0.22em] font-medium opacity-85"
              style={{ color: preset.accent }}
            >
              book.ish
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <img
      src={url}
      alt={title || 'Book cover'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
};
