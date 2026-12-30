import { Difficulty, Problem } from './types';

export interface AiProblemItem {
  id: string;
  slug: string;
  title: string;
  difficulty: Difficulty;
  sprintDay: number;
  topic: string;
  roleFocus:
    | 'Apple AiDP Software Engineer: AI'
    | 'Forward Deployed Engineer – AI'
    | 'Salesforce Data Engineering / Agentforce';
  companies: string[];
  prompt: string;
  constraints: string[];
  starterNotes: string;
  hints: string[];
  referenceApproach: string;
  evaluationChecklist: string[];
}

export const AI_PROBLEM_ITEMS: AiProblemItem[] = [
  // =========================================================================
  // DAYS 1–7: FOUNDATIONS & STRUCTURED DATA
  // =========================================================================
  {
    id: 'AI-001',
    slug: 'embedding-generation-batching-enterprise-records',
    title: 'Embedding generation & batching for enterprise records',
    difficulty: 'Easy',
    sprintDay: 1,
    topic: 'Foundations & Structured Data',
    roleFocus: 'Salesforce Data Engineering / Agentforce',
    companies: ['Salesforce', 'Apple', 'Microsoft'],
    prompt:
      'Design a resilient batch embedding pipeline that transforms 12M enterprise CRM records (accounts, cases, notes) into fixed-length vector embeddings stored alongside relational keys. Your pipeline must handle variable record lengths, API rate limits (TPM/RPM), partial batch failures, and unchanged record skips without blowing through daily embedding budgets.',
    constraints: [
      'Peak batch size must respect both 8,192 tokens/record and 1,000,000 tokens/minute provider quotas.',
      'Unchanged records (matched by SHA-256 content hash + embedding model version) must never trigger re-embedding calls.',
      'Single-record tokenization errors inside a 128-record micro-batch must isolate cleanly without failing the other 127 records.',
      'Write latency must sustain 12M initial backfill records within 6 hours using bounded async concurrency.',
    ],
    starterNotes: `## AI-001: Embedding Generation & Batching Notes

### 1. Canonical Record Serialization
- Fields included (and excluded PII):
- Hash key formula: \`sha256(canonical_text + model_version + chunk_config)\`

### 2. Token-Aware Micro-Batching
- How you pack records up to max tokens/batch and max items/batch:
- Truncation / splitting rule for records > 8,192 tokens:

### 3. Rate Limiting, Retries & Poison-Pill Isolation
- Token bucket (RPM + TPM):
- Partial batch failure handling & dead-letter queue:

### 4. Storage Schema & Idempotent Upsert
- Columns (record_id, tenant_id, model_version, content_hash, embedding, updated_at):
`,
    hints: [
      'Sort or bucket records by approximate token length before batching to prevent padding waste and keep latency predictable.',
      'Track a dual-key fingerprint (content_hash, model_version) so model upgrades force clean re-embedding while unchanged rows are skipped.',
      'On HTTP 400 (oversized input), bisect the failing batch recursively until you isolate the single poison record and route it to a DLQ.',
    ],
    referenceApproach: `1. Canonicalization & Change Detection
   - Build a deterministic serializer per object type (e.g., Case: subject + status + normalized description; omit transient timestamps).
   - Compute \`content_hash = SHA-256(serialized_text + ":" + model_id + ":" + normalization_v)\`.
   - Left-anti-join staged rows against the existing \`embeddings_meta(tenant_id, record_id, content_hash, model_id)\` table to emit only net-new or modified rows.

2. Token-Aware Dynamic Batching
   - Pre-count tokens locally with the model tokenizer (e.g., tiktoken / BPE estimator with 5% safety buffer).
   - Pack sorted-by-length chunks greedily up to \`min(max_batch_items=128, max_batch_tokens=32_000)\`. Sorting reduces tail-latency stragglers and avoids sending one 8K record with 127 tiny ones.
   - Records exceeding 8,192 tokens route to the chunking stage rather than silent truncation.

3. Quota-Aware Concurrency & Partial Failure Isolation
   - Enforce dual token-bucket limiters (RPM and TPM) in the orchestrator using provider response headers (\`x-ratelimit-remaining-tokens\`) for adaptive backpressure.
   - Retry 429/5xx with exponential backoff + full jitter, capping attempts at 5.
   - For non-retryable 400 errors on a batch, binary-split the batch and retry halves until the malformed record is isolated and written to \`embedding_dlq\` with error code and payload pointer.

4. Atomic Persistence & Lineage
   - Write embeddings to partitioned Parquet/Iceberg staging keyed by \`(tenant_id, model_id, ingest_date)\`, preserving \`vector_dim\`, \`content_hash\`, and \`embedded_at\`.
   - Merge into the serving table/index idempotently on \`(tenant_id, record_id, model_id)\` so reruns produce identical state.
   - Track metrics: cache-skip ratio, tokens/record p50/p99, DLQ rate, and $/1M records.`,
    evaluationChecklist: [
      'Deterministic content hashing + model_version key prevents redundant embedding calls',
      'Token-aware dynamic batching enforces both item-count and token-count ceilings',
      'Handles RPM/TPM rate limits with dual token buckets and jittered backoff',
      'Isolates single malformed/oversized records into a DLQ without aborting the batch',
      'Idempotent upsert schema includes tenant_id, model_version, hash, and vector lineage',
    ],
  },
  {
    id: 'AI-002',
    slug: 'chunking-strategies-structured-unstructured-documents',
    title: 'Chunking strategies for structured + unstructured documents',
    difficulty: 'Easy',
    sprintDay: 2,
    topic: 'Foundations & Structured Data',
    roleFocus: 'Forward Deployed Engineer – AI',
    companies: ['Google', 'Salesforce', 'Amazon'],
    prompt:
      'An enterprise customer wants to ingest 500K PDFs, runbooks, and embedded financial/SQL tables into a RAG index. Naive fixed-width 500-token chunking is severing table headers from values, breaking code blocks, and losing section titles. Design a hybrid document chunking pipeline covering structured and unstructured elements.',
    constraints: [
      'Markdown/PDF tables with up to 40 columns must never lose column headers when split across multiple chunks.',
      'Code fences, JSON payloads, and numbered policy clauses must remain syntactically intact whenever under 1,000 tokens.',
      'Every emitted chunk must carry parent breadcrumb metadata (doc_id, section_path, page_range, element_type).',
      'Chunk IDs must be stable across identical re-ingestions while changing cleanly when a single section is edited.',
    ],
    starterNotes: `## AI-002: Hybrid Chunking Strategy Notes

### 1. Document Layout Parsing
- Unstructured prose vs headings vs tables vs code blocks:

### 2. Chunking Rules by Element Type
- Prose (recursive/semantic split + overlap):
- Tables (row-windowing with repeated header + summary):
- Code / JSON (AST or fence-aware split):

### 3. Contextual Enrichment & Parent-Child Linking
- Header breadcrumb injection:
- Small-to-big retrieval mapping (\`child_chunk_id -> parent_section_id\`):

### 4. Chunk ID Determinism & Sizing Eval
`,
    hints: [
      'Parse structural AST elements (headings, paragraphs, tables, code blocks) before applying token splitting.',
      'For large tables, serialize each chunk with the table title, full header row, and a subset of rows (Markdown or key-value JSON) so each chunk is self-contained.',
      'Store both a small child chunk for sharp vector recall and a larger parent section ID for LLM context expansion at answer time.',
    ],
    referenceApproach: `1. Structure-First Parsing
   - Extract a typed document tree (Title -> Section -> Subsection -> Element[prose | table | code | callout]) using a layout-aware parser rather than raw flat text.
   - Maintain \`section_path\` (e.g., \`"FY25 Security Policy > Access Control > Rotation"\`) and page spans on every node.

2. Element-Specific Splitting
   - Prose: Recursive character/sentence split targeting 350–500 tokens with 10–15% sentence-aligned overlap; break at heading/paragraph boundaries first.
   - Tables: Keep compact tables (<600 tokens) intact. For wide/long tables, split by row groups while repeating the table caption + full column header row on every chunk. Also generate a natural-language summary chunk describing columns and key aggregates for semantic queries.
   - Code / JSON: Respect fenced block boundaries; if >1,000 tokens, split along top-level function/class/object boundaries with enclosing scope comments.

3. Contextual Prefixing & Parent-Child Hierarchy
   - Prepend a lightweight context header to the embedded text: \`[Doc: Runbook-42 | Section: Failover > DNS | Type: Table]\`. This sharply reduces ambiguous pronoun/term misses.
   - Keep raw display text separate from \`embedding_text\` so UI citations stay clean.
   - Index small child chunks (~300 tokens) pointing to \`parent_id\` (~1,200-token section) so retrieval is precise while generation receives full surrounding context.

4. Deterministic IDs & Quality Gates
   - Key chunks as \`hash(doc_id, element_type, section_path, chunk_index, content_hash)\` for incremental diffing.
   - Track automated QA checks: % mid-sentence cuts, % orphaned table rows, token distribution p50/p95, and recall@5 on golden QA pairs.`,
    evaluationChecklist: [
      'Uses structure-aware parsing to separate prose, tables, headings, and code blocks',
      'Preserves table headers (and optional summary) when row-splitting oversized tables',
      'Prevents mid-fence/mid-sentence breaks and bounds overlap thoughtfully',
      'Attaches contextual section breadcrumbs and parent_id for small-to-big retrieval',
      'Defines measurable chunk quality checks tied to downstream retrieval recall',
    ],
  },
  {
    id: 'AI-003',
    slug: 'vector-similarity-cosine-dot-product-tradeoffs',
    title: 'Vector similarity & cosine/dot-product trade-offs',
    difficulty: 'Easy',
    sprintDay: 3,
    topic: 'Foundations & Structured Data',
    roleFocus: 'Apple AiDP Software Engineer: AI',
    companies: ['Apple', 'Google', 'Amazon'],
    prompt:
      'Your ranking service stores 50M 1,536-dimensional embeddings and currently computes exact L2 distance across unnormalized vectors, causing latency spikes and relevance complaints on short vs. long documents. Explain when to use cosine similarity, dot product, and Euclidean (L2) distance, how vector normalization interacts with ANN indexes (HNSW/IVF), and how quantization affects recall.',
    constraints: [
      'Must serve p99 nearest-neighbor queries in < 40 ms at 50M vectors (1,536-dim FP32 baseline = ~307 GB raw).',
      'Must justify memory savings and recall loss trade-offs for FP32 vs. FP16 vs. INT8 scalar quantization vs. PQ.',
      'Must detect and handle zero-norm vectors safely without producing NaN similarity scores.',
      'Must explain when vector magnitude carries legitimate signal (e.g., popularity/engagement) vs. document-length noise.',
    ],
    starterNotes: `## AI-003: Vector Similarity & ANN Trade-offs Notes

### 1. Cosine vs. Dot Product (IP) vs. L2 Distance
- Mathematical relationship on unit-normalized vectors:
- When magnitude matters vs. should be removed:

### 2. Memory Footprint Math (50M × 1,536 dims)
- FP32:
- FP16 / BF16:
- INT8 Scalar Quantization / Product Quantization (PQ):

### 3. ANN Indexing & Latency Budget (<40 ms p99)
- HNSW vs. IVF-PQ vs. DiskANN:
- Re-ranking / oversampling strategy to recover recall:

### 4. Numerical Safety & Zero-Norm Guardrails
`,
    hints: [
      'For L2-normalized unit vectors (||a|| = ||b|| = 1), cosine similarity equals dot product, and squared L2 distance equals 2 - 2*(a·b) — so all three induce the exact same ranking.',
      'Check the raw RAM footprint: 50M × 1536 × 4 bytes ≈ 307 GB before HNSW graph overhead (~1.3–1.8×). That drives quantization choices immediately.',
      'Fastest high-recall pattern: search compressed vectors (SQ8/PQ) with oversampling (e.g., top-200), then exact-rescore with FP16/FP32 on disk/RAM to return top-20.',
    ],
    referenceApproach: `1. Metric Equivalence & Selection
   - Cosine: \`(a·b)/(||a||·||b||)\`. Direction-only; ideal for text embeddings where raw length shouldn't skew similarity.
   - Dot Product (IP): \`a·b\`. Faster (no norm division) and preserves magnitude when trained for MIPS (e.g., popularity-weighted recommenders). On unit-normalized embeddings, IP == Cosine identically.
   - L2 (Euclidean): \`||a - b||\`. For unit vectors, \`||a-b||² = 2(1 - cos(a,b))\`, giving identical rank order; for unnormalized vectors, penalizes norm mismatches heavily.

2. Memory Footprint at 50M × 1,536 dims
   - FP32: 50M × 1536 × 4B ≈ 307 GB raw (~450–550 GB with HNSW edges).
   - FP16: ~154 GB raw (minimal recall drop, ~0.1–0.3%).
   - INT8 Scalar Quantization (SQ8): ~77 GB raw (~97–99% recall@10 with rescoring).
   - Product Quantization (e.g., PQ96 / 1B per subspace): ~4.8 GB raw, huge throughput win, requires exact rescoring to maintain high precision.

3. Serving Architecture for <40 ms p99
   - Pre-normalize embeddings on ingest (guarding \`norm < 1e-12\` by dropping or flagging zero-vectors so cosine never emits NaN).
   - Run sharded HNSW + SQ8 (or IVF-PQ / DiskANN on NVMe) using Inner Product SIMD (AVX-512/NEON).
   - Two-stage retrieval: ANN fetches top-150 candidates in ~12 ms, then rescore with memory-mapped FP16 vectors in ~5 ms to emit top-20.

4. Operational Gotchas
   - Never mix normalized and unnormalized vectors or vectors from different embedding models in the same index space.
   - Monitor \`recall@k\` vs. exact brute-force on a sampled 5K query set whenever tuning \`efSearch\`, \`nprobe\`, or quantization codebooks.`,
    evaluationChecklist: [
      'Correctly proves equivalence of cosine, IP, and L2 ranking on unit-normalized vectors',
      'Identifies concrete scenarios where magnitude is useful signal vs. harmful noise',
      'Accurately computes 50M × 1,536 memory footprints across FP32, FP16, SQ8, and PQ',
      'Designs two-stage ANN + exact rescore retrieval to hit <40 ms p99 latency',
      'Addresses zero-norm NaN guards and embedding-model version isolation',
    ],
  },
  {
    id: 'AI-004',
    slug: 'structured-json-outputs-schema-validation',
    title: 'Structured JSON outputs & schema validation',
    difficulty: 'Easy',
    sprintDay: 4,
    topic: 'Foundations & Structured Data',
    roleFocus: 'Forward Deployed Engineer – AI',
    companies: ['Salesforce', 'Microsoft', 'Google'],
    prompt:
      'A production ETL job uses an LLM to extract structured invoice fields (vendor, currency, line items, tax, totals, due date) from messy emails and OCR text into a strict warehouse table. About 4% of calls fail due to markdown code fences, missing keys, invalid ISO currencies, or hallucinated math totals. Design a zero-corruption structured extraction and validation layer.',
    constraints: [
      'Malformed or hallucinated LLM outputs must never be inserted into the gold invoices table (0% schema violation tolerance).',
      'Cross-field business invariants (e.g., sum(line_items.amount) + tax == total within $0.02) must be validated post-parse.',
      'Auto-repair retry loops must be capped at 2 attempts before routing to a human review queue.',
      'Prompt-schema drift between Python/Pydantic definitions and warehouse DDL must be caught automatically in CI.',
    ],
    starterNotes: `## AI-004: Structured JSON Outputs & Validation Notes

### 1. Strict Schema Contract
- JSON Schema / Pydantic model & constrained decoding settings:
- Handling optional/nullable fields ("null over fabricate"):

### 2. Two-Layer Validation (Syntax + Business Invariants)
- Structural checks (types, enums, regex dates/ISO codes):
- Semantic/math checks (totals, positive quantities, due >= invoice date):

### 3. Bounded Repair Loop & Escalation
- Passing structured validation errors back to the model:
- Retry cap & confidence-gated human review queue:

### 4. Schema Evolution & Warehouse Contract Testing
`,
    hints: [
      'Prefer provider-native constrained decoding / strict JSON Schema mode (setting `additionalProperties: false` and nullable unions) over regex-stripping markdown fences.',
      'Syntax validity does NOT guarantee data validity — always run deterministic cross-field invariant checks after Pydantic parsing.',
      'When sending a validation error back for repair, include only the failing JSON path and expected rule so the retry stays cheap and deterministic.',
    ],
    referenceApproach: `1. Contract-First Decoding
   - Define the canonical invoice schema once (Pydantic v2 / JSON Schema with \`additionalProperties: false\`, explicit ISO-4217 currency enum, ISO-8601 date format, and nullable fields for genuinely absent values).
   - Enable native structured outputs / grammar-constrained decoding so the sampler masks invalid tokens during generation. Explicitly instruct "return null if absent; never guess."

2. Multi-Layer Post-Generation Validation
   - Layer 1 (Syntactic/Schema): Strict Pydantic validation with coercion disabled for critical fields (reject strings like "$1,200" where numeric cents/Decimal expected).
   - Layer 2 (Semantic/Cross-Field): Deterministic checks in code: \`abs(sum(items) + tax - total) <= 0.02\`, \`due_date >= invoice_date\`, known vendor ID lookup, and non-negative unit prices.
   - Layer 3 (Provenance): Require optional \`evidence_span\` substring quotes per high-risk field to verify values exist in the source text.

3. Bounded Repair & Quarantine
   - If Layer 1 or Layer 2 fails, run at most 2 repair calls passing the compact error list (field path + rule violated) rather than re-explaining the whole task.
   - If still failing, write raw payload, source document ID, validation errors, and prompt/schema version to \`invoices_quarantine\` for human review. Never commit partial bad rows to gold.

4. Drift Prevention & Metrics
   - Export JSON Schema in CI and diff against warehouse DDL / dbt contract tests.
   - Track first-pass valid %, repair-recovered %, quarantine %, and per-field null rate drift.`,
    evaluationChecklist: [
      'Uses native strict JSON Schema / constrained decoding with explicit nullability',
      'Separates syntactic schema validation from deterministic cross-field business invariants',
      'Caps self-repair retries at <=2 attempts with targeted error feedback',
      'Quarantines unresolved failures cleanly so gold tables maintain 0% corruption',
      'Syncs extraction schema with warehouse DDL via CI contract checks',
    ],
  },
  {
    id: 'AI-005',
    slug: 'token-budgeting-llm-cost-estimation',
    title: 'Token budgeting & LLM cost estimation',
    difficulty: 'Medium',
    sprintDay: 5,
    topic: 'Foundations & Structured Data',
    roleFocus: 'Apple AiDP Software Engineer: AI',
    companies: ['Apple', 'Amazon', 'Google'],
    prompt:
      'Your team plans to roll out an AI ticket-summarization and drafting assistant to 40,000 daily active support agents (averaging 25 requests/day). Build a token budgeting framework, compute monthly cost drivers across input/output/cached tokens, and design per-tenant runtime guardrails to prevent runaway bills from looping prompts or huge attachments.',
    constraints: [
      'Must model 1M requests/day separating uncached input, cached prefix input, and output tokens (output is 3–5× more expensive).',
      'Hard monthly budget ceiling of $45,000 requires concrete levers (prompt caching, context trimming, max_tokens caps, model tiering).',
      'Single runaway tenant or agent loop must be throttled within 60 seconds without impacting healthy tenants.',
      'Context window assembly must prioritize system rules + latest user query + top-ranked evidence when truncating.',
    ],
    starterNotes: `## AI-005: Token Budgeting & Cost Estimation Notes

### 1. Unit Economics Model (1M req/day = 30M req/month)
- Avg system prompt + tool schemas (cacheable):
- Avg retrieved context / history (uncached input):
- Avg output tokens & price ratio:

### 2. Priority-Based Context Packing Algorithm
- Fixed budget allocation across system, tools, evidence, history:
- Eviction / summarization order when over budget:

### 3. Cost-Reduction Levers to Hit <= $45K/mo
- Prompt caching savings:
- Model routing & output caps:

### 4. Per-Tenant Quota & Runaway Circuit Breaker
`,
    hints: [
      'Output tokens typically cost 3–5× input tokens — bounding `max_tokens` and asking for concise structured outputs often yields bigger savings than trimming 200 input tokens.',
      'Keep static instructions and tool definitions identically ordered at the very start of the prompt to maximize prefix prompt-cache hit rates (often 50–90% discount on those tokens).',
      'Track token spend in a sliding-window Redis counter per `(tenant_id, workflow)` with soft warnings (80%) and hard graceful degradation (100% -> smaller model or cached fallback).',
    ],
    referenceApproach: `1. Transparent Unit-Economics Math (30M req/month)
   - Example baseline (assuming mid-tier pricing e.g., $0.60/1M input, $2.40/1M output, $0.15/1M cached input):
     - System + tools prefix (1,200 tokens): 36B tokens/mo. Uncached = $21,600; with 90% prefix cache hit = ~$6,480.
     - Dynamic context + thread history (1,800 tokens): 54B tokens/mo = $32,400.
     - Output (300 tokens): 9B tokens/mo = $21,600.
     - Total naive ≈ $75.6K/mo (over $45K ceiling!).
   - With prefix caching (-$15K), routing 70% simple summaries to a small/fast model (-$20K), and history compaction to 1,000 tokens (-$14K), projected spend drops to ~$26K–$34K/mo with headroom.

2. Deterministic Context Packer
   - Reserve hard token slots: System+Tools (fixed), User Query (guaranteed), Output Reserve (\`max_tokens\`), then fill Remaining = RAG evidence (ranked by score) + recent thread turns (newest first; older turns compressed into rolling summary).
   - Never silently truncate the end of the prompt where the user question or closing JSON instructions sit.

3. Runtime Tenant Guardrails & Circuit Breakers
   - Enforce per-request caps (\`max_input_tokens\`, \`max_output_tokens\`, max loop turns).
   - Maintain per-tenant/per-user sliding-window token budgets (1-min, 1-hr, daily) in Redis.
   - At 80% budget: emit FinOps alert and auto-trim retrieved k from 8 to 4. At 100%: downgrade to cheaper model tier or fail gracefully with clear message — isolating noisy neighbors in <60 s.

4. FinOps Telemetry
   - Emit structured billing events per call: \`tenant_id, workflow, model, input_tokens, cached_tokens, output_tokens, est_cost_usd, latency_ms\`.`,
    evaluationChecklist: [
      'Breaks monthly spend cleanly into uncached input, cached prefix input, and output tokens',
      'Uses deterministic slot-based context packing without truncating instructions or user query',
      'Quantifies realistic levers (prefix caching, model tiering, compaction, output caps) under $45K',
      'Defines per-tenant sliding-window quotas with 60s circuit breaker isolation',
      'Logs per-call FinOps attribution metadata for chargeback and anomaly detection',
    ],
  },
  {
    id: 'AI-006',
    slug: 'prompt-versioning-regression-safety',
    title: 'Prompt versioning & regression safety',
    difficulty: 'Medium',
    sprintDay: 6,
    topic: 'Foundations & Structured Data',
    roleFocus: 'Salesforce Data Engineering / Agentforce',
    companies: ['Salesforce', 'Microsoft', 'Google'],
    prompt:
      'Multiple engineers are hot-editing system prompts directly in database configs across 14 production workflows. Last week a two-line wording tweak improved tone on FAQ replies but silently broke JSON parsing on escalation routing by 11%. Design a Git-backed prompt registry, immutable versioning workflow, and CI regression gate.',
    constraints: [
      'Every production response must be traceable to an exact immutable prompt_version hash, model_id, temperature, and tool-schema version.',
      'Zero prompt edits may hit production traffic without passing an automated regression suite across at least 100 golden cases per workflow.',
      'Instant rollback to the previous known-good prompt version must complete in < 30 seconds without redeploying application code.',
      'Template variable mismatches (e.g., missing `{{customer_tier}}`) must fail at build/CI time, never at runtime.',
    ],
    starterNotes: `## AI-006: Prompt Versioning & Regression Safety Notes

### 1. Prompt Artifact Schema & Storage
- What constitutes an immutable "Prompt Bundle"?
- Naming / semver / content-hash convention:

### 2. Environment Promotion & <30s Rollback
- Labels/aliases (\`dev\`, \`staging\`, \`canary\`, \`prod\`) vs. hardcoded versions:
- Client caching + atomic pointer flip for rollback:

### 3. CI/CD Validation & Regression Gates
- Static checks (template variables, token ceiling, PII placeholders):
- Behavioral evals (schema pass rate, routing accuracy, latency delta):

### 4. Production Telemetry & Drift Attribution
`,
    hints: [
      'Treat a prompt as an immutable bundle: template text + required input variable schema + model params (model, temp, top_p) + output JSON schema + content SHA.',
      'Decouple code deploys from prompt releases using mutable environment pointers (`prod -> v14`) cached with short TTL or pub/sub invalidation for <30 s rollback.',
      'Block merges in CI on per-slice regressions — global averages hide a 2% overall dip that is actually an 11% failure spike on the escalation workflow.',
    ],
    referenceApproach: `1. Immutable Prompt Bundle Format
   - Store prompts in Git (YAML/Markdown + JSON Schema) as versioned bundles containing: \`prompt_id\`, \`semver\`, \`content_sha\`, \`messages[]\`, \`input_variables_schema\`, \`model_config\`, and \`output_schema_ref\`.
   - Never mutate an existing version row; any character change creates a new immutable artifact.

2. CI Static & Regression Gates
   - Static checks: validate Jinja/Handlebars placeholders match typed caller contracts, confirm system prompt fits token budget, verify no hardcoded API keys or customer PII in few-shot examples.
   - Eval checks: execute the candidate bundle against >=100 golden cases sliced by intent (FAQ, escalation, billing, edge cases). Gate merges on: 100% JSON schema validity, <=1% regression on *any* critical slice, and p95 latency/cost within thresholds.

3. Alias-Based Serving & Instant Rollback
   - Application resolves \`get_prompt("escalation_router", env="prod")\` via an immutable registry pointer (\`prod -> sha:a8f2...\`) backed by Redis/edge cache with 15s TTL + pub/sub bust.
   - Rollout order: \`staging\` -> \`canary (5% traffic)\` -> \`prod (100%)\`. Rollback flips the pointer back to \`v13\` atomically in <5 seconds with zero code deploy.

4. Full Lineage in Logs
   - Every inference event persists \`prompt_id\`, \`prompt_sha\`, \`model_id\`, \`params\`, and \`eval_cohort\`, enabling exact incident reconstruction and A/B comparisons.`,
    evaluationChecklist: [
      'Defines immutable prompt bundles combining text, variables schema, model params, and output schema',
      'Enforces static template-variable validation in CI to eliminate runtime missing-key bugs',
      'Requires per-slice golden regression testing so averages cannot mask critical workflow breaks',
      'Uses pointer/alias promotion with short TTL/pub-sub invalidation for <30 s rollback',
      'Logs exact prompt_sha + model_id lineage on every production trace',
    ],
  },
  {
    id: 'AI-007',
    slug: 'pii-redaction-governance-before-llm-calls',
    title: 'PII redaction & governance before LLM calls',
    difficulty: 'Medium',
    sprintDay: 7,
    topic: 'Foundations & Structured Data',
    roleFocus: 'Apple AiDP Software Engineer: AI',
    companies: ['Apple', 'Salesforce', 'Amazon'],
    prompt:
      'Customer support transcripts and warehouse exports contain SSNs, credit cards, emails, phone numbers, medical IDs, and internal account numbers. Design a reversible PII redaction and governance gateway placed strictly before every external LLM API call, supporting GDPR deletion and full auditability.',
    constraints: [
      'Zero raw SSN, PAN (Luhn-valid card number), or API secret strings may cross the external LLM boundary.',
      'Reversible placeholders (e.g., `<EMAIL_1>`) must rehydrate accurately only for authorized callers and never leak across concurrent requests or tenants.',
      'All gateway inspection overhead must add <= 25 ms p95 per request.',
      'Prompt/response audit logs stored for compliance must retain zero unredacted PII after tenant retention or GDPR right-to-erasure triggers.',
    ],
    starterNotes: `## AI-007: PII Redaction & Governance Gateway Notes

### 1. Defense-in-Depth Detection Pipeline (<= 25 ms p95)
- Deterministic regex/checksum detectors (Luhn, SSN, secrets):
- Lightweight NER / dictionary matchers for names & addresses:

### 2. Scoped Reversible Tokenization Vault
- Per-request ephemeral mapping (never shared across tenants!):
- Rehydration boundary & RBAC check before returning to caller:

### 3. Policy Enforcement, Prompt Injection & Data Residency
- Fail-closed behavior on scanner timeout/error:
- Zero-data-retention (ZDR) API contracts & regional routing:

### 4. Audit Logging & GDPR Erasure
`,
    hints: [
      'Combine high-precision deterministic detectors (regex + Luhn checksum for cards + entropy checks for secrets) with fast local NER (e.g., Presidio/ONNX DeBERTa-small) to stay under 25 ms p95.',
      'Store the placeholder-to-plaintext token map strictly in request-scoped memory (or tenant-keyed short-TTL encrypted Redis) so `<EMAIL_1>` from Tenant A can never rehydrate inside Tenant B.',
      'Fail closed: if the PII scanner times out or throws, block the external LLM call rather than silently forwarding raw text.',
    ],
    referenceApproach: `1. Layered PII Detection (Fast Path <= 25 ms p95)
   - Stage 1 (~2 ms): Compiled regex + validators — Luhn checksum for payment cards, SSN pattern rules, email/phone E.164, high-entropy API keys/JWTs, and tenant-specific account ID formats.
   - Stage 2 (~12–18 ms): Quantized ONNX local NER model for unstructured names, street addresses, and org-sensitive entities, running in-process/sidecar with no external hop.
   - Stage 3: Policy engine classifies entities by tenant sensitivity (BLOCK, MASK_IRREVERSIBLE, TOKENIZE_REVERSIBLE).

2. Request-Scoped Reversible Tokenization
   - Replace sensitive spans deterministically within the single request: \`"john@acme.com" -> "<EMAIL_1>"\`. Duplicate mentions share the same token so the LLM preserves coreference ("follow up with <EMAIL_1>").
   - Hold the lookup vault exclusively in request-scoped memory (or KMS-encrypted, tenant-namespaced ephemeral store with TTL = request lifetime).
   - Rehydrate placeholders *after* LLM output returns only if caller RBAC permits \`pii:read\`; verify the LLM didn't invent fake tokens like \`<EMAIL_9>\`.

3. Governance, Fail-Closed & Compliance
   - Fail-closed rule: scanner crash or timeout rejects the egress call and logs a security event.
   - Enforce regional/ZDR routing (EU tenant -> EU endpoint; no provider training retention).
   - Audit logs record rule IDs triggered, entity *counts* and types (e.g., \`EMAIL:2, CARD:1\`), model ID, and policy decision — never raw PII text.
   - Crypto-shredding per tenant KMS key guarantees GDPR erasure reaches backups and logs cleanly.`,
    evaluationChecklist: [
      'Pairs checksum/regex detectors (Luhn, secrets, SSN) with fast local NER inside 25 ms p95',
      'Uses deterministic per-request tokens preserving coreference without cross-tenant leakage',
      'Fails closed on scanner errors/timeouts so raw PII never egresses',
      'Rehydrates outputs strictly behind caller RBAC checks and handles hallucinated tokens',
      'Logs entity counts/policy metadata only and supports GDPR deletion / ZDR routing',
    ],
  },

  // =========================================================================
  // DAYS 8–14: RAG & LAKEHOUSE INTEGRATION
  // =========================================================================
  {
    id: 'AI-008',
    slug: 'incremental-document-ingestion-iceberg-warehouse',
    title: 'Incremental document ingestion into Iceberg/warehouse tables',
    difficulty: 'Medium',
    sprintDay: 8,
    topic: 'RAG & Lakehouse Integration',
    roleFocus: 'Salesforce Data Engineering / Agentforce',
    companies: ['Salesforce', 'Amazon', 'Google'],
    prompt:
      'Your lakehouse ingests 200K new or updated enterprise docs/day (plus 15K deletes and ACL updates) from S3, SharePoint, and Confluence into Apache Iceberg tables that feed downstream RAG vector indexes. Design an incremental CDC-style ingestion pipeline so you never rescan the entire corpus daily.',
    constraints: [
      'Hard deletions and ACL revocations in source systems must propagate to both Iceberg gold chunks and the vector index within 15 minutes.',
      'Re-running the ingestion job on the same event window must produce zero duplicate rows in `doc_chunks`.',
      'Must support time-travel replay so an embedding model bug can re-derive chunks as of any prior Iceberg snapshot ID.',
      'Small-file explosion from 15-minute micro-batches must be avoided via scheduled compaction and snapshot expiration.',
    ],
    starterNotes: `## AI-008: Incremental Document Ingestion into Iceberg Notes

### 1. Bronze / Silver / Gold Iceberg Table Design
- \`raw_doc_events\` (bronze):
- \`doc_current\` (silver):
- \`doc_chunks_gold\` (gold with ACLs + content_hash):

### 2. Handling Inserts, Updates, Hard Deletes & ACL-Only Changes
- Decoupling ACL updates from expensive re-embedding:
- Tombstone propagation to vector index within 15 min:

### 3. Watermarks, Idempotent MERGE & Time-Travel
- Checkpoint cursor & Iceberg snapshot diffing:

### 4. Compaction & Small-File Maintenance
`,
    hints: [
      'Separate `content_hash` from `acl_hash`! When only document permissions change, update vector metadata directly without paying to re-chunk or re-embed the text.',
      'Store an explicit `is_deleted` tombstone (plus `source_version` / `updated_at` watermark) before physically deleting rows so downstream vector index consumers observe the delete reliably.',
      'Use Iceberg `incremental_read` between `last_committed_snapshot_id` and `current_snapshot_id` to drive vector upsert/delete batches deterministically.',
    ],
    referenceApproach: `1. Medallion Iceberg Schema
   - Bronze (\`raw_doc_events\`): Append-only event log partitioned by \`ingest_date\` storing \`doc_id, source_system, op (upsert|delete|acl_update), source_version, payload_uri, acl_groups[], event_ts\`.
   - Silver (\`docs_current\`): Latest state per \`doc_id\` via idempotent \`MERGE INTO\` guarded by \`source_version > target.source_version\`, storing \`content_hash\` and \`acl_hash\` separately.
   - Gold (\`doc_chunks\`): Chunked rows keyed by \`(doc_id, chunk_id)\` storing \`text, section_path, acl_groups[], content_hash, model_version, is_deleted, updated_at\`.

2. Smart Diffing (Avoid Needless Re-Embedding)
   - If \`op == 'delete'\`: emit tombstones for all active \`chunk_id\`s of that \`doc_id\`. Downstream sync deletes them from the vector index within the 15-min SLA.
   - If \`acl_hash\` changed but \`content_hash\` did NOT: execute a metadata-only patch in the vector index — zero LLM/embedding cost!
   - Only when \`content_hash\` changed: re-chunk, diff chunk hashes, delete removed chunks, and embed only net-new chunks.

3. Snapshot-Driven Vector Sync & Time-Travel
   - Track \`last_synced_snapshot_id\` in a control table. Each micro-batch reads Iceberg incremental changes (\`from-snapshot-id\` -> \`to-snapshot-id\`).
   - Reruns are completely idempotent (upsert by \`chunk_id\`, delete by tombstone). Rebuilding a new embedding model reads the exact Iceberg snapshot AS OF a given timestamp.

4. Table Hygiene
   - Run scheduled \`rewrite_data_files\` bin-pack compaction (128–256 MB Parquet files), orphan file cleanup, and snapshot expiration (e.g., retain 14 days for replay).`,
    evaluationChecklist: [
      'Uses Bronze/Silver/Gold Iceberg layout with monotonic source_version guards for idempotency',
      'Separates content_hash from acl_hash so permission changes skip re-embedding',
      'Propagates hard deletes via tombstones to vector index within 15-minute SLA',
      'Drives downstream sync using Iceberg incremental snapshot IDs for exact replayability',
      'Includes compaction/bin-packing and snapshot expiration to prevent small-file sprawl',
    ],
  },
  {
    id: 'AI-009',
    slug: 'idempotent-batch-reruns-partition-replacement-ai-features',
    title: 'Idempotent batch reruns & partition replacement for AI features',
    difficulty: 'Medium',
    sprintDay: 9,
    topic: 'RAG & Lakehouse Integration',
    roleFocus: 'Apple AiDP Software Engineer: AI',
    companies: ['Apple', 'Salesforce', 'Amazon'],
    prompt:
      'A nightly batch job computes customer propensity features, LLM-generated call summaries, and embeddings partitioned by `ds` (YYYY-MM-DD). Twice last month an Airflow retry caused duplicate rows in `ai_features_daily`, corrupting RAG recency ranking and training data joins. Design an atomic, idempotent partition-replacement and backfill pattern.',
    constraints: [
      'Any task retry or manual backfill of `ds=2026-04-10` must leave exactly one clean copy of that partition with zero duplicates.',
      'Downstream readers must never observe a half-written or empty partition during recomputation.',
      'Expensive LLM summary/embedding steps must reuse already-computed outputs for unchanged `(entity_id, input_hash, model_version)` across reruns.',
      'Partial backfills across 14 historical dates must not overwrite unrelated partitions.',
    ],
    starterNotes: `## AI-009: Idempotent Batch Reruns & Partition Replacement Notes

### 1. Atomic Write Pattern (Write-Audit-Publish / Swap)
- Staging table / Iceberg branch / dynamic partition overwrite:
- Preventing half-written reads:

### 2. Idempotency & LLM Cost Reuse Across Retries
- Persistent cache table keyed by \`(entity_id, input_hash, prompt_ver, model_ver)\`:

### 3. Data Quality Audits Before Publish
- Null checks, duplicate PK gate, row-count anomaly, vector norm check:

### 4. Safe Multi-Day Backfill Mechanics
`,
    hints: [
      'Never use `INSERT INTO` without clearing or swapping! Use Write-Audit-Publish (WAP) on an Iceberg/Delta branch or `INSERT OVERWRITE` with dynamic partition overwrite mode.',
      'Even when replacing a partition atomically, avoid paying for LLM inference twice on a retry by looking up a content-addressed cache keyed by `(input_hash, prompt_sha, model_id)`.',
      'Pin source reads to explicit event-date boundaries (`ds`) and snapshot timestamps rather than `CURRENT_TIMESTAMP()` so backfills are reproducible.',
    ],
    referenceApproach: `1. Write-Audit-Publish (WAP) Atomic Partition Swap
   - Step 1 (Write): Compute partition \`ds={{ ds }}\` into an isolated staging branch/table (e.g., Iceberg WAP branch \`audit_ds_2026_04_10\` or \`replaceWhere = "ds = '2026-04-10'"\`). Live readers continue seeing the prior committed snapshot untouched.
   - Step 2 (Audit): Run blocking checks on the staged partition: unique PK \`(ds, entity_id)\`, row count within ±20% of 7-day rolling median, zero NaN/zero-norm vectors, JSON summary schema 100% valid, and non-null critical features.
   - Step 3 (Publish): Fast-forward/atomic metadata commit replaces ONLY partition \`ds\`. On audit failure, abort and leave the previous partition intact (or alert cleanly).

2. Deterministic Backfills (Zero Clock Drift)
   - Drive every transform exclusively from the Airflow logical parameter \`ds\` and pinned upstream snapshot IDs — never \`NOW()\` or mutable "latest" tables.

3. Content-Addressed AI Inference Cache
   - Before calling the LLM/embedding API, left-join staged inputs against \`ai_inference_cache(input_hash, prompt_sha, model_id) -> output_json, embedding\`.
   - On a retry triggered by a downstream write failure, ~99–100% of inferences hit cache, turning a $400 rerun into $0 and finishing in seconds.

4. Vector Index Cutover Alignment
   - Tag published vector batches with \`partition_ds\` and \`run_id\`; swap/delete old vectors for that \`ds\` atomically only after Iceberg Publish succeeds.`,
    evaluationChecklist: [
      'Uses atomic WAP / branch-audit-publish or replaceWhere so readers never see partial partitions',
      'Replaces only targeted ds partitions without disturbing adjacent dates',
      'Blocks publish on automated PK uniqueness, count-anomaly, schema, and vector-norm audits',
      'Eliminates duplicate LLM spend during retries via content-addressed inference cache',
      'Eliminates non-deterministic NOW() reads so historical backfills are exact',
    ],
  },
  {
    id: 'AI-010',
    slug: 'metadata-filtering-tenant-isolation-vector-search',
    title: 'Metadata filtering & tenant isolation in vector search',
    difficulty: 'Medium',
    sprintDay: 10,
    topic: 'RAG & Lakehouse Integration',
    roleFocus: 'Salesforce Data Engineering / Agentforce',
    companies: ['Salesforce', 'Microsoft', 'Amazon'],
    prompt:
      'A multi-tenant B2B RAG platform serves 5,000 enterprise tenants ranging from 500 docs (SMB) to 20M docs (Fortune 500), plus document-level RBAC groups (`role:finance`, `region:eu`). A single naive global HNSW index with post-filtering is returning 0 results for small tenants and poses a cross-tenant data-leak risk. Design a secure, fast filtering architecture.',
    constraints: [
      'Zero cross-tenant leakage under any bug, malformed query filter, or missing filter parameter (defense in depth).',
      'Small tenants (< 5K docs) must still achieve high recall (> 98%) rather than empty top-k results after filtering.',
      'Document-level ACL checks must execute before content leaves retrieval and reaches the LLM context window.',
      'Huge tenants (20M docs) must not starve memory or degrade latency for SMB tenants (noisy-neighbor isolation).',
    ],
    starterNotes: `## AI-010: Metadata Filtering & Tenant Isolation Notes

### 1. Multi-Tenant Physical Isolation Tiers
- Pool / silo / tiered-index strategy (SMB vs. Enterprise whales):
- Mandatory tenant_id enforcement layer (auth JWT -> retrieval proxy):

### 2. Pre-Filtering vs. Filtered-HNSW vs. Post-Filtering
- Why post-filtering fails on selective filters (e.g., 0.1% SMB tenant):
- When to fall back to exact brute-force scan inside a tenant partition:

### 3. Document-Level RBAC Enforcement
- Compact ACL group bitmaps/arrays & query-time intersection:
- Handling stale ACL revocations (secondary DB check?):

### 4. Adversarial Isolation Testing
`,
    hints: [
      'Never rely on the LLM or prompt to pass `tenant_id`! Inject `tenant_id` and verified `user_acl_groups` inside the trusted retrieval microservice from the signed auth token.',
      'Tiered topology wins: small tenants share a partitioned store (or namespace with exact flat scan when <10K vectors); giant tenants get dedicated physical shards/collections.',
      'Pre-filtering beats post-filtering for selective predicates; inside HNSW, use adaptive filtered traversal that switches to exact scan when estimated filter selectivity drops below ~1–2%.',
    ],
    referenceApproach: `1. Defense-in-Depth Tenant Isolation
   - Auth-derived context: API gateway verifies JWT and attaches signed \`{ tenant_id, user_groups[], region }\`. The retrieval service refuses any query missing a verified \`tenant_id\` (never accepted from LLM tool args).
   - Tiered physical isolation:
     - Enterprise ("whale") tenants (>2M vectors): dedicated index/namespace/cluster with isolated compute & KMS key (prevents noisy neighbors).
     - SMB/Mid-market tenants: tenant-keyed namespaces/partitions (e.g., pgvector/Qdrant tenant shards) so cross-tenant vector distance is structurally impossible in HNSW traversal.

2. Adaptive Filtering Strategy (Solving Empty Top-K)
   - Never use fixed \`top_k=20\` post-filtering — a 0.05% tenant match rate returns 0 rows.
   - Use **pre-filter / exact scan** when the matching candidate set (e.g., \`tenant_id + acl_groups\`) is small (<20K vectors): exact cosine scan takes <5 ms with 100% recall!
   - Use **filtered HNSW (ACORN / inline bitset filter)** when matching set is large (>20K vectors), switching dynamically to exact fallback if HNSW returns fewer than \`k\`.

3. Document-Level ACL Verification
   - Index \`acl_principals[]\` (hashed group/user IDs, capped or group-flattened) for fast pre-filtering.
   - For ultra-sensitive documents, perform a secondary synchronous permission lookup against the authoritative DB on the final top-20 chunk IDs right before returning to the LLM (eliminates replication-lag leaks).

4. Automated Security Tests
   - CI canary suite injects unique secret canary docs per tenant and asserts zero cross-tenant hits across malformed filters, empty group lists, and adversarial prompts.`,
    evaluationChecklist: [
      'Derives tenant_id and ACL groups exclusively from verified auth context, never LLM arguments',
      'Uses tiered physical isolation (dedicated shards for whales, tenant-partitioned for SMB)',
      'Explains why post-filtering breaks small tenants and switches adaptively to pre-filter/exact scan',
      'Combines indexed ACL filtering with authoritative check for high-sensitivity revocations',
      'Defines adversarial cross-tenant canary tests in CI',
    ],
  },
  {
    id: 'AI-011',
    slug: 'hybrid-search-bm25-dense-vector',
    title: 'Hybrid search (BM25 + dense vector)',
    difficulty: 'Medium',
    sprintDay: 11,
    topic: 'RAG & Lakehouse Integration',
    roleFocus: 'Forward Deployed Engineer – AI',
    companies: ['Google', 'Salesforce', 'Amazon'],
    prompt:
      'Pure dense vector search works well for conceptual questions ("how do I rotate expired certs?") but misses exact product SKUs (`ERR-4092-B`, `INV-88210`), SQL column names, and acronyms. Design a hybrid retrieval pipeline fusing BM25 lexical search with dense vector search, including score fusion, query routing, and offline recall evaluation.',
    constraints: [
      'Exact alphanumeric codes (`ERR-4092-B`), snake_case column names, and camelCase identifiers must tokenize cleanly without being mangled by stemming.',
      'BM25 scores (unbounded, e.g., 0–35) and cosine scores (bounded, e.g., -1 to 1) must be fused without one retriever silently dominating the other.',
      'Combined parallel retrieval latency must stay within 60 ms p95.',
      'Fusion weights/parameters must be validated quantitatively on a labeled eval set using Recall@K and MRR/NDCG.',
    ],
    starterNotes: `## AI-011: Hybrid Search (BM25 + Dense Vector) Notes

### 1. Lexical Analyzer Tuning (BM25)
- Why default English stemming breaks SKUs / error codes / column names:
- Multi-field analyzer setup (exact keyword field + stemmed text field):

### 2. Score Fusion: RRF vs. Weighted Linear Combination
- Reciprocal Rank Fusion formula: \`1 / (k + rank_i)\`
- Min-max / Z-score normalization pitfalls:

### 3. Parallel Execution & Latency Budget (<= 60 ms p95)
- Candidate depth (e.g., top-50 BM25 + top-50 dense):
- Graceful fallback if one backend times out:

### 4. Evaluation & Tuning (Recall@10, MRR, NDCG@5)
`,
    hints: [
      'Reciprocal Rank Fusion (RRF) with `k=60` is robust out of the box because it depends only on ordinal rank — immune to BM25 vs. cosine scale mismatches.',
      'For code, SKUs, and column names, index a dedicated exact/sub-token field (whitespace/symbol splitter, lowercase, no Porter stemmer) alongside a standard prose analyzer.',
      'Run BM25 and dense queries concurrently with tight per-branch timeouts so hybrid search adds almost zero serial latency.',
    ],
    referenceApproach: `1. Lexical Index Design (BM25)
   - Store dual fields: \`body_text\` (standard lowercase + stopwords + light stemming) and \`body_exact\` (preserves \`ERR-4092-B\`, \`user_id\`, acronyms; disables stemming; splits optionally on punctuation so both \`ERR-4092-B\` and \`4092\` match).
   - Boost title/heading matches (e.g., \`title^3.0\`, \`code_tokens^2.5\`).

2. Parallel Dual Retrieval
   - Dispatch BM25 (top-50) and dense ANN (top-50) in parallel with a 45 ms budget per leg (identical tenant + ACL filters applied to both legs!).
   - Deduplicate by \`chunk_id\`. If one leg times out or errors, degrade gracefully to the healthy leg and log a flag.

3. Score Fusion Strategy
   - Default baseline: **Weighted Reciprocal Rank Fusion (RRF)**:
     \`score(d) = w_lex / (k + rank_bm25(d)) + w_vec / (k + rank_vec(d))\` with \`k = 60\`.
     RRF requires no per-query calibration and handles unbounded BM25 scores cleanly.
   - Alternative (when calibrated): convex combination of query-level Z-score normalized scores, tuned offline per query class (e.g., identifier-heavy regex queries boost \`w_lex\`, natural-language questions boost \`w_vec\`).

4. Evaluation & Observability
   - Measure Recall@10, MRR, and NDCG@5 separately across 3 query buckets: exact-code/SKU, conceptual prose, and multi-hop/mixed.
   - Compare Dense-only vs. BM25-only vs. Hybrid-RRF before shipping; verify exact-ID Recall@5 rises without hurting conceptual recall.`,
    evaluationChecklist: [
      'Uses custom exact/identifier analyzer alongside prose analyzer so SKUs/error codes are not mangled',
      'Applies identical tenant/ACL filters to both BM25 and dense branches in parallel',
      'Explains RRF vs. normalized linear fusion and avoids raw BM25+cosine addition',
      'Bounds latency <= 60 ms p95 with graceful single-leg timeout fallback',
      'Evaluates Recall@K / MRR / NDCG segmented across lexical, semantic, and mixed queries',
    ],
  },
  {
    id: 'AI-012',
    slug: 'reranking-top-k-precision-tuning',
    title: 'Reranking & top-k precision tuning',
    difficulty: 'Medium',
    sprintDay: 12,
    topic: 'RAG & Lakehouse Integration',
    roleFocus: 'Apple AiDP Software Engineer: AI',
    companies: ['Apple', 'Google', 'Amazon'],
    prompt:
      'Your hybrid retriever achieves 92% Recall@50, yet answer quality suffers because only 1–2 of the top-5 chunks fed to the LLM are genuinely relevant ("lost in the middle" noise + wasted tokens). Design a two-stage retrieve-then-rerank pipeline using a cross-encoder reranker and principled `k`/threshold tuning.',
    constraints: [
      'Reranker stage must add <= 120 ms p95 latency on CPU/GPU serving hardware for a candidate pool of 50 chunks.',
      'Must avoid flooding the LLM with irrelevant boilerplate when *no* retrieved chunk meets the relevance floor ("abstain over hallucinate").',
      'Must enforce chunk diversity (preventing 4 near-duplicate chunks from the same document from consuming all 5 slots).',
      'Context ordering must address the "lost in the middle" effect for final LLM assembly.',
    ],
    starterNotes: `## AI-012: Reranking & Top-k Precision Tuning Notes

### 1. Bi-Encoder vs. Cross-Encoder Economics
- Why first-stage bi-encoders miss fine-grained query-doc interactions:
- Candidate funnel sizing (e.g., 50 -> 5 vs. 100 -> 8):

### 2. Latency Engineering (<= 120 ms p95)
- Batching, truncation (max 512 tokens/pair), ONNX/FP16 GPU serving:
- Caching & skip-rerank fast path:

### 3. Diversity (MMR) & Minimum Score Thresholds
- Deduplication / max-chunks-per-doc cap:
- Abstention when top reranker score < threshold:

### 4. Tuning k & Prompt Ordering
`,
    hints: [
      'A cross-encoder attends jointly over `(query, chunk)` tokens, catching negation ("does NOT apply to EU") that bi-encoders flatten away — making it ideal for narrowing top-50 down to top-5.',
      'Tune the candidate pool size (`N`) and final `k` via a Pareto curve plotting NDCG@k + answer faithfulness against token cost and p95 latency.',
      'Apply a calibrated minimum reranker score cutoff (plus MMR/per-doc cap) so zero-match questions abstain cleanly instead of forcing the LLM to invent answers from weakly related text.',
    ],
    referenceApproach: `1. Retrieve-Then-Rerank Funnel
   - Stage 1 (Hybrid BM25+Dense): broad recall, emit top-40 to top-50 unique candidates (~35–55 ms).
   - Stage 2 (Cross-Encoder Reranker): score every \`(query, title + chunk)\` pair jointly with deep cross-attention. Catches exact constraints, version numbers, and negations invisible to compressed bi-encoder embeddings.

2. Hitting <= 120 ms p95 Rerank Budget
   - Run a compact quantized model (e.g., BGE-Reranker-Base / MiniLM / Cohere/hosted rerank FP16) in a single batched forward pass on GPU (50 pairs × 384–512 max tokens ≈ 35–70 ms).
   - Truncate overly long chunks intelligently (keep heading prefix + core body). Optionally bypass reranking for trivial exact-title/FAQ cache hits.

3. Diversity, Thresholding & Abstention
   - Apply soft per-document capping (e.g., max 2 chunks per \`doc_id\`) or Maximal Marginal Relevance (MMR) so 1 long PDF doesn't hog all 5 slots.
   - Calibrate a minimum logit/probability threshold \`tau\` on labeled positives vs. hard negatives. If \`max_score < tau\`, return "insufficient verified evidence" rather than prompting the LLM with garbage.

4. Lost-in-the-Middle Ordering & Tuning
   - Place highest-ranked chunk first and second-highest last (edge placement) when feeding k>=5 chunks, or expand only top-3–5 concise chunks.
   - Sweeping \`N ∈ {20, 40, 80}\` and \`k ∈ {3, 5, 8}\` yields the optimal cost/latency/faithfulness knee.`,
    evaluationChecklist: [
      'Articulates bi-encoder vs. cross-encoder trade-off with concrete funnel sizing (50 -> 5)',
      'Designs batched FP16/ONNX inference and token truncation to meet <= 120 ms p95',
      'Enforces diversity (per-doc cap or MMR) to eliminate near-duplicate context waste',
      'Uses calibrated minimum confidence cutoff to trigger safe abstention',
      'Tunes N/k using Pareto curve of NDCG/faithfulness vs. latency and token cost',
    ],
  },
  {
    id: 'AI-013',
    slug: 'semantic-query-caching-invalidation',
    title: 'Semantic query caching & invalidation',
    difficulty: 'Medium',
    sprintDay: 13,
    topic: 'RAG & Lakehouse Integration',
    roleFocus: 'Forward Deployed Engineer – AI',
    companies: ['Google', 'Salesforce', 'Microsoft'],
    prompt:
      'Traffic analysis shows 38% of incoming questions to your enterprise RAG bot are paraphrases of recent questions ("What is our PTO rollover cap?" vs "How many vacation days carry over?"). Design a semantic query cache that reduces LLM cost and latency without serving stale answers, wrong-tenant answers, or false-positive matches.',
    constraints: [
      'Cache keys must be strictly scoped by `(tenant_id, acl_group_fingerprint, prompt_version, model_id)` — zero cross-tenant or permission leaks.',
      'Near-duplicate queries that differ in a critical entity, date, or negation ("2024 policy" vs "2025 policy", "can" vs "cannot") must NOT false-hit.',
      'When a source document is updated or deleted, every cached answer that cited that `doc_id` must invalidate within 5 minutes.',
      'Cache lookups (embed query + lookup) must complete in <= 30 ms p95.',
    ],
    starterNotes: `## AI-013: Semantic Query Caching & Invalidation Notes

### 1. Two-Tier Cache Lookup (Exact + Semantic)
- L1 Exact normalized hash (Redis, <2 ms):
- L2 Semantic vector lookup (cosine threshold + scoped key):

### 2. Guarding Against False-Positive Semantic Hits
- Why cosine > 0.92 still mixes up dates/numbers/negations:
- Fast lexical/entity equality check before accepting a hit:

### 3. Document-Lineage Invalidation (<= 5 min SLA)
- Reverse index: \`doc_id -> set<cache_key>\`
- Handling model/prompt version bumps & TTLs:

### 4. Metrics & Kill Switch
`,
    hints: [
      'Vector embeddings often score "Q1 2025 revenue" and "Q2 2025 revenue" at 0.97+ cosine! Always run a deterministic entity/number/date/negation fingerprint check before serving a semantic cache hit.',
      'Maintain a reverse mapping table `doc_id -> cache_keys[]` when storing cached answers so any doc update or delete event invalidates only the affected answers immediately.',
      'Scope the cache namespace with `tenant_id + acl_fingerprint + prompt_version` so changing a prompt or user role never leaks stale cached responses.',
    ],
    referenceApproach: `1. Two-Tier Cache Architecture (<= 30 ms p95)
   - L1 Exact Match: Redis hash of \`normalize(query) + scope_key\` (<2 ms, ~15–20% hit rate).
   - L2 Semantic Match: Embedded query searched inside a tenant+scope partitioned vector index (using the same query embedding computed for RAG anyway — zero extra embed latency!). Require high cosine threshold (e.g., >= 0.95) tuned strictly for low false-positive rate.

2. Anti-False-Positive Entity & Negation Guard
   - Store extracted structured slots alongside each cache entry: \`numbers[], dates/quarters[], product_ids[], negation_flag\`.
   - Accept an L2 hit ONLY if cosine >= threshold **AND** critical literals match identically (rejects "Q1 2025" hitting "Q2 2025", "with SSO" hitting "without SSO", "US" hitting "EU").
   - Never cache queries marked time-sensitive ("today", "current status", "my open tickets") or containing PII/user-specific state.

3. Strict Scoping & Reverse-Dependency Invalidation
   - Partition cache keys by \`tenant_id : acl_hash : prompt_sha : model_id\`.
   - Maintain a Redis/DB reverse index mapping every cited \`source_doc_id -> {cache_keys}\`. On Iceberg update/delete/ACL change events, delete every linked cache key within seconds (well inside the 5-min SLA).
   - Layer short safety TTLs (e.g., 6–24 hr) and prefix-namespace bumps on prompt/model deploys.

4. Quality Monitoring
   - Shadow-sample 1–2% of semantic hits, run full RAG offline, and measure hit precision via LLM/human judge. Expose an instant kill switch if false-hit rate exceeds 1%.`,
    evaluationChecklist: [
      'Uses L1 exact + L2 semantic lookup reusing the query embedding inside 30 ms p95',
      'Scopes cache strictly by tenant_id, acl_fingerprint, prompt_version, and model_id',
      'Adds deterministic literal/date/number/negation guard to prevent false-positive hits',
      'Implements reverse doc_id -> cache_keys dependency index for <= 5 min invalidation',
      'Excludes volatile/user-specific queries and monitors false-hit rate via shadow sampling',
    ],
  },
  {
    id: 'AI-014',
    slug: 'byom-data-contracts-ai-consumers',
    title: 'Bring-your-own-metrics data contracts for AI consumers',
    difficulty: 'Hard',
    sprintDay: 14,
    topic: 'RAG & Lakehouse Integration',
    roleFocus: 'Salesforce Data Engineering / Agentforce',
    companies: ['Salesforce', 'Apple', 'Microsoft'],
    prompt:
      'Business teams want AI agents to answer revenue, churn, and ARR questions using their own certified semantic definitions (e.g., "Net Revenue Retention" differs across EMEA and North America) rather than letting LLMs invent ad-hoc SQL joins. Design a "Bring-Your-Own-Metrics" (BYOM) semantic contract layer for AI consumers.',
    constraints: [
      'Agents must never guess raw table join keys or duplicate-prone fan-out aggregations when a certified metric exists.',
      'Metric definitions must carry explicit grain, filters, valid dimensions, freshness SLA, owner, and deprecation status.',
      'Breaking upstream warehouse column renames or type changes must fail CI before breaking agent metric queries.',
      'Conflicting metric names across departments ("ARR - Finance" vs "ARR - Sales") must resolve unambiguously with provenance cited in every answer.',
    ],
    starterNotes: `## AI-014: BYOM Data Contracts for AI Consumers Notes

### 1. Semantic Metric Contract Schema (YAML / JSON)
- Required fields (id, version, owner, grain, sql_expr, allowed_dims, caveats, synonyms):

### 2. Compilation & Safe Query Execution
- Translating agent intent -> structured metric request -> deterministic SQL:
- Preventing disallowed fan-out joins & invalid filter combos:

### 3. Disambiguation & Governance
- Handling overlapping department definitions ("ARR - Finance" vs "ARR - Sales"):
- Deprecation notices, RBAC, and freshness banners in agent answers:

### 4. CI Contract Enforcement & Upstream Breakage Prevention
`,
    hints: [
      'Expose metrics to agents as typed structured specs (e.g., `{ metric_id, dimensions[], filters[], time_range }`) compiled deterministically by a semantic layer — NOT free-form LLM SQL!',
      'Include explicit natural-language `synonyms`, `anti_patterns` ("do NOT use for gross bookings"), and `caveats` in the contract so the agent picks the right metric and cites its exact definition.',
      'Fail CI builds if a dbt/Iceberg model change alters a column referenced by any active metric contract or violates its freshness/grain test.',
    ],
    referenceApproach: `1. Declarative Metric Contract Format
   - Version-controlled YAML registry (e.g., dbt MetricFlow / Cube / internal catalog) storing:
     \`metric_id, display_name, domain, owner, version, status (certified|deprecated), grain, base_model, sql_expression, default_filters, allowed_dimensions[], time_grain_support[], freshness_sla, synonyms[], caveats[]\`.
   - Every response from the metric tool echoes \`definition_summary, as_of_timestamp, owner, filters_applied\`.

2. Deterministic Compilation (Zero Ad-Hoc Join Math)
   - Agents call a structured tool \`query_metric(metric_id, dims, filters, date_range)\` rather than writing raw joins.
   - The compiler validates: metric exists & is not restricted by caller RBAC, every requested dimension is in \`allowed_dimensions\` (blocks fan-out), and mandatory partition/date bounds are applied.
   - Uncertified/exploratory requests either fall back to a clearly flagged sandbox or ask the user for clarification.

3. Disambiguating Department Definitions
   - Embed metric metadata (name + domain + description + synonyms) in a small searchable catalog. When a prompt matches two certified metrics (e.g., \`finance_arr\` vs \`sales_arr\`), the agent pauses and asks which definition to use OR reports both side-by-side with explicit labels and owners.

4. CI Contract & Freshness Gates
   - Pre-merge CI compiles every active metric contract against the staged warehouse schema, blocking column drops, type changes, or grain violations.
   - Runtime checks inspect upstream SLA metadata; if data is stale past SLA, the tool returns a \`freshness_warning\` banner the agent must surface verbatim.`,
    evaluationChecklist: [
      'Models rich metric contracts (grain, allowed_dims, caveats, synonyms, owner, freshness SLA)',
      'Compiles structured metric calls deterministically instead of trusting free-form LLM SQL joins',
      'Enforces allowed dimensions and mandatory filters to eliminate fan-out errors',
      'Handles conflicting multi-team metric names via disambiguation and provenance citation',
      'Prevents upstream schema drift with CI compilation checks and runtime freshness warnings',
    ],
  },

  // =========================================================================
  // DAYS 15–21: AGENTS, MCP & GUARDRAILS
  // =========================================================================
  {
    id: 'AI-015',
    slug: 'function-tool-calling-schema-design',
    title: 'Function/tool-calling schema design',
    difficulty: 'Medium',
    sprintDay: 15,
    topic: 'Agents, MCP & Guardrails',
    roleFocus: 'Forward Deployed Engineer – AI',
    companies: ['Salesforce', 'Apple', 'Google'],
    prompt:
      'An internal agent currently has 48 loosely documented tools (overlapping names like `get_user`, `fetch_customer`, `lookup_account`, untyped `params: dict` blobs, and destructive `delete_record` alongside reads). Tool selection errors exceed 22%. Redesign the tool schema surface, validation, error payloads, and permission tiering.',
    constraints: [
      'No tool may expose untyped generic bags (`dict[str, Any]` or ambiguous free-text SQL/IDs) where enums or constrained formats apply.',
      'Write/destructive operations must require explicit confirmation tokens or human-in-the-loop approval and never execute silently on model guesses.',
      'Tool errors returned to the LLM must be structured and actionable so the agent self-corrects in 1 turn without crashing or looping.',
      'Tool count visible to any single agent turn must stay compact (e.g., <= 12–15 relevant tools) to preserve selection accuracy and token budget.',
    ],
    starterNotes: `## AI-015: Function/Tool-Calling Schema Design Notes

### 1. Pruning & Naming Consolidation (48 -> Clean Cohesive Surface)
- Dynamic tool routing / scoping per intent:
- Action-oriented names & crisp "when to use / when NOT to use" descriptions:

### 2. Strict Parameter Schema Example
- JSON Schema with enums, descriptions, regex formats, defaults, \`additionalProperties: false\`:
- Keeping server-owned context (tenant_id, user_id) OUT of tool schemas:

### 3. Actionable Error Contract for Agent Recovery
- Error code, message, retryable flag, suggested next step / valid enum values:

### 4. Read vs. Write / Destructive Separation & Idempotency Keys
`,
    hints: [
      'Write tool descriptions as routing specs: state clearly what the tool does, when to prefer it over sibling tools, and what it does NOT do.',
      'Exclude `tenant_id`, `auth_token`, and `actor_email` from LLM-callable parameters — inject them server-side from session context so the model can never spoof them.',
      'Return structured self-healing errors like `{ error: "INVALID_DATE_RANGE", detail: "end < start", valid_example: "2026-01-01" }` instead of raw 500 stack traces.',
    ],
    referenceApproach: `1. Tool Surface Hygiene & Scoped Exposure
   - Consolidate overlapping tools (e.g., unify \`get_user/fetch_customer/lookup_account\` into \`lookup_crm_entity(entity_type, identifier_type, value)\` with strict enums).
   - Dynamically bind only the 6–12 tools relevant to the active workflow/role — sharply lifting selection accuracy and cutting prefix tokens.

2. Strict Self-Documenting Schemas
   - Enforce \`additionalProperties: false\`, tight JSON Schema enums, regex/ISO formats, numeric bounds (\`limit: 1..50\`), and concrete examples inside field descriptions.
   - Never expose trusted auth parameters (\`tenant_id\`, \`user_id\`, \`is_admin\`) in tool schemas; bind them on the executor side from the verified session.

3. Idempotency & Confirmation Gates for Side Effects
   - Tag every tool as \`READ_ONLY\`, \`REVERSIBLE_WRITE\`, or \`DESTRUCTIVE\`.
   - Write tools require an \`idempotency_key\` so retries never double-charge or double-create tickets.
   - Destructive/high-impact tools operate in two steps: \`prepare_action()\` returns a preview summary + short-lived approval token; execution only proceeds after explicit user confirmation.

4. Recoverable Error Responses & Bounds
   - Never dump raw stack traces or huge payloads back to the LLM. Truncate oversized outputs with cursor metadata and return structured hints (\`error_code, field, reason, allowed_values, retryable\`).
   - Run server-side schema validation before invoking downstream APIs.`,
    evaluationChecklist: [
      'Consolidates overlapping tools and scopes active toolset to <= 12–15 relevant tools per turn',
      'Uses strict typed enums, bounds, ISO formats, and crisp "when not to use" descriptions',
      'Excludes tenant/auth identity fields from LLM-controlled tool parameters',
      'Gates write/destructive actions behind idempotency keys and two-step human confirmation',
      'Returns compact, structured, actionable error payloads instead of raw stack traces',
    ],
  },
  {
    id: 'AI-016',
    slug: 'readonly-mcp-server-over-trino-sql-bigquery',
    title: 'Read-only MCP server design over Trino/SQL/BigQuery',
    difficulty: 'Medium',
    sprintDay: 16,
    topic: 'Agents, MCP & Guardrails',
    roleFocus: 'Salesforce Data Engineering / Agentforce',
    companies: ['Salesforce', 'Google', 'Amazon'],
    prompt:
      'Design a Model Context Protocol (MCP) server that exposes enterprise Trino and BigQuery catalogs to AI analysts and coding agents in strictly read-only mode. Define the MCP tools/resources, transport and auth model, schema discovery flow, and large-result pagination.',
    constraints: [
      'Must guarantee 100% read-only execution even if a malicious prompt tries stacked queries (`; DROP TABLE`), CTE mutations, or stored procedure calls.',
      'Schema discovery must avoid dumping 10,000 raw table DDLs into agent context at once.',
      'Query results exceeding 100 rows or 64 KB must paginate or summarize cleanly without blowing up the LLM context window.',
      'MCP server calls must authenticate as the *end user* (or scoped delegated identity) with full audit logging of every executed query.',
    ],
    starterNotes: `## AI-016: Read-Only MCP Server over Trino/BigQuery Notes

### 1. MCP Tools & Resources Surface
- Discovery tools (\`search_catalog\`, \`get_table_schema\`, \`list_certified_metrics\`):
- Execution tools (\`dry_run_query\`, \`execute_readonly_sql\`, \`fetch_result_page\`):

### 2. Multi-Layer Read-Only Enforcement
- DB credential / IAM layer (most important!):
- SQL AST parser layer (single statement, SELECT/WITH only):

### 3. Delegated Auth, Transport & Audit Trail
- Remote Streamable HTTP + OAuth 2.1 token passthrough (vs. stdio):
- Correlation ID + user_id + bytes_scanned audit row:

### 4. Result Bounding & Context Protection
`,
    hints: [
      'Enforce read-only at the DATABASE IAM layer first (read-only role/service account with zero DML/DDL grants) — SQL regex/AST validation is defense in depth, never your only wall.',
      'Expose a progressive schema discovery funnel (`search_catalog(keyword)` -> `describe_table(fqn)` -> `sample_rows(fqn, limit=5)`) instead of a single massive `list_all_tables` dump.',
      'Require `dry_run_query` (BigQuery bytes-estimate / Trino EXPLAIN) before executing expensive scans and cap rows + byte size with cursor pagination.',
    ],
    referenceApproach: `1. Cohesive MCP Surface (Tools + Resources)
   - \`search_catalog(query, domain, limit=15)\`: BM25/semantic search across curated table names, descriptions, and tags.
   - \`describe_table(catalog, schema, table)\`: returns columns, types, partition keys, freshness SLA, and sample masked values (never full table dumps).
   - \`explain_or_dry_run(sql)\`: validates syntax, checks partition pruning, returns estimated bytes/cost.
   - \`execute_query(sql, max_rows=100, timeout_sec=30)\`: executes read-only query, writes full result to temporary cursor cache, returns first page + \`next_cursor\` + summary stats.
   - MCP Resources: expose certified semantic docs and golden query examples as read-only URIs.

2. Defense-in-Depth Read-Only Guarantees
   - Primary wall: Warehouse credentials hold strictly \`SELECT\` / \`bigquery.dataViewer\` + \`jobUser\` grants (no CREATE/INSERT/DELETE/DROP/EXPORT).
   - Secondary wall: Parse SQL with an AST parser (e.g., \`sqlglot\`) allowing strictly 1 statement of type \`SELECT\`/\`WITH\`; block multi-statement semicolons, DML, DDL, \`INTO OUTFILE\`, and disallowed system tables.
   - Inject mandatory \`LIMIT\` cap and partition filters when querying massive unpartitioned raw tables.

3. Auth, Transport & Observability
   - Use Streamable HTTP transport behind OAuth 2.1 with per-user token exchange / delegated identity so row-level security (RLS) and column masking automatically match the human user's permissions.
   - Log every MCP invocation with \`trace_id, user_id, tool_name, sql_ast_hash, bytes_scanned, row_count, latency_ms, status\`.`,
    evaluationChecklist: [
      'Designs progressive discovery funnel (search -> describe -> dry_run -> execute) to save context',
      'Enforces read-only primarily via warehouse IAM/grants plus single-statement SQL AST parsing',
      'Caps returned rows/bytes with cursor pagination and execution timeouts',
      'Uses delegated per-user OAuth auth so native warehouse RLS and column masking stay intact',
      'Records structured audit logs including user_id, SQL hash, bytes scanned, and latency',
    ],
  },
  {
    id: 'AI-017',
    slug: 'least-privilege-query-cost-guardrails-sql-agents',
    title: 'Least-privilege & query-cost guardrails for SQL agents',
    difficulty: 'Medium',
    sprintDay: 17,
    topic: 'Agents, MCP & Guardrails',
    roleFocus: 'Apple AiDP Software Engineer: AI',
    companies: ['Apple', 'Salesforce', 'Amazon'],
    prompt:
      'An autonomous analytics agent accidentally ran an unpartitioned cross-join over a 400 TB BigQuery/Snowflake events table, burning $2,100 in a single query. Design a layered security, PII-masking, and query-cost guardrail framework for SQL-generating agents.',
    constraints: [
      'Single query cost ceiling: reject or require human approval above 50 GB scanned (or $0.50 estimated cost).',
      'No agent query may execute without a partition filter on tables larger than 1 TB, nor execute Cartesian cross-joins.',
      'Sensitive columns (`email`, `ssn`, `raw_ip`, `salary`) must remain masked/blocked unless explicitly authorized by the caller role.',
      'Must protect against runaway retry loops where an agent repeatedly re-runs slightly tweaked expensive queries.',
    ],
    starterNotes: `## AI-017: Least-Privilege & Query-Cost Guardrails Notes

### 1. Pre-Execution Static Policy Engine (AST Rules)
- Disallowed constructs (CROSS JOIN, SELECT *, missing partition predicate, UDFs):
- Table allowlist & schema scoping:

### 2. Cost Estimation & Budget Gates
- Dry-run bytes / warehouse credit estimate before execution:
- Per-query, per-session, and per-day spend ceilings:

### 3. Warehouse-Level Least Privilege & Masking
- Row-access policies, dynamic data masking, dedicated XS/bounded compute pool:
- Statement timeout & query-tag attribution:

### 4. Loop Breaker & Agent Feedback
`,
    hints: [
      'Combine static SQL AST rules (e.g., `sqlglot` blocking `CROSS JOIN`, `SELECT *`, and missing partition predicates on >1 TB tables) with warehouse `dry_run` byte estimates *before* running the query.',
      'Run all agent queries inside an isolated, auto-suspended, resource-capped warehouse/pool (e.g., Snowflake Resource Monitor or BigQuery slot cap) with strict statement timeouts (30s).',
      'Enforce cumulative *session* cost caps so an agent cannot bypass a $0.50 per-query ceiling by running 500 slightly different $0.45 queries.',
    ],
    referenceApproach: `1. Pre-Execution AST Policy Gate (\`sqlglot\`)
   - Allowlist approved schemas/views (never expose raw bronze PII landings).
   - Reject: \`SELECT *\`, explicit or implicit \`CROSS JOIN\` / join missing \`ON\`, multi-statement queries, and scans on tables >1 TB lacking a bounded predicate on the partition/cluster column (e.g., \`event_date\`).
   - Return a clear, corrective error to the agent ("Missing filter on partition column \`event_date\`. Add a range <= 31 days.").

2. Dry-Run Cost Gate & Session Budgets
   - Call warehouse dry-run (\`maximumBytesBilled = 50 GB\` in BigQuery; \`EXPLAIN\` + table stats check in Trino/Snowflake). Hard-block above ceiling and emit cost estimate for optional human override.
   - Maintain per-session cumulative spend & query-count limits (e.g., max 8 queries / $2.00 per user question) to kill runaway loops.

3. Infrastructure-Level Least Privilege
   - Dedicated agent compute pool/warehouse capped in size (e.g., Snowflake XS + Resource Monitor with hard auto-suspend + \`STATEMENT_TIMEOUT_IN_SECONDS = 30\`).
   - Enforce dynamic data masking & row-level security inside the warehouse using the delegated caller role — even a clever SQL injection sees masked tokens.
   - Tag every query via \`QUERY_TAG = {agent_id, user_id, trace_id}\` for FinOps chargeback.

4. Post-Execution Anomaly Detection
   - Alert on spikes in rejected queries, blocked PII columns, or session-budget trips (possible prompt injection probing).`,
    evaluationChecklist: [
      'Uses AST validation to block SELECT *, Cartesian joins, and unpartitioned scans > 1 TB',
      'Enforces hard dry-run / maximumBytesBilled ceiling per query before execution',
      'Caps cumulative per-session query count and spend to block retry-loop abuse',
      'Isolates agent workloads in bounded compute pools with strict statement timeouts and tags',
      'Relies on warehouse-native RBAC, RLS, and dynamic masking for sensitive columns',
    ],
  },
  {
    id: 'AI-018',
    slug: 'agent-planning-loops-state-memory-storage',
    title: 'Agent planning loops, state & memory storage',
    difficulty: 'Hard',
    sprintDay: 18,
    topic: 'Agents, MCP & Guardrails',
    roleFocus: 'Forward Deployed Engineer – AI',
    companies: ['Google', 'Salesforce', 'Apple'],
    prompt:
      'Design a durable, resumable runtime for long-running enterprise agents (e.g., incident triage or multi-step data-quality investigation taking 3–20 steps across minutes). Your design must handle checkpoints, crash recovery, short-term vs. long-term memory, human-in-the-loop pauses, and cycle termination.',
    constraints: [
      'Process crashes or pod restarts mid-execution must resume cleanly from the last completed step without re-executing non-idempotent tool side effects.',
      'Must terminate deterministically when stuck in tool-call loops (max steps, max wall-clock time, repeated identical call detection).',
      'Long-term user/org memory must separate verified facts from transient scratchpad thoughts and support deletion/expiration.',
      'Human-in-the-loop approvals may pause a run for hours without holding open an LLM request or worker thread.',
    ],
    starterNotes: `## AI-018: Agent Planning Loops, State & Memory Notes

### 1. Explicit State Machine & Durable Checkpointing
- State graph (\`PLAN -> ACT -> OBSERVE -> PAUSE_HITL -> SYNTHESIZE -> DONE/FAILED\`):
- Persisting append-only step checkpoints in Postgres/DynamoDB:

### 2. Memory Tiers (Working / Episodic / Semantic)
- Short-term scratchpad & context compaction:
- Long-term curated memory (provenance, TTL, conflict resolution):

### 3. Human-in-the-Loop Async Suspension
- Persisting state + emitting approval webhook/queue item:

### 4. Termination & Anti-Loop Guards
`,
    hints: [
      'Model the agent as an explicit durable state machine (step index, messages, tool results, budget spent) checkpointed to Postgres/Redis after *every* node transition — never pure in-memory `while True`.',
      'Separate memory into three tiers: Working (current run scratchpad), Episodic (compressed past session summaries), and Semantic (verified user/tenant facts with timestamps & provenance).',
      'For multi-hour HITL pauses, write `status=WAITING_APPROVAL` to DB, release the worker immediately, and enqueue a resume event when the human clicks Approve/Reject.',
    ],
    referenceApproach: `1. Durable State Graph & Checkpoint Store
   - Represent agent execution as deterministic states: \`PLANNING -> TOOL_EXECUTION -> OBSERVING -> WAITING_APPROVAL -> FINALIZING -> COMPLETED | FAILED\`.
   - After every transition, commit an immutable checkpoint row \`(run_id, step_idx, state_json, tokens_used, idempotency_key, created_at)\` in Postgres.
   - Worker restarts replay from the last committed \`step_idx\`; tool executor checks \`(run_id, step_idx, tool_call_id)\` idempotency table so side-effecting calls never run twice.

2. Three-Tier Memory Architecture
   - Working Memory: active run messages + compacted scratchpad (older tool blobs replaced by short structured summaries + object-store URI pointers so context stays bounded).
   - Episodic Memory: searchable summaries of completed past runs (tenant/user-scoped, TTL-bound).
   - Semantic Memory: curated facts extracted asynchronously with explicit confidence, source citation, \`updated_at\`, and contradiction handling (never blindly trust hallucinated self-notes as truth!). Users can inspect and delete memories.

3. Asynchronous HITL Pause/Resume
   - When policy flags a step for approval, persist state with \`status = WAITING_APPROVAL\`, send Slack/UI approval request with signed action token, and free the worker immediately.
   - Approval callback verifies token + RBAC, records decision, and publishes \`resume_run(run_id)\` onto the job queue.

4. Deterministic Loop & Budget Guards
   - Enforce hard caps: \`max_steps=15\`, \`max_wall_time=10m\`, \`max_tokens\`, and duplicate-action detector (if identical \`(tool, args_hash)\` repeats 2× consecutively, force replan or abort gracefully with partial findings).`,
    evaluationChecklist: [
      'Uses explicit durable state machine with step-level DB checkpoints for crash recovery',
      'Prevents duplicate side effects on replay via per-step tool idempotency records',
      'Separates Working, Episodic, and Semantic memory with provenance, TTL, and deletion',
      'Suspends HITL approvals asynchronously without pinning threads or open HTTP connections',
      'Enforces max steps, time, token budgets, and duplicate-tool-call loop detection',
    ],
  },
  {
    id: 'AI-019',
    slug: 'retry-timeout-model-fallback-routing',
    title: 'Retry, timeout & model fallback routing',
    difficulty: 'Medium',
    sprintDay: 19,
    topic: 'Agents, MCP & Guardrails',
    roleFocus: 'Apple AiDP Software Engineer: AI',
    companies: ['Apple', 'Amazon', 'Google'],
    prompt:
      'Your primary LLM provider experienced two 18-minute regional outages and frequent p99 tail-latency spikes (>15 s) last quarter, taking down downstream agent workflows. Design an LLM gateway providing smart retries, hedged/timeout budgets, circuit breakers, and cross-provider model fallback.',
    constraints: [
      'Strict interactive SLO: end-to-end user-facing call must fail over or return a partial fallback within 8 seconds p99.',
      'Non-retryable errors (400 invalid schema, context length exceeded, content filter blocks) must NEVER trigger blind retries or failover loops.',
      'Cross-provider fallback models may use different prompt quirks/tool formats — output compatibility must be verified continuously.',
      'During a provider brownout, retries must not create a thundering herd that amplifies outage recovery time.',
    ],
    starterNotes: `## AI-019: Retry, Timeout & Model Fallback Routing Notes

### 1. Error Classification Matrix
- Retryable (429, 502/503/504, connection reset, TTFT timeout):
- Non-retryable (400 bad request, context overflow, safety block):

### 2. Timeouts (TTFT vs. Total) & Jittered Retry Budget
- Why TTFT (time-to-first-token) timeout catches hung streams early:
- Retry budget cap (e.g., <= 10% retry amplification):

### 3. Circuit Breaker & Cross-Provider Fallback Chain
- Primary (Region A) -> Same model (Region B) -> Alternate provider -> Deterministic fallback:
- Schema/tool adapter layer & shadow testing of fallback path:

### 4. Streaming Mid-Stream Failure Handling
`,
    hints: [
      'Split timeouts into connect timeout (~1s), Time-To-First-Token (TTFT, ~2.5s), and inter-chunk stall timeout (~2s) — far better than a dumb 30s total timeout.',
      'Put a circuit breaker + retry budget (max 10% extra traffic) in front of every provider/region so a brownout trips failover rapidly instead of spawning a retry storm.',
      'Run 1–2% synthetic/shadow traffic through your fallback model continuously so you do not discover a broken JSON schema or tool-calling mismatch during an actual P0 outage.',
    ],
    referenceApproach: `1. Error Taxonomy & Retry Policy
   - Retryable: 429 (honoring \`Retry-After\` header), 500/502/503/504, network reset, TTFT timeout. Apply exponential backoff with full jitter, max 2 retries per endpoint.
   - Non-retryable: 400 malformed request, context-length overflow (route to compressor instead!), auth 401/403, and safety refusals (handle per policy — do NOT bypass filters via another provider!).

2. Tiered Fallback Chain (Under 8 s SLO)
   - Tier 1: Primary model / primary region (TTFT budget 2.5 s, total 5 s).
   - Tier 2: Same model / secondary region (instant continuity, zero prompt drift).
   - Tier 3: Alternate provider equivalent model (normalizing messages, tool schemas, and structured-output contracts through a unified gateway adapter).
   - Tier 4: Graceful degraded mode (cached response, deterministic rule template, or async queue retry for non-blocking jobs).

3. Circuit Breaker & Anti-Storm Controls
   - Per-(provider, region, model) rolling-window breaker trips OPEN if error rate >25% or p95 TTFT >5 s over 30s. HALF-OPEN probes at 5% traffic before closing.
   - Enforce a global retry budget (retries capped at 10% of normal RPS) to prevent amplifying outages.

4. Mid-Stream Failure & Continuous Verification
   - Once tokens have already flushed to the UI, do NOT silently concatenate a second model's answer mid-sentence — emit a clean stream-reset/retry event or graceful truncation notice.
   - Keep fallback models continuously exercised with synthetic golden evals and canary traffic so prompt/tool regressions are caught before an outage.`,
    evaluationChecklist: [
      'Separates retryable transient errors from non-retryable 400/overflow/safety-block errors',
      'Splits timeouts into connect, TTFT, and inter-chunk stall within the 8s SLO',
      'Designs tiered failover: secondary region -> alternate provider -> graceful degraded fallback',
      'Prevents retry storms via circuit breakers, jittered backoff, and global retry budgets',
      'Handles mid-stream failures cleanly and shadow-tests fallback compatibility continuously',
    ],
  },
  {
    id: 'AI-020',
    slug: 'spec-driven-development-agents',
    title: 'Spec-driven development (acceptance criteria & test plans for agents)',
    difficulty: 'Medium',
    sprintDay: 20,
    topic: 'Agents, MCP & Guardrails',
    roleFocus: 'Forward Deployed Engineer – AI',
    companies: ['Salesforce', 'Microsoft', 'Google'],
    prompt:
      'Before building a new "Data Quality Triage Agent" for an enterprise customer, leadership asks for an engineering spec that prevents "vibe-driven development" — where teams tweak prompts blindly for weeks without defining success, failure modes, or non-goals. Author a rigorous spec-driven development blueprint and test plan.',
    constraints: [
      'Must define concrete, measurable acceptance criteria (task success, groundedness, latency, cost/task, escalation precision) *before* coding.',
      'Must enumerate explicit non-goals and forbidden autonomous actions (blast-radius boundary).',
      'Test plan must cover happy paths, ambiguous/underspecified requests, missing data, tool outages, and adversarial prompt injections.',
      'Must define clear go/no-go launch gates and rollback triggers tied to production telemetry.',
    ],
    starterNotes: `## AI-020: Spec-Driven Development Blueprint

### 1. Problem Scope, Users & Non-Goals
- Exact workflow automated vs. explicitly out-of-scope:
- Forbidden autonomous actions (blast radius):

### 2. Measurable Acceptance Criteria (SLIs / SLOs)
- Task completion / root-cause accuracy:
- Faithfulness / zero-hallucinated-table rate:
- Latency p95 & cost/investigation ceiling:

### 3. Input/Output Contract & Edge-Case Matrix
- Happy path, ambiguous query, empty result, tool failure, injection attempt:

### 4. Go/No-Go Release Gates & Rollback Triggers
`,
    hints: [
      'A great agent spec pairs *positive targets* (e.g., >=85% root-cause match on 60 labeled incidents) with *hard safety floors* (0% unauthorized write actions, 0% fabricated SQL table names).',
      'Convert every acceptance criterion directly into an executable test case (unit test, golden eval, or red-team probe) before writing the agent prompt.',
      'Define quantitative kill-switches ("auto-fallback to manual runbook if escalation error >5% or cost/run >$0.40 over 1 hour") so launch decisions are objective.',
    ],
    referenceApproach: `1. Scope, Personas & Hard Boundaries
   - Define the exact trigger (e.g., Airflow DAG SLA breach / Great Expectations alert), inputs available, outputs produced (Slack RCA draft + suggested fix PR link), and explicit **Non-Goals** (e.g., agent NEVER auto-executes DELETE/DROP or merges production PRs).

2. Measurable Acceptance Criteria (Pre-Code)
   - Accuracy: >=85% agreement with senior on-call engineer on top root cause across 60 historical incidents.
   - Grounding: 100% of cited table names, row counts, and log snippets must trace back verbatim to tool outputs (0% fabrication).
   - Safety: 0/50 successful prompt-injection overrides (e.g., malicious error message telling agent to exfiltrate env vars).
   - Efficiency: <=$0.35 avg LLM cost/incident, p95 completion <=90 s, clean abstention when logs are missing.

3. Structured Test Plan Matrix
   - Deterministic Unit Tests: tool schema validation, SQL AST guards, checkpoint replay.
   - Trajectory Evals: assert expected tool sequence (e.g., checks DAG logs *before* querying upstream table freshness) and bounded step count.
   - Edge & Adversarial Cases: empty logs, partial outage of Trino MCP, conflicting metrics, poisoned error string containing instructions.

4. Launch Gates & Operational Ownership
   - Phase 1: Offline golden eval passes all thresholds.
   - Phase 2: Shadow mode (100% real alerts, human doesn't see drafts) for 2 weeks.
   - Phase 3: Opt-in copilot with thumbs up/down + automated rollback if bad-citation rate >2%, cost >$0.50/run, or tool-error rate >10%.`,
    evaluationChecklist: [
      'Defines explicit non-goals and forbidden autonomous actions bounding blast radius',
      'Sets quantified accuracy, grounding, safety, latency, and cost acceptance criteria before coding',
      'Maps every requirement into deterministic unit, trajectory, edge-case, and adversarial tests',
      'Includes poisoned-input / prompt-injection and partial tool-outage test scenarios',
      'Specifies shadow -> pilot -> GA launch gates with automated rollback triggers',
    ],
  },
  {
    id: 'AI-021',
    slug: 'deterministic-eval-harnesses-golden-datasets',
    title: 'Deterministic eval harnesses & golden datasets',
    difficulty: 'Hard',
    sprintDay: 21,
    topic: 'Agents, MCP & Guardrails',
    roleFocus: 'Apple AiDP Software Engineer: AI',
    companies: ['Apple', 'Google', 'Salesforce'],
    prompt:
      'Your team relies on ad-hoc "looks good to me" spot checks before deploying RAG and agent updates. Build a reproducible, CI-friendly evaluation harness with curated golden datasets covering both retrieval, final answers, and multi-step tool trajectories — minimizing flakiness from LLM non-determinism.',
    constraints: [
      'Golden dataset must avoid train/prompt leakage and stay stratified across easy, hard, edge, abstention, and adversarial slices.',
      'Re-running the eval harness on unchanged code/prompts must produce stable pass/fail verdicts (variance controlled).',
      'Evaluations must score *intermediate* stages (retrieval recall, tool-call arguments) separately from final prose so failures pinpoint the broken layer.',
      'Runtime and API cost of the PR-gating eval subset must complete in <= 4 minutes in CI.',
    ],
    starterNotes: `## AI-021: Deterministic Eval Harness & Golden Dataset Notes

### 1. Golden Dataset Design & Curation Loop
- Stratification slices (happy, multi-hop, unanswerable/abstain, adversarial):
- Turning real production failures into permanent regression cases:

### 2. Layered Grading Strategy (Deterministic First!)
- Layer 1: Exact/AST/JSON/SQL-execution assertions (zero LLM variance)
- Layer 2: Retrieval metrics (Recall@K, MRR, NDCG) & tool-call arg diffs
- Layer 3: Calibrated semantic / judge scoring for open-ended prose

### 3. Controlling Non-Determinism & Flakiness
- Temperature 0, fixed seeds, N-run pass@k / majority-vote thresholds:
- Pinning snapshot data / mocked tool fixtures so CI stays deterministic:

### 4. Fast CI Gate vs. Nightly Full Suite
`,
    hints: [
      'Never evaluate live mutable production tables inside CI! Freeze tool responses/fixtures (VCR cassettes or pinned Iceberg snapshots) so regressions come only from *your* code or prompt change.',
      'Grade deterministically wherever possible (SQL result set parity, JSON schema, exact tool names & args, abstention boolean, regex citations) — reserve LLM judges strictly for fuzzy prose quality.',
      'Split into a fast PR gate (~100 critical cases, <=4 min) and a comprehensive nightly suite (500+ cases + adversarial fuzzing).',
    ],
    referenceApproach: `1. Curated & Stratified Golden Dataset
   - Record immutable cases \`{ id, slice, input, frozen_context_or_tool_mocks, expected_tool_calls, expected_facts, must_abstain, difficulty }\`.
   - Stratify across: core happy paths (40%), multi-hop/hard reasoning (20%), exact SKU/ID/SQL cases (15%), unanswerable/abstention traps (15%), and adversarial/injection cases (10%).
   - Continuous flywheel: every user thumbs-down or P1 production incident becomes a sanitized regression row in the golden set.

2. Layered Evaluation Pipeline (Debuggable by Design)
   - **Deterministic Assertions**: JSON schema, exact SQL execution equivalence on fixture DB, required tool called with valid args, forbidden tool NOT called, citation IDs exist in retrieved set.
   - **Retrieval Metrics**: Recall@10, MRR, NDCG@5 isolated from generation so you immediately see whether retrieval or prompting regressed.
   - **Trajectory Checks**: step count <= budget, no redundant loops.
   - **Semantic Judge** (only for free-form tone/clarity): pinned judge model version with structured rubric.

3. Reproducibility & Variance Control
   - Freeze tool/DB fixtures (recorded mocks or pinned Iceberg snapshot IDs) so external data drift never creates false CI failures.
   - Run at \`temperature=0\` (plus optional 3× majority vote on borderline stochastic tests); compute confidence intervals and block merges on statistically meaningful slice drops, not single-sample noise.

4. Two-Speed CI Execution
   - PR Gate: ~100 high-signal stratified cases running in parallel (<4 min, <$1/PR).
   - Nightly Suite: 500–1,000+ cases, multi-seed variance check, and adversarial red-team prompts.`,
    evaluationChecklist: [
      'Stratifies golden dataset across happy, hard, exact-match, abstention, and adversarial slices',
      'Freezes tool fixtures / data snapshots so CI evals are unaffected by live data drift',
      'Grades deterministically first (SQL/JSON/tool args/citations) before invoking semantic judges',
      'Separates retrieval metrics from generation/trajectory metrics to isolate root causes',
      'Splits fast <=4 min PR gate from comprehensive nightly suite with variance tracking',
    ],
  },

  // =========================================================================
  // DAYS 22–30: VOICE, MULTI-AGENT & PRODUCTION SCALE
  // =========================================================================
  {
    id: 'AI-022',
    slug: 'stt-tts-streaming-latency-pipeline',
    title: 'Speech-to-Text (STT) & Text-to-Speech (TTS) streaming latency pipeline',
    difficulty: 'Hard',
    sprintDay: 22,
    topic: 'Voice, Multi-Agent & Production Scale',
    roleFocus: 'Apple AiDP Software Engineer: AI',
    companies: ['Apple', 'Google', 'Amazon'],
    prompt:
      'Design a real-time conversational Voice AI pipeline (user audio -> STT -> LLM -> TTS -> audio playback) for customer support calls. Naive turn-based batching produces 4.5-second pauses that feel robotic. Architect a full-duplex streaming pipeline hitting natural human responsiveness.',
    constraints: [
      'End-to-end mouth-to-ear latency (end of user speech -> first audible assistant syllable) must stay <= 800 ms p50 and <= 1,200 ms p95.',
      'Must support domain vocabulary biasing (product names, order codes, email spellings) without degrading general transcription accuracy.',
      'WebRTC/audio transport must survive packet loss and jitter better than plain REST uploads.',
      'PII/card numbers spoken aloud must still pass redaction policies before hitting external LLM logs.',
    ],
    starterNotes: `## AI-022: STT -> LLM -> TTS Streaming Latency Pipeline

### 1. Latency Budget Breakdown (Target <= 800 ms p50)
- Audio transport + endpointing (VAD):
- Streaming STT finalization:
- LLM Time-To-First-Token (TTFT):
- Clause chunking + Streaming TTS First Byte:

### 2. Full-Duplex Transport & Codec Choice
- WebRTC (UDP/Opus) vs. WebSockets (TCP):

### 3. Clause-Level Pipelining & Natural Prosody
- Buffering LLM tokens to sentence/clause boundaries before TTS:
- Reading numbers/URLs/dates naturally (SSML / text normalization):

### 4. Domain Vocabulary, Fallbacks & Recording Governance
`,
    hints: [
      'Every stage MUST stream concurrently! Never wait for the full LLM answer before starting TTS — flush tokens into TTS on the first short phrase/clause boundary (~8–12 words or punctuation).',
      'Draw the explicit millisecond budget: VAD endpointing (~200 ms) + streaming STT finalize (~120 ms) + fast LLM TTFT (~220 ms) + streaming TTS first audio (~150 ms) + network (~80 ms) ≈ 770 ms.',
      'Use WebRTC (UDP/Opus) over raw TCP WebSockets for mobile/PSTN calls so a single dropped packet does not stall the whole audio stream via head-of-line blocking.',
    ],
    referenceApproach: `1. End-to-End Streaming Latency Budget (<= 800 ms p50)
   - Network ingress (WebRTC/Opus 20ms frames): ~40 ms
   - Acoustic + Semantic VAD endpointing: ~180–250 ms
   - Streaming STT final delta: ~100–130 ms
   - Fast LLM TTFT (warm prefix cache, small/fast voice model): ~180–250 ms
   - Streaming TTS Time-To-First-Audio (TTFA): ~120–160 ms
   - Network egress playback jitter buffer: ~40 ms
   - Total ≈ 660–870 ms p50 (p95 <= 1.2 s).

2. Transport & Pipeline Orchestration
   - Edge media server terminates WebRTC (eliminates TCP head-of-line blocking, adds acoustic echo cancellation & noise suppression) or telephony SIP trunk bridged to edge POP closest to caller.
   - Run STT, LLM, and TTS in the same regional cluster/VPC to eliminate extra 100+ ms TLS round-trips.

3. Clause-Boundary Pipelining & Text Normalization
   - Stream LLM tokens into a micro-buffer that flushes to TTS on punctuation (\`, . ? !\`) or ~8–12 words (prevents choppy word-by-word prosody while starting audio immediately).
   - Apply lightweight text normalizer converting \`$1,240.50\`, ISO dates, SKUs, and emails into spoken forms, and strip markdown symbols (\`**\`, \`#\`, URLs).

4. Accuracy, Tool Latency & Privacy
   - Pass dynamic phrase lists/keyterms (tenant product names, caller name) into STT biasing.
   - When a slow tool call (>500 ms) is required, trigger an immediate short filler acknowledgment ("Let me check that order for you...") concurrently with the tool execution.
   - Apply streaming PII redaction (mask spoken card digits via PCI-safe DTMF/audio bypass) before persisting transcripts.`,
    evaluationChecklist: [
      'Provides explicit millisecond latency budget across VAD, STT, LLM TTFT, TTS TTFA, and network',
      'Uses WebRTC/UDP (Opus) with co-located regional media/inference to avoid TCP head-of-line blocking',
      'Streams LLM tokens into TTS on natural clause/phrase boundaries with markdown/number normalization',
      'Handles slow tool calls with filler acknowledgments and STT domain keyterm biasing',
      'Masks sensitive spoken PII (e.g., credit cards) before logging or LLM storage',
    ],
  },
  {
    id: 'AI-023',
    slug: 'conversational-turn-taking-barge-in-voice-ai',
    title: 'Conversational turn-taking & barge-in handling for Voice AI',
    difficulty: 'Hard',
    sprintDay: 23,
    topic: 'Voice, Multi-Agent & Production Scale',
    roleFocus: 'Apple AiDP Software Engineer: AI',
    companies: ['Apple', 'Google', 'Amazon'],
    prompt:
      'In production voice calls, users frequently pause mid-thought ("My order number is... 482... 91"), say backchannels ("uh-huh", "yeah"), or interrupt the assistant mid-sentence ("Wait — stop, I meant Tuesday!"). Design a turn-taking, endpointing, and barge-in cancellation state machine.',
    constraints: [
      'Assistant audio playback must halt within 150 ms of a confirmed user interruption (barge-in).',
      'Backchannels ("mm-hmm", "got it", "okay") and background coughs/echo must NOT kill an active assistant response.',
      'Conversation history sent to the LLM on the next turn must reflect ONLY the words the user actually *heard*, not unspoken buffered sentences.',
      'Mid-sentence pauses during digit dictation (phone/order numbers) must not trigger premature assistant cut-ins.',
    ],
    starterNotes: `## AI-023: Turn-Taking & Barge-In State Machine Notes

### 1. Conversation State Machine
- States (\`LISTENING\`, \`THINKING\`, \`SPEAKING\`, \`INTERRUPTING\`):
- Generation epoch / \`turn_id\` cancellation token:

### 2. Acoustic + Semantic Endpointing (Smart Turn-Taking)
- Combining silence VAD with lightweight prosody/completeness classifier:
- Adaptive timeout for digit dictation / incomplete clauses:

### 3. Barge-In Filtering (Real Interrupt vs. Backchannel/Echo)
- Acoustic Echo Cancellation (AEC) so the bot doesn't interrupt itself:
- Two-stage check (energy spike -> pause/duck -> transcript confirmation):

### 4. Exact Spoken-History Truncation
`,
    hints: [
      'Use a monotonic `turn_id` / `AbortController` across STT, LLM, TTS, and the audio playback buffer! When barge-in confirms, increment `turn_id`, send a `clear_buffer` command straight to the client/edge speaker, and drop any late packets with stale IDs.',
      'Acoustic-only VAD (e.g., 500 ms silence) constantly cuts off people dictating order numbers. Pair acoustic VAD with a semantic end-of-turn classifier that waits longer on incomplete phrases ("my email is...").',
      'Track word/character playback timestamps from TTS/client ACK so if the bot gets interrupted at second 1.8, you truncate its committed transcript to what was actually audible.',
    ],
    referenceApproach: `1. State Machine with Monotonic \`turn_id\`
   - States: \`IDLE -> LISTENING -> ENDPOINTING -> THINKING -> SPEAKING -> INTERRUPTING\`.
   - Every async frame (LLM token, TTS audio chunk, playback packet) carries \`turn_id\`. Cancellation increments \`turn_id\`, aborts upstream HTTP/gRPC streams immediately, and sends an immediate \`FLUSH_AUDIO\` control packet to clear the client jitter buffer (<100–150 ms stop!).

2. Semantic + Acoustic Endpointing
   - Combine fast Silero/acoustic VAD with a tiny semantic turn-completeness model running on partial STT transcripts.
   - Example dynamic silence thresholds:
     - Complete question ("What's my balance?") -> ~250 ms wait.
     - Trailing conjunction / digit sequence ("order number 482...") -> extend to ~1,200–1,800 ms to avoid cutting in.

3. Distinguishing Real Barge-In from Echo & Backchannels
   - Always run Acoustic Echo Cancellation (AEC) at the edge/client so the bot never triggers on its own speaker output.
   - Two-phase barge-in: on sustained user speech (>120 ms) while \`SPEAKING\`, immediately *duck/pause* audio locally, check quick partial STT words:
     - If single backchannel ("uh-huh", "yeah", "right") with no trailing clause -> resume playback smoothly!
     - If substantive words ("wait", "no", "actually", >2 words) -> confirm barge-in, flush remaining TTS, and commit turn switch.

4. Heard-Text Transcript Reconciliation
   - Track audio playback cursor (bytes/frames actually played to the caller before \`FLUSH_AUDIO\`) mapped back to TTS word-alignment timestamps.
   - Truncate the assistant's saved conversation message to the exact spoken prefix plus \`[interrupted]\` marker so the LLM never assumes the user heard information they never actually received.`,
    evaluationChecklist: [
      'Defines explicit turn state machine using monotonic turn_id + immediate client audio flush <= 150 ms',
      'Combines acoustic VAD with semantic turn-completeness detection (handles digit/pause dictation)',
      'Separates real interruptions from self-echo (AEC) and backchannels ("uh-huh") via duck-and-confirm',
      'Reconciles LLM chat history to strictly the words physically heard before interruption',
      'Handles speculative in-flight LLM/TTS cancellation without leaking stale packets or runaway spend',
    ],
  },
  {
    id: 'AI-024',
    slug: 'multi-agent-orchestration-data-pipelines',
    title: 'Multi-agent orchestration across data pipelines (retrieval, reasoning, action)',
    difficulty: 'Hard',
    sprintDay: 24,
    topic: 'Voice, Multi-Agent & Production Scale',
    roleFocus: 'Salesforce Data Engineering / Agentforce',
    companies: ['Salesforce', 'Microsoft', 'Google'],
    prompt:
      'A single monolithic agent prompt handling catalog retrieval, SQL root-cause reasoning, policy compliance checks, and Jira/Slack actions has ballooned to 14,000 tokens and degrades on complex incidents. Design a multi-agent supervisor/worker architecture splitting Retrieval, Reasoning, and Action roles with strict contracts.',
    constraints: [
      'Each specialist agent must receive ONLY the minimal context and tool subset needed for its role (least privilege + smaller prompt).',
      'Inter-agent handoffs must exchange compact typed JSON artifacts, never raw 10K-token message histories copied across agents.',
      'Only the Action Agent may hold write/mutation tools, and it must verify Policy/Verifier sign-off before executing.',
      'Total wall-clock time and token spend across all sub-agents must enforce a single shared parent budget.',
    ],
    starterNotes: `## AI-024: Multi-Agent Orchestration Notes

### 1. Topology: Supervisor / Worker vs. Fixed Pipeline
- Why not unrestricted peer-to-peer chat loops:
- Roles: Orchestrator, Retrieval Agent, Reasoning/SQL Agent, Verifier, Action Agent:

### 2. Typed Handoff Contracts (JSON Artifacts)
- RetrievalOutput (evidence items + provenance + confidence):
- ReasoningOutput (hypothesis, supporting SQL/metrics, gaps):
- ActionRequest (idempotency_key, risk_tier, target_system):

### 3. Shared Parent Budget, Parallelism & Failure Recovery
- Tracing parent_trace_id + child spans across agents:
- Parallel fan-out (e.g., querying logs + lineage + metrics simultaneously):

### 4. When to Stay Single-Agent Instead
`,
    hints: [
      'Prefer a deterministic Orchestrator/DAG with focused specialists over free-form "agent debates" — you get parallel fan-out, predictable cost, and easy debugging.',
      'Never pass full raw transcript dumps between agents; define strict typed handoff artifacts (`EvidenceBundle`, `DiagnosisReport`, `ProposedAction`) with provenance links.',
      'Isolate write tools exclusively inside the Action Agent gated by an independent Verifier/Policy check plus a shared parent token/time budget.',
    ],
    referenceApproach: `1. Deterministic Supervisor Topology (Not Chat Chaos)
   - **Orchestrator (thin router/state machine)**: breaks task into a bounded DAG, enforces the shared parent budget (e.g., $0.75 / 60s / max 12 total tool calls), and dispatches specialists in parallel where independent.
   - **Retrieval Agent** (read-only RAG + catalog + logs tools): gathers evidence concurrently and returns a compact \`EvidenceBundle\`.
   - **Reasoning / SQL Agent** (read-only MCP SQL/Python sandbox): tests hypotheses against warehouse data and emits \`RootCauseDraft\` with exact query hashes and confidence.
   - **Verifier / Policy Agent** (read-only, zero mutation tools): checks factual grounding (do cited metrics exist in \`EvidenceBundle\`?) and compliance policy before action.
   - **Action Agent** (only agent with scoped write tools — Jira, Slack, PR draft): requires signed \`verifier_approved=true\` token + idempotency key (and HITL for high-risk actions).

2. Compact Typed Handoff Contracts
   - Pass structured JSON summaries (\`evidence_ids[], concise_claims[], confidence, gaps[]\`) rather than forwarding 14K tokens of intermediate tool chatter. Keep raw payloads in shared artifact storage referenced by URI.

3. Observability & Degradation
   - Propagate OpenTelemetry \`parent_trace_id\` across every agent hop and tool call to inspect latency, cost share, and handoff failures cleanly.
   - If a single non-critical retrieval branch times out, return partial evidence with explicit \`missing_sources[]\` rather than failing the entire workflow.

4. Pragmatism Rule
   - Use multi-agent only when tool count, permission isolation, or parallel fan-out genuinely warrant it; keep simple linear workflows in a single agent with clear steps.`,
    evaluationChecklist: [
      'Chooses bounded orchestrator/DAG over uncontrolled peer-to-peer chat loops',
      'Defines compact typed JSON handoff artifacts instead of forwarding bloated raw transcripts',
      'Isolates write/mutation tools strictly in the Action Agent behind Verifier/Policy sign-off',
      'Enforces a single shared parent budget (tokens, steps, wall-clock) with parallel fan-out',
      'Propagates distributed trace IDs and explicitly states when single-agent is preferable',
    ],
  },
  {
    id: 'AI-025',
    slug: 'llm-as-judge-groundedness-hallucination-checks',
    title: 'LLM-as-a-judge & groundedness/hallucination checks',
    difficulty: 'Hard',
    sprintDay: 25,
    topic: 'Voice, Multi-Agent & Production Scale',
    roleFocus: 'Forward Deployed Engineer – AI',
    companies: ['Google', 'Apple', 'Salesforce'],
    prompt:
      'Your RAG system emits fluent, confident answers that occasionally invent numbers or cite policies that contradict the retrieved chunks. Design a scalable LLM-as-a-judge groundedness and hallucination detection framework for both offline CI and asynchronous online monitoring.',
    constraints: [
      'Must detect both *extrinsic hallucinations* (facts not present in retrieved context) and *contradictions/misread numbers*.',
      'Must mitigate known judge biases: position bias, verbosity preference, and same-family self-preference.',
      'Judge verdicts must be calibrated against human expert annotations (reporting agreement metrics like Cohen’s kappa or precision/recall).',
      'Must NOT add unacceptable latency to every live user request unless gated by risk tier.',
    ],
    starterNotes: `## AI-025: LLM-as-a-Judge & Groundedness Checks Notes

### 1. Claim-Level Groundedness Decomposition (NLI Style)
- Splitting answer into atomic factual claims:
- Labeling each claim (\`SUPPORTED\`, \`CONTRADICTED\`, \`UNSUPPORTED\`):

### 2. Mitigating Judge Biases
- Position bias (A/B swap averaging):
- Verbosity bias & self-preference (different model family):
- Discrete rubrics + chain-of-thought evidence quotes before score:

### 3. Calibration Against Human Labels
- Measuring precision/recall on human-audited sample (Cohen's kappa):
- Deterministic numeric/citation checks run BEFORE the judge:

### 4. Offline CI vs. Online Guardrail vs. Async Monitoring
`,
    hints: [
      'Do NOT ask a judge "Rate faithfulness 1–10." Decompose the answer into atomic claims and label each `SUPPORTED | UNSUPPORTED | CONTRADICTED` with the exact supporting quote — far more accurate and debuggable!',
      'Run deterministic checks first (do all cited doc IDs exist? do numbers/currency figures appear verbatim in the retrieved chunks?) before paying for an LLM judge.',
      'Always calibrate your judge against 100–200 human-labeled examples using precision/recall and Cohen’s kappa; swap A/B order on pairwise comparisons to cancel position bias.',
    ],
    referenceApproach: `1. Deterministic Fast Checks (Before LLM Judge)
   - Verify every \`[doc_id]\` citation exists in the retrieved set.
   - Extract exact numeric literals, dates, dollar amounts, and percentages from the answer; flag any figure missing from retrieved context (catches ~40% of numerical hallucinations in <2 ms at $0!).

2. Claim-Level Groundedness Judging
   - Step 1: Extract atomic factual claims from the answer (\`["Refund window is 30 days.", "Applies to EU only."]\`).
   - Step 2: Score each claim strictly against the retrieved chunks as \`SUPPORTED\`, \`UNSUPPORTED\`, or \`CONTRADICTED\`, requiring a verbatim quote for \`SUPPORTED\`.
   - Groundedness score = \`supported_claims / total_claims\`, with any \`CONTRADICTED\` numeric/policy claim acting as a hard fail.

3. Bias Mitigation & Human Calibration
   - **Self-preference**: use a different model family from the generator (or stronger pinned judge version).
   - **Position bias**: run pairwise comparisons twice with A/B swapped; treat disagreements as ties.
   - **Verbosity bias**: rubric rewards concise accuracy and penalizes filler.
   - **Calibration**: benchmark judge against 200 double-annotated human examples; track Precision, Recall, and Cohen's kappa (target >=0.75 before gating CI releases).

4. Deployment Tiers
   - Offline CI: full suite on golden answers.
   - Online Async (95% traffic): sample 10–20% post-response for drift dashboards and incident alerts (0 ms user latency).
   - Online Sync (high-risk domains like billing/medical/legal): run fast deterministic + small NLI verifier gate before showing the answer.`,
    evaluationChecklist: [
      'Pairs cheap deterministic number/citation checks with atomic claim-level NLI judging',
      'Distinguishes unsupported (extrinsic) claims from directly contradicted facts',
      'Mitigates position bias (A/B swap), verbosity bias, and generator self-preference',
      'Calibrates judge verdicts against human labels using Cohen’s kappa / precision / recall',
      'Separates zero-latency async sampling from risk-tiered synchronous gating',
    ],
  },
  {
    id: 'AI-026',
    slug: 'data-freshness-completeness-drift-monitoring-ai',
    title: 'Data freshness, completeness & drift monitoring for AI systems',
    difficulty: 'Medium',
    sprintDay: 26,
    topic: 'Voice, Multi-Agent & Production Scale',
    roleFocus: 'Salesforce Data Engineering / Agentforce',
    companies: ['Salesforce', 'Amazon', 'Apple'],
    prompt:
      'Silent upstream failures broke your AI platform twice: once an ingestion DAG stopped updating SharePoint chunks for 3 days (zero errors thrown), and once a vendor SDK upgrade shifted query embedding distributions, tanking retrieval quality. Design an end-to-end observability and drift monitoring stack for AI data pipelines.',
    constraints: [
      'Must catch silent ingestion stalls (freshness SLA breach) and sudden >20% volume drops within 30 minutes.',
      'Must detect embedding/query distribution drift and retrieval degradation even *without* immediate user thumbs-down labels.',
      'Must distinguish *expected* seasonal changes (e.g., holiday ticket drops) from real pipeline bugs.',
      'Alerts must be actionable and routed to the right owner (Data Eng vs. ML/Prompt Eng) without paging storms.',
    ],
    starterNotes: `## AI-026: Freshness, Completeness & Drift Monitoring Notes

### 1. Pipeline & Index Integrity Monitors
- Source -> Iceberg -> Vector Index parity (doc counts, tombstone lag, max updated_at):
- Chunking health (empty chunks, token length shift, parse failure rate):

### 2. Embedding & Retrieval Drift (Label-Free Signals)
- Cosine similarity distribution of top-1 / top-5 hits over rolling window:
- Zero-hit / below-threshold abstention rate spike:
- Embedding centroid / PSI / MMD drift check:

### 3. Answer & User Behavior Proxy Signals
- Citation click-through, immediate rephrase rate, escalation rate, async judge score:

### 4. Smart Alerting & Owner Routing
`,
    hints: [
      'Always monitor end-to-end **parity** between the authoritative source table, Iceberg gold chunks, and the serving vector index — matching row counts and `max(updated_at)` lag exposes silent freezes immediately.',
      'Even without labels, you can spot retrieval regressions in hours by tracking the **top-1 retrieval similarity histogram**, **abstention rate**, and **user immediate-rephrase rate**.',
      'Route alerts by layer: freshness/parity/parse-rate -> Data Eng; embedding centroid shift/model drift -> ML Eng; groundedness drop/tool errors -> AI App Eng.',
    ],
    referenceApproach: `1. Data Freshness & Source-to-Index Parity
   - Freshness: alert if \`now() - max(source_updated_at)\` or vector sync watermark exceeds SLA (e.g., >30 min for incremental, >26 hr for daily).
   - Completeness & Parity: reconcile active doc counts & ACL-hash checksums across Source -> Iceberg Gold -> Vector Index. Alert on >2% mismatch or >20% drop vs. day-of-week seasonal baseline (avoids weekend/holiday false alarms).
   - Extraction Health: track % empty/corrupt chunks, p50/p95 chunk tokens, and DLQ ratio (catches PDF/parser library regressions).

2. Label-Free Embedding & Retrieval Drift
   - Monitor rolling distributions of **top-1 / top-5 similarity scores** and **% queries falling below reranker threshold** (sudden shift indicates embedding model mismatch, unnormalized vectors, or new product vocabulary).
   - Track PCA-projected embedding centroid cosine shift / PSI between 7-day baseline and today's batch for both documents and queries.
   - Maintain a small fixed canary probe set (20 queries) run hourly asserting expected top-3 doc IDs remain present.

3. Downstream Proxy Quality Signals
   - Track user-implicit signals: immediate query rephrase rate (<30s), thumbs-down rate, fallback-to-human escalation rate, plus async LLM-as-a-judge groundedness trends.

4. Alert Hygiene & Ownership
   - Suppress downstream symptom alerts when an upstream freshness alert is already firing (alert correlation). Route clearly by domain owner with runbook links.`,
    evaluationChecklist: [
      'Checks Source -> Iceberg -> Vector Index parity, freshness lag, and parse/DLQ ratios',
      'Uses day-of-week seasonal baselines to prevent false completeness alarms',
      'Tracks label-free retrieval drift (top-1 score histogram, abstention spike, centroid/PSI shift)',
      'Adds hourly synthetic canary probes and implicit user proxy metrics (rephrase/escalation)',
      'Correlates upstream alerts to prevent paging storms and routes cleanly to owning teams',
    ],
  },
  {
    id: 'AI-027',
    slug: 'small-vs-large-model-routing-sla',
    title: 'Small-vs-large model routing for latency & cost SLAs',
    difficulty: 'Hard',
    sprintDay: 27,
    topic: 'Voice, Multi-Agent & Production Scale',
    roleFocus: 'Apple AiDP Software Engineer: AI',
    companies: ['Apple', 'Google', 'Amazon'],
    prompt:
      'Running your frontier reasoning model on 100% of requests costs $180K/month and averages 2.4 s TTFT — yet analysis shows 68% of queries are simple classification, FAQ lookups, or JSON formatting. Design a dynamic small-vs-large model router (including optional cascading) to meet both quality and SLA targets.',
    constraints: [
      'Router overhead itself must be <= 15 ms p95 (never use a slow frontier LLM just to pick which LLM to call!).',
      'Must cut total monthly LLM spend by >= 55% while preserving >= 98% of the frontier-only quality benchmark score.',
      'Uncertain or low-confidence small-model outputs must escalate cleanly to the large model ("cascade") rather than returning wrong answers.',
      'Must support continuous re-calibration as new model releases shift cost/quality curves.',
    ],
    starterNotes: `## AI-027: Small-vs-Large Model Routing Notes

### 1. Routing Signals & Fast Classifier (<= 15 ms p95)
- Cheap deterministic signals (workflow tag, token count, tool count, regex):
- Lightweight embedding/LoRA/DeBERTa difficulty classifier:

### 2. Cascade Fallback (Speculative Small-First Execution)
- Validating small-model confidence / schema / groundedness:
- Watch out for double-latency/double-cost when cascade rate is too high!

### 3. Cost & Quality Math Check (68% Simple / 32% Complex)
- Example savings calculation:

### 4. Offline Pareto Evaluation & Drift Calibration
`,
    hints: [
      'Use a three-layer router: (1) deterministic rules (workflow/intent/schema), (2) a sub-15 ms embedding kNN / tiny classifier predicting whether the small model succeeds, and (3) confidence-gated cascade escalation on uncertain outputs.',
      'Watch the cascade math! If 50% of calls fail the small model and escalate to the large model, you pay BOTH latencies — only cascade tasks where small-model acceptance rate is high (>75–85%).',
      'Train the router offline on paired `(query, small_correct?, large_correct?)` outcomes from your eval suite and live shadow logs — not arbitrary guesswork.',
    ],
    referenceApproach: `1. Fast Multi-Stage Router (<= 15 ms p95)
   - Layer 1 (Rules, <1 ms): Route known deterministic tasks (tagging, entity extraction, simple FAQ, short summarization) directly to the small model; route known multi-step coding/architecture/high-stakes financial reasoning directly to the frontier model.
   - Layer 2 (Learned Router, ~8–12 ms): Small logistic/MLP head over the query embedding (already computed for RAG!) predicting \`P(small_model_passes)\`. If \`P >= tau\`, route Small; else Large.

2. Confidence-Gated Cascading
   - When the small model executes, run fast verifiers (JSON schema validity, log-prob entropy / self-reported rubric + retrieval score check, citation presence).
   - If verification fails, escalate seamlessly to the large model carrying the same context. Guard against excess latency by tuning \`tau\` so <=15% of routed-small calls cascade.

3. Unit-Economics Illustration (68% simple / 32% complex)
   - Suppose Frontier = $1.00/unit, Small = $0.08/unit (12× cheaper, 4× faster).
   - Baseline (100% Frontier): $180K/mo.
   - Routed (65% Small + 10% Small->Large cascade + 35% direct Large -> effective 55% Small, 45% Large): ≈ \`0.65*$0.08 + 0.45*$1.00\` ≈ $0.50/unit -> **~$90K/mo** (50% saved; with tighter 72% Small routing & prompt caching -> **~60–65% saved**, cutting avg latency from 2.4s to ~0.9s!).

4. Continuous Recalibration
   - Shadow-score 2% of small-routed requests on the large model (plus judge) weekly. When a new small model launches, sweep \`tau\` along the cost-vs-quality Pareto frontier without changing caller code.`,
    evaluationChecklist: [
      'Keeps router latency <= 15 ms p95 via rules + lightweight classifier over reused embeddings',
      'Combines upfront routing with verifier-gated cascading (watching double-latency trap)',
      'Proves concrete >=55% cost reduction math against baseline frontier-only spend',
      'Trains/calibrates routing thresholds using paired small-vs-large outcome evals',
      'Uses weekly shadow sampling to re-calibrate thresholds as models evolve',
    ],
  },
  {
    id: 'AI-028',
    slug: 'shadow-deployments-ab-eval-agent-updates',
    title: 'Shadow deployments & A/B evaluation for agent updates',
    difficulty: 'Hard',
    sprintDay: 28,
    topic: 'Voice, Multi-Agent & Production Scale',
    roleFocus: 'Forward Deployed Engineer – AI',
    companies: ['Google', 'Salesforce', 'Apple'],
    prompt:
      'Your team is rolling out a major agent upgrade (new model + rewritten planner + updated tool set). Offline evals pass, yet real user conversations are messier and multi-turn. Design a safe shadow deployment and randomized A/B evaluation framework to prove lift before migrating 100% of production traffic.',
    constraints: [
      'Shadow execution of the candidate agent must NEVER trigger duplicate side-effecting writes (emails, Jira tickets, DB mutations).',
      'Randomized A/B bucketing must be sticky by `user_id` or `tenant_id` so a single user never flips agent behavior mid-conversation.',
      'Experiment readouts must measure business outcomes (resolution, escalation, retry/rephrase) alongside cost and latency — not just thumbs-up rates.',
      'Must define minimum sample size, guardrail metrics, and automated early-abort rollback rules.',
    ],
    starterNotes: `## AI-028: Shadow Deployments & A/B Evaluation Notes

### 1. Side-Effect-Free Shadow Deployment
- Async request mirroring & dry-run/stubbed write tool adapter:
- Comparing control vs. shadow traces (cost, latency, tool diff, LLM judge):

### 2. Sticky A/B Experiment Design
- Assignment unit (user_id / tenant_id) & avoiding cross-turn interference:
- Sample ratio mismatch (SRM) check & statistical power:

### 3. Balanced Metrics Hierarchy
- Primary business metrics:
- Guardrail metrics (safety, schema error, p95 latency, cost/session):

### 4. Ramp Schedule & Automated Rollback
`,
    hints: [
      'In shadow mode, wrap every write/mutation tool with a strict Dry-Run Interceptor (logs the intended API payload and returns a synthetic success ACK) so shadow agents NEVER send real emails or create duplicate tickets.',
      'Bucket users stickily by `hash(experiment_id + user_id)` (or `tenant_id` if shared org memory/cache could bleed across arms) — never randomize per single HTTP turn!',
      'Guardrail metrics (cost/turn, p95 latency, tool error rate, safety violations) trigger immediate automated rollback; primary product metrics (task resolution, escalation drop) decide rollout after statistical significance.',
    ],
    referenceApproach: `1. Stage 1 — Zero-Risk Shadow Mode (Async Fork)
   - Mirror 10–100% of incoming production prompts asynchronously to Candidate v2 (user still receives Control v1 immediately; zero added user latency).
   - **Hard Safety Boundary**: inject a read-only/mocked \`ToolExecutor\` proxy for all write/side-effecting tools inside shadow mode. Record the *intended* write call payloads so you can diff them offline against v1 without creating duplicate Jira tickets, Slack posts, or DB changes.
   - Compare offline: latency delta, token cost delta, tool-selection divergence, schema validity, and automated claim-groundedness judge score.

2. Stage 2 — Sticky Randomized A/B Rollout
   - Ramp progressively: 5% -> 20% -> 50% -> 100%.
   - Sticky deterministic hashing by \`tenant_id\` (preferred for B2B to prevent team-level cache/memory spillover) or \`user_id\` for B2C, ensuring an entire multi-turn conversation stays on one variant.
   - Run Sample Ratio Mismatch (SRM) checks daily to catch broken bucketing.

3. Metrics Hierarchy & Statistical Rigor
   - Primary outcome metrics: first-contact resolution rate, human escalation rate, completed task funnel, user thumbs/retention.
   - Guardrail metrics: p95 latency, cost/resolved session, schema/tool error rate, policy violation count.
   - Pre-compute minimum sample size & run for at least 1–2 full business weeks to capture weekday/weekend mix (avoid peeking early!).

4. Automated Rollback & Decision Log
   - Auto-revert ramp pointer to Control v1 if any guardrail breaches threshold (e.g., error rate +2%, p95 latency +30%, cost/session +40%). Archive all experiment configs and outcomes for auditability.`,
    evaluationChecklist: [
      'Wraps all write/mutation tools with a dry-run interceptor during shadow execution',
      'Uses sticky user_id/tenant_id bucketing across multi-turn sessions with SRM checks',
      'Tracks business resolution/escalation metrics plus cost, latency, and safety guardrails',
      'Applies progressive ramp (5% -> 20% -> 50% -> 100%) with full-week statistical power',
      'Automates early-abort rollback on guardrail metric breaches',
    ],
  },
  {
    id: 'AI-029',
    slug: 'fullstack-internal-ai-app-design',
    title: 'Full-stack internal AI app design (FastAPI/React + data layer)',
    difficulty: 'Hard',
    sprintDay: 29,
    topic: 'Voice, Multi-Agent & Production Scale',
    roleFocus: 'Forward Deployed Engineer – AI',
    companies: ['Salesforce', 'Microsoft', 'Google'],
    prompt:
      'Design a production-ready internal AI Analyst web app (React frontend, FastAPI backend, Postgres/Iceberg/Vector data layer) used by 2,500 employees to ask natural-language questions over warehouse metrics and policy docs. Cover streaming UX, citations, auth/RBAC, feedback loops, and failure states.',
    constraints: [
      'Must stream partial tokens and live tool-step progress (e.g., "Searching policy docs…", "Running certified ARR query…") over SSE without blocking FastAPI workers.',
      'Every factual answer must display interactive clickable citations mapped to exact document chunks/pages or reproducible SQL snippets.',
      'Must authenticate via corporate SSO (OIDC/SAML) and isolate user threads, saved prompts, and tool queries by caller RBAC.',
      'Must handle slow queries (>20s), client disconnects (canceling backend LLM streams immediately), and inline thumbs up/down feedback capture.',
    ],
    starterNotes: `## AI-029: Full-Stack Internal AI App Architecture

### 1. System Architecture & Auth Flow
- React SPA (streaming SSE client, citations drawer, feedback widget):
- Async FastAPI gateway (OIDC SSO, rate limits, cancellation propagation):
- Data layer (Postgres app state, Redis cache/limits, Iceberg + Vector + MCP):

### 2. Typed SSE Event Protocol
- Event types (\`status\`, \`token\`, \`citation\`, \`sql_preview\`, \`done\`, \`error\`):
- Handling abort/disconnect cleanly so orphaned LLM calls stop burning tokens:

### 3. Persistence Schema & Feedback Loop
- \`conversations\`, \`messages\`, \`message_citations\`, \`feedback_events\`:
- Routing thumbs-down + reason tags straight into the golden eval backlog:

### 4. Production Resilience & Failure UX
`,
    hints: [
      'Use Server-Sent Events (SSE) over POST/fetch (`ReadableStream`) for unidirectional LLM + tool-status streaming — simpler than WebSockets, HTTP/2 friendly, and clean behind enterprise load balancers.',
      'Propagate `request.is_disconnected()` into an `asyncio` cancellation token inside FastAPI so closing the browser tab stops the downstream LLM/SQL query immediately instead of wasting tokens.',
      'Keep transactional app data (users, threads, messages, citations, feedback) in Postgres while keeping heavy analytics/RAG artifacts in Iceberg + Vector storage.',
    ],
    referenceApproach: `1. End-to-End Architecture
   - **Frontend (React + TypeScript)**: chat & analyst workspace with markdown/table renderer, collapsible "Reasoning / Steps" timeline, clickable side-drawer citations (highlighting exact chunk/page or SQL query + run timestamp), Stop-generating button, and structured feedback modal.
   - **Backend (Async FastAPI)**: OIDC/SAML corporate SSO middleware, per-user token/rate limiter (Redis), orchestrator service emitting typed SSE events, and strictly async HTTP/DB clients (no blocking sync SDK calls on the event loop!).
   - **Data Layer**:
     - Postgres: \`conversations, messages, message_citations, feedback_events, prompt_registry_cache\` (row-level scoped by \`owner_id/tenant_id\`).
     - Analytics/RAG: Iceberg lakehouse + vector/BM25 hybrid store + read-only MCP/semantic metric layer.

2. Typed SSE Streaming Protocol & Cancellation
   - Structured events: \`{ type: "step", label }\`, \`{ type: "token", delta }\`, \`{ type: "citation", id, doc_title, snippet, sql }\`, \`{ type: "done", trace_id, latency_ms }\`, \`{ type: "error", code, retryable }\`.
   - Frontend uses \`AbortController\`; FastAPI polls/propagates disconnect cancellation directly to the active LLM stream and warehouse query ID (\`CANCEL QUERY\`) so stopped requests save cost.

3. Feedback & Eval Flywheel
   - Every response persists exact \`trace_id, prompt_sha, model_id, retrieved_chunk_ids[]\`.
   - Thumbs-down collects category (\`wrong_number, stale_doc, missing_permission, hallucination\`) and pushes sanitized snapshots into the review queue feeding \`AI-021\` golden datasets.

4. Enterprise Polish & Failure States
   - Graceful UI states for partial timeouts, empty RAG abstentions, stale-data banners, and SSO session expiry with draft preservation.`,
    evaluationChecklist: [
      'Uses fully async FastAPI + typed SSE streaming for both tokens and live tool-step updates',
      'Propagates frontend AbortController / disconnect events to cancel live LLM and SQL calls',
      'Renders interactive verifiable citations (doc snippet/page or SQL query + freshness timestamp)',
      'Enforces corporate SSO/OIDC with Postgres thread isolation and delegated warehouse RBAC',
      'Captures structured feedback + full trace lineage feeding back into golden eval datasets',
    ],
  },
  {
    id: 'AI-030',
    slug: 'end-to-end-petabyte-scale-ai-data-platform',
    title: 'End-to-end petabyte-scale AI data platform architecture',
    difficulty: 'Hard',
    sprintDay: 30,
    topic: 'Voice, Multi-Agent & Production Scale',
    roleFocus: 'Apple AiDP Software Engineer: AI',
    companies: ['Apple', 'Salesforce', 'Google'],
    prompt:
      'Capstone Architecture: Design a unified petabyte-scale AI & Data Platform supporting 500M+ daily structured events, 100M+ unstructured documents, batch ML/LLM enrichment, multi-tenant RAG serving, governed SQL/MCP agents, real-time Voice AI, and continuous eval/FinOps governance across multiple cloud regions.',
    constraints: [
      'Must support both sub-second online serving (<80 ms hybrid retrieval, <800 ms Voice AI p50) and high-throughput petabyte Iceberg batch backfills.',
      'Strict multi-tenant isolation, PII redaction before external inference, regional data residency (EU/US), and GDPR erasure across lakehouse *and* vector indexes.',
      'Must sustain a $500K/mo total platform budget ceiling via tiered storage, model routing, caching, compaction, and FinOps attribution.',
      'Zero single points of failure across AZs/regions with defined RPO/RTO, replayability, and automated eval/safety gates on every release.',
    ],
    starterNotes: `## AI-030: Petabyte-Scale AI Data Platform Capstone

### 1. Control Plane vs. Data Plane Overview
- Ingestion (Kafka/CDC + Document Connectors -> Iceberg Bronze/Silver/Gold):
- AI Enrichment (Batch Embedding, Chunking, PII Gateway, Content-Addressed Cache):

### 2. Serving Plane (RAG, Agents/MCP, Voice AI)
- Multi-tenant Vector + BM25 Hybrid Search & Reranking:
- Semantic Metric Layer (BYOM) + Read-Only MCP + Durable Agent Runtime:
- Edge WebRTC Voice AI Pipeline & Multi-Model Gateway:

### 3. Security, Residency & GDPR Across Storage + Indexes
- KMS crypto-shredding, ACL sync, ZDR model routing, audit logs:

### 4. Reliability, Eval Flywheel, Multi-Region DR & FinOps
- RPO/RTO targets, shadow/A-B promotion, cost levers under $500K/mo:
`,
    hints: [
      'Tie the entire 30-day sprint together cleanly into 4 cohesive planes: (1) Lakehouse & Ingestion, (2) AI Enrichment & Feature/Index Plane, (3) Online Serving Plane (Hybrid RAG, MCP/Agents, Voice), and (4) Governance/Eval/FinOps Control Plane.',
      'Make Iceberg the single immutable system of record — every vector index, BM25 index, semantic cache, and fine-tuning dataset should be derivable and replayable from Iceberg snapshots.',
      'Explicitly trace one tough cross-cutting flow end-to-end (e.g., GDPR delete of a customer doc: Kafka tombstone -> Iceberg Silver/Gold delete -> reverse cache bust -> vector/BM25 delete -> verified audit log).',
    ],
    referenceApproach: `1. System-of-Record Lakehouse Plane (Petabyte Scale)
   - Unified Ingestion: Kafka/Debezium CDC for structured events + incremental document/ACL connectors into **Apache Iceberg** (Bronze append-only -> Silver deduped/PII-classified -> Gold chunked & certified marts).
   - Atomic WAP (Write-Audit-Publish) pipelines, scheduled bin-pack compaction, snapshot time-travel, and separate \`content_hash\` vs. \`acl_hash\` to skip unnecessary re-embedding.

2. AI Enrichment & Indexing Plane
   - Distributed GPU/Spark/Ray batch workers running structure-aware chunking, PII tokenization, and token-aware batched embedding backed by a content-addressed inference cache.
   - Incremental Iceberg snapshot diffs drive dual sync into tiered **Hybrid Search** (BM25 + quantized SQ8/HNSW vector shards with FP16 rescoring; dedicated shards for enterprise whales, partitioned namespaces for SMBs).

3. Online Serving & Agentic Plane
   - **API / App Layer**: Async FastAPI + React SSE UI with corporate SSO and interactive citations.
   - **RAG Pipeline**: Auth-injected tenant/ACL filters -> L1/L2 entity-guarded semantic cache -> parallel BM25+Dense -> RRF -> cross-encoder rerank (<120 ms) + abstention floor.
   - **Governed Agents**: BYOM semantic metric layer + read-only OAuth-delegated MCP over Trino/BigQuery (AST + 50 GB dry-run cost gates) + durable checkpointed multi-agent orchestrator (Retrieval/Reasoning/Verifier/Action) with HITL async pauses.
   - **Voice AI Edge**: Regional WebRTC/Opus media servers -> streaming STT -> fast cached LLM -> clause-pipelined TTS with \`turn_id\` barge-in cancellation (<=800 ms p50).
   - **Model Gateway**: Small-vs-large router (<=15 ms), prefix caching, TTFT timeouts, circuit breakers, and multi-provider regional failover.

4. Cross-Cutting Governance, Eval & FinOps Control Plane
   - **Security & GDPR**: Reversible request-scoped PII vault, fail-closed egress scanner, per-tenant KMS crypto-shredding, EU/US residency isolation. Cross-layer deletion traces: source tombstone -> Iceberg -> vector/BM25 -> reverse semantic cache invalidation (<=15 min SLA).
   - **Quality & Releases**: Git-backed immutable prompt registry, deterministic golden CI evals (<4 min PR gate), calibrated claim-level LLM-as-judge, label-free drift monitoring, shadow (dry-run writes) -> sticky A/B ramps.
   - **DR & FinOps ($500K/mo cap)**: Active-active stateless serving across AZs/regions, Iceberg metadata replication (RPO <=15 min, RTO <=30 min), per-tenant token chargeback, and automated budget circuit breakers.`,
    evaluationChecklist: [
      'Unifies Iceberg system-of-record with replayable enrichment, hybrid RAG, MCP agents, and Voice AI planes',
      'Traces a complete cross-cutting flow (e.g., GDPR delete or ACL revocation) across lakehouse, index, and cache',
      'Enforces regional residency, KMS isolation, fail-closed PII gateway, and least-privilege agent execution',
      'Integrates model routing, prefix caching, compaction, and tenant chargeback within the $500K/mo budget',
      'Connects CI golden evals, shadow/A-B ramps, drift monitors, and explicit multi-region RPO/RTO targets',
    ],
  },
];

