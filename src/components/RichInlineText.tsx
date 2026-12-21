import React from 'react';

interface RichInlineTextProps {
  text: string;
  className?: string;
  strongClassName?: string;
}

/**
 * Safely renders inline **bold** segments into <strong> elements without
 * any HTML injection.
 */
export const RichInlineText: React.FC<RichInlineTextProps> = ({
  text,
  className,
  strongClassName = 'font-bold text-zinc-950',
}) => {
  if (!text) return null;
  const parts = text.split(/(\*\*[^*]+?\*\*)/g);

  return (
    <span className={className}>
      {parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <strong key={idx} className={strongClassName}>
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </span>
  );
};
