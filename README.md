# RupeeMind – AI Credit Copilot for Paytm Merchants

Money ready before the merchant asks, repaid from daily sales.

![React](https://img.shields.io/badge/React-19-0E3B43?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-7-0F7C7A?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-0E3B43?style=flat-square&logo=vite&logoColor=646CFF)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-0F7C7A?style=flat-square&logo=tailwindcss&logoColor=38BDF8)
![Gemini](https://img.shields.io/badge/Gemini-3.5_Flash_Lite-F2A541?style=flat-square&logo=googlegemini&logoColor=0E3B43)
![Vitest](https://img.shields.io/badge/Vitest-5-0F7C7A?style=flat-square&logo=vitest&logoColor=white)
![Tests](https://img.shields.io/badge/Tests-passing-0F7C7A?style=flat-square)
![Hackathon](https://img.shields.io/badge/Paytm_Build_for_India_AI_Hackathon-Bengaluru-0E3B43?style=flat-square)

Theme 3: Credit · Problem statement: Credit for the merchant and the micro-enterprise · Team RupeeMind (Nagarajan R, Daya, Preetha)

> **Prototype with synthetic data. Not an official Paytm product.**

**Live demo:** `<DEMO_URL>`

---

## 1. The Problem

Micro-merchants run on tight daily cash cycles and face predictable inventory crunches right before peak festivals like Diwali. Most traditional lenders require formal credit bureau files and collect rigid monthly EMIs that collide with slow sales weeks. Because of this gap, millions of steady QR-first shopkeepers either stay unserved or turn to expensive informal lenders.

| Metric | Value | Source |
| :--- | :--- | :--- |
| MSMEs that never used formal credit | **5.1 crore** (of 8.7 cr registered; 3.6 cr ever borrowed) | TransUnion CIBIL–SIDBI MSME Pulse, Jul 2026 |
| Estimated MSME credit gap | **~₹30 lakh crore** | SIDBI |
| Informal lender interest rates | **30–60% per year** | Market benchmark |

**Murugan Stores (Madurai):** Murugan runs a steady kirana shop with 26 months of Paytm QR sales and an active Soundbox, yet has no bureau history (`new-to-credit`). Eighteen days before Diwali he faces a ₹47,478 inventory cash gap that a traditional bureau-only loan form would miss or reject.

---

## 2. The Solution

RupeeMind embeds four real, browser-trained ML models directly over daily Paytm QR settlements, paired with an RBI-compliant multilingual Gemini agent:

| Stage | What RupeeMind Does | Concrete Outcome |
| :--- | :--- | :--- |
| **Predict** | Forecasts 30-day QR collections via Holt-Winters additive modeling and compares festival stock need against retained cash | Flags cash gaps before they hit (27.9% of merchants; Murugan Stores 18 days ahead) |
| **Offer** | Scores creditworthiness from QR behavior (including new-to-credit merchants) and sizes a partner loan capped by 90-day sales | Pre-sized ₹47,000 offer over 60 days, 22.5% APR, gated by mandatory KFS and DPDP consent |
| **Auto-repay & nudge** | Collects repayment as a small % of daily QR settlements (≤ 12%), auto-pauses to 2% during slow weeks, and nudges via Soundbox | Zero fixed-EMI shock; respectful reminders in 6 Indian languages between 8 AM and 7 PM |

**The AI Test:** Remove the models and there is no offer, no loan size and no repayment plan. Toggle **AI OFF** inside the app to confirm it reverts to today's generic "Apply for loan" form with a fixed EMI and no forecast.

---

## 3. User Flow

```mermaid
flowchart LR
    A["QR and Soundbox sales"] --> B["Cash-flow forecast"]
    B --> C{"Gap detected?"}
    C -- "No" --> D["Keep monitoring"]
    C -- "Yes" --> E["Risk score"]
    E --> F{"Score at least 55?"}
    F -- "No" --> G["Decline with reasons and improvement tip"]
    F -- "Yes" --> H["Offer sizing"]
    H --> I["Notification on Paytm for Business and Soundbox voice"]
    I --> J["Merchant opens KFS and gives DPDP consent"]
    J --> K["Accept"]
    K --> L["Lending partner disburses"]
    L --> M["Daily auto-repay as % of settlements"]
    M --> N{"Slow week?"}
    N -- "Yes" --> O["Pause at 2%"]
    O --> M
    N -- "No" --> P["Loan closed"]
    P --> Q["Repeat borrower"]
```

---

## 4. System Architecture

```mermaid
flowchart TB
    subgraph DATA["Data layer"]
        D1["Synthetic merchant generator - seeded PRNG"]
        D2["180-day QR collections and settlements"]
        D3["Credit history and bureau flags"]
        D1 --> D2
        D1 --> D3
    end

    subgraph AI["AI layer - in-browser"]
        A1["Holt-Winters forecast"]
        A2["Cash-gap detector"]
        A3["Logistic-regression risk model trained in browser"]
        A4["Offer engine"]
        A5["Repayment simulator"]
        A1 --> A2
        A2 --> A4
        A3 --> A4
        A4 --> A5
    end

    subgraph AGENT["Agent layer - server"]
        S1["server.ts Express proxy"]
        S2["Gemini gemini-3.5-flash-lite with JSON schema"]
        S3["Guardrails: APR disclosure, no threats, 8 AM to 7 PM"]
        S4["Template fallback when offline"]
        S1 --> S2
        S2 --> S3
        S1 -. "on failure" .-> S4
    end

    subgraph UI["Experience layer"]
        U1["Portfolio"]
        U2["Merchant insight"]
        U3["Merchant app with KFS and consent"]
        U4["AI agent and Soundbox - speechSynthesis ta-IN, hi-IN"]
        U5["Model performance"]
        U6["Business case and pilot"]
        U7["Self-test"]
    end

    subgraph PARTNER["Partner layer"]
        P1["Lending partner bank or NBFC underwrites and holds loan"]
        P2["Paytm acts as LSP for distribution and collections"]
        P1 --- P2
    end

    DATA --> AI
    AI --> UI
    UI --> AGENT
    AGENT --> UI
    UI --> PARTNER
    PARTNER --> UI
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for module-by-module implementation notes.

---

## 5. AI Agent Sequence

```mermaid
sequenceDiagram
    participant App as "Merchant app"
    participant Server as "server.ts"
    participant Gemini as "Gemini 3.5 Flash Lite"
    participant Guard as "Guardrail check"
    participant Fallback as "Fallback template"
    participant Voice as "Soundbox voice"

    App->>Server: "POST /api/gemini/agent-message"
    Server->>Gemini: "Request structured JSON message"
    alt "Live response succeeds"
        Gemini-->>Server: "JSON message, translation, compliance flags"
        Server->>Guard: "Verify APR, no threats, 8 AM to 7 PM"
        Guard-->>App: "Validated live response"
    else "API error or timeout"
        Server-->>App: "HTTP error status"
        App->>Fallback: "Generate multilingual template"
        Fallback->>Guard: "Verify APR, no threats, 8 AM to 7 PM"
        Guard-->>App: "Validated fallback response"
    end
    App->>Voice: "Play via speechSynthesis ta-IN / hi-IN"
```

---

## 6. Model Performance (Live Computed Metrics)

All metrics below are computed directly by running the in-browser pipeline (`src/ai/pipeline.ts`) on the deterministic seeded dataset (`seed = 2026`, 1,000 merchants, 800/200 train/test split):

| Metric | Target | Observed Value |
| :--- | :--- | :--- |
| Portfolio forecast backtest MAPE | `< 15.0%` | **12.9%** (median 11.3%) |
| 80% prediction interval coverage | `≥ 70.0%` | **90.6%** |
| Hero merchant (Murugan Stores) MAPE | `< 15.0%` | **4.7%** (100% CI coverage) |
| Risk model ROC AUC (test set) | `≥ 0.750` | **0.904** |
| Risk model accuracy (test set) | — | **86.5%** (200 held-out merchants) |
| Flagged cash-gap share (next 30 days) | `20% – 45%` | **27.9%** (279 / 1,000 merchants) |
| Offers generated / Approval rate | — | **190 offers** / **68.1%** of flagged gaps (₹41.1 L total value) |
| New-to-credit merchants served | — | **77** of 371 no-bureau merchants |
| Max daily repayment % across offers | `≤ 12.0%` | **11.2%** (range ₹10,000 – ₹89,000) |
| Hero offer (Murugan Stores) | — | **₹47,000**, 60 days, **7.9%/day**, **22.5% APR**, ₹1,739 total cost |

---

## 7. Screens

| # | Screen | What It Shows |
| :- | :--- | :--- |
| 1 | **Portfolio** | Live KPIs across 1,000 merchants, search, city/category/language/status filters, sortable table, and Murugan Stores shortcut |
| 2 | **Merchant insight** | 180-day sales + 30-day Holt-Winters forecast with 80% band, gap marker, risk gauge with top 3 reasons, offer card, Gemini decision explainer, regulatory panel |
| 3 | **Merchant app** | Phone-frame Paytm for Business view with localized notification, mandatory KFS sheet, DPDP consent checkbox, Accept gate, and flexible repayment simulator chart |
| 4 | **AI agent & Soundbox** | 4 message types, 6 Indian languages, animated Soundbox voice playback, automated guardrail badges, and grounded merchant Q&A chat |
| 5 | **Model performance** | Portfolio & hero backtest MAPE, ROC AUC, 10-bucket calibration curve, logistic regression feature weights, and 10 sample test predictions vs. actual labels |
| 6 | **Business case & pilot** | Editable size-of-prize calculator (team estimate), Madurai 45-day A/B pilot simulator with PROVES/KILLS decision rule, and regulatory summary |
| 7 | **Self-test** | Runs all 12 QA checks live in the browser with observed values, timings, and PASS/FAIL badges |

### Screenshots

- Portfolio view: `docs/screenshots/portfolio.png`
- Merchant insight (Murugan Stores): `docs/screenshots/merchant-insight.png`
- Merchant app & KFS sheet: `docs/screenshots/merchant-app.png`
- AI agent & Soundbox: `docs/screenshots/agent-soundbox.png`
- Model performance: `docs/screenshots/model-performance.png`
- Business case & pilot: `docs/screenshots/business-case.png`
- Self-test: `docs/screenshots/self-test.png`

---

## 8. Why Paytm

- **Data:** Daily Paytm QR settlement history reveals cash-flow regularity, seasonality, and festival surges even for merchants with no credit bureau file.
- **Distribution:** Existing Paytm for Business app and active Paytm Soundbox base reach millions of merchants natively with zero cold acquisition cost.
- **Repayment rail:** Automated percentage deduction from daily QR settlements aligns repayment with real sales and enables automatic slow-week pauses.
- **Proven merchant-lending engine:** Built on an established Lending Service Provider model connecting merchants directly to regulated bank/NBFC lending partners.

---

## 9. Regulatory & Partner Route

- **Lending partner structure:** Regulated bank/NBFC underwrites, disburses, and holds the loan on its balance sheet. Paytm operates as a Lending Service Provider (distribution, technology, and collections)—no new licence required.
- **RBI digital lending rules:** Mandatory Key Fact Statement (KFS) shown before Accept, upfront all-inclusive APR disclosure, direct lender-to-merchant fund flow, 3-day cooling-off period (zero exit penalty), and named grievance redressal officer in every offer.
- **Fair collection practices:** Respectful, threat-free language enforced by automated guardrails and contact hours restricted strictly to **8 AM – 7 PM**.
- **DPDP Act compliance:** Explicit purpose-limited consent checkbox before Accept, plain-language score explanations, and human review pathway for declined merchants.
- **Open questions for sign-off:** Lending-partner sign-off on automated daily-settlement deduction; explicit bureau-pull consent timing at pre-offer discovery.

---

## 10. Pilot Plan

- **Scope:** 45-day controlled A/B test with **5,000 merchants in Madurai** (50/50 split).
- **Treatment vs. Control:** AI-timed offers + flexible daily repayment + Tamil Soundbox nudges vs. today's generic fixed-EMI journey.
- **PROVES (green):** Take-up **≥ 2× control**, on-time repayment **≥ control**, and 30-day delinquency **≤ control**.
- **KILLS (red):** 30-day delinquency **> control**.

---

## 11. Business Case (Team Estimate)

| Metric | Value |
| :--- | :--- |
| Subscription merchants | **1.64 crore** |
| Current loan penetration → Target | **~7% → 10%** (+3.0 percentage points) |
| Incremental new borrowers | **~4.9 lakh** (4,92,000) |
| Average ticket size | **₹2,00,000** |
| Incremental annual disbursal | **~₹9,800 Cr** (`₹9,840 Cr` exact) |

*All business-case projections are labeled as team estimates inside the app and can be adjusted live.*

---

## 12. Tech Stack, Structure & Run Locally

| Layer | Technology |
| :--- | :--- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4 |
| Charts & Icons | Recharts, lucide-react |
| AI / ML (in-browser) | Custom Holt-Winters additive forecasting, L2 logistic regression, gap detector, offer engine, repayment simulator |
| Generative AI Agent | Express (`server.ts`) + `@google/genai` (`gemini-3.5-flash-lite`, structured JSON schema) + Web Speech API |
| Testing | Vitest 5 |

### Project Structure

```text
.
├── README.md
├── server.ts
├── package.json
├── index.html
├── metadata.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   └── favicon.ico
├── docs/
│   └── ARCHITECTURE.md
└── src/
    ├── App.tsx
    ├── main.tsx
    ├── index.css
    ├── types.ts
    ├── __tests__/
    │   └── rupeemind.test.ts
    ├── data/
    │   └── generate.ts
    ├── ai/
    │   ├── agent.ts
    │   ├── forecast.ts
    │   ├── gap.ts
    │   ├── offer.ts
    │   ├── pipeline.ts
    │   ├── repay.ts
    │   └── risk.ts
    ├── components/
    │   ├── AgentSoundboxScreen.tsx
    │   ├── BusinessCaseScreen.tsx
    │   ├── JudgeDemoTour.tsx
    │   ├── LegacyLoanForm.tsx
    │   ├── MerchantAppScreen.tsx
    │   ├── MerchantInsightScreen.tsx
    │   ├── ModelPerformanceScreen.tsx
    │   ├── PortfolioScreen.tsx
    │   ├── RegulatoryPanel.tsx
    │   └── SelfTestScreen.tsx
    └── utils/
        └── format.ts
```

### Run Locally

```bash
npm install
# Create .env.local with:
# GEMINI_API_KEY="your_api_key_here"
npm run dev
npm test
```

For a production build:

```bash
npm run build
npm start
```

---

## 13. Testing

### Vitest Suite (`src/__tests__/rupeemind.test.ts` — 9 tests)

1. `generate`: same seed produces identical data, 1,000 merchants, and hero exists.
2. `forecast`: portfolio backtest MAPE `< 15%` and 80% CI covers `≥ 70%` of actuals.
3. `gap`: hero merchant has gap `> 0` and `daysUntilGap` between 14 and 21.
4. `gap`: flagged share across 1,000 merchants is realistic (`20%–45%`) and pharmacy/tailor are unflagged.
5. `risk`: AUC `≥ 0.75`, monotonic `onTimeRepaymentRate`, new-to-credit merchants scored.
6. `offer`: amount within `₹10,000–₹5,00,000`, repay `≤ 12%`, score `< 55` declined with reasons, APR `> 0`.
7. `repay`: slow-week pause triggers (`2%`) and hero loan is fully repaid.
8. `agent`: fallback returns valid JSON when disabled, offer mentions APR, reminders stay inside 8–19 h.
9. `gap detector`: matches hero threshold formula (`stockNeed > availableCash`).

### In-App Self-Test (`src/components/SelfTestScreen.tsx` — 12 checks)

| # | Check | Target |
| :- | :--- | :--- |
| 1 | Synthetic merchants generated | 1,000 merchants (`< 1 s`) |
| 2 | Hero merchant (Murugan Stores) present | Madurai, kirana, Tamil, NTC |
| 3 | Cash-gap flagged share | `20% – 45%` (hero ~18d ahead) |
| 4 | Portfolio forecast backtest MAPE | `< 15.0%` |
| 5 | Logistic regression ROC AUC (test set) | `≥ 0.750` |
| 6 | Offers within ₹10,000 – ₹5,00,000 cap | All eligible offers in bounds |
| 7 | Daily repayment % capped at 12% | `≤ 12.0%` for every offer |
| 8 | Declines below risk score 55 | 0 offers approved below 55 |
| 9 | Flexible repayment slow-week pause triggers | Drops to 2% & closes loan |
| 10 | KFS & DPDP consent gate before Accept | Enforced in Merchant App View |
| 11 | Agent messages pass RBI guardrails | APR disclosed, no threats, 8 AM–7 PM |
| 12 | Gemini fallback works when API disabled | Valid JSON schema returned offline |

---

## 14. Team & Licence

| Name | Role |
| :--- | :--- |
| **Nagarajan R** | Lead |
| **Daya** | Team Member |
| **Preetha** | Team Member |

Licensed under the **MIT License**.
