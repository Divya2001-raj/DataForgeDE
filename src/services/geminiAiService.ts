import {
  DailyPulseItem,
  Question,
} from '../types/platform';
import { blobToBase64 } from '../utils/liveAudio';
import {
  isValidOpenAiKey,
  loadOpenAiApiKey,
  loadProviderSettings,
} from '../utils/storage';

export interface ClientProviderConfig {
  provider: 'gemini' | 'openai' | 'anthropic' | 'openrouter';
  apiKey?: string;
  model?: string;
}

export interface CopilotRequestParams {
  messages: Array<{ role: string; content: string }>;
  context?: {
    view?: string;
    questionTitle?: string;
    questionPrompt?: string;
    trackName?: string;
    concept?: string;
    tableSchemas?: string;
    codeBuffer?: string;
    diagramSummary?: string;
  };
  mode?: string;
  providerConfig?: ClientProviderConfig;
}

export interface MockScorecardPayload {
  score: number;
  verdict: 'Strong Hire' | 'Hire' | 'Lean Hire' | 'No Hire';
  summary: string;
  technicalStrengths: string[];
  growthAreas: string[];
  rubricScores: {
    gca: number;
    rrk: number;
    leadership: number;
    googleyness: number;
  };
}

export interface MockInterviewTurnParams {
  mockTitle: string;
  roundType: string;
  roundNumber?: number;
  interviewerName?: string;
  interviewerRole?: string;
  questionPrompt: string;
  expectedSignals: string[];
  followUps?: string[];
  clarifyingNotes?: string;
  targetLevel?: 'L3/L4' | 'L5';
  sev1Incident?: string;
  transcript: Array<{ speaker: 'interviewer' | 'candidate'; text: string }>;
  candidateCodeOrNotes?: string;
  finishInterview?: boolean;
  providerConfig?: ClientProviderConfig;
}

function loadSavedGeminiKey(): string | undefined {
  try {
    const savedSettings = loadProviderSettings();
    if (savedSettings.provider === 'gemini' && savedSettings.customApiKey.trim().length >= 12) {
      return savedSettings.customApiKey.trim();
    }
    const rawKey = (localStorage.getItem('gemini_api_key') || '').trim();
    return rawKey.length >= 12 ? rawKey : undefined;
  } catch {
    return undefined;
  }
}

function resolveEffectiveProviderConfig(override?: ClientProviderConfig): ClientProviderConfig {
  if (override) {
    if (override.provider === 'gemini' && !override.apiKey) {
      return {
        provider: 'gemini',
        model: override.model || 'gemini-2.5-flash',
        apiKey: loadSavedGeminiKey(),
      };
    }
    return override;
  }

  const stored = loadProviderSettings();
  if (stored.provider === 'openai') {
    const openAiKey = (stored.customApiKey || loadOpenAiApiKey()).trim();
    if (isValidOpenAiKey(openAiKey)) {
      return {
        provider: 'openai',
        apiKey: openAiKey,
        model: stored.customModel || 'gpt-4o',
      };
    }
  }

  if (stored.provider === 'anthropic' || stored.provider === 'openrouter') {
    if (stored.customApiKey.trim().length >= 8) {
      return {
        provider: stored.provider,
        apiKey: stored.customApiKey.trim(),
        model: stored.customModel,
      };
    }
  }

  return {
    provider: 'gemini',
    model: 'gemini-2.5-flash',
    apiKey: loadSavedGeminiKey(),
  };
}

async function postAiJson<T>(url: string, payload?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload !== undefined ? JSON.stringify(payload) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  const rawText = await res.text();

  if (!contentType.includes('application/json')) {
    throw new Error(
      res.ok
        ? 'Unexpected response format from AI endpoint.'
        : `AI endpoint returned HTTP ${res.status}.`
    );
  }

  let data: T & { error?: string };
  try {
    data = JSON.parse(rawText || '{}') as T & { error?: string };
  } catch {
    throw new Error('Malformed JSON response from AI endpoint.');
  }

  if (!res.ok) {
    throw new Error(data.error || `AI endpoint returned HTTP ${res.status}.`);
  }

  return data;
}

