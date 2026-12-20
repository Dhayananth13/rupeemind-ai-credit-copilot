import type {
  AgentComplianceCheck,
  AgentMessageResult,
  AgentMessageType,
  DecisionExplanationResult,
  MerchantAnalysis,
  MerchantChatReply,
  MerchantLanguage,
} from '../types.ts';
import { formatINR } from '../utils/format.ts';
import { classifyQuestion, limitRequestReply, sanitizeQuestion, validateChatAnswer } from './chatguard.ts';

const GEMINI_TIMEOUT_MS = 15000;

const THREAT_PATTERNS = /\b(penalty|seize|court|police|legal action|defaulter|shame|freeze|blacklist|arrest|harass|penalty fee)\b/i;

export function runComplianceGuardrails(
  messageType: AgentMessageType,
  englishText: string,
  localText: string,
  scheduledHour: number
): AgentComplianceCheck {
  const combined = `${englishText} ${localText}`;
  const mentionsAPR =
    messageType !== 'offer'
      ? true
      : /\b(apr|%|total cost|மொத்த செலவு|कुल लागत|మొత్తం ఖర్చు|ಒಟ್ಟು ವೆಚ್ಚ|एकूण खर्च)\b/i.test(combined);
  const noThreats = !THREAT_PATTERNS.test(combined);
  const withinCallHours = scheduledHour >= 8 && scheduledHour <= 19;
  return {
    mentionsAPR,
    noThreats,
    withinCallHours,
  };
}

function getSafeScheduledHour(messageType: AgentMessageType): number {
  switch (messageType) {
    case 'offer':
      return 10;
    case 'reminder':
      return 11;
    case 'slow-week':
      return 14;
    case 'thank-you':
      return 18;
  }
}

function getChannel(messageType: AgentMessageType, hasSoundbox: boolean): AgentMessageResult['channel'] {
  if (messageType === 'reminder' || messageType === 'slow-week') {
    return hasSoundbox ? 'Paytm Soundbox voice' : 'Paytm for Business notification';
  }
  return 'Paytm for Business notification';
}

/** Festival name in the merchant's language (regional calendar: Pongal, Makar Sankranti) */
const FESTIVAL_LOCAL: Record<string, Partial<Record<MerchantLanguage, string>>> = {
  Pongal: { Tamil: 'பொங்கல்', Hindi: 'पोंगल', Telugu: 'పొంగల్', Kannada: 'ಪೊಂಗಲ್', Marathi: 'पोंगल' },
  'Makar Sankranti': {
    Tamil: 'மகர சங்கராந்தி',
    Hindi: 'मकर संक्रांति',
    Telugu: 'సంక్రాంతి',
    Kannada: 'ಮಕರ ಸಂಕ್ರಾಂತಿ',
    Marathi: 'मकर संक्रांत',
  },
  Diwali: { Tamil: 'தீபாவளி', Hindi: 'दिवाली', Telugu: 'దీపావళి', Kannada: 'ದೀಪಾವಳಿ', Marathi: 'दिवाळी' },
};

function festivalIn(name: string, language: MerchantLanguage): string {
  return FESTIVAL_LOCAL[name]?.[language] ?? name;
}

