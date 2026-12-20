import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BriefcaseBusiness,
  CheckSquare,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  PlayCircle,
  Smartphone,
  Store,
  ToggleLeft,
  ToggleRight,
  X,
} from 'lucide-react';
import { getCachedPortfolio } from './ai/pipeline.ts';
import { AgentSoundboxScreen } from './components/AgentSoundboxScreen.tsx';
import { BusinessCaseScreen } from './components/BusinessCaseScreen.tsx';
import { JUDGE_TOUR_STEPS, JudgeDemoTour } from './components/JudgeDemoTour.tsx';
import { MerchantAppScreen } from './components/MerchantAppScreen.tsx';
import { MerchantInsightScreen } from './components/MerchantInsightScreen.tsx';
import { ModelPerformanceScreen } from './components/ModelPerformanceScreen.tsx';
import { PaytmConceptScreen } from './components/PaytmConceptScreen.tsx';
import { PortfolioScreen } from './components/PortfolioScreen.tsx';
import { SelfTestScreen } from './components/SelfTestScreen.tsx';
import type { ScreenId } from './types.ts';

const NAV_ITEMS: Array<{ id: ScreenId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'portfolio', label: 'Portfolio', icon: LayoutDashboard },
  { id: 'merchant', label: 'Merchant insight', icon: Activity },
  { id: 'app', label: 'Merchant app', icon: Smartphone },
  { id: 'agent', label: 'AI agent & Soundbox', icon: MessageSquareText },
  { id: 'models', label: 'Model performance', icon: BarChart3 },
  { id: 'business', label: 'Business case & pilot', icon: BriefcaseBusiness },
  { id: 'selftest', label: 'Self-test', icon: CheckSquare },
  { id: 'paytm', label: 'Inside Paytm (concept)', icon: Store },
];

