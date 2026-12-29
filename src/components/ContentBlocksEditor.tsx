import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Heading2,
  List,
  Pilcrow,
  Plus,
  Table as TableIcon,
  Trash2,
} from 'lucide-react';
import type { ContentBlock } from '../types';
import { uid } from '../utils/textAlignment';

interface ContentBlocksEditorProps {
  blocks: ContentBlock[];
  onChange: (next: ContentBlock[]) => void;
  allowInterlinear?: boolean;
}

export const ContentBlocksEditor: React.FC<ContentBlocksEditorProps> = ({
  blocks,
  onChange,
  allowInterlinear = true,
}) => {
  const moveBlock = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const removeBlock = (id: string) => {
    onChange(blocks.filter((b) => b.id !== id));
  };

  const updateBlock = (id: string, updated: ContentBlock) => {
    onChange(blocks.map((b) => (b.id === id ? updated : b)));
  };

  const addSubheading = () => {
    onChange([...blocks, { id: uid('blk'), type: 'subheading', text: '' }]);
  };

  const addParagraph = () => {
    onChange([...blocks, { id: uid('blk'), type: 'paragraph', text: '' }]);
  };

  const addList = (ordered: boolean) => {
    onChange([...blocks, { id: uid('blk'), type: 'list', ordered, items: [''] }]);
  };

  const addTable = (cols: 1 | 2 | 3) => {
    const headers = Array.from({ length: cols }, (_, i) => `Column ${i + 1}`);
    const emptyCells = Array.from({ length: cols }, () => '');
    onChange([
      ...blocks,
      {
        id: uid('blk'),
        type: 'table',
        hasHeader: true,
        headers,
        rows: [{ cells: [...emptyCells] }, { cells: [...emptyCells] }],
      },
    ]);
  };

  const addInterlinear = () => {
    onChange([
      ...blocks,
      {
        id: uid('blk'),
        type: 'interlinear',
        caption: 'Dual-Reading Format Example',
        tokens: [
          { id: uid('tok'), fr: 'Bonjour,', en: 'Hello,' },
          { id: uid('tok'), fr: 'comment allez-vous ?', en: 'how are you?' },
        ],
      },
    ]);
  };

  return (
    <div className="space-y-4">
      {blocks.length === 0 && (
        <div className="p-6 border border-dashed border-zinc-300 rounded-xl text-center text-xs text-zinc-500">
          No content blocks in this section yet. Add a subheading, paragraph, list, table (1–4 columns), or dual-reading sample below.
        </div>
      )}

      {blocks.map((block, bIdx) => (
        <div
          key={block.id}
          className="p-4 bg-zinc-50/60 border border-zinc-200 rounded-xl space-y-3"
        >
          {/* Block Header */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-200/70">
            <span className="text-[11px] font-mono font-medium text-zinc-500">
              {block.type === 'subheading' && 'Subheading (supports **bold**)'}
              {block.type === 'paragraph' && 'Paragraph (supports **bold**)'}
              {block.type === 'list' &&
                `${block.ordered ? 'Numbered' : 'Bullet'} List (supports **bold**)`}
              {block.type === 'table' &&
                `Table (${block.headers.length} column${block.headers.length === 1 ? '' : 's'})`}
              {block.type === 'interlinear' && 'Dual-Reading Interlinear Sample'}
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={bIdx === 0}
                onClick={() => moveBlock(bIdx, -1)}
                title="Move block up"
                className="p-1 text-zinc-400 hover:text-zinc-800 disabled:opacity-30 rounded"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={bIdx === blocks.length - 1}
                onClick={() => moveBlock(bIdx, 1)}
                title="Move block down"
                className="p-1 text-zinc-400 hover:text-zinc-800 disabled:opacity-30 rounded"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => removeBlock(block.id)}
                title="Remove block"
                className="p-1 text-zinc-400 hover:text-red-600 rounded"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* SUBHEADING */}
          {block.type === 'subheading' && (
            <input
              type="text"
              value={block.text}
              onChange={(e) => updateBlock(block.id, { ...block, text: e.target.value })}
              placeholder="Write a subheading here (supports **bold**)..."
              className="w-full px-3 py-2 font-serif text-base font-semibold text-zinc-900 placeholder:text-zinc-400 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          )}

          {/* PARAGRAPH */}
          {block.type === 'paragraph' && (
            <textarea
              rows={3}
              value={block.text}
              onChange={(e) => updateBlock(block.id, { ...block, text: e.target.value })}
              placeholder="Write your text here. Highlight text and click Bold (B) in the bottom bar—or wrap words in **double asterisks**—to make text bold."
              className="w-full px-3 py-2 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          )}

          {/* LIST */}
          {block.type === 'list' && (
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => updateBlock(block.id, { ...block, ordered: false })}
                  className={`px-2.5 py-1 text-xs rounded border ${
                    !block.ordered
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-white text-zinc-600 border-zinc-200'
                  }`}
                >
                  Bullets
                </button>
                <button
                  type="button"
                  onClick={() => updateBlock(block.id, { ...block, ordered: true })}
                  className={`px-2.5 py-1 text-xs rounded border ${
                    block.ordered
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-white text-zinc-600 border-zinc-200'
                  }`}
                >
                  Numbered
                </button>
              </div>

              {block.items.map((item, iIdx) => (
                <div key={iIdx} className="flex items-center gap-2">
                  <span className="text-xs font-mono text-zinc-400 w-5 text-right shrink-0">
                    {block.ordered ? `${iIdx + 1}.` : '•'}
                  </span>
                  <input
                    type="text"
                    value={item}
                    onChange={(e) => {
                      const nextItems = block.items.map((it, idx) =>
                        idx === iIdx ? e.target.value : it,
                      );
                      updateBlock(block.id, { ...block, items: nextItems });
                    }}
                    placeholder={`List item ${iIdx + 1} (supports **bold**)`}
                    className="flex-1 px-3 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateBlock(block.id, {
                        ...block,
                        items: block.items.filter((_, idx) => idx !== iIdx),
                      })
                    }
                    className="p-1 text-zinc-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  updateBlock(block.id, { ...block, items: [...block.items, ''] })
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline pt-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add List Item
              </button>
            </div>
          )}

          {/* TABLE */}
          {block.type === 'table' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-zinc-600">Columns:</span>
                  {[1, 2, 3, 4].map((colNum) => (
                    <button
                      key={colNum}
                      type="button"
                      onClick={() => {
                        const nextHeaders = Array.from(
                          { length: colNum },
                          (_, i) => block.headers[i] ?? `Column ${i + 1}`,
                        );
                        const nextRows = block.rows.map((r) => ({
                          cells: Array.from({ length: colNum }, (_, i) => r.cells[i] ?? ''),
                        }));
                        updateBlock(block.id, {
                          ...block,
                          headers: nextHeaders,
                          rows: nextRows,
                        });
                      }}
                      className={`px-2.5 py-1 text-xs font-mono rounded border ${
                        block.headers.length === colNum
                          ? 'bg-blue-700 text-white border-blue-700'
                          : 'bg-white text-zinc-700 border-zinc-200'
                      }`}
                    >
                      {colNum} col
                    </button>
                  ))}
                </div>

                <label className="inline-flex items-center gap-1.5 text-xs text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={block.hasHeader}
                    onChange={(e) =>
                      updateBlock(block.id, { ...block, hasHeader: e.target.checked })
                    }
                  />
                  Show header row
                </label>
              </div>

              <div className="space-y-2 overflow-x-auto">
                {block.hasHeader && (
                  <div className="flex gap-2">
                    {block.headers.map((h, hIdx) => (
                      <input
                        key={hIdx}
                        type="text"
                        value={h}
                        onChange={(e) => {
                          const nextHeaders = block.headers.map((val, idx) =>
                            idx === hIdx ? e.target.value : val,
                          );
                          updateBlock(block.id, { ...block, headers: nextHeaders });
                        }}
                        placeholder={`Header ${hIdx + 1}`}
                        className="flex-1 min-w-30 px-2.5 py-1.5 text-xs font-semibold text-zinc-900 placeholder:text-zinc-400 bg-zinc-100 border border-zinc-200 rounded"
                      />
                    ))}
                    <span className="w-7 shrink-0" />
                  </div>
                )}

                {block.rows.map((row, rIdx) => (
                  <div key={rIdx} className="flex gap-2 items-center">
                    {block.headers.map((_, cIdx) => (
                      <input
                        key={cIdx}
                        type="text"
                        value={row.cells[cIdx] || ''}
                        onChange={(e) => {
                          const nextRows = block.rows.map((r, ri) =>
                            ri === rIdx
                              ? {
                                  cells: block.headers.map((__, ci) =>
                                    ci === cIdx ? e.target.value : r.cells[ci] || '',
                                  ),
                                }
                              : r,
                          );
                          updateBlock(block.id, { ...block, rows: nextRows });
                        }}
                        placeholder={`Row ${rIdx + 1}, Col ${cIdx + 1}`}
                        className="flex-1 min-w-30 px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 bg-white border border-zinc-200 rounded"
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock(block.id, {
                          ...block,
                          rows: block.rows.filter((_, ri) => ri !== rIdx),
                        })
                      }
                      className="w-7 p-1 text-zinc-400 hover:text-red-600 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  updateBlock(block.id, {
                    ...block,
                    rows: [...block.rows, { cells: block.headers.map(() => '') }],
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Table Row
              </button>
            </div>
          )}

          {/* INTERLINEAR SAMPLE */}
          {block.type === 'interlinear' && (
            <div className="space-y-3">
              <input
                type="text"
                value={block.caption || ''}
                onChange={(e) =>
                  updateBlock(block.id, { ...block, caption: e.target.value })
                }
                placeholder="Optional caption (e.g. Example of Dual-Reading Format)"
                className="w-full px-3 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 bg-white border border-zinc-200 rounded-lg"
              />
              <div className="flex flex-wrap gap-2">
                {block.tokens.map((tok, tIdx) => (
                  <div
                    key={tok.id}
                    className="p-2 bg-white border border-zinc-200 rounded-lg flex flex-col gap-1 min-w-32.5"
                  >
                    <input
                      type="text"
                      value={tok.en}
                      onChange={(e) =>
                        updateBlock(block.id, {
                          ...block,
                          tokens: block.tokens.map((t, i) =>
                            i === tIdx ? { ...t, en: e.target.value } : t,
                          ),
                        })
                      }
                      placeholder="English above"
                      className="px-2 py-1 text-xs font-medium text-blue-800 placeholder:text-zinc-500 bg-white border border-zinc-200 rounded"
                    />
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={tok.fr}
                        onChange={(e) =>
                          updateBlock(block.id, {
                            ...block,
                            tokens: block.tokens.map((t, i) =>
                              i === tIdx ? { ...t, fr: e.target.value } : t,
                            ),
                          })
                        }
                        placeholder="French below"
                        className="flex-1 min-w-0 px-2 py-1 font-serif text-sm text-zinc-900 placeholder:text-zinc-500 bg-white border border-zinc-200 rounded"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateBlock(block.id, {
                            ...block,
                            tokens: block.tokens.filter((_, i) => i !== tIdx),
                          })
                        }
                        className="p-1 text-zinc-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  updateBlock(block.id, {
                    ...block,
                    tokens: [...block.tokens, { id: uid('tok'), fr: '', en: '' }],
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Add French/English Pair
              </button>
            </div>
          )}
        </div>
      ))}

      {/* Add Block Controls */}
      <div className="flex flex-wrap items-center gap-2 pt-2">
        <button
          type="button"
          onClick={addSubheading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg"
        >
          <Heading2 className="w-3.5 h-3.5 text-blue-700" />
          + Subheading
        </button>
        <button
          type="button"
          onClick={addParagraph}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg"
        >
          <Pilcrow className="w-3.5 h-3.5 text-blue-700" />
          + Paragraph
        </button>
        <button
          type="button"
          onClick={() => addList(false)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg"
        >
          <List className="w-3.5 h-3.5 text-blue-700" />
          + List
        </button>
        <button
          type="button"
          onClick={() => addTable(2)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg"
        >
          <TableIcon className="w-3.5 h-3.5 text-blue-700" />
          + Table (1–4 Cols)
        </button>
        {allowInterlinear && (
          <button
            type="button"
            onClick={addInterlinear}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg"
          >
            <BookOpen className="w-3.5 h-3.5 text-blue-700" />
            + Dual-Reading Sample
          </button>
        )}
      </div>
    </div>
  );
};