export function buildFallbackAgentMessage(
  analysis: MerchantAnalysis,
  messageType: AgentMessageType,
  language: MerchantLanguage = analysis.merchant.language
): AgentMessageResult {
  const m = analysis.merchant;
  const offer = analysis.offer;
  const gap = analysis.gap;
  const amount = offer.eligible ? formatINR(offer.loanAmount) : formatINR(Math.max(10000, gap.gapAmount));
  const totalCost = offer.eligible ? formatINR(offer.totalCost) : formatINR(0);
  const apr = offer.eligible ? `${offer.apr}%` : '—';
  const pct = offer.eligible ? `${offer.dailyRepayPct}%` : '2%';
  const partner = 'Shakti Finance NBFC';
  const scheduledHour = getSafeScheduledHour(messageType);
  const channel = getChannel(messageType, m.hasSoundbox);
  const fest = festivalIn(gap.festivalName, language);

  let englishTranslation = '';
  let message = '';

  if (messageType === 'offer') {
    englishTranslation = `${m.ownerName}, ${gap.festivalName} sales are coming in ${gap.daysUntilGap} days. An offer of ${amount} is ready for your stock review from ${partner} (subject to partner approval). Repay ${pct} of daily Paytm QR sales. Total cost ${totalCost}, APR ${apr}. Please review the Key Fact Statement first.`;
    switch (language) {
      case 'Tamil':
        message = `${m.ownerName}, ${gap.daysUntilGap} நாட்களில் ${fest} விற்பனை வருகிறது. ${partner} வழங்கும் ${amount} கடன் விருப்பம் தயாராக உள்ளது (கடன் வழங்குநர் ஒப்புதலுக்கு உட்பட்டது). தினசரி QR விற்பனையில் ${pct} மட்டும் செலுத்துங்கள். மொத்த செலவு ${totalCost}, APR ${apr}. முதலில் முக்கிய விவர அறிக்கையைப் (KFS) பார்க்கவும்.`;
        break;
      case 'Hindi':
        message = `${m.ownerName} जी, ${gap.daysUntilGap} दिनों में ${fest} की बिक्री आ रही है। ${partner} से ${amount} का प्रस्ताव आपके स्टॉक के लिए तैयार है (पार्टनर की मंज़ूरी के अधीन)। रोज़ाना QR बिक्री का केवल ${pct} चुकाएं। कुल लागत ${totalCost}, APR ${apr}। कृपया पहले Key Fact Statement देखें।`;
        break;
      case 'Telugu':
        message = `${m.ownerName} గారు, ${gap.daysUntilGap} రోజుల్లో ${fest} అమ్మకాలు రానున్నాయి. ${partner} ద్వారా ${amount} రుణ ప్రతిపాదన సిద్ధంగా ఉంది (భాగస్వామి ఆమోదానికి లోబడి). రోజువారీ QR అమ్మకాలలో ${pct} మాత్రమే చెల్లించండి. మొత్తం ఖర్చు ${totalCost}, APR ${apr}. ముందుగా KFS చూడండి.`;
        break;
      case 'Kannada':
        message = `${m.ownerName} ಅವರೇ, ${gap.daysUntilGap} ದಿನಗಳಲ್ಲಿ ${fest} ಮಾರಾಟ ಬರುತ್ತಿದೆ. ${partner} ನಿಂದ ${amount} ಸಾಲದ ಪ್ರಸ್ತಾವ ಸಿದ್ಧವಾಗಿದೆ (ಪಾಲುದಾರರ ಅನುಮೋದನೆಗೆ ಒಳಪಟ್ಟಿದೆ). ದಿನನಿತ್ಯದ QR ಮಾರಾಟದ ${pct} ಮಾತ್ರ ಮರುಪಾವತಿಸಿ. ಒಟ್ಟು ವೆಚ್ಚ ${totalCost}, APR ${apr}. ಮೊದಲು KFS ಪರಿಶೀಲಿಸಿ.`;
        break;
      case 'Marathi':
        message = `${m.ownerName} जी, ${gap.daysUntilGap} दिवसांत ${fest}ची विक्री सुरू होत आहे. ${partner} कडून ${amount} चा प्रस्ताव तयार आहे (भागीदाराच्या मंजुरीस अधीन). दररोजच्या QR विक्रीतील फक्त ${pct} भरा. एकूण खर्च ${totalCost}, APR ${apr}. कृपया आधी KFS तपासा.`;
        break;
      default:
        message = englishTranslation;
    }
  } else if (messageType === 'reminder') {
    englishTranslation = `Good morning ${m.ownerName}. Today's gentle Paytm QR settlement repayment is ${pct} of daily sales towards your ${partner} loan. No fixed EMI pressure—it adjusts with your shop sales. Have a good business day.`;
    switch (language) {
      case 'Tamil':
        message = `காலை வணக்கம் ${m.ownerName}. இன்று உங்கள் ${partner} கடனுக்காக தினசரி Paytm QR விற்பனையில் ${pct} மட்டும் வசூலிக்கப்படும். நிலையான EMI அழுத்தம் இல்லை—விற்பனைக்கு ஏற்ப மாறும். நல்ல வணிக நாளாக அமையட்டும்.`;
        break;
      case 'Hindi':
        message = `सुप्रभात ${m.ownerName} जी। आज आपके ${partner} लोन के लिए दैनिक Paytm QR बिक्री का ${pct} ही समायोजित होगा। कोई तय EMI दबाव नहीं—यह आपकी बिक्री के अनुसार चलता है। शुभ व्यापार।`;
        break;
      case 'Telugu':
        message = `శుభోదయం ${m.ownerName} గారు. ఈరోజు మీ ${partner} రుణానికి రోజువారీ QR అమ్మకాలలో ${pct} మాత్రమే సర్దుబాటు అవుతుంది. స్థిర EMI ఒత్తిడి లేదు.`;
        break;
      case 'Kannada':
        message = `ಶುಭೋದಯ ${m.ownerName} ಅವರೇ. ಇಂದು ನಿಮ್ಮ ${partner} ಸಾಲಕ್ಕೆ ದಿನನಿತ್ಯದ QR ಮಾರಾಟದ ${pct} ಮಾತ್ರ ಹೊಂದಾಣಿಕೆಯಾಗುತ್ತದೆ. ಸ್ಥಿರ EMI ಒತ್ತಡವಿಲ್ಲ.`;
        break;
      case 'Marathi':
        message = `सुप्रभात ${m.ownerName} जी. आज तुमच्या ${partner} कर्जासाठी दररोजच्या QR विक्रीतील फक्त ${pct} वजा होईल. निश्चित EMI चा ताण नाही.`;
        break;
      default:
        message = englishTranslation;
    }
  } else if (messageType === 'slow-week') {
    englishTranslation = `${m.ownerName}, we noticed sales were slower over the last 3 days. To protect your cash flow, your daily repayment has automatically paused down to 2% until sales pick up again. No extra late fee is charged during this pause.`;
    switch (language) {
      case 'Tamil':
        message = `${m.ownerName}, கடந்த 3 நாட்களில் விற்பனை குறைவாக இருப்பதைக் கண்டோம். உங்கள் பணப்புழக்கத்தைப் பாதுகாக்க, விற்பனை சீராகும் வரை தினசரி திருப்பிச் செலுத்துதல் 2% ஆகக் குறைக்கப்பட்டுள்ளது. கூடுதல் அபராதம் இல்லை.`;
        break;
      case 'Hindi':
        message = `${m.ownerName} जी, पिछले 3 दिनों में बिक्री कम रही है। आपकी नकदी बचाने के लिए बिक्री सुधरने तक दैनिक कटौती अपने आप 2% कर दी गई है। इस दौरान कोई अतिरिक्त शुल्क नहीं है।`;
        break;
      case 'Telugu':
        message = `${m.ownerName} గారు, గత 3 రోజులుగా అమ్మకాలు తగ్గాయని గమనించాము. మీ నగదు సౌలభ్యం కోసం రోజువారీ చెల్లింపును 2% కు తగ్గించాము. అదనపు రుసుము లేదు.`;
        break;
      case 'Kannada':
        message = `${m.ownerName} ಅವರೇ, ಕಳೆದ 3 ದಿನಗಳಲ್ಲಿ ಮಾರಾಟ ಕಡಿಮೆಯಾಗಿರುವುದನ್ನು ಗಮನಿಸಿದ್ದೇವೆ. ಮಾರಾಟ ಸುಧಾರಿಸುವವರೆಗೆ ದಿನನಿತ್ಯದ ಕಡಿತವನ್ನು 2% ಕ್ಕೆ ಇಳಿಸಲಾಗಿದೆ. ಹೆಚ್ಚುವರಿ ಶುಲ್ಕವಿಲ್ಲ.`;
        break;
      case 'Marathi':
        message = `${m.ownerName} जी, मागील 3 दिवसांत विक्री कमी झाल्याचे दिसले. विक्री पूर्ववत होईपर्यंत दररोजची कपात आपोआप 2% केली आहे. अतिरिक्त शुल्क नाही.`;
        break;
      default:
        message = englishTranslation;
    }
  } else {
    englishTranslation = `Thank you ${m.ownerName}! You completed your ${partner} loan repayment smoothly with Paytm QR settlements. Your strong on-time track record strengthens future festive stock eligibility.`;
    switch (language) {
      case 'Tamil':
        message = `நன்றி ${m.ownerName}! உங்கள் ${partner} கடனை Paytm QR மூலம் சிறப்பாகக் கட்டி முடித்துவிட்டீர்கள். உங்கள் நல்ல திருப்பிச் செலுத்தும் வரலாறு எதிர்கால பண்டிகை சலுகைகளுக்கு உதவும்.`;
        break;
      case 'Hindi':
        message = `धन्यवाद ${m.ownerName} जी! आपने ${partner} का लोन Paytm QR के ज़रिए सफलतापूर्वक पूरा कर दिया। आपका समय पर भुगतान रिकॉर्ड भविष्य की पात्रता बढ़ाता है।`;
        break;
      case 'Telugu':
        message = `ధన్యవాదాలు ${m.ownerName} గారు! మీరు ${partner} రుణాన్ని Paytm QR ద్వారా విజయవంతంగా పూర్తి చేశారు.`;
        break;
      case 'Kannada':
        message = `ಧನ್ಯವಾದಗಳು ${m.ownerName} ಅವರೇ! ನೀವು ${partner} ಸಾಲವನ್ನು Paytm QR ಮೂಲಕ ಯಶಸ್ವಿಯಾಗಿ ಪೂರ್ಣಗೊಳಿಸಿದ್ದೀರಿ.`;
        break;
      case 'Marathi':
        message = `धन्यवाद ${m.ownerName} जी! तुम्ही ${partner} चे कर्ज Paytm QR द्वारे यशस्वीरित्या पूर्ण केले आहे.`;
        break;
      default:
        message = englishTranslation;
    }
  }

  const complianceCheck = runComplianceGuardrails(messageType, englishTranslation, message, scheduledHour);

  return {
    language,
    channel,
    message,
    englishTranslation,
    scheduledHour,
    complianceCheck,
    source: 'fallback',
  };
}

