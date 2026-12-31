import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, Download, Copy, Check, RotateCcw, Volume2, VolumeX, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';

interface AudioPlayerProps {
  audioUrl: string;
  title: string;
  subtitle?: string;
  textToCopy?: string;
  voicesUsed?: string[];
  autoPlay?: boolean;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  audioUrl,
  title,
  subtitle,
  textToCopy,
  voicesUsed = [],
  autoPlay = false,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    if (audioRef.current) {
      audioRef.current.load();
      if (autoPlay) {
        audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      }
    }
  }, [audioUrl, autoPlay]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => setIsPlaying(true)).catch(console.error);
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration || 0);
    }
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    setCurrentTime(time);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
    }
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackRate(speed);
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  };

  const toggleMute = () => {
    if (!audioRef.current) return;
    audioRef.current.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (audioRef.current) {
      audioRef.current.volume = val;
      setIsMuted(val === 0);
    }
  };

  const handleCopyText = () => {
    if (textToCopy) {
      navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = audioUrl;
    const cleanTitle = title.replace(/[^a-zA-Z0-9_\-]/g, '_').toLowerCase();
    a.download = `gemini_speech_${cleanTitle || 'audio'}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs)) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="bg-[var(--surface-bg)] border border-[var(--hairline)] rounded-xl p-5 sm:p-6 shadow-[0_2px_12px_-6px_rgba(0,0,0,0.08)] text-[var(--ink-primary)] relative overflow-hidden">
      <audio
        ref={audioRef}
        src={audioUrl}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleEnded}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-muted)] font-medium">
            <span className="inline-flex items-center gap-1 text-[var(--accent)]">
              <Sparkles className="w-3 h-3" />
              Audio Clip
            </span>
            {voicesUsed.length > 0 && (
              <>
                <span>·</span>
                <span>{voicesUsed.join(', ')}</span>
              </>
            )}
          </div>
          <h3 className="font-manuscript font-semibold text-base sm:text-lg text-[var(--ink-primary)] mt-1 line-clamp-1">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {textToCopy && (
            <button
              type="button"
              onClick={handleCopyText}
              className="p-2 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] hover:bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
              title="Copy text script"
            >
              {copied ? <Check className="w-4 h-4 text-[var(--accent)]" /> : <Copy className="w-4 h-4" />}
            </button>
          )}

          <button
            type="button"
            onClick={handleDownload}
            className="h-8 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] font-medium text-xs flex items-center gap-1.5 transition-colors"
            title="Download WAV audio file"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download .WAV</span>
          </button>
        </div>
      </div>

      <div className="bg-[var(--canvas-bg)] rounded-lg p-4 border border-[var(--hairline)] mb-4 flex items-center justify-center gap-1 sm:gap-1.5 h-16">
        {Array.from({ length: 32 }).map((_, i) => {
          const isActive = isPlaying;
          const randomHeight = isActive ? Math.floor(Math.sin(i * 0.5 + currentTime * 5) * 20 + 28) : 8;
          return (
            <motion.div
              key={i}
              className={`w-1 sm:w-1.5 rounded-full transition-colors duration-75 ${
                isActive ? 'bg-[var(--accent)]' : 'bg-[var(--hairline)]'
              }`}
              style={{ height: `${Math.max(4, randomHeight)}px` }}
              animate={{ height: isActive ? `${Math.max(6, Math.floor(Math.sin((i + currentTime * 8) * 0.4) * 22 + 26))}px` : '8px' }}
              transition={{ repeat: Infinity, duration: 0.2 }}
            />
          );
        })}
      </div>

      <div className="space-y-1 mb-4">
        <input
          type="range"
          min="0"
          max={duration || 100}
          value={currentTime}
          onChange={handleSeek}
          className="w-full h-1.5 bg-[var(--surface-muted)] rounded-lg appearance-none cursor-pointer accent-[var(--accent)]"
        />
        <div className="flex justify-between text-[11px] font-stats text-[var(--ink-muted)]">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--hairline)]">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={togglePlay}
            className="w-10 h-10 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] flex items-center justify-center transition-colors active:scale-95"
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              if (audioRef.current) {
                audioRef.current.currentTime = 0;
                audioRef.current.play();
                setIsPlaying(true);
              }
            }}
            className="p-2 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors"
            title="Restart playback"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-0.5 bg-[var(--canvas-bg)] p-0.5 rounded-lg border border-[var(--hairline)]">
          {[0.75, 1.0, 1.25, 1.5, 2.0].map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => handleSpeedChange(rate)}
              className={`px-2 py-1 rounded-md text-[11px] font-stats font-medium transition-colors ${
                playbackRate === rate
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {rate}x
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="w-4 h-4 text-rose-500" />
            ) : (
              <Volume2 className="w-4 h-4 text-[var(--accent)]" />
            )}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={isMuted ? 0 : volume}
            onChange={handleVolumeChange}
            className="w-16 h-1 bg-[var(--surface-muted)] rounded-lg appearance-none cursor-pointer accent-[var(--accent)]"
          />
        </div>
      </div>
    </div>
  );
};