function buildCopilotSystemInstruction(context?: CopilotRequestParams['context']): string {
  return `You are the Study AI Copilot inside DataForge DE, a Staff Data Engineering Mentor specializing in Tier-1 interviews (Google Cloud Consulting, Meta, Amazon, Uber, Snowflake, Databricks).
Be crisp, structured, technically rigorous, and directly reference the user's active problem, schema, or code context.
Use clean Markdown headings, bullet points, ASCII architecture/table diagrams when helpful, and exact Big-O / distributed compute complexity (shuffle, skew, partition pruning, slot usage).
Never invent fake results. If debugging user code/SQL, pinpoint the exact bug line and show the corrected snippet.

ACTIVE WORKSPACE CONTEXT:
- Active View: ${context?.view || 'Hub'}
- Track: ${context?.trackName || 'General Data Engineering'}
- Active Concept: ${context?.concept || 'None selected'}
- Question Title: ${context?.questionTitle || 'None active'}
- Problem Statement: ${context?.questionPrompt || 'N/A'}
- Table Schemas / Constraints: ${context?.tableSchemas || 'N/A'}
- User Code / SQL Buffer:
\`\`\`
${context?.codeBuffer || '// Empty'}
\`\`\`
- Architecture / Schema Diagram State: ${context?.diagramSummary || 'N/A'}`;
}

export async function sendCopilotChat(params: CopilotRequestParams): Promise<{
  reply: string;
  modelUsed: string;
  retried?: boolean;
  fallbackFrom?: string;
}> {
  const effectiveConfig = resolveEffectiveProviderConfig(params.providerConfig);

  if (effectiveConfig.provider === 'openai') {
    const apiKey = (effectiveConfig.apiKey || loadOpenAiApiKey()).trim();
    if (isValidOpenAiKey(apiKey)) {
      const model = effectiveConfig.model?.trim() || 'gpt-4o';
      const systemInstruction = buildCopilotSystemInstruction(params.context);
      const chatMessages = params.messages.slice(-10).map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      }));

      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'system', content: systemInstruction }, ...chatMessages],
        }),
      });

      const rawText = await res.text();
      let parsed: {
        choices?: Array<{ message?: { content?: string } }>;
        error?: { message?: string; code?: string };
      } = {};
      try {
        parsed = JSON.parse(rawText || '{}') as typeof parsed;
      } catch {
        // ignore non-JSON body
      }

      if (!res.ok) {
        if (res.status === 401) {
          throw new Error('OpenAI API key was rejected (401). Open ⚙️ Provider to update your sk-... key.');
        }
        if (res.status === 429) {
          throw new Error(
            parsed.error?.message
              ? `OpenAI API error (429): ${parsed.error.message}`
              : 'OpenAI rate limit or quota exceeded (429). Check billing or switch back to Gemini.'
          );
        }
        throw new Error(
          parsed.error?.message
            ? `OpenAI API error (${res.status}): ${parsed.error.message}`
            : `OpenAI API request failed (HTTP ${res.status}).`
        );
      }

      const reply = parsed.choices?.[0]?.message?.content?.trim() || 'No response received from OpenAI.';
      return { reply, modelUsed: model };
    }
  }

  return postAiJson('/api/ai/copilot', {
    ...params,
    providerConfig: {
      ...effectiveConfig,
      model: effectiveConfig.model || 'gemini-2.5-flash',
    },
  });
}

export async function generateDailyPulse(): Promise<
  DailyPulseItem & { modelUsed: string; retried: boolean; fallbackFrom?: string }
> {
  return postAiJson('/api/ai/daily-pulse');
}

export async function generateDsaProblem(params: {
  targetPattern?: string;
  difficulty?: string;
  topicHint?: string;
}): Promise<{
  question: Question;
  modelUsed: string;
  retried: boolean;
  fallbackFrom?: string;
}> {
  return postAiJson('/api/ai/generate-dsa-problem', params);
}

