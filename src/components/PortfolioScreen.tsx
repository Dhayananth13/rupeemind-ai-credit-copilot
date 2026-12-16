import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search, Star } from 'lucide-react';
import type { PortfolioPipelineResult } from '../ai/pipeline.ts';
import type { City, MerchantAnalysis, MerchantCategory, MerchantLanguage, OfferStatus } from '../types.ts';
import { formatIndianNumber, formatINR, formatLakhs, formatPct } from '../utils/format.ts';

interface PortfolioScreenProps {
  pipeline: PortfolioPipelineResult;
  aiEnabled: boolean;
  selectedMerchantId: string;
  onSelectMerchant: (id: string) => void;
  onTurnAiOn: () => void;
}

type SortKey = 'shopName' | 'city' | 'category' | 'gapAmount' | 'daysUntilGap' | 'score' | 'loanAmount' | 'status';

const CITIES: Array<'All' | City> = ['All', 'Madurai', 'Chennai', 'Coimbatore', 'Bengaluru', 'Pune', 'Hyderabad'];
const CATEGORIES: Array<'All' | MerchantCategory> = [
  'All',
  'kirana',
  'food stall',
  'pharmacy',
  'mobile & recharge shop',
  'tailor',
  'fruit & vegetable',
];
const LANGUAGES: Array<'All' | MerchantLanguage> = ['All', 'Tamil', 'Hindi', 'Telugu', 'Kannada', 'Marathi', 'English'];
const STATUSES: Array<'All' | OfferStatus> = ['All', 'Offer ready', 'Watch', 'Declined'];

function statusStyles(status: OfferStatus): string {
  switch (status) {
    case 'Offer ready':
      return 'bg-[#E6F4F3] text-[#0B615F] border-[#B8DEDC]';
    case 'Watch':
      return 'bg-[#FDF4E6] text-[#9A5F0A] border-[#F4D9AE]';
    case 'Declined':
      return 'bg-[#FCECE7] text-[#B83914] border-[#F2C3B5]';
  }
}

