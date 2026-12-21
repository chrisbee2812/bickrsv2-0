import React from 'react';
import { CheckCircle2, Sparkles, AlertCircle, ArrowRight } from 'lucide-react';
import type { AiFrenchFeedback } from '../types';

interface AiFeedbackCardProps {
  feedback: AiFrenchFeedback;
  onDismiss?: () => void;
}

export const AiFeedbackCard: React.FC<AiFeedbackCardProps> = ({
  feedback,
  onDismiss,
}) => {
  const tierStyles =
    feedback.verdict === 'excellent'
      ? {
          border: 'border-emerald-200',
          bg: 'bg-emerald-50/50',
          badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
          iconColor: 'text-emerald-700',
        }
      : feedback.verdict === 'good'
        ? {
            border: 'border-blue-200',
            bg: 'bg-blue-50/50',
            badge: 'bg-blue-100 text-blue-800 border-blue-200',
            iconColor: 'text-blue-700',
          }
        : {
            border: 'border-amber-200',
            bg: 'bg-amber-50/50',
            badge: 'bg-amber-100 text-amber-800 border-amber-200',
            iconColor: 'text-amber-700',
          };

  return (
    <div
      className={`rounded-xl border ${tierStyles.border} ${tierStyles.bg} p-4 space-y-3 text-xs`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border font-semibold ${tierStyles.badge}`}
          >
            {feedback.verdict === 'excellent' ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : feedback.verdict === 'good' ? (
              <Sparkles className="w-3.5 h-3.5" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5" />
            )}
            {feedback.scoreLabel}
          </span>
          <span className="text-[11px] font-mono text-zinc-500">AI Tutor Feedback</span>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="text-[11px] text-zinc-500 hover:text-zinc-900"
          >
            Hide
          </button>
        )}
      </div>

      <div className="space-y-1.5 text-zinc-700 leading-relaxed">
        {feedback.comprehensionCheck && (
          <p>
            <span className="font-semibold text-zinc-900">Task &amp; Accuracy: </span>
            {feedback.comprehensionCheck}
          </p>
        )}
        {feedback.strengths && (
          <p>
            <span className="font-semibold text-zinc-900">Strengths: </span>
            {feedback.strengths}
          </p>
        )}
      </div>

      {feedback.corrections && feedback.corrections.length > 0 && (
        <div className="bg-white/90 border border-zinc-200/80 rounded-lg p-3 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
            Suggested Corrections
          </div>
          <div className="space-y-2">
            {feedback.corrections.map((corr, idx) => (
              <div key={idx} className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5 font-serif text-sm">
                  <span className="line-through text-red-700 bg-red-50 px-1.5 py-0.5 rounded">
                    {corr.original}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span className="font-semibold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded">
                    {corr.corrected}
                  </span>
                </div>
                <p className="text-zinc-600">{corr.explanation}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {feedback.correctedVersion && (
        <div className="bg-white/90 border border-zinc-200/80 rounded-lg p-3 space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
            Natural French Version
          </div>
          <p className="font-serif text-sm text-zinc-900 leading-relaxed whitespace-pre-line">
            {feedback.correctedVersion}
          </p>
        </div>
      )}

      {feedback.nextTip && (
        <p className="text-zinc-700">
          <span className="font-semibold text-zinc-900">Tip: </span>
          {feedback.nextTip}
        </p>
      )}
    </div>
  );
};