export async function reviewArchitecture(params: {
  questionTitle: string;
  scenario: string;
  task: string;
  constraints: string[];
  nodes: Array<{ id: string; label: string; category: string; subtitle?: string }>;
  edges: Array<{ from: string; to: string; label?: string }>;
  tradeOffMatrix?: Array<{ decision: string; alternative: string; rationale: string }>;
}): Promise<{
  score: number;
  verdict: string;
  strengths: string[];
  gaps: string[];
  scaleAnalysis: string;
  followUpProbe: string;
  modelUsed: string;
  retried: boolean;
  fallbackFrom?: string;
}> {
  return postAiJson('/api/ai/review-architecture', params);
}

export async function reviewSchema(params: {
  questionTitle: string;
  businessContext: string;
  requirements: string[];
  tables: Array<{
    name: string;
    tableType: string;
    columns: Array<{ name: string; dataType: string; keyType?: string }>;
  }>;
  relationships: Array<{ fromTable: string; toTable: string; cardinality: string }>;
  ddl: string;
}): Promise<{
  score: number;
  verdict: string;
  grainCheck: string;
  strengths: string[];
  improvements: string[];
  followUpProbe: string;
  modelUsed: string;
  retried: boolean;
  fallbackFrom?: string;
}> {
  return postAiJson('/api/ai/review-schema', params);
}

const SIGNAL_STOP_WORDS = new Set([
  'with',
  'from',
  'that',
  'this',
  'over',
  'into',
  'under',
  'between',
  'against',
  'plus',
  'clean',
  'explicit',
  'structured',
  'approach',
  'design',
  'handling',
  'layer',
  'using',
]);

function extractKeywords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9_+/\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !SIGNAL_STOP_WORDS.has(w));
}

function analyzeCandidateSignals(params: MockInterviewTurnParams) {
  const candidateTurns = params.transcript.filter((t) => t.speaker === 'candidate');
  const combinedCandidateText = [
    params.clarifyingNotes || '',
    params.candidateCodeOrNotes || '',
    ...candidateTurns.map((t) => t.text),
  ]
    .join(' ')
    .toLowerCase();

  const matchedSignals: string[] = [];
  const uncoveredSignals: string[] = [];

  for (const signal of params.expectedSignals || []) {
    const tokens = extractKeywords(signal);
    const hits = tokens.filter((tok) => combinedCandidateText.includes(tok));
    const threshold = tokens.length <= 2 ? 1 : Math.max(1, Math.ceil(tokens.length * 0.35));
    if (hits.length >= threshold) {
      matchedSignals.push(signal);
    } else {
      uncoveredSignals.push(signal);
    }
  }

  return { candidateTurns, combinedCandidateText, matchedSignals, uncoveredSignals };
}

function getRoundClarifyingAnswer(roundType: string): string {
  switch (roundType) {
    case 'OA / GHA':
      return "Yeah, totally fair questions! Let's assume roughly two to ten million events a day, late arrivals up to five or fifteen minutes, and definitely some hot keys on top metro stores.";
    case 'Phone Screen':
      return 'Good call checking those upfront. Aim for under five-minute freshness on about ten terabytes a day, and we want zero-downtime shadow parity before cutting over.';
    case 'Python & DSA':
      return 'Totally fair to pin down bounds first. Let K go up to ten thousand sorted partition streams, break timestamp ties by partition ID, and keep memory strictly bounded at O of K.';
    case 'SQL & Modeling':
      return 'Nice catch checking the grain right away. Keep one row per deduplicated event in the fact table, store raw numerators and denominators for Looker, and model slowly changing attributes with half-open intervals.';
    case 'Geospatial & System Design':
      return 'Great capacity check. Plan for around a hundred thousand to five hundred thousand events a second at peak, sub-five-second freshness, and spatial salting so one busy neighborhood does not hotspot.';
    case 'GenAI & RAG':
      return 'Glad you asked about security boundaries first. Enforce tenant and IAM permissions before vector retrieval, ground metrics in BigQuery, and gate launches with automated faithfulness checks.';
    default:
      return 'Great discovery questions. We want to balance fast exec visibility against cloud cost and reliability, with clear SLAs and simple Day-2 ownership.';
  }
}

