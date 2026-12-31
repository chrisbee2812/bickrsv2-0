import React from 'react';
import type { ContentBlock } from '../types';
import { RichInlineText } from './RichInlineText';
import { InterlinearPair } from './InterlinearPair';

interface ContentBlocksRendererProps {
  blocks: ContentBlock[];
}

export const ContentBlocksRenderer: React.FC<ContentBlocksRendererProps> = ({ blocks }) => {
  if (!blocks || blocks.length === 0) return null;

  return (
    <div className="space-y-5">
      {blocks.map((block) => {
        if (block.type === 'subheading') {
          return (
            <h3
              key={block.id}
              className="font-serif text-lg sm:text-xl font-semibold text-zinc-800 pt-2"
            >
              <RichInlineText text={block.text} />
            </h3>
          );
        }

        if (block.type === 'paragraph') {
          return (
            <p
              key={block.id}
              className="text-[15px] sm:text-base text-zinc-700 leading-[1.75] whitespace-pre-line max-w-[72ch]"
            >
              <RichInlineText text={block.text} />
            </p>
          );
        }

        if (block.type === 'list') {
          const ListTag = block.ordered ? 'ol' : 'ul';
          return (
            <ListTag
              key={block.id}
              className={`space-y-2 pl-5 max-w-[70ch] text-[15px] text-zinc-700 leading-relaxed ${
                block.ordered ? 'list-decimal' : 'list-disc'
              }`}
            >
              {block.items
                .filter((item) => item.trim().length > 0)
                .map((item, idx) => (
                  <li key={idx} className="pl-1">
                    <RichInlineText text={item} />
                  </li>
                ))}
            </ListTag>
          );
        }

        if (block.type === 'table') {
          const getCells = (row: unknown): string[] =>
            Array.isArray(row) ? row : ((row as { cells?: string[] })?.cells ?? []);
          const firstRowCells = getCells(block.rows[0]);
          const colCount = Math.max(1, block.headers.length || firstRowCells.length || 1);
          return (
            <div
              key={block.id}
              className="overflow-x-auto border border-zinc-200 rounded-xl bg-white"
            >
              <table className="w-full text-left border-collapse text-sm">
                {block.hasHeader && block.headers.length > 0 && (
                  <thead>
                    <tr className="bg-zinc-50 border-b border-zinc-200">
                      {block.headers.slice(0, colCount).map((h, hIdx) => (
                        <th
                          key={hIdx}
                          className="px-4 py-3 text-xs font-semibold text-zinc-800 border-r last:border-r-0 border-zinc-200/80"
                        >
                          <RichInlineText text={h} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                )}
                <tbody className="divide-y divide-zinc-100">
                  {block.rows.map((row, rIdx) => {
                    const cells = getCells(row);
                    return (
                      <tr key={rIdx} className="hover:bg-zinc-50/40">
                        {Array.from({ length: colCount }).map((_, cIdx) => (
                          <td
                            key={cIdx}
                            className="px-4 py-2.5 text-sm text-zinc-700 border-r last:border-r-0 border-zinc-100 align-top"
                          >
                            <RichInlineText text={cells[cIdx] || ''} />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        }

        if (block.type === 'interlinear') {
          return (
            <div
              key={block.id}
              className="p-5 sm:p-6 bg-zinc-50/80 border border-zinc-200 rounded-xl space-y-3"
            >
              {block.caption && (
                <div className="text-xs font-mono text-zinc-500">{block.caption}</div>
              )}
              <p className="flex flex-wrap items-end gap-x-2.5 gap-y-1.5 leading-[1.1]">
                {block.tokens.map((token) => (
                  <InterlinearPair
                    key={token.id}
                    en={token.en}
                    fr={token.fr}
                    enClassName="text-[11px] sm:text-xs font-sans font-medium text-blue-700 leading-[1.05] mb-0.5"
                    frClassName="font-serif text-lg sm:text-xl leading-[1.12] text-zinc-900"
                  />
                ))}
              </p>
            </div>
          );
        }

        return null;
      })}
    </div>
  );
};
