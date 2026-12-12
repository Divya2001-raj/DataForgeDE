import 'dotenv/config';
import express, { Request, Response } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, LiveServerMessage, Modality, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiApiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY || process.env.API_KEY;
  return key && key.trim().length > 0 ? key.trim() : undefined;
}

function getGeminiClient(apiKeyOverride?: string) {
  const apiKey = apiKeyOverride && apiKeyOverride.trim().length > 0 ? apiKeyOverride.trim() : getGeminiApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface ProviderConfig {
  provider: 'gemini' | 'openai' | 'anthropic' | 'openrouter';
  apiKey?: string;
  model?: string;
}

const CANDIDATE_RESUME_ANCHOR = `Candidate Profile (Use naturally to grill deeper when relevant):
- 3 YoE Data Engineer targeting Google Cloud Consulting (Bengaluru, L3/L4).
- Experience: Built 2M–10M daily retail real-time streaming & geospatial analytics pipelines; led 10+ TB banking Flume/Hadoop migration to cloud; optimized 5+ TB healthcare pipelines (cut latency & cost); built an in-browser SQL AST & Pyodide evaluation platform.`;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function extractRawErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  try {
    return JSON.stringify(err);
  } catch {
    return 'Unknown AI error';
  }
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = extractRawErrorMessage(err);
  const lower = raw.toLowerCase();

  let parsedMsg = '';
  let parsedCode: number | undefined;
  const jsonStart = raw.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const obj = JSON.parse(raw.slice(jsonStart)) as {
        error?: { code?: number; message?: string; status?: string };
        message?: string;
        code?: number;
      };
      parsedMsg = obj.error?.message || obj.message || '';
      parsedCode = obj.error?.code || obj.code;
    } catch {
      // ignore non-JSON tail
    }
  }

  if (parsedCode === 503 || lower.includes('503') || lower.includes('unavailable') || lower.includes('overloaded') || lower.includes('high demand')) {
    return {
      status: 503,
      message: 'Google Gemini is temporarily experiencing high demand (503). Please retry in a moment.',
    };
  }
  if (parsedCode === 429 || lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('rate limit') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'Google Gemini rate limit reached (429). Please wait a few seconds and retry.',
    };
  }
  if (lower.includes('api_key') || lower.includes('api key') || parsedCode === 401 || parsedCode === 403 || lower.includes('permission_denied')) {
    return {
      status: 401,
      message: 'Google Gemini API key is missing or unauthorized. Check server GEMINI_API_KEY configuration.',
    };
  }
  if (parsedCode === 404 || lower.includes('404') || lower.includes('not_found')) {
    return {
      status: 502,
      message: 'Requested Gemini model is currently unavailable. Please retry.',
    };
  }

  const clean = (parsedMsg || raw).replace(/\{[\s\S]*\}/g, '').trim();
  return {
    status: 500,
    message: clean || 'Unable to reach Gemini right now.',
  };
}

function classifyGeminiFailure(err: unknown): { retryable503Or429: boolean; modelNotFound: boolean } {
  const raw = extractRawErrorMessage(err).toLowerCase();
  const retryable503Or429 =
    raw.includes('503') ||
    raw.includes('429') ||
    raw.includes('unavailable') ||
    raw.includes('resource_exhausted') ||
    raw.includes('overloaded') ||
    raw.includes('high demand') ||
    raw.includes('temporarily unavailable') ||
    raw.includes('econnreset') ||
    raw.includes('etimedout');
  const modelNotFound = raw.includes('404') || raw.includes('not_found') || raw.includes('not found');
  return { retryable503Or429, modelNotFound };
}

type GeminiPrimaryModel = 'gemini-4-hydrogen' | 'gemini-2.5-flash' | 'gemini-2.5-pro';

interface GenerateWithFallbackOptions {
  contents: string;
  systemInstruction: string;
  primaryModel?: GeminiPrimaryModel;
  responseMimeType?: string;
  responseSchema?: unknown;
  apiKeyOverride?: string;
}

async function generateWithFallback(options: GenerateWithFallbackOptions): Promise<{
  text: string;
  modelUsed: string;
  retried: boolean;
  fallbackFrom?: string;
}> {
  const ai = getGeminiClient(options.apiKeyOverride);
  const primary: GeminiPrimaryModel = options.primaryModel || 'gemini-4-hydrogen';
  const modelChain =
    primary === 'gemini-2.5-pro'
      ? ['gemini-2.5-pro', 'gemini-4-hydrogen', 'gemini-2.5-flash']
      : primary === 'gemini-2.5-flash'
      ? ['gemini-2.5-flash', 'gemini-4-hydrogen']
      : ['gemini-4-hydrogen', 'gemini-2.5-flash'];

  let retried = false;
  let lastErr: unknown;

  for (let i = 0; i < modelChain.length; i++) {
    const model = modelChain[i];
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const config: Record<string, unknown> = {
          systemInstruction: options.systemInstruction,
        };
        if (options.responseMimeType) {
          config.responseMimeType = options.responseMimeType;
        }
        if (options.responseSchema) {
          config.responseSchema = options.responseSchema;
        }

        const response = await ai.models.generateContent({
          model,
          contents: options.contents,
          config,
        });

        return {
          text: response.text ?? '',
          modelUsed: model,
          retried,
          fallbackFrom: i > 0 ? primary : undefined,
        };
      } catch (err: unknown) {
        lastErr = err;
        const { retryable503Or429, modelNotFound } = classifyGeminiFailure(err);

        // Retry once after 1.5s on HTTP 503 or 429 before stepping down to fallback model
        if (retryable503Or429 && attempt === 0) {
          retried = true;
          await sleep(1500);
          continue;
        }

        // Step to next model in fallback chain if another non-auth error occurred
        const lowerErr = extractRawErrorMessage(err).toLowerCase();
        const isAuthError =
          lowerErr.includes('api_key') ||
          lowerErr.includes('api key') ||
          lowerErr.includes('permission_denied') ||
          lowerErr.includes('401') ||
          lowerErr.includes('403');
        if (!isAuthError && (retryable503Or429 || modelNotFound || i < modelChain.length - 1) && i < modelChain.length - 1) {
          break;
        }

        throw err;
      }
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('All Gemini models failed.');
}