export function PortfolioScreen({
  pipeline,
  aiEnabled,
  selectedMerchantId,
  onSelectMerchant,
  onTurnAiOn,
}: PortfolioScreenProps) {
  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState<'All' | City>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | MerchantCategory>('All');
  const [languageFilter, setLanguageFilter] = useState<'All' | MerchantLanguage>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | OfferStatus>('All');
  const [sortKey, setSortKey] = useState<SortKey>('gapAmount');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 18;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = pipeline.analyses.filter((a) => {
      if (cityFilter !== 'All' && a.merchant.city !== cityFilter) return false;
      if (categoryFilter !== 'All' && a.merchant.category !== categoryFilter) return false;
      if (languageFilter !== 'All' && a.merchant.language !== languageFilter) return false;
      if (statusFilter !== 'All' && a.offer.status !== statusFilter) return false;
      if (q) {
        const hay = `${a.merchant.shopName} ${a.merchant.ownerName} ${a.merchant.city} ${a.merchant.category} ${a.merchant.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a: MerchantAnalysis, b: MerchantAnalysis) => {
      let cmp = 0;
      switch (sortKey) {
        case 'shopName':
          cmp = a.merchant.shopName.localeCompare(b.merchant.shopName);
          break;
        case 'city':
          cmp = a.merchant.city.localeCompare(b.merchant.city);
          break;
        case 'category':
          cmp = a.merchant.category.localeCompare(b.merchant.category);
          break;
        case 'gapAmount':
          cmp = a.gap.gapAmount - b.gap.gapAmount;
          break;
        case 'daysUntilGap':
          cmp = a.gap.daysUntilGap - b.gap.daysUntilGap;
          break;
        case 'score':
          cmp = a.risk.score - b.risk.score;
          break;
        case 'loanAmount':
          cmp = a.offer.loanAmount - b.offer.loanAmount;
          break;
        case 'status':
          cmp = a.offer.status.localeCompare(b.offer.status);
          break;
      }
      return sortAsc ? cmp : -cmp;
    });

    return list;
  }, [pipeline.analyses, search, cityFilter, categoryFilter, languageFilter, statusFilter, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(key === 'shopName' || key === 'city' || key === 'daysUntilGap');
    }
    setPage(1);
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="h-3 w-3 text-[#8AA3A8]" />;
    return sortAsc ? <ArrowUp className="h-3 w-3 text-[#0F7C7A]" /> : <ArrowDown className="h-3 w-3 text-[#0F7C7A]" />;
  };

  const { kpis } = pipeline;

  const kpiCards = [
    { label: 'Merchants analysed', value: formatIndianNumber(kpis.totalMerchants), sub: '180 days Paytm QR data' },
    { label: 'Gaps next 30 days', value: aiEnabled ? formatIndianNumber(kpis.gapsPredicted) : '—', sub: 'Above ₹5,000 shortfall' },
    { label: 'Offers generated', value: aiEnabled ? formatIndianNumber(kpis.offersGenerated) : '—', sub: `${formatIndianNumber(kpis.declinedGapsCount)} gaps declined` },
    { label: 'Approval rate', value: aiEnabled ? formatPct(kpis.approvalRate) : '—', sub: 'of flagged cash gaps' },
    { label: 'Total offer value', value: aiEnabled ? formatLakhs(kpis.totalOfferValue) : '—', sub: 'Risk-sized working capital' },
    { label: 'Average risk score', value: aiEnabled ? `${kpis.avgRiskScore}/100` : '—', sub: 'On-time probability' },
    {
      label: 'New-to-credit served',
      value: aiEnabled ? formatIndianNumber(kpis.newToCreditServed) : '—',
      sub: `of ${formatIndianNumber(kpis.newToCreditTotal)} no-bureau`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Hero spotlight */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#0E3B43]">Merchant Portfolio</h2>
          <p className="mt-1 text-sm text-[#4A686D]">
            Live in-browser forecasting, cash-gap detection, and QR-based underwriting across 1,000 synthetic merchants.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSelectMerchant(pipeline.hero.merchant.id)}
          className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#F2A541] px-4 py-2 text-sm font-semibold text-[#0E3B43] transition-colors hover:bg-[#E89830]"
        >
          <Star className="h-4 w-4" />
          Open Murugan Stores
        </button>
      </div>

      {!aiEnabled && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#F0C6B8] bg-[#FDF5F2] px-5 py-3.5 sm:flex-row sm:items-center">
          <p className="text-sm text-[#0E3B43]">
            AI is currently <strong>OFF</strong>. Forecasts, risk scores, and proactive offers are hidden—only raw merchant profiles remain.
          </p>
          <button
            type="button"
            onClick={onTurnAiOn}
            className="shrink-0 whitespace-nowrap rounded-lg bg-[#0F7C7A] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#0B615F]"
          >
            Turn AI ON
          </button>
        </div>
      )}

      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
        {kpiCards.map((item) => (
          <div key={item.label} className="rounded-xl border border-[#D4E2E4] bg-white p-4">
            <div className="text-xs font-medium text-[#587479]">{item.label}</div>
            <div className="mt-2 font-display text-2xl font-semibold tracking-tight text-[#0E3B43] tabular-nums">
              {item.value}
            </div>
            <div className="mt-1 text-xs text-[#6B858A]">{item.sub}</div>
          </div>
        ))}
      </div>

      {/* Filters & Table */}
      <div className="rounded-xl border border-[#D4E2E4] bg-white">
        <div className="flex flex-col gap-3 border-b border-[#E6EFF0] p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A9499]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search shop, owner, city, or ID"
              className="w-full rounded-lg border border-[#C6D8DB] py-2 pl-9 pr-3 text-sm text-[#0E3B43] placeholder:text-[#86A0A5] focus:border-[#0F7C7A] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <select
              aria-label="Filter by city"
              value={cityFilter}
              onChange={(e) => {
                setCityFilter(e.target.value as 'All' | City);
                setPage(1);
              }}
              className="rounded-lg border border-[#C6D8DB] bg-white px-3 py-2 text-xs font-medium text-[#0E3B43] focus:border-[#0F7C7A] focus:outline-none"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>{c === 'All' ? 'All cities' : c}</option>
              ))}
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as 'All' | MerchantCategory);
                setPage(1);
              }}
              className="rounded-lg border border-[#C6D8DB] bg-white px-3 py-2 text-xs font-medium text-[#0E3B43] focus:border-[#0F7C7A] focus:outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c === 'All' ? 'All categories' : c}</option>
              ))}
            </select>

            <select
              aria-label="Filter by language"
              value={languageFilter}
              onChange={(e) => {
                setLanguageFilter(e.target.value as 'All' | MerchantLanguage);
                setPage(1);
              }}
              className="rounded-lg border border-[#C6D8DB] bg-white px-3 py-2 text-xs font-medium text-[#0E3B43] focus:border-[#0F7C7A] focus:outline-none"
            >
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>{l === 'All' ? 'All languages' : l}</option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'All' | OfferStatus);
                setPage(1);
              }}
              className="rounded-lg border border-[#C6D8DB] bg-white px-3 py-2 text-xs font-medium text-[#0E3B43] focus:border-[#0F7C7A] focus:outline-none"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s === 'All' ? 'All statuses' : s}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-[#E6EFF0] bg-[#F5F9FA] text-xs font-medium text-[#4A686D]">
              <tr>
                <th className="px-4 py-3">
                  <button type="button" onClick={() => toggleSort('shopName')} className="inline-flex items-center gap-1 whitespace-nowrap">
                    Shop {renderSortIcon('shopName')}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button type="button" onClick={() => toggleSort('city')} className="inline-flex items-center gap-1 whitespace-nowrap">
                    City {renderSortIcon('city')}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button type="button" onClick={() => toggleSort('category')} className="inline-flex items-center gap-1 whitespace-nowrap">
                    Category {renderSortIcon('category')}
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button type="button" onClick={() => toggleSort('gapAmount')} className="inline-flex items-center gap-1 whitespace-nowrap">
                    Gap {renderSortIcon('gapAmount')}
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button type="button" onClick={() => toggleSort('daysUntilGap')} className="inline-flex items-center gap-1 whitespace-nowrap">
                    Days to gap {renderSortIcon('daysUntilGap')}
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button type="button" onClick={() => toggleSort('score')} className="inline-flex items-center gap-1 whitespace-nowrap">
                    Risk score {renderSortIcon('score')}
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button type="button" onClick={() => toggleSort('loanAmount')} className="inline-flex items-center gap-1 whitespace-nowrap">
                    Offer {renderSortIcon('loanAmount')}
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button type="button" onClick={() => toggleSort('status')} className="inline-flex items-center gap-1 whitespace-nowrap">
                    Status {renderSortIcon('status')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF3F4]">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-[#587479]">
                    No merchants match your current search or filters.{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setCityFilter('All');
                        setCategoryFilter('All');
                        setLanguageFilter('All');
                        setStatusFilter('All');
                      }}
                      className="font-medium text-[#0F7C7A] underline"
                    >
                      Reset filters
                    </button>
                  </td>
                </tr>
              ) : (
                pageRows.map((a) => {
                  const isSelected = a.merchant.id === selectedMerchantId;
                  return (
                    <tr
                      key={a.merchant.id}
                      onClick={() => onSelectMerchant(a.merchant.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#EBF4F5]' : 'hover:bg-[#F7FAFA]'
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-[#0E3B43]">{a.merchant.shopName}</span>
                          {a.merchant.isHero && (
                            <span className="text-xs font-medium text-[#A4670B]">Demo hero</span>
                          )}
                        </div>
                        <div className="text-xs text-[#6B858A]">
                          {a.merchant.ownerName} · {a.merchant.language}
                          {a.risk.isNewToCredit ? ' · New to credit' : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#37555A]">{a.merchant.city}</td>
                      <td className="px-4 py-3 capitalize text-[#37555A]">{a.merchant.category}</td>
                      <td className="px-4 py-3 text-right font-medium text-[#0E3B43] tabular-nums">
                        {aiEnabled ? (a.gap.hasGap ? formatINR(a.gap.gapAmount) : '—') : '—'}
                      </td>
                      <td className="px-4 py-3 text-right text-[#37555A] tabular-nums">
                        {aiEnabled ? (a.gap.hasGap ? `${a.gap.daysUntilGap}d` : '—') : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-[#0E3B43] tabular-nums">
                        {aiEnabled ? `${a.risk.score}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[#0F7C7A] tabular-nums">
                        {aiEnabled ? (a.offer.eligible ? formatINR(a.offer.loanAmount) : '—') : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {aiEnabled ? (
                          <span className={`inline-block rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${statusStyles(a.offer.status)}`}>
                            {a.offer.status}
                          </span>
                        ) : (
                          <span className="text-xs text-[#7A9499]">AI off</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-[#E6EFF0] px-4 py-3 text-xs text-[#587479]">
          <span className="tabular-nums">
            Showing {filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} of {formatIndianNumber(filtered.length)} merchants
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage(safePage - 1)}
              className="rounded-md border border-[#C6D8DB] px-2.5 py-1 font-medium text-[#0E3B43] transition-colors hover:bg-[#F4F8F9] disabled:opacity-40"
            >
              Prev
            </button>
            <span className="tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage(safePage + 1)}
              className="rounded-md border border-[#C6D8DB] px-2.5 py-1 font-medium text-[#0E3B43] transition-colors hover:bg-[#F4F8F9] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