function getPersonaOpeningAck(interviewerName?: string): string {
  const lower = (interviewerName || '').toLowerCase();
  if (lower.includes('ananya')) return 'Nice, I like where your head is at.';
  if (lower.includes('priya')) return 'Oh nice, that makes a ton of sense.';
  if (lower.includes('elena')) return 'Right, that is super clean and practical.';
  if (lower.includes('claire')) return 'Got it, that keeps both grain and cost tidy.';
  if (lower.includes('hannah')) return 'Yeah, thinking about that scale angle early really helps.';
  if (lower.includes('rachel')) return 'Love that—super grounded way to look at it.';
  return 'Yeah, that makes total sense.';
}

function detectCodeArtifactNote(roundType: string, buffer: string): string | null {
  const clean = buffer.trim();
  const isDefaultSkeleton =
    !clean ||
    clean.includes('# TODO: Implement O(N)') ||
    (clean.includes('-- Write your SQL query from scratch below') &&
      clean.includes('LIMIT 5;') &&
      clean.split('\n').length <= 6);

  if (isDefaultSkeleton) {
    return null;
  }

  const lower = clean.toLowerCase();
  if (roundType === 'SQL & Modeling' || roundType === 'OA / GHA') {
    if (lower.includes('qualify') || lower.includes('row_number')) {
      return 'Nice, using window deduplication right there keeps the query super clean.';
    }
    if (lower.includes('partition') || lower.includes('cluster') || lower.includes('materialized')) {
      return 'Good call adding partitioning and clustering right into the SQL.';
    }
  }
  if (roundType === 'Python & DSA') {
    if (lower.includes('heapq') || lower.includes('heappush')) {
      return 'Nice, reaching for a min-heap handles memory cleanly.';
    }
    if (lower.includes('yield')) {
      return 'Streaming with a generator keeps memory bounded at O of K, which is great.';
    }
  }
  if (clean.length >= 60) {
    return 'I took a look at what you sketched in the shared pad, and it flows nicely.';
  }
  return null;
}

export function buildDeterministicMockTurnReply(params: MockInterviewTurnParams): string {
  const { candidateTurns, uncoveredSignals, matchedSignals } = analyzeCandidateSignals(params);
  const lastTurn = candidateTurns[candidateTurns.length - 1]?.text || '';
  const isClarifyingGateTurn = lastTurn.startsWith('[GCA Clarifying Questions]');
  const followUps = params.followUps || [];
  const interviewerTurnCount = params.transcript.filter((t) => t.speaker === 'interviewer').length;

  if (isClarifyingGateTurn) {
    const clarAns = getRoundClarifyingAnswer(params.roundType);
    const firstFocus = uncoveredSignals[0] || params.expectedSignals[0] || 'your end-to-end approach';
    return `${clarAns} Go ahead and start walking me through your plan in the shared pad whenever you're ready, especially around ${firstFocus}.`;
  }

  if (params.sev1Incident) {
    const lowerTurn = lastTurn.toLowerCase();
    const mentionsTriage = ['lag', 'watermark', 'slot', 'dlq', 'rollback', 'quarantine', 'blast', 'reservation', 'throttle', 'backfill'].some((k) =>
      lowerTurn.includes(k)
    );
    if (!mentionsTriage) {
      return 'Quick pause on features—we actually have a live Sev-1 alert firing right now. What are you checking first in the next fifteen minutes to contain the blast radius and stop bad data from spreading?';
    }
    return 'Solid triage instinct on isolating the blast radius first. Once the pipeline settles down, what guardrail would you put in place so this cannot silently happen again?';
  }

  const artifactNote = detectCodeArtifactNote(params.roundType, params.candidateCodeOrNotes || '');
  const ackPrefix = artifactNote
    ? artifactNote
    : matchedSignals.length > 0
    ? `${getPersonaOpeningAck(params.interviewerName)} You nailed the ${matchedSignals[matchedSignals.length - 1]} piece.`
    : getPersonaOpeningAck(params.interviewerName);

  const padMissingNotice =
    !artifactNote && params.roundType !== 'Googleyness' && params.roundType !== 'Phone Screen' && candidateTurns.length <= 2
      ? ' Feel free to jot a rough sketch or snippet into the shared pad as we talk.'
      : '';

  const followUpIdx = Math.max(0, interviewerTurnCount - 2);
  if (followUps.length > 0 && followUpIdx < followUps.length) {
    return `${ackPrefix}${padMissingNotice} Quick follow-up though: ${followUps[followUpIdx]}`;
  }

  if (uncoveredSignals.length > 0) {
    return `${ackPrefix}${padMissingNotice} Now what happens if one retail store or partition suddenly sends ten times normal traffic—how would you handle ${uncoveredSignals[0]}?`;
  }

  return `${ackPrefix} Everything in your main path hangs together nicely—if this ran in production at 3 a.m., what failure mode or cost spike would you watch closest?`;
}