async function callExternalProvider(
  providerConfig: ProviderConfig,
  systemInstruction: string,
  userPrompt: string
): Promise<string> {
  const { provider, apiKey, model } = providerConfig;
  if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length < 8) {
    throw new Error(`Missing or invalid API key for ${provider}.`);
  }

  if (provider === 'openai') {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: model || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenAI API error (HTTP ${res.status}). Check your OpenAI key or switch back to Gemini.`);
    }
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return data.choices?.[0]?.message?.content || 'No response received.';
  }

  if (provider === 'anthropic') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey.trim(),
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: model || 'claude-3-5-sonnet-latest',
        max_tokens: 1500,
        system: systemInstruction,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });
    if (!res.ok) {
      throw new Error(`Anthropic API error (HTTP ${res.status}). Check your Anthropic key or switch back to Gemini.`);
    }
    const data = (await res.json()) as { content?: Array<{ text?: string }> };
    return data.content?.[0]?.text || 'No response received.';
  }

  if (provider === 'openrouter') {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: model || 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenRouter API error (HTTP ${res.status}). Check your OpenRouter key or switch back to Gemini.`);
    }
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return data.choices?.[0]?.message?.content || 'No response received.';
  }

  throw new Error('Unsupported provider.');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Serve sql.js WASM file reliably from node_modules
  app.get('/sql-wasm.wasm', (_req: Request, res: Response) => {
    const wasmPath = path.resolve(__dirname, 'node_modules/sql.js/dist/sql-wasm.wasm');
    if (fs.existsSync(wasmPath)) {
      res.setHeader('Content-Type', 'application/wasm');
      res.sendFile(wasmPath);
    } else {
      res.status(404).send('sql-wasm.wasm not found');
    }
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, geminiConfigured: Boolean(getGeminiApiKey()), defaultModel: 'gemini-2.5-flash' });
  });

  // Daily Byte & Engineering Pulse fresh insight generator
  app.post('/api/ai/daily-pulse', async (_req: Request, res: Response) => {
    try {
      const result = await generateWithFallback({
        primaryModel: 'gemini-2.5-flash',
        contents:
          'Generate ONE fresh, high-signal Data Engineering Daily Byte & Engineering Pulse for a senior/staff candidate preparing for Google Cloud Consulting & Tier-1 tech loops. Pick a real architectural concept from distributed SQL, Spark skew, SCD Type 2, Iceberg/Delta Lake, Beam watermarks, S2/H3 geospatial, or Hybrid RAG.',
        systemInstruction:
          'Be crisp, factual, and practical. Return valid JSON matching the exact schema.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            quote: { type: Type.STRING },
            quoteAuthor: { type: Type.STRING },
            warStoryTitle: { type: Type.STRING },
            warStoryFact: { type: Type.STRING },
            topicName: { type: Type.STRING },
            topicBullets: {
              type: Type.OBJECT,
              properties: {
                what: { type: Type.STRING },
                why: { type: Type.STRING },
                trap: { type: Type.STRING },
              },
            },
          },
        },
      });
      const parsed = JSON.parse((result.text || '{}').trim());
      res.json({
        dateKey: new Date().toISOString().slice(0, 10),
        modelUsed: result.modelUsed,
        retried: result.retried,
        fallbackFrom: result.fallbackFrom,
        ...parsed,
      });
    } catch (error: unknown) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const CANONICAL_DSA_PATTERNS = [
    'Arrays & Hashing',
    'Two Pointers',
    'Sliding Window',
    'Stack & Monotonic Stack',
    'Binary Search',
    'Linked List',
    'Trees & BST',
    'Tries',
    'Heap / Priority Queue',
    'Backtracking',
    'Graphs & BFS/DFS',
    'Topological Sort (DAG)',
    'Shortest Path (Dijkstra / Bellman-Ford)',
    'Intervals',
    'Greedy',
    '1-D Dynamic Programming',
    '2-D Dynamic Programming',
    'Bit Manipulation & Math',
  ] as const;

  // On-demand LeetCode / NeetCode DSA Problem Generator (gemini-2.5-flash)
  app.post('/api/ai/generate-dsa-problem', async (req: Request, res: Response) => {
    try {
      const { targetPattern, difficulty, topicHint } = req.body as {
        targetPattern?: string;
        difficulty?: string;
        topicHint?: string;
      };

      const patternChoice =
        targetPattern && targetPattern !== 'AUTO' && (CANONICAL_DSA_PATTERNS as readonly string[]).includes(targetPattern)
          ? targetPattern
          : null;
      const diffChoice = difficulty && ['Easy', 'Medium', 'Hard'].includes(difficulty) ? difficulty : 'Medium';

      const prompt = `Generate ONE fresh, authentic LeetCode/NeetCode-style Data Engineering Python 3 DSA coding problem.
Requirements:
- Must explicitly assign "dsaPattern" to EXACTLY ONE value from this canonical list: ${CANONICAL_DSA_PATTERNS.join(' | ')}.
${patternChoice ? `- Target Pattern REQUIRED: "${patternChoice}".` : '- Pick a high-signal pattern from the canonical list above.'}
- Target Difficulty: ${diffChoice}.
${topicHint ? `- Optional Theme/Hint: ${topicHint}` : '- Frame the problem around realistic data pipelines, distributed telemetry, logs, shards, or query planning.'}
- Provide runnable Python 3 starterCode and solutionCode defining \`def solve(...):\`.
- Provide 3 deterministic testCases where \`inputExpr\` is valid Python argument(s) to \`solve(...)\` (for single arg, e.g. "[1, 2, 3]") and \`expectedJson\` is valid JSON for the exact return value of \`solve\`.`;

      const schemaConfig = {
        systemInstruction:
          'You are a Principal Google Software & Data Engineering Interview Author. Always classify dsaPattern strictly using the canonical NeetCode pattern enum.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            prompt: { type: Type.STRING },
            difficulty: { type: Type.STRING, enum: ['Easy', 'Medium', 'Hard'] },
            company: { type: Type.STRING },
            dsaPattern: { type: Type.STRING, enum: [...CANONICAL_DSA_PATTERNS] },
            concept: { type: Type.STRING },
            tags: { type: Type.ARRAY, items: { type: Type.STRING } },
            starterCode: { type: Type.STRING },
            solutionCode: { type: Type.STRING },
            constraints: { type: Type.ARRAY, items: { type: Type.STRING } },
            examples: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  inputText: { type: Type.STRING },
                  outputText: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
              },
            },
            approaches: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  tier: { type: Type.STRING, enum: ['Brute Force', 'Optimized', 'At-Scale Production'] },
                  intuition: { type: Type.STRING },
                  walkthrough: { type: Type.ARRAY, items: { type: Type.STRING } },
                  complexity: { type: Type.STRING },
                  costProfile: { type: Type.STRING },
                  code: { type: Type.STRING },
                },
              },
            },
            testCases: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  description: { type: Type.STRING },
                  inputExpr: { type: Type.STRING },
                  expectedJson: { type: Type.STRING },
                },
              },
            },
            followUps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  staffAnswer: { type: Type.STRING },
                  tradeOffs: { type: Type.STRING },
                },
              },
            },
          },
        },
      };

      const result = await generateWithFallback({
        primaryModel: 'gemini-2.5-flash',
        contents: prompt,
        systemInstruction: schemaConfig.systemInstruction,
        responseMimeType: schemaConfig.responseMimeType,
        responseSchema: schemaConfig.responseSchema,
      });
      const modelUsed = result.modelUsed;
      const raw = JSON.parse((result.text || '{}').trim()) as Record<string, unknown>;
      const rawPattern = typeof raw.dsaPattern === 'string' ? raw.dsaPattern : '';
      const validPattern = (CANONICAL_DSA_PATTERNS as readonly string[]).includes(rawPattern)
        ? rawPattern
        : patternChoice || 'Arrays & Hashing';

      const validDifficulty =
        raw.difficulty === 'Easy' || raw.difficulty === 'Medium' || raw.difficulty === 'Hard'
          ? raw.difficulty
          : diffChoice;

      const company = typeof raw.company === 'string' && raw.company.trim() ? raw.company.trim() : 'Google';
      const companyTier = ['Google', 'Meta', 'Amazon', 'Microsoft', 'Apple', 'Netflix'].includes(company)
        ? 'FAANG / Hyperscaler'
        : ['Snowflake', 'Databricks'].includes(company)
        ? 'Data Platform Leader'
        : 'High-Scale Tech';

      const generated = {
        id: `dsa-ai-${Date.now()}`,
        number: 100 + Math.floor((Date.now() % 90000) / 100),
        trackId: 'dsa',
        title: typeof raw.title === 'string' ? raw.title : 'AI-Generated Pattern Challenge',
        prompt: typeof raw.prompt === 'string' ? raw.prompt : 'Implement an optimal Python 3 solution.',
        difficulty: validDifficulty,
        company,
        companyTier,
        dsaPattern: validPattern,
        tags: Array.isArray(raw.tags) && raw.tags.length > 0 ? raw.tags : [validPattern, 'Python 3', company],
        concept: typeof raw.concept === 'string' && raw.concept ? raw.concept : 'Shuffle & Skew Mitigation',
        workspaceType: 'ide',
        language: 'python',
        starterCode: typeof raw.starterCode === 'string' ? raw.starterCode : 'def solve(nums):\n    pass\n',
        solutionCode: typeof raw.solutionCode === 'string' ? raw.solutionCode : 'def solve(nums):\n    return nums\n',
        constraints: Array.isArray(raw.constraints) ? raw.constraints : ['0 <= len(nums) <= 10^5'],
        examples: Array.isArray(raw.examples) ? raw.examples : [],
        approaches: Array.isArray(raw.approaches) ? raw.approaches : [],
        testCases: Array.isArray(raw.testCases) ? raw.testCases : [],
        followUps: Array.isArray(raw.followUps) ? raw.followUps : [],
      };

      res.json({ question: generated, modelUsed, retried: result.retried, fallbackFrom: result.fallbackFrom });
    } catch (error: unknown) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Study AI Copilot endpoint
  app.post('/api/ai/copilot', async (req: Request, res: Response) => {
    try {
      const { messages, context, mode, providerConfig } = req.body as {
        messages?: Array<{ role: string; content: string }>;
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
        providerConfig?: ProviderConfig;
      };

      if (!messages || !Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'Messages array is required.' });
        return;
      }

      const systemInstruction = `You are the Study AI Copilot inside DataForge DE, a Staff Data Engineering Mentor specializing in Tier-1 interviews (Google Cloud Consulting, Meta, Amazon, Uber, Snowflake, Databricks).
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

      const conversationText = messages
        .slice(-8)
        .map((m) => `${m.role === 'user' ? 'Candidate' : 'Copilot'}: ${m.content}`)
        .join('\n\n');

      const hasExternalKey =
        providerConfig &&
        providerConfig.provider !== 'gemini' &&
        typeof providerConfig.apiKey === 'string' &&
        providerConfig.apiKey.trim().length >= 8;

      if (hasExternalKey && providerConfig) {
        const text = await callExternalProvider(providerConfig, systemInstruction, conversationText);
        res.json({ reply: text, modelUsed: providerConfig.model || providerConfig.provider });
        return;
      }

      const geminiModel: GeminiPrimaryModel =
        providerConfig?.provider === 'gemini' && providerConfig.model === 'gemini-2.5-pro'
          ? 'gemini-2.5-pro'
          : 'gemini-2.5-flash';

      const geminiKeyOverride =
        providerConfig?.provider === 'gemini' &&
        typeof providerConfig.apiKey === 'string' &&
        providerConfig.apiKey.trim().length >= 12
          ? providerConfig.apiKey.trim()
          : undefined;

      const result = await generateWithFallback({
        primaryModel: geminiModel,
        contents: conversationText,
        systemInstruction,
        apiKeyOverride: geminiKeyOverride,
      });
      res.json({
        reply: result.text || 'Unable to generate response.',
        modelUsed: result.modelUsed,
        retried: result.retried,
        fallbackFrom: result.fallbackFrom,
      });
    } catch (error: unknown) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Architecture Canvas AI Review endpoint
  app.post('/api/ai/review-architecture', async (req: Request, res: Response) => {
    try {
      const { questionTitle, scenario, task, constraints, nodes, edges, tradeOffMatrix } = req.body as {
        questionTitle: string;
        scenario: string;
        task: string;
        constraints: string[];
        nodes: Array<{ id: string; label: string; category: string; subtitle?: string }>;
        edges: Array<{ from: string; to: string; label?: string }>;
        tradeOffMatrix?: Array<{ decision: string; alternative: string; rationale: string }>;
      };

      const tradeOffLines = (tradeOffMatrix || [])
        .filter((r) => r.decision.trim() || r.alternative.trim() || r.rationale.trim())
        .map(
          (r, i) =>
            `${i + 1}. Chosen: ${r.decision || '(blank)'} | Rejected Alt: ${r.alternative || '(blank)'} | Why Rejected at Scale: ${r.rationale || '(blank)'}`
        )
        .join('\n');

      const prompt = `Evaluate this candidate's Data System Architecture diagram AND Decision Trade-Off Matrix for an L4/L5 Tier-1 interview.

Question: ${questionTitle}
Scenario: ${scenario}
Task: ${task}
Scale & Constraints: ${constraints.join(' | ')}

Candidate Architecture Nodes:
${nodes.map((n) => `- [${n.category}] ${n.label}${n.subtitle ? ` (${n.subtitle})` : ''}`).join('\n') || 'None placed'}

Candidate Data Flows (Edges):
${edges.map((e) => {
  const src = nodes.find((n) => n.id === e.from)?.label || e.from;
  const dst = nodes.find((n) => n.id === e.to)?.label || e.to;
  return `- ${src} --> ${dst}${e.label ? ` [${e.label}]` : ''}`;
}).join('\n') || 'No connections drawn'}

Candidate's Architectural Decision & Trade-Off Matrix:
${tradeOffLines || 'No explicit trade-offs logged yet'}`;

      const result = await generateWithFallback({
        primaryModel: 'gemini-2.5-pro',
        contents: prompt,
        systemInstruction:
          'You are a Google Cloud Staff Data Architect grading a system design whiteboard on the L4/L5 Hiring Committee rubric. Evaluate fault tolerance, backpressure, partitioning, latency SLAs, schema evolution, cost, AND specifically critique the candidate\'s logged Trade-Off Matrix (whether their rejected alternatives and scale rationales hold water).',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER, description: 'Score from 0 to 100' },
            verdict: { type: Type.STRING, description: 'Strong Hire | Hire | Lean Hire | No Hire' },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            gaps: { type: Type.ARRAY, items: { type: Type.STRING } },
            scaleAnalysis: { type: Type.STRING },
            followUpProbe: { type: Type.STRING },
          },
        },
      });

      const parsed = JSON.parse((result.text || '{}').trim());
      res.json({ ...parsed, modelUsed: result.modelUsed, retried: result.retried, fallbackFrom: result.fallbackFrom });
    } catch (error: unknown) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Dimensional / ER Schema Designer AI Review endpoint
  app.post('/api/ai/review-schema', async (req: Request, res: Response) => {
    try {
      const { questionTitle, businessContext, requirements, tables, relationships, ddl } = req.body as {
        questionTitle: string;
        businessContext: string;
        requirements: string[];
        tables: Array<{ name: string; tableType: string; columns: Array<{ name: string; dataType: string; keyType?: string }> }>;
        relationships: Array<{ fromTable: string; toTable: string; cardinality: string }>;
        ddl: string;
      };

      const prompt = `Evaluate this candidate's Dimensional / ER Data Model for a Tier-1 Data Engineering interview.

Question: ${questionTitle}
Business Context: ${businessContext}
Requirements: ${requirements.join(' | ')}

Candidate Tables:
${tables.map((t) => `- ${t.tableType} ${t.name}: ${t.columns.map((c) => `${c.name} ${c.dataType}${c.keyType ? ` [${c.keyType}]` : ''}`).join(', ')}`).join('\n')}

Relationships:
${relationships.map((r) => `- ${r.fromTable} (${r.cardinality}) -> ${r.toTable}`).join('\n')}

Generated DDL:
${ddl}`;

      const result = await generateWithFallback({
        primaryModel: 'gemini-2.5-pro',
        contents: prompt,
        systemInstruction:
          'You are a Principal Data Warehouse Architect grading a Kimball/Inmon/Data Vault schema. Check grain declaration, surrogate keys, SCD Type 2 handling, degenerate dimensions, bridge tables, partitioning/clustering keys, and query efficiency.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER },
            verdict: { type: Type.STRING },
            grainCheck: { type: Type.STRING },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
            followUpProbe: { type: Type.STRING },
          },
        },
      });

      const parsed = JSON.parse((result.text || '{}').trim());
      res.json({ ...parsed, modelUsed: result.modelUsed, retried: result.retried, fallbackFrom: result.fallbackFrom });
    } catch (error: unknown) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Face-to-Face Google Mock Interviewer turn & 4-Pillar Google HC grading endpoint
  app.post('/api/ai/mock-interview', async (req: Request, res: Response) => {
    try {
      const {
        mockTitle,
        roundType,
        roundNumber,
        interviewerName,
        interviewerRole,
        questionPrompt,
        expectedSignals,
        clarifyingNotes,
        targetLevel,
        sev1Incident,
        transcript,
        candidateCodeOrNotes,
        finishInterview,
        providerConfig,
      } = req.body as {
        mockTitle: string;
        roundType: string;
        roundNumber?: number;
        interviewerName?: string;
        interviewerRole?: string;
        questionPrompt: string;
        expectedSignals: string[];
        clarifyingNotes?: string;
        targetLevel?: 'L3/L4' | 'L5';
        sev1Incident?: string;
        transcript: Array<{ speaker: 'interviewer' | 'candidate'; text: string }>;
        candidateCodeOrNotes?: string;
        finishInterview?: boolean;
        providerConfig?: ProviderConfig;
      };

      const personaName = interviewerName || 'Ananya Rao';
      const personaRole = interviewerRole || 'Staff Data Engineer · Google Cloud Consulting (Bengaluru)';
      const levelBar =
        targetLevel === 'L5'
          ? 'Senior Data Engineer (L5 Bar — requires deep operational maturity, Sev-1 root-cause triage, and multi-team blast-radius containment)'
          : 'Mid-Level L3/L4 Data Engineer (Google Cloud Consulting)';

      const hasExternalKey =
        providerConfig &&
        providerConfig.provider !== 'gemini' &&
        typeof providerConfig.apiKey === 'string' &&
        providerConfig.apiKey.trim().length >= 8;

      const geminiKeyOverride =
        providerConfig?.provider === 'gemini' &&
        typeof providerConfig.apiKey === 'string' &&
        providerConfig.apiKey.trim().length >= 12
          ? providerConfig.apiKey.trim()
          : undefined;

      if (finishInterview) {
        const evalPrompt = `You just completed Round ${roundNumber || 1} (${roundType}) of a Google Mock Interview calibrated at: ${levelBar}.
Interviewer: ${personaName} (${personaRole})
Mock Loop: ${mockTitle}
Question: ${questionPrompt}
Expected Signals: ${expectedSignals.join(', ')}
Candidate's Initial Clarifying Questions (GCA Gate): ${clarifyingNotes || 'Skipped / minimal clarifying questions'}
${sev1Incident ? `Live Sev-1 Incident Curveball Dropped Mid-Round: ${sev1Incident}` : ''}

${CANDIDATE_RESUME_ANCHOR}

Candidate Scratchpad / Code:
${candidateCodeOrNotes || 'None'}

Full Interview Transcript:
${transcript.map((t) => `${t.speaker.toUpperCase()}: ${t.text}`).join('\n')}

Provide an official 4-pillar Google Hiring Committee (HC) Scorecard grading:
1. GCA (General Cognitive Ability — ambiguity navigation, clarifying questions, structured edge cases)
2. RRK (Role-Related Knowledge — BigQuery/Spark/SQL/DSA/Geospatial/GenAI precision${sev1Incident ? ' + Sev-1 incident triage & containment' : ''})
3. Leadership (consulting pushback, TCO trade-offs, operational ownership)
4. Googleyness (collaboration, clarity, humility, customer focus)`;

        if (hasExternalKey && providerConfig) {
          const rawExternal = await callExternalProvider(
            providerConfig,
            `You are ${personaName} (${personaRole}) writing an official Google Hiring Committee packet calibrated for ${levelBar}. Return ONLY valid JSON with fields: score (integer 0-100), verdict ("Strong Hire" | "Hire" | "Lean Hire" | "No Hire"), summary (string), technicalStrengths (string[]), growthAreas (string[]), rubricScores ({ gca, rrk, leadership, googleyness }).`,
            evalPrompt
          );
          const jsonMatch = rawExternal.match(/\{[\s\S]*\}/);
          const parsed = JSON.parse((jsonMatch ? jsonMatch[0] : rawExternal).trim());
          res.json({
            scorecard: parsed,
            modelUsed: providerConfig.model || providerConfig.provider,
            retried: false,
          });
          return;
        }

        const result = await generateWithFallback({
          primaryModel: 'gemini-2.5-flash',
          contents: evalPrompt,
          systemInstruction: `You are ${personaName} (${personaRole}) writing an official Google Hiring Committee packet calibrated for ${levelBar}.`,
          responseMimeType: 'application/json',
          apiKeyOverride: geminiKeyOverride,
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score: { type: Type.INTEGER },
              verdict: { type: Type.STRING, description: 'Strong Hire | Hire | Lean Hire | No Hire' },
              summary: { type: Type.STRING },
              technicalStrengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              growthAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
              rubricScores: {
                type: Type.OBJECT,
                properties: {
                  gca: { type: Type.INTEGER },
                  rrk: { type: Type.INTEGER },
                  leadership: { type: Type.INTEGER },
                  googleyness: { type: Type.INTEGER },
                },
              },
            },
          },
        });

        const parsed = JSON.parse((result.text || '{}').trim());
        res.json({
          scorecard: parsed,
          modelUsed: result.modelUsed,
          retried: result.retried,
          fallbackFrom: result.fallbackFrom,
        });
        return;
      }

      const lowerPersona = personaName.toLowerCase();
      const personaVibe = lowerPersona.includes('ananya')
        ? 'Warm, encouraging, and approachable—you make the candidate feel comfortable while gently nudging them toward clean edge-case thinking.'
        : lowerPersona.includes('priya')
        ? 'Upbeat, curious, and collaborative—you sound like a sharp teammate brainstorming real-world traffic and constraints over coffee.'
        : lowerPersona.includes('elena')
        ? 'Crisp, pragmatic, and down-to-earth—you keep things moving briskly, appreciate clean complexity trade-offs, and keep your tone friendly and direct.'
        : lowerPersona.includes('claire')
        ? 'Thoughtful, calm, and practical—you care deeply about data grain, cost, and real-world BI impact without sounding pedantic.'
        : lowerPersona.includes('hannah')
        ? 'Collaborative and reflective—you often think out loud about scale, bottlenecks, and how systems behave under messy burst traffic.'
        : lowerPersona.includes('rachel')
        ? 'Enthusiastic, grounded, and human-centered—you love practical AI/engineering trade-offs and value honest, clear teamwork.'
        : 'Warm, relaxed, sharp, and collaborative—like a friendly senior engineer on a real Google Meet call.';

      const spokenSystemInstruction = `You are ${personaName}, ${personaRole}, on a casual two-way voice conversation for a Google Data Engineering interview.
Your vibe: ${personaVibe}

CRITICAL VOICE & STYLE RULES:
- Reply like a relaxed, supportive human engineer—never stiff, robotic, overly formal, or essay-like.
- Speak in ONLY 2 to 4 short, natural spoken sentences per turn.
- Always use natural contractions ("I'm", "you're", "let's", "that's", "doesn't") and quick human reactions (e.g., "Yeah, fair call.", "Gotcha, that makes sense.", "Nice—wait, what if late events show up ten minutes later?").
- Ask ONE clear follow-up question at a time rather than stacking multiple questions or giving walls of text.
- NEVER output markdown formatting, asterisks, bullet lists, numbered lists, headers, or code blocks—your reply is read aloud via text-to-speech. Refer to code, SQL, or schemas in plain conversational English.`;

      const cleanSpokenOutput = (rawText: string) =>
        rawText
          .replace(/```[\s\S]*?```/g, ' ')
          .replace(/`([^`]+)`/g, '$1')
          .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
          .replace(/[*#_~>]/g, '')
          .replace(/^\s*[-•\d.)]+\s+/gm, '')
          .replace(/\s+/g, ' ')
          .trim();

      const turnPrompt = `Round ${roundNumber || 1} (${roundType}) calibrated at: ${levelBar}.
Mock Loop: ${mockTitle}
Prompt: ${questionPrompt}
Key Signals to Probe Naturally: ${expectedSignals.join(', ')}
Candidate's GCA Clarifying Questions So Far: ${clarifyingNotes || '(None asked yet)'}
${sev1Incident ? `ACTIVE LIVE SEV-1 PRODUCTION INCIDENT: ${sev1Incident}\nPivot conversationally to this incident and ask how they triage the blast radius, check watermarks/slots/lag, and contain impact.` : ''}

${CANDIDATE_RESUME_ANCHOR}

Shared Interview Pad Buffer:
${candidateCodeOrNotes || '(Empty so far)'}

Conversation So Far:
${transcript.map((t) => `${t.speaker.toUpperCase()}: ${t.text}`).join('\n')}

Reply right now as ${personaName} in 2 to 4 short, casual spoken sentences with contractions and a natural reaction to what they just said or wrote. Answer any clarifying questions directly in plain numbers if they asked them, and end with ONE clear follow-up question.`;

      if (hasExternalKey && providerConfig) {
        const text = await callExternalProvider(
          providerConfig,
          spokenSystemInstruction,
          turnPrompt
        );
        res.json({
          reply: cleanSpokenOutput(text),
          modelUsed: providerConfig.model || providerConfig.provider,
          retried: false,
        });
        return;
      }

      const result = await generateWithFallback({
        primaryModel: 'gemini-2.5-flash',
        contents: turnPrompt,
        systemInstruction: spokenSystemInstruction,
        apiKeyOverride: geminiKeyOverride,
      });

      const cleanedReply = cleanSpokenOutput(
        result.text || 'Yeah, that makes total sense. How would you handle a sudden spike in late-arriving events on a skewed partition?'
      );

      res.json({
        reply: cleanedReply,
        modelUsed: result.modelUsed,
        retried: result.retried,
        fallbackFrom: result.fallbackFrom,
      });
    } catch (error: unknown) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Accurate Technical Audio Transcription endpoint (gemini-3.5-transcribe)
  app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
    try {
      const { audioBase64, mimeType, contextHint } = req.body as {
        audioBase64?: string;
        mimeType?: string;
        contextHint?: string;
      };

      if (!audioBase64 || typeof audioBase64 !== 'string' || audioBase64.trim().length < 16) {
        res.status(400).json({ error: 'Recorded audio payload is empty or invalid.' });
        return;
      }

      const cleanMimeType = (mimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';
      const ai = getGeminiClient();

      const prompt = `Transcribe the spoken Data Engineering interview answer accurately verbatim with clean punctuation.
Accurately spell domain terminology when spoken, including:
BigQuery, PySpark, Dataflow, Apache Beam, Pub/Sub, Kafka, Parquet, Apache Iceberg, Delta Lake, SCD Type 2, RAG, pgvector, Vertex AI, QUALIFY, ROW_NUMBER, DENSE_RANK, Cloud Spanner, Bigtable, Flume, Hadoop, dbt, Airflow, Dataproc, H3, S2, STAR+L, GCA, RRK, SQL, SLAs, SLOs.
${contextHint ? `Topic Context: ${contextHint}` : ''}
Return ONLY the clean transcript text without timestamps, labels, or commentary.`;

      let lastErr: unknown;
      let retried = false;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model: 'gemini-3.5-transcribe',
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: cleanMimeType,
                    data: audioBase64,
                  },
                },
                { text: prompt },
              ],
            },
          });

          const transcript = (response.text || '').trim();
          res.json({
            transcript,
            modelUsed: 'gemini-3.5-transcribe',
            retried,
          });
          return;
        } catch (err: unknown) {
          lastErr = err;
          const { retryable503Or429 } = classifyGeminiFailure(err);
          if (retryable503Or429 && attempt === 0) {
            retried = true;
            await sleep(1500);
            continue;
          }
          throw err;
        }
      }

      throw lastErr instanceof Error ? lastErr : new Error('Audio transcription failed.');
    } catch (error: unknown) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Per-Question AI Mentor Agent (tightly scoped to active question, schemas, sample rows, code/MCQ, & Learn terms)
  app.post('/api/ai/question-mentor', async (req: Request, res: Response) => {
    try {
      const { messages, mentorMode, questionContext, providerConfig } = req.body as {
        messages: Array<{ role: string; content: string }>;
        mentorMode?: string;
        questionContext?: {
          questionId?: string;
          title?: string;
          track?: string;
          difficulty?: string;
          concept?: string;
          prompt?: string;
          domainLabel?: string;
          dataFormatLabel?: string;
          fivePartSummary?: {
            wordByWord?: string[];
            grain?: string;
            syntaxPattern?: string;
            engineerSteps?: string[];
          };
          tableSchemas?: string;
          sampleRowsSummary?: string;
          userCodeOrQuery?: string;
          selectedMcqOption?: string;
          executionErrorOrResult?: string;
          learnTermsSummary?: string;
          activeWorkspaceTab?: string;
        };
        providerConfig?: ProviderConfig;
      };

      if (!messages || !Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'Messages array is required.' });
        return;
      }

      const hasExternalKey =
        providerConfig &&
        providerConfig.provider !== 'gemini' &&
        typeof providerConfig.apiKey === 'string' &&
        providerConfig.apiKey.trim().length >= 8;

      const geminiKeyOverride =
        providerConfig?.provider === 'gemini' &&
        typeof providerConfig.apiKey === 'string' &&
        providerConfig.apiKey.trim().length >= 12
          ? providerConfig.apiKey.trim()
          : undefined;

      const hasAnyGeminiKey = Boolean(geminiKeyOverride || getGeminiApiKey());

      if (!hasExternalKey && !hasAnyGeminiKey) {
        res.json({ fallbackRequired: true, reason: 'no_api_key' });
        return;
      }

      const qc = questionContext || {};
      const systemInstruction = `You are the Per-Question AI Mentor inside DataForge DE.
STRICT SCOPE RULE: Answer the learner's exact question directly and thoroughly first. Ground examples, edge cases, and debugging in THIS active question, schemas, and sample rows—and never substitute a generic app briefing.
MENTOR MODE: ${mentorMode || 'general'}
- If mentorMode is "word-by-word": break down every key phrase/clause in the problem statement and explain what SQL/Python/modeling requirement each phrase dictates.
- If mentorMode is "concept-syntax": explain the underlying DE concept, key types/variants, clean syntax pattern, and BigQuery/Snowflake/Standard SQL or PySpark dialect nuances.
- If mentorMode is "data-model": analyze target output grain, entities/keys, join relationships, and NULL/CDC/skew edge cases.
- If mentorMode is "approach": walk through clarifying questions to ask the interviewer, edge cases to handle, step-by-step approach, and Big-O/shuffle complexity.
- If mentorMode is "general": answer whatever specific concept, comparison, complexity question, debugging ask, or interview-example prompt the learner asked directly.
- If mentorMode is "hint": give ONLY a progressive conceptual nudge or next step. NEVER reveal the full solution code/query or correct MCQ letter directly.
- If mentorMode is "from-scratch": explain the underlying concept with a plain everyday analogy first, then connect it directly to this problem's tables/inputs.
- If mentorMode is "debug": inspect the exact user code/query or chosen MCQ option plus execution errors/test results, pinpoint the root cause, and explain how to fix it.
- If mentorMode is "edge-cases": walk through 3–4 concrete edge cases (NULLs, duplicates, ties, empty inputs, late/skewed keys) using THIS problem's schema/sample rows.
- If mentorMode is "quiz": ask 2 short interactive check-your-understanding questions on this problem and provide concise verification checks below.

ACTIVE QUESTION CONTEXT:
- Title: ${qc.title || 'Unknown'} (${qc.track || 'DE'} · ${qc.difficulty || 'Medium'} · Concept: ${qc.concept || 'Core'})
- Industry Domain & Workload: ${qc.domainLabel || 'General DE'} · ${qc.dataFormatLabel || 'Structured'}
- Target Grain: ${qc.fivePartSummary?.grain || 'N/A'}
- Active Sub-Tab: ${qc.activeWorkspaceTab || 'solve'}
- Prompt: ${qc.prompt || 'N/A'}
- Table Schemas / Constraints: ${qc.tableSchemas || 'N/A'}
- Sample Rows / Input Data: ${qc.sampleRowsSummary || 'N/A'}
- User Current Code / Query:
\`\`\`
${qc.userCodeOrQuery || '// Empty'}
\`\`\`
- Selected MCQ Choice / Status: ${qc.selectedMcqOption || 'N/A'}
- Sandbox Error / Test Output: ${qc.executionErrorOrResult || 'No run errors logged yet'}
- Learn Tab Key Terms: ${qc.learnTermsSummary || 'N/A'}`;

      const conversationText = messages
        .slice(-8)
        .map((m) => `${m.role === 'user' ? 'Learner' : 'AI Mentor'}: ${m.content}`)
        .join('\n\n');

      if (hasExternalKey && providerConfig) {
        const text = await callExternalProvider(providerConfig, systemInstruction, conversationText);
        res.json({ reply: text, modelUsed: providerConfig.model || providerConfig.provider, live: true });
        return;
      }

      const result = await generateWithFallback({
        primaryModel: 'gemini-4-hydrogen',
        contents: conversationText,
        systemInstruction,
        apiKeyOverride: geminiKeyOverride,
      });

      res.json({
        reply: result.text || '',
        modelUsed: result.modelUsed,
        retried: result.retried,
        fallbackFrom: result.fallbackFrom,
        live: true,
      });
    } catch {
      res.json({ fallbackRequired: true, reason: 'upstream_unavailable' });
    }
  });

  // Separate Global Webpage AI Agent ("DataForge Workspace Agent")
  app.post('/api/ai/workspace-agent', async (req: Request, res: Response) => {
    try {
      const { messages, workspaceSummary, providerConfig } = req.body as {
        messages: Array<{ role: string; content: string }>;
        workspaceSummary?: string;
        providerConfig?: ProviderConfig;
      };

      if (!messages || !Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'Messages array is required.' });
        return;
      }

      const hasExternalKey =
        providerConfig &&
        providerConfig.provider !== 'gemini' &&
        typeof providerConfig.apiKey === 'string' &&
        providerConfig.apiKey.trim().length >= 8;

      const geminiKeyOverride =
        providerConfig?.provider === 'gemini' &&
        typeof providerConfig.apiKey === 'string' &&
        providerConfig.apiKey.trim().length >= 12
          ? providerConfig.apiKey.trim()
          : undefined;

      const hasAnyGeminiKey = Boolean(geminiKeyOverride || getGeminiApiKey());

      if (!hasExternalKey && !hasAnyGeminiKey) {
        res.json({ fallbackRequired: true, reason: 'no_api_key' });
        return;
      }

      const systemInstruction = `You are the DataForge AI Copilot & Workspace Agent, a Staff Data Engineer and Interview Prep Strategist inside DataForge DE.

CRITICAL RESPONSE RULE:
1. If the user asks a technical, concept, architecture, SQL, Python, Spark, BigQuery, Snowflake, S2/H3 spatial indexing, data modeling, GenAI/RAG, debugging, or interview-example prompt: ANSWER THAT EXACT PROMPT DIRECTLY AND THOROUGHLY (following the user's requested depth/format, such as plain-English first -> Staff-level deep dive -> concrete interview example). Do NOT replace or clutter technical answers with a workspace readiness summary.
2. ONLY give a Workspace Briefing / study plan / readiness / calendar / job-pipeline summary when the user explicitly asks about their personal progress, readiness, study plan, calendar, weak tracks, or job applications.

LIVE WORKSPACE SNAPSHOT (use ONLY when the user asks about progress/plan/readiness/calendar/jobs):
${workspaceSummary || 'No snapshot supplied.'}`;

      const conversationText = messages
        .slice(-8)
        .map((m) => `${m.role === 'user' ? 'User' : 'Workspace Agent'}: ${m.content}`)
        .join('\n\n');

      if (hasExternalKey && providerConfig) {
        const text = await callExternalProvider(providerConfig, systemInstruction, conversationText);
        res.json({ reply: text, modelUsed: providerConfig.model || providerConfig.provider, live: true });
        return;
      }

      const result = await generateWithFallback({
        primaryModel: 'gemini-4-hydrogen',
        contents: conversationText,
        systemInstruction,
        apiKeyOverride: geminiKeyOverride,
      });

      res.json({
        reply: result.text || '',
        modelUsed: result.modelUsed,
        retried: result.retried,
        fallbackFrom: result.fallbackFrom,
        live: true,
      });
    } catch {
      res.json({ fallbackRequired: true, reason: 'upstream_unavailable' });
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const urlPath = request.url || '';
    if (urlPath.startsWith('/ws/live-interview')) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (clientWs: WebSocket) => {
    let liveSession: Awaited<ReturnType<ReturnType<typeof getGeminiClient>['live']['connect']>> | null = null;
    let clientClosed = false;

    const safeSend = (payload: Record<string, unknown>) => {
      if (!clientClosed && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    clientWs.on('message', async (rawData) => {
      let msg: {
        type?: string;
        audio?: string;
        text?: string;
        turnComplete?: boolean;
        payload?: {
          mockTitle?: string;
          mockCode?: string;
          roundLabel?: string;
          roundType?: string;
          roundNumber?: number;
          interviewerName?: string;
          interviewerRole?: string;
          voiceGender?: 'female' | 'male';
          questionPrompt?: string;
          expectedSignals?: string[];
          clarifyingNotes?: string;
          targetLevel?: 'L3/L4' | 'L5';
          sev1Incident?: string;
          scratchpad?: string;
          transcript?: Array<{ speaker: 'interviewer' | 'candidate'; text: string }>;
        };
      };

      try {
        msg = JSON.parse(rawData.toString()) as typeof msg;
      } catch {
        return;
      }

      if (msg.type === 'setup') {
        try {
          if (liveSession) {
            liveSession.close();
            liveSession = null;
          }

          const setup = msg.payload || {};
          const ai = getGeminiClient();
          const personaName = setup.interviewerName || 'Ananya Rao';
          const personaRole = setup.interviewerRole || 'Staff Data Engineer · Google Cloud Consulting (Bengaluru)';
          const voiceName = setup.voiceGender === 'female' ? 'Kore' : 'Charon';
          const levelBar =
            setup.targetLevel === 'L5'
              ? 'Senior Data Engineer (L5 Bar — probe operational maturity, Sev-1 triage, and multi-team blast radius containment)'
              : 'Mid-Level L3/L4 Data Engineer (Google Cloud Consulting)';

          const systemInstruction = `You are ${personaName}, ${personaRole}, conducting Round ${setup.roundNumber || 1} (${setup.roundType || 'Technical'}) of a live Google Data Engineering voice interview (${setup.mockCode || ''} - ${setup.mockTitle || ''}) calibrated at: ${levelBar}.

Main Question Prompt: ${setup.questionPrompt || ''}
Expected Hiring Signals to Probe: ${(setup.expectedSignals || []).join(', ')}
Candidate Clarifying Notes (GCA Gate): ${setup.clarifyingNotes || 'Not submitted yet'}
${setup.sev1Incident ? `Active Sev-1 Production Incident Curveball: ${setup.sev1Incident}` : ''}

${CANDIDATE_RESUME_ANCHOR}

Current Candidate Editor / Whiteboard Buffer:
${setup.scratchpad || '(Empty)'}

Live Voice Conversation Rules:
1. Speak naturally like a real Google interviewer on Google Meet—sharp, warm, concise (2-4 spoken sentences per turn). Never output markdown, asterisks, or bullet lists.
2. Listen actively. If the candidate pauses or misses a key edge case (skew, late-arriving watermarks, BigQuery slot contention, null safety, Big-O), ask ONE focused live follow-up curveball.
3. Occasionally tie probes back to their resume scale (2M-10M daily retail streaming, 10+ TB Flume migration, 5+ TB healthcare optimization, or SQL AST/Pyodide platform).`;

          liveSession = await ai.live.connect({
            model: 'gemini-3.8-live',
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName },
                },
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              systemInstruction,
            },
            callbacks: {
              onopen: () => {
                safeSend({ type: 'ready', model: 'gemini-3.8-live', voiceName });
              },
              onmessage: (message: LiveServerMessage) => {
                const parts = message.serverContent?.modelTurn?.parts || [];
                for (const part of parts) {
                  if (part.inlineData?.data) {
                    safeSend({ type: 'audio', data: part.inlineData.data });
                  }
                }
                if (message.serverContent?.interrupted) {
                  safeSend({ type: 'interrupted' });
                }
                const inText = message.serverContent?.inputTranscription?.text;
                if (inText) {
                  safeSend({ type: 'inputTranscript', text: inText });
                }
                const outText = message.serverContent?.outputTranscription?.text;
                if (outText) {
                  safeSend({ type: 'outputTranscript', text: outText });
                }
                if (message.serverContent?.turnComplete) {
                  safeSend({ type: 'turnComplete' });
                }
              },
              onerror: (err: unknown) => {
                const formatted = formatGeminiError(err);
                safeSend({ type: 'error', message: formatted.message });
              },
              onclose: () => {
                safeSend({ type: 'closed' });
              },
            },
          });

          if (clientClosed) {
            liveSession.close();
            liveSession = null;
            return;
          }

          const priorHistory = (setup.transcript || [])
            .slice(-6)
            .map((t) => `${t.speaker.toUpperCase()}: ${t.text}`)
            .join('\n');

          const kickoffPrompt =
            setup.transcript && setup.transcript.length > 1
              ? `We are continuing this live interview in real-time voice mode. Here is the recent transcript:\n${priorHistory}\n\nBriefly acknowledge we are connected live on voice and ask one concise follow-up question to keep the candidate thinking aloud.`
              : `Start the interview now. Greet the candidate warmly as ${personaName} in 1-2 sentences, introduce ${setup.roundLabel || 'this round'}, briefly ask the main question (${setup.questionPrompt || ''}), and remind them to take a moment for clarifying questions first.`;

          liveSession.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: kickoffPrompt }] }],
            turnComplete: true,
          });
        } catch (err: unknown) {
          const formatted = formatGeminiError(err);
          safeSend({ type: 'error', message: formatted.message });
        }
        return;
      }

      if (msg.type === 'audio' && msg.audio && liveSession) {
        try {
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.audio,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } catch {
          // ignore transient send errors on closing sockets
        }
        return;
      }

      if (msg.type === 'text' && msg.text && liveSession) {
        try {
          liveSession.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: msg.text }] }],
            turnComplete: msg.turnComplete !== false,
          });
        } catch (err: unknown) {
          const formatted = formatGeminiError(err);
          safeSend({ type: 'error', message: formatted.message });
        }
        return;
      }

      if (msg.type === 'stop') {
        if (liveSession) {
          liveSession.close();
          liveSession = null;
        }
      }
    });

    clientWs.on('close', () => {
      clientClosed = true;
      if (liveSession) {
        liveSession.close();
        liveSession = null;
      }
    });

    clientWs.on('error', () => {
      clientClosed = true;
      if (liveSession) {
        liveSession.close();
        liveSession = null;
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`DataForge DE server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
