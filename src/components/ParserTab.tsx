import React, { useState } from 'react';
import { BookStudioData } from '../types';
import { Wand2, RefreshCw, Copy, Check, FileCode, Sparkles, BookOpen, AlertCircle } from 'lucide-react';

interface ParserTabProps {
  data: BookStudioData;
  onApplyParsedData: (newData: BookStudioData) => void;
}

const SAMPLE_MANUSCRIPTS = [
  {
    title: 'The Portal in the Barn',
    genre: 'Sci-Fi Fantasy',
    text: `The wind howled through the empty timber frames as the old grandfather clock struck midnight.
"Did you hear that sound coming from behind the grain silo?" Maria asked, clutching her ancient brass compass.
"It is probably just the rustling wind, Maria," Jeremy whispered nervously. "We really should head back before dad notices."
Suddenly, a brilliant azure pulse flashed beneath the barn floorboards, illuminating the dark rafter beams with alien glyphs.
"Look at the flooring! The copper wire coil is glowing!"
"Step away from the threshold, both of you," a stern voice echoed from the shadowed corner. Dr. Vance stepped into the pale beam. "You have no idea what frequency you just unlocked."`
  },
  {
    title: 'Echoes of the Obsidian Throne',
    genre: 'Gothic Dark Fantasy',
    text: `Rain pattered against the stained glass windows of the cathedral as Lord Malakor unsheathed his silver rapier.
"You are too late, Captain," Malakor sneered with a cold, rhythmic chuckle. "The dark eclipse has already reached its zenith."
"Not while I still draw breath!" Captain Vane shouted, charging across the marble altar.
The shadow beast roared, shaking the stone pillars with a deafening thunder clap.`
  }
];

export const ParserTab: React.FC<ParserTabProps> = ({
  data,
  onApplyParsedData,
}) => {
  const [manuscriptText, setManuscriptText] = useState(SAMPLE_MANUSCRIPTS[0].text);
  const [titleInput, setTitleInput] = useState(data.book_metadata.title);
  const [genreInput, setGenreInput] = useState(data.book_metadata.genre);

  const [isParsing, setIsParsing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [jsonText, setJsonText] = useState(JSON.stringify(data, null, 2));
  const [copied, setCopied] = useState(false);

  const handleParse = async () => {
    if (!manuscriptText.trim()) {
      setErrorMsg('Please enter or paste raw manuscript text to parse.');
      return;
    }

    setIsParsing(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/parse-manuscript', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          manuscriptText: manuscriptText.trim(),
          bookTitle: titleInput.trim(),
          genre: genreInput.trim(),
        }),
      });

      const parsedJson = await res.json();
      if (!res.ok) throw new Error(parsedJson.error || 'Parsing failed.');

      setJsonText(JSON.stringify(parsedJson, null, 2));
      onApplyParsedData(parsedJson);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to parse manuscript text.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleCopyJson = () => {
    navigator.clipboard.writeText(jsonText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApplyJsonToStudio = () => {
    try {
      const parsed = JSON.parse(jsonText);
      onApplyParsedData(parsed);
      alert('Applied JSON data to studio successfully!');
    } catch (err) {
      alert('Invalid JSON structure. Please verify formatting.');
    }
  };

  return (
    <div className="space-y-8">
      
      {/* AI Parsing Studio Header */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-100 flex items-center space-x-2">
              <Wand2 className="w-5 h-5 text-purple-400" />
              <span>AI Manuscript Parser & Auto-Speaker Detector</span>
            </h2>
            <p className="text-xs text-slate-400">
              Paste raw novel manuscript text to automatically generate Master Narrator, Character Cards, and Script Segments
            </p>
          </div>

          <div className="flex items-center space-x-2">
            {SAMPLE_MANUSCRIPTS.map((sample, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setManuscriptText(sample.text);
                  setTitleInput(sample.title);
                  setGenreInput(sample.genre);
                }}
                className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 transition-all"
              >
                Sample #{idx + 1}: {sample.title}
              </button>
            ))}
          </div>
        </div>

        {/* Form Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">
              Book Title:
            </label>
            <input
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-purple-500"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">
              Genre:
            </label>
            <input
              type="text"
              value={genreInput}
              onChange={(e) => setGenreInput(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-purple-500"
            />
          </div>
        </div>

        {/* Text Area */}
        <div>
          <label className="text-xs font-semibold text-slate-300 block mb-1">
            Raw Manuscript / Novel Text:
          </label>
          <textarea
            value={manuscriptText}
            onChange={(e) => setManuscriptText(e.target.value)}
            rows={7}
            placeholder="Paste your raw story manuscript here..."
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs font-serif text-slate-100 placeholder-slate-600 focus:outline-none focus:border-purple-500/80 leading-relaxed resize-none"
          />
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Submit Action Button */}
        <div className="flex justify-end pt-2">
          <button
            onClick={handleParse}
            disabled={isParsing || !manuscriptText.trim()}
            className="flex items-center space-x-2 px-6 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-semibold text-xs shadow-lg shadow-purple-600/30 transition-all disabled:opacity-50"
          >
            {isParsing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-purple-200" />
                <span>AI Detecting Speakers & Parsing Manuscript...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                <span>Auto-Parse Manuscript & Build Cards</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* JSON Viewer / Raw Schema Output */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-100 flex items-center space-x-2">
              <FileCode className="w-5 h-5 text-indigo-400" />
              <span>Strict JSON Output Payload</span>
            </h2>
            <p className="text-xs text-slate-400">
              Valid schema for 3D Reading Interface and Gemini Voice Engine
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleCopyJson}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:bg-slate-800 text-slate-300 text-xs font-semibold transition-all"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied JSON!' : 'Copy JSON'}</span>
            </button>

            <button
              onClick={handleApplyJsonToStudio}
              className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-md shadow-emerald-600/20 transition-all"
            >
              <span>Apply to Reader</span>
            </button>
          </div>
        </div>

        {/* Code Editor Area */}
        <textarea
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          rows={16}
          className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs font-mono text-emerald-300 leading-relaxed focus:outline-none focus:border-indigo-500 resize-none"
        />
      </section>

    </div>
  );
};
