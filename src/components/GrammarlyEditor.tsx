import React, { useState, useEffect } from 'react';
import { BookStudioData, GrammarlySuggestion, ScriptSegment } from '../types';
import { Sparkles, Wand2, RefreshCw, CheckCircle2, AlertCircle, Volume2, UserCheck, Zap, FileText, Check, X, ShieldAlert, Sliders, Play } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface GrammarlyEditorProps {
  data: BookStudioData;
  onUpdateData: (newData: BookStudioData) => void;
  onNavigateToReader: () => void;
}

const DEFAULT_SUGGESTIONS: GrammarlySuggestion[] = [
  {
    id: 'sug_1',
    type: 'voice_prompt',
    severity: 'high',
    title: 'High Tension Emotion Detected',
    description: 'Line 2 ("Did you hear that sound coming from behind the grain silo?") contains intense fear. Add a panicked, breathless voice style prompt for Maria.',
    segment_id: 2,
    original_text: 'Speaks fast and energetic, slightly higher pitch, cheerful tone',
    suggested_voice_prompt: 'Whispered, trembling with anxiety, fast nervous pace',
  },
  {
    id: 'sug_2',
    type: 'pacing',
    severity: 'medium',
    title: 'TTS Narration Pacing Optimization',
    description: 'Line 4 has a dense compound clause that may sound rushed in audio synthesis. Break into two rhythmic sentences.',
    segment_id: 4,
    original_text: 'Suddenly, a brilliant azure pulse flashed beneath the barn floorboards, illuminating the dark rafter beams with alien glyphs.',
    replacement_text: 'Suddenly, a brilliant azure pulse flashed beneath the floorboards. It illuminated the dark rafter beams with ancient alien glyphs.',
  },
  {
    id: 'sug_3',
    type: 'speaker_tag',
    severity: 'suggestion',
    title: 'Unassigned Speaker Tag',
    description: 'Line 7 contains a direct query to Dr. Vance. Confirm speaker tag assignment to Jeremy.',
    segment_id: 7,
    original_text: 'Dr. Vance? How did you get inside the sealed perimeter?',
    suggested_character_id: 'char_02',
  },
];

