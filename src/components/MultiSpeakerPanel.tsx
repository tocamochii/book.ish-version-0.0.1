import React, { useState } from 'react';
import { PREBUILT_VOICES } from '../data/voices';
import { DialogueTurn, AudioSynthesisResult } from '../types';
import { AudioPlayer } from './AudioPlayer';
import { Users, Plus, Trash2, ArrowUp, ArrowDown, Sparkles, RefreshCw, AlertCircle, Wand2, Volume2 } from 'lucide-react';
import { motion } from 'motion/react';

interface MultiSpeakerPanelProps {
  onAudioGenerated: (result: AudioSynthesisResult) => void;
  onOpenScriptGenerator: () => void;
}

const DIALOGUE_PRESETS = [
  {
    name: '🎙️ Tech Podcast Intro',
    speakerA: { name: 'Joe', voice: 'Charon' },
    speakerB: { name: 'Jane', voice: 'Zephyr' },
    turns: [
      { speaker: 'Speaker A', text: 'Welcome back to Tech Horizon! Today we are looking at Gemini speech generation.' },
      { speaker: 'Speaker B', text: 'That is right Joe! Multi-speaker TTS allows us to render complete conversations effortlessly.' },
      { speaker: 'Speaker A', text: 'The natural pauses and expressive vocal tones make it feel like a real studio podcast!' }
    ]
  },
  {
    name: '🔬 Science Q&A',
    speakerA: { name: 'Professor', voice: 'Fenrir' },
    speakerB: { name: 'Student', voice: 'Puck' },
    turns: [
      { speaker: 'Speaker A', text: 'Light travels at nearly three hundred thousand kilometers per second in a vacuum.' },
      { speaker: 'Speaker B', text: 'Professor, does anything in the universe move faster than light?' },
      { speaker: 'Speaker A', text: 'According to Einstein’s theory of relativity, nothing with mass can exceed the speed of light.' }
    ]
  },
  {
    name: '☕ Casual Coffee Chat',
    speakerA: { name: 'Alex', voice: 'Kore' },
    speakerB: { name: 'Sam', voice: 'Puck' },
    turns: [
      { speaker: 'Speaker A', text: 'Hey Sam! Have you tried the new roast at the espresso bar downstairs?' },
      { speaker: 'Speaker B', text: 'I did this morning! The caramel notes were surprisingly smooth.' },
      { speaker: 'Speaker A', text: 'Awesome, let’s grab another cup before our afternoon team meeting!' }
    ]
  }
];

