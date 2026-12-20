import { useState } from 'react';
import { Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ArrowLeft,
  BadgeCheck,
  Bell,
  ChevronDown,
  ChevronRight,
  CreditCard,
  FileText,
  Gift,
  QrCode,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  Truck,
  Volume2,
  Wallet,
} from 'lucide-react';
import type { PortfolioPipelineResult } from '../ai/pipeline.ts';
import { buildFallbackAgentMessage } from '../ai/agent.ts';
import { CREDIT_LINE_RULE, splitDistributorPayment } from '../ai/creditline.ts';
import { REWARD_RULES, distributorRewards, merchantRewards } from '../ai/rewards.ts';
import { formatINR } from '../utils/format.ts';
import { speak, stopVoice } from '../ai/voice.ts';

/** Paytm-like palette used for the concept page (colours only; no logos or brand assets) */
const NAVY = '#002E6E';
const SKY = '#00B9F1';
const SKY_SOFT = '#E6F7FD';
const INK = '#1D2939';
const MUTED = '#5B6B7F';

interface PaytmConceptScreenProps {
  pipeline: PortfolioPipelineResult;
  onExit: () => void;
  onOpenConsole: (screen: 'merchant' | 'app' | 'business') => void;
}

type PhoneStep = 'alert' | 'offer' | 'pay' | 'done';

