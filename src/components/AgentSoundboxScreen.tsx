import { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, Send, Square, Volume2 } from 'lucide-react';
import { askMerchantAgent, generateAgentMessage } from '../ai/agent.ts';
import type {
  AgentMessageResult,
  AgentMessageType,
  MerchantAnalysis,
  MerchantLanguage,
} from '../types.ts';
import { LANGUAGE_BCP47 } from '../utils/format.ts';
import { LegacyLoanForm } from './LegacyLoanForm.tsx';

interface AgentSoundboxScreenProps {
  analysis: MerchantAnalysis;
  aiEnabled: boolean;
  onTurnAiOn: () => void;
}

const MESSAGE_TYPES: Array<{ id: AgentMessageType; label: string }> = [
  { id: 'offer', label: 'Festival offer' },
  { id: 'reminder', label: 'Daily reminder' },
  { id: 'slow-week', label: 'Slow-week pause' },
  { id: 'thank-you', label: 'Thank you' },
];

const LANGUAGES: MerchantLanguage[] = ['Tamil', 'Hindi', 'Telugu', 'Kannada', 'Marathi', 'English'];

const QUICK_QUESTIONS = [
  'Why did my repayment change?',
  'Can I prepay early?',
  'What is my total cost and APR?',
  'How was my loan amount calculated?',
];

interface ChatTurn {
  role: 'merchant' | 'agent';
  text: string;
  source?: 'live' | 'fallback' | 'guarded';
  facts?: string[];
}