export const MultiSpeakerPanel: React.FC<MultiSpeakerPanelProps> = ({
  onAudioGenerated,
  onOpenScriptGenerator,
}) => {
  const [speakerAName, setSpeakerAName] = useState('Speaker A');
  const [speakerAVoice, setSpeakerAVoice] = useState('Kore');

  const [speakerBName, setSpeakerBName] = useState('Speaker B');
  const [speakerBVoice, setSpeakerBVoice] = useState('Puck');

  const [turns, setTurns] = useState<DialogueTurn[]>([
    {
      id: 'turn_1',
      speaker: 'Speaker A',
      voice: 'Kore',
      text: 'How is it going today Jane? Have you checked out the new Gemini TTS engine?',
    },
    {
      id: 'turn_2',
      speaker: 'Speaker B',
      voice: 'Puck',
      text: 'Not too bad Joe! It supports multi-speaker dialogues with amazing vocal accuracy.',
    },
    {
      id: 'turn_3',
      speaker: 'Speaker A',
      voice: 'Kore',
      text: 'That sounds fantastic! Let us test out a full podcast scene.',
    },
  ]);

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [currentAudioResult, setCurrentAudioResult] = useState<AudioSynthesisResult | null>(null);

  const handleAddTurn = (speakerChoice: 'Speaker A' | 'Speaker B' = 'Speaker A') => {
    const newTurn: DialogueTurn = {
      id: `turn_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      speaker: speakerChoice,
      voice: speakerChoice === 'Speaker A' ? speakerAVoice : speakerBVoice,
      text: '',
    };
    setTurns([...turns, newTurn]);
  };

  const handleRemoveTurn = (id: string) => {
    if (turns.length <= 1) return;
    setTurns(turns.filter((t) => t.id !== id));
  };

  const handleMoveTurn = (index: number, direction: 'up' | 'down') => {
    const newTurns = [...turns];
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= newTurns.length) return;
    const temp = newTurns[index];
    newTurns[index] = newTurns[targetIdx];
    newTurns[targetIdx] = temp;
    setTurns(newTurns);
  };

  const handleUpdateText = (id: string, text: string) => {
    setTurns(
      turns.map((t) => (t.id === id ? { ...t, text } : t))
    );
  };

  const handleToggleSpeaker = (id: string) => {
    setTurns(
      turns.map((t) => {
        if (t.id === id) {
          const nextSpeaker = t.speaker === 'Speaker A' ? 'Speaker B' : 'Speaker A';
          return {
            ...t,
            speaker: nextSpeaker,
            voice: nextSpeaker === 'Speaker A' ? speakerAVoice : speakerBVoice,
          };
        }
        return t;
      })
    );
  };

  const loadPreset = (preset: typeof DIALOGUE_PRESETS[0]) => {
    setSpeakerAName(preset.speakerA.name);
    setSpeakerAVoice(preset.speakerA.voice);
    setSpeakerBName(preset.speakerB.name);
    setSpeakerBVoice(preset.speakerB.voice);

    const newTurns: DialogueTurn[] = preset.turns.map((t, i) => ({
      id: `preset_turn_${i}_${Date.now()}`,
      speaker: t.speaker,
      voice: t.speaker === 'Speaker A' ? preset.speakerA.voice : preset.speakerB.voice,
      text: t.text,
    }));
    setTurns(newTurns);
  };

  const handleSynthesizeDialogue = async () => {
    const validTurns = turns.filter((t) => t.text.trim().length > 0);
    if (validTurns.length === 0) {
      setErrorMsg('Please enter dialogue text for at least one speaker turn.');
      return;
    }

    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/speech/multi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          turns: validTurns,
          speakerA: { name: speakerAName.trim() || 'Speaker A', voice: speakerAVoice },
          speakerB: { name: speakerBName.trim() || 'Speaker B', voice: speakerBVoice },
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to synthesize multi-speaker dialogue.');
      }

      const scriptPreview = validTurns.map(t => `${t.speaker === 'Speaker A' ? speakerAName : speakerBName}: ${t.text}`).join('\n');

      const resultItem: AudioSynthesisResult = {
        id: `multi_${Date.now()}`,
        title: `Dialogue: ${speakerAName} & ${speakerBName}`,
        text: scriptPreview,
        audioUrl: data.audioDataUri,
        mimeType: data.mimeType,
        mode: 'multi',
        voicesUsed: [speakerAVoice, speakerBVoice],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setCurrentAudioResult(resultItem);
      onAudioGenerated(resultItem);
    } catch (err: any) {
      setErrorMsg(err.message || 'An unexpected error occurred while generating dialogue speech.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-8">
      
      {/* Speaker Configuration Card */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-100 flex items-center space-x-2">
              <Users className="w-5 h-5 text-indigo-400" />
              <span>Multi-Speaker Configuration</span>
            </h2>
            <p className="text-xs text-slate-400">
              Assign distinct voices and names to two conversation participants
            </p>
          </div>
          <button
            onClick={onOpenScriptGenerator}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-purple-600/20 border border-purple-500/30 text-purple-300 hover:text-white hover:bg-purple-600/30 text-xs font-medium transition-all self-start sm:self-auto"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Generate Dialogue Script with AI</span>
          </button>
        </div>

        {/* Quick Presets */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          <span className="text-[11px] font-medium text-slate-500">Presets:</span>
          {DIALOGUE_PRESETS.map((p, idx) => (
            <button
              key={idx}
              onClick={() => loadPreset(p)}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 transition-all"
            >
              {p.name}
            </button>
          ))}
        </div>

        {/* Speaker Cards Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          
          {/* Speaker A */}
          <div className="bg-slate-950/80 border border-indigo-500/30 rounded-xl p-4 space-y-3 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-full blur-xl pointer-events-none" />
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
                Speaker 1
              </span>
              <span className="text-[10px] font-semibold text-slate-400">First Voice</span>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] text-slate-400 block font-medium">Speaker Label/Name:</label>
              <input
                type="text"
                value={speakerAName}
                onChange={(e) => setSpeakerAName(e.target.value)}
                placeholder="e.g. Joe or Host"
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-2">
              <label className="text-[11px] text-slate-400 block font-medium">Assigned Voice:</label>
              <select
                value={speakerAVoice}
                onChange={(e) => setSpeakerAVoice(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
              >
                {PREBUILT_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.gender} - {v.tone})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Speaker B */}
          <div className="bg-slate-950/80 border border-purple-500/30 rounded-xl p-4 space-y-3 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 rounded-full blur-xl pointer-events-none" />
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-purple-400 uppercase tracking-wider">
                Speaker 2
              </span>
              <span className="text-[10px] font-semibold text-slate-400">Second Voice</span>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] text-slate-400 block font-medium">Speaker Label/Name:</label>
              <input
                type="text"
                value={speakerBName}
                onChange={(e) => setSpeakerBName(e.target.value)}
                placeholder="e.g. Jane or Guest"
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-purple-500"
              />
            </div>

            <div className="space-y-2">
              <label className="text-[11px] text-slate-400 block font-medium">Assigned Voice:</label>
              <select
                value={speakerBVoice}
                onChange={(e) => setSpeakerBVoice(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-purple-500"
              >
                {PREBUILT_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.gender} - {v.tone})
                  </option>
                ))}
              </select>
            </div>
          </div>

        </div>
      </section>

      {/* Interactive Dialogue Builder */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-100 flex items-center space-x-2">
              <span>Dialogue Script Timeline</span>
            </h2>
            <p className="text-xs text-slate-400">
              Build alternating conversation lines for multi-speaker synthesis
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => handleAddTurn('Speaker A')}
              className="px-3 py-1.5 rounded-lg bg-indigo-600/20 text-indigo-300 hover:bg-indigo-600/30 text-xs font-semibold flex items-center space-x-1 transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Add {speakerAName || 'Speaker A'} Line</span>
            </button>
            <button
              onClick={() => handleAddTurn('Speaker B')}
              className="px-3 py-1.5 rounded-lg bg-purple-600/20 text-purple-300 hover:bg-purple-600/30 text-xs font-semibold flex items-center space-x-1 transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Add {speakerBName || 'Speaker B'} Line</span>
            </button>
          </div>
        </div>

        {/* Dialogue Turns List */}
        <div className="space-y-3">
          {turns.map((turn, index) => {
            const isSpeakerA = turn.speaker === 'Speaker A';
            const currentSpeakerName = isSpeakerA ? (speakerAName || 'Speaker A') : (speakerBName || 'Speaker B');
            const currentVoiceName = isSpeakerA ? speakerAVoice : speakerBVoice;

            return (
              <motion.div
                key={turn.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`p-4 rounded-xl border transition-all ${
                  isSpeakerA
                    ? 'bg-slate-950/90 border-indigo-500/30'
                    : 'bg-slate-950/90 border-purple-500/30'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleToggleSpeaker(turn.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold transition-all ${
                        isSpeakerA
                          ? 'bg-indigo-600 text-white'
                          : 'bg-purple-600 text-white'
                      }`}
                      title="Click to switch speaker"
                    >
                      {currentSpeakerName} ({currentVoiceName})
                    </button>
                    <span className="text-[11px] text-slate-500">
                      Line #{index + 1}
                    </span>
                  </div>

                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => handleMoveTurn(index, 'up')}
                      disabled={index === 0}
                      className="p-1 text-slate-500 hover:text-slate-300 disabled:opacity-30"
                      title="Move up"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleMoveTurn(index, 'down')}
                      disabled={index === turns.length - 1}
                      className="p-1 text-slate-500 hover:text-slate-300 disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleRemoveTurn(turn.id)}
                      disabled={turns.length <= 1}
                      className="p-1 text-slate-500 hover:text-rose-400 disabled:opacity-30 ml-1"
                      title="Delete line"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <textarea
                  value={turn.text}
                  onChange={(e) => handleUpdateText(turn.id, e.target.value)}
                  placeholder={`Type spoken line for ${currentSpeakerName}...`}
                  rows={2}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg p-3 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500/80 resize-none"
                />
              </motion.div>
            );
          })}
        </div>

        {/* Error Alert Banner */}
        {errorMsg && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start space-x-3">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <span className="font-semibold block mb-0.5">Dialogue Speech Error</span>
              <span>{errorMsg}</span>
            </div>
          </div>
        )}

        {/* Generate Action Button */}
        <div className="flex justify-end pt-2">
          <button
            onClick={handleSynthesizeDialogue}
            disabled={isGenerating || turns.every((t) => !t.text.trim())}
            className={`flex items-center space-x-2.5 px-6 py-3 rounded-xl font-semibold text-sm text-white transition-all shadow-lg ${
              isGenerating || turns.every((t) => !t.text.trim())
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700/50'
                : 'bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-600 hover:from-purple-500 hover:to-indigo-500 shadow-purple-600/30 transform active:scale-95'
            }`}
          >
            {isGenerating ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-purple-300" />
                <span>Synthesizing Dialogue Audio...</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4" />
                <span>Generate Conversation Audio</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Generated Audio Result Display */}
      {currentAudioResult && (
        <motion.section
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-2"
        >
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-bold text-slate-200 flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <span>Current Dialogue Output</span>
            </h3>
            <span className="text-xs text-slate-500">{currentAudioResult.timestamp}</span>
          </div>

          <AudioPlayer
            audioUrl={currentAudioResult.audioUrl}
            title={currentAudioResult.title}
            subtitle={`Speakers: ${speakerAName} (${speakerAVoice}) & ${speakerBName} (${speakerBVoice})`}
            textToCopy={currentAudioResult.text}
            voicesUsed={currentAudioResult.voicesUsed}
            autoPlay={true}
          />
        </motion.section>
      )}

    </div>
  );
};