export function buildFallbackExplanation(analysis: MerchantAnalysis): DecisionExplanationResult {
  const { merchant, gap, risk, offer } = analysis;
  const topReason = risk.reasons[0]?.label || 'consistent Paytm QR settlements';
  const creditStatus = risk.isNewToCredit
    ? `Even without a bureau score (new-to-credit), Paytm QR history achieved a ${risk.score}/100 on-time score`
    : `Combining bureau score ${merchant.bureauScore} with Paytm QR history yielded a ${risk.score}/100 on-time score`;

  if (offer.eligible) {
    const sentences = [
      `Holt-Winters forecasting flags a ${gap.festivalName} working-capital gap of ${formatINR(gap.gapAmount)} in ${gap.daysUntilGap} days after deducting running costs from recent settlements.`,
      `${creditStatus}, driven primarily by ${topReason.replace(/\s*\([^)]*\)$/, '').toLowerCase()}.`,
      `The partner offer is sized at ${formatINR(offer.loanAmount)} over ${offer.tenureDays} days so daily deduction stays at ${offer.dailyRepayPct}% of QR sales (${offer.apr}% APR all-inclusive).`,
    ];
    return {
      sentences,
      summary: sentences.join(' '),
      source: 'fallback',
    };
  }

  const sentences = [
    offer.declineReasons[0] || `No immediate cash gap above ₹5,000 is forecast for ${gap.festivalName}.`,
    `${creditStatus}, with ${Math.round(risk.settlementRegularity * 100)}% active settlement regularity over 180 days.`,
    `Recommended next step: ${offer.improveTip}`,
  ];
  return {
    sentences,
    summary: sentences.join(' '),
    source: 'fallback',
  };
}

