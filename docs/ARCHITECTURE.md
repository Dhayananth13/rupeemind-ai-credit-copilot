# RupeeMind Architecture

Technical reference for **RupeeMind – AI Credit Copilot for Paytm Merchants**. Every analytical model runs deterministically in the browser on seeded synthetic data (`mulberry32`, seed `2026`), while Gemini interactions are proxied through `server.ts`.

---

## System Architecture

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

---

## AI Agent Sequence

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

## Module Breakdown

### `src/ai/forecast.ts`
Implements Holt-Winters additive smoothing with a 7-day weekly seasonal component, median-filtered seasonal initialization across the training history, outlier clamping for historical slow weeks/festivals, and a blended festival uplift regressor. Generates a 30-day forward forecast with an 80% prediction interval (`±1.2816 × σ × √(1 + 0.03h)`). Runs an out-of-sample backtest training on days 1–150 and evaluating on days 151–180 to compute MAPE and CI coverage per merchant and across the portfolio.

### `src/ai/gap.ts`
Detects pre-festival working-capital shortfalls using each merchant's actual trailing 30-day QR settlements minus their merchant-specific `runningCostRatio` and `cashBufferFactor`. Restricts festival bulk-stock surge calculations (`1.5 ×` expected 7-day festival sales) to categories with genuine inventory spikes (`kirana`, `mobile & recharge shop`, `fruit & vegetable`, `food stall`), excluding `pharmacy` and `tailor`. Flags a gap whenever `stockNeed - availableCash > ₹5,000`.

### `src/ai/risk.ts`
Trains an L2-regularized logistic regression classifier in the browser using gradient descent over a deterministic 80/20 split (800 train / 200 test). Features are standardized strictly from training-split statistics: average daily sales, sales volatility (CV), months on Paytm QR, settlement regularity, on-time repayment rate, past loans, Soundbox ownership, imputed bureau score, and a `new-to-credit` indicator. Outputs calibrated on-time scores (0–100), exact Mann-Whitney U ROC AUC, accuracy, 10-bucket calibration curve, feature importance, and the top 3 plain-language score contributions per merchant.

### `src/ai/offer.ts`
Converts predicted gaps and risk scores into partner-ready working-capital offers (`₹10,000–₹5,00,000`, rounded to `₹1,000`). Applies risk-tier multipliers (`0.6 / 0.8 / 1.0`), enforces declines below score `55` or during active slow weeks with explicit improvement tips, selects the shortest tenure (`60`, `90`, or `120` days) whose daily repayment percentage stays `≤ 12%`, and computes all-inclusive annualized APR and total credit cost.

### `src/ai/repay.ts`
Builds one post-disbursal sales path per merchant (forecast, post-festival slow week, occasional quiet days) and runs two repayment models on it:

- **RupeeMind:** a % of each day's sales. When 2 of the last 3 days run more than 30% below forecast, the deduction drops to **2%**, for at most **10 pause days per loan** (a KFS term). Tenure may extend up to 30 days at no extra cost.
- **Today (fixed EDI):** the same loan repaid by a fixed equated daily instalment swept from settlements; a short day rolls into the next day's sweep.

`compareRepayment` reports peak share of sales taken, days taking more than 12% of sales, arrears days, slow-week cash left and days to close for both, and the pipeline aggregates them across all borrowers.

### `src/ai/apr.ts`

All-inclusive APR as the internal rate of return on the actual cash flows (fee deducted at disbursal, equal daily repayments over the tenure), annualised. `interestForTargetApr` solves for the interest that hits a risk-band APR (24% / 28% / 32%).

### `src/ai/integrity.ts`

Flags QR volume that looks pumped or circular: more than 35% of 30-day value from the top 3 payers, or more than 50% of payments in round amounts. A flag holds the offer for human review; it never auto-offers.

### `src/ai/agent.ts`
Client-side orchestration layer for all generative AI features (multilingual offer/reminder/slow-week/thank-you messages, 3-sentence credit decision explanations, and grounded merchant Q&A). Calls server proxy routes with a 15 s timeout, enforces local RBI guardrail verification (`mentionsAPR`, `noThreats`, `withinCallHours`), and falls back seamlessly to deterministic templates across Tamil, Hindi, Telugu, Kannada, Marathi, and English when the server or Gemini API is unavailable.

### `server.ts`
Express server hosting Vite middleware in development and `dist/` in production, keeping `GEMINI_API_KEY` strictly server-side. Exposes three structured JSON endpoints powered by `@google/genai` (`gemini-3.5-flash-lite` with `generation_config: { thinking_level: "minimal" }` and `store: false`):
- `POST /api/gemini/agent-message` — multilingual notification/Soundbox script + compliance metadata
- `POST /api/gemini/explain-decision` — 3 plain sentences grounded in the merchant's metrics
- `POST /api/gemini/merchant-chat` — grounded Q&A restricted strictly to the merchant context

Logs structured error details on upstream failures and exposes `GET /api/health` reporting configuration status and active model name.
