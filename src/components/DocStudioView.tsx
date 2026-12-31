import React, { useState, useEffect, useRef } from 'react';
import { BookStudioData, ScriptSegment, CharacterCard, AudioSynthesisResult, GrammarlySuggestion } from '../types';
import { PREBUILT_VOICES } from '../data/sampleBooks';
import { AudioLibrary } from './AudioLibrary';
import {
  Wand2,
  Volume2,
  Play,
  Pause,
  RefreshCw,
  Sparkles,
  Check,
  AlertCircle,
  Eye,
  CheckCircle2,
  X,
  Sliders,
  FileText,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Users,
  Lock,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Edit3,
  Highlighter,
  Music,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Radio,
  Zap,
  VolumeX,
  Headphones,
  PlayCircle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export interface DocStudioViewProps {
  data: BookStudioData;
  initialMode?: 'doc' | '3d_page_curl' | 'scroll';
  onUpdateData: (newData: BookStudioData) => void;
  onAudioGenerated: (result: AudioSynthesisResult) => void;
  onNavigateHome?: () => void;
  audioHistory?: AudioSynthesisResult[];
  onDeleteAudioClip?: (id: string) => void;
  onClearAudioLibrary?: () => void;
}

export interface TextPart {
  type: 'voice_line' | 'narrator_line';
  text: string;
  quotedText: string;
}

export function parseSegmentToParts(
  rawText: string,
  segmentType: 'dialogue' | 'narration' | 'sound_effect'
): TextPart[] {
  const text = rawText ? rawText : '';
  if (!text.trim()) return [];

  // Match double quotes (standard and smart quotes)
  const doubleQuoteRegex = /([“"″][^”"″]+[”"″])/g;
  const doubleQuoteMatches = text.match(doubleQuoteRegex);

  if (doubleQuoteMatches && doubleQuoteMatches.length > 0) {
    const rawTokens = text.split(doubleQuoteRegex);
    const parts: TextPart[] = [];

    for (let i = 0; i < rawTokens.length; i++) {
      const token = rawTokens[i];
      if (!token) continue;

      const isQuoted = /^["“″].+["”″]$/s.test(token.trim());
      if (isQuoted) {
        const clean = token.trim().replace(/^["“″]|["”″]$/g, '').trim();
        if (clean) {
          parts.push({
            type: 'voice_line',
            text: clean,
            quotedText: `"${clean}"`,
          });
        }
      } else {
        let narratorStr = token;
        if (parts.length > 0 && !narratorStr.startsWith(' ')) {
          narratorStr = ' ' + narratorStr;
        }
        if (i < rawTokens.length - 1 && !narratorStr.endsWith(' ')) {
          narratorStr = narratorStr + ' ';
        }

        if (token.trim()) {
          parts.push({
            type: 'narrator_line',
            text: token.trim(),
            quotedText: narratorStr,
          });
        }
      }
    }
    return parts;
  }

  // Fallback to single quotes if double quotes aren't present
  const singleQuoteRegex = /(['’][^'’]+['’])/g;
  const singleQuoteMatches = text.match(singleQuoteRegex);

  if (singleQuoteMatches && singleQuoteMatches.length > 0) {
    const rawTokens = text.split(singleQuoteRegex);
    const parts: TextPart[] = [];

    for (let i = 0; i < rawTokens.length; i++) {
      const token = rawTokens[i];
      if (!token) continue;

      const isQuoted = /^['’].+['’]$/s.test(token.trim());
      if (isQuoted) {
        const clean = token.trim().replace(/^['’]|['’]$/g, '').trim();
        if (clean) {
          parts.push({
            type: 'voice_line',
            text: clean,
            quotedText: `"${clean}"`,
          });
        }
      } else {
        let narratorStr = token;
        if (parts.length > 0 && !narratorStr.startsWith(' ')) {
          narratorStr = ' ' + narratorStr;
        }
        if (i < rawTokens.length - 1 && !narratorStr.endsWith(' ')) {
          narratorStr = narratorStr + ' ';
        }

        if (token.trim()) {
          parts.push({
            type: 'narrator_line',
            text: token.trim(),
            quotedText: narratorStr,
          });
        }
      }
    }
    return parts;
  }

  // Fallback when no quotes exist in text
  if (segmentType === 'dialogue') {
    const clean = text.trim().replace(/^["“″]|["”″]$/g, '').trim();
    return [
      {
        type: 'voice_line',
        text: clean,
        quotedText: `"${clean}"`,
      },
    ];
  } else {
    return [
      {
        type: 'narrator_line',
        text: text.trim(),
        quotedText: text,
      },
    ];
  }
}

const DEFAULT_SUGGESTIONS: GrammarlySuggestion[] = [
  {
    id: 'sug_1',
    type: 'voice_prompt',
    severity: 'high',
    title: 'Emotional Voice Style Prompt',
    description:
      'Line 2 ("Did you hear that sound coming from behind the grain silo?") contains intense fear. Add a panicked, breathless voice style prompt.',
    segment_id: 2,
    original_text: 'Speaks fast and energetic, slightly higher pitch',
    suggested_voice_prompt: 'Whispered, trembling with anxiety, fast nervous pace',
    suggested_character_id: 'char_01',
  },
  {
    id: 'sug_2',
    type: 'pacing',
    severity: 'medium',
    title: 'TTS Pacing Optimization',
    description:
      'Line 4 contains a long compound sentence that may sound rushed in audio synthesis. Split into two punchier clauses.',
    segment_id: 4,
    original_text:
      'Suddenly, a brilliant azure pulse flashed beneath the barn floorboards, illuminating the dark rafter beams with alien glyphs.',
    replacement_text:
      'Suddenly, a brilliant azure pulse flashed beneath the floorboards. It illuminated the dark rafter beams with ancient alien glyphs.',
  },
  {
    id: 'sug_3',
    type: 'speaker_tag',
    severity: 'suggestion',
    title: 'Speaker Tag Check',
    description: 'Line 7 is directed to Dr. Vance. Confirm character tag assignment to Jeremy.',
    segment_id: 7,
    original_text: 'Dr. Vance? How did you get inside the sealed perimeter?',
    suggested_character_id: 'char_02',
  },
];

export const DocStudioView: React.FC<DocStudioViewProps> = ({
  data,
  initialMode = 'doc',
  onUpdateData,
  onAudioGenerated,
  audioHistory = [],
  onDeleteAudioClip,
  onClearAudioLibrary,
}) => {
  // Center View Mode
  const [docMode, setDocMode] = useState<'doc' | '3d_page_curl' | 'scroll'>(initialMode);

  useEffect(() => {
    setDocMode(initialMode);
  }, [initialMode]);

  // Sidebars & Drawers Toggle State (Default to false for spacious reading & editing)
  const [showLeftSidebar, setShowLeftSidebar] = useState(false);
  const [showRightSidebar, setShowRightSidebar] = useState(false);
  const [showClipsDrawer, setShowClipsDrawer] = useState(false);
  const [rawTextMode, setRawTextMode] = useState(false);

  // Read Mode Dialogue Highlight Flicker Switch
  const [showHighlightsInReadMode, setShowHighlightsInReadMode] = useState(true);

  // Raw Manuscript Text
  const [manuscriptText, setManuscriptText] = useState(() => {
    return data.script_segments.map((s) => s.text).join('\n\n');
  });

  // Audio Playback State
  const [activeSegmentPlaying, setActiveSegmentPlaying] = useState<number | null>(null);
  const [isSynthesizing, setIsSynthesizing] = useState<number | null>(null);
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null);
  const [isContinuousPlaying, setIsContinuousPlaying] = useState(false);
  const [continuousIndex, setContinuousIndex] = useState(0);

  const isContinuousRef = useRef(false);
  const continuousIndexRef = useRef(0);

  // 3D Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const segmentsPerPage = 4;
  const totalPages = Math.ceil(data.script_segments.length / segmentsPerPage) || 1;

  // Selected Character Card Modal State
  const [selectedCharacterModalId, setSelectedCharacterModalId] = useState<string | null>(null);

  // Hover Tooltip for Characters
  const [hoveredCharacterId, setHoveredCharacterId] = useState<string | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  // Grammarly Assistant State
  const [suggestions, setSuggestions] = useState<GrammarlySuggestion[]>(DEFAULT_SUGGESTIONS);
  const [overallScore, setOverallScore] = useState(92);
  const [readabilityGrade, setReadabilityGrade] = useState('Grade 8 - Highly Engaging');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSyncingVoices, setIsSyncingVoices] = useState(false);
  const [appliedCount, setAppliedCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Quick Pop-Up Sidebar Inspector State for Preview Reader
  const [inspectorSegmentId, setInspectorSegmentId] = useState<number | null>(null);
  const [inspectorSpeakerId, setInspectorSpeakerId] = useState<string>('char_narrator_master');
  const [inspectorType, setInspectorType] = useState<'dialogue' | 'narration' | 'sound_effect'>('dialogue');
  const [inspectorText, setInspectorText] = useState<string>('');
  const [inspectorVoice, setInspectorVoice] = useState<string>('Kore');
  const [inspectorStylePrompt, setInspectorStylePrompt] = useState<string>('');
  const [isTestingInspectorAudio, setIsTestingInspectorAudio] = useState(false);

  const wordCount = manuscriptText.trim().split(/\s+/).filter(Boolean).length;
  const estimatedListenMins = Math.ceil(wordCount / 150) || 1;

  const currentSegments =
    docMode === '3d_page_curl'
      ? data.script_segments.slice((currentPage - 1) * segmentsPerPage, currentPage * segmentsPerPage)
      : data.script_segments;

  const openInspector = (segment: ScriptSegment) => {
    setInspectorSegmentId(segment.segment_id);
    setInspectorType(segment.type);
    const initialSpeaker =
      segment.type === 'narration'
        ? 'char_narrator_master'
        : segment.character_id || 'char_narrator_master';
    setInspectorSpeakerId(initialSpeaker);
    setInspectorText(segment.text);

    const speakerInfo = getSpeakerInfo(initialSpeaker);
    setInspectorVoice(speakerInfo.voice || 'Kore');
    setInspectorStylePrompt(speakerInfo.voiceStylePrompt || '');
  };

  const handleInspectorSpeakerChange = (newSpeakerId: string) => {
    setInspectorSpeakerId(newSpeakerId);
    const speakerInfo = getSpeakerInfo(newSpeakerId);
    setInspectorVoice(speakerInfo.voice || 'Kore');
    setInspectorStylePrompt(speakerInfo.voiceStylePrompt || '');
  };

  const handleSaveInspectorChanges = () => {
    if (inspectorSegmentId === null) return;

    // 1. Update the target segment
    const updatedSegments = data.script_segments.map((s) => {
      if (s.segment_id === inspectorSegmentId) {
        return {
          ...s,
          type: inspectorType,
          character_id: inspectorType === 'narration' ? 'char_narrator_master' : inspectorSpeakerId,
          text: inspectorText,
          sfx_prompt: inspectorType === 'sound_effect' ? inspectorText : s.sfx_prompt,
        };
      }
      return s;
    });

    // 2. Update character cards or narrator card audio configuration
    let updatedCharacterCards = [...data.character_cards];
    let updatedNarratorCard = { ...data.narrator_card };

    if (inspectorSpeakerId === 'char_narrator_master') {
      updatedNarratorCard = {
        ...updatedNarratorCard,
        audio_config: {
          ...updatedNarratorCard.audio_config,
          base_va_id: inspectorVoice,
          voice_style_prompt: inspectorStylePrompt,
        },
      };
    } else {
      updatedCharacterCards = updatedCharacterCards.map((c) => {
        if (c.character_id === inspectorSpeakerId) {
          return {
            ...c,
            audio_config: {
              ...c.audio_config,
              base_va_id: inspectorVoice,
              voice_style_prompt: inspectorStylePrompt,
            },
          };
        }
        return c;
      });
    }

    onUpdateData({
      ...data,
      script_segments: updatedSegments,
      character_cards: updatedCharacterCards,
      narrator_card: updatedNarratorCard,
    });

    setSuccessMsg(`Segment #${inspectorSegmentId} updated successfully!`);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleInspectorNavigate = (direction: 'prev' | 'next') => {
    if (inspectorSegmentId === null) return;
    const currIdx = data.script_segments.findIndex((s) => s.segment_id === inspectorSegmentId);
    if (currIdx < 0) return;

    const targetIdx = direction === 'prev' ? currIdx - 1 : currIdx + 1;
    if (targetIdx >= 0 && targetIdx < data.script_segments.length) {
      handleSaveInspectorChanges();
      openInspector(data.script_segments[targetIdx]);
    }
  };

  const handleTestInspectorAudio = async () => {
    setIsTestingInspectorAudio(true);
    try {
      const textToSynthesize =
        inspectorType === 'sound_effect'
          ? `[Audio Sound Effect Simulation: ${inspectorText}]`
          : inspectorText;

      const res = await fetch('/api/speech/segment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: textToSynthesize,
          voice: inspectorVoice,
          voiceStylePrompt: inspectorStylePrompt,
        }),
      });

      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || 'Audio preview failed');

      if (audioElement) audioElement.pause();

      const audio = new Audio(resData.audioDataUri);
      setAudioElement(audio);
      await audio.play();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Audio test error');
    } finally {
      setIsTestingInspectorAudio(false);
    }
  };

  useEffect(() => {
    return () => {
      if (audioElement) audioElement.pause();
    };
  }, [audioElement]);

  // Speaker Lookup Helper
  const getSpeakerInfo = (characterId: string) => {
    if (characterId === 'char_narrator_master') {
      return {
        name: data.narrator_card.identity.name,
        role: data.narrator_card.identity.role,
        avatar: data.narrator_card.identity.avatar_url,
        color: data.narrator_card.identity.highlight_color || '#6366F1',
        voice: data.narrator_card.audio_config.base_va_id,
        voiceStylePrompt: data.narrator_card.audio_config.voice_style_prompt,
        notes: data.narrator_card.narrative_notes,
        isNarrator: true,
      };
    }

    const char = data.character_cards.find((c) => c.character_id === characterId);
    if (!char) {
      return {
        name: 'Unknown Speaker',
        role: 'Character',
        avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
        color: '#94A3B8',
        voice: 'Kore',
        voiceStylePrompt: 'Natural conversational tone',
        notes: 'No lore notes available.',
        isNarrator: false,
      };
    }

    return {
      name: char.identity.name,
      role: char.identity.role,
      avatar: char.identity.avatar_url,
      color: char.identity.highlight_color,
      voice: char.audio_config.base_va_id,
      voiceStylePrompt: char.audio_config.voice_style_prompt,
      notes: char.world_building_notes,
      isNarrator: false,
    };
  };

  // Segment Manipulation Helpers
  const handleAddSegment = (type: 'dialogue' | 'narration' | 'sound_effect', afterSegmentId?: number) => {
    const newId = Math.max(0, ...data.script_segments.map((s) => s.segment_id)) + 1;
    const defaultText =
      type === 'sound_effect'
        ? 'Deep thunder rumble and howling wind'
        : type === 'dialogue'
        ? 'New dialogue line...'
        : 'New narration sentence...';

    const newSeg: ScriptSegment = {
      segment_id: newId,
      chapter_id: data.book_metadata.chapters[0]?.chapter_id || 'ch_01',
      type,
      character_id:
        type === 'dialogue'
          ? data.character_cards[0]?.character_id || 'char_narrator_master'
          : 'char_narrator_master',
      text: defaultText,
      sfx_prompt:
        type === 'sound_effect'
          ? 'Deep thunderclap echoing across distant mountains with howling wind'
          : undefined,
    };

    let updated: ScriptSegment[] = [];
    if (afterSegmentId !== undefined) {
      const idx = data.script_segments.findIndex((s) => s.segment_id === afterSegmentId);
      updated = [...data.script_segments];
      updated.splice(idx + 1, 0, newSeg);
    } else {
      updated = [...data.script_segments, newSeg];
    }
    onUpdateData({ ...data, script_segments: updated });
  };

  const handleDeleteSegment = (segmentId: number) => {
    onUpdateData({
      ...data,
      script_segments: data.script_segments.filter((s) => s.segment_id !== segmentId),
    });
  };

  const handleMoveSegment = (segmentId: number, direction: 'up' | 'down') => {
    const idx = data.script_segments.findIndex((s) => s.segment_id === segmentId);
    if (idx < 0) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= data.script_segments.length) return;

    const updated = [...data.script_segments];
    const [removed] = updated.splice(idx, 1);
    updated.splice(targetIdx, 0, removed);
    onUpdateData({ ...data, script_segments: updated });
  };

  const handleUpdateSegmentSfxPrompt = (segmentId: number, sfx_prompt: string) => {
    const updated = data.script_segments.map((s) =>
      s.segment_id === segmentId ? { ...s, sfx_prompt, text: sfx_prompt } : s
    );
    onUpdateData({ ...data, script_segments: updated });
  };

  const handleVoiceSwap = (characterId: string, voiceId: string) => {
    if (characterId === 'char_narrator_master') {
      onUpdateData({
        ...data,
        narrator_card: {
          ...data.narrator_card,
          audio_config: {
            ...data.narrator_card.audio_config,
            base_va_id: voiceId,
          },
        },
      });
    } else {
      onUpdateData({
        ...data,
        character_cards: data.character_cards.map((c) =>
          c.character_id === characterId
            ? { ...c, audio_config: { ...c.audio_config, base_va_id: voiceId } }
            : c
        ),
      });
    }
  };

  // Sequential Continuous Playback Engine
  const playbackRequestIdRef = useRef<number>(0);

  const handleApplyNarratorVoiceToCharacter = (targetCharacterId?: string) => {
    const narratorVoice = data.narrator_card.audio_config.base_va_id;
    const narratorStylePrompt = data.narrator_card.audio_config.voice_style_prompt;

    const targetChar = targetCharacterId
      ? data.character_cards.find((c) => c.character_id === targetCharacterId)
      : data.character_cards[0];

    if (!targetChar) {
      setErrorMsg('No character found to apply Narrator voice to.');
      return;
    }

    onUpdateData({
      ...data,
      character_cards: data.character_cards.map((c) =>
        c.character_id === targetChar.character_id
          ? {
              ...c,
              audio_config: {
                ...c.audio_config,
                base_va_id: narratorVoice,
                voice_style_prompt: narratorStylePrompt,
              },
            }
          : c
      ),
    });

    setSuccessMsg(`Applied Master Narrator's voice (${narratorVoice}) to character "${targetChar.identity.name}".`);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const playSegmentAtIndex = (idx: number, reqId?: number) => {
    const currentReqId = reqId ?? playbackRequestIdRef.current;
    if (idx >= data.script_segments.length) {
      if (currentReqId === playbackRequestIdRef.current) {
        isContinuousRef.current = false;
        setIsContinuousPlaying(false);
        setActiveSegmentPlaying(null);
      }
      return;
    }

    continuousIndexRef.current = idx;
    setContinuousIndex(idx);
    const segment = data.script_segments[idx];

    // Page turn sync in 3D book mode
    const targetPage = Math.floor(idx / segmentsPerPage) + 1;
    if (targetPage !== currentPage && docMode === '3d_page_curl') {
      setCurrentPage(targetPage);
    }

    playSegmentAudio(segment, currentReqId);
  };

  // Play Segment TTS or SFX Audio
  const playSegmentAudio = async (segment: ScriptSegment, reqId?: number) => {
    const currentReqId = reqId ?? ++playbackRequestIdRef.current;

    const isSFX = segment.type === 'sound_effect';
    const isNarration = segment.type === 'narration';
    const speaker = isSFX
      ? { name: '🔊 Sound Effect', color: '#F59E0B', voice: 'Charon', voiceStylePrompt: '' }
      : isNarration
      ? getSpeakerInfo('char_narrator_master')
      : getSpeakerInfo(segment.character_id);

    setIsSynthesizing(segment.segment_id);

    try {
      const textToSynthesize = isSFX
        ? `[Audio Sound Effect Simulation: ${segment.sfx_prompt || segment.text}]`
        : segment.text;
      const voiceToUse = isSFX ? 'Charon' : speaker.voice;
      const stylePromptToUse = isSFX
        ? 'Dramatic acoustic atmospheric sound effect, realistic scene sound: '
        : speaker.voiceStylePrompt;

      const res = await fetch('/api/speech/segment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: textToSynthesize,
          voice: voiceToUse,
          voiceStylePrompt: stylePromptToUse,
        }),
      });

      if (currentReqId !== playbackRequestIdRef.current) return;

      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || 'Audio synthesis failed');

      if (currentReqId !== playbackRequestIdRef.current) return;

      if (audioElement) audioElement.pause();

      const audio = new Audio(resData.audioDataUri);
      setAudioElement(audio);
      setActiveSegmentPlaying(segment.segment_id);

      audio.onended = () => {
        if (currentReqId !== playbackRequestIdRef.current) return;
        setActiveSegmentPlaying(null);
        if (isContinuousRef.current) {
          const nextIdx = continuousIndexRef.current + 1;
          playSegmentAtIndex(nextIdx, currentReqId);
        }
      };

      audio.onerror = () => {
        if (currentReqId !== playbackRequestIdRef.current) return;
        setActiveSegmentPlaying(null);
        if (isContinuousRef.current) {
          setTimeout(() => {
            if (currentReqId === playbackRequestIdRef.current && isContinuousRef.current) {
              playSegmentAtIndex(continuousIndexRef.current + 1, currentReqId);
            }
          }, 1000);
        }
      };

      await audio.play().catch((playErr) => {
        console.warn('Audio play caught:', playErr);
        if (currentReqId === playbackRequestIdRef.current && isContinuousRef.current) {
          playSegmentAtIndex(continuousIndexRef.current + 1, currentReqId);
        }
      });

      if (currentReqId !== playbackRequestIdRef.current) return;

      onAudioGenerated({
        id: `seg_${segment.segment_id}_${Date.now()}`,
        title: isSFX
          ? `🔊 SFX: "${(segment.sfx_prompt || segment.text).slice(0, 30)}..."`
          : `${speaker.name}: "${segment.text.slice(0, 30)}..."`,
        text: segment.text,
        audioUrl: resData.audioDataUri,
        mimeType: resData.mimeType,
        mode: 'single',
        voicesUsed: [voiceToUse],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
    } catch (err: any) {
      console.error(err);
      if (currentReqId !== playbackRequestIdRef.current) return;
      setErrorMsg(err.message || 'Error generating sound.');
      if (isContinuousRef.current) {
        setTimeout(() => {
          if (currentReqId === playbackRequestIdRef.current && isContinuousRef.current) {
            playSegmentAtIndex(continuousIndexRef.current + 1, currentReqId);
          }
        }, 1200);
      }
    } finally {
      if (currentReqId === playbackRequestIdRef.current) {
        setIsSynthesizing(null);
      }
    }
  };

  const startContinuousReading = (fromIdx?: number) => {
    const targetIdx = typeof fromIdx === 'number' ? fromIdx : 0;

    // Synchronously unlock audio playback context on user click
    try {
      const unlockAudio = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=');
      unlockAudio.play().catch(() => {});
    } catch (e) {
      // Ignore
    }

    if (audioElement) {
      audioElement.pause();
    }

    const newReqId = ++playbackRequestIdRef.current;

    // If clicking main toggle while already continuous playing and fromIdx not specified, stop/pause
    if (isContinuousPlaying && typeof fromIdx !== 'number') {
      isContinuousRef.current = false;
      setIsContinuousPlaying(false);
      setActiveSegmentPlaying(null);
      return;
    }

    isContinuousRef.current = true;
    setIsContinuousPlaying(true);
    playSegmentAtIndex(targetIdx, newReqId);
  };

  // Run Grammarly Analysis
  const handleRunGrammarlyAnalysis = async () => {
    setIsAnalyzing(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/analyze-grammarly', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          manuscriptText,
          scriptSegments: data.script_segments,
          characterCards: data.character_cards,
        }),
      });

      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || 'Grammarly scan failed');

      if (resData.suggestions) setSuggestions(resData.suggestions);
      if (resData.overallScore) setOverallScore(resData.overallScore);
      if (resData.readabilityGrade) setReadabilityGrade(resData.readabilityGrade);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Grammarly scan failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Auto-sync Voices & Rescan Chapter
  const handleAutoSyncVoices = async () => {
    setIsSyncingVoices(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const textToScan = manuscriptText.trim() || data.script_segments.map((s) => s.text).join('\n\n');
      const res = await fetch('/api/parse-manuscript', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          manuscriptText: textToScan,
          bookTitle: data.book_metadata.title,
          genre: data.book_metadata.genre,
        }),
      });

      const parsedData = await res.json();
      if (!res.ok) throw new Error(parsedData.error || 'Parsing failed');

      onUpdateData(parsedData);
      setSuccessMsg('Chapter successfully rescanned! Dialogue, narration & character voices synchronized.');
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Failed to rescan chapter.');
    } finally {
      setIsSyncingVoices(false);
    }
  };

  // Apply Grammarly Suggestion
  const handleApplySuggestion = (sug: GrammarlySuggestion) => {
    let updatedSegments = [...data.script_segments];

    if (sug.segment_id) {
      updatedSegments = updatedSegments.map((seg) => {
        if (seg.segment_id === sug.segment_id) {
          return {
            ...seg,
            text: sug.replacement_text || seg.text,
            character_id: sug.suggested_character_id || seg.character_id,
          };
        }
        return seg;
      });
    }

    let updatedChars = [...data.character_cards];
    if (sug.suggested_voice_prompt && sug.suggested_character_id) {
      updatedChars = updatedChars.map((c) =>
        c.character_id === sug.suggested_character_id
          ? {
              ...c,
              audio_config: { ...c.audio_config, voice_style_prompt: sug.suggested_voice_prompt! },
            }
          : c
      );
    }

    onUpdateData({
      ...data,
      character_cards: updatedChars,
      script_segments: updatedSegments,
    });

    setSuggestions((prev) => prev.filter((s) => s.id !== sug.id));
    setAppliedCount((c) => c + 1);
    setOverallScore((prev) => Math.min(100, prev + 2));
  };

  // Helper to update selected character card
  const handleSaveModalCharacter = (
    charId: string,
    updates: {
      name?: string;
      color?: string;
      voice?: string;
      voiceStylePrompt?: string;
      notes?: string;
    }
  ) => {
    if (charId === 'char_narrator_master') {
      onUpdateData({
        ...data,
        narrator_card: {
          ...data.narrator_card,
          identity: {
            ...data.narrator_card.identity,
            name: updates.name || data.narrator_card.identity.name,
            highlight_color: updates.color || data.narrator_card.identity.highlight_color || '#6366F1',
          },
          audio_config: {
            ...data.narrator_card.audio_config,
            base_va_id: updates.voice || data.narrator_card.audio_config.base_va_id,
            voice_style_prompt:
              updates.voiceStylePrompt !== undefined
                ? updates.voiceStylePrompt
                : data.narrator_card.audio_config.voice_style_prompt,
          },
          narrative_notes: updates.notes !== undefined ? updates.notes : data.narrator_card.narrative_notes,
        },
      });
    } else {
      const updated = data.character_cards.map((c) => {
        if (c.character_id === charId) {
          return {
            ...c,
            identity: {
              ...c.identity,
              name: updates.name || c.identity.name,
              highlight_color: updates.color || c.identity.highlight_color,
            },
            audio_config: {
              ...c.audio_config,
              base_va_id: updates.voice || c.audio_config.base_va_id,
              voice_style_prompt:
                updates.voiceStylePrompt !== undefined
                  ? updates.voiceStylePrompt
                  : c.audio_config.voice_style_prompt,
            },
            world_building_notes:
              updates.notes !== undefined ? updates.notes : c.world_building_notes,
          };
        }
        return c;
      });
      onUpdateData({ ...data, character_cards: updated });
    }
  };

  const handleUpdateSegmentText = (segId: number, newText: string) => {
    const updated = data.script_segments.map((s) =>
      s.segment_id === segId ? { ...s, text: newText } : s
    );
    onUpdateData({ ...data, script_segments: updated });
  };

  const handleUpdateSegmentSpeaker = (segId: number, newCharId: string) => {
    const isNarration = newCharId === 'char_narrator_master';
    const updated = data.script_segments.map((s) =>
      s.segment_id === segId
        ? {
            ...s,
            character_id: newCharId,
            type: isNarration ? ('narration' as const) : ('dialogue' as const),
          }
        : s
    );
    onUpdateData({ ...data, script_segments: updated });
  };

  const filteredSuggestions = suggestions.filter((s) => {
    if (activeCategory === 'all') return true;
    return s.type === activeCategory;
  });

  const activeHoveredSpeaker = hoveredCharacterId ? getSpeakerInfo(hoveredCharacterId) : null;

  const getInitials = (name: string) =>
    (name || '?')
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0])
      .join('')
      .toUpperCase();

  const renderAvatar = (url: string | undefined, name: string, color: string, sizeClass = 'w-8 h-8') => {
    if (!url) {
      return (
        <div
          className={`${sizeClass} rounded-lg flex items-center justify-center text-[11px] font-semibold text-white shrink-0`}
          style={{ backgroundColor: color || 'var(--accent)' }}
        >
          {getInitials(name)}
        </div>
      );
    }
    return (
      <img
        src={url}
        alt={name}
        referrerPolicy="no-referrer"
        onError={(e) => {
          const target = e.currentTarget;
          target.style.display = 'none';
        }}
        className={`${sizeClass} rounded-lg object-cover border shrink-0`}
        style={{ borderColor: color || 'var(--hairline)' }}
      />
    );
  };

  return (
    <div className="space-y-6 text-[var(--ink-primary)]">
      {/* Single Clean Reader Control Bar */}
      <div className="bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-xl p-3 sm:px-4 shadow-[0_2px_12px_-6px_rgba(0,0,0,0.08)] flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        {/* Left: Cast toggle + Title */}
        <div className="flex items-center justify-between lg:justify-start gap-3 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setShowLeftSidebar((v) => !v)}
              className={`h-8 px-3 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1.5 shrink-0 ${
                showLeftSidebar
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/40'
                  : 'bg-[var(--canvas-bg)] border-[var(--hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
              title="Toggle Voice Cast & Chapter Outline"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Cast ({data.character_cards.length + 1})</span>
            </button>

            <div className="min-w-0">
              <h2 className="font-manuscript font-semibold text-[var(--ink-primary)] text-sm sm:text-base truncate">
                {data.book_metadata.title}
              </h2>
              <p className="text-[11px] text-[var(--ink-muted)] font-stats">
                {wordCount.toLocaleString()} words · ~{estimatedListenMins}m listen
              </p>
            </div>
          </div>
        </div>

        {/* Center: Mode Switcher */}
        <div className="flex items-center flex-wrap gap-1.5 bg-[var(--canvas-bg)] p-1 rounded-lg border border-[var(--hairline)] text-xs self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setDocMode('doc')}
            className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 font-medium ${
              docMode === 'doc'
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit Studio</span>
          </button>

          <button
            type="button"
            onClick={() => setDocMode('3d_page_curl')}
            className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 font-medium ${
              docMode === '3d_page_curl'
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>3D Book</span>
          </button>

          <button
            type="button"
            onClick={() => setDocMode('scroll')}
            className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 font-medium ${
              docMode === 'scroll'
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Scroll</span>
          </button>
        </div>

        {/* Right: Highlights, Rescan, Play, Grammar */}
        <div className="flex flex-wrap items-center gap-2 justify-start lg:justify-end">
          {(docMode === '3d_page_curl' || docMode === 'scroll') && (
            <button
              type="button"
              onClick={() => setShowHighlightsInReadMode((v) => !v)}
              className={`h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1.5 ${
                showHighlightsInReadMode
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/40'
                  : 'bg-[var(--canvas-bg)] border-[var(--hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
              title="Toggle speaker dialogue highlights"
            >
              <Highlighter className="w-3.5 h-3.5" />
              <span>Highlights {showHighlightsInReadMode ? 'On' : 'Off'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleAutoSyncVoices}
            disabled={isSyncingVoices}
            className="h-8 px-3 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--accent)] text-[var(--ink-primary)] text-xs font-medium transition-colors flex items-center gap-1.5 disabled:opacity-50"
            title="Scan chapter text and auto-assign character voices"
          >
            {isSyncingVoices ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />
            ) : (
              <Wand2 className="w-3.5 h-3.5 text-[var(--accent)]" />
            )}
            <span>{isSyncingVoices ? 'Syncing…' : 'Rescan Voices'}</span>
          </button>

          <button
            type="button"
            onClick={() => startContinuousReading()}
            className={`h-8 px-3.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              isContinuousPlaying
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)]'
            }`}
          >
            {isContinuousPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Read Aloud</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowClipsDrawer(true)}
            className="h-8 px-2.5 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:border-[var(--accent)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] text-xs font-medium transition-colors flex items-center gap-1.5"
            title="Open saved audio clips"
          >
            <Headphones className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Clips</span>
            {audioHistory.length > 0 && (
              <span className="font-stats text-[var(--ink-muted)]">({audioHistory.length})</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowRightSidebar((v) => !v)}
            className={`h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1.5 ${
              showRightSidebar
                ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/40'
                : 'bg-[var(--canvas-bg)] border-[var(--hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
            title="Toggle Editing Feedback Panel"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="font-stats">{overallScore}</span>
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="px-4 py-2.5 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent)]/30 text-[var(--accent)] text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="px-4 py-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT SIDEBAR: Voice Cast & Outline */}
        {showLeftSidebar && (
          <div className="lg:col-span-3 space-y-4 lg:sticky lg:top-20">
            <div className="bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-xl p-4 shadow-[0_2px_12px_-6px_rgba(0,0,0,0.08)] space-y-3">
              <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-2.5">
                <span className="text-[11px] font-semibold text-[var(--ink-secondary)] uppercase tracking-[0.08em] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Voice Cast ({data.character_cards.length + 1})</span>
                </span>

                <button
                  type="button"
                  onClick={handleAutoSyncVoices}
                  disabled={isSyncingVoices}
                  className="text-[11px] text-[var(--accent)] hover:opacity-80 font-medium flex items-center gap-1"
                >
                  {isSyncingVoices ? (
                    <RefreshCw className="w-3 h-3 animate-spin" />
                  ) : (
                    <Wand2 className="w-3 h-3" />
                  )}
                  <span>Sync</span>
                </button>
              </div>

              {/* Master Narrator */}
              <div
                onMouseEnter={() => setHoveredCharacterId('char_narrator_master')}
                onMouseLeave={() => setHoveredCharacterId(null)}
                onClick={() => setSelectedCharacterModalId('char_narrator_master')}
                className={`p-2.5 rounded-lg border flex items-center gap-2.5 transition-colors cursor-pointer bg-[var(--canvas-bg)] ${
                  hoveredCharacterId === 'char_narrator_master'
                    ? 'border-[var(--accent)]'
                    : 'border-[var(--hairline)] hover:border-[var(--ink-muted)]/50'
                }`}
                style={{ borderTop: `2px solid ${data.narrator_card.identity.highlight_color || '#6366F1'}` }}
              >
                {renderAvatar(
                  data.narrator_card.identity.avatar_url,
                  data.narrator_card.identity.name,
                  data.narrator_card.identity.highlight_color || '#6366F1'
                )}
                <div className="flex-1 min-w-0" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-between gap-1">
                    <h4
                      className="text-xs font-semibold text-[var(--ink-primary)] truncate cursor-pointer hover:text-[var(--accent)]"
                      onClick={() => setSelectedCharacterModalId('char_narrator_master')}
                    >
                      {data.narrator_card.identity.name}
                    </h4>
                    <span className="text-[10px] text-[var(--ink-muted)] shrink-0">Narrator</span>
                  </div>
                  <select
                    value={data.narrator_card.audio_config.base_va_id}
                    onChange={(e) => handleVoiceSwap('char_narrator_master', e.target.value)}
                    className="mt-1 w-full bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-md px-1.5 py-0.5 text-[11px] text-[var(--ink-secondary)] focus:outline-none focus:border-[var(--accent)]"
                  >
                    {PREBUILT_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.gender})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Character Cards List */}
              <div className="space-y-2 max-h-[320px] overflow-y-auto pr-0.5">
                {data.character_cards.map((char) => (
                  <div
                    key={char.character_id}
                    className="bg-[var(--canvas-bg)] p-2.5 rounded-lg border border-[var(--hairline)] hover:border-[var(--ink-muted)]/50 flex items-center gap-2.5 transition-colors"
                    style={{ borderTop: `2px solid ${char.identity.highlight_color}` }}
                  >
                    {renderAvatar(
                      char.identity.avatar_url,
                      char.identity.name,
                      char.identity.highlight_color
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <h4
                          className="text-xs font-semibold text-[var(--ink-primary)] truncate cursor-pointer hover:text-[var(--accent)]"
                          onClick={() => setSelectedCharacterModalId(char.character_id)}
                        >
                          {char.identity.name}
                        </h4>
                        <span className="text-[10px] text-[var(--ink-muted)] truncate max-w-[72px]">
                          {char.identity.role}
                        </span>
                      </div>

                      <select
                        value={char.audio_config.base_va_id}
                        onChange={(e) => handleVoiceSwap(char.character_id, e.target.value)}
                        className="mt-1 w-full bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-md px-1.5 py-0.5 text-[11px] text-[var(--ink-secondary)] focus:outline-none focus:border-[var(--accent)]"
                      >
                        {PREBUILT_VOICES.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name} ({v.gender})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Chapter Outline */}
            <div className="bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-xl p-4 shadow-[0_2px_12px_-6px_rgba(0,0,0,0.08)] space-y-2.5">
              <span className="text-[11px] font-semibold text-[var(--ink-secondary)] uppercase tracking-[0.08em] block">
                Outline ({data.script_segments.length})
              </span>

              <div className="space-y-1 max-h-[240px] overflow-y-auto pr-0.5">
                {data.script_segments.map((s, idx) => (
                  <button
                    type="button"
                    key={s.segment_id}
                    className="w-full text-left p-2 rounded-lg bg-[var(--canvas-bg)] border border-transparent hover:border-[var(--hairline)] flex items-center justify-between gap-2 transition-colors"
                    onClick={() => {
                      if (docMode === '3d_page_curl') {
                        setCurrentPage(Math.floor(idx / segmentsPerPage) + 1);
                      }
                    }}
                  >
                    <span className="truncate font-manuscript text-xs text-[var(--ink-secondary)]">
                      {idx + 1}. {s.text}
                    </span>
                    <span
                      className="text-[10px] font-medium capitalize shrink-0"
                      style={{ color: getSpeakerInfo(s.character_id).color }}
                    >
                      {s.type === 'sound_effect' ? 'SFX' : s.type}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* CENTER MAIN: Reading / Editing Canvas */}
        <div
          className={`${
            showLeftSidebar && showRightSidebar
              ? 'lg:col-span-5'
              : showLeftSidebar || showRightSidebar
              ? 'lg:col-span-8'
              : 'lg:col-span-12'
          } space-y-5 transition-all`}
        >
          {/* EDIT STUDIO MODE */}
          {docMode === 'doc' && (
            <div className="bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-xl p-5 sm:p-7 shadow-[0_2px_16px_-8px_rgba(0,0,0,0.08)] space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--hairline)] pb-3">
                <div>
                  <h3 className="font-manuscript font-semibold text-[var(--ink-primary)] text-lg">
                    Script Timeline
                  </h3>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Assign speakers, edit lines, insert sound effects, and play from any sentence.
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleAddSegment('dialogue')}
                    className="h-8 px-2.5 rounded-lg bg-[var(--canvas-bg)] border border-[var(--hairline)] hover:border-[var(--accent)] text-[var(--ink-primary)] text-xs font-medium flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>Dialogue</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddSegment('narration')}
                    className="h-8 px-2.5 rounded-lg bg-[var(--canvas-bg)] border border-[var(--hairline)] hover:border-[var(--accent)] text-[var(--ink-primary)] text-xs font-medium flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                    <span>Narration</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddSegment('sound_effect')}
                    className="h-8 px-2.5 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent)]/30 hover:border-[var(--accent)] text-[var(--accent)] text-xs font-medium flex items-center gap-1 transition-colors"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>SFX</span>
                  </button>
                </div>
              </div>

              {/* Collapsible Raw Manuscript Box */}
              <div className="bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setRawTextMode((v) => !v)}
                    className="text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] flex items-center gap-2"
                  >
                    <FileText className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>Raw Manuscript ({wordCount.toLocaleString()} words)</span>
                    <span className="text-[11px] text-[var(--ink-muted)]">
                      {rawTextMode ? 'Hide' : 'Edit'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAutoSyncVoices}
                    disabled={isSyncingVoices}
                    className="text-xs font-medium text-[var(--accent)] hover:underline flex items-center gap-1 disabled:opacity-50"
                  >
                    {isSyncingVoices ? (
                      <RefreshCw className="w-3 h-3 animate-spin" />
                    ) : (
                      <Wand2 className="w-3 h-3" />
                    )}
                    <span>Auto-Parse Dialogue</span>
                  </button>
                </div>

                {rawTextMode && (
                  <textarea
                    value={manuscriptText}
                    onChange={(e) => setManuscriptText(e.target.value)}
                    rows={6}
                    placeholder="Paste or write chapter text…"
                    className="w-full bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-lg p-3 text-sm font-manuscript text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] leading-[1.8] focus:outline-none focus:border-[var(--accent)] resize-none"
                  />
                )}
              </div>

              {/* Synchronized Script Lines */}
              <div className="space-y-3">
                {data.script_segments.map((seg, segIdx) => {
                  const isSFX = seg.type === 'sound_effect';
                  const speaker = isSFX
                    ? { name: 'Sound Effect', color: '#B8860B', voice: 'Charon' }
                    : getSpeakerInfo(seg.character_id);

                  const isPlaying = activeSegmentPlaying === seg.segment_id;
                  const isSynth = isSynthesizing === seg.segment_id;
                  const matchingSug = suggestions.find((s) => s.segment_id === seg.segment_id);

                  if (isSFX) {
                    return (
                      <div
                        key={seg.segment_id}
                        className={`rounded-xl p-4 space-y-3 transition-all border bg-[var(--canvas-bg)] ${
                          isPlaying
                            ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]/40'
                            : 'border-[var(--hairline)]'
                        }`}
                        style={{ borderTop: '3px solid #B8860B' }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-medium text-[#9A7008] dark:text-amber-400">
                            <Zap className="w-3.5 h-3.5" />
                            <span>Sound Effect Trigger</span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleMoveSegment(seg.segment_id, 'up')}
                              disabled={segIdx === 0}
                              className="p-1.5 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] disabled:opacity-30"
                              title="Move Up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveSegment(seg.segment_id, 'down')}
                              disabled={segIdx === data.script_segments.length - 1}
                              className="p-1.5 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] disabled:opacity-30"
                              title="Move Down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSegment(seg.segment_id)}
                              className="p-1.5 rounded-md text-[var(--ink-muted)] hover:text-rose-600 hover:bg-rose-500/10"
                              title="Delete Sound Effect"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => playSegmentAudio(seg)}
                              disabled={isSynth}
                              className="ml-1 h-7 px-2.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] font-medium text-xs flex items-center gap-1"
                            >
                              {isSynth ? (
                                <RefreshCw className="w-3 h-3 animate-spin" />
                              ) : (
                                <Volume2 className="w-3 h-3" />
                              )}
                              <span>Play SFX</span>
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                          <span className="text-[11px] text-[var(--ink-muted)] shrink-0">Presets:</span>
                          {[
                            { label: 'Thunder', prompt: 'Heavy thunder clap echoing across distant mountains' },
                            { label: 'Door Creak', prompt: 'Eerie wooden door slowly creaking open' },
                            { label: 'Rain', prompt: 'Pouring rain storm with soft wind' },
                            { label: 'Footsteps', prompt: 'Heavy footsteps echoing on damp stone floor' },
                            { label: 'Blast', prompt: 'Powerful energy burst explosion' },
                            { label: 'Portal', prompt: 'Glowing electrical hum of an open portal' },
                            { label: 'Wind', prompt: 'Sharp wind gust blowing through trees' },
                            { label: 'Chime', prompt: 'Soft glass wind chime resonance' },
                          ].map((preset) => (
                            <button
                              type="button"
                              key={preset.label}
                              onClick={() => handleUpdateSegmentSfxPrompt(seg.segment_id, preset.prompt)}
                              className="px-2 py-0.5 rounded-md bg-[var(--surface-bg)] border border-[var(--hairline)] hover:border-[var(--accent)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] shrink-0 text-[11px] transition-colors"
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>

                        <input
                          type="text"
                          value={seg.sfx_prompt || seg.text}
                          onChange={(e) => handleUpdateSegmentSfxPrompt(seg.segment_id, e.target.value)}
                          placeholder="Describe the sound effect…"
                          className="w-full bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-lg px-3 py-2 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)]"
                        />
                      </div>
                    );
                  }

                  return (
                    <div
                      key={seg.segment_id}
                      onMouseEnter={(e) => {
                        setHoveredCharacterId(seg.character_id);
                        setTooltipPos({ x: e.clientX, y: e.clientY });
                      }}
                      onMouseLeave={() => setHoveredCharacterId(null)}
                      className={`rounded-xl p-4 space-y-2.5 transition-all border bg-[var(--canvas-bg)] ${
                        isPlaying
                          ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]/40'
                          : 'border-[var(--hairline)] hover:border-[var(--ink-muted)]/50'
                      }`}
                      style={{ borderTop: `3px solid ${speaker.color}` }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedCharacterModalId(seg.character_id)}
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium border border-[var(--hairline)] bg-[var(--surface-bg)] hover:border-[var(--accent)] transition-colors"
                            style={{ color: speaker.color }}
                            title="Open Character Card"
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: speaker.color }}
                            />
                            <span>{speaker.name}</span>
                            <span className="text-[11px] text-[var(--ink-muted)]">({speaker.voice})</span>
                          </button>

                          <select
                            value={seg.character_id}
                            onChange={(e) => handleUpdateSegmentSpeaker(seg.segment_id, e.target.value)}
                            className="bg-[var(--surface-bg)] border border-[var(--hairline)] text-[var(--ink-secondary)] rounded-md px-2 py-1 text-[11px] focus:outline-none focus:border-[var(--accent)]"
                          >
                            <option value="char_narrator_master">Narrator</option>
                            {data.character_cards.map((c) => (
                              <option key={c.character_id} value={c.character_id}>
                                {c.identity.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleAddSegment('sound_effect', seg.segment_id)}
                            className="px-2 py-1 rounded-md border border-[var(--hairline)] bg-[var(--surface-bg)] hover:border-[var(--accent)] text-[var(--ink-secondary)] hover:text-[var(--accent)] text-[11px] font-medium flex items-center gap-1"
                            title="Insert Sound Effect after this line"
                          >
                            <Zap className="w-3 h-3" />
                            <span>SFX</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveSegment(seg.segment_id, 'up')}
                            disabled={segIdx === 0}
                            className="p-1.5 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] disabled:opacity-30"
                            title="Move Up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveSegment(seg.segment_id, 'down')}
                            disabled={segIdx === data.script_segments.length - 1}
                            className="p-1.5 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] disabled:opacity-30"
                            title="Move Down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSegment(seg.segment_id)}
                            className="p-1.5 rounded-md text-[var(--ink-muted)] hover:text-rose-600 hover:bg-rose-500/10"
                            title="Delete Line"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => playSegmentAudio(seg)}
                            disabled={isSynth}
                            className="h-7 px-2.5 rounded-md bg-[var(--surface-bg)] border border-[var(--hairline)] hover:border-[var(--accent)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] text-xs font-medium flex items-center gap-1 transition-colors"
                            title="Play single line"
                          >
                            {isSynth ? (
                              <RefreshCw className="w-3 h-3 animate-spin text-[var(--accent)]" />
                            ) : (
                              <Volume2 className="w-3 h-3 text-[var(--accent)]" />
                            )}
                            <span>Line</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => startContinuousReading(segIdx)}
                            className={`h-7 px-2.5 rounded-md text-xs font-medium flex items-center gap-1 transition-colors ${
                              isContinuousPlaying && continuousIndex === segIdx
                                ? 'bg-rose-600 text-white'
                                : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)]'
                            }`}
                            title="Play continuous narration starting here"
                          >
                            {isContinuousPlaying && continuousIndex === segIdx ? (
                              <Pause className="w-3 h-3 fill-current" />
                            ) : (
                              <PlayCircle className="w-3 h-3" />
                            )}
                            <span>{isContinuousPlaying && continuousIndex === segIdx ? 'Playing' : 'Play From Here'}</span>
                          </button>
                        </div>
                      </div>

                      <input
                        type="text"
                        value={seg.text}
                        onChange={(e) => handleUpdateSegmentText(seg.segment_id, e.target.value)}
                        className="w-full bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-lg px-3.5 py-2 text-sm font-manuscript text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)] leading-relaxed"
                      />

                      {matchingSug && (
                        <div className="px-3 py-2 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent)]/25 text-xs flex items-center justify-between gap-2">
                          <span className="text-[var(--ink-primary)] text-[11px] flex items-center gap-1.5">
                            <Sparkles className="w-3 h-3 text-[var(--accent)] shrink-0" />
                            {matchingSug.title}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleApplySuggestion(matchingSug)}
                            className="px-2.5 py-1 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] font-medium text-[11px] flex items-center gap-1 shrink-0"
                          >
                            <Check className="w-3 h-3" />
                            <span>Fix</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3D BOOK PAGE CURL MODE & CONTINUOUS SCROLL MODE */}
          {(docMode === '3d_page_curl' || docMode === 'scroll') && (
            <div className="bg-[var(--canvas-bg)] py-2 sm:py-4 relative flex flex-col justify-between min-h-[560px]">
              {/* Subtle Quick-Fix Link Row */}
              <div className="max-w-[740px] w-full mx-auto flex items-center justify-between gap-2 mb-4 px-1 text-xs text-[var(--ink-muted)]">
                <span>
                  {docMode === '3d_page_curl' ? '3D Page View' : 'Continuous Scroll'} · Hover any line to play or adjust its voice
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (data.script_segments.length > 0) {
                      openInspector(data.script_segments[0]);
                    }
                  }}
                  className="text-[var(--accent)] hover:underline font-medium flex items-center gap-1 shrink-0"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Voice Inspector</span>
                </button>
              </div>

              {/* Paper Sheet */}
              <div className="w-full max-w-[740px] mx-auto my-auto relative">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={docMode === '3d_page_curl' ? `page_${currentPage}` : 'scroll_view'}
                    initial={{ opacity: 0, rotateY: docMode === '3d_page_curl' ? -6 : 0 }}
                    animate={{ opacity: 1, rotateY: 0 }}
                    exit={{ opacity: 0, rotateY: docMode === '3d_page_curl' ? 6 : 0 }}
                    transition={{ duration: 0.3, ease: 'easeOut' }}
                    className={`bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-2xl px-6 sm:px-12 py-10 sm:py-12 relative ${
                      docMode === '3d_page_curl'
                        ? 'shadow-[0_18px_45px_-20px_rgba(0,0,0,0.28)] dark:shadow-[0_22px_55px_-16px_rgba(0,0,0,0.75)]'
                        : 'shadow-[0_6px_28px_-18px_rgba(0,0,0,0.18)]'
                    }`}
                  >
                    {/* Subtle book spine crease in 3D mode */}
                    {docMode === '3d_page_curl' && (
                      <div className="absolute left-0 top-0 bottom-0 w-4 bg-gradient-to-r from-black/[0.06] dark:from-black/30 via-transparent to-transparent rounded-l-2xl pointer-events-none" />
                    )}

                    {/* Chapter Header on Page 1 or Scroll */}
                    {(docMode === 'scroll' || currentPage === 1) && (
                      <header className="mb-9 pb-6 border-b border-[var(--hairline)] text-center">
                        <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--ink-muted)] font-medium">
                          {data.book_metadata.genre}
                        </p>
                        <h1 className="font-manuscript text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)] mt-2 tracking-tight">
                          {data.book_metadata.title}
                        </h1>
                      </header>
                    )}

                    {/* Reading Paragraphs */}
                    <div className="space-y-6 font-manuscript text-[17px] sm:text-[18px] text-[var(--ink-primary)] leading-[1.8]">
                      {currentSegments.map((segment) => {
                        const isSFX = segment.type === 'sound_effect';
                        const speaker = isSFX
                          ? { name: 'Sound Effect', color: '#B8860B' }
                          : getSpeakerInfo(segment.character_id);

                        const isPlayingThis = activeSegmentPlaying === segment.segment_id;
                        const isSynthThis = isSynthesizing === segment.segment_id;

                        if (isSFX) {
                          return (
                            <div
                              key={segment.segment_id}
                              className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-[var(--canvas-bg)] border border-[var(--hairline)] text-sm my-3"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <Radio className="w-4 h-4 text-[var(--accent)] shrink-0" />
                                <span className="font-manuscript italic text-[var(--ink-secondary)] truncate">
                                  {segment.sfx_prompt || segment.text}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => playSegmentAudio(segment)}
                                disabled={isSynthThis}
                                className="h-7 px-2.5 rounded-md border border-[var(--hairline)] bg-[var(--surface-bg)] hover:border-[var(--accent)] text-[var(--ink-primary)] font-ui font-medium text-[11px] flex items-center gap-1 shrink-0 transition-colors"
                              >
                                {isSynthThis ? (
                                  <RefreshCw className="w-3 h-3 animate-spin text-[var(--accent)]" />
                                ) : (
                                  <Volume2 className="w-3 h-3 text-[var(--accent)]" />
                                )}
                                <span>Play SFX</span>
                              </button>
                            </div>
                          );
                        }

                        const globalIdx = data.script_segments.findIndex(
                          (s) => s.segment_id === segment.segment_id
                        );
                        const isPlayingFromHere = isContinuousPlaying && continuousIndex === globalIdx;

                        return (
                          <div
                            key={segment.segment_id}
                            className={`rounded-xl px-3 py-2 -mx-3 transition-colors relative group ${
                              isPlayingThis
                                ? 'bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]/30'
                                : 'hover:bg-[var(--surface-muted)]/60'
                            }`}
                          >
                            {(() => {
                              const parts = parseSegmentToParts(segment.text, segment.type);
                              const narratorSpeaker = getSpeakerInfo('char_narrator_master');

                              return (
                                <div className="space-y-2">
                                  <p
                                    onClick={() => openInspector(segment)}
                                    title="Click paragraph to inspect speaker & voice"
                                    className="font-manuscript text-[var(--ink-primary)] leading-[1.85] cursor-pointer"
                                  >
                                    {parts.map((part, pIdx) => {
                                      const isVoice = part.type === 'voice_line';
                                      const activeColor = isVoice ? speaker.color : narratorSpeaker.color;
                                      const activeName = isVoice ? speaker.name : narratorSpeaker.name;
                                      const isHighlighted = isVoice
                                        ? showHighlightsInReadMode
                                        : showHighlightsInReadMode || hoveredCharacterId === 'char_narrator_master';

                                      return (
                                        <span
                                          key={pIdx}
                                          className={`inline transition-colors rounded-md ${
                                            isHighlighted ? 'px-1.5 py-0.5 mx-0.5 border' : ''
                                          }`}
                                          style={{
                                            backgroundColor: isHighlighted ? `${activeColor}1A` : 'transparent',
                                            borderColor: isHighlighted ? `${activeColor}45` : 'transparent',
                                            color: 'var(--ink-primary)',
                                          }}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            openInspector(segment);
                                          }}
                                          onMouseEnter={(e) => {
                                            setHoveredCharacterId(isVoice ? segment.character_id : 'char_narrator_master');
                                            setTooltipPos({ x: e.clientX, y: e.clientY });
                                          }}
                                          onMouseLeave={() => setHoveredCharacterId(null)}
                                        >
                                          {showHighlightsInReadMode && (
                                            <span
                                              style={{
                                                backgroundColor: `${activeColor}24`,
                                                color: activeColor,
                                              }}
                                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-ui font-semibold mr-1.5 select-none align-baseline"
                                            >
                                              <span
                                                className="w-1.5 h-1.5 rounded-full inline-block"
                                                style={{ backgroundColor: activeColor }}
                                              />
                                              {activeName}
                                            </span>
                                          )}
                                          {part.quotedText}
                                        </span>
                                      );
                                    })}
                                  </p>

                                  {/* Subtle hover toolbar directly under paragraph */}
                                  <div className="flex items-center justify-end gap-1.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity font-ui">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openInspector(segment);
                                      }}
                                      className="h-7 px-2 rounded-md border border-[var(--hairline)] bg-[var(--surface-bg)] hover:border-[var(--accent)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] text-[11px] font-medium flex items-center gap-1 transition-colors"
                                      title="Fix Voice & Speaker"
                                    >
                                      <Sliders className="w-3 h-3" />
                                      <span>Voice</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        playSegmentAudio(segment);
                                      }}
                                      disabled={isSynthThis}
                                      className="h-7 px-2 rounded-md border border-[var(--hairline)] bg-[var(--surface-bg)] hover:border-[var(--accent)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] text-[11px] font-medium flex items-center gap-1 transition-colors"
                                      title="Play single line"
                                    >
                                      {isSynthThis ? (
                                        <RefreshCw className="w-3 h-3 animate-spin text-[var(--accent)]" />
                                      ) : (
                                        <Volume2 className="w-3 h-3 text-[var(--accent)]" />
                                      )}
                                      <span>Line</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (globalIdx !== -1) startContinuousReading(globalIdx);
                                      }}
                                      className={`h-7 px-2.5 rounded-md text-[11px] font-medium flex items-center gap-1 transition-colors ${
                                        isPlayingFromHere
                                          ? 'bg-rose-600 text-white'
                                          : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)]'
                                      }`}
                                      title="Play continuous narration starting from this sentence"
                                    >
                                      {isPlayingFromHere ? (
                                        <Pause className="w-3 h-3 fill-current" />
                                      ) : (
                                        <PlayCircle className="w-3 h-3" />
                                      )}
                                      <span>{isPlayingFromHere ? 'Playing' : 'Play From Here'}</span>
                                    </button>
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        );
                      })}
                    </div>

                    {docMode === '3d_page_curl' && (
                      <div className="mt-10 pt-4 border-t border-[var(--hairline)] flex justify-between items-center text-[11px] font-ui text-[var(--ink-muted)]">
                        <span className="truncate">{data.book_metadata.title}</span>
                        <span className="font-stats shrink-0">
                          Page {currentPage} of {totalPages}
                        </span>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>

                {docMode === '3d_page_curl' && totalPages > 1 && (
                  <div className="flex items-center justify-between mt-6">
                    <button
                      type="button"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="h-9 flex items-center gap-1.5 px-3.5 rounded-lg bg-[var(--surface-bg)] border border-[var(--hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--ink-muted)]/60 disabled:opacity-35 text-xs font-medium transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Previous</span>
                    </button>

                    <div className="text-xs font-stats text-[var(--ink-muted)]">
                      {currentPage} / {totalPages}
                    </div>

                    <button
                      type="button"
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="h-9 flex items-center gap-1.5 px-3.5 rounded-lg bg-[var(--surface-bg)] border border-[var(--hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--ink-muted)]/60 disabled:opacity-35 text-xs font-medium transition-colors"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT SIDEBAR: Editorial Feedback Panel */}
        {showRightSidebar && (
          <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
            <div className="bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-xl p-4 shadow-[0_2px_12px_-6px_rgba(0,0,0,0.08)] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-[var(--ink-muted)] uppercase tracking-[0.08em] block">
                    Story Score
                  </span>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-2xl font-semibold text-[var(--accent)] font-stats">
                      {overallScore}
                    </span>
                    <span className="text-xs text-[var(--ink-muted)] font-stats">/ 100</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRunGrammarlyAnalysis}
                  disabled={isAnalyzing}
                  className="h-8 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] font-medium text-xs transition-colors flex items-center gap-1.5 disabled:opacity-60"
                >
                  {isAnalyzing ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>Scan Story</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg p-2.5">
                  <span className="text-[10px] text-[var(--ink-muted)] block">Readability</span>
                  <span className="text-[var(--ink-primary)] text-[11px] font-medium truncate block mt-0.5">
                    {readabilityGrade}
                  </span>
                </div>
                <div className="bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg p-2.5">
                  <span className="text-[10px] text-[var(--ink-muted)] block">Applied Fixes</span>
                  <span className="text-[var(--accent)] text-[11px] font-semibold font-stats block mt-0.5">
                    {appliedCount}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {['all', 'voice_prompt', 'pacing', 'speaker_tag', 'clarity'].map((cat) => (
                <button
                  type="button"
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors border ${
                    activeCategory === cat
                      ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-contrast)]'
                      : 'bg-[var(--surface-bg)] border-[var(--hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {cat === 'all'
                    ? `All (${suggestions.length})`
                    : cat === 'voice_prompt'
                    ? 'Voice'
                    : cat === 'pacing'
                    ? 'Pacing'
                    : cat === 'speaker_tag'
                    ? 'Tags'
                    : 'Clarity'}
                </button>
              ))}
            </div>

            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-0.5">
              <AnimatePresence>
                {filteredSuggestions.length === 0 ? (
                  <div className="bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-xl p-6 text-center space-y-1.5">
                    <CheckCircle2 className="w-5 h-5 text-[var(--accent)] mx-auto" />
                    <p className="font-medium text-xs text-[var(--ink-primary)]">
                      No active suggestions
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      Your manuscript text and voice prompts look clean.
                    </p>
                  </div>
                ) : (
                  filteredSuggestions.map((sug) => (
                    <motion.div
                      key={sug.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.97 }}
                      className="bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-xl p-3.5 space-y-2 shadow-[0_2px_10px_-6px_rgba(0,0,0,0.06)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-semibold text-xs text-[var(--ink-primary)] truncate">
                          {sug.title}
                        </h4>
                        <span className="text-[10px] font-medium capitalize text-[var(--ink-muted)] shrink-0">
                          {sug.severity}
                        </span>
                      </div>

                      <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
                        {sug.description}
                      </p>

                      {sug.suggested_voice_prompt && (
                        <div className="bg-[var(--canvas-bg)] p-2.5 rounded-lg border border-[var(--hairline)] text-[11px]">
                          <span className="text-[10px] font-medium text-[var(--ink-muted)] block mb-0.5">
                            Suggested voice prompt
                          </span>
                          <p className="text-[var(--ink-primary)] italic">
                            "{sug.suggested_voice_prompt}"
                          </p>
                        </div>
                      )}

                      {sug.replacement_text && (
                        <div className="bg-[var(--canvas-bg)] p-2.5 rounded-lg border border-[var(--hairline)] text-[11px] space-y-1">
                          <div className="text-rose-600 dark:text-rose-400 line-through">
                            {sug.original_text}
                          </div>
                          <div className="text-[var(--accent)] font-medium">
                            {sug.replacement_text}
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => setSuggestions((prev) => prev.filter((s) => s.id !== sug.id))}
                          className="text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] font-medium flex items-center gap-1"
                        >
                          <X className="w-3 h-3" />
                          <span>Dismiss</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleApplySuggestion(sug)}
                          className="h-7 px-2.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] font-medium text-[11px] flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" />
                          <span>Apply Fix</span>
                        </button>
                      </div>
                    </motion.div>
                  ))
                )}
              </AnimatePresence>
            </div>
          </div>
        )}
      </div>

      {/* Speaker Hover Tooltip */}
      <AnimatePresence>
        {activeHoveredSpeaker && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="fixed z-50 w-72 bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-xl p-3.5 shadow-xl text-[var(--ink-primary)] pointer-events-none"
            style={{
              top: Math.min(window.innerHeight - 280, Math.max(20, (tooltipPos?.y || 200) - 140)),
              left: Math.min(window.innerWidth - 300, Math.max(20, (tooltipPos?.x || 200) + 18)),
            }}
          >
            <div className="flex items-start gap-2.5 mb-2.5">
              {renderAvatar(activeHoveredSpeaker.avatar, activeHoveredSpeaker.name, activeHoveredSpeaker.color, 'w-9 h-9')}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-semibold text-xs text-[var(--ink-primary)] truncate">
                    {activeHoveredSpeaker.name}
                  </h4>
                  <span
                    className="text-[10px] font-medium shrink-0"
                    style={{ color: activeHoveredSpeaker.color }}
                  >
                    {activeHoveredSpeaker.role}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                  Voice: <span className="text-[var(--ink-primary)] font-medium">{activeHoveredSpeaker.voice}</span>
                </p>
              </div>
            </div>

            <div className="space-y-1.5 text-[11px]">
              <div className="bg-[var(--canvas-bg)] p-2 rounded-lg border border-[var(--hairline)]">
                <span className="text-[10px] text-[var(--ink-muted)] block mb-0.5">Voice direction</span>
                <p className="text-[var(--ink-secondary)] italic">"{activeHoveredSpeaker.voiceStylePrompt}"</p>
              </div>
              {activeHoveredSpeaker.notes && (
                <div className="bg-[var(--canvas-bg)] p-2 rounded-lg border border-[var(--hairline)]">
                  <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)] mb-0.5">
                    <span>Notes</span>
                    <span className="flex items-center gap-0.5">
                      <Lock className="w-2.5 h-2.5" /> Reference
                    </span>
                  </div>
                  <p className="text-[var(--ink-secondary)] leading-snug line-clamp-3">
                    {activeHoveredSpeaker.notes}
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Character Card Inspector Modal */}
      <AnimatePresence>
        {selectedCharacterModalId && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
            onClick={() => setSelectedCharacterModalId(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-2xl p-6 shadow-2xl w-full max-w-lg space-y-5 text-[var(--ink-primary)] relative max-h-[90vh] overflow-y-auto"
            >
              {(() => {
                const isNarrator = selectedCharacterModalId === 'char_narrator_master';
                const char = isNarrator
                  ? {
                      character_id: 'char_narrator_master',
                      identity: {
                        name: data.narrator_card.identity.name,
                        role: data.narrator_card.identity.role,
                        avatar_url: data.narrator_card.identity.avatar_url,
                        highlight_color: data.narrator_card.identity.highlight_color || '#5865C4',
                      },
                      audio_config: {
                        base_va_id: data.narrator_card.audio_config.base_va_id,
                        voice_style_prompt: data.narrator_card.audio_config.voice_style_prompt,
                      },
                      world_building_notes: data.narrator_card.narrative_notes,
                    }
                  : data.character_cards.find((c) => c.character_id === selectedCharacterModalId);

                if (!char) return null;

                const COLOR_PRESETS = [
                  '#2E6B62',
                  '#C06546',
                  '#5865C4',
                  '#B8860B',
                  '#9D4E7B',
                  '#4A7C9B',
                  '#A64B4B',
                ];

                return (
                  <div className="space-y-5">
                    <div className="flex items-start justify-between border-b border-[var(--hairline)] pb-4">
                      <div className="flex items-center gap-3">
                        {renderAvatar(char.identity.avatar_url, char.identity.name, char.identity.highlight_color, 'w-11 h-11')}
                        <div>
                          <h3 className="font-manuscript font-semibold text-lg text-[var(--ink-primary)]">
                            {char.identity.name}
                          </h3>
                          <p className="text-xs text-[var(--ink-muted)]">{char.identity.role}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedCharacterModalId(null)}
                        className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-[var(--ink-secondary)] block">
                          Name
                        </label>
                        <input
                          type="text"
                          value={char.identity.name}
                          onChange={(e) =>
                            handleSaveModalCharacter(char.character_id, { name: e.target.value })
                          }
                          className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-[var(--ink-secondary)] block">
                          Highlight Color
                        </label>
                        <div className="flex items-center gap-2 pt-1">
                          {COLOR_PRESETS.map((color) => (
                            <button
                              type="button"
                              key={color}
                              onClick={() =>
                                handleSaveModalCharacter(char.character_id, { color })
                              }
                              className={`w-6 h-6 rounded-full transition-transform ${
                                char.identity.highlight_color === color
                                  ? 'scale-110 ring-2 ring-[var(--ink-primary)] ring-offset-2 ring-offset-[var(--surface-bg)]'
                                  : 'opacity-80 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: color }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-medium text-[var(--ink-secondary)] block">
                          Voice Model
                        </label>
                        {!isNarrator ? (
                          <button
                            type="button"
                            onClick={() => {
                              handleSaveModalCharacter(char.character_id, {
                                voice: data.narrator_card.audio_config.base_va_id,
                                voiceStylePrompt: data.narrator_card.audio_config.voice_style_prompt,
                              });
                              setSuccessMsg(`Copied narrator voice (${data.narrator_card.audio_config.base_va_id}) to ${char.identity.name}.`);
                              setTimeout(() => setSuccessMsg(null), 3000);
                            }}
                            className="text-[11px] font-medium text-[var(--accent)] hover:underline flex items-center gap-1"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>Use Narrator Voice</span>
                          </button>
                        ) : (
                          data.character_cards.length > 0 && (
                            <button
                              type="button"
                              onClick={() => handleApplyNarratorVoiceToCharacter()}
                              className="text-[11px] font-medium text-[var(--accent)] hover:underline flex items-center gap-1"
                            >
                              <Sparkles className="w-3 h-3" />
                              <span>Apply to {data.character_cards[0]?.identity.name}</span>
                            </button>
                          )
                        )}
                      </div>
                      <select
                        value={char.audio_config.base_va_id}
                        onChange={(e) =>
                          handleSaveModalCharacter(char.character_id, { voice: e.target.value })
                        }
                        className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                      >
                        {PREBUILT_VOICES.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name} ({v.gender}) — {v.description}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[var(--ink-secondary)] block">
                        Voice Direction
                      </label>
                      <textarea
                        value={char.audio_config.voice_style_prompt}
                        onChange={(e) =>
                          handleSaveModalCharacter(char.character_id, {
                            voiceStylePrompt: e.target.value,
                          })
                        }
                        rows={3}
                        className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg p-3 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)] leading-relaxed resize-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-[var(--ink-secondary)] block">
                          Character Notes
                        </label>
                        <span className="text-[10px] text-[var(--ink-muted)] flex items-center gap-1">
                          <Lock className="w-2.5 h-2.5" /> Reference only
                        </span>
                      </div>
                      <textarea
                        value={char.world_building_notes}
                        onChange={(e) =>
                          handleSaveModalCharacter(char.character_id, { notes: e.target.value })
                        }
                        rows={3}
                        placeholder="Lore, backstory, age, motivations…"
                        className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg p-3 text-xs text-[var(--ink-secondary)] focus:outline-none focus:border-[var(--accent)] leading-relaxed resize-none"
                      />
                    </div>

                    <div className="flex items-center justify-end pt-3 border-t border-[var(--hairline)]">
                      <button
                        type="button"
                        onClick={() => setSelectedCharacterModalId(null)}
                        className="h-9 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] font-semibold text-xs flex items-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Done</span>
                      </button>
                    </div>
                  </div>
                );
              })()}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* VOICE & SPEAKER INSPECTOR DRAWER */}
      <AnimatePresence>
        {inspectorSegmentId !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs z-50 flex justify-end"
            onClick={() => {
              handleSaveInspectorChanges();
              setInspectorSegmentId(null);
            }}
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 260 }}
              className="w-full max-w-md h-full bg-[var(--surface-bg)] border-l border-[var(--hairline)] shadow-2xl flex flex-col justify-between overflow-y-auto p-5 sm:p-6 space-y-5 text-[var(--ink-primary)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="space-y-4 pb-4 border-b border-[var(--hairline)]">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-manuscript text-lg font-semibold text-[var(--ink-primary)]">
                      Voice & Speaker Inspector
                    </h3>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Reassign speaker, adjust tone, or start reading here.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      handleSaveInspectorChanges();
                      setInspectorSegmentId(null);
                    }}
                    className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]"
                    title="Close Inspector"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Segment Navigation */}
                <div className="flex items-center justify-between bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg p-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => handleInspectorNavigate('prev')}
                    disabled={
                      data.script_segments.findIndex((s) => s.segment_id === inspectorSegmentId) <= 0
                    }
                    className="flex items-center gap-1 px-2.5 py-1 rounded-md hover:bg-[var(--surface-muted)] disabled:opacity-30 text-[var(--ink-secondary)] font-medium"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>

                  <span className="font-stats text-[var(--ink-muted)] text-xs">
                    Line {data.script_segments.findIndex((s) => s.segment_id === inspectorSegmentId) + 1} / {data.script_segments.length}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleInspectorNavigate('next')}
                    disabled={
                      data.script_segments.findIndex((s) => s.segment_id === inspectorSegmentId) >=
                      data.script_segments.length - 1
                    }
                    className="flex items-center gap-1 px-2.5 py-1 rounded-md hover:bg-[var(--surface-muted)] disabled:opacity-30 text-[var(--ink-secondary)] font-medium"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Continuous Play From Here */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const idx = data.script_segments.findIndex((s) => s.segment_id === inspectorSegmentId);
                      if (idx !== -1) startContinuousReading(idx);
                    }}
                    className={`flex-1 h-9 px-3 rounded-lg font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors ${
                      isContinuousPlaying &&
                      continuousIndex === data.script_segments.findIndex((s) => s.segment_id === inspectorSegmentId)
                        ? 'bg-rose-600 hover:bg-rose-500 text-white'
                        : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)]'
                    }`}
                  >
                    {isContinuousPlaying &&
                    continuousIndex === data.script_segments.findIndex((s) => s.segment_id === inspectorSegmentId) ? (
                      <>
                        <Pause className="w-3.5 h-3.5 fill-current" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>Play From Here</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const seg = data.script_segments.find((s) => s.segment_id === inspectorSegmentId);
                      if (seg) playSegmentAudio(seg);
                    }}
                    disabled={isSynthesizing === inspectorSegmentId}
                    className="h-9 px-3 rounded-lg bg-[var(--canvas-bg)] border border-[var(--hairline)] hover:border-[var(--accent)] text-[var(--ink-primary)] font-medium text-xs flex items-center gap-1.5 shrink-0"
                  >
                    {isSynthesizing === inspectorSegmentId ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                    )}
                    <span>Line</span>
                  </button>
                </div>
              </div>

              <div className="space-y-5 flex-1 overflow-y-auto pr-0.5">
                {/* Segment Type */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-[var(--ink-muted)] block">
                    Segment Type
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'dialogue', label: 'Dialogue' },
                        { id: 'narration', label: 'Narration' },
                        { id: 'sound_effect', label: 'Sound Effect' },
                      ] as const
                    ).map((item) => (
                      <button
                        type="button"
                        key={item.id}
                        onClick={() => {
                          setInspectorType(item.id);
                          if (item.id === 'dialogue' && inspectorSpeakerId === 'char_narrator_master' && data.character_cards.length > 0) {
                            setInspectorSpeakerId(data.character_cards[0].character_id);
                          }
                          if (item.id === 'narration') {
                            handleInspectorSpeakerChange('char_narrator_master');
                          }
                        }}
                        className={`py-2 px-2 rounded-lg border text-xs font-medium transition-colors ${
                          inspectorType === item.id
                            ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                            : 'bg-[var(--canvas-bg)] border-[var(--hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Assigned Speaker */}
                {inspectorType !== 'sound_effect' && (
                  <div className="space-y-2">
                    <label className="text-[11px] font-medium text-[var(--ink-muted)] block">
                      Assigned Speaker
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-0.5">
                      <button
                        type="button"
                        onClick={() => handleInspectorSpeakerChange('char_narrator_master')}
                        className={`p-2 rounded-lg border text-left transition-colors flex items-center gap-2 ${
                          inspectorSpeakerId === 'char_narrator_master'
                            ? 'bg-[var(--accent-soft)] border-[var(--accent)]'
                            : 'bg-[var(--canvas-bg)] border-[var(--hairline)] hover:border-[var(--ink-muted)]/50'
                        }`}
                      >
                        {renderAvatar(
                          data.narrator_card.identity.avatar_url,
                          data.narrator_card.identity.name,
                          data.narrator_card.identity.highlight_color || '#5865C4',
                          'w-7 h-7'
                        )}
                        <div className="min-w-0 flex-1">
                          <span className="text-xs font-semibold text-[var(--ink-primary)] block truncate">
                            {data.narrator_card.identity.name}
                          </span>
                          <span className="text-[10px] text-[var(--ink-muted)] block truncate">
                            Narrator
                          </span>
                        </div>
                        {inspectorSpeakerId === 'char_narrator_master' && (
                          <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                        )}
                      </button>

                      {data.character_cards.map((char) => {
                        const isSelected = inspectorSpeakerId === char.character_id;
                        return (
                          <button
                            type="button"
                            key={char.character_id}
                            onClick={() => handleInspectorSpeakerChange(char.character_id)}
                            className={`p-2 rounded-lg border text-left transition-colors flex items-center gap-2 ${
                              isSelected
                                ? 'bg-[var(--accent-soft)] border-[var(--accent)]'
                                : 'bg-[var(--canvas-bg)] border-[var(--hairline)] hover:border-[var(--ink-muted)]/50'
                            }`}
                          >
                            {renderAvatar(char.identity.avatar_url, char.identity.name, char.identity.highlight_color, 'w-7 h-7')}
                            <div className="min-w-0 flex-1">
                              <span
                                className="text-xs font-semibold block truncate"
                                style={{ color: char.identity.highlight_color }}
                              >
                                {char.identity.name}
                              </span>
                              <span className="text-[10px] text-[var(--ink-muted)] block truncate">
                                {char.identity.role}
                              </span>
                            </div>
                            {isSelected && <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Voice Model */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-medium text-[var(--ink-muted)] block">
                      Voice Model
                    </label>
                    {inspectorSpeakerId !== 'char_narrator_master' ? (
                      <button
                        type="button"
                        onClick={() => {
                          const nVoice = data.narrator_card.audio_config.base_va_id;
                          const nPrompt = data.narrator_card.audio_config.voice_style_prompt;
                          setInspectorVoice(nVoice);
                          setInspectorStylePrompt(nPrompt);
                          handleApplyNarratorVoiceToCharacter(inspectorSpeakerId);
                        }}
                        className="text-[11px] font-medium text-[var(--accent)] hover:underline flex items-center gap-1"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Use Narrator Voice</span>
                      </button>
                    ) : (
                      data.character_cards.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleApplyNarratorVoiceToCharacter()}
                          className="text-[11px] font-medium text-[var(--accent)] hover:underline flex items-center gap-1"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Apply to Main Char</span>
                        </button>
                      )
                    )}
                  </div>
                  <select
                    value={inspectorVoice}
                    onChange={(e) => setInspectorVoice(e.target.value)}
                    className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                  >
                    {PREBUILT_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.gender}) — {v.description}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Performance Prompt */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-[var(--ink-muted)] block">
                    Voice Direction
                  </label>
                  <textarea
                    value={inspectorStylePrompt}
                    onChange={(e) => setInspectorStylePrompt(e.target.value)}
                    rows={2}
                    placeholder="e.g. Whispered with quiet tension…"
                    className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg p-2.5 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)] leading-relaxed resize-none"
                  />

                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {[
                      'Whispered & Tense',
                      'Dramatic Narration',
                      'Fast & Energetic',
                      'Commanding & Deep',
                      'Warm Storybook',
                    ].map((preset) => (
                      <button
                        type="button"
                        key={preset}
                        onClick={() => setInspectorStylePrompt(preset)}
                        className="px-2 py-0.5 rounded-md bg-[var(--canvas-bg)] hover:bg-[var(--accent-soft)] border border-[var(--hairline)] text-[10px] text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors"
                      >
                        + {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Script Content */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-[var(--ink-muted)] block">
                    Line Text
                  </label>
                  <textarea
                    value={inspectorText}
                    onChange={(e) => setInspectorText(e.target.value)}
                    rows={4}
                    className="w-full bg-[var(--canvas-bg)] border border-[var(--hairline)] rounded-lg p-3 text-sm font-manuscript text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)] leading-relaxed resize-none"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--hairline)] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleTestInspectorAudio}
                  disabled={isTestingInspectorAudio}
                  className="h-9 px-3.5 rounded-lg bg-[var(--canvas-bg)] border border-[var(--hairline)] hover:border-[var(--accent)] text-[var(--ink-primary)] font-medium text-xs flex items-center gap-1.5"
                >
                  {isTestingInspectorAudio ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                  )}
                  <span>Test Audio</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleSaveInspectorChanges();
                    setInspectorSegmentId(null);
                  }}
                  className="h-9 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] font-semibold text-xs flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save & Apply</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Auto-Play Mini Controller */}
      <AnimatePresence>
        {(isContinuousPlaying || activeSegmentPlaying !== null) && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 bg-[var(--surface-bg)]/95 backdrop-blur-md border border-[var(--hairline)] rounded-xl px-4 py-2.5 shadow-xl flex items-center gap-4 max-w-xl w-[92vw]"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-8 h-8 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
                <Volume2 className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                    {data.script_segments[continuousIndex]?.type === 'sound_effect'
                      ? 'Sound Effect'
                      : getSpeakerInfo(data.script_segments[continuousIndex]?.character_id || 'char_narrator_master').name}
                  </span>
                  <span className="text-[11px] font-stats text-[var(--ink-muted)] shrink-0">
                    {continuousIndex + 1} / {data.script_segments.length}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ink-secondary)] font-manuscript truncate">
                  {data.script_segments[continuousIndex]?.text || 'Synthesizing…'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (continuousIndex > 0) playSegmentAtIndex(continuousIndex - 1);
                }}
                disabled={continuousIndex === 0}
                className="p-1.5 rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] disabled:opacity-30"
                title="Previous Line"
              >
                <SkipBack className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (isContinuousPlaying) {
                    if (audioElement) audioElement.pause();
                    isContinuousRef.current = false;
                    setIsContinuousPlaying(false);
                  } else {
                    isContinuousRef.current = true;
                    setIsContinuousPlaying(true);
                    playSegmentAtIndex(continuousIndex);
                  }
                }}
                className="p-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] transition-colors"
                title={isContinuousPlaying ? 'Pause' : 'Resume'}
              >
                {isContinuousPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (continuousIndex < data.script_segments.length - 1) playSegmentAtIndex(continuousIndex + 1);
                }}
                disabled={continuousIndex === data.script_segments.length - 1}
                className="p-1.5 rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] disabled:opacity-30"
                title="Next Line"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (audioElement) audioElement.pause();
                  isContinuousRef.current = false;
                  setIsContinuousPlaying(false);
                  setActiveSegmentPlaying(null);
                }}
                className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-rose-600 hover:bg-rose-500/10 ml-1"
                title="Stop Audio"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Audio Clips Slide-Over Drawer */}
      <AnimatePresence>
        {showClipsDrawer && (
          <div
            className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex justify-end"
            onClick={() => setShowClipsDrawer(false)}
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl h-full bg-[var(--canvas-bg)] border-l border-[var(--hairline)] shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-[var(--hairline)] flex items-center justify-between shrink-0">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)] flex items-center gap-2">
                  <Headphones className="w-4 h-4 text-[var(--accent)]" />
                  <span>Book Audio Clips</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowClipsDrawer(false)}
                  className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]"
                  aria-label="Close audio clips drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-6">
                <AudioLibrary
                  history={audioHistory}
                  onDeleteClip={(id) => onDeleteAudioClip?.(id)}
                  onClearLibrary={() => onClearAudioLibrary?.()}
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