export function AgentSoundboxScreen({ analysis, aiEnabled, onTurnAiOn }: AgentSoundboxScreenProps) {
  const { merchant } = analysis;
  const [messageType, setMessageType] = useState<AgentMessageType>('offer');
  const [language, setLanguage] = useState<MerchantLanguage>(merchant.language);
  const [result, setResult] = useState<AgentMessageResult | null>(null);
  const [loadingMsg, setLoadingMsg] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const [question, setQuestion] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chat, setChat] = useState<ChatTurn[]>([
    {
      role: 'agent',
      text: `Vanakkam ${merchant.ownerName}! Ask me anything about ${merchant.shopName}'s forecast, total cost, APR, prepayment rules, or slow-week pause. I answer strictly from your shop's data.`,
      source: 'fallback',
    },
  ]);

  useEffect(() => {
    setLanguage(merchant.language);
    setChat([
      {
        role: 'agent',
        text: `Hello ${merchant.ownerName}! Ask me anything about ${merchant.shopName}'s offer, repayment schedule, APR, or slow-week pause. I answer strictly from your shop's data.`,
        source: 'fallback',
      },
    ]);
  }, [merchant.id, merchant.language, merchant.ownerName, merchant.shopName]);

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  useEffect(() => {
    return () => stopSpeech();
  }, []);

  const fetchMessage = async (type: AgentMessageType, lang: MerchantLanguage) => {
    stopSpeech();
    setLoadingMsg(true);
    const res = await generateAgentMessage(analysis, type, lang);
    setResult(res);
    setLoadingMsg(false);
  };

  useEffect(() => {
    if (aiEnabled) {
      fetchMessage(messageType, language);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [merchant.id, messageType, language, aiEnabled]);

  const handlePlaySoundbox = () => {
    if (!result) return;
    if (speaking) {
      stopSpeech();
      return;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      // Visual demo fallback when browser lacks speechSynthesis
      setSpeaking(true);
      globalThis.setTimeout(() => setSpeaking(false), 3200);
      return;
    }

    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(result.message);
    const targetLocale = LANGUAGE_BCP47[language] || 'en-IN';
    utter.lang = targetLocale;
    utter.rate = 0.94;

    const voices = synth.getVoices();
    const matched = voices.find((v) => v.lang.toLowerCase().startsWith(targetLocale.slice(0, 2).toLowerCase()));
    if (matched) {
      utter.voice = matched;
    }

    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);

    setSpeaking(true);
    synth.speak(utter);
  };

  const handleAsk = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || chatLoading) return;
    setQuestion('');
    setChat((prev) => [...prev, { role: 'merchant', text: trimmed }]);
    setChatLoading(true);
    const reply = await askMerchantAgent(analysis, trimmed);
    setChat((prev) => [
      ...prev,
      { role: 'agent', text: reply.answer, source: reply.source, facts: reply.groundedFacts },
    ]);
    setChatLoading(false);
  };

  if (!aiEnabled) {
    return <LegacyLoanForm analysis={analysis} onTurnAiOn={onTurnAiOn} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#0E3B43]">AI Agent &amp; Soundbox</h2>
          <p className="mt-1 text-sm text-[#4A686D]">
            Multilingual outreach for {merchant.shopName} via Paytm for Business notifications and Paytm Soundbox voice, checked against RBI fair-collection guardrails.
          </p>
        </div>
        {result && (
          <span className="inline-flex shrink-0 items-center rounded-md border border-[#D4E2E4] bg-white px-2.5 py-1 text-xs font-medium text-[#37555A]">
            AI: {result.source}
          </span>
        )}
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#D4E2E4] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#EEF4F5] p-1">
          {MESSAGE_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setMessageType(t.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                messageType === t.id ? 'bg-white text-[#0E3B43] shadow-sm' : 'text-[#587479] hover:text-[#0E3B43]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select merchant language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as MerchantLanguage)}
            className="rounded-lg border border-[#C6D8DB] bg-white px-3 py-1.5 text-xs font-medium text-[#0E3B43] focus:border-[#0F7C7A] focus:outline-none"
          >
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>

          <button
            type="button"
            disabled={loadingMsg}
            onClick={() => fetchMessage(messageType, language)}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#C6D8DB] bg-white px-3 py-1.5 text-xs font-medium text-[#0E3B43] hover:bg-[#F4F8F9] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingMsg ? 'animate-spin' : ''}`} />
            Regenerate
          </button>
        </div>
      </div>

      {/* Soundbox + Message Card */}
      <div className="grid gap-6 lg:grid-cols-[310px_1fr]">
        {/* Animated Soundbox Illustration */}
        <section className="flex flex-col items-center justify-between rounded-xl border border-[#D4E2E4] bg-white p-6 text-center">
          <div className="text-xs font-medium text-[#587479]">Paytm Soundbox Voice Output</div>

          {/* Vector Soundbox device */}
          <div className="my-6 flex flex-col items-center">
            <div
              className={`relative flex h-44 w-36 flex-col items-center justify-between rounded-[1.5rem] border-2 bg-[#0E3B43] p-4 shadow-md transition-transform ${
                speaking ? 'scale-[1.03] border-[#F2A541]' : 'border-[#1C5560]'
              }`}
            >
              <div className="text-[11px] font-semibold tracking-wide text-[#9AC2C7]">
                SOUNDBOX
              </div>

              {/* Speaker grille + animated waveform */}
              <div className="flex h-16 w-full items-center justify-center gap-1.5 rounded-xl bg-[#0A2D33] px-3">
                {[1, 2, 3, 4, 5].map((bar) => (
                  <span
                    key={bar}
                    className={`h-9 w-2 rounded-full transition-colors ${
                      speaking
                        ? `bg-[#F2A541] animate-soundwave-${bar}`
                        : 'bg-[#2C6872] scale-y-[0.35]'
                    }`}
                  />
                ))}
              </div>

              <div className="text-[11px] text-[#B7D5D9]">
                {speaking ? `Speaking ${language}...` : LANGUAGE_BCP47[language]}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={!result || loadingMsg}
            onClick={handlePlaySoundbox}
            className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
              speaking
                ? 'bg-[#E4572E] text-white hover:bg-[#C94720]'
                : 'bg-[#0F7C7A] text-white hover:bg-[#0B615F]'
            } disabled:opacity-50`}
          >
            {speaking ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            {speaking ? 'Stop Soundbox' : `Play on Soundbox (${language})`}
          </button>
        </section>

        {/* Generated message + Compliance */}
        <section className="flex flex-col justify-between rounded-xl border border-[#D4E2E4] bg-white p-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#587479]">
              <span>Channel: {result?.channel || 'Loading...'}</span>
              <span>Scheduled: {result ? `${result.scheduledHour}:00 IST (within 8 AM – 7 PM)` : '—'}</span>
            </div>

            {loadingMsg ? (
              <div className="mt-5 space-y-3">
                <div className="h-5 w-full animate-pulse rounded bg-[#E6EFF0]" />
                <div className="h-5 w-5/6 animate-pulse rounded bg-[#E6EFF0]" />
                <div className="h-4 w-3/4 animate-pulse rounded bg-[#F0F6F7]" />
              </div>
            ) : result ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl bg-[#F4F8F9] p-4">
                  <div className="text-xs font-medium text-[#587479]">{result.language} message</div>
                  <p className="mt-2 text-base font-medium leading-relaxed text-[#0E3B43]">
                    {result.message}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E6EFF0] p-4">
                  <div className="text-xs font-medium text-[#587479]">English translation</div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#37555A]">
                    {result.englishTranslation}
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          {/* Compliance check badges from JSON */}
          {result && (
            <div className="mt-5 border-t border-[#E6EFF0] pt-4">
              <div className="mb-2 text-xs font-semibold text-[#4A686D]">Automated Guardrail Verification</div>
              <div className="flex flex-wrap gap-2">
                <span className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${result.complianceCheck.mentionsAPR ? 'border-[#B8DEDC] bg-[#EBF5F5] text-[#0B615F]' : 'border-[#F2C3B5] bg-[#FCECE7] text-[#B83914]'}`}>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {result.complianceCheck.mentionsAPR ? 'APR / total cost disclosed' : 'APR missing'}
                </span>
                <span className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${result.complianceCheck.noThreats ? 'border-[#B8DEDC] bg-[#EBF5F5] text-[#0B615F]' : 'border-[#F2C3B5] bg-[#FCECE7] text-[#B83914]'}`}>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {result.complianceCheck.noThreats ? 'No threats or shaming' : 'Tone check failed'}
                </span>
                <span className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${result.complianceCheck.withinCallHours ? 'border-[#B8DEDC] bg-[#EBF5F5] text-[#0B615F]' : 'border-[#F2C3B5] bg-[#FCECE7] text-[#B83914]'}`}>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {result.complianceCheck.withinCallHours ? 'Within 8 AM – 7 PM window' : 'Outside contact hours'}
                </span>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Merchant Q&A chat */}
      <section className="rounded-xl border border-[#D4E2E4] bg-white p-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-semibold text-[#0E3B43]">Grounded Merchant Q&amp;A</h3>
            <p className="text-xs text-[#587479]">
              Answers ONLY from {merchant.shopName}&apos;s live computed data and RBI lending policy.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleAsk(q)}
                className="rounded-md border border-[#D4E2E4] bg-[#F5F9FA] px-2.5 py-1 text-xs text-[#37555A] transition-colors hover:border-[#0F7C7A] hover:text-[#0E3B43]"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 max-h-64 space-y-3 overflow-y-auto rounded-lg bg-[#F5F9FA] p-4">
          {chat.map((turn, i) => (
            <div
              key={i}
              className={`flex flex-col ${turn.role === 'merchant' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  turn.role === 'merchant'
                    ? 'bg-[#0E3B43] text-white'
                    : 'border border-[#DCE7E9] bg-white text-[#0E3B43]'
                }`}
              >
                {turn.text}
                {turn.source && (
                  <div className="mt-1.5 text-[11px] text-[#6B858A]">
                    {turn.source === 'guarded' ? (
                      <span className="font-semibold text-[#9A5F0A]">Guarded reply · the chat can't change your limit</span>
                    ) : (
                      <>AI: {turn.source}</>
                    )}
                    {turn.facts && turn.facts.length > 0 ? ` · ${turn.facts.slice(0, turn.source === 'guarded' ? 3 : 2).join(' · ')}` : ''}
                  </div>
                )}
              </div>
            </div>
          ))}
          {chatLoading && (
            <div className="max-w-[60%] space-y-2 rounded-xl border border-[#DCE7E9] bg-white p-3">
              <div className="h-3.5 w-full animate-pulse rounded bg-[#E6EFF0]" />
              <div className="h-3.5 w-3/4 animate-pulse rounded bg-[#E6EFF0]" />
            </div>
          )}
        </div>

        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk(question);
          }}
        >
          <input
            maxLength={500}
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask: Why did my repayment change? or Can I prepay?"
            className="flex-1 rounded-lg border border-[#C6D8DB] px-3.5 py-2 text-sm text-[#0E3B43] placeholder:text-[#86A0A5] focus:border-[#0F7C7A] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!question.trim() || chatLoading}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0F7C7A] px-4 py-2 text-sm font-medium text-white hover:bg-[#0B615F] disabled:opacity-45"
          >
            <Send className="h-4 w-4" />
            Ask
          </button>
        </form>
      </section>
    </div>
  );
}
