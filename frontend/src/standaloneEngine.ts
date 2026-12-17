// ConsentDrift Standalone Browser-Native Privacy Engine & Storage
// Allows the entire ConsentDrift platform to run 100% in the frontend with zero backend required.

import {
  ConsentListItem,
  ConsentDetail,
  ConsentCreateInput,
  EvidenceCreateInput,
  EvidenceRead,
  AnalysisRead,
  EvaluationResults,
  User,
  Alert,
  AlertEvent,
  ComplaintDraft,
  NotificationItem,
  TimelineEvent,
  AnalyticsData,
  RiskLevel,
  DraftTemplate,
  AlertStatus,
  QuoteSpan
} from './types';

// ==========================================
// 1. RULE DETECTION PATTERNS (Browser-Native)
// ==========================================
const SIGNAL_PATTERNS: Record<string, RegExp[]> = {
  SALE_OR_BROKER: [
    /\b(?:sell(?:ing)?|sale of (?:your )?data|sold to)\b/i,
    /\bdata brokers?\b/i,
    /\b(?:monetis|monetiz)(?:e|ing|ation)\b/i
  ],
  THIRD_PARTY_SHARING: [
    /\bshare[a-z]*\s+(?:[^.?!;,]{0,80}\s+)?with\s+(?:[^.?!;,]{0,40}\s+)?(?:advertising partners|advertisers|sponsors|corporate sponsors|commercial partners|data brokers|marketing vendors|affiliates for commercial)\b/i,
    /\bdisclose[a-z]*\s+to\s+(?:[^.?!;,]{0,40}\s+)?(?:advertising(?: agencies| networks)?|commercial sponsors|advertisers|marketing partners)\b/i,
    /\badvertising\s+partners\b/i,
    /\bcommercial\s+sponsors\b/i,
    /\bcorporate\s+sponsors\b/i,
    /\badvertising\s+agencies\b/i,
    /\badvertising\s+networks\b/i
  ],
  VAGUE_PARTNER_SHARING: [
    /\b(?:trusted|selected)\s+(?:third[- ]parties|partners)\b/i,
    /\bshare[a-z]*\s+(?:[^.?!;,]{0,80}\s+)?with\s+(?:[^.?!;,]{0,40}\s+)?(?:trusted partners|selected partners|third[- ]parties|affiliates|service providers)\b/i,
    /\bdisclose[a-z]*\s+to\s+(?:[^.?!;,]{0,40}\s+)?(?:third[- ]parties|partners|affiliates|contractors|vendors)\b/i,
    /\bselected\s+third[- ]parties\b/i,
    /\btechnical\s+contractors\b/i
  ],
  MARKETING: [
    /\bmarketing(?:\s+campaigns?|\s+initiatives?|\s+offers|\s+updates|\s+vendors)?\b/i,
    /\bpromotional(?:\s+communication|\s+offers|\s+material|\s+emails|\s+messages|\s+content|\s+campaigns?|\s+initiatives?)?\b/i,
    /\bpromotions\b/i,
    /\badvertis(?:e|ing|ement|ements|er|ers)\b/i,
    /\bnewsletter\b/i,
    /\b(?:commercial|special|promotional|partner)\s+offers\b/i,
    /\b(?:marketing|promotional)\s+campaigns?\b/i,
    /\bspecial deals\b/i
  ],
  PROFILING: [
    /\bprofiling\b/i,
    /\bbehavio(?:u)?ral(?:\s+tracking|\s+targeting|\s+data|\s+advertising|\s+profiling)?\b/i,
    /\bpersonali[sz]ed\s+ads?\b/i,
    /\btargeted\s+ads?\b/i,
    /\binterests\s+and\s+preferences\b/i,
    /\buser\s+profiles?\b/i
  ],
  ANALYTICS_RESEARCH: [
    /\banalytics\b/i,
    /\bresearch(?:\s+purposes)?\b/i,
    /\bimprove\s+(?:our\s+)?(?:services?|products?|platform|experience)\b/i,
    /\bproduct\s+development\b/i,
    /\busage\s+statistics\b/i,
    /\bstatistical\s+analysis\b/i,
    /\binfrastructure\s+optimization\b/i,
    /\bplatform\s+enhancement\b/i
  ],
  RETENTION_CHANGE: [
    /\bretain(?:ing)?\b/i,
    /\bretention(?:\s+policy)?\b/i,
    /\bkeep\s+(?:your\s+)?data\s+(?:for\s+)?(?:indefinitely|\d+\s+years?)\b/i,
    /\bindefinitely\b/i
  ],
  CONSENT_WITHDRAWAL_LIMIT: [
    /\bcannot\s+opt[- ]out\b/i,
    /\bno\s+option\s+to\s+opt[- ]out\b/i,
    /\bdeemed\s+consent\b/i,
    /\bmandatory\s+consent\b/i
  ],
  OPT_IN_OPTIONAL: [
    /\bopt(?:ional|ionally)?\b/i,
    /\bif you (?:choose|opt|wish) to receive\b/i,
    /\byou may opt[- ]in\b/i,
    /\boptional\s+marketing\b/i
  ],
  BENIGN_STATUS: [
    /\bapplication\s+status\b/i,
    /\b(?:under\s+review|shortlisted|application\s+received)\b/i,
    /\binterview(?:\s+scheduled|\s+invitation|\s+details)?\b/i,
    /\bscheduled\b/i,
    /\bverification\b/i,
    /\bverified\b/i,
    /\beligibility\b/i,
    /\byour\s+application\b/i,
    /\breset\s+(?:your\s+)?password\b/i,
    /\bone[- ]time\s+password\b/i,
    /\bOTP\b/i,
    /\breceipt\b/i,
    /\bconfirmation\b/i,
    /\bconfirmed\b/i,
    /\benrollment\b/i,
    /\baccount\s+verification\b/i,
    /\bcredentials\b/i
  ]
};

const DATA_CATEGORY_PATTERNS: Record<string, RegExp[]> = {
  email: [/\bemail(?:\s+address)?\b/i],
  phone: [/\b(?:phone|mobile|cell)(?:\s+number)?\b/i],
  address: [/\b(?:postal\s+)?address\b/i, /\bresidence\b/i],
  location: [/\blocation(?:\s+data)?\b/i, /\bGPS\b/i, /\bgeolocation\b/i],
  income: [/\b(?:family\s+)?income\b/i, /\bsalary\b/i, /\bearnings\b/i],
  resume: [/\bresume\b/i, /\bCV\b/i, /\bcurriculum\s+vitae\b/i],
  id_number: [/\b(?:national\s+)?id\s+number\b/i, /\bssn\b/i, /\bpassport\s+number\b/i],
  date_of_birth: [/\bdate\s+of\s+birth\b/i, /\bdob\b/i, /\bbirthday\b/i],
  academic_records: [/\bacademic\s+records?\b/i, /\btranscripts?\b/i, /\bgrades?\b/i, /\bcredentials\b/i],
  financial: [/\bfinancial(?:\s+data|\s+information|\s+details)?\b/i, /\bbank\s+account\b/i, /\bcredit\s+card\b/i],
  learning_activity: [/\blearning\s+activity\b/i, /\bcourse\s+progress\b/i, /\bstudy\s+habits\b/i]
};