export const GrammarlyEditor: React.FC<GrammarlyEditorProps> = ({
  data,
  onUpdateData,
  onNavigateToReader,
}) => {
  const [manuscriptText, setManuscriptText] = useState(() => {
    return data.script_segments.map((s) => s.text).join('\n\n');
  });

  const [suggestions, setSuggestions] = useState<GrammarlySuggestion[]>(DEFAULT_SUGGESTIONS);
  const [overallScore, setOverallScore] = useState(92);
  const [readabilityGrade, setReadabilityGrade] = useState('Grade 8 - Highly Engaging');

  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [appliedCount, setAppliedCount] = useState(0);

  const wordCount = manuscriptText.trim().split(/\s+/).filter(Boolean).length;
  const estimatedListenMins = Math.ceil(wordCount / 150) || 1;

  const handleRunAiAnalysis = async () => {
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
      if (!res.ok) throw new Error(resData.error || 'Grammarly analysis failed.');

      if (resData.suggestions && Array.isArray(resData.suggestions)) {
        setSuggestions(resData.suggestions);
      }
      if (resData.overallScore) setOverallScore(resData.overallScore);
      if (resData.readabilityGrade) setReadabilityGrade(resData.readabilityGrade);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Error running Grammarly AI analysis.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleApplySuggestion = (sug: GrammarlySuggestion) => {
    // 1. Update text if replacement provided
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

    // 2. If voice prompt suggestion, update character card voice prompt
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
    } else if (sug.suggested_voice_prompt && sug.segment_id) {
      // Find segment's character and update
      const targetSeg = data.script_segments.find((s) => s.segment_id === sug.segment_id);
      if (targetSeg) {
        updatedChars = updatedChars.map((c) =>
          c.character_id === targetSeg.character_id
            ? {
                ...c,
                audio_config: { ...c.audio_config, voice_style_prompt: sug.suggested_voice_prompt! },
              }
            : c
        );
      }
    }

    onUpdateData({
      ...data,
      character_cards: updatedChars,
      script_segments: updatedSegments,
    });

    // Remove applied suggestion
    setSuggestions((prev) => prev.filter((s) => s.id !== sug.id));
    setAppliedCount((c) => c + 1);
    setOverallScore((prev) => Math.min(100, prev + 2));
  };

  const handleDismissSuggestion = (sugId: string) => {
    setSuggestions((prev) => prev.filter((s) => s.id !== sugId));
  };

  const filteredSuggestions = suggestions.filter((s) => {
    if (activeCategory === 'all') return true;
    return s.type === activeCategory;
  });

  const getSpeakerName = (charId: string) => {
    if (charId === 'char_narrator_master') return data.narrator_card.identity.name;
    const char = data.character_cards.find((c) => c.character_id === charId);
    return char ? char.identity.name : 'Speaker';
  };

  return (
    <div className="space-y-6">
      
      {/* Grammarly Assistant Top Control Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-4">
        
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-600 via-indigo-600 to-emerald-500 p-0.5 flex items-center justify-center shadow-lg shadow-purple-600/30 shrink-0">
            <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-purple-400" />
            </div>
          </div>

          <div>
            <div className="flex items-center space-x-2">
              <h2 className="font-bold text-slate-100 text-base sm:text-lg">
                Grammarly AI Voice & Script Assistant
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                Live Inspector
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Real-time manuscript readability, dialogue emotional voice prompts, and TTS pacing optimizer
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center space-x-3 w-full md:w-auto justify-end">
          <button
            onClick={handleRunAiAnalysis}
            disabled={isAnalyzing}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-purple-600/30 transition-all flex items-center space-x-2 disabled:opacity-50"
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Evaluating Manuscript...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                <span>Run Gemini Voice Analysis</span>
              </>
            )}
          </button>

          <button
            onClick={onNavigateToReader}
            className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shadow-lg shadow-amber-600/30 transition-all flex items-center space-x-1.5"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Launch 3D Reader</span>
          </button>
        </div>

      </div>

      {/* Main Grammarly Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left / Center: Manuscript Canvas (7 cols) */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-6 flex flex-col justify-between">
          
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center space-x-1.5">
                <FileText className="w-4 h-4 text-indigo-400" />
                <span>Manuscript Canvas & Script Lines</span>
              </span>

              <div className="text-[11px] text-slate-400 font-mono">
                {wordCount} words • ~{estimatedListenMins} min listen time
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Script Segments with Grammarly-style Inline Highlights */}
            <div className="space-y-3 font-serif leading-relaxed text-sm">
              {data.script_segments.map((segment) => {
                const char = data.character_cards.find((c) => c.character_id === segment.character_id);
                const color = segment.type === 'narration' ? (data.narrator_card.identity.highlight_color || '#6366F1') : (char?.identity.highlight_color || '#3B82F6');
                const speakerName = getSpeakerName(segment.character_id);

                // Find matching Grammarly suggestion
                const matchingSug = suggestions.find((s) => s.segment_id === segment.segment_id);

                return (
                  <div
                    key={segment.segment_id}
                    className={`p-3.5 rounded-2xl transition-all relative border ${
                      matchingSug
                        ? 'bg-purple-950/20 border-purple-500/50 shadow-md ring-1 ring-purple-500/30'
                        : 'bg-slate-950/80 border-slate-800/80 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-sans font-semibold mb-1">
                      <span className="flex items-center space-x-1.5" style={{ color }}>
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                        <span>{speakerName}</span>
                      </span>

                      {matchingSug && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30 flex items-center space-x-1">
                          <Sparkles className="w-3 h-3 text-purple-400" />
                          <span>Grammarly Suggestion Available</span>
                        </span>
                      )}
                    </div>

                    <p className="text-slate-200">
                      {segment.type === 'dialogue'
                        ? (segment.text.startsWith('"') || segment.text.startsWith('“') ? segment.text : `"${segment.text}"`)
                        : segment.text}
                    </p>

                    {/* Inline Quick Action Callout */}
                    {matchingSug && (
                      <div className="mt-2.5 pt-2.5 border-t border-purple-500/30 flex items-center justify-between text-xs font-sans">
                        <span className="text-purple-300 text-[11px] font-medium">
                          💡 {matchingSug.title}
                        </span>
                        <button
                          onClick={() => handleApplySuggestion(matchingSug)}
                          className="px-3 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-[11px] shadow-md shadow-purple-600/30 transition-all flex items-center space-x-1"
                        >
                          <Check className="w-3 h-3" />
                          <span>Apply Fix</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="text-[11px] text-slate-500 italic border-t border-slate-800/80 pt-3">
            Tip: Click "Run Gemini Voice Analysis" to scan your manuscript for emotional voice style prompts and audio pacing fixes.
          </div>

        </div>

        {/* Right: Grammarly Assistant Panel (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Top Score Gauge Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-xl pointer-events-none" />

            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Overall Story Performance Score
                </span>
                <h3 className="text-2xl font-extrabold text-slate-100 flex items-center space-x-2">
                  <span className="text-emerald-400 font-mono">{overallScore}</span>
                  <span className="text-xs text-slate-400 font-normal">/ 100</span>
                </h3>
              </div>

              {/* Radial Meter Visual */}
              <div className="w-14 h-14 rounded-full border-4 border-emerald-500/20 border-t-emerald-400 flex items-center justify-center font-bold text-emerald-300 text-sm shadow-lg shadow-emerald-500/10">
                {overallScore}%
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-semibold pt-1">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                <span className="text-[10px] text-slate-500 block">Readability Grade</span>
                <span className="text-slate-200 text-xs">{readabilityGrade}</span>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                <span className="text-[10px] text-slate-500 block">Applied Improvements</span>
                <span className="text-emerald-400 text-xs font-bold">{appliedCount} Fixed</span>
              </div>
            </div>
          </div>

          {/* Suggestion Filter Tabs */}
          <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar pb-1">
            {['all', 'voice_prompt', 'pacing', 'speaker_tag', 'clarity'].map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize whitespace-nowrap transition-all ${
                  activeCategory === cat
                    ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                    : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat === 'all'
                  ? `All (${suggestions.length})`
                  : cat === 'voice_prompt'
                  ? '🎙️ Voice Prompts'
                  : cat === 'pacing'
                  ? '⚡ Pacing'
                  : cat === 'speaker_tag'
                  ? '👤 Speaker Tags'
                  : '✍️ Clarity'}
              </button>
            ))}
          </div>

          {/* Suggestions List */}
          <div className="space-y-4">
            <AnimatePresence>
              {filteredSuggestions.length === 0 ? (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-400 space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                  <p className="font-semibold text-xs text-slate-200">
                    No suggestions in this category!
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Your manuscript and voice prompts are in top shape.
                  </p>
                </div>
              ) : (
                filteredSuggestions.map((sug) => (
                  <motion.div
                    key={sug.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 space-y-3 shadow-xl relative"
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center space-x-2">
                        <span className="w-2 h-2 rounded-full bg-purple-400 shrink-0" />
                        <h4 className="font-bold text-xs text-slate-100">
                          {sug.title}
                        </h4>
                      </div>

                      <span
                        className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-md ${
                          sug.severity === 'high'
                            ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                            : sug.severity === 'medium'
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                        }`}
                      >
                        {sug.severity}
                      </span>
                    </div>

                    <p className="text-xs text-slate-400 leading-relaxed">
                      {sug.description}
                    </p>

                    {/* Diff / Suggestion Box */}
                    {sug.suggested_voice_prompt && (
                      <div className="bg-slate-950 p-2.5 rounded-xl border border-purple-500/30 text-xs">
                        <span className="text-[10px] font-bold text-purple-400 uppercase tracking-wider block mb-0.5">
                          Suggested Voice Style Instruction:
                        </span>
                        <p className="text-slate-200 italic font-sans text-[11px]">
                          "{sug.suggested_voice_prompt}"
                        </p>
                      </div>
                    )}

                    {sug.replacement_text && (
                      <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-xs space-y-1">
                        <div className="text-[10px] text-rose-400 line-through">
                          {sug.original_text}
                        </div>
                        <div className="text-[10px] text-emerald-400 font-semibold">
                          {sug.replacement_text}
                        </div>
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="flex items-center justify-between pt-1">
                      <button
                        onClick={() => handleDismissSuggestion(sug.id)}
                        className="text-[11px] text-slate-500 hover:text-slate-300 font-semibold flex items-center space-x-1"
                      >
                        <X className="w-3 h-3" />
                        <span>Dismiss</span>
                      </button>

                      <button
                        onClick={() => handleApplySuggestion(sug)}
                        className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-md shadow-purple-600/30 transition-all flex items-center space-x-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Accept Suggestion</span>
                      </button>
                    </div>

                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>

        </div>

      </div>

    </div>
  );
};
