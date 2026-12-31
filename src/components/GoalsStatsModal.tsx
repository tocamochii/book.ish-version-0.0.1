import React, { useMemo } from 'react';
import { WritingGoals } from '../types';
import { computeDailyTarget, getTodayKey } from '../utils/manuscript';
import { X, Calendar, Target, Flame, RotateCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface GoalsStatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  goals: WritingGoals;
  totalWords: number;
  onUpdateGoals: (next: WritingGoals) => void;
}

const WEEKDAYS = [
  { idx: 0, label: 'S', name: 'Sunday' },
  { idx: 1, label: 'M', name: 'Monday' },
  { idx: 2, label: 'T', name: 'Tuesday' },
  { idx: 3, label: 'W', name: 'Wednesday' },
  { idx: 4, label: 'T', name: 'Thursday' },
  { idx: 5, label: 'F', name: 'Friday' },
  { idx: 6, label: 'S', name: 'Saturday' },
];

export const GoalsStatsModal: React.FC<GoalsStatsModalProps> = ({
  isOpen,
  onClose,
  goals,
  totalWords,
  onUpdateGoals,
}) => {
  const stats = useMemo(() => computeDailyTarget(goals, totalWords), [goals, totalWords]);
  const totalPercent = goals.totalTarget > 0 ? Math.min(100, Math.round((totalWords / goals.totalTarget) * 100)) : 0;
  const dailyPercent =
    stats.target > 0 ? Math.min(100, Math.round((stats.wordsToday / stats.target) * 100)) : stats.wordsToday > 0 ? 100 : 0;

  // Build 7-day activity history
  const last7Days = useMemo(() => {
    const items: { key: string; label: string; words: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = getTodayKey(d);
      const label = d.toLocaleDateString(undefined, { weekday: 'short' });
      items.push({ key, label, words: goals.dailyLog?.[key] || 0 });
    }
    return items;
  }, [goals.dailyLog]);

  const maxDayWords = Math.max(stats.target || 500, ...last7Days.map((d) => d.words), 100);

  const toggleDayOff = (dayIdx: number) => {
    const exists = goals.daysOff.includes(dayIdx);
    const nextDays = exists ? goals.daysOff.filter((d) => d !== dayIdx) : [...goals.daysOff, dayIdx];
    // Keep at least 1 writing day per week
    if (nextDays.length >= 7) return;
    onUpdateGoals({ ...goals, daysOff: nextDays, dailyTargetOverride: null });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-[var(--hairline)] bg-[var(--surface-bg)] text-[var(--ink-primary)] shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-[var(--hairline)] flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">Goals &amp; Stats</h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  Daily targets adjust automatically based on your deadline and days off.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close goals modal"
                className="p-2 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[82vh] overflow-y-auto">
              {/* Summary Strip */}
              <div className="grid grid-cols-3 gap-4 pb-6 border-b border-[var(--hairline)]">
                <div>
                  <span className="text-xs text-[var(--ink-muted)] block">Today</span>
                  <div className="font-stats text-2xl font-semibold mt-1 text-[var(--ink-primary)]">
                    {stats.wordsToday.toLocaleString()}
                  </div>
                  <span className="text-xs text-[var(--ink-secondary)] font-stats">
                    {stats.isDayOffToday
                      ? 'Scheduled day off'
                      : `of ${stats.target.toLocaleString()} words`}
                  </span>
                </div>

                <div>
                  <span className="text-xs text-[var(--ink-muted)] block">Manuscript</span>
                  <div className="font-stats text-2xl font-semibold mt-1 text-[var(--ink-primary)]">
                    {totalWords.toLocaleString()}
                  </div>
                  <span className="text-xs text-[var(--ink-secondary)] font-stats">
                    of {goals.totalTarget.toLocaleString()} ({totalPercent}%)
                  </span>
                </div>

                <div>
                  <span className="text-xs text-[var(--ink-muted)] block">Writing days left</span>
                  <div className="font-stats text-2xl font-semibold mt-1 text-[var(--ink-primary)]">
                    {stats.writingDaysLeft}
                  </div>
                  <span className="text-xs text-[var(--ink-secondary)] font-stats">
                    {stats.remainingWords.toLocaleString()} words to go
                  </span>
                </div>
              </div>

              {/* Dual Progress Bars */}
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-[var(--ink-secondary)] flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 text-[var(--accent)]" />
                      Daily goal progress
                    </span>
                    <span className="font-stats text-[var(--ink-muted)]">{dailyPercent}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[var(--surface-muted)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                      style={{ width: `${dailyPercent}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-[var(--ink-secondary)] flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                      Total novel progress
                    </span>
                    <span className="font-stats text-[var(--ink-muted)]">{totalPercent}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[var(--surface-muted)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--ink-primary)]/70 transition-all duration-300"
                      style={{ width: `${totalPercent}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* 7-Day Activity Chart */}
              <div className="pt-2">
                <span className="text-xs font-medium text-[var(--ink-secondary)] block mb-3">
                  Past 7 days
                </span>
                <div className="flex items-end justify-between gap-2 h-24 px-1">
                  {last7Days.map((day) => {
                    const heightPct = day.words > 0 ? Math.max(10, Math.round((day.words / maxDayWords) * 100)) : 4;
                    const isToday = day.key === getTodayKey();
                    return (
                      <div key={day.key} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <span className="text-[10px] font-stats text-[var(--ink-muted)]">
                          {day.words > 0 ? day.words.toLocaleString() : '—'}
                        </span>
                        <div className="w-full flex items-end justify-center flex-1">
                          <div
                            className={`w-full max-w-[36px] rounded-t-md transition-all ${
                              day.words === 0
                                ? 'bg-[var(--surface-muted)]'
                                : isToday
                                ? 'bg-[var(--accent)]'
                                : 'bg-[var(--ink-muted)]/45'
                            }`}
                            style={{ height: `${heightPct}%` }}
                            title={`${day.label}: ${day.words} words`}
                          />
                        </div>
                        <span
                          className={`text-[11px] ${
                            isToday ? 'text-[var(--ink-primary)] font-semibold' : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          {day.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Controls: Total Target, Deadline, Days Off */}
              <div className="pt-5 border-t border-[var(--hairline)] space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--ink-secondary)]">
                      Manuscript word goal
                    </span>
                    <input
                      type="number"
                      min={100}
                      step={500}
                      value={goals.totalTarget}
                      onChange={(e) => {
                        const val = Math.max(100, parseInt(e.target.value, 10) || 1000);
                        onUpdateGoals({ ...goals, totalTarget: val, dailyTargetOverride: null });
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] text-sm font-stats text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--ink-secondary)] flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                      Target deadline
                    </span>
                    <input
                      type="date"
                      value={goals.deadline}
                      onChange={(e) =>
                        onUpdateGoals({ ...goals, deadline: e.target.value, dailyTargetOverride: null })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] text-sm font-stats text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </label>
                </div>

                {/* Days Off Selector */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--ink-secondary)]">
                      Scheduled days off
                    </span>
                    <span className="text-[11px] text-[var(--ink-muted)]">
                      Selected days are excluded from target math
                    </span>
                  </div>
                  <div className="grid grid-cols-7 gap-2">
                    {WEEKDAYS.map((day) => {
                      const isOff = goals.daysOff.includes(day.idx);
                      return (
                        <button
                          key={day.idx}
                          type="button"
                          onClick={() => toggleDayOff(day.idx)}
                          title={`${day.name}${isOff ? ' (day off)' : ' (writing day)'}`}
                          className={`py-2 rounded-lg text-xs font-semibold border transition-colors ${
                            isOff
                              ? 'bg-[var(--surface-muted)] border-[var(--hairline)] text-[var(--ink-muted)] line-through'
                              : 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--accent)]'
                          }`}
                        >
                          {day.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Optional Daily Override */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                  <label className="flex items-center gap-3">
                    <span className="text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap">
                      Custom daily target
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={50}
                      placeholder={String(stats.target)}
                      value={goals.dailyTargetOverride ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        onUpdateGoals({
                          ...goals,
                          dailyTargetOverride: raw === '' ? null : Math.max(0, parseInt(raw, 10) || 0),
                        });
                      }}
                      className="w-28 px-2.5 py-1.5 rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] text-xs font-stats text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </label>

                  {goals.dailyTargetOverride !== null && goals.dailyTargetOverride !== undefined && (
                    <button
                      type="button"
                      onClick={() => onUpdateGoals({ ...goals, dailyTargetOverride: null })}
                      className="text-xs font-medium text-[var(--accent)] hover:underline flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Use auto-calculated target
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[var(--hairline)] bg-[var(--surface-muted)]/50 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] text-xs font-semibold transition-colors"
              >
                Done
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