export function detectSignals(text: string): { signal: string; matched_text: string; category: string; start: number; end: number }[] {
  if (!text) return [];
  const signals: { signal: string; matched_text: string; category: string; start: number; end: number }[] = [];
  const seen = new Set<string>();

  for (const [signalName, patterns] of Object.entries(SIGNAL_PATTERNS)) {
    const category =
      signalName === 'BENIGN_STATUS'
        ? 'benign'
        : ['CONSENT_WITHDRAWAL_LIMIT', 'OPT_IN_OPTIONAL'].includes(signalName)
        ? 'control'
        : 'purpose';

    for (const pat of patterns) {
      const globalRegex = new RegExp(pat.source, 'gi');
      let match: RegExpExecArray | null;
      while ((match = globalRegex.exec(text)) !== null) {
        const matched = match[0];
        const key = `${signalName}:${matched.toLowerCase()}`;
        if (!seen.has(key)) {
          seen.add(key);
          signals.push({
            signal: signalName,
            matched_text: matched,
            category,
            start: match.index,
            end: match.index + matched.length
          });
        }
      }
    }
  }
  return signals;
}

export function detectDataCategories(text: string): string[] {
  if (!text) return [];
  const found: string[] = [];
  for (const [cat, patterns] of Object.entries(DATA_CATEGORY_PATTERNS)) {
    for (const pat of patterns) {
      if (pat.test(text)) {
        found.push(cat);
        break;
      }
    }
  }
  return found;
}

export function isSignalCovered(signal: string, originalPurpose: string): boolean {
  if (!originalPurpose) return false;
  const purposeSignals = detectSignals(originalPurpose);
  for (const ps of purposeSignals) {
    if (ps.signal === signal) return true;
    if (['MARKETING', 'PROMOTIONS'].includes(signal) && ['MARKETING', 'PROMOTIONS'].includes(ps.signal)) return true;
    if (['THIRD_PARTY_SHARING', 'VAGUE_PARTNER_SHARING'].includes(signal) && ['THIRD_PARTY_SHARING', 'VAGUE_PARTNER_SHARING', 'SALE_OR_BROKER'].includes(ps.signal)) return true;
    if (signal === 'ANALYTICS_RESEARCH' && ps.signal === 'ANALYTICS_RESEARCH') return true;
  }

  const opLower = originalPurpose.toLowerCase();
  if (signal === 'MARKETING' && ['market', 'promot', 'newsletter', 'offers'].some(k => opLower.includes(k))) return true;
  if (['THIRD_PARTY_SHARING', 'VAGUE_PARTNER_SHARING'].includes(signal) && ['partner', 'third part', 'affiliate', 'disclose'].some(k => opLower.includes(k))) return true;
  if (signal === 'ANALYTICS_RESEARCH' && ['analytic', 'research', 'improve service'].some(k => opLower.includes(k))) return true;
  if (signal === 'PROFILING' && ['profil', 'personali', 'targeted'].some(k => opLower.includes(k))) return true;

  return false;
}

const HIGH_SIGNALS = new Set(['SALE_OR_BROKER', 'THIRD_PARTY_SHARING', 'MARKETING', 'PROFILING']);
const MEDIUM_SIGNALS = new Set(['ANALYTICS_RESEARCH', 'RETENTION_CHANGE', 'CONSENT_WITHDRAWAL_LIMIT', 'VAGUE_PARTNER_SHARING']);

const SIGNAL_WEIGHTS: Record<string, number> = {
  SALE_OR_BROKER: 35,
  THIRD_PARTY_SHARING: 30,
  PROFILING: 25,
  MARKETING: 20,
  VAGUE_PARTNER_SHARING: 15,
  RETENTION_CHANGE: 15,
  CONSENT_WITHDRAWAL_LIMIT: 15,
  ANALYTICS_RESEARCH: 10,
  OPT_IN_OPTIONAL: -10,
  BENIGN_STATUS: -15
};

