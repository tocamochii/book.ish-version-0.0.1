import React, { useState } from 'react';
import { PREBUILT_VOICES, PRESET_STYLES } from '../data/voices';
import { VoiceOption, PresetStyle, AudioSynthesisResult } from '../types';
import { AudioPlayer } from './AudioPlayer';
import { Mic, Sparkles, Wand2, Trash2, Info, AlertCircle, RefreshCw, Volume2 } from 'lucide-react';
import { motion } from 'motion/react';

interface SingleSpeakerPanelProps {
  onAudioGenerated: (result: AudioSynthesisResult) => void;
  onOpenScriptGenerator: () => void;
}

const SAMPLE_TEXTS = [
  {
    label: '🎙️ Welcome Message',
    text: 'Hello and welcome! You are currently listening to real-time speech generation powered by Gemini TTS technology. Feel free to customize my voice, style, and expression!'
  },
  {
    label: '📖 Audiobook Excerpt',
    text: 'Beyond the misty peaks of Mount Eldor, a faint golden glow pierced the evening sky. Lyra paused, clutching her ancient map as a mysterious whisper echoed through the ancient forest.'
  },
  {
    label: '🧘 Meditation Guide',
    text: 'Close your eyes gently. Take a deep, slow breath in through your nose, hold it for three seconds, and softly release all tension with a quiet exhale.'
  },
  {
    label: '🚀 Tech Announcement',
    text: 'We are thrilled to announce our next-generation neural speech synthesis engine, delivering ultra-low latency, lifelike expressiveness, and multi-speaker vocal dynamics.'
  }
];

