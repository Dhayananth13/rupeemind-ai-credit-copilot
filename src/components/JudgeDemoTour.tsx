import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { ScreenId } from '../types.ts';

export interface TourStep {
  title: string;
  screen: ScreenId;
  aiAction: string;
  aiEnabled: boolean;
  selectHero?: boolean;
}

export const JUDGE_TOUR_STEPS: TourStep[] = [
  {
    title: '1. Portfolio intelligence',
    screen: 'portfolio',
    aiEnabled: true,
    aiAction: 'Generated 1,000 synthetic merchants and scored every shop live in the browser.',
  },
  {
    title: '2. Spotlight: Murugan Stores',
    screen: 'merchant',
    aiEnabled: true,
    selectHero: true,
    aiAction: 'Loaded Murugan Stores in Madurai—a steady kirana shop with zero bureau history.',
  },
  {
    title: '3. Forecast & cash-gap alert',
    screen: 'merchant',
    aiEnabled: true,
    selectHero: true,
    aiAction: 'Holt-Winters forecast predicted a Diwali stock gap ~18 days before cash runs short.',
  },
  {
    title: '4. Risk score & reasons',
    screen: 'merchant',
    aiEnabled: true,
    selectHero: true,
    aiAction: 'Logistic regression scored a new-to-credit merchant using Paytm QR consistency alone.',
  },
  {
    title: '5. AI OFF vs. AI ON test',
    screen: 'merchant',
    aiEnabled: false,
    selectHero: true,
    aiAction: 'Turning AI OFF removes the forecast, score, flexible repay plan, and proactive offer.',
  },
  {
    title: '6. Pre-sized offer restored',
    screen: 'merchant',
    aiEnabled: true,
    selectHero: true,
    aiAction: 'Sized the loan against 90-day sales and risk tier so daily repayment stays under 12%.',
  },
  {
    title: '7. Merchant app & KFS gate',
    screen: 'app',
    aiEnabled: true,
    selectHero: true,
    aiAction: 'Rendered the localized offer inside Paytm for Business with KFS and DPDP consent required.',
  },
  {
    title: '8. Flexible repayment pause',
    screen: 'app',
    aiEnabled: true,
    selectHero: true,
    aiAction: 'Automatically dropped daily repayment to 2% during the post-Diwali slow week.',
  },
  {
    title: '9. Tamil Soundbox reminder',
    screen: 'agent',
    aiEnabled: true,
    selectHero: true,
    aiAction: 'Drafted a respectful Tamil message passing APR and 8 AM–7 PM compliance guardrails.',
  },
  {
    title: '10. Proof models are real',
    screen: 'models',
    aiEnabled: true,
    aiAction: 'Verified portfolio backtest MAPE < 15%, ROC AUC ≥ 0.75, and decile calibration.',
  },
  {
    title: '11. Business case & pilot',
    screen: 'business',
    aiEnabled: true,
    aiAction: 'Derived Madurai 45-day A/B pilot metrics directly from portfolio approval and default rates.',
  },
  {
    title: '12. Self-test all green',
    screen: 'selftest',
    aiEnabled: true,
    aiAction: 'Executed all 11 live QA checks—including offline Gemini fallback—right in the browser.',
  },
];

interface JudgeDemoTourProps {
  stepIndex: number;
  onStepChange: (nextIndex: number) => void;
  onClose: () => void;
}

export function JudgeDemoTour({ stepIndex, onStepChange, onClose }: JudgeDemoTourProps) {
  const step = JUDGE_TOUR_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === JUDGE_TOUR_STEPS.length - 1;

  return (
    <div
      className="fixed bottom-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 rounded-2xl border border-[#1E5964] bg-[#0E3B43] p-4 text-white shadow-2xl"
      role="region"
      aria-label="Judge Demo Guided Tour"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-[#F2A541] tabular-nums">
            Judge Demo · Step {stepIndex + 1} of {JUDGE_TOUR_STEPS.length} — {step.title}
          </div>
          <p className="mt-1 text-sm leading-snug text-[#EBF4F5]">
            <span className="font-semibold text-white">What the AI just did: </span>
            {step.aiAction}
          </p>
        </div>
        <button
          type="button"
          aria-label="Exit judge demo"
          onClick={onClose}
          className="rounded-md p-1 text-[#9AC2C7] transition-colors hover:bg-[#19505B] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#1D525C] pt-3">
        <div className="flex gap-1">
          {JUDGE_TOUR_STEPS.map((_, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`Go to step ${idx + 1}`}
              onClick={() => onStepChange(idx)}
              className={`h-1.5 rounded-full transition-all ${
                idx === stepIndex ? 'w-5 bg-[#F2A541]' : idx < stepIndex ? 'w-2 bg-[#0F7C7A]' : 'w-2 bg-[#2B6670]'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => onStepChange(stepIndex - 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#2B6670] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#17505A] disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Back
          </button>
          {isLast ? (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-[#F2A541] px-3.5 py-1.5 text-xs font-semibold text-[#0E3B43] hover:bg-[#E89830]"
            >
              Finish tour
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onStepChange(stepIndex + 1)}
              className="inline-flex items-center gap-1 rounded-lg bg-[#F2A541] px-3.5 py-1.5 text-xs font-semibold text-[#0E3B43] hover:bg-[#E89830]"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