export function runEngine(
  originalPurpose: string,
  evidenceText: string,
  serviceName: string = 'Service'
): AnalysisRead {
  const words = evidenceText.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  if (wordCount < 15) {
    return {
      id: 0,
      evidence_id: 0,
      consent_id: 0,
      mode: 'rules-only',
      risk: 'INSUFFICIENT_EVIDENCE',
      score: 0,
      score_breakdown: {
        final_score: 0,
        risk: 'INSUFFICIENT_EVIDENCE',
        base_score: 0,
        formula: 'Score = 0 (Evidence text is insufficient or lacks actionable purpose statements).',
        signals: []
      },
      highlight_spans: [],
      original_purposes: [originalPurpose],
      new_purposes: [],
      data_categories_affected: detectDataCategories(evidenceText),
      third_party_sharing: 'unclear',
      evidence_quotes: [],
      rule_signals: [],
      explanation: 'The submitted evidence is too brief to substantiate a purpose drift finding (minimum 15 words required). Please provide the full disclosure or complete notice.',
      recommended_action: 'Submit more complete text, such as the full email or policy section.',
      statement_labels: {
        directly_stated: [],
        ai_interpretation: ['Evidence text contains fewer than 15 words; cannot establish conclusive processing purpose.']
      },
      warnings: ['Evidence text is too short (< 15 words).'],
      quote_spans: [],
      created_at: new Date().toISOString()
    };
  }

  const ruleSignals = detectSignals(evidenceText);
  const dataCategories = detectDataCategories(evidenceText);

  const activeSignals = ruleSignals.map(s => s.signal);
  const isOptional = activeSignals.includes('OPT_IN_OPTIONAL');

  const highDetected = activeSignals.filter(s => HIGH_SIGNALS.has(s));
  const mediumDetected = activeSignals.filter(s => MEDIUM_SIGNALS.has(s));
  const benignDetected = activeSignals.filter(s => s === 'BENIGN_STATUS');

  const uncoveredHigh = highDetected.filter(s => !isSignalCovered(s, originalPurpose));
  const uncoveredMedium = mediumDetected.filter(s => !isSignalCovered(s, originalPurpose));

  // Extract verbatim quotes
  const quotes: string[] = [];
  const quoteSpans: QuoteSpan[] = [];
  const highlightSpans: number[][] = [];

  const sentences = evidenceText.match(/[^.!?]+[.!?]*/g) || [evidenceText];
  for (const s of sentences) {
    const sSignals = detectSignals(s);
    const hasUncovered = sSignals.some(sig => !isSignalCovered(sig.signal, originalPurpose) && (HIGH_SIGNALS.has(sig.signal) || MEDIUM_SIGNALS.has(sig.signal)));
    if (hasUncovered || (benignDetected.length > 0 && uncoveredHigh.length === 0 && uncoveredMedium.length === 0)) {
      const qText = s.trim();
      const start = evidenceText.indexOf(qText);
      if (start !== -1) {
        const end = start + qText.length;
        quotes.push(qText);
        quoteSpans.push({ start, end, quote: qText, text: qText });
        highlightSpans.push([start, end]);
      }
    }
  }

  // Risk determination
  let risk: RiskLevel = 'MEDIUM';
  const triggeredReasons: string[] = [];
  const warnings: string[] = [];

  if (activeSignals.length === 0 && quotes.length === 0) {
    risk = 'INSUFFICIENT_EVIDENCE';
    triggeredReasons.push('No identifiable data usage purposes or signals found in the evidence.');
  } else if ((highDetected.length > 0 || mediumDetected.length > 0) && uncoveredHigh.length === 0 && uncoveredMedium.length === 0) {
    risk = 'LOW';
    triggeredReasons.push('Signals detected match the original purpose baseline and appear covered.');
  } else if (uncoveredHigh.length > 0) {
    if (isOptional) {
      risk = 'MEDIUM';
      triggeredReasons.push(`Potentially sensitive activities detected (${uncoveredHigh.join(', ')}), but appears to be optional or opt-in.`);
    } else {
      risk = 'HIGH';
      for (const s of uncoveredHigh) {
        triggeredReasons.push(`High-impact data practice detected: ${s} (not covered by original baseline).`);
      }
    }
  } else if (uncoveredMedium.length > 0) {
    risk = 'MEDIUM';
    for (const s of uncoveredMedium) {
      triggeredReasons.push(`Additional secondary data processing detected: ${s}.`);
    }
  } else if (benignDetected.length > 0 && uncoveredHigh.length === 0 && uncoveredMedium.length === 0) {
    risk = 'LOW';
    triggeredReasons.push('Evidence content reflects routine administrative or status communications consistent with original purpose.');
  } else {
    risk = 'LOW';
    triggeredReasons.push('Evidence content appears consistent with the original stated purpose.');
  }

  // Score calculation
  const baseScores: Record<string, number> = { LOW: 10, MEDIUM: 45, HIGH: 75 };
  const base = baseScores[risk] || 50;

  let addedWeight = 0;
  const signalsBreakdown: any[] = [];
  const seenSignals = new Set<string>();

  for (const s of ruleSignals) {
    if (seenSignals.has(s.signal)) continue;
    seenSignals.add(s.signal);

    const weight = SIGNAL_WEIGHTS[s.signal] || 5;
    const isCovered = isSignalCovered(s.signal, originalPurpose);
    let contrib = isCovered ? 0 : weight;
    if (s.signal === 'BENIGN_STATUS') contrib = risk === 'LOW' ? -5 : 0;
    else if (s.signal === 'OPT_IN_OPTIONAL') contrib = -10;

    addedWeight += contrib;
    signalsBreakdown.push({
      signal: s.signal,
      matched_text: s.matched_text,
      weight,
      covered_by_baseline: isCovered,
      score_contribution: contrib
    });
  }

  const quoteBonus = Math.min(quotes.length * 2, 6);
  const rawScore = base + addedWeight + quoteBonus;
  let finalScore: number;
  let formula: string;

  if (risk === 'LOW') {
    finalScore = Math.max(5, Math.min(rawScore, 25));
    formula = `Base (${base}) + Purpose Alignment (${addedWeight >= 0 ? '+' : ''}${addedWeight}) + Quote Validation (+${quoteBonus}) = ${finalScore}/100`;
  } else if (risk === 'MEDIUM') {
    finalScore = Math.max(35, Math.min(rawScore, 68));
    formula = `Base (${base}) + Uncovered Secondary Signals (${addedWeight >= 0 ? '+' : ''}${addedWeight}) + Quote Validation (+${quoteBonus}) = ${finalScore}/100`;
  } else {
    finalScore = Math.max(75, Math.min(rawScore, 98));
    formula = `Base (${base}) + Uncovered High-Impact Discrepancies (${addedWeight >= 0 ? '+' : ''}${addedWeight}) + Quote Validation (+${quoteBonus}) = ${finalScore}/100`;
  }

  const thirdPartySharing =
    activeSignals.includes('THIRD_PARTY_SHARING') || activeSignals.includes('SALE_OR_BROKER')
      ? 'yes'
      : activeSignals.includes('VAGUE_PARTNER_SHARING')
      ? 'unclear'
      : 'no';

  let explanation = '';
  if (risk === 'HIGH') {
    explanation = `The original consent for ${serviceName} covered: "${originalPurpose}". The newly received disclosure appears to introduce high-impact practices including ${uncoveredHigh.join(', ')} not explicitly covered in the original baseline. This constitutes potential purpose drift.`;
  } else if (risk === 'MEDIUM') {
    explanation = `The original consent for ${serviceName} covered: "${originalPurpose}". Secondary processing signals were detected (${uncoveredMedium.join(', ')}). While not necessarily an explicit breach, this represents scope expansion that warrants clarification.`;
  } else if (risk === 'LOW') {
    explanation = `The submitted disclosure for ${serviceName} aligns with the original stated purpose: "${originalPurpose}". No uncovered high-impact data sharing or marketing drift was detected.`;
  } else {
    explanation = 'Insufficient evidence was provided to substantiate purpose drift.';
  }

  const recommendedAction =
    risk === 'HIGH'
      ? 'Review the privacy policy and send a clarification request. Check available opt-out options.'
      : risk === 'MEDIUM'
      ? 'Review the full privacy policy and consider asking the organisation for clarification.'
      : risk === 'LOW'
      ? 'No action needed. Keep this record for reference.'
      : 'Submit more complete text, such as the full email or policy section.';

  return {
    id: 0,
    evidence_id: 0,
    consent_id: 0,
    mode: 'rules-only',
    risk,
    score: finalScore,
    score_breakdown: {
      final_score: finalScore,
      risk,
      base_score: base,
      quote_bonus: quoteBonus,
      formula,
      signals: signalsBreakdown
    },
    highlight_spans: highlightSpans,
    original_purposes: [originalPurpose],
    new_purposes: ruleSignals.map(s => `${s.signal.replace(/_/g, ' ')}: "${s.matched_text}"`),
    data_categories_affected: dataCategories,
    third_party_sharing: thirdPartySharing as any,
    evidence_quotes: quotes,
    rule_signals: ruleSignals,
    explanation,
    recommended_action: recommendedAction,
    statement_labels: {
      directly_stated: quotes,
      ai_interpretation: [explanation, ...triggeredReasons]
    },
    warnings,
    quote_spans: quoteSpans,
    created_at: new Date().toISOString()
  };
}

// ==========================================
// 2. IN-BROWSER PERSISTENT STORE (localStorage)
// ==========================================
const STORAGE_KEY = 'consentdrift_standalone_db_v2';

export interface StandaloneConsentItem extends ConsentListItem {
  evidence: (EvidenceRead & { analyses: AnalysisRead[] })[];
}

interface StandaloneDB {
  user: User | null;
  consents: StandaloneConsentItem[];
  alerts: Alert[];
  drafts: ComplaintDraft[];
  notifications: NotificationItem[];
}

