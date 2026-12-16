# RupeeMind – AI Credit Copilot for Paytm Merchants

Prototype built for the **Paytm Build for India AI Hackathon (Bengaluru)** — Theme 3: *Credit for the merchant and the micro-enterprise*.

> Synthetic data only · Not an official Paytm product.

## Problem

Small Indian merchants face predictable working-capital gaps ahead of festivals like Diwali. Traditional loans require formal credit bureau scores (leaving ~35% new-to-credit shopkeepers unserved), rely on static application forms, and collect rigid fixed EMIs that strain cash flow during slow weeks.

## Solution

RupeeMind runs four real, in-browser ML models over 180 days of daily Paytm QR collections, paired with a grounded Gemini 2.5 Flash multilingual agent:

1. **Predicts cash-flow gaps** before festivals using Holt-Winters additive forecasting with weekly seasonality and festival uplift.
2. **Underwrites new-to-credit merchants** using Paytm QR settlement history via a browser-trained logistic regression model.
3. **Sizes fair partner loans** capped by both the forecast gap and 25% of last-90-day sales, with daily repayment ≤ 12% of settlements and an automatic **2% slow-week pause**.
4. **Speaks Tamil, Hindi, Telugu, Kannada, Marathi, and English** via Paytm for Business notifications and Paytm Soundbox voice (with RBI fair-collection guardrails and deterministic offline fallbacks).

Toggle **AI OFF** inside the app to see the counter-factual: without AI, the product reverts to a generic fixed-EMI application form with no forecast, score, or flexible repayment.

## AI Models & Live Metrics

- **Forecast (`src/ai/forecast.ts`)**: Holt-Winters additive + weekly seasonality + festival uplift regressor; 80% prediction interval. Backtest: train days 1–150, evaluate days 151–180. Target MAPE `< 15%`.
- **Gap detector (`src/ai/gap.ts`)**: Stock need (`1.5 ×` 7-day expected festival sales) minus available net cash (`last 14d settlements − 40% running costs`).
- **Risk model (`src/ai/risk.ts`)**: Gradient-descent logistic regression with L2 regularization on an 80/20 split of 1,000 synthetic merchants. Reports ROC AUC (target `≥ 0.75`), accuracy, 10-bucket calibration curve, feature importance, and top 3 plain-language reasons per merchant.
- **Offer engine (`src/ai/offer.ts`)**: Risk-tiered multiplier (`0.6 / 0.8 / 1.0`), bounds `₹10,000–₹5,00,000`, shortest tenure (`60/90/120` days) with daily repay `≤ 12%`, transparent total cost and annualized APR, plus explicit decline reasons and improvement tips.
- **Repayment simulator (`src/ai/repay.ts`)**: Trailing 3-day sales `< 70%` of forecast triggers an automatic pause to `2%` daily deduction until recovery.
- **AI agent (`src/ai/agent.ts` + `server.ts`)**: Gemini `gemini-3.5-flash-lite` (updated from `gemini-2.5-flash`, which returns HTTP 404 for new API keys) via server-side `/api/gemini/*` routes with structured JSON schemas, 8 s timeout, RBI guardrail verification, and deterministic template fallbacks (`AI: live` / `AI: fallback`).

## Screenshots

- *Portfolio view* — 1,000 synthetic merchants, live KPIs, filters, and search.
- *Merchant insight (Murugan Stores)* — 180d + 30d forecast, gap marker, risk gauge, offer card, decision explainer.
- *Merchant app view* — Paytm for Business phone frame, mandatory KFS sheet, DPDP consent, flexible repayment chart.
- *AI agent & Soundbox* — Animated Soundbox voice playback in Tamil/Hindi/Telugu/Kannada/Marathi/English + grounded Q&A.
- *Model performance & Self-test* — Backtest MAPE, AUC, calibration curve, feature importance, and 11 live PASS/FAIL checks.

## How to Run

```bash
npm install
npm run dev
npm test
```

For production build:

```bash
npm run build
npm start
```

Optional server environment variable for live Gemini calls (falls back deterministically when unset):

```env
GEMINI_API_KEY="your_api_key_here"
```

## Regulatory & Partner Route

- Regulated bank/NBFC partner underwrites, disburses, and holds the loan; Paytm operates as a Lending Service Provider (no new licence required).
- **RBI Digital Lending Rules**: Mandatory Key Fact Statement (KFS) before Accept, all-inclusive APR disclosure, direct lender-to-merchant fund flow, 3-day cooling-off period, named grievance officer.
- **DPDP Act**: Explicit consent checkbox, purpose limitation, plain-language explainability, and human review path for declines.
- **Fair Collection**: Respectful tone, contact window strictly 8 AM – 7 PM, zero threats.

## Pilot Plan

5,000 merchants in **Madurai**, 45 days, 50/50 A/B split comparing AI-timed offers + flexible repayment + Tamil Soundbox against today's fixed-EMI journey. Green **PROVES** when take-up ≥ 2× control and on-time repayment ≥ control; red **KILLS** if 30-day delinquency exceeds control.

## Team

**Team RupeeMind** — Nagarajan R, Daya, Preetha · Paytm Build for India AI Hackathon, Bengaluru.
