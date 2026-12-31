import React, { useState } from 'react';
import { BookStudioData, PlotCard, Plotline, SceneItem } from '../types';
import { Plus, Trash2, X, GripVertical, ArrowUpRight, Palette } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface PlotGridProps {
  data: BookStudioData;
  onUpdateData: (next: BookStudioData) => void;
  onOpenScene: (chapterId: string, sceneId?: string) => void;
}

const PLOTLINE_COLORS = [
  '#2E6B62', // Forest teal
  '#C06546', // Warm terracotta
  '#5865C4', // Slate indigo
  '#B8860B', // Ochre gold
  '#9D4E7B', // Muted plum
  '#4A7C9B', // Steel blue
  '#5C7C47', // Moss green
  '#A64B4B', // Brick rose
];

export const PlotGrid: React.FC<PlotGridProps> = ({ data, onUpdateData, onOpenScene }) => {
  const chapters = data.book_metadata.chapters;
  const scenes = data.scenes || [];
  const plotlines = data.plotlines || [];
  const plotCards = data.plot_cards || [];

  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);
  const [dropTargetKey, setDropTargetKey] = useState<string | null>(null);
  const [editingCard, setEditingCard] = useState<PlotCard | null>(null);
  const [addingPlotline, setAddingPlotline] = useState(false);
  const [newPlotlineName, setNewPlotlineName] = useState('');
  const [newPlotlineColor, setNewPlotlineColor] = useState(PLOTLINE_COLORS[3]);
  const [colorMenuPlotlineId, setColorMenuPlotlineId] = useState<string | null>(null);

  // Build rows locked to Manuscript Chapters & Scenes
  const rows: { rowKey: string; type: 'chapter' | 'scene'; chapterId: string; scene?: SceneItem; title: string; chapterNum?: number }[] = [];
  chapters.forEach((ch) => {
    const chScenes = scenes.filter((s) => s.chapter_id === ch.chapter_id).sort((a, b) => a.order - b.order);
    if (chScenes.length === 0) {
      rows.push({
        rowKey: `${ch.chapter_id}::__chapter`,
        type: 'chapter',
        chapterId: ch.chapter_id,
        title: ch.title,
        chapterNum: ch.chapter_number,
      });
    } else {
      rows.push({
        rowKey: `${ch.chapter_id}::__chapter_hdr`,
        type: 'chapter',
        chapterId: ch.chapter_id,
        title: ch.title,
        chapterNum: ch.chapter_number,
      });
      chScenes.forEach((sc) => {
        rows.push({
          rowKey: `${ch.chapter_id}::${sc.scene_id}`,
          type: 'scene',
          chapterId: ch.chapter_id,
          scene: sc,
          title: sc.title,
        });
      });
    }
  });

  const getCardsForCell = (chapterId: string, sceneId: string | undefined, plotlineId: string) => {
    return plotCards
      .filter((c) => {
        if (c.plotline_id !== plotlineId) return false;
        if (sceneId) {
          return c.chapter_id === chapterId && c.scene_id === sceneId;
        }
        return c.chapter_id === chapterId && !c.scene_id;
      })
      .sort((a, b) => a.order - b.order);
  };

  const handleAddCard = (chapterId: string, sceneId: string | undefined, plotlineId: string) => {
    const newCard: PlotCard = {
      card_id: `pc_${Date.now()}`,
      chapter_id: chapterId,
      scene_id: sceneId,
      plotline_id: plotlineId,
      title: 'New plot beat',
      summary: '',
      order: getCardsForCell(chapterId, sceneId, plotlineId).length,
    };
    onUpdateData({
      ...data,
      plot_cards: [...plotCards, newCard],
    });
    setEditingCard(newCard);
  };

  const handleSaveCard = (updated: PlotCard) => {
    onUpdateData({
      ...data,
      plot_cards: plotCards.map((c) => (c.card_id === updated.card_id ? updated : c)),
    });
    setEditingCard(null);
  };

  const handleDeleteCard = (cardId: string) => {
    onUpdateData({
      ...data,
      plot_cards: plotCards.filter((c) => c.card_id !== cardId),
    });
    setEditingCard(null);
  };

  const handleAddPlotline = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPlotlineName.trim();
    if (!trimmed) return;
    const newPl: Plotline = {
      plotline_id: `pl_${Date.now()}`,
      name: trimmed,
      color: newPlotlineColor,
    };
    onUpdateData({
      ...data,
      plotlines: [...plotlines, newPl],
    });
    setNewPlotlineName('');
    setNewPlotlineColor(PLOTLINE_COLORS[(plotlines.length + 1) % PLOTLINE_COLORS.length]);
    setAddingPlotline(false);
  };

  const handleUpdatePlotline = (plotlineId: string, patch: Partial<Plotline>) => {
    onUpdateData({
      ...data,
      plotlines: plotlines.map((p) => (p.plotline_id === plotlineId ? { ...p, ...patch } : p)),
    });
  };

  const handleDeletePlotline = (plotlineId: string) => {
    if (plotlines.length <= 1) return;
    onUpdateData({
      ...data,
      plotlines: plotlines.filter((p) => p.plotline_id !== plotlineId),
      plot_cards: plotCards.filter((c) => c.plotline_id !== plotlineId),
    });
  };

  const handleDropOnCell = (
    e: React.DragEvent,
    chapterId: string,
    sceneId: string | undefined,
    plotlineId: string
  ) => {
    e.preventDefault();
    const cardId = e.dataTransfer.getData('text/plain') || draggedCardId;
    setDropTargetKey(null);
    setDraggedCardId(null);
    if (!cardId) return;

    const moving = plotCards.find((c) => c.card_id === cardId);
    if (!moving) return;

    const targetCards = plotCards
      .filter(
        (c) =>
          c.card_id !== cardId &&
          c.plotline_id === plotlineId &&
          c.chapter_id === chapterId &&
          (sceneId ? c.scene_id === sceneId : !c.scene_id)
      )
      .sort((a, b) => a.order - b.order);

    const nextCards = plotCards.map((c) => {
      if (c.card_id === cardId) {
        return {
          ...c,
          chapter_id: chapterId,
          scene_id: sceneId,
          plotline_id: plotlineId,
          order: targetCards.length,
        };
      }
      return c;
    });

    onUpdateData({ ...data, plot_cards: nextCards });
  };

  const handleDropOnCard = (
    e: React.DragEvent,
    targetCard: PlotCard
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const cardId = e.dataTransfer.getData('text/plain') || draggedCardId;
    setDropTargetKey(null);
    setDraggedCardId(null);
    if (!cardId || cardId === targetCard.card_id) return;

    const movedCard = plotCards.find((c) => c.card_id === cardId);
    if (!movedCard) return;

    const updatedMoved: PlotCard = {
      ...movedCard,
      chapter_id: targetCard.chapter_id,
      scene_id: targetCard.scene_id,
      plotline_id: targetCard.plotline_id,
    };

    const sameCellOthers = plotCards
      .filter(
        (c) =>
          c.card_id !== cardId &&
          c.chapter_id === targetCard.chapter_id &&
          c.scene_id === targetCard.scene_id &&
          c.plotline_id === targetCard.plotline_id
      )
      .sort((a, b) => a.order - b.order);

    const insertIdx = sameCellOthers.findIndex((c) => c.card_id === targetCard.card_id);
    sameCellOthers.splice(insertIdx >= 0 ? insertIdx : sameCellOthers.length, 0, updatedMoved);

    const reorderedMap = new Map<string, PlotCard>();
    sameCellOthers.forEach((c, idx) => reorderedMap.set(c.card_id, { ...c, order: idx }));

    const nextAll = plotCards.map((c) => reorderedMap.get(c.card_id) || c);
    onUpdateData({ ...data, plot_cards: nextAll });
  };

  return (
    <div className="h-[calc(100vh-6rem)] flex flex-col corkboard-surface">
      {/* Subtle Top Toolbar */}
      <div className="px-6 py-3.5 border-b border-[var(--hairline)] bg-[var(--canvas-bg)]/95 backdrop-blur-sm flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
            Plot Grid
          </h1>
          <p className="text-xs text-[var(--ink-muted)]">
            Drag index cards across chapters, scenes, or plotlines to restructure your outline.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {addingPlotline ? (
            <form onSubmit={handleAddPlotline} className="flex items-center gap-2">
              <input
                type="text"
                autoFocus
                placeholder="Plotline name..."
                value={newPlotlineName}
                onChange={(e) => setNewPlotlineName(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-[var(--hairline)] bg-[var(--surface-bg)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)] w-44"
              />
              <div className="flex items-center gap-1">
                {PLOTLINE_COLORS.slice(0, 5).map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setNewPlotlineColor(col)}
                    className={`w-5 h-5 rounded-full transition-transform ${
                      newPlotlineColor === col ? 'scale-115 ring-2 ring-[var(--ink-primary)]/40' : 'opacity-80'
                    }`}
                    style={{ backgroundColor: col }}
                    aria-label={`Choose color ${col}`}
                  />
                ))}
              </div>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] text-xs font-medium hover:bg-[var(--accent-hover)]"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => setAddingPlotline(false)}
                className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                aria-label="Cancel adding plotline"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAddingPlotline(true)}
              className="px-3.5 py-2 rounded-lg bg-[var(--surface-bg)] border border-[var(--hairline)] text-[var(--ink-primary)] hover:border-[var(--accent)] text-xs font-medium flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
              Add plotline
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Corkboard Matrix */}
      <div className="flex-1 overflow-auto p-6">
        <div className="inline-block min-w-full align-top">
          <table className="border-separate border-spacing-3 w-max min-w-full">
            <thead>
              <tr>
                {/* Locked First Column Header */}
                <th className="sticky left-0 z-20 w-60 min-w-[240px] text-left align-bottom px-3 pb-2 bg-[var(--corkboard-bg)]">
                  <span className="text-xs font-semibold text-[var(--ink-muted)]">
                    Manuscript
                  </span>
                </th>

                {plotlines.map((pl) => (
                  <th
                    key={pl.plotline_id}
                    className="w-64 min-w-[256px] text-left align-top relative group"
                  >
                    <div
                      className="rounded-xl bg-[var(--surface-bg)] px-3.5 py-2.5 shadow-sm border border-[var(--hairline)] flex items-center justify-between gap-2"
                      style={{ borderTopWidth: '4px', borderTopColor: pl.color }}
                    >
                      <input
                        type="text"
                        value={pl.name}
                        onChange={(e) => handleUpdatePlotline(pl.plotline_id, { name: e.target.value })}
                        className="bg-transparent text-xs font-semibold text-[var(--ink-primary)] focus:outline-none w-full truncate"
                      />

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setColorMenuPlotlineId(colorMenuPlotlineId === pl.plotline_id ? null : pl.plotline_id)
                          }
                          className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] opacity-0 group-hover:opacity-100 transition-opacity"
                          title="Change plotline color"
                        >
                          <Palette className="w-3.5 h-3.5" />
                        </button>
                        {plotlines.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeletePlotline(pl.plotline_id)}
                            className="p-1 rounded text-[var(--ink-muted)] hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity"
                            title="Delete plotline"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {colorMenuPlotlineId === pl.plotline_id && (
                      <div className="absolute right-2 top-12 z-30 p-2 rounded-xl bg-[var(--surface-bg)] border border-[var(--hairline)] shadow-lg flex gap-1.5">
                        {PLOTLINE_COLORS.map((col) => (
                          <button
                            key={col}
                            type="button"
                            onClick={() => {
                              handleUpdatePlotline(pl.plotline_id, { color: col });
                              setColorMenuPlotlineId(null);
                            }}
                            className="w-5 h-5 rounded-full hover:scale-110 transition-transform"
                            style={{ backgroundColor: col }}
                            aria-label={`Set color ${col}`}
                          />
                        ))}
                      </div>
                    )}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {rows.map((row) => {
                if (row.type === 'chapter') {
                  return (
                    <tr key={row.rowKey}>
                      <td className="sticky left-0 z-10 px-3 pt-4 pb-1 bg-[var(--corkboard-bg)] align-top">
                        <button
                          type="button"
                          onClick={() => onOpenScene(row.chapterId)}
                          className="group flex items-center gap-1.5 text-left w-full"
                        >
                          <span className="font-stats text-[11px] text-[var(--ink-muted)]">
                            {String(row.chapterNum || 1).padStart(2, '0')}.
                          </span>
                          <span className="font-manuscript text-sm font-semibold text-[var(--ink-primary)] group-hover:text-[var(--accent)] transition-colors truncate">
                            {row.title}
                          </span>
                        </button>
                      </td>
                      {plotlines.map((pl) => {
                        const cellKey = `${row.chapterId}::__ch::${pl.plotline_id}`;
                        const chLevelCards = getCardsForCell(row.chapterId, undefined, pl.plotline_id);
                        return (
                          <td
                            key={cellKey}
                            onDragOver={(e) => {
                              e.preventDefault();
                              setDropTargetKey(cellKey);
                            }}
                            onDragLeave={() => setDropTargetKey(null)}
                            onDrop={(e) => handleDropOnCell(e, row.chapterId, undefined, pl.plotline_id)}
                            className={`align-top pt-3 pb-1 rounded-xl transition-colors ${
                              dropTargetKey === cellKey ? 'bg-[var(--accent-soft)]' : ''
                            }`}
                          >
                            {chLevelCards.length > 0 && (
                              <div className="space-y-2.5">
                                {chLevelCards.map((card) => (
                                  <IndexCard
                                    key={card.card_id}
                                    card={card}
                                    color={pl.color}
                                    isDragging={draggedCardId === card.card_id}
                                    onDragStart={(e) => {
                                      setDraggedCardId(card.card_id);
                                      e.dataTransfer.setData('text/plain', card.card_id);
                                    }}
                                    onDragEnd={() => {
                                      setDraggedCardId(null);
                                      setDropTargetKey(null);
                                    }}
                                    onDropOnCard={(e) => handleDropOnCard(e, card)}
                                    onClick={() => setEditingCard(card)}
                                  />
                                ))}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                }

                const scene = row.scene!;
                return (
                  <tr key={row.rowKey}>
                    {/* Locked Scene Row Label */}
                    <td className="sticky left-0 z-10 align-top bg-[var(--corkboard-bg)] pr-1">
                      <button
                        type="button"
                        onClick={() => onOpenScene(row.chapterId, scene.scene_id)}
                        className="w-full text-left rounded-xl px-3.5 py-3 bg-[var(--surface-bg)]/85 hover:bg-[var(--surface-bg)] border border-[var(--hairline)] transition-colors group"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--ink-primary)] group-hover:text-[var(--accent)] truncate">
                            {scene.title}
                          </span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-[var(--ink-muted)] opacity-0 group-hover:opacity-100 shrink-0 transition-opacity" />
                        </div>
                        <p className="text-[11px] text-[var(--ink-muted)] line-clamp-2 mt-1 leading-relaxed">
                          {scene.content.trim() || 'Empty scene — click to write'}
                        </p>
                      </button>
                    </td>

                    {/* Plotline Matrix Cells */}
                    {plotlines.map((pl) => {
                      const cellKey = `${row.chapterId}::${scene.scene_id}::${pl.plotline_id}`;
                      const cellCards = getCardsForCell(row.chapterId, scene.scene_id, pl.plotline_id);
                      const isOver = dropTargetKey === cellKey;

                      return (
                        <td
                          key={cellKey}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (dropTargetKey !== cellKey) setDropTargetKey(cellKey);
                          }}
                          onDragLeave={() => setDropTargetKey(null)}
                          onDrop={(e) => handleDropOnCell(e, row.chapterId, scene.scene_id, pl.plotline_id)}
                          className={`align-top min-h-[112px] p-2 rounded-xl border border-dashed transition-colors group/cell ${
                            isOver
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-transparent hover:border-[var(--hairline)] hover:bg-[var(--canvas-bg)]/45'
                          }`}
                        >
                          <div className="space-y-2.5 min-h-[88px] flex flex-col">
                            {cellCards.map((card) => (
                              <IndexCard
                                key={card.card_id}
                                card={card}
                                color={pl.color}
                                isDragging={draggedCardId === card.card_id}
                                onDragStart={(e) => {
                                  setDraggedCardId(card.card_id);
                                  e.dataTransfer.setData('text/plain', card.card_id);
                                }}
                                onDragEnd={() => {
                                  setDraggedCardId(null);
                                  setDropTargetKey(null);
                                }}
                                onDropOnCard={(e) => handleDropOnCard(e, card)}
                                onClick={() => setEditingCard(card)}
                              />
                            ))}

                            <button
                              type="button"
                              onClick={() => handleAddCard(row.chapterId, scene.scene_id, pl.plotline_id)}
                              className="mt-auto w-full py-2 rounded-lg text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-bg)]/80 opacity-0 group-hover/cell:opacity-100 focus:opacity-100 transition-all flex items-center justify-center gap-1"
                            >
                              <Plus className="w-3 h-3" />
                              Add card
                            </button>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Plot Card Modal */}
      <AnimatePresence>
        {editingCard && (
          <div
            className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setEditingCard(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-[var(--surface-bg)] border border-[var(--hairline)] shadow-2xl overflow-hidden"
              style={{
                borderTopWidth: '5px',
                borderTopColor:
                  plotlines.find((p) => p.plotline_id === editingCard.plotline_id)?.color || '#2E6B62',
              }}
            >
              <div className="p-6 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <input
                    type="text"
                    autoFocus
                    value={editingCard.title}
                    onChange={(e) => setEditingCard({ ...editingCard, title: e.target.value })}
                    placeholder="Plot card title..."
                    className="w-full bg-transparent text-lg font-semibold text-[var(--ink-primary)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setEditingCard(null)}
                    className="p-1 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    aria-label="Close card editor"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <textarea
                  rows={5}
                  value={editingCard.summary}
                  onChange={(e) => setEditingCard({ ...editingCard, summary: e.target.value })}
                  placeholder="Write a concise summary for this story beat..."
                  className="w-full rounded-xl border border-[var(--hairline)] bg-[var(--canvas-bg)] p-3 text-sm text-[var(--ink-primary)] leading-relaxed focus:outline-none focus:border-[var(--accent)] resize-none"
                />

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-[var(--ink-muted)]">Plotline</span>
                    <select
                      value={editingCard.plotline_id}
                      onChange={(e) => setEditingCard({ ...editingCard, plotline_id: e.target.value })}
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:outline-none"
                    >
                      {plotlines.map((pl) => (
                        <option key={pl.plotline_id} value={pl.plotline_id}>
                          {pl.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-[var(--ink-muted)]">Scene</span>
                    <select
                      value={`${editingCard.chapter_id}::${editingCard.scene_id || ''}`}
                      onChange={(e) => {
                        const [chId, scId] = e.target.value.split('::');
                        setEditingCard({
                          ...editingCard,
                          chapter_id: chId,
                          scene_id: scId || undefined,
                        });
                      }}
                      className="w-full rounded-lg border border-[var(--hairline)] bg-[var(--canvas-bg)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:outline-none"
                    >
                      {chapters.map((ch) => (
                        <React.Fragment key={ch.chapter_id}>
                          <option value={`${ch.chapter_id}::`}>{ch.title} (Chapter)</option>
                          {scenes
                            .filter((s) => s.chapter_id === ch.chapter_id)
                            .sort((a, b) => a.order - b.order)
                            .map((sc) => (
                              <option key={sc.scene_id} value={`${ch.chapter_id}::${sc.scene_id}`}>
                                &nbsp;&nbsp;{sc.title}
                              </option>
                            ))}
                        </React.Fragment>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[var(--hairline)]">
                  <button
                    type="button"
                    onClick={() => handleDeleteCard(editingCard.card_id)}
                    className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete card
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingCard(null)}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveCard(editingCard)}
                      className="px-4 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] text-xs font-semibold"
                    >
                      Save card
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

interface IndexCardProps {
  card: PlotCard;
  color: string;
  isDragging: boolean;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onDropOnCard: (e: React.DragEvent) => void;
  onClick: () => void;
}

const IndexCard: React.FC<IndexCardProps> = ({
  card,
  color,
  isDragging,
  onDragStart,
  onDragEnd,
  onDropOnCard,
  onClick,
}) => {
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDropOnCard}
      onClick={onClick}
      className={`group rounded-xl bg-white dark:bg-[#232327] shadow-[0_2px_10px_rgba(0,0,0,0.06)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35)] hover:shadow-[0_6px_18px_rgba(0,0,0,0.1)] p-3.5 cursor-grab active:cursor-grabbing transition-all select-none ${
        isDragging ? 'opacity-40 scale-95' : 'opacity-100'
      }`}
      style={{ borderTop: `4px solid ${color}` }}
    >
      <div className="flex items-start justify-between gap-1.5">
        <h3 className="text-[13px] font-bold text-[#222222] dark:text-[#E4E4E7] leading-snug">
          {card.title || 'Untitled beat'}
        </h3>
        <GripVertical className="w-3.5 h-3.5 text-[#7C766D] opacity-0 group-hover:opacity-60 shrink-0 mt-0.5" />
      </div>
      <p className="text-xs text-[#59554E] dark:text-[#A1A1AA] line-clamp-3 mt-1.5 leading-relaxed">
        {card.summary || 'Click to add a short summary.'}
      </p>
    </div>
  );
};
