import { ShieldCheck, HelpCircle } from 'lucide-react';

interface RegulatoryPanelProps {
  compact?: boolean;
}

export function RegulatoryPanel({ compact = false }: RegulatoryPanelProps) {
  return (
    <section className="rounded-xl border border-[#D4E2E4] bg-white p-5">
      <div className="flex items-start justify-between gap-4 border-b border-[#E6EFF0] pb-4">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold text-[#0E3B43]">
            <ShieldCheck className="h-4 w-4 text-[#0F7C7A]" />
            Regulatory & Lending Partner Route
          </h3>
          <p className="mt-1 text-sm text-[#4A686D]">
            Regulated bank or NBFC underwrites, disburses, and holds the loan. Paytm operates solely as a Lending Service Provider (distribution, technology, and collection). No new licence required.
          </p>
        </div>
      </div>

      <div className={`mt-4 grid gap-4 ${compact ? 'md:grid-cols-2' : 'md:grid-cols-3'}`}>
        <div>
          <h4 className="text-sm font-semibold text-[#0E3B43]">RBI Digital Lending Rules</h4>
          <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#4A686D]">
            <li>Key Fact Statement (KFS) shown before acceptance</li>
            <li>All-inclusive APR and total cost disclosed upfront</li>
            <li>Funds flow directly between lender and merchant</li>
            <li>3-day cooling-off period with zero exit penalty</li>
            <li>Named grievance redressal officer in every offer</li>
            <li>
              Credit line on UPI (RBI/2023-24/58): scheduled commercial or small finance bank only, issued to individuals,
              with prior consent; bank sets limit, period and rate
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-[#0E3B43]">DPDP Act & Explainability</h4>
          <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#4A686D]">
            <li>Explicit, purpose-limited data consent checkbox</li>
            <li>Plain-language top 3 score contribution reasons</li>
            <li>Human review pathway for every declined merchant</li>
            <li>No raw data retention beyond lending purpose</li>
          </ul>
        </div>

        <div className={compact ? 'md:col-span-2' : ''}>
          <h4 className="text-sm font-semibold text-[#0E3B43]">Fair Collection Practices</h4>
          <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#4A686D]">
            <li>Respectful language verified by compliance checks</li>
            <li>Outreach restricted strictly to 8 AM – 7 PM</li>
            <li>No threats, shaming, or penalty intimidation</li>
            <li>Repayment drops to 2% in slow weeks, max 10 days per loan, agreed in the KFS</li>
          </ul>
        </div>
      </div>

      <div className="mt-4 rounded-lg bg-[#F4F8F9] p-3.5 text-xs text-[#37555A]">
        <div className="flex items-center gap-1.5 font-semibold text-[#0E3B43]">
          <HelpCircle className="h-3.5 w-3.5 text-[#F2A541]" />
          Open Questions for Partner Sign-off
        </div>
        <div className="mt-1.5 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
          <span>1. Lending-partner sign-off on automated daily-settlement deduction.</span>
          <span className="hidden text-[#9FB5B9] sm:inline" aria-hidden="true">·</span>
          <span>2. Explicit bureau pull consent timing at pre-offer discovery stage.</span>
          <span className="hidden text-[#9FB5B9] sm:inline" aria-hidden="true">·</span>
          <span>3. Partner bank to write sales-linked repayment and the slow-week pause into its credit-line terms.</span>
        </div>
      </div>
    </section>
  );
}