export default function App() {
  const pipeline = useMemo(() => getCachedPortfolio(), []);

  // Opening the app at #paytm shows the Paytm concept page directly
  const [screen, setScreen] = useState<ScreenId>(() =>
    typeof window !== 'undefined' && window.location.hash === '#paytm' ? 'paytm' : 'portfolio'
  );

  useEffect(() => {
    try {
      const want = screen === 'paytm' ? '#paytm' : '';
      if (window.location.hash !== want) {
        window.history.replaceState(null, '', want || window.location.pathname + window.location.search);
      }
      if (screen === 'paytm') window.scrollTo(0, 0);
    } catch {
      /* history API unavailable in some embeds */
    }
  }, [screen]);
  const [selectedMerchantId, setSelectedMerchantId] = useState<string>(pipeline.hero.merchant.id);
  const [aiEnabled, setAiEnabled] = useState<boolean>(true);
  const [acceptedIds, setAcceptedIds] = useState<Record<string, boolean>>({});
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [tourStep, setTourStep] = useState<number | null>(null);

  const selectedAnalysis = useMemo(
    () => pipeline.analyses.find((a) => a.merchant.id === selectedMerchantId) || pipeline.hero,
    [pipeline.analyses, pipeline.hero, selectedMerchantId]
  );

  const handleSelectMerchant = (id: string) => {
    setSelectedMerchantId(id);
    setScreen('merchant');
    setMobileNavOpen(false);
  };

  const handleStartTour = () => {
    const first = JUDGE_TOUR_STEPS[0];
    setTourStep(0);
    setScreen(first.screen);
    setAiEnabled(first.aiEnabled);
    if (first.selectHero) setSelectedMerchantId(pipeline.hero.merchant.id);
    setMobileNavOpen(false);
  };

  const handleTourStepChange = (nextIndex: number) => {
    const clamped = Math.max(0, Math.min(JUDGE_TOUR_STEPS.length - 1, nextIndex));
    const step = JUDGE_TOUR_STEPS[clamped];
    setTourStep(clamped);
    setScreen(step.screen);
    setAiEnabled(step.aiEnabled);
    if (step.selectHero) setSelectedMerchantId(pipeline.hero.merchant.id);
  };

  const handleAcceptOffer = (merchantId: string) => {
    setAcceptedIds((prev) => ({ ...prev, [merchantId]: true }));
  };

  if (screen === 'paytm') {
    return (
      <PaytmConceptScreen
        pipeline={pipeline}
        onExit={() => setScreen('portfolio')}
        onOpenConsole={(target) => {
          setSelectedMerchantId(pipeline.hero.merchant.id);
          setAiEnabled(true);
          setScreen(target);
        }}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#EEF4F5] text-[#0E3B43]">
      {/* Mandatory hackathon prototype disclaimer banner on every screen */}
      <div className="bg-[#001F4D] px-4 py-1.5 text-center text-xs font-medium text-[#C9D8F0]">
        Prototype for Paytm Build for India AI Hackathon · synthetic data · not an official Paytm product
      </div>

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col bg-[#002E6E] text-white lg:flex">
          <div className="border-b border-[#1A4585] px-5 py-5">
            <div className="font-display text-xl font-bold tracking-tight text-white">RupeeMind</div>
            <div className="mt-1 text-xs text-[#A9C4EC]">Credit console for Paytm&apos;s lending team</div>
          </div>

          <div className="px-4 pt-5">
            <button
              type="button"
              onClick={handleStartTour}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#F2A541] px-4 py-2.5 text-sm font-semibold text-[#0E3B43] transition-colors hover:bg-[#E89830]"
            >
              <PlayCircle className="h-4 w-4" />
              Run judge demo
            </button>
          </div>

          <nav className="mt-5 flex-1 space-y-1 px-3" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScreen(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#00B9F1] text-[#002E6E]'
                      : 'text-[#C9D8F0] hover:bg-[#0B3F86] hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* AI ON / OFF Toggle in Sidebar */}
          <div className="border-t border-[#1A4585] p-4">
            <button
              type="button"
              onClick={() => setAiEnabled((v) => !v)}
              className={`flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                aiEnabled
                  ? 'border-[#00B9F1] bg-[#0B3F86] text-white'
                  : 'border-[#E4572E] bg-[#4A251A] text-[#FFD9CE]'
              }`}
            >
              <span>{aiEnabled ? 'AI models: ON' : 'AI models: OFF'}</span>
              {aiEnabled ? (
                <ToggleRight className="h-5 w-5 text-[#F2A541]" />
              ) : (
                <ToggleLeft className="h-5 w-5 text-[#E4572E]" />
              )}
            </button>
            <p className="mt-2 text-[11px] leading-snug text-[#A9C4EC]">
              Toggle OFF to verify today&apos;s journey has no forecast, offer, or flexible repayment.
            </p>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="fixed inset-0 bg-black/45" onClick={() => setMobileNavOpen(false)} />
            <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#002E6E] text-white shadow-xl">
              <div className="flex items-center justify-between border-b border-[#1A4585] px-5 py-4">
                <div>
                  <div className="font-display text-lg font-bold">RupeeMind</div>
                  <div className="text-[11px] text-[#A9C4EC]">Credit console for Paytm&apos;s lending team</div>
                </div>
                <button
                  type="button"
                  aria-label="Close navigation"
                  onClick={() => setMobileNavOpen(false)}
                  className="rounded-md p-1 text-[#A9C4EC] hover:bg-[#0B3F86]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="px-4 pt-4">
                <button
                  type="button"
                  onClick={handleStartTour}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#F2A541] px-4 py-2.5 text-sm font-semibold text-[#0E3B43]"
                >
                  <PlayCircle className="h-4 w-4" />
                  Run judge demo
                </button>
              </div>
              <nav className="mt-4 flex-1 space-y-1 px-3">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = screen === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setScreen(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                        active ? 'bg-[#00B9F1] text-[#002E6E]' : 'text-[#C9D8F0] hover:bg-[#0B3F86]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </aside>
          </div>
        )}

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Compact workspace top bar */}
          <header className="flex items-center justify-between gap-4 border-b border-[#D4E2E4] bg-white px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label="Open navigation"
                onClick={() => setMobileNavOpen(true)}
                className="rounded-md p-1.5 text-[#0E3B43] hover:bg-[#EEF4F5] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="truncate text-sm font-medium text-[#4A686D]">
                <span className="font-display font-semibold text-[#002E6E]">RupeeMind console</span>
                <span className="mx-2 text-[#B0C5C9]">/</span>
                <span className="truncate">{NAV_ITEMS.find((n) => n.id === screen)?.label}</span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setAiEnabled((v) => !v)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  aiEnabled
                    ? 'border-[#B8DEDC] bg-[#EBF5F5] text-[#0B615F]'
                    : 'border-[#F2C3B5] bg-[#FDF5F2] text-[#B83914]'
                }`}
              >
                {aiEnabled ? 'AI ON' : 'AI OFF'}
              </button>
              <button
                type="button"
                onClick={handleStartTour}
                className="hidden whitespace-nowrap rounded-lg bg-[#002E6E] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B3F86] sm:inline-flex"
              >
                Run judge demo
              </button>
            </div>
          </header>

          {/* Active Screen */}
          <main className={`flex-1 px-4 py-6 sm:px-6 lg:px-8 ${tourStep !== null ? 'pb-40' : ''}`}>
            <div className="mx-auto w-full max-w-[1320px]">
              {screen === 'portfolio' && (
                <PortfolioScreen
                  pipeline={pipeline}
                  aiEnabled={aiEnabled}
                  selectedMerchantId={selectedMerchantId}
                  onSelectMerchant={handleSelectMerchant}
                  onTurnAiOn={() => setAiEnabled(true)}
                />
              )}

              {screen === 'merchant' && (
                <MerchantInsightScreen
                  analysis={selectedAnalysis}
                  aiEnabled={aiEnabled}
                  onTurnAiOn={() => setAiEnabled(true)}
                  onOpenMerchantApp={() => setScreen('app')}
                  onOpenAgent={() => setScreen('agent')}
                />
              )}

              {screen === 'app' && (
                <MerchantAppScreen
                  analysis={selectedAnalysis}
                  aiEnabled={aiEnabled}
                  acceptedMerchantIds={acceptedIds}
                  onAcceptOffer={handleAcceptOffer}
                  onTurnAiOn={() => setAiEnabled(true)}
                  onOpenAgent={() => setScreen('agent')}
                />
              )}

              {screen === 'agent' && (
                <AgentSoundboxScreen
                  analysis={selectedAnalysis}
                  aiEnabled={aiEnabled}
                  onTurnAiOn={() => setAiEnabled(true)}
                />
              )}

              {screen === 'models' && <ModelPerformanceScreen pipeline={pipeline} />}

              {screen === 'business' && <BusinessCaseScreen pipeline={pipeline} />}

              {screen === 'selftest' && <SelfTestScreen pipeline={pipeline} />}
            </div>
          </main>

          {/* Footer */}
          <footer className="border-t border-[#D4E2E4] bg-white px-4 py-4 text-center text-xs text-[#587479] sm:px-6">
            Team RupeeMind – Nagarajan R, Daya, Preetha · Paytm Build for India AI Hackathon, Bengaluru · Synthetic data for demo purposes.
          </footer>
        </div>
      </div>

      {tourStep !== null && (
        <JudgeDemoTour
          stepIndex={tourStep}
          onStepChange={handleTourStepChange}
          onClose={() => setTourStep(null)}
        />
      )}
    </div>
  );
}
