import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  BookStudioData,
  SceneItem,
  PlotCard,
  WritingGoals,
  AudioSynthesisResult,
} from '../types';
import {
  countWords,
  getTodayKey,
  getTotalManuscriptWords,
  computeDailyTarget,
  syncScenesToSegments,
  getDefaultGoals,
} from '../utils/manuscript';
import {
  AutosaveInterval,
  getManuscriptFontClass,
  getManuscriptFontSizePx,
  getManuscriptLineHeight,
  ManuscriptFontFamily,
  ManuscriptFontSize,
  ManuscriptLineSpacing,
} from '../utils/preferences';
import {
  getTypewriterKeyKind,
  playTypewriterRelease,
  playTypewriterTok,
  shouldPlayTypewriterSound,
} from '../utils/typewriterAudio';
import {
  formatChapterAo3Html,
  formatChapterPlainText,
  formatExportSummaryBlock,
  formatProgressCard,
} from '../utils/publishing';
import { PREBUILT_VOICES } from '../data/sampleBooks';
import { AutoVoiceDirectorModal } from './AutoVoiceDirectorModal';
import { GoalsStatsModal } from './GoalsStatsModal';
import {
  FileText,
  Plus,
  Trash2,
  PanelLeft,
  PanelRight,
  Bold,
  Italic,
  Strikethrough,
  Quote,
  Heading2,
  Sparkles,
  Volume2,
  RefreshCw,
  X,
  Check,
  Copy,
  Wand2,
  ArrowUp,
  ArrowDown,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ChapterEditorProps {
  data: BookStudioData;
  onUpdateData: (newData: BookStudioData) => void;
  onNavigateToReader: () => void;
  onNavigateToLibrary?: () => void;
  onNavigateToPlotGrid?: () => void;
  onAudioGenerated?: (result: AudioSynthesisResult) => void;
  audioHistory?: AudioSynthesisResult[];
  onDeleteAudioClip?: (id: string) => void;
  isFocusFading?: boolean;
  onFocusFadeChange?: (fading: boolean) => void;
  manuscriptFontSize?: ManuscriptFontSize;
  lineSpacing?: ManuscriptLineSpacing;
  fontFamily?: ManuscriptFontFamily;
  dimInactiveParagraphs?: boolean;
  dailyWordGoal?: number;
  showWordGoalCounter?: boolean;
  spellcheck?: boolean;
  smartQuotes?: boolean;
  autosaveInterval?: AutosaveInterval;
  typewriterSound?: boolean;
  typewriterScroll?: boolean;
  initialChapterId?: string | null;
  initialSceneId?: string | null;
  onConsumeInitialTarget?: () => void;
  saveStatus?: 'saved' | 'saving' | 'error' | 'unverified';
  lastSavedAt?: string | null;
  saveErrorMessage?: string | null;
  onExportBackup?: () => void;
  isCloudSynced?: boolean;
}

interface SelectionBubbleState {
  sceneId: string;
  start: number;
  end: number;
  text: string;
  x: number;
  y: number;
}

interface CoWriterResultState {
  mode: 'rephrase' | 'show_dont_tell' | 'check_continuity' | 'notes_brainstorm';
  targetSceneId?: string;
  start?: number;
  end?: number;
  originalText: string;
  suggestion: string;
  notes: string;
  issues: string[];
}

export const ChapterEditor: React.FC<ChapterEditorProps> = ({
  data,
  onUpdateData,
  onNavigateToPlotGrid,
  audioHistory = [],
  onDeleteAudioClip,
  isFocusFading = false,
  onFocusFadeChange,
  manuscriptFontSize = 'comfortable' as ManuscriptFontSize,
  lineSpacing = 'comfortable' as ManuscriptLineSpacing,
  fontFamily = 'serif' as ManuscriptFontFamily,
  dimInactiveParagraphs = false,
  dailyWordGoal,
  showWordGoalCounter = true,
  spellcheck = true,
  smartQuotes = true,
  autosaveInterval = '5s',
  typewriterSound = false,
  typewriterScroll = false,
  initialChapterId,
  initialSceneId,
  onConsumeInitialTarget,
  saveStatus = 'saved',
  lastSavedAt = null,
  saveErrorMessage = null,
  onExportBackup,
  isCloudSynced = false,
}) => {
  const chapters = data.book_metadata.chapters;
  const scenes = data.scenes || [];
  const plotlines = data.plotlines || [];
  const plotCards = data.plot_cards || [];
  const goals: WritingGoals = data.writing_goals || getDefaultGoals(getTotalManuscriptWords(data));

  // Binder selection: either a whole chapter or isolated scene
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    initialChapterId || chapters[0]?.chapter_id || 'ch_01'
  );
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(initialSceneId || null);
  const [focusedSceneId, setFocusedSceneId] = useState<string | null>(initialSceneId || null);
  const [copiedSummaryBlock, setCopiedSummaryBlock] = useState(false);
  const [copiedProgressCard, setCopiedProgressCard] = useState(false);
  const [copiedChapterFormat, setCopiedChapterFormat] = useState<'plain' | 'ao3_html' | null>(null);
  const [emptyPromptsDismissed, setEmptyPromptsDismissed] = useState(false);
  const [sessionGoal, setSessionGoal] = useState<
    | { kind: 'words'; target: number; startWords: number }
    | { kind: 'timer'; endsAt: number }
    | null
  >(null);
  const [timerRemainingSec, setTimerRemainingSec] = useState(0);
  const [coWriterUndoSnapshot, setCoWriterUndoSnapshot] = useState<{
    sceneId: string;
    previousContent: string;
    label: string;
  } | null>(null);
  const paperScrollRef = useRef<HTMLDivElement | null>(null);

  // Panel visibility
  const [isLeftBinderOpen, setIsLeftBinderOpen] = useState(true);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);
  const [rightTab, setRightTab] = useState<'scene_notes' | 'story_notes' | 'voices'>('scene_notes');
  const [voicesScope, setVoicesScope] = useState<'chapter' | 'all'>('chapter');

  // Inline editable book title in left binder header
  const [isEditingBookTitle, setIsEditingBookTitle] = useState(false);
  const [bookTitleDraft, setBookTitleDraft] = useState(data.book_metadata.title || '');
  const bookTitleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isEditingBookTitle) {
      bookTitleInputRef.current?.focus();
      bookTitleInputRef.current?.select();
    }
  }, [isEditingBookTitle]);

  const startEditingBookTitle = () => {
    setBookTitleDraft(data.book_metadata.title || '');
    setIsEditingBookTitle(true);
  };

  const commitBookTitle = () => {
    const trimmed = bookTitleDraft.trim();
    const current = data.book_metadata.title || '';
    setIsEditingBookTitle(false);
    if (!trimmed || trimmed === current) return;
    onUpdateData({
      ...data,
      book_metadata: {
        ...data.book_metadata,
        title: trimmed.slice(0, 200),
      },
    });
  };

  // Modals
  const [showGoalsModal, setShowGoalsModal] = useState(false);
  const [showAutoVoiceModal, setShowAutoVoiceModal] = useState(false);
  const [addingPlotCard, setAddingPlotCard] = useState(false);
  const [newCardTitle, setNewCardTitle] = useState('');
  const [newCardSummary, setNewCardSummary] = useState('');
  const [newCardPlotlineId, setNewCardPlotlineId] = useState(plotlines[0]?.plotline_id || 'pl_main');

  // Status
  const syncWordRef = useRef<number>(getTotalManuscriptWords(data));
  const [testingVoiceId, setTestingVoiceId] = useState<string | null>(null);

  // Floating selection bubble & Gemini Co-Writer
  const [bubble, setBubble] = useState<SelectionBubbleState | null>(null);
  const [showCoWriterMenu, setShowCoWriterMenu] = useState(false);
  const [coWriterLoading, setCoWriterLoading] = useState(false);
  const [coWriterError, setCoWriterError] = useState<string | null>(null);
  const [coWriterResult, setCoWriterResult] = useState<CoWriterResultState | null>(null);
  const [copiedSuggestion, setCopiedSuggestion] = useState(false);
  const [activeCaretByScene, setActiveCaretByScene] = useState<Record<string, number>>({});
  const textareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  const manuscriptFontClass = getManuscriptFontClass(fontFamily);
  const manuscriptLineHeight = getManuscriptLineHeight(lineSpacing);
  const manuscriptFontSizePx = getManuscriptFontSizePx(manuscriptFontSize);

  // Sync initial deep-link from Plot Grid
  useEffect(() => {
    if (initialChapterId) {
      setSelectedChapterId(initialChapterId);
      setSelectedSceneId(initialSceneId || null);
      setFocusedSceneId(initialSceneId || null);
      onConsumeInitialTarget?.();
    }
  }, [initialChapterId, initialSceneId, onConsumeInitialTarget]);

  // Keep valid chapter selected if book changes
  useEffect(() => {
    if (!chapters.some((c) => c.chapter_id === selectedChapterId)) {
      setSelectedChapterId(chapters[0]?.chapter_id || 'ch_01');
      setSelectedSceneId(null);
    }
    syncWordRef.current = getTotalManuscriptWords(data);
  }, [data.book_metadata.title, chapters, selectedChapterId]);

  // Reset empty-chapter prompt dismissal when switching sections
  useEffect(() => {
    setEmptyPromptsDismissed(false);
  }, [selectedChapterId, selectedSceneId]);

  // Casual 10-minute session timer countdown
  useEffect(() => {
    if (!sessionGoal || sessionGoal.kind !== 'timer') return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((sessionGoal.endsAt - Date.now()) / 1000));
      setTimerRemainingSec(left);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [sessionGoal]);

  // Auto-fade UI chrome on typing, reappear on mouse move
  useEffect(() => {
    if (!onFocusFadeChange) return;
    const handleMouseMove = () => {
      onFocusFadeChange(false);
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      onFocusFadeChange(false);
    };
  }, [onFocusFadeChange]);

  // Auto-resize scene textareas so continuous chapter scrolls like paper
  const autoResizeTextarea = useCallback((el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(180, el.scrollHeight)}px`;
  }, []);

  // Typewriter scroll: gently center the active caret line in the viewport
  const centerActiveLineInViewport = useCallback(
    (el: HTMLTextAreaElement | null) => {
      if (!typewriterScroll || !el || !paperScrollRef.current) return;
      const container = paperScrollRef.current;
      const style = window.getComputedStyle(el);
      const fontSize = parseFloat(style.fontSize) || 18;
      const lineHeight = parseFloat(style.lineHeight) || fontSize * 1.8;
      const charWidth = fontSize * 0.52;
      const usableWidth = Math.max(160, el.clientWidth);
      const charsPerLine = Math.max(20, Math.floor(usableWidth / charWidth));

      const textBeforeCaret = el.value.slice(0, el.selectionStart || 0);
      const paragraphs = textBeforeCaret.split('\n');
      let visualLines = 0;
      for (const para of paragraphs) {
        visualLines += Math.max(1, Math.ceil((para.length + 1) / charsPerLine));
      }

      const caretOffsetFromTopOfTextarea = (visualLines - 0.5) * lineHeight;
      const elRect = el.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      const caretYInContainer =
        elRect.top - containerRect.top + container.scrollTop + caretOffsetFromTopOfTextarea;
      const targetScrollTop = Math.max(0, caretYInContainer - container.clientHeight / 2);

      if (Math.abs(container.scrollTop - targetScrollTop) > lineHeight * 0.75) {
        container.scrollTo({ top: targetScrollTop, behavior: 'smooth' });
      }
    },
    [typewriterScroll]
  );

  const visibleScenes = useMemo(() => {
    const chScenes = scenes
      .filter((s) => s.chapter_id === selectedChapterId)
      .sort((a, b) => a.order - b.order);
    if (selectedSceneId) {
      const target = chScenes.find((s) => s.scene_id === selectedSceneId);
      return target ? [target] : chScenes;
    }
    return chScenes;
  }, [scenes, selectedChapterId, selectedSceneId]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      visibleScenes.forEach((sc) => autoResizeTextarea(textareaRefs.current[sc.scene_id]));
    });
    return () => cancelAnimationFrame(frame);
  }, [visibleScenes, selectedChapterId, selectedSceneId, autoResizeTextarea]);

  const activeChapter =
    chapters.find((c) => c.chapter_id === selectedChapterId) || chapters[0];

  const activeSceneForNotes: SceneItem | undefined = useMemo(() => {
    if (selectedSceneId) return scenes.find((s) => s.scene_id === selectedSceneId);
    if (focusedSceneId) {
      const focused = visibleScenes.find((s) => s.scene_id === focusedSceneId);
      if (focused) return focused;
    }
    return visibleScenes[0];
  }, [selectedSceneId, focusedSceneId, scenes, visibleScenes]);

  // Live plot cards shown in right-hand Scene Notes panel
  const scenePlotCards = useMemo(() => {
    if (!activeChapter) return [];
    const targetSceneId = selectedSceneId || activeSceneForNotes?.scene_id;
    if (selectedSceneId) {
      return plotCards
        .filter((c) => c.chapter_id === activeChapter.chapter_id && (c.scene_id === selectedSceneId || !c.scene_id))
        .sort((a, b) => a.order - b.order);
    }
    if (targetSceneId && focusedSceneId) {
      const focusedCards = plotCards.filter(
        (c) => c.chapter_id === activeChapter.chapter_id && c.scene_id === targetSceneId
      );
      if (focusedCards.length > 0) return focusedCards.sort((a, b) => a.order - b.order);
    }
    return plotCards
      .filter((c) => c.chapter_id === activeChapter.chapter_id)
      .sort((a, b) => a.order - b.order);
  }, [plotCards, activeChapter, selectedSceneId, focusedSceneId, activeSceneForNotes]);

  // Word counts & writing goal progress
  const activeScopeWords = useMemo(
    () => visibleScenes.reduce((sum, s) => sum + countWords(s.content), 0),
    [visibleScenes]
  );
  const totalWords = useMemo(() => getTotalManuscriptWords(data), [data]);
  const goalStats = useMemo(() => {
    const base = computeDailyTarget(goals, totalWords);
    const overrideTarget =
      typeof dailyWordGoal === 'number' && Number.isFinite(dailyWordGoal) && dailyWordGoal >= 0
        ? Math.round(dailyWordGoal)
        : base.target;
    return {
      ...base,
      target: overrideTarget,
    };
  }, [goals, totalWords, dailyWordGoal]);
  const dailyPct =
    goalStats.target > 0
      ? Math.min(100, Math.round((goalStats.wordsToday / goalStats.target) * 100))
      : goalStats.wordsToday > 0
      ? 100
      : 0;
  const readMinutes = Math.max(1, Math.ceil(activeScopeWords / 225));

  const commitSceneUpdate = useCallback(
    (nextScenes: SceneItem[], nextDataPatch?: Partial<BookStudioData>) => {
      const nextTotal = nextScenes.reduce((sum, s) => sum + countWords(s.content), 0);
      const delta = nextTotal - syncWordRef.current;
      syncWordRef.current = nextTotal;

      const todayKey = getTodayKey();
      const prevGoals = data.writing_goals || getDefaultGoals(nextTotal);
      const updatedTodayWords = Math.max(0, (prevGoals.dailyLog?.[todayKey] || 0) + delta);
      const nextGoals: WritingGoals = {
        ...prevGoals,
        dailyLog: {
          ...prevGoals.dailyLog,
          [todayKey]: updatedTodayWords,
        },
      };

      onUpdateData({
        ...data,
        ...nextDataPatch,
        scenes: nextScenes,
        script_segments: syncScenesToSegments(data, nextScenes),
        writing_goals: nextGoals,
      });
    },
    [data, onUpdateData]
  );

  const handleSceneContentChange = (sceneId: string, content: string, el?: HTMLTextAreaElement) => {
    let nextContent = content;
    let nextCaret: number | null = el ? el.selectionStart : null;

    if (smartQuotes && el && nextCaret !== null) {
      const prevScene = scenes.find((s) => s.scene_id === sceneId);
      const prevContent = prevScene?.content || '';
      if (content.length === prevContent.length + 1 && nextCaret > 0) {
        const ch = content[nextCaret - 1];
        const before = content.slice(0, nextCaret - 1);
        const after = content.slice(nextCaret);
        const prevChar = before[before.length - 1] || '';
        const isOpeningContext = !prevChar || /[\s([{\u2014]/.test(prevChar);

        if (ch === '"') {
          nextContent = `${before}${isOpeningContext ? '\u201C' : '\u201D'}${after}`;
        } else if (ch === "'") {
          nextContent = `${before}${isOpeningContext ? '\u2018' : '\u2019'}${after}`;
        } else if (ch === '-' && prevChar === '-') {
          nextContent = `${before.slice(0, -1)}\u2014${after}`;
          nextCaret -= 1;
        } else if (ch === '.' && before.endsWith('..')) {
          nextContent = `${before.slice(0, -2)}\u2026${after}`;
          nextCaret -= 2;
        }
      }
    }

    if (el) {
      if (nextContent !== content && nextCaret !== null) {
        const restorePos = nextCaret;
        requestAnimationFrame(() => {
          el.setSelectionRange(restorePos, restorePos);
        });
      }
      autoResizeTextarea(el);
    }
    if (nextCaret !== null) {
      setActiveCaretByScene((prev) => ({ ...prev, [sceneId]: nextCaret as number }));
    }
    onFocusFadeChange?.(true);
    setBubble(null);
    setShowCoWriterMenu(false);

    const nextScenes = scenes.map((s) => (s.scene_id === sceneId ? { ...s, content: nextContent } : s));
    commitSceneUpdate(nextScenes);
  };

  const handleSceneTitleChange = (sceneId: string, title: string) => {
    const nextScenes = scenes.map((s) => (s.scene_id === sceneId ? { ...s, title } : s));
    onUpdateData({ ...data, scenes: nextScenes });
  };

  const handleSceneNotesChange = (sceneId: string, notes: string) => {
    const nextScenes = scenes.map((s) => (s.scene_id === sceneId ? { ...s, notes } : s));
    onUpdateData({ ...data, scenes: nextScenes });
  };

  const handleChapterTitleChange = (chapterId: string, title: string) => {
    onUpdateData({
      ...data,
      book_metadata: {
        ...data.book_metadata,
        chapters: chapters.map((c) => (c.chapter_id === chapterId ? { ...c, title } : c)),
      },
    });
  };

  // Binder CRUD
  const handleAddChapter = () => {
    const nextNum = chapters.length + 1;
    const chId = `ch_${Date.now()}`;
    const scId = `sc_${Date.now()}`;
    const newCh = { chapter_id: chId, chapter_number: nextNum, title: `Chapter ${nextNum}` };
    const newScene: SceneItem = {
      scene_id: scId,
      chapter_id: chId,
      title: 'Scene 1',
      content: '',
      notes: '',
      order: 0,
    };
    const nextScenes = [...scenes, newScene];
    onUpdateData({
      ...data,
      book_metadata: { ...data.book_metadata, chapters: [...chapters, newCh] },
      scenes: nextScenes,
    });
    setSelectedChapterId(chId);
    setSelectedSceneId(null);
  };

  const handleAddScene = (chapterId: string) => {
    const chScenes = scenes.filter((s) => s.chapter_id === chapterId);
    const scId = `sc_${Date.now()}`;
    const newScene: SceneItem = {
      scene_id: scId,
      chapter_id: chapterId,
      title: `Scene ${chScenes.length + 1}`,
      content: '',
      notes: '',
      order: chScenes.length,
    };
    onUpdateData({ ...data, scenes: [...scenes, newScene] });
    setSelectedChapterId(chapterId);
    setSelectedSceneId(scId);
  };

  const handleDeleteScene = (sceneId: string, chapterId: string) => {
    const chScenes = scenes.filter((s) => s.chapter_id === chapterId);
    if (chScenes.length <= 1) return;
    const nextScenes = scenes
      .filter((s) => s.scene_id !== sceneId)
      .map((s) => {
        if (s.chapter_id !== chapterId) return s;
        const idx = chScenes.filter((x) => x.scene_id !== sceneId).findIndex((x) => x.scene_id === s.scene_id);
        return { ...s, order: idx };
      });
    onUpdateData({
      ...data,
      scenes: nextScenes,
      script_segments: syncScenesToSegments(data, nextScenes),
      plot_cards: plotCards.map((c) => (c.scene_id === sceneId ? { ...c, scene_id: undefined } : c)),
    });
    if (selectedSceneId === sceneId) setSelectedSceneId(null);
  };

  const handleMoveScene = (sceneId: string, chapterId: string, direction: -1 | 1) => {
    const chScenes = scenes
      .filter((s) => s.chapter_id === chapterId)
      .sort((a, b) => a.order - b.order);
    const idx = chScenes.findIndex((s) => s.scene_id === sceneId);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= chScenes.length) return;
    const reordered = [...chScenes];
    [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];
    const orderMap = new Map(reordered.map((s, i) => [s.scene_id, i]));
    const nextScenes = scenes.map((s) => (orderMap.has(s.scene_id) ? { ...s, order: orderMap.get(s.scene_id)! } : s));
    onUpdateData({
      ...data,
      scenes: nextScenes,
      script_segments: syncScenesToSegments(data, nextScenes),
    });
  };

  const handleDeleteChapter = (chapterId: string) => {
    if (chapters.length <= 1) return;
    const remainingChs = chapters
      .filter((c) => c.chapter_id !== chapterId)
      .map((c, idx) => ({ ...c, chapter_number: idx + 1 }));
    const nextScenes = scenes.filter((s) => s.chapter_id !== chapterId);
    onUpdateData({
      ...data,
      book_metadata: { ...data.book_metadata, chapters: remainingChs },
      scenes: nextScenes,
      plot_cards: plotCards.filter((c) => c.chapter_id !== chapterId),
    });
    if (selectedChapterId === chapterId) {
      setSelectedChapterId(remainingChs[0].chapter_id);
      setSelectedSceneId(null);
    }
  };

  // Floating Bubble Detection on text selection
  const handleTextareaMouseUp = (sceneId: string, e: React.MouseEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start !== end && end - start > 0) {
      const text = el.value.slice(start, end);
      if (text.trim().length > 0) {
        onFocusFadeChange?.(false);
        const clampedX = Math.max(180, Math.min(window.innerWidth - 180, e.clientX));
        const clampedY = Math.max(76, e.clientY - 56);
        setBubble({ sceneId, start, end, text, x: clampedX, y: clampedY });
        setShowCoWriterMenu(false);
        return;
      }
    }
    setBubble(null);
    setShowCoWriterMenu(false);
  };

  const handleTextareaKeyUp = (sceneId: string, e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!e.shiftKey) return;
    const el = e.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start !== end) {
      const rect = el.getBoundingClientRect();
      setBubble({
        sceneId,
        start,
        end,
        text: el.value.slice(start, end),
        x: Math.max(180, Math.min(window.innerWidth - 180, rect.left + rect.width / 2)),
        y: Math.max(76, rect.top + 28),
      });
    }
  };

  const applyInlineFormat = (kind: 'bold' | 'italic' | 'strike' | 'quote' | 'heading') => {
    if (!bubble) return;
    const scene = scenes.find((s) => s.scene_id === bubble.sceneId);
    if (!scene) return;
    const before = scene.content.slice(0, bubble.start);
    const selected = scene.content.slice(bubble.start, bubble.end);
    const after = scene.content.slice(bubble.end);

    let replacement = selected;
    if (kind === 'bold') replacement = `**${selected}**`;
    if (kind === 'italic') replacement = `*${selected}*`;
    if (kind === 'strike') replacement = `~~${selected}~~`;
    if (kind === 'quote') replacement = `> ${selected}`;
    if (kind === 'heading') replacement = `## ${selected}`;

    const nextContent = `${before}${replacement}${after}`;
    const nextScenes = scenes.map((s) => (s.scene_id === bubble.sceneId ? { ...s, content: nextContent } : s));
    commitSceneUpdate(nextScenes);
    setBubble(null);
  };

  // Gemini Co-Writer API Call
  const runCoWriter = async (
    mode: 'rephrase' | 'show_dont_tell' | 'check_continuity' | 'notes_brainstorm',
    customText?: string,
    targetSceneId?: string,
    start?: number,
    end?: number
  ) => {
    const textToAnalyze = customText ?? bubble?.text ?? '';
    if (!textToAnalyze.trim()) {
      setCoWriterError('Highlight a sentence or add notes first.');
      return;
    }

    const activeScene = targetSceneId ? scenes.find((s) => s.scene_id === targetSceneId) : activeSceneForNotes;
    setCoWriterLoading(true);
    setCoWriterError(null);
    setShowCoWriterMenu(false);

    try {
      const res = await fetch('/api/cowriter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          selectedText: textToAnalyze,
          contextText: activeScene?.content || '',
          characterCards: data.character_cards,
          storyNotes: data.story_notes || '',
          plotCards,
        }),
      });
      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || 'Could not reach the Co-Writer service.');
      }

      setCoWriterResult({
        mode,
        targetSceneId: targetSceneId ?? bubble?.sceneId,
        start: start ?? bubble?.start,
        end: end ?? bubble?.end,
        originalText: textToAnalyze,
        suggestion: resData.suggestion || textToAnalyze,
        notes: resData.notes || '',
        issues: Array.isArray(resData.issues) ? resData.issues : [],
      });
    } catch (err: any) {
      setCoWriterError(err?.message || 'Unable to generate suggestion.');
    } finally {
      setCoWriterLoading(false);
    }
  };

  const handleAcceptReplacement = () => {
    if (!coWriterResult) return;
    if (coWriterResult.mode === 'notes_brainstorm') {
      const nextNotes = `${(data.story_notes || '').trim()}\n\n${coWriterResult.suggestion.trim()}`.trim();
      onUpdateData({ ...data, story_notes: nextNotes });
      setCoWriterResult(null);
      return;
    }

    if (
      coWriterResult.targetSceneId &&
      typeof coWriterResult.start === 'number' &&
      typeof coWriterResult.end === 'number'
    ) {
      const targetScene = scenes.find((s) => s.scene_id === coWriterResult.targetSceneId);
      if (targetScene) {
        // Save pre-replace snapshot so users can always undo the rewrite in one click
        setCoWriterUndoSnapshot({
          sceneId: targetScene.scene_id,
          previousContent: targetScene.content,
          label:
            coWriterResult.mode === 'show_dont_tell'
              ? 'Show, Don’t Tell'
              : coWriterResult.mode === 'check_continuity'
              ? 'Continuity fix'
              : 'Rewrite',
        });
        const before = targetScene.content.slice(0, coWriterResult.start);
        const after = targetScene.content.slice(coWriterResult.end);
        const nextContent = `${before}${coWriterResult.suggestion}${after}`;
        const nextScenes = scenes.map((s) =>
          s.scene_id === targetScene.scene_id ? { ...s, content: nextContent } : s
        );
        commitSceneUpdate(nextScenes);
      }
    }
    setCoWriterResult(null);
    setBubble(null);
  };

  const handleUndoCoWriterReplace = () => {
    if (!coWriterUndoSnapshot) return;
    const nextScenes = scenes.map((s) =>
      s.scene_id === coWriterUndoSnapshot.sceneId
        ? { ...s, content: coWriterUndoSnapshot.previousContent }
        : s
    );
    commitSceneUpdate(nextScenes);
    setCoWriterUndoSnapshot(null);
  };

  const handleAddQuickPlotCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCardTitle.trim() || !activeChapter) return;
    const newCard: PlotCard = {
      card_id: `pc_${Date.now()}`,
      chapter_id: activeChapter.chapter_id,
      scene_id: activeSceneForNotes?.scene_id,
      plotline_id: newCardPlotlineId || plotlines[0]?.plotline_id || 'pl_main',
      title: newCardTitle.trim(),
      summary: newCardSummary.trim(),
      order: scenePlotCards.length,
    };
    onUpdateData({ ...data, plot_cards: [...plotCards, newCard] });
    setNewCardTitle('');
    setNewCardSummary('');
    setAddingPlotCard(false);
  };

  const handleTestVoiceSample = async (voice: string, stylePrompt: string, key: string) => {
    setTestingVoiceId(key);
    try {
      const res = await fetch('/api/speech/segment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: 'The room fell quiet as the clock struck midnight.',
          voice,
          voiceStylePrompt: stylePrompt,
        }),
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || 'Voice preview failed');
      const audio = new Audio(resData.audioDataUri);
      await new Promise<void>((resolve, reject) => {
        audio.onended = () => resolve();
        audio.onerror = () => reject(new Error('Playback error'));
        audio.play().catch(reject);
      });
    } catch (err: any) {
      setCoWriterError(err?.message || 'Voice preview unavailable right now.');
    } finally {
      setTestingVoiceId(null);
    }
  };

  return (
    <div className="relative h-[calc(100vh-6rem)] flex overflow-hidden bg-[var(--canvas-bg)] text-[var(--ink-primary)]">
      {/* LEFT BINDER — auto-fades on typing */}
      <aside
        className={`focus-chrome shrink-0 border-r border-[var(--hairline)] bg-[var(--surface-muted)]/60 flex flex-col ${
          isLeftBinderOpen ? 'w-64' : 'w-0 overflow-hidden border-r-0'
        } ${isFocusFading ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
      >
        <div className="px-4 py-3.5 flex items-center justify-between gap-2 border-b border-[var(--hairline)]">
          {isEditingBookTitle ? (
            <input
              ref={bookTitleInputRef}
              type="text"
              value={bookTitleDraft}
              maxLength={200}
              aria-label="Book title"
              placeholder="Untitled Novel"
              onChange={(e) => setBookTitleDraft(e.target.value)}
              onBlur={commitBookTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitBookTitle();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setIsEditingBookTitle(false);
                }
              }}
              className="min-w-0 flex-1 bg-[var(--surface-bg)] border border-[var(--accent)] rounded px-1.5 py-0.5 text-xs font-semibold text-[var(--ink-primary)] focus:outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={startEditingBookTitle}
              title="Click to rename book"
              aria-label={`Rename book: ${data.book_metadata.title || 'Untitled Novel'}`}
              className="min-w-0 flex-1 text-left text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] truncate py-0.5 rounded transition-colors cursor-text"
            >
              {data.book_metadata.title || 'Untitled Novel'}
            </button>
          )}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleAddChapter}
              className="p-1 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-bg)] transition-colors"
              title="Add chapter"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsLeftBinderOpen(false)}
              className="p-1 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-bg)] transition-colors"
              title="Hide binder"
            >
              <PanelLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Flat Single-Level Binder List */}
        <div className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5">
          {chapters.flatMap((ch) => {
            const chScenes = scenes
              .filter((s) => s.chapter_id === ch.chapter_id)
              .sort((a, b) => a.order - b.order);

            if (chScenes.length <= 1) {
              const isSelected = selectedChapterId === ch.chapter_id && !selectedSceneId;
              const isImplicitSingleSelected =
                selectedChapterId === ch.chapter_id &&
                chScenes[0] &&
                selectedSceneId === chScenes[0].scene_id;
              const isActive = isSelected || isImplicitSingleSelected;

              return [
                <div
                  key={ch.chapter_id}
                  className={`group flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[var(--accent-soft)] text-[var(--ink-primary)] font-semibold'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-bg)]/70 hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedChapterId(ch.chapter_id);
                      setSelectedSceneId(null);
                      setFocusedSceneId(chScenes[0]?.scene_id || null);
                    }}
                    className="flex-1 flex items-center gap-2 min-w-0 text-left"
                  >
                    <FileText
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isActive ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
                      }`}
                    />
                    <span className="truncate">{ch.title}</span>
                  </button>

                  {chapters.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteChapter(ch.chapter_id);
                      }}
                      className="p-0.5 opacity-0 group-hover:opacity-100 text-[var(--ink-muted)] hover:text-rose-500 transition-opacity shrink-0"
                      title="Delete chapter"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>,
              ];
            }

            return chScenes.map((sc, sIdx) => {
              const isSceneActive =
                selectedChapterId === ch.chapter_id &&
                (selectedSceneId === sc.scene_id || (!selectedSceneId && sIdx === 0));

              return (
                <div
                  key={sc.scene_id}
                  className={`group flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                    isSceneActive
                      ? 'bg-[var(--accent-soft)] text-[var(--ink-primary)] font-semibold'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-bg)]/70 hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedChapterId(ch.chapter_id);
                      setSelectedSceneId(sc.scene_id);
                      setFocusedSceneId(sc.scene_id);
                    }}
                    className="flex-1 flex items-center gap-2 min-w-0 text-left"
                    title={`${ch.title} — ${sc.title}`}
                  >
                    <FileText
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSceneActive ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
                      }`}
                    />
                    <span className="truncate flex-1">{sc.title}</span>
                    <span className="text-[10px] font-stats text-[var(--ink-muted)] bg-[var(--surface-bg)]/80 border border-[var(--hairline)] px-1.5 py-0.5 rounded shrink-0">
                      Ch {ch.chapter_number}
                    </span>
                  </button>

                  <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    {sIdx > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveScene(sc.scene_id, ch.chapter_id, -1);
                        }}
                        className="p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                        title="Move up"
                      >
                        <ArrowUp className="w-2.5 h-2.5" />
                      </button>
                    )}
                    {sIdx < chScenes.length - 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveScene(sc.scene_id, ch.chapter_id, 1);
                        }}
                        className="p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                        title="Move down"
                      >
                        <ArrowDown className="w-2.5 h-2.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteScene(sc.scene_id, ch.chapter_id);
                      }}
                      className="p-0.5 text-[var(--ink-muted)] hover:text-rose-500"
                      title="Delete section"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
              );
            });
          })}
        </div>

      </aside>

      {/* CENTER WRITING PAPER */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Floating Panel Reopen Buttons (visible when panels closed & chrome shown) */}
        {!isLeftBinderOpen && (
          <button
            type="button"
            onClick={() => setIsLeftBinderOpen(true)}
            className={`focus-chrome fixed top-[7rem] left-4 z-20 p-2 rounded-lg border border-[var(--hairline)] bg-[var(--surface-bg)]/90 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] shadow-sm ${
              isFocusFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
            title="Show binder"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        )}
        {!isRightPanelOpen && (
          <button
            type="button"
            onClick={() => setIsRightPanelOpen(true)}
            className={`focus-chrome fixed top-[7rem] right-4 z-20 p-2 rounded-lg border border-[var(--hairline)] bg-[var(--surface-bg)]/90 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] shadow-sm ${
              isFocusFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
            title="Show notes panel"
          >
            <PanelRight className="w-4 h-4" />
          </button>
        )}

        {/* Scrollable Sheet of Paper */}
        <div
          ref={paperScrollRef}
          className={`flex-1 overflow-y-auto px-6 sm:px-10 pt-14 ${
            typewriterScroll ? 'pb-[50vh]' : 'pb-32'
          }`}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setBubble(null);
              setShowCoWriterMenu(false);
            }
          }}
        >
          <article className="mx-auto w-full max-w-[680px]">
            {/* Chapter Title when viewing full chapter, or quiet chapter kicker when isolating a scene */}
            {activeChapter && !selectedSceneId && (
              <div className="mb-10 text-center">
                <span className="font-stats text-[11px] text-[var(--ink-muted)] tracking-wider block mb-2">
                  Chapter {activeChapter.chapter_number}
                </span>
                <input
                  type="text"
                  value={activeChapter.title}
                  onChange={(e) => handleChapterTitleChange(activeChapter.chapter_id, e.target.value)}
                  className="w-full bg-transparent text-center font-manuscript text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)] tracking-tight focus:outline-none placeholder:text-[var(--ink-muted)]/50"
                  placeholder="Untitled chapter"
                />
                {activeScopeWords > 0 && (
                  <div
                    className={`focus-chrome mt-3 flex items-center justify-center gap-2 ${
                      isFocusFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={async () => {
                        const text = formatChapterPlainText(visibleScenes);
                        try {
                          await navigator.clipboard.writeText(text);
                          setCopiedChapterFormat('plain');
                          window.setTimeout(() => setCopiedChapterFormat(null), 1800);
                        } catch {
                          // Ignore clipboard errors in restricted frames
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--accent)] text-[10px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
                      title="Copy clean chapter text for AO3 or Wattpad"
                    >
                      {copiedChapterFormat === 'plain' ? (
                        <>
                          <Check className="w-3 h-3 text-[var(--accent)]" />
                          <span>Copied Text</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy Chapter Text</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const html = formatChapterAo3Html(visibleScenes);
                        try {
                          await navigator.clipboard.writeText(html);
                          setCopiedChapterFormat('ao3_html');
                          window.setTimeout(() => setCopiedChapterFormat(null), 1800);
                        } catch {
                          // Ignore clipboard errors in restricted frames
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--accent)] text-[10px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
                      title="Copy clean AO3 HTML (paragraphs, italics, and scene breaks)"
                    >
                      {copiedChapterFormat === 'ao3_html' ? (
                        <>
                          <Check className="w-3 h-3 text-[var(--accent)]" />
                          <span>Copied HTML</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy AO3 HTML</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}

            {activeChapter && selectedSceneId && (
              <div className="mb-6 flex items-center justify-between text-xs text-[var(--ink-muted)]">
                <button
                  type="button"
                  onClick={() => setSelectedSceneId(null)}
                  className="hover:text-[var(--accent)] transition-colors"
                >
                  {activeChapter.title}
                </button>
                <span>Isolated scene</span>
              </div>
            )}

            {/* Continuous Scrollable Scenes with *** Dividers */}
            <div className="space-y-2">
              {visibleScenes.map((scene, idx) => (
                <React.Fragment key={scene.scene_id}>
                  {idx > 0 && (
                    <div
                      aria-hidden="true"
                      className="py-10 text-center font-manuscript text-lg tracking-[0.55em] text-[var(--ink-muted)]/70 select-none"
                    >
                      ***
                    </div>
                  )}

                  <section
                    className={`group/block transition-opacity duration-200 ${
                      dimInactiveParagraphs &&
                      visibleScenes.length > 1 &&
                      focusedSceneId &&
                      focusedSceneId !== scene.scene_id
                        ? 'opacity-40 hover:opacity-80'
                        : 'opacity-100'
                    }`}
                  >
                    {/* Subtle editable scene heading */}
                    <input
                      type="text"
                      value={scene.title}
                      spellCheck={spellcheck}
                      onChange={(e) => handleSceneTitleChange(scene.scene_id, e.target.value)}
                      placeholder="Scene title..."
                      className={`w-full bg-transparent ${manuscriptFontClass} focus:outline-none mb-4 placeholder:text-[var(--ink-muted)]/40 ${
                        selectedSceneId
                          ? 'text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)]'
                          : 'text-sm font-medium text-[var(--ink-muted)] opacity-60 group-hover/block:opacity-100 focus:opacity-100 transition-opacity'
                      }`}
                    />

                    {(() => {
                      const shouldDimParagraphs =
                        dimInactiveParagraphs &&
                        focusedSceneId === scene.scene_id &&
                        scene.content.includes('\n');
                      const caret = Math.min(
                        scene.content.length,
                        activeCaretByScene[scene.scene_id] ?? scene.content.length
                      );
                      const paragraphs = shouldDimParagraphs ? scene.content.split('\n') : [];
                      let cursor = 0;
                      const typographyStyle: React.CSSProperties = {
                        lineHeight: manuscriptLineHeight,
                        fontSize: `${manuscriptFontSizePx}px`,
                      };

                      return (
                        <div className="relative">
                          {shouldDimParagraphs && (
                            <div
                              aria-hidden="true"
                              style={typographyStyle}
                              className={`pointer-events-none select-none w-full min-h-[180px] whitespace-pre-wrap break-words ${manuscriptFontClass}`}
                            >
                              {paragraphs.map((para, pIdx) => {
                                const start = cursor;
                                const end = start + para.length;
                                cursor = end + 1;
                                const isActivePara = caret >= start && caret <= end;
                                return (
                                  <React.Fragment key={pIdx}>
                                    <span
                                      className={`transition-opacity duration-150 text-[var(--ink-primary)] ${
                                        isActivePara ? 'opacity-100' : 'opacity-30'
                                      }`}
                                    >
                                      {para}
                                    </span>
                                    {pIdx < paragraphs.length - 1 ? '\n' : ''}
                                  </React.Fragment>
                                );
                              })}
                            </div>
                          )}

                          <textarea
                            ref={(el) => {
                              textareaRefs.current[scene.scene_id] = el;
                            }}
                            value={scene.content}
                            spellCheck={spellcheck}
                            onChange={(e) => {
                              handleSceneContentChange(scene.scene_id, e.target.value, e.target);
                              centerActiveLineInViewport(e.target);
                            }}
                            onSelect={(e) => {
                              const pos = e.currentTarget.selectionStart ?? 0;
                              setActiveCaretByScene((prev) =>
                                prev[scene.scene_id] === pos ? prev : { ...prev, [scene.scene_id]: pos }
                              );
                            }}
                            onMouseUp={(e) => {
                              handleTextareaMouseUp(scene.scene_id, e);
                              centerActiveLineInViewport(e.currentTarget);
                            }}
                            onKeyDown={(e) => {
                              if (typewriterSound && shouldPlayTypewriterSound(e)) {
                                playTypewriterTok(getTypewriterKeyKind(e.key));
                              }
                            }}
                            onKeyUp={(e) => {
                              if (typewriterSound && shouldPlayTypewriterSound(e)) {
                                playTypewriterRelease(getTypewriterKeyKind(e.key));
                              }
                              handleTextareaKeyUp(scene.scene_id, e);
                              centerActiveLineInViewport(e.currentTarget);
                            }}
                            onFocus={(e) => {
                              setFocusedSceneId(scene.scene_id);
                              setActiveCaretByScene((prev) => ({
                                ...prev,
                                [scene.scene_id]: e.currentTarget.selectionStart ?? 0,
                              }));
                            }}
                            placeholder="Begin writing here. Select any text to format or ask the Co-Writer…"
                            style={typographyStyle}
                            className={`w-full min-h-[180px] bg-transparent border-0 p-0 ${manuscriptFontClass} placeholder:text-[var(--ink-muted)]/45 focus:outline-none resize-none overflow-hidden selection:bg-[var(--accent-soft)] selection:text-[var(--ink-primary)] ${
                              shouldDimParagraphs
                                ? 'absolute inset-0 h-full text-transparent caret-[var(--ink-primary)]'
                                : 'text-[var(--ink-primary)]'
                            }`}
                          />
                        </div>
                      );
                    })()}
                  </section>
                </React.Fragment>
              ))}
            </div>

            {/* Quiet Empty-State Momentum: Starter Prompts & Casual Session Goal */}
            {activeScopeWords === 0 && !emptyPromptsDismissed && visibleScenes[0] && (
              <div
                className={`focus-chrome mt-6 rounded-xl border border-[var(--hairline)] bg-[var(--surface-muted)]/45 p-4 space-y-3 ${
                  isFocusFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[var(--ink-secondary)]">
                    Need a nudge to start?
                  </span>
                  <button
                    type="button"
                    onClick={() => setEmptyPromptsDismissed(true)}
                    aria-label="Dismiss starter prompts"
                    className="p-0.5 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    {
                      label: 'Start with sensory detail',
                      line: 'The first thing they noticed was the quiet—not the peaceful kind, but the kind that held its breath.',
                    },
                    {
                      label: 'Open on dialogue',
                      line: '"You weren\'t supposed to find that before midnight."',
                    },
                    {
                      label: 'Drop into action',
                      line: 'Three steps past the threshold, the door clicked shut behind them.',
                    },
                    {
                      label: 'A quiet shift',
                      line: 'It had taken seven years of careful distance to arrive at this exact table.',
                    },
                  ].map((prompt) => (
                    <button
                      key={prompt.label}
                      type="button"
                      onClick={() => {
                        const target = visibleScenes[0];
                        handleSceneContentChange(
                          target.scene_id,
                          `${prompt.line} `,
                          textareaRefs.current[target.scene_id] || undefined
                        );
                        textareaRefs.current[target.scene_id]?.focus();
                      }}
                      className="px-2.5 py-1 rounded-md border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--accent)] text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
                    >
                      {prompt.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--hairline)]/70 text-[11px]">
                  <span className="text-[var(--ink-muted)]">Casual session:</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSessionGoal({ kind: 'words', target: 250, startWords: totalWords })
                    }
                    className={`px-2 py-0.5 rounded-md border transition-colors ${
                      sessionGoal?.kind === 'words'
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-contrast)] font-medium'
                        : 'border-[var(--hairline)] bg-[var(--canvas-bg)] text-[var(--ink-secondary)] hover:border-[var(--accent)]'
                    }`}
                  >
                    250 words
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSessionGoal({ kind: 'timer', endsAt: Date.now() + 10 * 60 * 1000 })
                    }
                    className={`px-2 py-0.5 rounded-md border transition-colors ${
                      sessionGoal?.kind === 'timer'
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-contrast)] font-medium'
                        : 'border-[var(--hairline)] bg-[var(--canvas-bg)] text-[var(--ink-secondary)] hover:border-[var(--accent)]'
                    }`}
                  >
                    10 min sprint
                  </button>
                  {sessionGoal && (
                    <button
                      type="button"
                      onClick={() => setSessionGoal(null)}
                      className="text-[10px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] ml-auto"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Quiet Add Scene Trigger below the chapter */}
            {activeChapter && !selectedSceneId && (
              <div
                className={`focus-chrome mt-16 pt-8 border-t border-[var(--hairline)]/60 flex justify-center ${
                  isFocusFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleAddScene(activeChapter.chapter_id)}
                  className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--accent)] flex items-center gap-1.5 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add another scene to {activeChapter.title}
                </button>
              </div>
            )}
          </article>
        </div>

        {/* BOTTOM WORD-COUNT & GOALS BAR — auto-fades on typing, wrap-safe on narrow viewports */}
        <footer
          className={`focus-chrome min-h-11 py-1.5 px-4 sm:px-6 border-t border-[var(--hairline)] bg-[var(--canvas-bg)]/95 backdrop-blur-sm flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 shrink-0 ${
            isFocusFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <div className="flex items-center gap-2 sm:gap-3 text-xs text-[var(--ink-muted)] font-stats min-w-0">
            {saveStatus === 'error' ? (
              <button
                type="button"
                onClick={onExportBackup}
                title={saveErrorMessage || 'Storage write failed. Click to export a JSON backup.'}
                className="inline-flex items-center gap-1 font-ui font-medium text-amber-700 dark:text-amber-400 hover:underline shrink-0"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Save failed</span>
              </button>
            ) : saveStatus === 'saving' ? (
              <span className="text-[var(--ink-secondary)] font-ui font-medium shrink-0">
                Saving...
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-ui shrink-0">
                <span className="text-[var(--ink-secondary)] font-medium">
                  {saveStatus === 'unverified'
                    ? 'Saved locally'
                    : isCloudSynced
                    ? autosaveInterval === 'manual'
                      ? 'Saved locally (manual sync)'
                      : 'Saved to cloud'
                    : 'Saved'}
                </span>
                {lastSavedAt && (
                  <span className="font-stats text-[11px] text-[var(--ink-muted)] hidden sm:inline">
                    · {new Date(lastSavedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                  </span>
                )}
              </span>
            )}
            <span aria-hidden="true" className="shrink-0">·</span>
            <span className="truncate">{activeScopeWords.toLocaleString()} words</span>
            <span aria-hidden="true" className="hidden md:inline shrink-0">·</span>
            <span className="hidden md:inline whitespace-nowrap">{readMinutes} min read</span>
            {sessionGoal && (
              <>
                <span aria-hidden="true" className="shrink-0">·</span>
                <button
                  type="button"
                  onClick={() => setSessionGoal(null)}
                  title="Click to clear session goal"
                  className="text-[var(--accent)] font-medium whitespace-nowrap hover:underline"
                >
                  {sessionGoal.kind === 'words'
                    ? `${Math.max(0, totalWords - sessionGoal.startWords)} / ${sessionGoal.target} session`
                    : timerRemainingSec > 0
                    ? `${Math.floor(timerRemainingSec / 60)}:${String(timerRemainingSec % 60).padStart(2, '0')} sprint`
                    : 'Sprint done'}
                </button>
              </>
            )}
          </div>

          {/* Clickable Goals Progress Bar (Bottom Right) */}
          {showWordGoalCounter && (
            <button
              type="button"
              onClick={() => setShowGoalsModal(true)}
              className="flex items-center gap-2 sm:gap-3 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors group shrink-0 max-w-full"
              title="Open Goals & Stats"
            >
              <span className="font-stats hidden lg:inline text-[var(--ink-muted)] whitespace-nowrap">
                {totalWords.toLocaleString()} total
              </span>
              <span className="font-stats text-[var(--ink-primary)] font-medium whitespace-nowrap">
                {goalStats.isDayOffToday || goalStats.target <= 0
                  ? `${goalStats.wordsToday.toLocaleString()} today`
                  : `${goalStats.wordsToday.toLocaleString()} / ${goalStats.target.toLocaleString()} today`}
              </span>
              {goalStats.target > 0 && (
                <div className="w-20 sm:w-28 h-1.5 rounded-full bg-[var(--surface-muted)] border border-[var(--hairline)] overflow-hidden shrink-0">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                    style={{ width: `${dailyPct}%` }}
                  />
                </div>
              )}
            </button>
          )}
        </footer>
      </div>

      {/* RIGHT PANEL: Scene Notes / Story Notes / Voices — auto-fades on typing */}
      <aside
        className={`focus-chrome shrink-0 border-l border-[var(--hairline)] bg-[var(--surface-muted)]/50 flex flex-col ${
          isRightPanelOpen ? 'w-80' : 'w-0 overflow-hidden border-l-0'
        } ${isFocusFading ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
      >
        <div className="px-4 py-3 border-b border-[var(--hairline)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-xs font-medium">
            <button
              type="button"
              onClick={() => setRightTab('scene_notes')}
              className={`pb-1 transition-colors whitespace-nowrap ${
                rightTab === 'scene_notes'
                  ? 'text-[var(--ink-primary)] font-semibold border-b border-[var(--accent)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Scene Notes
            </button>
            <button
              type="button"
              onClick={() => setRightTab('story_notes')}
              className={`pb-1 transition-colors whitespace-nowrap ${
                rightTab === 'story_notes'
                  ? 'text-[var(--ink-primary)] font-semibold border-b border-[var(--accent)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Story Notes
            </button>
            <button
              type="button"
              onClick={() => setRightTab('voices')}
              className={`pb-1 transition-colors whitespace-nowrap ${
                rightTab === 'voices'
                  ? 'text-[var(--ink-primary)] font-semibold border-b border-[var(--accent)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Voices
            </button>
          </div>
          <button
            type="button"
            onClick={() => setIsRightPanelOpen(false)}
            className="p-1 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            title="Hide panel"
          >
            <PanelRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* SCENE NOTES TAB — Live preview of Plot Cards */}
          {rightTab === 'scene_notes' && (
            <>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                    Plot cards
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAddingPlotCard(!addingPlotCard)}
                      className="text-xs font-medium text-[var(--accent)] hover:underline flex items-center gap-0.5"
                    >
                      <Plus className="w-3 h-3" />
                      Add
                    </button>
                    {onNavigateToPlotGrid && (
                      <button
                        type="button"
                        onClick={onNavigateToPlotGrid}
                        className="text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      >
                        Grid
                      </button>
                    )}
                  </div>
                </div>

                {addingPlotCard && (
                  <form
                    onSubmit={handleAddQuickPlotCard}
                    className="rounded-xl bg-[var(--surface-bg)] border border-[var(--hairline)] p-3 space-y-2 shadow-sm"
                  >
                    <input
                      type="text"
                      autoFocus
                      placeholder="Card title"
                      value={newCardTitle}
                      onChange={(e) => setNewCardTitle(e.target.value)}
                      className="w-full text-xs font-semibold bg-transparent text-[var(--ink-primary)] focus:outline-none border-b border-[var(--hairline)] pb-1"
                    />
                    <textarea
                      rows={2}
                      placeholder="Short beat summary…"
                      value={newCardSummary}
                      onChange={(e) => setNewCardSummary(e.target.value)}
                      className="w-full text-xs bg-transparent text-[var(--ink-secondary)] focus:outline-none resize-none"
                    />
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <select
                        value={newCardPlotlineId}
                        onChange={(e) => setNewCardPlotlineId(e.target.value)}
                        className="text-[11px] bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-md px-1.5 py-1 text-[var(--ink-primary)]"
                      >
                        {plotlines.map((p) => (
                          <option key={p.plotline_id} value={p.plotline_id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        className="px-2.5 py-1 rounded-md bg-[var(--accent)] text-[var(--accent-contrast)] text-[11px] font-medium"
                      >
                        Pin
                      </button>
                    </div>
                  </form>
                )}

                {scenePlotCards.length === 0 ? (
                  <p className="text-xs text-[var(--ink-muted)] py-3">
                    No plot cards pinned to this {selectedSceneId ? 'scene' : 'chapter'} yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {scenePlotCards.map((card) => {
                      const pl = plotlines.find((p) => p.plotline_id === card.plotline_id);
                      return (
                        <div
                          key={card.card_id}
                          onClick={() => onNavigateToPlotGrid?.()}
                          className="rounded-xl bg-white dark:bg-[#232327] shadow-[0_2px_8px_rgba(0,0,0,0.06)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.3)] p-3 cursor-pointer hover:shadow-md transition-shadow"
                          style={{ borderTop: `3px solid ${pl?.color || '#2E6B62'}` }}
                        >
                          <div className="text-[10px] font-medium text-[var(--ink-muted)] mb-0.5">
                            {pl?.name || 'Plotline'}
                          </div>
                          <h4 className="text-xs font-bold text-[#222222] dark:text-[#E4E4E7]">
                            {card.title}
                          </h4>
                          {card.summary && (
                            <p className="text-xs text-[#59554E] dark:text-[#A1A1AA] line-clamp-3 mt-1 leading-relaxed">
                              {card.summary}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {activeSceneForNotes && (
                <div className="pt-4 border-t border-[var(--hairline)] space-y-2">
                  <label className="text-xs font-semibold text-[var(--ink-secondary)] block">
                    Scratchpad — {activeSceneForNotes.title}
                  </label>
                  <textarea
                    rows={6}
                    value={activeSceneForNotes.notes || ''}
                    onChange={(e) => handleSceneNotesChange(activeSceneForNotes.scene_id, e.target.value)}
                    placeholder="Jot down sensory cues, pacing goals, or scene reminders…"
                    className="w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface-bg)] p-3 text-xs text-[var(--ink-primary)] leading-relaxed focus:outline-none focus:border-[var(--accent)] resize-none"
                  />
                </div>
              )}
            </>
          )}

          {/* STORY NOTES TAB — compact Publishing preview + Gemini Sparkle Co-Writer */}
          {rightTab === 'story_notes' && (
            <div className="space-y-3 h-full flex flex-col">
              {/* Compact AO3 / Wattpad Metadata Preview */}
              <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-bg)] p-3 space-y-2 shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                      Publishing
                    </span>
                    <span className="text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)] font-medium">
                      {data.book_metadata.publishing_style === 'ao3'
                        ? 'AO3'
                        : data.book_metadata.publishing_style === 'wattpad'
                        ? 'Wattpad'
                        : 'AO3 / Wattpad'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        const text = formatProgressCard(data, totalWords);
                        try {
                          await navigator.clipboard.writeText(text);
                          setCopiedProgressCard(true);
                          window.setTimeout(() => setCopiedProgressCard(false), 1800);
                        } catch {
                          // Ignore clipboard failures in restricted iframes
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--accent)] text-[10px] font-medium text-[var(--ink-primary)] transition-colors"
                      title="Copy Progress Card"
                    >
                      {copiedProgressCard ? (
                        <>
                          <Check className="w-3 h-3 text-[var(--accent)]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <span>Card</span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const text = formatExportSummaryBlock(data, totalWords);
                        try {
                          await navigator.clipboard.writeText(text);
                          setCopiedSummaryBlock(true);
                          window.setTimeout(() => setCopiedSummaryBlock(false), 1800);
                        } catch {
                          // Ignore clipboard failures in restricted iframes
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--accent)] text-[10px] font-medium text-[var(--ink-primary)] transition-colors"
                      title="Copy AO3 / Summary Block"
                    >
                      {copiedSummaryBlock ? (
                        <>
                          <Check className="w-3 h-3 text-[var(--accent)]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-[var(--ink-muted)]" />
                          <span>Summary</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                  <span className="px-1.5 py-0.5 rounded bg-[var(--surface-muted)] text-[var(--ink-secondary)] font-medium">
                    {data.book_metadata.rating || 'Not Rated'}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[var(--surface-muted)] text-[var(--ink-secondary)] font-medium">
                    {data.book_metadata.status || 'Draft'}
                  </span>
                  <span className="font-stats text-[var(--ink-muted)] ml-auto">
                    {totalWords.toLocaleString()} w
                  </span>
                </div>

                {data.book_metadata.fandom && (
                  <p className="text-[11px] text-[var(--ink-secondary)] truncate">
                    <span className="text-[var(--ink-muted)]">Fandom: </span>
                    {data.book_metadata.fandom}
                  </p>
                )}

                {data.book_metadata.tags && data.book_metadata.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {data.book_metadata.tags.slice(0, 5).map((tag) => (
                      <span
                        key={tag}
                        className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-medium"
                      >
                        {tag}
                      </span>
                    ))}
                    {data.book_metadata.tags.length > 5 && (
                      <span className="px-1 py-0.5 text-[10px] text-[var(--ink-muted)] font-stats">
                        +{data.book_metadata.tags.length - 5}
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="text-[10px] text-[var(--ink-muted)]">
                    Add tags &amp; pairings in Library → Book Info.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                  Story notes &amp; lore
                </span>
                <button
                  type="button"
                  onClick={() =>
                    runCoWriter('notes_brainstorm', data.story_notes || activeChapter?.title || 'Story outline')
                  }
                  disabled={coWriterLoading}
                  className="p-1.5 rounded-lg text-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors flex items-center gap-1 text-[11px] font-medium"
                  title="Ask Gemini Co-Writer to expand these notes"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Expand</span>
                </button>
              </div>
              <textarea
                rows={10}
                value={data.story_notes || ''}
                onChange={(e) => onUpdateData({ ...data, story_notes: e.target.value })}
                placeholder="Themes, world rules, timelines, and research notes…"
                className="w-full flex-1 rounded-xl border border-[var(--hairline)] bg-[var(--surface-bg)] p-3 text-xs text-[var(--ink-primary)] leading-relaxed focus:outline-none focus:border-[var(--accent)] resize-none"
              />
              <button
                type="button"
                onClick={() =>
                  runCoWriter(
                    'check_continuity',
                    activeSceneForNotes?.content.slice(0, 1200) || data.story_notes || ''
                  )
                }
                disabled={coWriterLoading}
                className="w-full py-2 rounded-lg border border-[var(--hairline)] bg-[var(--surface-bg)] hover:border-[var(--accent)] text-xs font-medium text-[var(--ink-primary)] flex items-center justify-center gap-1.5 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                Check continuity against notes
              </button>
            </div>
          )}

          {/* VOICES TAB — Preserves TTS & Auto-Voice Director */}
          {rightTab === 'voices' && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setShowAutoVoiceModal(true)}
                className="w-full py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Wand2 className="w-3.5 h-3.5" />
                Auto-Voice Director
              </button>

              <div className="space-y-2.5">
                <div className="rounded-xl bg-[var(--surface-bg)] border border-[var(--hairline)] p-3 space-y-2">
                  <div>
                    <div className="text-xs font-semibold text-[var(--ink-primary)]">
                      {data.narrator_card.identity.name}
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      {data.narrator_card.audio_config.base_va_id} · Narrator
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={data.narrator_card.audio_config.base_va_id}
                      onChange={(e) =>
                        onUpdateData({
                          ...data,
                          narrator_card: {
                            ...data.narrator_card,
                            audio_config: { ...data.narrator_card.audio_config, base_va_id: e.target.value },
                          },
                        })
                      }
                      className="flex-1 min-w-0 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] px-2 py-1.5 text-xs text-[var(--ink-primary)]"
                    >
                      {PREBUILT_VOICES.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} ({v.gender})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={testingVoiceId === 'narrator'}
                      onClick={() =>
                        handleTestVoiceSample(
                          data.narrator_card.audio_config.base_va_id,
                          data.narrator_card.audio_config.voice_style_prompt,
                          'narrator'
                        )
                      }
                      className="p-1.5 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--accent)] text-[var(--ink-secondary)] shrink-0"
                      title="Preview narrator voice"
                      aria-label="Preview narrator voice"
                    >
                      {testingVoiceId === 'narrator' ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Per-chapter Voices Separation */}
                {(() => {
                  const chMap = data.chapter_characters || {};
                  const chIds = activeChapter ? chMap[activeChapter.chapter_id] || [] : [];
                  const chapterChars = activeChapter
                    ? data.character_cards.filter((c) => chIds.includes(c.character_id))
                    : data.character_cards;
                  const unlinked = activeChapter
                    ? data.character_cards.filter((c) => !chIds.includes(c.character_id))
                    : [];
                  const displayed = voicesScope === 'chapter' && activeChapter ? chapterChars : data.character_cards;

                  return (
                    <div className="space-y-2.5 pt-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[var(--ink-secondary)] truncate">
                          {activeChapter && voicesScope === 'chapter'
                            ? `Ch. ${activeChapter.chapter_number} cast (${chapterChars.length})`
                            : `All cast (${data.character_cards.length})`}
                        </span>
                        <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-[var(--canvas-bg)] border border-[var(--hairline)] text-[10px] shrink-0">
                          <button
                            type="button"
                            onClick={() => setVoicesScope('chapter')}
                            className={`px-1.5 py-0.5 rounded transition-colors ${
                              voicesScope === 'chapter'
                                ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            Ch.
                          </button>
                          <button
                            type="button"
                            onClick={() => setVoicesScope('all')}
                            className={`px-1.5 py-0.5 rounded transition-colors ${
                              voicesScope === 'all'
                                ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            All
                          </button>
                        </div>
                      </div>

                      {activeChapter && voicesScope === 'chapter' && unlinked.length > 0 && (
                        <select
                          value=""
                          onChange={(e) => {
                            const cid = e.target.value;
                            if (!cid) return;
                            onUpdateData({
                              ...data,
                              chapter_characters: {
                                ...chMap,
                                [activeChapter.chapter_id]: [...chIds, cid],
                              },
                            });
                          }}
                          className="w-full rounded-lg border border-dashed border-[var(--hairline)] bg-[var(--canvas-bg)] px-2 py-1 text-[11px] text-[var(--ink-secondary)] focus:outline-none focus:border-[var(--accent)]"
                          aria-label="Link character to this chapter"
                        >
                          <option value="">+ Link character to Ch. {activeChapter.chapter_number}…</option>
                          {unlinked.map((c) => (
                            <option key={c.character_id} value={c.character_id}>
                              {c.identity.name}
                            </option>
                          ))}
                        </select>
                      )}

                      {displayed.length === 0 ? (
                        <p className="text-[11px] text-[var(--ink-muted)] py-2">
                          No characters linked to this chapter yet.
                        </p>
                      ) : (
                        displayed.map((char) => (
                          <div
                            key={char.character_id}
                            className="rounded-xl bg-[var(--surface-bg)] border border-[var(--hairline)] p-3 space-y-2"
                            style={{ borderTop: `3px solid ${char.identity.highlight_color}` }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                                  {char.identity.name}
                                </div>
                                <div className="text-[11px] text-[var(--ink-muted)] truncate">
                                  {char.identity.role}
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={testingVoiceId === char.character_id}
                                onClick={() =>
                                  handleTestVoiceSample(
                                    char.audio_config.base_va_id,
                                    char.audio_config.voice_style_prompt,
                                    char.character_id
                                  )
                                }
                                className="p-1.5 rounded-lg border border-[var(--hairline)] hover:border-[var(--accent)] text-[var(--ink-secondary)] shrink-0"
                                title="Test character voice"
                              >
                                {testingVoiceId === char.character_id ? (
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Volume2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                            <p className="text-[11px] text-[var(--ink-muted)] line-clamp-2">
                              {char.world_building_notes}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Saved Audio Clips inside Manuscript Voice Inspector */}
              <div className="pt-4 border-t border-[var(--hairline)] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                    Saved audio clips
                  </span>
                  <span className="text-[11px] font-stats text-[var(--ink-muted)]">
                    {audioHistory.length}
                  </span>
                </div>

                {audioHistory.length === 0 ? (
                  <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                    Audio generated while reading or testing voices will appear here.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
                    {audioHistory.map((clip) => (
                      <div
                        key={clip.id}
                        className="rounded-xl bg-[var(--surface-bg)] border border-[var(--hairline)] p-2.5 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-[var(--ink-primary)] truncate">
                              {clip.title}
                            </div>
                            <div className="text-[10px] text-[var(--ink-muted)] truncate">
                              {clip.voicesUsed.join(', ')} · {clip.timestamp}
                            </div>
                          </div>
                          {onDeleteAudioClip && (
                            <button
                              type="button"
                              onClick={() => onDeleteAudioClip(clip.id)}
                              className="p-1 rounded-md text-[var(--ink-muted)] hover:text-rose-500 transition-colors shrink-0"
                              title="Delete clip"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <audio controls src={clip.audioUrl} className="w-full h-7" preload="none" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* FLOATING BUBBLE TOOLBAR (Appears only when text is highlighted) */}
      <AnimatePresence>
        {bubble && !coWriterResult && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.96 }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            style={{ left: bubble.x, top: bubble.y }}
            className="fixed z-40 -translate-x-1/2 flex flex-col items-center"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-0.5 px-1.5 py-1 rounded-xl bg-[#222222] dark:bg-[#2C2C32] text-[#FAF9F6] shadow-xl border border-white/10">
              <button
                type="button"
                onClick={() => applyInlineFormat('bold')}
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                title="Bold"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyInlineFormat('italic')}
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                title="Italic"
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyInlineFormat('strike')}
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                title="Strikethrough"
              >
                <Strikethrough className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyInlineFormat('heading')}
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                title="Heading"
              >
                <Heading2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyInlineFormat('quote')}
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                title="Block quote"
              >
                <Quote className="w-3.5 h-3.5" />
              </button>

              <span className="w-px h-4 bg-white/20 mx-1" aria-hidden="true" />

              <button
                type="button"
                onClick={() => setShowCoWriterMenu(!showCoWriterMenu)}
                className={`px-2 py-1.5 rounded-lg transition-colors flex items-center gap-1 text-xs font-medium ${
                  showCoWriterMenu ? 'bg-[var(--accent)] text-[var(--accent-contrast)]' : 'hover:bg-white/10 text-[#9BE0D5]'
                }`}
                title="Gemini Co-Writer"
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>
            </div>

            {showCoWriterMenu && (
              <div className="mt-1.5 w-52 rounded-xl bg-[var(--surface-bg)] border border-[var(--hairline)] shadow-xl p-1.5 text-left text-xs text-[var(--ink-primary)] space-y-0.5">
                <button
                  type="button"
                  onClick={() => runCoWriter('rephrase')}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-muted)] transition-colors"
                >
                  Rephrase
                </button>
                <button
                  type="button"
                  onClick={() => runCoWriter('show_dont_tell')}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-muted)] transition-colors"
                >
                  Show, Don’t Tell
                </button>
                <button
                  type="button"
                  onClick={() => runCoWriter('check_continuity')}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-muted)] transition-colors"
                >
                  Check Continuity
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* GEMINI CO-WRITER LOADING / ERROR / SUGGESTION POPOVER */}
      <AnimatePresence>
        {(coWriterLoading || coWriterError || coWriterResult) && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-16 right-6 z-50 w-[min(420px,calc(100vw-3rem))] rounded-2xl bg-[var(--surface-bg)] border border-[var(--hairline)] shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-[var(--hairline)] flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--ink-primary)] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                {coWriterLoading
                  ? 'Co-Writer is thinking…'
                  : coWriterResult?.mode === 'show_dont_tell'
                  ? 'Show, Don’t Tell'
                  : coWriterResult?.mode === 'check_continuity'
                  ? 'Continuity Check'
                  : coWriterResult?.mode === 'notes_brainstorm'
                  ? 'Notes Expansion'
                  : 'Rephrase Suggestion'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setCoWriterResult(null);
                  setCoWriterError(null);
                }}
                className="p-1 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                aria-label="Close suggestion popover"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 max-h-[55vh] overflow-y-auto">
              {coWriterLoading && (
                <div className="flex items-center gap-2.5 text-xs text-[var(--ink-muted)] py-4">
                  <RefreshCw className="w-4 h-4 animate-spin text-[var(--accent)]" />
                  <span>Reading your passage against character notes…</span>
                </div>
              )}

              {coWriterError && (
                <div className="flex items-start gap-2 text-xs text-rose-600 dark:text-rose-400">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{coWriterError}</span>
                </div>
              )}

              {coWriterResult && (
                <>
                  {coWriterResult.notes && (
                    <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                      {coWriterResult.notes}
                    </p>
                  )}

                  {coWriterResult.issues.length > 0 && (
                    <ul className="space-y-1.5 text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-xl p-3">
                      {coWriterResult.issues.map((issue, i) => (
                        <li key={i} className="leading-relaxed">
                          • {issue}
                        </li>
                      ))}
                    </ul>
                  )}

                  {coWriterResult.mode !== 'notes_brainstorm' ? (
                    <div className="space-y-2">
                      <div className="rounded-xl bg-rose-500/[0.06] border border-rose-500/20 p-3 space-y-1">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-rose-700 dark:text-rose-400 block">
                          Original
                        </span>
                        <div className="font-manuscript text-xs text-[var(--ink-secondary)] leading-relaxed whitespace-pre-wrap line-clamp-5">
                          {coWriterResult.originalText}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[var(--accent-soft)]/50 border border-[var(--accent)]/30 p-3 space-y-1">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--accent)] block">
                          Suggested Rewrite
                        </span>
                        <div className="font-manuscript text-sm text-[var(--ink-primary)] leading-relaxed whitespace-pre-wrap">
                          {coWriterResult.suggestion}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-[var(--canvas-bg)] border border-[var(--hairline)] p-3.5 font-manuscript text-sm text-[var(--ink-primary)] leading-relaxed whitespace-pre-wrap">
                      {coWriterResult.suggestion}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(coWriterResult.suggestion);
                        setCopiedSuggestion(true);
                        setTimeout(() => setCopiedSuggestion(false), 1500);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[var(--hairline)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] flex items-center gap-1"
                    >
                      {copiedSuggestion ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedSuggestion ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCoWriterResult(null)}
                      className="px-3 py-1.5 rounded-lg border border-[var(--hairline)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    >
                      {coWriterResult.mode === 'notes_brainstorm' ? 'Dismiss' : 'Keep Original'}
                    </button>
                    <button
                      type="button"
                      onClick={handleAcceptReplacement}
                      className="px-3.5 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] text-xs font-semibold"
                    >
                      {coWriterResult.mode === 'notes_brainstorm' ? 'Append to notes' : 'Apply Rewrite'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pre-replace Co-Writer Undo Toast */}
      <AnimatePresence>
        {coWriterUndoSnapshot && !coWriterResult && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#222222] dark:bg-[#2C2C32] text-[#FAF9F6] shadow-xl border border-white/10 text-xs flex items-center gap-3"
          >
            <span>{coWriterUndoSnapshot.label} applied</span>
            <button
              type="button"
              onClick={handleUndoCoWriterReplace}
              className="inline-flex items-center gap-1 font-semibold text-[#9BE0D5] hover:underline"
            >
              <RotateCcw className="w-3 h-3" />
              Undo
            </button>
            <button
              type="button"
              onClick={() => setCoWriterUndoSnapshot(null)}
              aria-label="Dismiss undo notice"
              className="p-0.5 rounded hover:bg-white/10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Goals & Stats Modal */}
      <GoalsStatsModal
        isOpen={showGoalsModal}
        onClose={() => setShowGoalsModal(false)}
        goals={goals}
        totalWords={totalWords}
        onUpdateGoals={(nextGoals) => onUpdateData({ ...data, writing_goals: nextGoals })}
      />

      {/* Auto Voice Director Modal */}
      <AutoVoiceDirectorModal
        isOpen={showAutoVoiceModal}
        onClose={() => setShowAutoVoiceModal(false)}
        data={data}
        sampleText={visibleScenes.map((s) => s.content).join('\n\n')}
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
