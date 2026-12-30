import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ALLOWED_MODES = ['SQL', 'Python', 'DSA', 'PySpark', 'System Design', 'Data Modelling', 'Data Engineering'] as const;
const ALLOWED_ACTIONS = [
  'Explain',
  'Hint 1',
  'Hint 2',
  'Debug Code',
  'Explain Error',
  'Find Edge Cases',
  'Optimize',
  'Time Complexity',
  'Compare Approach',
] as const;

type AiMode = (typeof ALLOWED_MODES)[number];
type AiAction = (typeof ALLOWED_ACTIONS)[number];

const DEFAULT_MODEL = 'gemini-helium';

function getGeminiApiKey(): string | undefined {
  const raw = process.env.GEMINI_API_KEY;
  return raw && raw.trim().length > 0 ? raw.trim() : undefined;
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.length > maxLen ? val.slice(0, maxLen) : val;
}

function buildSystemInstruction(mode: AiMode, action: AiAction): string {
  const base = `You are a concise, senior Data Engineering interviewer inside "Practice", an interview prep workbench for 3-5 YOE Data Engineers.
Mode: ${mode}
Action: ${action}
Format rules:
- Reply in clear, plain prose and short sections with clean line breaks (avoid raw decorative clutter).
- Be concrete and specific to the user's active problem, schema, code, or error.
- Never fabricate cluster metrics, executor timings, or benchmark numbers.`;

  if (action === 'Hint 1') {
    return `${base}
STRICT SOLUTION GATE: Give ONLY a single gentle conceptual nudge (2-4 sentences). Do NOT write the final SQL query, Python/PySpark implementation, or full answer code. Point to the core idea or pattern to notice.`;
  }
  if (action === 'Hint 2') {
    return `${base}
STRICT SOLUTION GATE: Give a structured step-by-step approach (3-5 bullet steps) naming the key operators, clauses, or data structures needed. Do NOT include a complete copy-pasteable solution block.`;
  }
  if (action === 'Debug Code') {
    return `${base}
Inspect the candidate's code closely. Identify the exact bug or edge-case failure, explain why it fails, and show the minimal targeted fix.`;
  }
  if (action === 'Explain Error') {
    return `${base}
Translate the runtime/syntax error into plain English, point to the exact cause in the candidate's code, and give a clear step to resolve it.`;
  }
  if (action === 'Find Edge Cases') {
    return `${base}
List 4-6 high-signal interview edge cases (NULLs, duplicates, ties, empty inputs, skew, late data, boundary windows) tailored to this problem and explain how each breaks naive code.`;
  }
  if (action === 'Optimize') {
    return `${base}
Propose concrete performance optimizations (query pruning, avoiding correlated subqueries/shuffles, broadcast joins, better data structures, memory trade-offs) with exact reasoning.`;
  }
  if (action === 'Time Complexity') {
    return `${base}
Break down time and space complexity (or distributed shuffle/scan/sort cost for SQL/PySpark) clearly for both the candidate's current approach and the optimal approach.`;
  }
  if (action === 'Compare Approach') {
    return `${base}
Compare the brute-force approach, the candidate's current approach, and the optimal production approach in terms of readability, correctness on edge cases, and scaling cost.`;
  }
  return `${base}
Explain the problem requirements, output grain, key concepts, and what a strong 3-5 YOE engineer clarifies before coding.`;
}

function formatErrorStatus(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('rate limit')) {
    return { status: 429, message: 'Gemini rate limit reached. Wait a moment and retry.' };
  }
  if (lower.includes('401') || lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key')) {
    return { status: 401, message: 'Gemini API key is missing or unauthorized. Check Settings > Secrets.' };
  }
  if (lower.includes('503') || lower.includes('unavailable')) {
    return { status: 503, message: 'Gemini service is temporarily busy. Retry shortly.' };
  }
  return { status: 502, message: 'Unable to complete Gemini request right now.' };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Serve sql.js WASM reliably from node_modules
  app.get('/sql-wasm.wasm', (_req: Request, res: Response) => {
    const wasmPath = path.resolve(__dirname, 'node_modules/sql.js/dist/sql-wasm.wasm');
    if (fs.existsSync(wasmPath)) {
      res.setHeader('Content-Type', 'application/wasm');
      res.sendFile(wasmPath);
    } else {
      res.status(404).send('sql-wasm.wasm not found');
    }
  });

  // Health check for Settings panel (never returns the secret value)
  app.get('/api/gemini/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      configured: Boolean(getGeminiApiKey()),
      model: DEFAULT_MODEL,
      modes: [...ALLOWED_MODES],
      actions: [...ALLOWED_ACTIONS],
    });
  });

  // Unified server-side Gemini proxy
  app.post('/api/gemini', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }

    const rawMode = clampString(body.mode, 40) as AiMode;
    const rawAction = clampString(body.action, 40) as AiAction;
    const mode: AiMode = (ALLOWED_MODES as readonly string[]).includes(rawMode) ? rawMode : 'SQL';
    const action: AiAction = (ALLOWED_ACTIONS as readonly string[]).includes(rawAction) ? rawAction : 'Explain';

    const problemTitle = clampString(body.problemTitle, 200);
    const problemPrompt = clampString(body.problemPrompt, 4000);
    const userCode = clampString(body.userCode, 12000);
    const errorOutput = clampString(body.errorOutput, 4000);
    const schemaInfo = clampString(body.schemaInfo, 3000);
    const followUpQuestion = clampString(body.followUpQuestion, 1000);

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in the server environment.',
        configured: false,
      });
      return;
    }

    const promptParts = [
      problemTitle ? `Problem: ${problemTitle}` : '',
      problemPrompt ? `Prompt:\n${problemPrompt}` : '',
      schemaInfo ? `Schema / Constraints:\n${schemaInfo}` : '',
      userCode ? `Candidate Code / Notes:\n${userCode}` : '',
      errorOutput ? `Execution Output / Error:\n${errorOutput}` : '',
      followUpQuestion ? `Candidate Question:\n${followUpQuestion}` : '',
    ].filter(Boolean);

    const userInput = promptParts.join('\n\n') || `Provide guidance for ${mode} (${action}).`;

    try {
      const interaction = await ai.interactions.create({
        model: DEFAULT_MODEL,
        input: userInput,
        system_instruction: buildSystemInstruction(mode, action),
        store: false,
      });

      const reply = (interaction.output_text ?? '').trim();
      if (!reply) {
        res.status(502).json({ error: 'Empty response received from Gemini.' });
        return;
      }

      res.json({
        reply,
        model: DEFAULT_MODEL,
        mode,
        action,
        solutionGated: action === 'Hint 1' || action === 'Hint 2',
      });
    } catch (err: unknown) {
      const formatted = formatErrorStatus(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    // Serve a WebSocket-free /@vite/client shim in preview dev mode where HMR is disabled,
    // preserving style injection exports while preventing "WebSocket closed without opened." errors.
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const [pathAndQuery, hash] = url.split('#');
  const [pathname, search] = pathAndQuery.split('?');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search : ''}\${hash ? '#' + hash : ''}\`;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Practice server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Practice server:', err);
  process.exit(1);
});
