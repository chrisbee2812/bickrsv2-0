import React from 'react';
import { CheckCircle2, Sparkles, AlertCircle, ArrowRight, TrendingUp } from 'lucide-react';
import type { AiFrenchFeedback } from '../types';

interface AiFeedbackCardProps {
  feedback: AiFrenchFeedback;
  onDismiss?: () => void;
  hideFullRewrite?: boolean;
}

export const AiFeedbackCard: React.FC<AiFeedbackCardProps> = ({
  feedback,
  onDismiss,
  hideFullRewrite = false,
}) => {
  const tierStyles =
    feedback.verdict === 'excellent'
      ? {
          border: 'border-emerald-200',
          bg: 'bg-emerald-50/50',
          badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
          bar: 'bg-emerald-600',
        }
      : feedback.verdict === 'good'
        ? {
            border: 'border-blue-200',
            bg: 'bg-blue-50/50',
            badge: 'bg-blue-100 text-blue-800 border-blue-200',
            bar: 'bg-blue-600',
          }
        : {
            border: 'border-amber-200',
            bg: 'bg-amber-50/50',
            badge: 'bg-amber-100 text-amber-800 border-amber-200',
            bar: 'bg-amber-500',
          };

  const scoreDelta =
    typeof feedback.overallScore === 'number' && typeof feedback.previousScore === 'number'
      ? feedback.overallScore - feedback.previousScore
      : null;

  return (
    <div
      className={`rounded-xl border ${tierStyles.border} ${tierStyles.bg} p-4 sm:p-5 space-y-4 text-xs`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {typeof feedback.overallScore === 'number' && (
            <span className="inline-flex items-baseline gap-1 px-2.5 py-0.5 rounded-md bg-zinc-900 text-white font-mono font-bold tabular-nums text-xs">
              {feedback.overallScore}
              <span className="text-[10px] font-normal text-zinc-300">/100</span>
            </span>
          )}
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
          {scoreDelta !== null && (
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-mono font-semibold tabular-nums ${
                scoreDelta > 0
                  ? 'text-emerald-700'
                  : scoreDelta < 0
                    ? 'text-red-700'
                    : 'text-zinc-500'
              }`}
            >
              <TrendingUp className="w-3 h-3" />
              {scoreDelta > 0 ? `+${scoreDelta}` : scoreDelta} vs last draft
            </span>
          )}
          {feedback.attemptNumber && feedback.attemptNumber > 1 && (
            <span className="text-[11px] font-mono text-zinc-500">
              Attempt {feedback.attemptNumber}
            </span>
          )}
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

      {/* 5-Criterion Weighted Rubric */}
      {feedback.rubric && feedback.rubric.length > 0 && (
        <div className="bg-white/95 border border-zinc-200/90 rounded-lg p-3.5 space-y-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
            Score Breakdown
          </div>
          <div className="space-y-2.5">
            {feedback.rubric.map((crit) => {
              const barColor =
                crit.score >= 82
                  ? 'bg-emerald-600'
                  : crit.score >= 60
                    ? 'bg-blue-600'
                    : 'bg-amber-500';
              return (
                <div key={crit.key} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-zinc-800">
                      {crit.label}{' '}
                      <span className="font-mono text-[10px] text-zinc-400">
                        ({crit.weight}%)
                      </span>
                    </span>
                    <span className="font-mono font-semibold text-zinc-900 tabular-nums">
                      {crit.score}/100
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.max(4, Math.min(100, crit.score))}%` }}
                    />
                  </div>
                  {crit.comment && (
                    <p className="text-[11px] text-zinc-600 leading-snug">{crit.comment}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Summary & Positive Feedback */}
      <div className="space-y-1.5 text-zinc-700 leading-relaxed">
        {feedback.comprehensionCheck && (
          <p>
            <span className="font-semibold text-zinc-900">Task &amp; Accuracy: </span>
            {feedback.comprehensionCheck}
          </p>
        )}
        {feedback.strengths && (
          <p>
            <span className="font-semibold text-emerald-900">What went well: </span>
            {feedback.strengths}
          </p>
        )}
      </div>

      {/* Targeted Corrections with Explanations */}
      {feedback.corrections && feedback.corrections.length > 0 && (
        <div className="bg-white/95 border border-zinc-200/80 rounded-lg p-3 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
            Corrections &amp; Explanations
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

      {/* Suggestions for Improvement */}
      {feedback.improvements && feedback.improvements.length > 0 && (
        <div className="bg-white/90 border border-zinc-200/80 rounded-lg p-3 space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
            Suggestions for Your Revision
          </div>
          <ul className="list-disc pl-4 space-y-1 text-zinc-700">
            {feedback.improvements.map((tip, idx) => (
              <li key={idx}>{tip}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Only show Natural French Version for short reading-comprehension answers */}
      {!hideFullRewrite && feedback.correctedVersion && feedback.correctedVersion.trim().length > 0 && (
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