export const SingleSpeakerPanel: React.FC<SingleSpeakerPanelProps> = ({
  onAudioGenerated,
  onOpenScriptGenerator,
}) => {
  const [selectedVoice, setSelectedVoice] = useState<VoiceOption>(PREBUILT_VOICES[0]); // Kore
  const [selectedStyle, setSelectedStyle] = useState<PresetStyle>(PRESET_STYLES[0]);
  const [textInput, setTextInput] = useState<string>(
    'Welcome to the Gemini Speech Generator! Choose from high-quality prebuilt voices and expressive tone presets to generate lifelike speech instantly.'
  );
  const [customStylePrefix, setCustomStylePrefix] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [currentAudioResult, setCurrentAudioResult] = useState<AudioSynthesisResult | null>(null);

  const handleSynthesize = async () => {
    if (!textInput.trim()) {
      setErrorMsg('Please enter or generate some text to speak.');
      return;
    }

    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const styleDirective = customStylePrefix.trim()
        ? `${customStylePrefix.trim()} `
        : selectedStyle.promptPrefix;

      const res = await fetch('/api/speech/single', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: textInput.trim(),
          voice: selectedVoice.id,
          stylePrefix: styleDirective,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to synthesize speech.');
      }

      const resultItem: AudioSynthesisResult = {
        id: `single_${Date.now()}`,
        title: textInput.slice(0, 45) + (textInput.length > 45 ? '...' : ''),
        text: textInput,
        audioUrl: data.audioDataUri,
        mimeType: data.mimeType,
        mode: 'single',
        voicesUsed: [selectedVoice.id],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        stylePrompt: styleDirective,
      };

      setCurrentAudioResult(resultItem);
      onAudioGenerated(resultItem);
    } catch (err: any) {
      setErrorMsg(err.message || 'An unexpected error occurred while generating audio.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-8">
      
      {/* Voice Selection Grid */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-100 flex items-center space-x-2">
              <Mic className="w-5 h-5 text-indigo-400" />
              <span>Select Speaker Voice</span>
            </h2>
            <p className="text-xs text-slate-400">
              Choose from prebuilt neural voices with unique vocal characteristics
            </p>
          </div>
          <span className="text-xs font-mono text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-full border border-indigo-500/20 self-start sm:self-auto">
            5 Prebuilt Voices
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {PREBUILT_VOICES.map((voice) => {
            const isSelected = selectedVoice.id === voice.id;
            return (
              <button
                key={voice.id}
                onClick={() => setSelectedVoice(voice)}
                className={`p-3.5 rounded-xl text-left border transition-all relative flex flex-col justify-between ${
                  isSelected
                    ? 'bg-indigo-600/15 border-indigo-500 text-white shadow-md shadow-indigo-600/20'
                    : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-800/40'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-sm text-slate-100">{voice.name}</span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                        voice.gender === 'Female'
                          ? 'bg-pink-500/10 text-pink-400 border border-pink-500/20'
                          : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                      }`}
                    >
                      {voice.gender}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-indigo-300 mb-2">{voice.tone}</p>
                  <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                    {voice.description}
                  </p>
                </div>

                <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-500">
                  <span>{voice.accent}</span>
                  {isSelected && (
                    <span className="flex items-center text-indigo-400 font-bold">
                      <Volume2 className="w-3 h-3 mr-1 animate-bounce" /> Active
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Preset Expressive Styles */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-100 flex items-center space-x-2">
              <Sparkles className="w-5 h-5 text-purple-400" />
              <span>Expressive Style & Delivery</span>
            </h2>
            <p className="text-xs text-slate-400">
              Select a tone preset to guide the emotional cadence and pacing of the speech
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {PRESET_STYLES.map((style) => {
            const isSelected = selectedStyle.id === style.id;
            return (
              <button
                key={style.id}
                onClick={() => {
                  setSelectedStyle(style);
                  setCustomStylePrefix('');
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'bg-purple-600/20 border-purple-500 text-white shadow-md shadow-purple-600/20'
                    : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                <div className="font-semibold text-xs text-slate-200 mb-1">{style.name}</div>
                <div className="text-[10px] text-slate-400 line-clamp-2">{style.description}</div>
              </button>
            );
          })}
        </div>

        {/* Custom Style Directive Input */}
        <div className="mt-4 pt-4 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center gap-3">
          <label className="text-xs font-semibold text-slate-300 whitespace-nowrap flex items-center space-x-1.5">
            <Wand2 className="w-3.5 h-3.5 text-indigo-400" />
            <span>Custom Expression Prompt (Optional):</span>
          </label>
          <input
            type="text"
            value={customStylePrefix}
            onChange={(e) => setCustomStylePrefix(e.target.value)}
            placeholder='e.g. "Speak with deep excitement and a dramatic pause before the last word: "'
            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-all"
          />
        </div>
      </section>

      {/* Script Text Input Area */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-100 flex items-center space-x-2">
              <span>Text Script</span>
            </h2>
            <p className="text-xs text-slate-400">
              Type or generate text to convert into high-fidelity spoken audio
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={onOpenScriptGenerator}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-purple-600/20 border border-purple-500/30 text-purple-300 hover:text-white hover:bg-purple-600/30 text-xs font-medium transition-all"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Generate Script with AI</span>
            </button>

            {textInput.length > 0 && (
              <button
                onClick={() => setTextInput('')}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-rose-400 transition-colors"
                title="Clear text"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Quick Sample Text Chips */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-slate-500">Quick Samples:</span>
          {SAMPLE_TEXTS.map((sample, idx) => (
            <button
              key={idx}
              onClick={() => setTextInput(sample.text)}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 transition-all"
            >
              {sample.label}
            </button>
          ))}
        </div>

        {/* Text Area */}
        <div className="relative">
          <textarea
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            maxLength={1000}
            rows={5}
            placeholder="Type text here to speak..."
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500/80 transition-all resize-none leading-relaxed"
          />
          <div className="absolute bottom-3 right-3 text-[11px] font-mono text-slate-500">
            {textInput.length}/1000
          </div>
        </div>

        {/* Error Alert Banner */}
        {errorMsg && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start space-x-3">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <span className="font-semibold block mb-0.5">Speech Generation Error</span>
              <span>{errorMsg}</span>
            </div>
          </div>
        )}

        {/* Synthesize Action Button */}
        <div className="flex justify-end pt-2">
          <button
            onClick={handleSynthesize}
            disabled={isGenerating || !textInput.trim()}
            className={`flex items-center space-x-2.5 px-6 py-3 rounded-xl font-semibold text-sm text-white transition-all shadow-lg ${
              isGenerating || !textInput.trim()
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700/50'
                : 'bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 hover:from-indigo-500 hover:to-purple-500 shadow-indigo-600/30 transform active:scale-95'
            }`}
          >
            {isGenerating ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-indigo-300" />
                <span>Synthesizing Audio with Gemini...</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4" />
                <span>Generate Speech ({selectedVoice.name})</span>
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
              <span>Current Audio Output</span>
            </h3>
            <span className="text-xs text-slate-500">{currentAudioResult.timestamp}</span>
          </div>

          <AudioPlayer
            audioUrl={currentAudioResult.audioUrl}
            title={currentAudioResult.title}
            subtitle={`Voice: ${selectedVoice.name} (${selectedVoice.gender}, ${selectedVoice.tone})`}
            textToCopy={currentAudioResult.text}
            voicesUsed={currentAudioResult.voicesUsed}
            autoPlay={true}
          />
        </motion.section>
      )}

    </div>
  );
};