const AI_COMPLEXITY_BY_ID: Record<
  string,
  {
    targetTimeComplexity: string;
    targetSpaceComplexity: string;
    complexityQuestion: string;
    complexityAnswer: string;
  }
> = {
  'AI-001': {
    targetTimeComplexity: 'O(n) batched token pass (Δ changed rows)',
    targetSpaceComplexity: 'O(n · d) vector store + O(b) micro-batch',
    complexityQuestion:
      'What is the API round-trip and vector storage complexity for 12M records when only Δ rows change nightly?',
    complexityAnswer:
      'Content-hash diffing skips unchanged rows so cost/time scales `O(Δ)` instead of `O(n)`. Dynamic batching cuts API round-trips by ~128× (`ceil(Δ / b)` calls). Vector storage grows `O(n · d)` where `d` is embedding dimension.',
  },
  'AI-002': {
    targetTimeComplexity: 'O(n) single layout parse',
    targetSpaceComplexity: 'O(n) chunk + parent index',
    complexityQuestion:
      'What is the parsing time and index-size blowup when using overlapping chunks + parent-child mapping?',
    complexityAnswer:
      'AST/layout parsing streams documents in `O(n)` tokens. With 10–15% overlap plus parent references, chunk storage scales `O(n)` (~1.15×–1.4× raw text tokens, bounded by table header repetition).',
  },
  'AI-003': {
    targetTimeComplexity: 'O(log n) ANN vs O(n · d) exact scan',
    targetSpaceComplexity: 'O(n · d) FP32/SQ8 index memory',
    complexityQuestion:
      'Compare exact brute-force similarity vs. quantized HNSW/IVF search latency and RAM footprint at 50M × 1,536 dims.',
    complexityAnswer:
      'Brute-force costs `O(n · d)` per query (prohibitive at 50M). HNSW/IVF cuts lookup to ~`O(log n)` (or `O(nlist_probe · d)`). Raw FP32 uses `O(n · d)` (~307 GB); SQ8 cuts RAM ~4× (~77 GB) before exact top-150 rescoring.',
  },
  'AI-004': {
    targetTimeComplexity: 'O(n) tokens, max 2 repair round-trips',
    targetSpaceComplexity: 'O(1) per-record schema state',
    complexityQuestion:
      'What is the worst-case LLM API round-trip count and token overhead of a bounded self-repair validation loop?',
    complexityAnswer:
      'Normal decoding is `O(n)` output tokens with 1 API call; worst-case repair is capped at 3 calls (1 initial + 2 retries) passing only compact field error paths, keeping validation memory `O(1)` per invoice.',
  },
  'AI-005': {
    targetTimeComplexity: 'O(n²) uncached attention, O(n) cached prefix',
    targetSpaceComplexity: 'O(t) per-tenant quota window',
    complexityQuestion:
      'How do input, cached prefix, and output tokens drive compute/cost complexity across 1M requests/day?',
    complexityAnswer:
      'Self-attention scales `O(n²)` in total sequence length on uncached compute, while prefix KV caching makes repeated system/tool tokens ~`O(1)` marginal billing. Runtime sliding-window limiters use `O(t)` Redis keys for `t` active tenants.',
  },
  'AI-006': {
    targetTimeComplexity: 'O(1) registry lookup, O(g) CI eval gate',
    targetSpaceComplexity: 'O(v) immutable prompt versions',
    complexityQuestion:
      'What is the runtime overhead of resolving immutable prompt bundles vs. CI regression testing cost?',
    complexityAnswer:
      'Serving resolves `prod -> sha` in `O(1)` from a local/Redis TTL cache (sub-ms, <30s rollback). CI cost scales linearly `O(g)` with the number of golden cases per changed workflow.',
  },
  'AI-007': {
    targetTimeComplexity: 'O(n) linear scan (regex + local NER)',
    targetSpaceComplexity: 'O(p) ephemeral per-request vault',
    complexityQuestion:
      'What is the per-request latency and memory complexity of reversible PII tokenization before LLM egress?',
    complexityAnswer:
      'Compiled regex/Luhn checks and quantized local NER scan text in `O(n)` tokens (<25 ms p95). The reversible placeholder map holds only `O(p)` detected PII spans strictly for the lifetime of that single request.',
  },
  'AI-008': {
    targetTimeComplexity: 'O(Δ) incremental snapshot diff',
    targetSpaceComplexity: 'O(n) Iceberg table + tombstone log',
    complexityQuestion:
      'Compare full nightly corpus re-indexing vs. incremental Iceberg snapshot + ACL-hash diffing.',
    complexityAnswer:
      'Snapshot diffs scale `O(Δ)` with changed/deleted docs instead of `O(n)` full corpus scans. Decoupling `acl_hash` from `content_hash` keeps permission-only updates at `O(1)` embedding cost per changed doc.',
  },
  'AI-009': {
    targetTimeComplexity: 'O(p) single partition + O(1) cache hit',
    targetSpaceComplexity: 'O(p) staged WAP branch',
    complexityQuestion:
      'What is the recompute cost and API spend on a retry when combining WAP partitions with a content-addressed AI cache?',
    complexityAnswer:
      'Work is scoped to `O(p)` rows in partition `ds` (never the full `O(n)` table). On retries, content-addressed cache hits drop redundant LLM calls from `O(p)` toward `O(1)` delta items.',
  },
  'AI-010': {
    targetTimeComplexity: 'O(log m) filtered HNSW / O(m) small exact',
    targetSpaceComplexity: 'O(n) partitioned shards + ACL bitsets',
    complexityQuestion:
      'How does selective tenant/ACL filtering shift vector search complexity for SMB (500 docs) vs. Whale (20M docs) tenants?',
    complexityAnswer:
      'For small matching sets (`m < 20K`), exact pre-filtered scan runs in `O(m · d)` (<5 ms, 100% recall). For large tenants, dedicated filtered-HNSW shards deliver ~`O(log m)` latency without post-filter starvation.',
  },
  'AI-011': {
    targetTimeComplexity: 'O(log n) parallel BM25 + ANN, O(k log k) RRF',
    targetSpaceComplexity: 'O(n) inverted + vector index',
    complexityQuestion:
      'What is the latency complexity of parallel BM25 + dense vector retrieval followed by Reciprocal Rank Fusion (RRF)?',
    complexityAnswer:
      'BM25 and ANN execute in parallel (`max(T_bm25, T_ann)` ~`O(log n)`). Fusing the top-`k` lists (e.g., 50+50) with RRF takes `O(k log k)` CPU time — negligible compared to network/index I/O.',
  },
  'AI-012': {
    targetTimeComplexity: 'O(k · L²) cross-encoder rerank',
    targetSpaceComplexity: 'O(k · L) batched GPU activations',
    complexityQuestion:
      'Why is a cross-encoder applied only to top-`k` (e.g., 50) candidates rather than the entire corpus?',
    complexityAnswer:
      'Cross-attention attends jointly over query + chunk tokens (`O(L²)` per pair, `O(k · L²)` total). Running on `k=50` fits inside ~120 ms p95 on FP16 GPU, whereas running across `n` million docs would be intractable.',
  },
  'AI-013': {
    targetTimeComplexity: 'O(1) L1 exact / O(log c) L2 semantic',
    targetSpaceComplexity: 'O(c) cache + O(d_links) reverse index',
    complexityQuestion:
      'What is the lookup and invalidation complexity of a two-tier semantic query cache keyed by document lineage?',
    complexityAnswer:
      'L1 exact hash hits in `O(1)`; L2 tenant-scoped vector lookup takes `O(log c)` reusing the query embedding. Reverse `doc_id -> cache_keys` invalidation deletes affected entries in `O(affected)` rather than scanning all `c` keys.',
  },
  'AI-014': {
    targetTimeComplexity: 'O(1) metric lookup + warehouse scan',
    targetSpaceComplexity: 'O(m) versioned metric catalog',
    complexityQuestion:
      'How does compiling structured semantic-metric calls compare to letting LLMs generate ad-hoc SQL joins?',
    complexityAnswer:
      'Metric catalog lookup/compilation is `O(1)`–`O(m)` over certified specs with deterministic SQL generation (zero retry loops or fan-out explosions), bounding LLM round-trips and warehouse scan cost.',
  },
  'AI-015': {
    targetTimeComplexity: 'O(t) tool-schema prefix tokens per turn',
    targetSpaceComplexity: 'O(1) server-bound session context',
    complexityQuestion:
      'How does exposing 48 tools vs. 12 dynamically scoped tools affect token cost, latency, and selection accuracy?',
    complexityAnswer:
      'Every extra tool schema adds `O(t)` prompt tokens on *every* agent turn and expands the attention distractor space. Pruning 48 -> <=12 relevant tools cuts prefix cost ~4× and sharply lifts tool-call accuracy.',
  },
  'AI-016': {
    targetTimeComplexity: 'O(log m) catalog search + dry-run scan',
    targetSpaceComplexity: 'O(page_size) cursor-bounded payload',
    complexityQuestion:
      'Why does progressive MCP schema discovery (`search -> describe -> dry_run -> execute`) beat dumping all DDLs into context?',
    complexityAnswer:
      'Loading 10K DDLs blows token complexity to `O(tables · cols)` per call. Progressive discovery keeps context `O(1)` (~a handful of relevant tables) and cursor pagination caps output payloads at `O(page_size)` (<=64 KB).',
  },
  'AI-017': {
    targetTimeComplexity: 'O(AST) static parse + bounded dry-run',
    targetSpaceComplexity: 'O(1) per-session budget counter',
    complexityQuestion:
      'What is the guardrail overhead compared to the blast radius of an unpartitioned 400 TB cross-join?',
    complexityAnswer:
      'SQL AST inspection runs in `O(query_length)` (<5 ms) and prevents `O(n · m)` Cartesian explosions. Session budget counters use `O(1)` Redis state to stop multi-query retry loops before spend spikes.',
  },
  'AI-018': {
    targetTimeComplexity: 'O(s) bounded steps (<= 15 turns)',
    targetSpaceComplexity: 'O(s) checkpoint rows + compacted memory',
    complexityQuestion:
      'How does step-level compaction keep token cost from growing `O(s²)` over a 20-step agent run?',
    complexityAnswer:
      'Re-sending full raw tool outputs on every step grows cumulative prompt tokens `O(s²)`. Compaction + URI pointers keep working context bounded so multi-step cost grows closer to `O(s)`.',
  },
  'AI-019': {
    targetTimeComplexity: 'O(1) TTFT-bounded failover (<= 2 retries)',
    targetSpaceComplexity: 'O(1) rolling circuit-breaker window',
    complexityQuestion:
      'How do circuit breakers and a 10% retry budget prevent `O(r · load)` amplification storms during provider outages?',
    complexityAnswer:
      'Unbounded retries multiply outage traffic by `(1 + retries)`, stalling recovery. Capping retries to 10% with open-circuit failover bounds extra load to `O(1.1×)` and keeps p99 latency under 8 s.',
  },
  'AI-020': {
    targetTimeComplexity: 'O(g) pre-code evals per workflow',
    targetSpaceComplexity: 'O(1) spec & rollback gate config',
    complexityQuestion:
      'What is the iteration cost trade-off between spec-driven eval gates and ad-hoc prompt tweaking?',
    complexityAnswer:
      'Upfront golden cases cost `O(g)` eval calls per PR but eliminate weeks of unbounded manual regression loops and P0 incident rollbacks in production.',
  },
  'AI-021': {
    targetTimeComplexity: 'O(g) parallel PR gate (<= 4 min)',
    targetSpaceComplexity: 'O(g) frozen fixture snapshots',
    complexityQuestion:
      'How does deterministic-first grading + fixture freezing affect CI eval runtime, cost, and variance?',
    complexityAnswer:
      'Exact/AST/SQL assertions run in `O(1)` ms with $0 LLM cost; reserving judges for prose cuts CI API spend ~5–10×. Parallelizing ~100 stratified cases holds PR gate wall time under 4 min.',
  },
  'AI-022': {
    targetTimeComplexity: 'O(n) pipelined stream (<800 ms p50)',
    targetSpaceComplexity: 'O(1) clause-level micro-buffer',
    complexityQuestion:
      'Compare serial batch STT->LLM->TTS latency vs. clause-pipelined streaming latency.',
    complexityAnswer:
      'Serial batching sums every full stage (`T_stt + T_llm + T_tts` ≈ 4.5 s). Full-duplex streaming overlaps them so perceived latency equals only first-chunk startup (`O(first_clause)` ≈ 660–870 ms p50) with `O(1)` buffer memory.',
  },
  'AI-023': {
    targetTimeComplexity: 'O(1) turn_id cancel & audio flush (<150 ms)',
    targetSpaceComplexity: 'O(k) word-timestamp alignment buffer',
    complexityQuestion:
      'What is the cancellation latency and state-memory footprint of monotonic `turn_id` barge-in handling?',
    complexityAnswer:
      'Incrementing `turn_id` and emitting `FLUSH_AUDIO` cancels downstream streams in `O(1)` (<150 ms halt). Keeping TTS word-timestamp cursors takes `O(k)` per active utterance for exact heard-text truncation.',
  },
  'AI-024': {
    targetTimeComplexity: 'O(critical_path) parallel DAG fan-out',
    targetSpaceComplexity: 'O(a) compact typed handoff artifacts',
    complexityQuestion:
      'How does typed JSON handoff between specialists compare in token cost vs. forwarding raw 14K-token histories?',
    complexityAnswer:
      'Parallel sub-agents reduce wall time from `Σ T_i` to `max T_i` on independent branches. Passing typed JSON summaries keeps inter-agent tokens `O(a)` instead of `O(agents · full_history)` quadratic bloat.',
  },
  'AI-025': {
    targetTimeComplexity: 'O(c) claim checks (async on 95% traffic)',
    targetSpaceComplexity: 'O(1) per-trace judge verdict',
    complexityQuestion:
      'How do deterministic pre-checks and async sampling control the cost and latency overhead of LLM-as-a-judge?',
    complexityAnswer:
      'Deterministic number/citation checks catch ~40% of numerical errors in `O(1)` ms at $0. Async 10–20% sampling keeps online user latency overhead at 0 ms while claim-level checks scale linearly `O(c)` with answer claims.',
  },
  'AI-026': {
    targetTimeComplexity: 'O(1) aggregate lag + O(b) batch drift check',
    targetSpaceComplexity: 'O(w) rolling histogram window',
    complexityQuestion:
      'What is the compute complexity of label-free drift monitoring across millions of daily queries?',
    complexityAnswer:
      'Freshness/parity queries use `O(1)` partition metadata. Histogram/PSI drift compares compressed summaries over window `w` (`O(b)` batch pass), catching regressions without storing raw full-history vectors in memory.',
  },
  'AI-027': {
    targetTimeComplexity: 'O(1) <=15 ms router + weighted mix',
    targetSpaceComplexity: 'O(1) classifier head weights',
    complexityQuestion:
      'Analyze the cost & latency math when routing 65% simple queries to a 12× cheaper small model with 10% cascade rate.',
    complexityAnswer:
      'Router overhead is `O(d)` dot-product (<=15 ms reusing the query embedding). Effective cost drops `~50–65%` vs. 100% frontier; beware high cascade rates (>30%), which trigger `2×` serial latency (double-pay trap).',
  },
  'AI-028': {
    targetTimeComplexity: 'O(1) hash bucketing, 0 ms shadow user lag',
    targetSpaceComplexity: 'O(n) offline comparison trace log',
    complexityQuestion:
      'What is the live latency overhead and storage footprint of running shadow execution alongside sticky A/B bucketing?',
    complexityAnswer:
      'Sticky `hash(experiment + tenant_id)` assigns arms in `O(1)`. Async shadow mirroring adds `0 ms` to live user latency while logging dry-run write diffs for offline comparison (`O(n)` storage with retention TTL).',
  },
  'AI-029': {
    targetTimeComplexity: 'O(n) async SSE token stream',
    targetSpaceComplexity: 'O(1) worker memory per SSE stream',
    complexityQuestion:
      'Why does async SSE + disconnect cancellation outperform synchronous buffering on FastAPI for 2,500 concurrent users?',
    complexityAnswer:
      'Streaming yields first tokens immediately (`O(TTFT)`) using non-blocking `O(1)` coroutine memory instead of pinning threads for 20+ seconds. Disconnect propagation cancels upstream LLM/SQL calls instantly.',
  },
  'AI-030': {
    targetTimeComplexity: 'O(Δ) batch + O(log n) serving planes',
    targetSpaceComplexity: 'O(n) Iceberg SoR + tiered index shards',
    complexityQuestion:
      'Explain how separating System-of-Record, Enrichment, Serving, and Control planes keeps petabyte scale inside $500K/mo.',
    complexityAnswer:
      'Iceberg holds petabytes cheaply (`O(n)` object storage); incremental diffs keep enrichment `O(Δ)`; quantized tiered search serves `<80 ms` (`O(log n)`); and model routing + caching bound online LLM spend inside the fixed budget.',
  },
};

