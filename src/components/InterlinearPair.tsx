import React from 'react';

interface RichSegment {
  text: string;
  bold: boolean;
}

function parseRichSegments(text: string): RichSegment[] {
  if (!text) return [];
  const regex = /\*\*([^*\n]+?)\*\*/g;
  const segments: RichSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index), bold: false });
    }
    segments.push({ text: match[1], bold: true });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), bold: false });
  }
  return segments;
}

function splitRichWords(text: string): RichSegment[][] {
  const segments = parseRichSegments(text);
  const words: RichSegment[][] = [];
  let currentWord: RichSegment[] = [];

  for (const seg of segments) {
    const pieces = seg.text.split(/(\s+)/);
    for (const piece of pieces) {
      if (!piece) continue;
      if (/^\s+$/.test(piece)) {
        if (currentWord.length > 0) {
          words.push(currentWord);
          currentWord = [];
        }
      } else {
        currentWord.push({ text: piece, bold: seg.bold });
      }
    }
  }

  if (currentWord.length > 0) {
    words.push(currentWord);
  }

  return words;
}

interface DistributedLineProps {
  text: string;
  className: string;
}

const DistributedLine: React.FC<DistributedLineProps> = ({ text, className }) => {
  const words = splitRichWords(text);

  if (words.length === 0) {
    return <span className={`${className} block w-full`}>{'\u00A0'}</span>;
  }

  return (
    <span
      className={`${className} flex flex-wrap items-baseline justify-evenly w-full gap-x-[0.28em]`}
    >
      {words.map((wordSegments, wIdx) => (
        <span key={wIdx} className="inline-block whitespace-nowrap">
          {wordSegments.map((seg, sIdx) =>
            seg.bold ? (
              <strong key={sIdx} className="font-bold">
                {seg.text}
              </strong>
            ) : (
              <React.Fragment key={sIdx}>{seg.text}</React.Fragment>
            ),
          )}
        </span>
      ))}
    </span>
  );
};

interface InterlinearPairProps {
  en: string;
  fr: string;
  dataTokenId?: string;
  highlighted?: boolean;
  onClick?: () => void;
  title?: string;
  className?: string;
  enClassName?: string;
  frClassName?: string;
}

export const InterlinearPair: React.FC<InterlinearPairProps> = ({
  en,
  fr,
  dataTokenId,
  highlighted = false,
  onClick,
  title,
  className = '',
  enClassName = 'text-[11px] sm:text-[12px] font-sans font-medium leading-[1.05] mb-0.5 text-blue-700',
  frClassName = 'font-serif text-[19px] sm:text-[21px] leading-[1.12] text-zinc-900',
}) => {
  const hasGloss = en.trim().length > 0;
  const highlightClass = highlighted
    ? 'bg-blue-100/95 ring-1 ring-blue-300 text-blue-950'
    : '';
  const interactiveClass = onClick ? 'cursor-pointer' : '';

  return (
    <span
      data-token-id={dataTokenId}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      title={title}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`interlinear-pair scroll-mt-40 ${highlightClass} ${interactiveClass} ${className}`}
    >
      <DistributedLine
        text={hasGloss ? en : ''}
        className={`${enClassName} ${hasGloss ? '' : 'text-transparent select-none'}`}
      />
      <DistributedLine
        text={fr}
        className={`${frClassName} ${highlighted ? 'text-blue-950 font-medium' : ''}`}
      />
    </span>
  );
};
