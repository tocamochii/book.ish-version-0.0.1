import { BookStudioData, ContentRating, PublishingStyle, StoryStatus } from '../types';

export const PUBLISHING_STYLE_OPTIONS: {
  id: PublishingStyle;
  label: string;
  description: string;
}[] = [
  { id: 'both', label: 'Both', description: 'AO3 & Wattpad helpers' },
  { id: 'ao3', label: 'AO3', description: 'Fandom, pairings & warnings' },
  { id: 'wattpad', label: 'Wattpad', description: 'Genres, pacing & tropes' },
];

export const RATING_OPTIONS: ContentRating[] = [
  'Not Rated',
  'General',
  'Teen',
  'Mature',
  'Explicit',
];

export const STATUS_OPTIONS: StoryStatus[] = [
  'Draft',
  'WIP',
  'Complete',
  'Hiatus',
];

export const ARCHIVE_WARNING_OPTIONS: string[] = [
  'Creator Chose Not To Use Archive Warnings',
  'No Archive Warnings Apply',
  'Graphic Depictions Of Violence',
  'Major Character Death',
  'Rape/Non-Con',
  'Underage',
];

export const STARTER_TAG_GROUPS: { category: string; tags: string[] }[] = [
  {
    category: 'Tropes',
    tags: [
      'Enemies to Lovers',
      'Found Family',
      'Slow Burn',
      'Grumpy x Sunshine',
      'Secret Identity',
      'Time Loop',
    ],
  },
  {
    category: 'Pacing',
    tags: ['Fast-Paced', 'Character Study', 'Episodic', 'Single Sitting'],
  },
  {
    category: 'POV',
    tags: ['First Person POV', 'Third Person Limited', 'Dual POV', 'Unreliable Narrator'],
  },
  {
    category: 'Tone',
    tags: ['Cozy', 'Angst with a Happy Ending', 'Suspenseful', 'Bittersweet', 'Dark Academia', 'Fluff'],
  },
];

export function normalizeTagValue(raw: string): string {
  return raw.replace(/^#+/, '').replace(/\s+/g, ' ').trim();
}

export function extractManuscriptExcerpt(data: BookStudioData, maxChars = 2800): string {
  const fromScenes = (data.scenes || [])
    .slice()
    .sort((a, b) => {
      const chOrderA = data.book_metadata.chapters.findIndex((c) => c.chapter_id === a.chapter_id);
      const chOrderB = data.book_metadata.chapters.findIndex((c) => c.chapter_id === b.chapter_id);
      if (chOrderA !== chOrderB) return chOrderA - chOrderB;
      return a.order - b.order;
    })
    .map((s) => s.content.trim())
    .filter(Boolean)
    .join('\n\n');

  if (fromScenes) return fromScenes.slice(0, maxChars);

  const fromSegments = (data.script_segments || [])
    .map((seg) => seg.text.trim())
    .filter(Boolean)
    .join('\n');

  return fromSegments.slice(0, maxChars);
}

export function formatExportSummaryBlock(
  data: BookStudioData,
  totalWords: number,
  overrides?: Partial<BookStudioData['book_metadata']>
): string {
  const meta = { ...data.book_metadata, ...overrides };
  const style = meta.publishing_style || 'both';
  const lines: string[] = [];

  lines.push(`Title: ${meta.title || 'Untitled Story'}`);

  if (style === 'ao3' || style === 'both') {
    if (meta.fandom?.trim()) {
      lines.push(`Fandom: ${meta.fandom.trim()}`);
    }
    if (meta.pairings && meta.pairings.length > 0) {
      lines.push(`Relationships: ${meta.pairings.join(', ')}`);
    }
  }

  const rating = meta.rating || 'Not Rated';
  const status = meta.status || 'Draft';
  lines.push(`Rating: ${rating}`);
  lines.push(`Status: ${status}`);

  if ((style === 'ao3' || style === 'both') && meta.archive_warnings && meta.archive_warnings.length > 0) {
    lines.push(`Warnings: ${meta.archive_warnings.join(', ')}`);
  }

  const genres = [meta.genre, meta.secondary_genre, meta.tertiary_genre].filter(
    (g): g is string => Boolean(g && g.trim())
  );
  if (genres.length > 0 && (style === 'wattpad' || style === 'both')) {
    lines.push(`Genre: ${Array.from(new Set(genres)).join(' / ')}`);
  }

  const chaptersCount = meta.chapters?.length || 1;
  lines.push(`Words: ${totalWords.toLocaleString()} (${chaptersCount} ${chaptersCount === 1 ? 'chapter' : 'chapters'})`);

  if (meta.tags && meta.tags.length > 0) {
    lines.push(`Tags: ${meta.tags.join(', ')}`);
  }

  const blurb = meta.blurb?.trim();
  if (blurb) {
    lines.push('');
    lines.push('Summary:');
    lines.push(blurb);
  }

  return lines.join('\n');
}

export function formatProgressCard(
  data: BookStudioData,
  totalWords: number,
  overrides?: Partial<BookStudioData['book_metadata']>
): string {
  const meta = { ...data.book_metadata, ...overrides };
  const readMinutes = Math.max(1, Math.ceil(totalWords / 225));
  const lines: string[] = [
    `${meta.title || 'Untitled Story'}`,
    `Words: ${totalWords.toLocaleString()} · ~${readMinutes} min read`,
    `Status: ${meta.status || 'Draft'} · Rating: ${meta.rating || 'Not Rated'}`,
  ];

  if (meta.tags && meta.tags.length > 0) {
    lines.push(`Tags: ${meta.tags.join(', ')}`);
  }

  return lines.join('\n');
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatInlineMarkdownToHtml(text: string): string {
  let out = escapeHtml(text);
  // Bold (**text**) before italic (*text* / _text_)
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  out = out.replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:;]|$)/g, '$1<em>$2</em>');
  out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  return out;
}

export function formatChapterPlainText(scenes: { content: string }[]): string {
  return scenes
    .map((s) => s.content.trim())
    .filter(Boolean)
    .join('\n\n***\n\n');
}

export function formatChapterAo3Html(scenes: { content: string }[]): string {
  const htmlParts: string[] = [];

  scenes
    .map((s) => s.content.trim())
    .filter(Boolean)
    .forEach((sceneText, sIdx) => {
      if (sIdx > 0) {
        htmlParts.push('<hr />');
      }

      const blocks = sceneText.split(/\n\s*\n/);
      for (const block of blocks) {
        const trimmed = block.trim();
        if (!trimmed) continue;

        if (/^\*{3,}$/.test(trimmed) || /^-{3,}$/.test(trimmed)) {
          htmlParts.push('<hr />');
          continue;
        }

        if (trimmed.startsWith('> ')) {
          const quoted = trimmed
            .split('\n')
            .map((line) => formatInlineMarkdownToHtml(line.replace(/^>\s?/, '')))
            .join('<br />\n');
          htmlParts.push(`<blockquote><p>${quoted}</p></blockquote>`);
          continue;
        }

        if (trimmed.startsWith('## ')) {
          htmlParts.push(`<h3>${formatInlineMarkdownToHtml(trimmed.slice(3))}</h3>`);
          continue;
        }

        const inner = trimmed
          .split('\n')
          .map((line) => formatInlineMarkdownToHtml(line))
          .join('<br />\n');
        htmlParts.push(`<p>${inner}</p>`);
      }
    });

  return htmlParts.join('\n\n');
}