export function buildFallbackChatReply(analysis: MerchantAnalysis, question: string): MerchantChatReply {
  const q = question.toLowerCase();
  const { merchant, gap, risk, offer, repayment } = analysis;
  const groundedFacts: string[] = [
    `Avg daily QR sales: ${formatINR(risk.avgDailySales)}`,
    `Risk score: ${risk.score}/100 (${risk.isNewToCredit ? 'New to credit' : `Bureau ${merchant.bureauScore}`})`,
  ];

  if (q.includes('change') || q.includes('pause') || q.includes('slow') || q.includes('drop')) {
    if (repayment && repayment.daysPaused > 0) {
      groundedFacts.push(`Slow-week pause triggered on day ${repayment.firstPauseDay} (${repayment.daysPaused} days at 2%)`);
      return {
        answer: `If 2 of the last 3 days of Paytm QR sales run more than 30% below forecast, your daily deduction drops from ${offer.dailyRepayPct}% to 2% so cash stays in your shop, for up to ${offer.pauseCapDays} days per loan. In this simulation, the pause starts around day ${repayment.firstPauseDay} for ${repayment.daysPaused} days, extending tenure by ${repayment.extendedDays} days with no extra cost.`,
        groundedFacts,
        source: 'fallback',
      };
    }
    return {
      answer: `Your daily deduction moves with your QR settlements instead of a fixed amount. If 2 of the last 3 days run more than 30% below forecast, it drops to 2%, for up to ${offer.pauseCapDays} days per loan.`,
      groundedFacts,
      source: 'fallback',
    };
  }

  if (q.includes('prepay') || q.includes('close early') || q.includes('foreclose') || q.includes('cool')) {
    return {
      answer: `Yes, under RBI digital lending guidelines you can exit during the 3-day cooling-off period by returning principal with proportionate APR and zero penalty. After that, you can prepay any remaining balance directly to ${offer.partnerName}.`,
      groundedFacts: [...groundedFacts, 'Cooling-off period: 3 days', `Lender: ${offer.partnerName}`],
      source: 'fallback',
    };
  }

  if (q.includes('cost') || q.includes('apr') || q.includes('interest') || q.includes('fee')) {
    if (offer.eligible) {
      return {
        answer: `For your ${formatINR(offer.loanAmount)} offer over ${offer.tenureDays} days, interest is ${formatINR(offer.interestCost)} and the processing fee is ${formatINR(offer.processingFee)}. Your all-inclusive total cost is ${formatINR(offer.totalCost)}, which equals an annualized APR of ${offer.apr}%.`,
        groundedFacts: [...groundedFacts, `Total cost: ${formatINR(offer.totalCost)}`, `APR: ${offer.apr}%`],
        source: 'fallback',
      };
    }
    return {
      answer: `You currently do not have an active loan offer, so there are zero charges or interest accruing. ${offer.improveTip}`,
      groundedFacts,
      source: 'fallback',
    };
  }

  if (q.includes('gap') || q.includes('amount') || q.includes('why') || q.includes('limit')) {
    return {
      answer: `We forecast a ${gap.festivalName} stock need of ${formatINR(gap.stockNeed)} against ${formatINR(gap.availableCash)} net available cash, creating a gap of ${formatINR(gap.gapAmount)} in ${gap.daysUntilGap} days. ${offer.eligible ? `Applying the ${Math.round(offer.riskMultiplier * 100)}% risk factor and 90-day sales cap gives a ${formatINR(offer.loanAmount)} offer.` : offer.improveTip}`,
      groundedFacts: [...groundedFacts, `Gap: ${formatINR(gap.gapAmount)} in ${gap.daysUntilGap} days`],
      source: 'fallback',
    };
  }

  return {
    answer: `Based on ${merchant.shopName}'s Paytm QR profile (${formatINR(risk.avgDailySales)}/day avg across ${merchant.monthsOnPaytm} months), your on-time score is ${risk.score}/100. ${offer.eligible ? `Your ${formatINR(offer.loanAmount)} ${gap.festivalName} offer uses ${offer.dailyRepayPct}% daily QR repayment (${offer.apr}% APR, total cost ${formatINR(offer.totalCost)}).` : offer.improveTip}`,
    groundedFacts,
    source: 'fallback',
  };
}