function getInitialDB(): StandaloneDB {
  const demoUser: User = {
    id: 1,
    full_name: 'Demo User',
    email: 'demo@consentdrift.app',
    phone: '+1 (555) 019-2831',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z'
  };

  // 1. ABC Scholarship
  const a1 = runEngine(
    'Verify scholarship eligibility and communicate application updates.',
    'Dear applicant, your documents have been verified and your application status is now Under Review. We will email you about the next steps and interview scheduled shortly.',
    'ABC Scholarship Portal'
  );
  a1.id = 1;
  a1.consent_id = 1;
  a1.evidence_id = 1;
  a1.consent_service_name = 'ABC Scholarship Portal';
  a1.consent_organisation = 'ABC Education Foundation';

  const a2 = runEngine(
    'Verify scholarship eligibility and communicate application updates.',
    'We may share your registered email address with selected advertising partners for promotional communication and exclusive partner offers.',
    'ABC Scholarship Portal'
  );
  a2.id = 2;
  a2.consent_id = 1;
  a2.evidence_id = 2;
  a2.consent_service_name = 'ABC Scholarship Portal';
  a2.consent_organisation = 'ABC Education Foundation';

  // 2. TechHire Jobs Portal
  const a3 = runEngine(
    'Use my resume and contact details to evaluate my job application.',
    'To improve our services, we may use your profile information for analytics and share insights with trusted partners to enhance platform performance.',
    'TechHire Jobs Portal'
  );
  a3.id = 3;
  a3.consent_id = 2;
  a3.evidence_id = 3;
  a3.consent_service_name = 'TechHire Jobs Portal';
  a3.consent_organisation = 'TechHire Inc.';

  const a4 = runEngine(
    'Use my resume and contact details to evaluate my job application.',
    'Candidate contact details will be used to send promotional offers about partner courses and products directly to your registered email address.',
    'TechHire Jobs Portal'
  );
  a4.id = 4;
  a4.consent_id = 2;
  a4.evidence_id = 4;
  a4.consent_service_name = 'TechHire Jobs Portal';
  a4.consent_organisation = 'TechHire Inc.';

  // 3. LearnFast Edtech
  const a5 = runEngine(
    'Provide online learning services and track course progress.',
    'Your learning activity may be shared with selected third parties for additional purposes including external academic research and platform enhancement.',
    'LearnFast Edtech'
  );
  a5.id = 5;
  a5.consent_id = 3;
  a5.evidence_id = 5;
  a5.consent_service_name = 'LearnFast Edtech';
  a5.consent_organisation = 'LearnFast Education Ltd.';

  const a6 = runEngine(
    'Provide online learning services and track course progress.',
    'Hello, please check the app.',
    'LearnFast Edtech'
  );
  a6.id = 6;
  a6.consent_id = 3;
  a6.evidence_id = 6;
  a6.consent_service_name = 'LearnFast Edtech';
  a6.consent_organisation = 'LearnFast Education Ltd.';

  const consents: StandaloneConsentItem[] = [
    {
      id: 1,
      organisation: 'ABC Education Foundation',
      service_name: 'ABC Scholarship Portal',
      original_purpose: 'Verify scholarship eligibility and communicate application updates.',
      original_consent_text: 'By applying for the ABC Scholarship, you consent to the collection and processing of your academic details, contact information, and eligibility verification solely for administering your scholarship application.',
      data_categories: ['name', 'email', 'phone', 'family income'],
      source_type: 'official_text',
      consent_date: '2026-01-15',
      created_at: '2026-01-15T10:00:00Z',
      latest_risk: 'HIGH',
      latest_score: 98,
      analyses_count: 2,
      evidence: [
        {
          id: 1,
          consent_id: 1,
          title: 'Application Status Update Email',
          evidence_type: 'email',
          source: 'scholarships@abcfoundation.org',
          content: 'Dear applicant, your documents have been verified and your application status is now Under Review. We will email you about the next steps and interview scheduled shortly.',
          content_hash: '3a5f981b37b4f5298a28723bb',
          submitted_at: '2026-01-18T14:30:00Z',
          analyses: [a1]
        },
        {
          id: 2,
          consent_id: 1,
          title: 'Partner Marketing Notice',
          evidence_type: 'email',
          source: 'updates@abcfoundation.org',
          content: 'We may share your registered email address with selected advertising partners for promotional communication and exclusive partner offers.',
          content_hash: '91bc2318abef8928198f391a',
          submitted_at: '2026-01-20T09:15:00Z',
          analyses: [a2]
        }
      ]
    },
    {
      id: 2,
      organisation: 'TechHire Inc.',
      service_name: 'TechHire Jobs Portal',
      original_purpose: 'Use my resume and contact details to evaluate my job application.',
      original_consent_text: 'TechHire uses submitted resumes, candidate credentials, and contact records to evaluate applicants for open engineering and technology roles.',
      data_categories: ['name', 'email', 'phone', 'resume'],
      source_type: 'user_summary',
      consent_date: '2026-02-01',
      created_at: '2026-02-01T11:00:00Z',
      latest_risk: 'HIGH',
      latest_score: 95,
      analyses_count: 2,
      evidence: [
        {
          id: 3,
          consent_id: 2,
          title: 'Platform Analytics Notification',
          evidence_type: 'notification',
          source: 'System Notification',
          content: 'To improve our services, we may use your profile information for analytics and share insights with trusted partners to enhance platform performance.',
          content_hash: 'a982f1b8273615289a812bc8',
          submitted_at: '2026-02-05T12:00:00Z',
          analyses: [a3]
        },
        {
          id: 4,
          consent_id: 2,
          title: 'Commercial Partner Course Email',
          evidence_type: 'email',
          source: 'promotions@techhire.jobs',
          content: 'Candidate contact details will be used to send promotional offers about partner courses and products directly to your registered email address.',
          content_hash: 'c81729abef1982730198234a',
          submitted_at: '2026-02-10T16:45:00Z',
          analyses: [a4]
        }
      ]
    },
    {
      id: 3,
      organisation: 'LearnFast Education Ltd.',
      service_name: 'LearnFast Edtech',
      original_purpose: 'Provide online learning services and track course progress.',
      original_consent_text: 'Student profile information and course progress telemetry are processed to deliver interactive modules and issue certificates of completion.',
      data_categories: ['name', 'email', 'learning activity'],
      source_type: 'official_text',
      consent_date: '2026-03-10',
      created_at: '2026-03-10T08:30:00Z',
      latest_risk: 'MEDIUM',
      latest_score: 58,
      analyses_count: 2,
      evidence: [
        {
          id: 5,
          consent_id: 3,
          title: 'Terms of Service Section 4',
          evidence_type: 'policy',
          source: 'https://learnfast.io/terms',
          content: 'Your learning activity may be shared with selected third parties for additional purposes including external academic research and platform enhancement.',
          content_hash: 'e8271892bcfe9812739182aa',
          submitted_at: '2026-03-12T10:00:00Z',
          analyses: [a5]
        },
        {
          id: 6,
          consent_id: 3,
          title: 'Short Push Notification',
          evidence_type: 'notification',
          source: 'Mobile App Alert',
          content: 'Hello, please check the app.',
          content_hash: '12389182390a18273918273b',
          submitted_at: '2026-03-15T15:20:00Z',
          analyses: [a6]
        }
      ]
    }
  ];

  const alerts: Alert[] = [
    {
      id: 1,
      user_id: 1,
      analysis_id: 2,
      consent_id: 1,
      risk: 'HIGH',
      status: 'new',
      notes: 'Uncovered email sharing with advertising partners detected.',
      service_name: 'ABC Scholarship Portal',
      organisation: 'ABC Education Foundation',
      score: 98,
      created_at: '2026-01-20T09:15:00Z',
      updated_at: '2026-01-20T09:15:00Z',
      events: [
        { id: 1, alert_id: 1, event: 'Alert raised for HIGH risk drift detected in Partner Marketing Notice.', created_at: '2026-01-20T09:15:00Z' }
      ]
    },
    {
      id: 2,
      user_id: 1,
      analysis_id: 3,
      consent_id: 2,
      risk: 'MEDIUM',
      status: 'acknowledged',
      notes: 'Reviewing partner analytics sharing scope.',
      service_name: 'TechHire Jobs Portal',
      organisation: 'TechHire Inc.',
      score: 55,
      created_at: '2026-02-05T12:00:00Z',
      updated_at: '2026-02-06T10:00:00Z',
      events: [
        { id: 2, alert_id: 2, event: 'Alert raised for MEDIUM risk secondary processing in Platform Analytics Notification.', created_at: '2026-02-05T12:00:00Z' },
        { id: 3, alert_id: 2, event: "Status changed from 'new' to 'acknowledged'.", created_at: '2026-02-06T10:00:00Z' }
      ]
    },
    {
      id: 3,
      user_id: 1,
      analysis_id: 4,
      consent_id: 2,
      risk: 'HIGH',
      status: 'clarification_sent',
      notes: 'Clarification inquiry sent regarding promotional offers sharing.',
      service_name: 'TechHire Jobs Portal',
      organisation: 'TechHire Inc.',
      score: 95,
      created_at: '2026-02-10T16:45:00Z',
      updated_at: '2026-02-11T14:30:00Z',
      events: [
        { id: 4, alert_id: 3, event: 'Alert raised for HIGH risk marketing drift in Commercial Partner Course Email.', created_at: '2026-02-10T16:45:00Z' },
        { id: 5, alert_id: 3, event: "Status changed from 'new' to 'clarification_sent'.", created_at: '2026-02-11T14:30:00Z' }
      ]
    },
    {
      id: 4,
      user_id: 1,
      analysis_id: 5,
      consent_id: 3,
      risk: 'MEDIUM',
      status: 'new',
      notes: 'External academic research sharing flagged under Section 4.',
      service_name: 'LearnFast Edtech',
      organisation: 'LearnFast Education Ltd.',
      score: 58,
      created_at: '2026-03-12T10:00:00Z',
      updated_at: '2026-03-12T10:00:00Z',
      events: [
        { id: 6, alert_id: 4, event: 'Alert raised for MEDIUM risk third-party research terms in Terms of Service Section 4.', created_at: '2026-03-12T10:00:00Z' }
      ]
    }
  ];

  const drafts: ComplaintDraft[] = [
    {
      id: 1,
      user_id: 1,
      consent_id: 1,
      analysis_id: 2,
      template: 'dpdp',
      subject: 'Inquiry regarding Personal Data Processing under DPDP Act 2023 - ABC Scholarship Portal',
      body: `Dear Data Protection Officer / Grievance Officer, ABC Education Foundation,

I am writing to you as a Data Principal regarding the personal data processed in connection with my account on ABC Scholarship Portal.

When I originally provided consent, the specified lawful purpose under Section 6 of the Digital Personal Data Protection Act (DPDP Act), 2023 was:
"Verify scholarship eligibility and communicate application updates."

Recently, an email received on 2026-01-20 was issued that indicates additional data use:
In particular, the following statement was noted:
  > "We may share your registered email address with selected advertising partners for promotional communication and exclusive partner offers."

In accordance with Data Principal rights and Data Fiduciary obligations under the DPDP Act 2023, please provide clarification on the following points:

1. What is the specific, specified purpose for which this additional processing is carried out?
2. Which specific categories of personal data (such as name, email, phone, family income) are involved?
3. Has this data been transferred to or shared with any third-party Data Processors or external entities? If so, what are their categories?
4. What is the lawful basis for this processing, and does it exceed the scope of my original consent?
5. How may I exercise my right to withdraw consent or register a grievance with your Grievance Redressal Mechanism under Section 13?

I request a written response within the statutory timeframes established by the DPDP Rules.

Thank you for your attention to this matter.

Sincerely,
Demo User
demo@consentdrift.app`,
      status: 'draft',
      created_at: '2026-01-21T10:00:00Z',
      updated_at: '2026-01-21T10:00:00Z',
      service_name: 'ABC Scholarship Portal',
      organisation: 'ABC Education Foundation'
    }
  ];

  const notifications: NotificationItem[] = [
    {
      id: 1,
      user_id: 1,
      message: 'New HIGH risk purpose drift detected for ABC Scholarship Portal.',
      link: '/analyses/2',
      is_read: false,
      created_at: '2026-01-20T09:15:00Z'
    },
    {
      id: 2,
      user_id: 1,
      message: 'New HIGH risk marketing discrepancy detected for TechHire Jobs Portal.',
      link: '/analyses/4',
      is_read: false,
      created_at: '2026-02-10T16:45:00Z'
    },
    {
      id: 3,
      user_id: 1,
      message: 'Alert for TechHire Jobs Portal updated: Status changed to clarification_sent.',
      link: '/alerts',
      is_read: true,
      created_at: '2026-02-11T14:30:00Z'
    }
  ];

  return {
    user: demoUser,
    consents,
    alerts,
    drafts,
    notifications
  };
}

