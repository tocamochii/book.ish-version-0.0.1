import { BookStudioData, SceneItem, Plotline, PlotCard, ScriptSegment, WritingGoals } from '../types';

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDefaultDeadline(daysFromNow = 30): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return getTodayKey(d);
}

export function countWords(text: string): number {
  const trimmed = (text || '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function getTotalManuscriptWords(data: BookStudioData): number {
  if (data.scenes && data.scenes.length > 0) {
    return data.scenes.reduce((sum, s) => sum + countWords(s.content), 0);
  }
  return data.script_segments.reduce((sum, s) => sum + countWords(s.text), 0);
}

export function countWritingDaysLeft(deadlineStr: string, daysOff: number[]): number {
  if (!deadlineStr) return 1;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const parts = deadlineStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return 1;
  const deadline = new Date(parts[0], parts[1] - 1, parts[2]);

  if (deadline < today) return 1;

  let writingDays = 0;
  const cursor = new Date(today);
  while (cursor <= deadline) {
    if (!daysOff.includes(cursor.getDay())) {
      writingDays += 1;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return Math.max(1, writingDays);
}

export function computeDailyTarget(goals: WritingGoals, totalWords: number): {
  target: number;
  remainingWords: number;
  writingDaysLeft: number;
  wordsToday: number;
  isDayOffToday: boolean;
} {
  const todayKey = getTodayKey();
  const wordsToday = goals.dailyLog?.[todayKey] || 0;
  const isDayOffToday = goals.daysOff.includes(new Date().getDay());
  const remainingWords = Math.max(0, goals.totalTarget - totalWords);
  const writingDaysLeft = countWritingDaysLeft(goals.deadline, goals.daysOff);

  if (goals.dailyTargetOverride && goals.dailyTargetOverride > 0) {
    return {
      target: goals.dailyTargetOverride,
      remainingWords,
      writingDaysLeft,
      wordsToday,
      isDayOffToday,
    };
  }

  // Spread remaining words (before today's words were counted) across available writing days
  const remainingAtStartOfDay = Math.max(0, remainingWords + wordsToday);
  const computed = remainingAtStartOfDay > 0 ? Math.ceil(remainingAtStartOfDay / writingDaysLeft) : 0;

  return {
    target: isDayOffToday ? 0 : Math.max(computed, 0),
    remainingWords,
    writingDaysLeft,
    wordsToday,
    isDayOffToday,
  };
}

export function getDefaultGoals(existingWords = 0): WritingGoals {
  return {
    totalTarget: Math.max(25000, Math.ceil((existingWords + 10000) / 5000) * 5000),
    deadline: getDefaultDeadline(30),
    daysOff: [0], // Sundays off by default
    dailyTargetOverride: null,
    dailyLog: {
      [getTodayKey()]: Math.min(existingWords, 420),
    },
  };
}

export function ensureBookStructure(data: BookStudioData): BookStudioData {
  const chapters = data.book_metadata.chapters.length > 0
    ? data.book_metadata.chapters
    : [{ chapter_id: 'ch_01', chapter_number: 1, title: 'Chapter 1' }];

  let scenes: SceneItem[] = data.scenes ? [...data.scenes] : [];
  if (scenes.length === 0) {
    chapters.forEach((ch, chIdx) => {
      const chSegments = data.script_segments.filter((s) => s.chapter_id === ch.chapter_id);
      if (chSegments.length > 0) {
        const midpoint = Math.ceil(chSegments.length / 2);
        if (chSegments.length >= 6) {
          scenes.push({
            scene_id: `sc_${ch.chapter_id}_1`,
            chapter_id: ch.chapter_id,
            title: 'Opening Beat',
            content: chSegments.slice(0, midpoint).map((s) => formatSegmentText(s)).join('\n\n'),
            notes: 'Establish setting, mood, and the inciting sound.',
            order: 0,
          });
          scenes.push({
            scene_id: `sc_${ch.chapter_id}_2`,
            chapter_id: ch.chapter_id,
            title: 'The Turning Point',
            content: chSegments.slice(midpoint).map((s) => formatSegmentText(s)).join('\n\n'),
            notes: 'Escalate tension and reveal the new presence.',
            order: 1,
          });
        } else {
          scenes.push({
            scene_id: `sc_${ch.chapter_id}_1`,
            chapter_id: ch.chapter_id,
            title: chIdx === 0 ? 'Scene 1' : 'Opening Scene',
            content: chSegments.map((s) => formatSegmentText(s)).join('\n\n'),
            notes: '',
            order: 0,
          });
        }
      } else {
        scenes.push({
          scene_id: `sc_${ch.chapter_id}_1`,
          chapter_id: ch.chapter_id,
          title: 'Scene 1',
          content: '',
          notes: '',
          order: 0,
        });
      }
    });
  }

  const plotlines: Plotline[] =
    data.plotlines && data.plotlines.length > 0
      ? data.plotlines
      : [
          { plotline_id: 'pl_main', name: 'Main Plot', color: '#2E6B62' },
          { plotline_id: 'pl_character', name: 'Character Arc', color: '#C06546' },
          { plotline_id: 'pl_mystery', name: 'Mystery', color: '#5865C4' },
        ];

  const plot_cards: PlotCard[] =
    data.plot_cards && data.plot_cards.length > 0
      ? data.plot_cards
      : buildDefaultPlotCards(chapters[0]?.chapter_id, chapters[1]?.chapter_id, scenes, plotlines);

  const totalWords = scenes.reduce((sum, s) => sum + countWords(s.content), 0);

  // Migrate legacy flat character_cards into per-chapter assignments
  const validCharIds = new Set(data.character_cards.map((c) => c.character_id));
  const allCharIds = data.character_cards.map((c) => c.character_id);
  const existingMap = data.chapter_characters || {};
  const chapter_characters: Record<string, string[]> = {};

  chapters.forEach((ch) => {
    const existing = existingMap[ch.chapter_id];
    if (Array.isArray(existing)) {
      chapter_characters[ch.chapter_id] = existing.filter((id) => validCharIds.has(id));
      return;
    }
    const segSpeakers = Array.from(
      new Set(
        data.script_segments
          .filter(
            (s) =>
              s.chapter_id === ch.chapter_id &&
              s.character_id !== 'char_narrator_master' &&
              validCharIds.has(s.character_id)
          )
          .map((s) => s.character_id)
      )
    );
    chapter_characters[ch.chapter_id] = segSpeakers.length > 0 ? segSpeakers : [...allCharIds];
  });

  return {
    ...data,
    book_metadata: {
      ...data.book_metadata,
      chapters,
    },
    scenes,
    plotlines,
    plot_cards,
    chapter_characters,
    story_notes:
      data.story_notes ??
      `Genre: ${data.book_metadata.genre}\n\nKeep the pacing tight and grounded in sensory atmosphere. Let character dialogue carry subtext rather than explicit exposition.`,
    writing_goals: data.writing_goals ?? getDefaultGoals(totalWords),
  };
}

export function getChapterCharacters(data: BookStudioData, chapterId: string) {
  const assignedIds = data.chapter_characters?.[chapterId];
  if (!assignedIds) return data.character_cards;
  const set = new Set(assignedIds);
  return data.character_cards.filter((c) => set.has(c.character_id));
}

function formatSegmentText(seg: ScriptSegment): string {
  if (seg.type === 'dialogue') {
    const trimmed = seg.text.trim();
    if (trimmed.startsWith('"') || trimmed.startsWith('“')) return trimmed;
    return `"${trimmed}"`;
  }
  return seg.text;
}

function buildDefaultPlotCards(
  ch1Id: string,
  ch2Id: string | undefined,
  scenes: SceneItem[],
  plotlines: Plotline[]
): PlotCard[] {
  const firstScene = scenes.find((s) => s.chapter_id === ch1Id && s.order === 0);
  const secondScene = scenes.find((s) => s.chapter_id === ch1Id && s.order === 1);
  const ch2Scene = ch2Id ? scenes.find((s) => s.chapter_id === ch2Id) : undefined;

  const mainPl = plotlines[0]?.plotline_id || 'pl_main';
  const charPl = plotlines[1]?.plotline_id || mainPl;
  const mystPl = plotlines[2]?.plotline_id || mainPl;

  const cards: PlotCard[] = [
    {
      card_id: `pc_${ch1Id}_1`,
      chapter_id: ch1Id,
      scene_id: firstScene?.scene_id,
      plotline_id: mainPl,
      title: 'Midnight disturbance',
      summary: 'A strange sound wakes the siblings near the old timber frame just as the clock strikes twelve.',
      order: 0,
    },
    {
      card_id: `pc_${ch1Id}_2`,
      chapter_id: ch1Id,
      scene_id: firstScene?.scene_id,
      plotline_id: charPl,
      title: 'Reluctant caution',
      summary: 'One pushes forward out of curiosity while the other worries about crossing their father’s rules.',
      order: 0,
    },
  ];

  if (secondScene) {
    cards.push({
      card_id: `pc_${ch1Id}_3`,
      chapter_id: ch1Id,
      scene_id: secondScene.scene_id,
      plotline_id: mystPl,
      title: 'Signal beneath the floor',
      summary: 'Azure glyphs ignite across the rafters and an unexpected voice warns them to step back.',
      order: 0,
    });
  }

  if (ch2Id) {
    cards.push({
      card_id: `pc_${ch2Id}_1`,
      chapter_id: ch2Id,
      scene_id: ch2Scene?.scene_id,
      plotline_id: mainPl,
      title: 'First interrogation',
      summary: 'Demand answers about the sealed perimeter and uncover how long the anomaly has been active.',
      order: 0,
    });
  }

  return cards;
}

export function syncScenesToSegments(data: BookStudioData, scenes: SceneItem[]): ScriptSegment[] {
  const result: ScriptSegment[] = [];
  let nextId = 1;

  for (const ch of data.book_metadata.chapters) {
    const chScenes = scenes
      .filter((s) => s.chapter_id === ch.chapter_id)
      .sort((a, b) => a.order - b.order);

    for (const sc of chScenes) {
      const blocks = sc.content.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
      const chAssigned = data.chapter_characters?.[ch.chapter_id];
      const defaultCharId =
        (chAssigned && chAssigned[0]) || data.character_cards[0]?.character_id || 'char_01';

      for (const block of blocks) {
        const isDialogue = block.startsWith('"') || block.startsWith('“');
        result.push({
          segment_id: nextId++,
          chapter_id: ch.chapter_id,
          type: isDialogue ? 'dialogue' : 'narration',
          character_id: isDialogue ? defaultCharId : 'char_narrator_master',
          text: block,
        });
      }
    }
  }

  return result;
}