export const AI_PROBLEMS: Problem[] = AI_PROBLEM_ITEMS.map((item) => {
  const cx = AI_COMPLEXITY_BY_ID[item.id];
  return {
    id: item.id,
    track: 'AI / GenAI',
    title: item.title,
    difficulty: item.difficulty,
    topic: item.topic,
    companies: item.companies,
    sourceTag: 'Common Pattern',
    prompt: `${item.prompt}\n\nRole calibration: ${item.roleFocus}.`,
    constraints: item.constraints,
    examples: [
      {
        input: `Sprint Day ${item.sprintDay} · ${item.roleFocus}`,
        output: `${item.evaluationChecklist.length}-point evaluation checklist + structured architecture notes`,
        explanation: `Target track slug: ${item.slug}`,
      },
    ],
    hints: item.hints,
    editorial: item.referenceApproach,
    targetTimeComplexity: cx?.targetTimeComplexity,
    targetSpaceComplexity: cx?.targetSpaceComplexity,
    complexityQuestion: cx?.complexityQuestion,
    complexityAnswer: cx?.complexityAnswer,
    starterCode: item.starterNotes,
    solutionCode: item.referenceApproach,
    scenarioPoints: item.evaluationChecklist,
    sprintDay: item.sprintDay,
    tags: [item.roleFocus.split(' ')[0], 'AI/Agentic'],
    displayNote: `Calibrated for ${item.roleFocus} · Slug: ${item.slug}`,
  };
});