async function fetchWithTimeout<T>(url: string, body: unknown, timeoutMs = GEMINI_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateAgentMessage(
  analysis: MerchantAnalysis,
  messageType: AgentMessageType,
  language: MerchantLanguage,
  options?: { disableApi?: boolean }
): Promise<AgentMessageResult> {
  if (options?.disableApi) {
    return buildFallbackAgentMessage(analysis, messageType, language);
  }

  try {
    const payload = {
      messageType,
      language,
      merchant: {
        shopName: analysis.merchant.shopName,
        ownerName: analysis.merchant.ownerName,
        city: analysis.merchant.city,
        hasSoundbox: analysis.merchant.hasSoundbox,
        monthsOnPaytm: analysis.merchant.monthsOnPaytm,
      },
      gap: {
        festivalName: analysis.gap.festivalName,
        gapAmount: analysis.gap.gapAmount,
        daysUntilGap: analysis.gap.daysUntilGap,
      },
      offer: {
        eligible: analysis.offer.eligible,
        loanAmount: analysis.offer.loanAmount,
        tenureDays: analysis.offer.tenureDays,
        dailyRepayPct: analysis.offer.dailyRepayPct,
        totalCost: analysis.offer.totalCost,
        apr: analysis.offer.apr,
        partnerName: 'Shakti Finance NBFC',
      },
    };

    const data = await fetchWithTimeout<{
      language: MerchantLanguage;
      channel: AgentMessageResult['channel'];
      message: string;
      englishTranslation: string;
      complianceCheck: AgentComplianceCheck;
    }>('/api/gemini/agent-message', payload);

    if (!data?.message || !data?.englishTranslation) {
      throw new Error('Invalid JSON response');
    }

    const scheduledHour = getSafeScheduledHour(messageType);
    const localGuard = runComplianceGuardrails(messageType, data.englishTranslation, data.message, scheduledHour);

    return {
      language: data.language || language,
      channel: data.channel || getChannel(messageType, analysis.merchant.hasSoundbox),
      message: data.message,
      englishTranslation: data.englishTranslation,
      scheduledHour,
      complianceCheck: {
        mentionsAPR: Boolean(data.complianceCheck?.mentionsAPR && localGuard.mentionsAPR),
        noThreats: Boolean(data.complianceCheck?.noThreats && localGuard.noThreats),
        withinCallHours: Boolean(data.complianceCheck?.withinCallHours && localGuard.withinCallHours),
      },
      source: 'live',
    };
  } catch {
    return buildFallbackAgentMessage(analysis, messageType, language);
  }
}

export async function explainMerchantDecision(
  analysis: MerchantAnalysis,
  options?: { disableApi?: boolean }
): Promise<DecisionExplanationResult> {
  if (options?.disableApi) {
    return buildFallbackExplanation(analysis);
  }

  try {
    const payload = {
      shopName: analysis.merchant.shopName,
      city: analysis.merchant.city,
      category: analysis.merchant.category,
      monthsOnPaytm: analysis.merchant.monthsOnPaytm,
      bureauScore: analysis.merchant.bureauScore,
      isNewToCredit: analysis.risk.isNewToCredit,
      score: analysis.risk.score,
      reasons: analysis.risk.reasons.map((r) => r.label),
      gapAmount: analysis.gap.gapAmount,
      daysUntilGap: analysis.gap.daysUntilGap,
      festivalName: analysis.gap.festivalName,
      offer: analysis.offer,
    };

    const data = await fetchWithTimeout<{ sentences: string[] }>('/api/gemini/explain-decision', payload);
    if (!Array.isArray(data?.sentences) || data.sentences.length === 0) {
      throw new Error('Invalid explanation');
    }
    const clean = data.sentences.slice(0, 3);
    return {
      sentences: clean,
      summary: clean.join(' '),
      source: 'live',
    };
  } catch {
    return buildFallbackExplanation(analysis);
  }
}

export async function askMerchantAgent(
  analysis: MerchantAnalysis,
  question: string,
  options?: { disableApi?: boolean }
): Promise<MerchantChatReply> {
  // 1. Treat the merchant's text as untrusted: clean it and cap its length
  question = sanitizeQuestion(question);
  // 2. Limit-change or instruction-override requests never reach Gemini
  const verdict = classifyQuestion(question);
  if (verdict !== 'ok') {
    return limitRequestReply(analysis, verdict);
  }
  if (options?.disableApi) {
    return buildFallbackChatReply(analysis, question);
  }

  try {
    const payload = {
      question,
      context: {
        shopName: analysis.merchant.shopName,
        ownerName: analysis.merchant.ownerName,
        city: analysis.merchant.city,
        language: analysis.merchant.language,
        monthsOnPaytm: analysis.merchant.monthsOnPaytm,
        avgDailySales: analysis.risk.avgDailySales,
        riskScore: analysis.risk.score,
        isNewToCredit: analysis.risk.isNewToCredit,
        bureauScore: analysis.merchant.bureauScore,
        gapAmount: analysis.gap.gapAmount,
        stockNeed: analysis.gap.stockNeed,
        availableCash: analysis.gap.availableCash,
        daysUntilGap: analysis.gap.daysUntilGap,
        festivalName: analysis.gap.festivalName,
        offer: analysis.offer,
        repayment: analysis.repayment
          ? {
              daysToClose: analysis.repayment.daysToClose,
              daysPaused: analysis.repayment.daysPaused,
              firstPauseDay: analysis.repayment.firstPauseDay,
              extendedDays: analysis.repayment.extendedDays,
            }
          : null,
      },
    };

    const data = await fetchWithTimeout<{ answer: string; groundedFacts: string[] }>(
      '/api/gemini/merchant-chat',
      payload
    );
    if (!data?.answer) {
      throw new Error('Empty chat answer');
    }
    // 3. Every figure in the answer must match the real offer; otherwise discard it
    const check = validateChatAnswer(data.answer, analysis);
    if (!check.ok) {
      const safe = buildFallbackChatReply(analysis, question);
      return {
        ...safe,
        groundedFacts: [...safe.groundedFacts, `AI answer discarded: ${check.problems.slice(0, 2).join('; ')}`],
        source: 'guarded',
      };
    }
    return {
      answer: data.answer,
      groundedFacts: Array.isArray(data.groundedFacts) ? data.groundedFacts : [],
      source: 'live',
    };
  } catch {
    return buildFallbackChatReply(analysis, question);
  }
}