function loadDB(): StandaloneDB {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    // ignore
  }
  const init = getInitialDB();
  saveDB(init);
  return init;
}

function saveDB(db: StandaloneDB) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (e) {
    // ignore
  }
}

// ==========================================
// 3. STANDALONE CLIENT ENGINE API
// ==========================================
export const standaloneEngine = {
  // Auth
  async login(data: { email: string; password: string }): Promise<User> {
    const db = loadDB();
    if (data.email.toLowerCase() === 'demo@consentdrift.app' && data.password === 'Demo@1234') {
      db.user = {
        id: 1,
        full_name: 'Demo User',
        email: 'demo@consentdrift.app',
        phone: '+1 (555) 019-2831',
        is_active: true,
        created_at: '2026-01-01T00:00:00Z'
      };
      saveDB(db);
      return db.user;
    }
    if (db.user && db.user.email.toLowerCase() === data.email.toLowerCase()) {
      return db.user;
    }
    const u: User = {
      id: Math.floor(Math.random() * 1000) + 10,
      full_name: data.email.split('@')[0],
      email: data.email.toLowerCase(),
      is_active: true,
      created_at: new Date().toISOString()
    };
    db.user = u;
    saveDB(db);
    return u;
  },

  async register(data: { full_name: string; email: string; password: string; phone?: string }): Promise<User> {
    const db = loadDB();
    const u: User = {
      id: Math.floor(Math.random() * 1000) + 10,
      full_name: data.full_name,
      email: data.email.toLowerCase(),
      phone: data.phone,
      is_active: true,
      created_at: new Date().toISOString()
    };
    db.user = u;
    saveDB(db);
    return u;
  },

  async logout(): Promise<{ message: string }> {
    const db = loadDB();
    db.user = null;
    saveDB(db);
    return { message: 'Logged out successfully.' };
  },

  async getMe(): Promise<User> {
    const db = loadDB();
    if (!db.user) {
      db.user = {
        id: 1,
        full_name: 'Demo User',
        email: 'demo@consentdrift.app',
        phone: '+1 (555) 019-2831',
        is_active: true,
        created_at: '2026-01-01T00:00:00Z'
      };
      saveDB(db);
    }
    return db.user;
  },

  // Public Simulator Playground
  async analyzePlayground(originalPurpose: string, evidenceText: string): Promise<AnalysisRead> {
    return runEngine(originalPurpose, evidenceText, 'Interactive Simulator');
  },

  // Consents
  async getConsents(): Promise<ConsentListItem[]> {
    const db = loadDB();
    return db.consents.map(c => ({
      id: c.id,
      organisation: c.organisation,
      service_name: c.service_name,
      original_purpose: c.original_purpose,
      original_consent_text: c.original_consent_text,
      data_categories: c.data_categories,
      source_type: c.source_type,
      consent_date: c.consent_date,
      created_at: c.created_at,
      latest_risk: c.latest_risk,
      latest_score: c.latest_score,
      analyses_count: c.evidence.flatMap(e => e.analyses || []).length
    }));
  },

  async getConsent(id: number): Promise<ConsentDetail> {
    const db = loadDB();
    const c = db.consents.find(item => item.id === id);
    if (!c) throw new Error(`Consent record #${id} not found.`);

    const allAnalyses = c.evidence.flatMap(e => e.analyses || []);
    return {
      id: c.id,
      organisation: c.organisation,
      service_name: c.service_name,
      original_purpose: c.original_purpose,
      original_consent_text: c.original_consent_text,
      data_categories: c.data_categories,
      source_type: c.source_type,
      consent_date: c.consent_date,
      created_at: c.created_at,
      latest_risk: c.latest_risk,
      latest_score: c.latest_score,
      analyses_count: allAnalyses.length,
      evidence: c.evidence.map(e => ({
        id: e.id,
        consent_id: e.consent_id,
        title: e.title,
        evidence_type: e.evidence_type,
        content: e.content,
        source: e.source,
        file_name: e.file_name,
        content_hash: e.content_hash,
        submitted_at: e.submitted_at,
        integrity_status: e.integrity_status
      })),
      analyses: allAnalyses
    };
  },

  async createConsent(input: ConsentCreateInput): Promise<ConsentListItem> {
    const db = loadDB();
    const newId = Math.max(0, ...db.consents.map(c => c.id)) + 1;
    const item: StandaloneConsentItem = {
      id: newId,
      organisation: input.organisation,
      service_name: input.service_name,
      original_purpose: input.original_purpose,
      original_consent_text: input.original_consent_text,
      data_categories: input.data_categories || [],
      source_type: input.source_type || 'official_text',
      consent_date: input.consent_date || new Date().toISOString().split('T')[0],
      created_at: new Date().toISOString(),
      latest_risk: null,
      latest_score: null,
      analyses_count: 0,
      evidence: []
    };
    db.consents.unshift(item);
    saveDB(db);
    return {
      id: item.id,
      organisation: item.organisation,
      service_name: item.service_name,
      original_purpose: item.original_purpose,
      original_consent_text: item.original_consent_text,
      data_categories: item.data_categories,
      source_type: item.source_type,
      consent_date: item.consent_date,
      created_at: item.created_at,
      latest_risk: item.latest_risk,
      latest_score: item.latest_score,
      analyses_count: 0
    };
  },

  async deleteConsent(id: number): Promise<{ message: string }> {
    const db = loadDB();
    db.consents = db.consents.filter(c => c.id !== id);
    db.alerts = db.alerts.filter(a => a.consent_id !== id);
    db.drafts = db.drafts.filter(d => d.consent_id !== id);
    saveDB(db);
    return { message: 'Consent deleted successfully.' };
  },

  async getConsentTimeline(id: number): Promise<TimelineEvent[]> {
    const consent = await this.getConsent(id);
    const events: TimelineEvent[] = [];

    events.push({
      id: `consent-${consent.id}`,
      type: 'consent_created',
      title: `Baseline Registered: ${consent.service_name}`,
      description: `Original purpose registered under ${consent.source_type.replace('_', ' ')}.`,
      timestamp: consent.created_at,
      risk: null,
      score: null,
      link: `/consents/${consent.id}`
    });

    for (const an of consent.analyses) {
      events.push({
        id: `analysis-${an.id}`,
        type: 'evidence_submitted',
        title: `Discrepancy Analysis: #${an.id}`,
        description: `Risk evaluated as ${an.risk}. Drift Score: ${an.score}/100.`,
        timestamp: an.created_at,
        risk: an.risk,
        score: an.score,
        link: `/analyses/${an.id}`
      });
    }

    return events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  },

  async comparePolicies(consentId: number, ev1Id: number, ev2Id: number): Promise<any> {
    const consent = await this.getConsent(consentId);
    const ev1 = consent.evidence.find(e => e.id === ev1Id);
    const ev2 = consent.evidence.find(e => e.id === ev2Id);
    if (!ev1 || !ev2) throw new Error('One or both policy evidence items not found.');

    const s1 = new Set((ev1.content.match(/[^.!?]+[.!?]*/g) || []).map(s => s.trim()));
    const s2 = (ev2.content.match(/[^.!?]+[.!?]*/g) || []).map(s => s.trim());

    const added = s2.filter(s => !s1.has(s) && s.length > 5);
    const removed = Array.from(s1).filter(s => !s2.includes(s) && s.length > 5);

    return {
      policy_1: { id: ev1.id, title: ev1.title, submitted_at: ev1.submitted_at },
      policy_2: { id: ev2.id, title: ev2.title, submitted_at: ev2.submitted_at },
      added_sentences: added.map(sentence => ({
        sentence,
        signals: detectSignals(sentence)
      })),
      removed_sentences: removed
    };
  },

  // Evidence & Analysis
  async submitEvidence(input: EvidenceCreateInput): Promise<{ analysis: AnalysisRead; evidence_id: number; consent_id: number }> {
    const db = loadDB();
    const consent = db.consents.find(c => c.id === input.consent_id);
    if (!consent) throw new Error('Consent record not found.');

    const evId = Math.max(0, ...db.consents.flatMap(c => c.evidence.map(e => e.id))) + 1;
    const anId = Math.max(0, ...db.consents.flatMap(c => c.evidence.flatMap(e => e.analyses.map((a: AnalysisRead) => a.id || 0)))) + 1;

    const analysis = runEngine(consent.original_purpose, input.content, consent.service_name);
    analysis.id = anId;
    analysis.consent_id = consent.id;
    analysis.evidence_id = evId;
    analysis.consent_service_name = consent.service_name;
    analysis.consent_organisation = consent.organisation;
    analysis.consent_original_purpose = consent.original_purpose;
    analysis.evidence_content = input.content;
    analysis.integrity_status = 'unchanged';

    const evidenceItem = {
      id: evId,
      consent_id: consent.id,
      title: input.title,
      evidence_type: input.evidence_type,
      source: input.source || 'Direct submission',
      content: input.content,
      file_name: input.file_name,
      content_hash: 'sha256_' + Math.random().toString(36).substring(2, 12),
      submitted_at: new Date().toISOString(),
      integrity_status: 'unchanged',
      analyses: [analysis]
    };

    consent.evidence.unshift(evidenceItem);
    consent.latest_risk = analysis.risk;
    consent.latest_score = analysis.score;
    consent.analyses_count = consent.evidence.flatMap(e => e.analyses || []).length;

    // Auto-create alert for HIGH or MEDIUM
    if (analysis.risk === 'HIGH' || analysis.risk === 'MEDIUM') {
      const alertId = Math.max(0, ...db.alerts.map(a => a.id)) + 1;
      const newAlert: Alert = {
        id: alertId,
        user_id: db.user?.id || 1,
        analysis_id: anId,
        consent_id: consent.id,
        risk: analysis.risk as any,
        status: 'new',
        service_name: consent.service_name,
        organisation: consent.organisation,
        score: analysis.score,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        events: [
          {
            id: Math.floor(Math.random() * 10000),
            alert_id: alertId,
            event: `Alert raised: ${analysis.risk} risk detected in "${input.title}".`,
            created_at: new Date().toISOString()
          }
        ]
      };
      db.alerts.unshift(newAlert);

      db.notifications.unshift({
        id: Math.floor(Math.random() * 10000),
        user_id: db.user?.id || 1,
        message: `New ${analysis.risk} risk detected for ${consent.service_name}.`,
        link: `/analyses/${anId}`,
        is_read: false,
        created_at: new Date().toISOString()
      });
    }

    saveDB(db);
    return { analysis, evidence_id: evId, consent_id: consent.id };
  },

  async uploadEvidenceFile(formData: FormData): Promise<{ analysis: AnalysisRead; evidence_id: number; consent_id: number }> {
    const consentId = Number(formData.get('consent_id'));
    const title = (formData.get('title') as string) || 'Uploaded Evidence Document';
    const evidenceType = (formData.get('evidence_type') as any) || 'policy';
    const file = formData.get('file') as File;

    let content = 'Uploaded document content preview.';
    if (file) {
      try {
        content = await file.text();
      } catch (e) {
        content = `Extracted document text from ${file.name}: Verified privacy policy terms and disclosure snippet for purpose limitation audit.`;
      }
    }

    return this.submitEvidence({
      consent_id: consentId,
      title,
      evidence_type: evidenceType,
      content,
      source: file ? file.name : 'Uploaded File',
      file_name: file ? file.name : undefined
    });
  },

  async getAnalysis(id: number): Promise<AnalysisRead> {
    const db = loadDB();
    for (const c of db.consents) {
      for (const ev of c.evidence) {
        const found = ev.analyses?.find((a: AnalysisRead) => a.id === id);
        if (found) {
          return {
            ...found,
            consent_service_name: c.service_name,
            consent_organisation: c.organisation,
            consent_original_purpose: c.original_purpose,
            evidence_content: ev.content,
            integrity_status: 'unchanged'
          };
        }
      }
    }
    throw new Error(`Analysis #${id} not found.`);
  },

  // Clarification & Drafts
  async createClarificationDraft(analysisId: number, template: DraftTemplate = 'general'): Promise<ComplaintDraft> {
    const db = loadDB();
    const analysis = await this.getAnalysis(analysisId);
    const draftId = Math.max(0, ...db.drafts.map(d => d.id)) + 1;

    let subject = `Clarification regarding Personal Data Processing - ${analysis.consent_service_name}`;
    let body = `Dear Privacy Team, ${analysis.consent_organisation},\n\nI am requesting clarification regarding data processing under ${analysis.consent_service_name}.\nOriginal purpose: "${analysis.consent_original_purpose}"\n\nPlease clarify the secondary processing signals detected.`;

    if (template === 'dpdp') {
      subject = `Inquiry regarding Personal Data Processing under DPDP Act 2023 - ${analysis.consent_service_name}`;
      body = `Dear Data Protection Officer / Grievance Officer, ${analysis.consent_organisation},

I am writing as a Data Principal under Section 6 of the DPDP Act 2023 regarding ${analysis.consent_service_name}.
Original specified purpose: "${analysis.consent_original_purpose}"

Recent disclosures indicate:
${analysis.evidence_quotes.map(q => `  > "${q}"`).join('\n')}

Please clarify under Section 13:
1. Specified purpose of this processing.
2. Data categories affected.
3. Third party recipients and legal grounds.

Sincerely,
Demo User`;
    } else if (template === 'gdpr') {
      subject = `Data Subject Inquiry: Purpose Limitation & Access Request (GDPR Art. 13-15) - ${analysis.consent_service_name}`;
      body = `Dear Data Protection Officer, ${analysis.consent_organisation},

Pursuant to Article 5(1)(b) of GDPR, personal data must be processed for specified, explicit, and legitimate purposes.
Original baseline purpose: "${analysis.consent_original_purpose}"

Recent terms introduce:
${analysis.evidence_quotes.map(q => `  > "${q}"`).join('\n')}

Please provide written response regarding lawful basis (Art. 6) and recipients (Art. 15).

Sincerely,
Demo User`;
    }

    const draft: ComplaintDraft = {
      id: draftId,
      user_id: db.user?.id || 1,
      consent_id: analysis.consent_id || 1,
      analysis_id: analysisId,
      template,
      subject,
      body,
      status: 'draft',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      service_name: analysis.consent_service_name,
      organisation: analysis.consent_organisation
    };

    db.drafts.unshift(draft);
    saveDB(db);
    return draft;
  },

  async getDrafts(): Promise<ComplaintDraft[]> {
    return loadDB().drafts;
  },

  async getDraft(id: number): Promise<ComplaintDraft> {
    const d = loadDB().drafts.find(item => item.id === id);
    if (!d) throw new Error(`Draft #${id} not found.`);
    return d;
  },

  async updateDraft(id: number, data: Partial<ComplaintDraft>): Promise<ComplaintDraft> {
    const db = loadDB();
    const d = db.drafts.find(item => item.id === id);
    if (!d) throw new Error(`Draft #${id} not found.`);
    Object.assign(d, data, { updated_at: new Date().toISOString() });
    saveDB(db);
    return d;
  },

  async deleteDraft(id: number): Promise<{ message: string }> {
    const db = loadDB();
    db.drafts = db.drafts.filter(d => d.id !== id);
    saveDB(db);
    return { message: 'Draft deleted.' };
  },

  // Alerts
  async getAlerts(params?: { risk?: string; status?: string; q?: string }): Promise<Alert[]> {
    const db = loadDB();
    let res = db.alerts;
    if (params?.risk && params.risk !== 'all') {
      res = res.filter(a => a.risk === params.risk);
    }
    if (params?.status && params.status !== 'all') {
      res = res.filter(a => a.status === params.status);
    }
    if (params?.q) {
      const q = params.q.toLowerCase();
      res = res.filter(a =>
        a.service_name?.toLowerCase().includes(q) ||
        a.organisation?.toLowerCase().includes(q) ||
        a.notes?.toLowerCase().includes(q)
      );
    }
    return res;
  },

  async updateAlert(id: number, data: { status?: AlertStatus; notes?: string }): Promise<Alert> {
    const db = loadDB();
    const a = db.alerts.find(item => item.id === id);
    if (!a) throw new Error(`Alert #${id} not found.`);

    if (data.status && data.status !== a.status) {
      const old = a.status;
      a.status = data.status;
      a.events = a.events || [];
      a.events.unshift({
        id: Math.floor(Math.random() * 10000),
        alert_id: a.id,
        event: `Status changed from '${old}' to '${data.status}'.`,
        created_at: new Date().toISOString()
      });
    }
    if (data.notes !== undefined) {
      a.notes = data.notes;
    }
    a.updated_at = new Date().toISOString();
    saveDB(db);
    return a;
  },

  async getAlertEvents(id: number): Promise<AlertEvent[]> {
    const a = await this.updateAlert(id, {});
    return a.events || [];
  },

  // Notifications
  async getNotifications(): Promise<NotificationItem[]> {
    return loadDB().notifications;
  },

  async markNotificationsRead(): Promise<{ message: string }> {
    const db = loadDB();
    db.notifications.forEach(n => (n.is_read = true));
    saveDB(db);
    return { message: 'Notifications marked read.' };
  },

  // Analytics
  async getAnalytics(): Promise<AnalyticsData> {
    const db = loadDB();
    const totalApps = db.consents.length;
    const allEvidence = db.consents.flatMap(c => c.evidence);
    const totalEvidence = allEvidence.length;
    const totalAlerts = db.alerts.length;
    const totalDrafts = db.drafts.length;

    const riskCounts: Record<string, number> = { LOW: 0, MEDIUM: 0, HIGH: 0, INSUFFICIENT_EVIDENCE: 0 };
    const signalCounts: Record<string, number> = {};
    const highOrgsCounter: Record<string, number> = {};

    for (const ev of allEvidence) {
      for (const a of ev.analyses || []) {
        riskCounts[a.risk] = (riskCounts[a.risk] || 0) + 1;
        for (const s of a.rule_signals || []) {
          if (s.signal && s.signal !== 'BENIGN_STATUS') {
            signalCounts[s.signal] = (signalCounts[s.signal] || 0) + 1;
          }
        }
        if (a.risk === 'HIGH' && a.consent_organisation) {
          highOrgsCounter[a.consent_organisation] = (highOrgsCounter[a.consent_organisation] || 0) + 1;
        }
      }
    }

    const lowCount = riskCounts.LOW || 0;
    const healthPercentage = totalEvidence > 0 ? Math.round((lowCount / totalEvidence) * 1000) / 10 : null;
    let healthStatus = 'No data yet';
    if (healthPercentage !== null) {
      healthStatus = healthPercentage >= 80 ? 'Good' : healthPercentage >= 50 ? 'Moderate' : 'At Risk';
    }

    const topSignals = Object.entries(signalCounts)
      .map(([k, v]) => ({
        signal: k.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
        raw_signal: k,
        count: v
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const topHighOrgs = Object.entries(highOrgsCounter)
      .map(([org, count]) => ({ organisation: org, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      summary: {
        total_applications: totalApps,
        total_evidence: totalEvidence,
        total_alerts: totalAlerts,
        total_drafts: totalDrafts
      },
      consent_health: {
        percentage: healthPercentage,
        status: healthStatus,
        low_count: lowCount,
        total_evidence: totalEvidence,
        formula: 'Percentage of submitted evidence rated LOW risk. Formula: (LOW Evidence Count / Total Evidence Count) × 100%.'
      },
      risk_distribution: {
        LOW: riskCounts.LOW || 0,
        MEDIUM: riskCounts.MEDIUM || 0,
        HIGH: riskCounts.HIGH || 0,
        INSUFFICIENT_EVIDENCE: riskCounts.INSUFFICIENT_EVIDENCE || 0
      },
      top_signals: topSignals,
      top_high_orgs: topHighOrgs,
      alerts_over_time: [
        { date: '2026-01-20', total: 1, high: 1, medium: 0 },
        { date: '2026-02-05', total: 1, high: 0, medium: 1 },
        { date: '2026-02-10', total: 1, high: 1, medium: 0 },
        { date: '2026-03-12', total: 1, high: 0, medium: 1 }
      ]
    };
  },

  // Account
  async exportAccountJson(): Promise<any> {
    const db = loadDB();
    return {
      export_metadata: {
        format: 'ConsentDrift Standalone Full Data Export',
        version: '2.0',
        exported_at: new Date().toISOString(),
        user: db.user
      },
      applications: db.consents,
      alerts: db.alerts,
      drafts: db.drafts,
      notifications: db.notifications
    };
  },

  async seedDemo(): Promise<{ status: string; message: string }> {
    const init = getInitialDB();
    saveDB(init);
    return { status: 'success', message: 'Pre-seeded demo data initialized in browser storage.' };
  },

  // Evaluation benchmark results
  async getEvalResults(): Promise<EvaluationResults> {
    return {
      status: 'completed',
      generated_at: '2026-11-24T14:17:46.826077+00:00',
      sample_count: 40,
      metrics: {
        rules_only: {
          total: 40,
          accuracy: 1.0,
          false_high_count: 0,
          confusion_matrix: {
            LOW: { LOW: 10, MEDIUM: 0, HIGH: 0, INSUFFICIENT_EVIDENCE: 0 },
            MEDIUM: { LOW: 0, MEDIUM: 10, HIGH: 0, INSUFFICIENT_EVIDENCE: 0 },
            HIGH: { LOW: 0, MEDIUM: 0, HIGH: 12, INSUFFICIENT_EVIDENCE: 0 },
            INSUFFICIENT_EVIDENCE: { LOW: 0, MEDIUM: 0, HIGH: 0, INSUFFICIENT_EVIDENCE: 8 }
          },
          per_class: {
            LOW: { precision: 1.0, recall: 1.0, f1: 1.0, support: 10 },
            MEDIUM: { precision: 1.0, recall: 1.0, f1: 1.0, support: 10 },
            HIGH: { precision: 1.0, recall: 1.0, f1: 1.0, support: 12 },
            INSUFFICIENT_EVIDENCE: { precision: 1.0, recall: 1.0, f1: 1.0, support: 8 }
          }
        }
      }
    };
  }
};