export function PaytmConceptScreen({ pipeline, onExit, onOpenConsole }: PaytmConceptScreenProps) {
  const hero = pipeline.hero;
  const { merchant, gap, offer, comparison } = hero;
  const [step, setStep] = useState<PhoneStep>('alert');
  const [speaking, setSpeaking] = useState(false);

  const voice = buildFallbackAgentMessage(hero, 'offer', 'Tamil');
  const split = splitDistributorPayment(80000, 30000, offer);
  const rewards = merchantRewards(offer, split.fromOwn + split.fromCredit);
  const distRewards = distributorRewards(split.fromOwn + split.fromCredit, 0);
  const saved = Math.max(0, offer.moneylenderCost - offer.totalCost);
  const rc = pipeline.repaymentComparison;

  const [voiceLabel, setVoiceLabel] = useState('');
  const playVoice = () => {
    if (speaking) {
      stopVoice();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    speak(voice.message, 'Tamil', (p) =>
      setVoiceLabel(p === 'sarvam' ? 'Voice: Sarvam AI (Bulbul)' : p === 'browser' ? 'Voice: browser fallback' : '')
    ).then(() => setSpeaking(false));
  };

  const navItems = ['Recharge & Bills', 'Ticket Booking', 'Payments & Services', 'Paytm for Business', 'Company'];

  return (
    <div className="min-h-screen bg-white" style={{ color: INK }}>
      {/* Concept notice */}
      <div className="border-b border-[#FDE7B0] bg-[#FFF8E6] px-4 py-2 text-center text-xs font-medium text-[#7A5300]">
        Concept page: how RupeeMind would sit inside Paytm for Business. Hackathon prototype with synthetic data; not an
        official Paytm page.
      </div>

      {/* Header (demo navigation, not functional) */}
      <header className="sticky top-0 z-30 border-b border-[#E4EAF2] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1240px] items-center gap-3 px-4 py-3 sm:gap-6 sm:px-5">
          <div className="flex items-baseline gap-2">
            <span className="whitespace-nowrap text-lg font-extrabold tracking-tight sm:text-xl" style={{ color: NAVY }}>
              Paytm for Business
            </span>
            <span className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase" style={{ background: SKY_SOFT, color: NAVY }}>
              concept
            </span>
          </div>
          <nav className="hidden flex-1 items-center gap-5 text-sm lg:flex" aria-label="Demo navigation">
            {navItems.map((item) => (
              <span
                key={item}
                className={`inline-flex items-center gap-1 ${item === 'Paytm for Business' ? 'font-semibold' : ''}`}
                style={{ color: item === 'Paytm for Business' ? NAVY : MUTED }}
              >
                {item}
                <ChevronDown className="h-3.5 w-3.5" />
              </span>
            ))}
          </nav>
          <button
            type="button"
            onClick={onExit}
            className="ml-auto inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold"
            style={{ borderColor: NAVY, color: NAVY }}
          >
            <ArrowLeft className="h-4 w-4" /> <span className="hidden sm:inline">RupeeMind console</span><span className="sm:hidden">Console</span>
          </button>
        </div>
      </header>

      {/* Breadcrumb: where the feature lives in Paytm's menu */}
      <div className="border-b border-[#EEF2F7] bg-[#F7FAFD]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-1.5 px-5 py-2.5 text-xs" style={{ color: MUTED }}>
          <span>Paytm for Business</span>
          <ChevronRight className="h-3.5 w-3.5" />
          <span>Business Lending</span>
          <ChevronRight className="h-3.5 w-3.5" />
          <span>Merchant Loan</span>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold" style={{ color: NAVY }}>
            RupeeMind: festival credit that moves with your sales
          </span>
          <span className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: SKY }}>
            NEW
          </span>
        </div>
      </div>

      {/* Hero */}
      <section style={{ background: `linear-gradient(180deg, ${SKY_SOFT} 0%, #FFFFFF 100%)` }}>
        <div className="mx-auto grid max-w-[1240px] items-center gap-10 px-5 py-14 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold shadow-sm" style={{ color: NAVY }}>
              <Sparkles className="h-3.5 w-3.5" style={{ color: SKY }} /> AI credit copilot for Paytm merchants
            </div>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl" style={{ color: NAVY }}>
              Money for your festival stock, <span style={{ color: SKY }}>before you ask.</span>
            </h1>
            <p className="mt-4 max-w-xl text-lg leading-relaxed" style={{ color: MUTED }}>
              RupeeMind reads your Paytm QR sales, spots a cash gap weeks ahead, and offers a credit line sized to it.
              Repay as a small share of each day&apos;s sales, and less in a slow week.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#murugan" className="rounded-full px-6 py-3 text-sm font-semibold text-white shadow" style={{ background: NAVY }}>
                See a merchant&apos;s offer
              </a>
              <a href="#how" className="rounded-full border px-6 py-3 text-sm font-semibold" style={{ borderColor: NAVY, color: NAVY }}>
                How it works
              </a>
            </div>
            <dl className="mt-10 grid max-w-xl grid-cols-3 gap-4">
              <div>
                <dt className="text-xs" style={{ color: MUTED }}>Gap spotted</dt>
                <dd className="text-lg font-extrabold sm:text-2xl" style={{ color: NAVY }}>{gap.daysUntilGap} days early</dd>
              </div>
              <div>
                <dt className="text-xs" style={{ color: MUTED }}>All-inclusive APR</dt>
                <dd className="text-lg font-extrabold sm:text-2xl" style={{ color: NAVY }}>{offer.apr}%</dd>
              </div>
              <div>
                <dt className="text-xs" style={{ color: MUTED }}>More cash in slow week</dt>
                <dd className="text-lg font-extrabold sm:text-2xl" style={{ color: NAVY }}>
                  {formatINR(Math.max(0, comparison?.slowWeekCashGain ?? 0))}
                </dd>
              </div>
            </dl>
          </div>

          {/* Phone: Paytm for Business app, Credit tab */}
          <div className="mx-auto w-full max-w-[340px] rounded-[2.2rem] border-[6px] bg-white p-3 shadow-2xl" style={{ borderColor: NAVY }}>
            <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-[#DCE3EC]" />
            <div className="rounded-[1.4rem] bg-[#F5F8FC] p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold" style={{ color: NAVY }}>Paytm for Business app</span>
                <span style={{ color: MUTED }}>{merchant.shopName}</span>
              </div>
              <div className="mt-3 grid grid-cols-4 gap-1.5 text-center text-[10px]" style={{ color: MUTED }}>
                {[
                  { icon: QrCode, label: 'QR' },
                  { icon: Volume2, label: 'Soundbox' },
                  { icon: Wallet, label: 'Settlements' },
                  { icon: CreditCard, label: 'Credit' },
                ].map(({ icon: Icon, label }) => (
                  <div
                    key={label}
                    className={`rounded-lg py-2 ${label === 'Credit' ? 'font-bold text-white' : 'bg-white'}`}
                    style={label === 'Credit' ? { background: NAVY } : undefined}
                  >
                    <Icon className="mx-auto mb-0.5 h-4 w-4" />
                    {label}
                  </div>
                ))}
              </div>

              {step === 'alert' && (
                <div className="mt-3 rounded-xl border border-[#FDE2A8] bg-[#FFFBF0] p-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#8A5A00]">
                    <Bell className="h-3.5 w-3.5" /> {gap.festivalName} stock alert · {gap.daysUntilGap} days ahead
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#4A3A10]">
                    Your {gap.festivalName} sales look strong. You may be short by about {formatINR(gap.gapAmount)} for stock.
                  </p>
                  <button
                    type="button"
                    onClick={() => setStep('offer')}
                    className="mt-2.5 w-full rounded-lg py-2 text-xs font-bold text-white"
                    style={{ background: NAVY }}
                  >
                    See my credit offer
                  </button>
                </div>
              )}

              {step === 'offer' && (
                <div className="mt-3 rounded-xl border border-[#D7E3F0] bg-white p-3">
                  <div className="text-[11px]" style={{ color: MUTED }}>Pre-approved credit line</div>
                  <div className="text-2xl font-extrabold" style={{ color: NAVY }}>{formatINR(offer.loanAmount)}</div>
                  <div className="mt-1.5 grid grid-cols-3 gap-1 text-[10px]" style={{ color: MUTED }}>
                    <div>Repay<div className="text-xs font-bold" style={{ color: INK }}>{offer.dailyRepayPct}% of sales</div></div>
                    <div>APR<div className="text-xs font-bold" style={{ color: INK }}>{offer.apr}%</div></div>
                    <div>Cost<div className="text-xs font-bold" style={{ color: INK }}>{formatINR(offer.totalCost)}</div></div>
                  </div>
                  <div className="mt-2 rounded-md bg-[#EAF7EF] px-2 py-1.5 text-[11px] font-semibold text-[#126B3A]">
                    About {formatINR(saved)} cheaper than a moneylender
                  </div>
                  <div className="mt-2 flex items-center gap-1 text-[10px]" style={{ color: MUTED }}>
                    <FileText className="h-3 w-3" /> Key Fact Statement and consent before you accept
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep('pay')}
                    className="mt-2.5 w-full rounded-lg py-2 text-xs font-bold text-white"
                    style={{ background: NAVY }}
                  >
                    Review &amp; accept (demo)
                  </button>
                </div>
              )}

              {step === 'pay' && (
                <div className="mt-3 rounded-xl border border-[#D7E3F0] bg-white p-3 text-xs">
                  <div className="font-bold" style={{ color: NAVY }}>Pay your distributor</div>
                  <div className="text-[11px]" style={{ color: MUTED }}>{merchant.city} Provision Agencies (demo) · ₹80,000 order</div>
                  <div className="mt-2 space-y-1 rounded-md bg-[#F5F8FC] p-2 tabular-nums">
                    <div className="flex justify-between"><span>From my bank account</span><b>{formatINR(split.fromOwn)}</b></div>
                    <div className="flex justify-between"><span>From credit line on UPI</span><b style={{ color: SKY }}>{formatINR(split.fromCredit)}</b></div>
                  </div>
                  <div className="mt-1.5 text-[10px]" style={{ color: MUTED }}>Linked with your consent · cost only on credit used</div>
                  <button
                    type="button"
                    onClick={() => setStep('done')}
                    className="mt-2.5 w-full rounded-lg py-2 text-xs font-bold text-white"
                    style={{ background: NAVY }}
                  >
                    Pay {formatINR(split.fromOwn + split.fromCredit)} via UPI (demo)
                  </button>
                </div>
              )}

              {step === 'done' && (
                <div className="mt-3 rounded-xl border border-[#BFE6CF] bg-[#EAF7EF] p-3 text-xs text-[#126B3A]">
                  <div className="flex items-center gap-1.5 font-bold">
                    <BadgeCheck className="h-4 w-4" /> Paid {formatINR(split.fromOwn + split.fromCredit)}
                  </div>
                  <p className="mt-1">Receipt saved as proof of stock purchase.</p>
                  <p className="mt-1">
                    You earned {rewards.points} pts. Repay on time to unlock {formatINR(rewards.nextLimitIfOnTime)} at {rewards.nextAprIfOnTime}% APR.
                  </p>
                  <button type="button" onClick={() => setStep('alert')} className="mt-2 font-bold underline">
                    Replay demo
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Built on what merchants already use (existing Paytm products, demo cards) */}
      <section className="mx-auto max-w-[1240px] px-5 py-12">
        <h2 className="text-center text-2xl font-extrabold" style={{ color: NAVY }}>Built on what you already use</h2>
        <p className="mx-auto mt-2 max-w-2xl text-center text-sm" style={{ color: MUTED }}>
          No new device, no card, no paperwork. RupeeMind works on the payments you already take with Paytm.
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            { icon: QrCode, title: 'Paytm QR', body: '180 days of QR sales feed the forecast and the risk score, even with no credit history.' },
            { icon: Volume2, title: 'Soundbox', body: 'Offers and gentle reminders are spoken in your language, between 8 AM and 7 PM.' },
            { icon: Wallet, title: 'Daily settlements', body: 'Repayment is a small share of each day’s settlement, so it moves with your sales.' },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-2xl border border-[#E4EAF2] p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: SKY_SOFT, color: NAVY }}>
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-bold" style={{ color: NAVY }}>{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed" style={{ color: MUTED }}>{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="bg-[#F7FAFD] py-14">
        <div className="mx-auto max-w-[1240px] px-5">
          <h2 className="text-center text-2xl font-extrabold" style={{ color: NAVY }}>How RupeeMind works</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-4">
            {[
              { icon: TrendingUp, title: '1. Predict', body: 'AI forecasts your festival sales and finds the cash gap weeks ahead.' },
              { icon: ShieldCheck, title: '2. Check', body: 'Risk score from QR history, plus a check for fake or circular payments.' },
              { icon: CreditCard, title: '3. Offer', body: 'A credit line sized to the gap, at a clear all-inclusive APR.' },
              { icon: Truck, title: '4. Pay & repay', body: 'Pay your distributor on UPI; repay as a share of daily sales, 2% in a slow week.' },
            ].map(({ icon: Icon, title, body }) => (
              <li key={title} className="rounded-2xl bg-white p-6 shadow-sm">
                <Icon className="h-6 w-6" style={{ color: SKY }} />
                <h3 className="mt-3 font-bold" style={{ color: NAVY }}>{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed" style={{ color: MUTED }}>{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Murugan's story with live numbers */}
      <section id="murugan" className="mx-auto max-w-[1240px] px-5 py-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wide" style={{ color: SKY }}>Live demo · synthetic merchant</div>
            <h2 className="mt-1 text-2xl font-extrabold" style={{ color: NAVY }}>
              {merchant.shopName}, {merchant.city}: {gap.festivalName} stock, sorted
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenConsole('merchant')}
            className="inline-flex items-center gap-1 text-sm font-semibold"
            style={{ color: NAVY }}
          >
            Full model view <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E4EAF2] p-6">
            <h3 className="font-bold" style={{ color: NAVY }}>How the gap is found</h3>
            <dl className="mt-4 space-y-3 text-sm">
              {[
                [`${gap.festivalName} sales forecast (7 peak days)`, formatINR(gap.expectedFestivalSales7d)],
                [`Stock needed (${gap.stockMultiplier}×)`, formatINR(gap.stockNeed)],
                ['Cash in hand after running costs', formatINR(gap.availableCash)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between border-b border-[#EEF2F7] pb-2">
                  <dt style={{ color: MUTED }}>{k}</dt>
                  <dd className="font-semibold tabular-nums">{v}</dd>
                </div>
              ))}
              <div className="flex justify-between">
                <dt className="font-semibold" style={{ color: NAVY }}>Cash gap → credit line</dt>
                <dd className="text-xl font-extrabold tabular-nums" style={{ color: NAVY }}>
                  {formatINR(gap.gapAmount)} → {formatINR(offer.loanAmount)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-[#E4EAF2] p-6">
            <h3 className="font-bold" style={{ color: NAVY }}>His options for {formatINR(offer.loanAmount)}</h3>
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between rounded-xl bg-[#FFF1EE] px-4 py-3">
                <span>Moneylender, 3% a month</span>
                <b className="text-[#C2410C] tabular-nums">{formatINR(offer.moneylenderCost)}</b>
              </div>
              <div className="flex justify-between rounded-xl bg-[#F5F8FC] px-4 py-3">
                <span>Distributor credit: one supplier, short term</span>
                <b style={{ color: MUTED }}>Limited</b>
              </div>
              <div className="flex justify-between rounded-xl px-4 py-3 text-white" style={{ background: NAVY }}>
                <span>RupeeMind on Paytm, {offer.apr}% APR</span>
                <b className="tabular-nums">{formatINR(offer.totalCost)}</b>
              </div>
            </div>
            <p className="mt-3 text-sm font-semibold text-[#126B3A]">Saves about {formatINR(saved)}.</p>
          </div>
        </div>

        {comparison && (
          <div className="mt-5 rounded-2xl border border-[#E4EAF2] p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-bold" style={{ color: NAVY }}>Same loan, same sales: share of each day&apos;s sales taken</h3>
              <span className="text-xs" style={{ color: MUTED }}>
                Fixed daily instalment peaks at {comparison.fixed.peakSharePct}% · RupeeMind drops to 2% in the slow week
              </span>
            </div>
            <div className="mt-4 h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={comparison.chart} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: MUTED }} tickFormatter={(d) => `D${d}`} minTickGap={18} />
                  <YAxis tick={{ fontSize: 11, fill: MUTED }} tickFormatter={(v) => `${v}%`} width={38} />
                  <Tooltip
                    formatter={(v: unknown, n: unknown) => [`${Number(v).toFixed(1)}%`, n === 'fixedSharePct' ? 'Fixed daily (today)' : 'RupeeMind']}
                    labelFormatter={(d) => `Day ${d}`}
                    contentStyle={{ borderRadius: 10, fontSize: 12 }}
                  />
                  {(() => {
                    const slow = comparison.chart.filter((p) => p.isSlowWeek);
                    return slow.length ? (
                      <ReferenceArea x1={slow[0].day} x2={slow[slow.length - 1].day} fill="#FDE2A8" fillOpacity={0.45} />
                    ) : null;
                  })()}
                  <Line type="stepAfter" dataKey="fixedSharePct" stroke="#E4572E" strokeWidth={2} dot={false} isAnimationActive={false} />
                  <Line type="stepAfter" dataKey="flexSharePct" stroke={SKY} strokeWidth={2.5} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-xs" style={{ color: MUTED }}>
              Across {rc.borrowers} simulated borrowers: missed-instalment days {rc.fixedShortDays} → {rc.flexShortDays}; days taking more than 12% of sales{' '}
              {rc.fixedSqueezeDays.toLocaleString('en-IN')} → {rc.flexSqueezeDays}. Loans close about {rc.avgExtraDaysToClose} days later, at no extra cost.
            </p>
          </div>
        )}
      </section>

      {/* Distributor payment + rewards (two-sided) */}
      <section className="bg-[#F7FAFD] py-14">
        <div className="mx-auto grid max-w-[1240px] gap-5 px-5 lg:grid-cols-2">
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <Truck className="h-6 w-6" style={{ color: SKY }} />
            <h3 className="mt-3 text-xl font-extrabold" style={{ color: NAVY }}>Pay your distributor with a credit line on UPI</h3>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: MUTED }}>
              Split one order between your own money and the credit line, or pay in parts. Interest only on credit used, and
              no card or wallet loading.
            </p>
            <div className="mt-4 space-y-1.5 rounded-xl bg-[#F5F8FC] p-4 text-sm tabular-nums">
              <div className="flex justify-between"><span>₹80,000 Pongal order</span><b>{formatINR(80000)}</b></div>
              <div className="flex justify-between" style={{ color: MUTED }}><span>From my bank account</span><span>{formatINR(split.fromOwn)}</span></div>
              <div className="flex justify-between" style={{ color: MUTED }}><span>From credit line on UPI</span><span>{formatINR(split.fromCredit)}</span></div>
              <div className="flex justify-between border-t border-[#E4EAF2] pt-1.5"><span>Cost on credit used</span><b>~{formatINR(split.estCost)}</b></div>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed" style={{ color: MUTED }}>
              RBI circular {CREDIT_LINE_RULE.circular}: from a scheduled commercial or small finance bank, to individuals, with prior consent.
            </p>
          </div>
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <Gift className="h-6 w-6" style={{ color: SKY }} />
            <h3 className="mt-3 text-xl font-extrabold" style={{ color: NAVY }}>Rewards on both sides</h3>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: MUTED }}>
              We reward paying digitally and repaying on time, never borrowing more.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl p-4" style={{ background: SKY_SOFT }}>
                <Store className="h-5 w-5" style={{ color: NAVY }} />
                <div className="mt-2 text-xs font-bold uppercase" style={{ color: NAVY }}>Merchant</div>
                <div className="mt-1 text-sm">{rewards.points} pts on this order</div>
                <div className="text-xs" style={{ color: MUTED }}>Repay on time → {formatINR(rewards.nextLimitIfOnTime)} at {rewards.nextAprIfOnTime}% APR</div>
              </div>
              <div className="rounded-xl p-4" style={{ background: SKY_SOFT }}>
                <Truck className="h-5 w-5" style={{ color: NAVY }} />
                <div className="mt-2 text-xs font-bold uppercase" style={{ color: NAVY }}>Distributor</div>
                <div className="mt-1 text-sm">{distRewards.points} pts for being paid on Paytm</div>
                <div className="text-xs" style={{ color: MUTED }}>+{REWARD_RULES.referralPoints} pts per shop they bring in</div>
              </div>
            </div>
            <p className="mt-3 text-[11px]" style={{ color: MUTED }}>Illustrative reward values (team estimates), capped monthly.</p>
          </div>
        </div>
      </section>

      {/* Soundbox voice */}
      <section className="mx-auto max-w-[1240px] px-5 py-14">
        <div className="grid items-center gap-8 rounded-3xl p-8 text-white lg:grid-cols-[1fr_1.2fr]" style={{ background: NAVY }}>
          <div>
            <Volume2 className="h-7 w-7" style={{ color: SKY }} />
            <h3 className="mt-3 text-2xl font-extrabold">Your Soundbox speaks your language</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#C9D8F0]">
              Offers, reminders and slow-week updates in 6 Indian languages, with the APR always stated and no messages outside 8 AM to 7 PM.
            </p>
            <button
              type="button"
              onClick={playVoice}
              className="mt-5 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold"
              style={{ background: SKY, color: NAVY }}
            >
              <Volume2 className="h-4 w-4" /> {speaking ? 'Stop' : 'Hear it in Tamil'}
            </button>
            <p className="mt-2 text-[11px] text-[#9FB4D8]">{voiceLabel || 'Voice by Sarvam AI (Bulbul), with browser fallback'}</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-5">
            <p className="text-base leading-relaxed">{voice.message}</p>
            <p className="mt-3 border-t border-white/20 pt-3 text-xs leading-relaxed text-[#C9D8F0]">{voice.englishTranslation}</p>
          </div>
        </div>
      </section>

      {/* Safe and regulated */}
      <section className="bg-[#F7FAFD] py-14">
        <div className="mx-auto max-w-[1240px] px-5">
          <h2 className="text-center text-2xl font-extrabold" style={{ color: NAVY }}>Safe, clear and regulated</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {[
              ['Key Fact Statement', 'Lender, APR on actual cash flows, total cost, pause rules and 3-day cooling-off, before you accept.'],
              ['Bank-issued credit line', 'Credit line on UPI only from a bank partner, with your consent. Loan money never goes into a wallet.'],
              ['Your data, your consent', 'DPDP Act consent for using QR data; plain reasons for every offer or decline.'],
              ['Slow-week relief, capped', 'Repayment drops to 2% for up to 10 days per loan, at no extra cost, as written in the KFS.'],
            ].map(([title, body]) => (
              <div key={title} className="rounded-2xl bg-white p-5 shadow-sm">
                <ShieldCheck className="h-5 w-5" style={{ color: SKY }} />
                <h3 className="mt-3 font-bold" style={{ color: NAVY }}>{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed" style={{ color: MUTED }}>{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Where RupeeMind plugs into Paytm */}
      <section className="mx-auto max-w-[1240px] px-5 py-14">
        <h2 className="text-2xl font-extrabold" style={{ color: NAVY }}>Where RupeeMind plugs into Paytm</h2>
        <div className="mt-6 overflow-hidden rounded-2xl border border-[#E4EAF2]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F7FAFD] text-xs font-semibold" style={{ color: MUTED }}>
              <tr>
                <th className="px-5 py-3">Paytm surface (existing)</th>
                <th className="px-5 py-3">What RupeeMind adds</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F7]">
              {[
                ['Paytm for Business → Business Lending', 'A new “festival credit” option next to Merchant Loan and Business Loan'],
                ['Paytm for Business app', 'Credit tab: gap alert, offer, KFS, credit line, distributor payment, repayments'],
                ['Paytm QR and daily settlements', 'Forecast and risk inputs; repayment as a share of daily settlement'],
                ['Soundbox', 'Voice alerts and reminders in the merchant’s language'],
                ['UPI payments to merchants', 'Pay the distributor from a bank credit line on UPI, split or in parts'],
                ['Homepage “Payments that power your growth”', 'A banner: “Festival stock money, before you ask”'],
              ].map(([surface, adds]) => (
                <tr key={surface}>
                  <td className="px-5 py-3 font-semibold" style={{ color: NAVY }}>{surface}</td>
                  <td className="px-5 py-3" style={{ color: MUTED }}>{adds}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={() => onOpenConsole('app')} className="rounded-full px-5 py-2.5 text-sm font-semibold text-white" style={{ background: NAVY }}>
            Try the full merchant app flow
          </button>
          <button type="button" onClick={() => onOpenConsole('business')} className="rounded-full border px-5 py-2.5 text-sm font-semibold" style={{ borderColor: NAVY, color: NAVY }}>
            Business case &amp; pilot
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-5 py-8 text-xs" style={{ background: '#0B1E3F', color: '#A9B8D3' }}>
        <div className="mx-auto max-w-[1240px] space-y-2">
          <p className="font-semibold text-white">RupeeMind · Team RupeeMind (Nagarajan R, Daya, Preetha)</p>
          <p>
            Concept prototype for the Paytm Build for India AI Hackathon, Bengaluru. Synthetic data; not an official Paytm product
            or page. Loans and credit lines would be offered by regulated lending partners; Paytm acts as lending service provider.
          </p>
        </div>
      </footer>
    </div>
  );
}