export function buildDeterministicMockScorecard(params: MockInterviewTurnParams): MockScorecardPayload {
  const { candidateTurns, combinedCandidateText, matchedSignals, uncoveredSignals } =
    analyzeCandidateSignals(params);

  const clarifyClean = (params.clarifyingNotes || '').trim();
  const askedCustomClarifying =
    clarifyClean.length > 30 &&
    !clarifyClean.startsWith('Clarifying Qs: Checking scale SLA, out-of-order late arrival bounds');
  const clarifyingKeywordHits = ['sla', 'scale', 'latency', 'qps', 'skew', 'grain', 'late', 'watermark', 'acl', 'budget', 'partition'].filter(
    (k) => clarifyClean.toLowerCase().includes(k)
  ).length;

  const codeBuffer = (params.candidateCodeOrNotes || '').trim();
  const isStarterOnly =
    !codeBuffer ||
    codeBuffer.includes('# TODO: Implement O(N)') ||
    (codeBuffer.includes('-- Write your SQL query from scratch below') &&
      codeBuffer.includes('LIMIT 5;') &&
      codeBuffer.split('\n').length <= 6);
  const substantiveBufferChars = isStarterOnly ? 0 : Math.min(800, codeBuffer.length);

  const signalRatio =
    params.expectedSignals.length > 0 ? matchedSignals.length / params.expectedSignals.length : 0.5;

  const gca = Math.min(
    96,
    Math.round(58 + (askedCustomClarifying ? 14 : clarifyClean ? 8 : 0) + Math.min(12, clarifyingKeywordHits * 3) + Math.min(12, candidateTurns.length * 4))
  );
  const rrk = Math.min(
    96,
    Math.round(54 + signalRatio * 26 + (substantiveBufferChars > 0 ? Math.min(16, Math.round(substantiveBufferChars / 45)) : 0))
  );
  const leadership = Math.min(
    95,
    Math.round(
      58 +
        signalRatio * 18 +
        (combinedCandidateText.includes('cost') || combinedCandidateText.includes('tco') || combinedCandidateText.includes('rollback') ? 8 : 0) +
        (params.sev1Incident
          ? ['lag', 'rollback', 'dlq', 'slot', 'watermark', 'blast'].some((k) => combinedCandidateText.includes(k))
            ? 9
            : 2
          : 6)
    )
  );
  const googleyness = Math.min(
    96,
    Math.round(64 + Math.min(16, candidateTurns.length * 5) + (askedCustomClarifying ? 8 : 4) + (combinedCandidateText.includes('team') || combinedCandidateText.includes('client') || combinedCandidateText.includes('sla') ? 6 : 2))
  );

  const rawOverall = Math.round(gca * 0.25 + rrk * 0.35 + leadership * 0.2 + googleyness * 0.2);
  const score = Math.max(52, Math.min(96, rawOverall));

  const verdict: MockScorecardPayload['verdict'] =
    score >= 85 ? 'Strong Hire' : score >= 74 ? 'Hire' : score >= 62 ? 'Lean Hire' : 'No Hire';

  const technicalStrengths: string[] = [];
  if (askedCustomClarifying) {
    technicalStrengths.push('Started with structured GCA clarifying questions on scale, SLAs, and edge constraints before implementation.');
  }
  for (const sig of matchedSignals.slice(0, 2)) {
    technicalStrengths.push(`Demonstrated direct alignment with key signal: ${sig}.`);
  }
  if (substantiveBufferChars >= 80) {
    technicalStrengths.push('Translated design reasoning into concrete implementation code, SQL, or structured architecture notes.');
  }
  if (technicalStrengths.length === 0) {
    technicalStrengths.push('Engaged constructively with the round prompt and maintained structured communication.');
  }

  const growthAreas: string[] = [];
  for (const sig of uncoveredSignals.slice(0, 2)) {
    growthAreas.push(`Deepen coverage of: ${sig}.`);
  }
  if (isStarterOnly && params.roundType !== 'Googleyness' && params.roundType !== 'Phone Screen') {
    growthAreas.push('Flesh out concrete SQL/Python or schema artifacts in the shared pad alongside verbal reasoning.');
  }
  if (params.followUps && params.followUps.length > 0 && growthAreas.length < 3) {
    growthAreas.push(`Prepare a crisp answer for the staff follow-up: "${params.followUps[0]}"`);
  }
  if (growthAreas.length === 0) {
    growthAreas.push('Quantify p99 latency, slot reservation cost, and failure rollback SLOs even more explicitly.');
  }

  const summary =
    score >= 74
      ? `${params.interviewerName || 'The interviewer'} observed solid ${params.roundType} fundamentals for ${params.targetLevel || 'L3/L4'}, hitting ${matchedSignals.length}/${Math.max(1, params.expectedSignals.length)} target rubric signals cleanly.`
      : `${params.interviewerName || 'The interviewer'} noted good initial framing in ${params.roundType}, with clearer room to strengthen concrete implementation depth and address ${uncoveredSignals[0] || 'production edge cases'}.`;

  return {
    score,
    verdict,
    summary,
    technicalStrengths,
    growthAreas,
    rubricScores: { gca, rrk, leadership, googleyness },
  };
}

