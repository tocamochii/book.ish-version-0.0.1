import React, { useState } from 'react';
import { Sparkles, X, Wand2, RefreshCw, CheckCircle, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ScriptGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyScript: (scriptText: string, speakerCount: 1 | 2) => void;
}

export const ScriptGeneratorModal: React.FC<ScriptGeneratorModalProps> = ({
  isOpen,
  onClose,
  onApplyScript,
}) => {
  const [topic, setTopic] = useState('');
  const [format, setFormat] = useState<'monologue' | 'dialogue' | 'podcast' | 'narrative' | 'ad' | 'educational'>('monologue');
  const [tone, setTone] = useState('engaging and energetic');
  const [speakerCount, setSpeakerCount] = useState<1 | 2>(1);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedScript, setGeneratedScript] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!topic.trim()) {
      setErrorMsg('Please enter a topic or theme.');
      return;
    }

    setIsGenerating(true);
    setErrorMsg(null);
    setGeneratedScript(null);

    try {
      const res = await fetch('/api/speech/generate-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.trim(),
          format,
          tone,
          speakerCount,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate script with Gemini.');
      }

      setGeneratedScript(data.script);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error writing script.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleInsert = () => {
    if (generatedScript) {
      onApplyScript(generatedScript, speakerCount);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 text-slate-100 max-h-[90vh] overflow-y-auto"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 rounded-xl bg-purple-600/20 text-purple-400 border border-purple-500/30">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-lg text-slate-100">AI Script Studio</h2>
                <p className="text-xs text-slate-400">
                  Generate optimized speech scripts with Gemini AI
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form Options */}
          <div className="space-y-4">
            
            {/* Topic Input */}
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                Topic or Idea:
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder='e.g. "Explain quantum computing in simple terms" or "Sci-Fi movie trailer"'
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-purple-500 transition-all"
              />
            </div>

            {/* Speaker Count & Format */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Speaker Format:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSpeakerCount(1);
                      if (format === 'dialogue' || format === 'podcast') setFormat('monologue');
                    }}
                    className={`py-2 rounded-xl text-xs font-semibold border transition-all ${
                      speakerCount === 1
                        ? 'bg-purple-600 text-white border-purple-500'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    1 Speaker (Solo)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSpeakerCount(2);
                      setFormat('dialogue');
                    }}
                    className={`py-2 rounded-xl text-xs font-semibold border transition-all ${
                      speakerCount === 2
                        ? 'bg-purple-600 text-white border-purple-500'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    2 Speakers (Dialogue)
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Script Category:
                </label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as any)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-purple-500"
                >
                  <option value="monologue">Monologue / Story</option>
                  <option value="dialogue">Two-Person Conversation</option>
                  <option value="podcast">Podcast Intro / Discussion</option>
                  <option value="educational">Educational Explainer</option>
                  <option value="ad">Commercial / Product Announcement</option>
                  <option value="narrative">Dramatic Narrative</option>
                </select>
              </div>
            </div>

            {/* Tone Selector */}
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                Vocal Tone & Mood:
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  'Engaging & Energetic',
                  'Warm & Friendly',
                  'Calm & Relaxing',
                  'Dramatic & Cinematic',
                  'Informative & Professional',
                  'Humorous & Witty'
                ].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTone(t)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                      tone === t
                        ? 'bg-purple-500/20 text-purple-300 border-purple-500'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

          </div>

          {/* Error Message */}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {errorMsg}
            </div>
          )}

          {/* Action to Write Script */}
          <div className="flex justify-end pt-2">
            <button
              onClick={handleGenerate}
              disabled={isGenerating || !topic.trim()}
              className="flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs shadow-lg shadow-purple-600/30 transition-all disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Drafting Script with Gemini AI...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>Generate AI Script</span>
                </>
              )}
            </button>
          </div>

          {/* Generated Script Preview */}
          {generatedScript && (
            <div className="space-y-3 pt-4 border-t border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200 flex items-center space-x-1.5">
                  <CheckCircle className="w-4 h-4 text-emerald-400" />
                  <span>Generated Script Preview</span>
                </span>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs font-mono leading-relaxed text-slate-200 whitespace-pre-wrap max-h-48 overflow-y-auto">
                {generatedScript}
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  onClick={handleInsert}
                  className="flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-lg shadow-emerald-600/30 transition-all"
                >
                  <span>Insert into Speech Generator</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

        </motion.div>
      </div>
    </AnimatePresence>
  );
};
