import React, { useEffect, useRef, useState } from 'react';
import { Bold, ChevronDown, ChevronUp, Keyboard } from 'lucide-react';

const LOWERCASE_CHARS = [
  'é',
  'è',
  'ê',
  'ë',
  'à',
  'â',
  'ç',
  'ù',
  'û',
  'ü',
  'î',
  'ï',
  'ô',
  'œ',
  'æ',
  '«',
  '»',
  '’',
];

const UPPERCASE_CHARS = [
  'É',
  'È',
  'Ê',
  'Ë',
  'À',
  'Â',
  'Ç',
  'Ù',
  'Û',
  'Ü',
  'Î',
  'Ï',
  'Ô',
  'Œ',
  'Æ',
  '«',
  '»',
  '’',
];

function isTextEditableElement(
  el: EventTarget | null,
): el is HTMLInputElement | HTMLTextAreaElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el instanceof HTMLTextAreaElement) {
    return !el.readOnly && !el.disabled;
  }
  if (el instanceof HTMLInputElement) {
    const allowedTypes = ['text', 'search', 'url', ''];
    return allowedTypes.includes(el.type) && !el.readOnly && !el.disabled;
  }
  return false;
}

export const FrenchAccentBar: React.FC = () => {
  const [expanded, setExpanded] = useState(true);
  const [uppercase, setUppercase] = useState(false);
  const lastTargetRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const [hasTarget, setHasTarget] = useState(false);

  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      if (isTextEditableElement(e.target)) {
        lastTargetRef.current = e.target;
        setHasTarget(true);
      }
    };
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, []);

  const applyValueUpdate = (
    active: HTMLInputElement | HTMLTextAreaElement,
    nextValue: string,
    selStart: number,
    selEnd: number,
  ) => {
    const proto =
      active instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    const valueSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (valueSetter) {
      valueSetter.call(active, nextValue);
    } else {
      active.value = nextValue;
    }

    active.dispatchEvent(new Event('input', { bubbles: true }));
    requestAnimationFrame(() => {
      active.setSelectionRange(selStart, selEnd);
    });
  };

  const insertCharacter = (char: string) => {
    const active = isTextEditableElement(document.activeElement)
      ? document.activeElement
      : lastTargetRef.current;

    if (!active || !document.contains(active)) return;

    active.focus();
    const start = active.selectionStart ?? active.value.length;
    const end = active.selectionEnd ?? active.value.length;
    const nextValue = active.value.slice(0, start) + char + active.value.slice(end);
    const nextCursor = start + char.length;
    applyValueUpdate(active, nextValue, nextCursor, nextCursor);
  };

  const toggleBoldSelection = () => {
    const active = isTextEditableElement(document.activeElement)
      ? document.activeElement
      : lastTargetRef.current;

    if (!active || !document.contains(active)) return;

    active.focus();
    const start = active.selectionStart ?? active.value.length;
    const end = active.selectionEnd ?? active.value.length;
    const selected = active.value.slice(start, end);

    if (selected.startsWith('**') && selected.endsWith('**') && selected.length > 4) {
      const unwrapped = selected.slice(2, -2);
      const nextValue = active.value.slice(0, start) + unwrapped + active.value.slice(end);
      applyValueUpdate(active, nextValue, start, start + unwrapped.length);
      return;
    }

    if (selected.length > 0) {
      const wrapped = `**${selected}**`;
      const nextValue = active.value.slice(0, start) + wrapped + active.value.slice(end);
      applyValueUpdate(active, nextValue, start, start + wrapped.length);
    } else {
      const placeholder = '**bold**';
      const nextValue = active.value.slice(0, start) + placeholder + active.value.slice(end);
      applyValueUpdate(active, nextValue, start + 2, start + 6);
    }
  };

  const chars = uppercase ? UPPERCASE_CHARS : LOWERCASE_CHARS;

  return (
    <div className="fixed bottom-3 right-3 sm:right-6 z-40 max-w-[calc(100vw-1.5rem)]">
      {!expanded ? (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setExpanded(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-zinc-300 shadow-md rounded-lg text-xs font-medium text-zinc-800 hover:bg-zinc-50 transition-colors"
        >
          <Keyboard className="w-3.5 h-3.5 text-blue-700" />
          <span>Accents &amp; Bold</span>
          <ChevronUp className="w-3.5 h-3.5 text-zinc-400" />
        </button>
      ) : (
        <div className="bg-white/95 backdrop-blur border border-zinc-300 shadow-lg rounded-xl px-2.5 py-2 flex flex-wrap items-center gap-1">
          <div className="flex items-center gap-1.5 pr-2 mr-1 border-r border-zinc-200">
            <Keyboard className="w-3.5 h-3.5 text-blue-700 shrink-0" />
            <span className="text-[11px] font-medium text-zinc-600 hidden sm:inline whitespace-nowrap">
              {hasTarget ? 'Format / Accents:' : 'Click any text box first'}
            </span>
          </div>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleBoldSelection}
            title="Highlight selected text in bold (**text**)"
            aria-label="Bold selected text"
            className="inline-flex items-center gap-1 px-2 h-7 text-xs font-bold text-zinc-900 bg-zinc-100 hover:bg-blue-50 hover:text-blue-800 border border-zinc-200 rounded transition-colors mr-1"
          >
            <Bold className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Bold</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setUppercase((prev) => !prev)}
            title="Toggle uppercase accents"
            aria-pressed={uppercase}
            className={`px-2 py-1 text-[11px] font-mono font-semibold rounded border transition-colors ${
              uppercase
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-zinc-100 text-zinc-700 border-zinc-200 hover:bg-zinc-200'
            }`}
          >
            {uppercase ? 'MAJ' : 'min'}
          </button>

          <div className="flex flex-wrap items-center gap-1">
            {chars.map((char) => (
              <button
                key={char}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertCharacter(char)}
                aria-label={`Insert ${char}`}
                className="min-w-[28px] h-7 px-1.5 font-serif text-sm font-medium text-zinc-900 bg-zinc-50 hover:bg-blue-50 hover:text-blue-800 hover:border-blue-300 border border-zinc-200 rounded transition-colors"
              >
                {char}
              </button>
            ))}
          </div>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setExpanded(false)}
            aria-label="Minimize French accent bar"
            className="ml-1 p-1 text-zinc-400 hover:text-zinc-700 rounded"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