export async function runMockInterviewTurn(params: MockInterviewTurnParams): Promise<{
  reply?: string;
  scorecard?: MockScorecardPayload;
  modelUsed: string;
  retried: boolean;
  fallbackFrom?: string;
  offlineFallback?: boolean;
}> {
  const effectiveConfig = resolveEffectiveProviderConfig(params.providerConfig);

  try {
    const res = await postAiJson<{
      reply?: string;
      scorecard?: MockScorecardPayload;
      modelUsed: string;
      retried: boolean;
      fallbackFrom?: string;
    }>('/api/ai/mock-interview', {
      ...params,
      providerConfig: {
        ...effectiveConfig,
        model: effectiveConfig.model || 'gemini-2.5-flash',
      },
    });

    if (params.finishInterview && !res.scorecard) {
      return {
        scorecard: buildDeterministicMockScorecard(params),
        modelUsed: 'local-rubric-scorer',
        retried: false,
        offlineFallback: true,
      };
    }

    if (!params.finishInterview && !res.reply) {
      return {
        reply: buildDeterministicMockTurnReply(params),
        modelUsed: 'local-rubric-interviewer',
        retried: false,
        offlineFallback: true,
      };
    }

    return res;
  } catch {
    if (params.finishInterview) {
      return {
        scorecard: buildDeterministicMockScorecard(params),
        modelUsed: 'local-rubric-scorer',
        retried: false,
        offlineFallback: true,
      };
    }
    return {
      reply: buildDeterministicMockTurnReply(params),
      modelUsed: 'local-rubric-interviewer',
      retried: false,
      offlineFallback: true,
    };
  }
}

export async function transcribeAudioBlob(
  blob: Blob,
  contextHint?: string
): Promise<{
  transcript: string;
  modelUsed: string;
  retried?: boolean;
}> {
  const { base64, mimeType } = await blobToBase64(blob);
  return postAiJson('/api/ai/transcribe', {
    audioBase64: base64,
    mimeType,
    contextHint,
  });
}
