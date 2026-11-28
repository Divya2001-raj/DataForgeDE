import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const GENAI_SETS_1_2: McqSet[] = [
  buildMcqSet({
    id: 'mcq-genai-01',
    setNumber: 39,
    trackId: 'genai',
    trackSetIndex: 1,
    title: 'Production RAG Chunking, Hybrid BM25 + Vector Search & Reciprocal Rank Fusion',
    focusSummary: 'Semantic/hierarchical chunking & parent-document retrieval, table/code-aware PDF parsing, dense embedding blind spots on exact SKUs/error codes, BM25 + Vector Hybrid Search, RRF, and cross-encoder reranking.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Teaches the real data-engineering architecture behind enterprise RAG pipelines—where 80% of retrieval failures come from bad chunking and naive single-vector search.',
        explanation:
          'Most toy RAG demos split PDFs at naive 500-character cuts, embed with one model, and take top-5 cosine similarity. In production over engineering runbooks, Dataflow error logs, and legal contracts, fixed character cuts slice JSON/SQL tables in half, pure dense embeddings **miss exact IDs (`ERR_QUOTA_429`, `SKU-9941`)**, and top-5 similarity pushes irrelevant boilerplate above key clauses. Production RAG fixes this with **structure-aware hierarchical chunking**, **Hybrid Retrieval (Dense Vector + Sparse BM25)** fused via **Reciprocal Rank Fusion (RRF)**, and **Cross-Encoder Reranking**.',
        keyTerms: [
          {
            term: 'Structure-Aware / Hierarchical Parent-Child Chunking',
            definition: 'Splitting documents along natural headings, paragraphs, and intact tables (never mid-row!)—often embedding tight ~250-token child chunks for sharp retrieval precision while returning the richer **1,000-token Parent Section** to the LLM!',
          },
          {
            term: 'Dense Vector vs Sparse Keyword (BM25) Search',
            definition: '**Dense embeddings** match semantic synonyms (*"pipeline OOM"* <-> *"out of memory"*); **BM25/SPLADE sparse search** matches exact rare identifiers (*"`ConcurrentAppendException`"*, *"`bq-2041-us`"*). Production RAG combines both!',
          },
          {
            term: 'Reciprocal Rank Fusion (RRF)',
            definition: 'Combining heterogeneous ranked lists (`BM25` + `Vector`) without fragile score normalization using `sum(1 / (k + rank_i))` (`k = 60`), promoting documents ranked well by EITHER or BOTH engines cleanly.',
          },
          {
            term: 'Bi-Encoder vs Cross-Encoder Reranker',
            definition: '**Bi-Encoders** embed queries & docs separately (`O(1)` ANN lookup across 10M chunks); **Cross-Encoders** jointly attend `(query, chunk)` across the **Top 50 candidates** to reorder the final Top 5 with far higher accuracy!',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Traces why naive vector search fails on an exact incident code and how Hybrid RRF + Reranking recovers it immediately.',
        title: 'Debugging Missing Exact Incident Code Matches in a DataOps RAG Copilot',
        input: 'Engineer asks: *"Why did Dataflow job error `SDK_HARNESS_EXIT_137` happen?"* across 200,000 runbook & incident postmortem chunks.',
        transformation:
          'Pure Dense Cosine search returns generic `"Dataflow worker exit troubleshooting"` docs (ranks `SDK_HARNESS_EXIT_137` at #38 because the rare token wasn’t strongly distinguished in embedding space!). Adding **BM25 keyword search** puts the exact postmortem at **BM25 Rank #1**, **RRF (`1/(60+1) + 1/(60+38)`)** promotes it to Top 3, and the **Cross-Encoder Reranker** confirms it at **#1**!',
        output: 'LLM receives the exact `SDK_HARNESS_EXIT_137` root-cause & OOM mitigation steps with cited runbook section.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Provides a battle-tested production RAG data pipeline checklist.',
        steps: [
          {
            stepTitle: 'Step 1: Parse PDFs/Tables Into Structured Markdown/HTML Before Chunking',
            detail: 'Raw `pypdf` mangles multi-column PDFs and financial tables into scrambled numbers! Use layout-aware parsers (Gemini Multimodal / Document AI / Docling / Unstructured) to keep tables intact as Markdown or serialized row summaries.',
          },
          {
            stepTitle: 'Step 2: Inject Contextual Document Headers Into Every Child Chunk',
            detail: 'A chunk saying *"Fee is 2.5% after day 30"* loses meaning alone—prepend `[Doc: Acme Enterprise MSA 2026 | Section: Late Payment Penalties]` (Contextual Retrieval) before computing embeddings!',
          },
          {
            stepTitle: 'Step 3: Implement Two-Stage Retrieval (Hybrid Top-50 -> Rerank Top-5)',
            detail: 'Use fast **Hybrid BM25 + Vector (RRF)** to pull Top 40–60 candidates cheaply, then run a **Cross-Encoder Reranker** (`Cohere Rerank` / `Vertex Ranking API` / `BGE-Reranker`) down to Top 5–8 chunks!',
          },
          {
            stepTitle: 'Step 4: Re-Embed Incrementally via Content Checksums (`sha256`), Never Re-Embedding Unchanged Docs Nightly',
            detail: 'Track `(doc_id, chunk_hash, embedding_model_version)` in BigQuery/Postgres so nightly pipeline runs only call embedding APIs on added/modified chunks—cutting embedding cost & drift 95%!',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Arms you for Data Engineering RAG design questions covering ingestion, chunking, ACL security filtering, and incremental sync.',
        clarifyingChecks: [
          'Do documents contain exact SKUs, SQL table names, or error codes (mandating Hybrid BM25 + Vector)?',
          'Are documents permission-restricted (HR/Finance ACLs must enforce **pre-filtering / document-level RBAC** at retrieval time!)?',
          'Can documents update or get deleted cleanly without leaving orphaned zombie chunks in the vector index?',
        ],
        baselineToOptimal:
          'Baseline uses naive 500-char slicing, `pypdf` broken tables, dense-only similarity, and full re-ingestion nightly. Optimal uses layout-aware parsing, Parent-Child + Contextual Header chunking, incremental `sha256` diff sync + ACL pre-filtering, Hybrid BM25+Vector RRF, and Cross-Encoder reranking.',
        commonTraps: [
          'Splitting a 40-row pricing table across chunks without repeating column headers -> Chunk 2 has bare numbers with zero column names!',
          'Deleting a document in Google Drive/Confluence without deleting all its `chunk_id`s from the Vector Index -> **zombie hallucinated citations** linking to 404 docs!',
          'Enforcing document ACLs **AFTER** LLM generation (or post-filtering Top-5 down to 0 results!) instead of passing `WHERE tenant_id = ... AND acl_group IN (...)` inside retrieval!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Pure Dense Embeddings Blind Spot on Exact Identifiers (`BM25 + RRF`)',
        scenarioPrompt:
          'Your DataOps RAG copilot answers general conceptual questions well (*"how does Dataflow watermark work"*), yet fails whenever engineers paste exact identifiers like **`ERROR_BQ_RATE_LIMIT_403`**, **`SKU-99410-B`**, or table names like **`dim_fx_rates_v2`**! Why does dense cosine similarity struggle here, and what fixes it?',
        options: [
          'Increase chunk overlap to 500 characters.',
          'Switch from `cosine` to `Euclidean L2`.',
          'Dense bi-encoder embeddings compress meanings into continuous vectors and frequently **blur rare out-of-vocabulary alphanumeric IDs**; combine Dense Vector Search with **Sparse Keyword / BM25 Search** fused via **Reciprocal Rank Fusion (RRF)**!',
          'Use a larger `temperature = 0.9` on the LLM.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Semantic embeddings map concepts smoothly (*"car" ~ "automobile"*) but struggle to preserve exact rare alphanumeric serials/error strings! **Hybrid Retrieval (Dense + BM25)** fused via **RRF** (`1 / (60 + rank)`) captures both conceptual intent AND exact token hits seamlessly.',
          whyOptionsFail: [
            'More overlap doesn’t give dense vectors exact lexical token matching.',
            'L2 and cosine are mathematically equivalent on unit-normalized embeddings.',
            'Verified: Hybrid Dense + BM25 + RRF fixes exact identifier blind spots.',
            'LLM temperature happens after retrieval already missed the document.',
          ],
          interviewerFollowUp:
            'Why does **Reciprocal Rank Fusion (`1 / (k + rank)`)** beat directly summing raw `bm25_score + cosine_similarity`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Parent-Child ("Small-to-Big") Chunking Trade-Off',
        scenarioPrompt:
          'Testing chunk sizes on technical manuals: tiny **150-token** chunks retrieve exact sentences cleanly, yet the LLM gives shallow incomplete answers lacking surrounding caveats! Conversely, **1,500-token** chunks dilute embeddings across 4 topics so relevant passages rank poorly! Which chunking pattern gives **both** sharp retrieval AND rich LLM context?',
        options: [
          'Embed 5,000-token whole chapters.',
          '**Small-to-Big (Parent-Child) Chunking**: index & embed small focused **200–300 token child chunks** (high embedding signal-to-noise!) linked by `parent_id`, then fetch the full **1,000–1,500 token Parent Section** to pass into the LLM prompt!',
          'Embed only the document title.',
          'Truncate all PDFs to page 1.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Decoupling **Retrieval Unit (small sharp child chunk)** from **Generation Unit (rich parent section)** resolves the classic chunk-size dilemma: crisp vector match on a specific paragraph, plus full surrounding caveats, exceptions, and code blocks passed to the generator!',
          whyOptionsFail: [
            'Huge multi-topic embeddings blur vectors badly ("lost in the middle" + weak cosine signal).',
            'Verified: Parent-Child (Small-to-Big) chunking gives crisp vector recall + complete LLM context.',
            'Titles miss deep technical details inside sections.',
            'Massive information loss.',
          ],
          interviewerFollowUp:
            'Notice too: if TWO adjacent child chunks match from the exact same `parent_id`, why must your context assembler **deduplicate `parent_id`s** before stuffing the prompt?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'PDF Table Extraction Corruption & Context-Header Injection',
        scenarioPrompt:
          'You run `pypdf.extract_text()` + `RecursiveCharacterTextSplitter(chunk_size=500)` over 10,000 multi-page enterprise SLA PDFs containing multi-column pricing tables. Users ask *"What is the Platinum tier overage rate?"* and the LLM quotes the **Gold tier** number right next to it! What two ingestion failures occurred?',
        options: [
          'Naive `pypdf` scrambles 2D multi-column tables horizontally into garbled line order AND fixed 500-char slicing chops table rows away from their column headers! Use **layout-aware/multimodal PDF parsing** (extracting intact Markdown/HTML tables) AND keep tables intact (repeating table headers + doc section titles in every chunk)!',
          'Embeddings only read ASCII lowercase letters.',
          'Increase `chunk_size` to `501`.',
          'Remove all numbers before embedding.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Plain text extractors read left-to-right blindly across column gutters and split multi-page tables without repeating column headers—leaving orphaned numbers with zero column alignment! Layout-aware parsing (`Document AI` / `Gemini Multimodal` / `Docling`) preserves 2D table structure cleanly in Markdown/HTML.',
          whyOptionsFail: [
            'Verified: layout-aware PDF/table extraction + Contextual Header injection fixes multi-column & table-header drift.',
            'Modern tokenizers handle mixed case & symbols.',
            'Doesn’t fix 2D layout scrambling or missing headers.',
            'Destroys the exact pricing figures users ask for!',
          ],
          interviewerFollowUp:
            'For **100-row dense financial tables** inside PDFs that exceed a single chunk, how does converting each row into a self-contained **key-value sentence (`"Tier: Platinum | Monthly: $500 | Overage: $0.02/GB"`)** or repeating the Markdown header row keep every split chunk accurate?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Two-Stage Cross-Encoder Reranking vs Top-K Vector Alone',
        scenarioPrompt:
          'Why do production RAG pipelines pull **Top 50** chunks from Hybrid Vector+BM25 and then run a **Cross-Encoder Reranker** down to **Top 5**, rather than running the Cross-Encoder across all 1,000,000 chunks directly?',
        options: [
          'A **Cross-Encoder** runs full transformer self-attention jointly across `(query + chunk)` tokens—achieving far higher relevance accuracy than compressed single-vector dot products, **but costing `O(N)` neural forward passes** (impossible over 1M docs, `<150ms` on just the Top 50 candidates!).',
          'Bi-encoders are always more accurate than Cross-encoders.',
          'Cross-encoders can only inspect 5 characters.',
          'Vector databases forbid returning more than 50 IDs.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Classic precision-speed funnel! **Stage 1 (Bi-Encoder + BM25)** precomputes document representations offline for millisecond ANN retrieval across millions of chunks (high recall); **Stage 2 (Cross-Encoder Reranker)** spends rich cross-attention compute ONLY on the Top 50 survivors to order Top 5 sharply!',
          whyOptionsFail: [
            'Verified: Stage-1 ANN/BM25 (`O(log N)` high recall) -> Stage-2 Cross-Encoder (`Top 50 -> Top 5` high precision) is the production standard.',
            'Cross-Encoders are strictly more expressive/accurate than compressed fixed-dim bi-encoders.',
            'They process full query + chunk token pairs (512–4096 tokens).',
            'False.',
          ],
          interviewerFollowUp:
            'If a query produces Top 50 chunks that ALL score `< 0.15` on the Cross-Encoder Reranker (out-of-domain question!), how does a **reranker confidence threshold** prevent the LLM from hallucinating over garbage chunks?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Orphaned Zombie Chunks & Incremental `sha256` Sync Pipeline',
        scenarioPrompt:
          'A company updates its internal HR handbook on Confluence weekly (editing 30 pages, deleting 5 deprecated policies). Their RAG ingestion script just chunks & upserts `chunk_id = uuid4()`, **never deleting old chunks for edited/removed pages**! Within 3 months, the bot cites **contradictory expired 2024 policies** alongside 2026 rules! What ingestion design fixes this?',
        options: [
          'Use **`upsert` with deterministic `chunk_id`s (`doc_id + chunk_index` or `sha256`)** PLUS **transactional document-level tombstone sync**: whenever `doc_id` updates or disappears from source, **delete all prior chunks `WHERE doc_id = X`** (before inserting new chunks if `doc_sha256` changed)—skipping embedding API calls completely for unchanged docs!',
          'Re-embed and wipe the entire 5M-chunk index from scratch every hour.',
          'Tell the LLM to guess which policy sounds newer.',
          'Append `"NEW"` to every chunk.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Random `uuid4()` chunk IDs cause duplicate stale chunks on every edit (`zombie chunks`!). Maintaining a document manifest (`doc_id -> content_sha256`) + deterministic replace/delete-by-`doc_id` removes superseded/deleted policies cleanly while skipping 99% of unchanged docs during incremental sync!',
          whyOptionsFail: [
            'Verified: deterministic `doc_id` manifest sync (`sha256` diff + delete-old-chunks-by-`doc_id`) eliminates zombie chunks & redundant embedding spend.',
            'Full hourly rebuilds waste massive embedding API & HNSW index rebuild compute.',
            'Without timestamps/filtering, conflicting chunks confuse the LLM terribly.',
            'Doesn’t delete old chunks.',
          ],
          interviewerFollowUp:
            'Wait: if `doc_id` shrinks from **12 chunks down to 8 chunks** after an edit, why does simple `upsert(doc_id + 0..7)` WITHOUT `DELETE WHERE doc_id = X AND chunk_idx >= 8` (or delete-all-for-`doc_id`) STILL leave orphaned chunks `8..11` behind?!',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'RBAC / ACL Pre-Filtering vs Post-Filtering Collapse in Multi-Tenant RAG',
        scenarioPrompt:
          'Your enterprise RAG indexes Finance, HR, and Engineering docs in one shared vector store. An intern asks *"What is Q4 hiring budget?"*. To enforce security, the backend pulls global `Top-5` chunks first, **THEN filters out HR/Finance chunks** the intern lacks permission for—leaving **0 chunks** even though 3 public Engineering budget docs existed at ranks #6–#8! How do you fix both security AND recall?',
        options: [
          'Enforce security strictly via **Pre-Filtering / Native Index-Aware Filtering (`WHERE tenant_id = ... AND acl_principals && user_groups`)** inside the vector/hybrid query *before* returning Top-K, so Top-5 ALWAYS fills cleanly from **ONLY authorized documents**!',
          'Pass all 5 restricted HR chunks to the LLM and write *"do not reveal secret numbers"* in the system prompt.',
          'Pull Top-500,000 chunks into Python and filter there.',
          'Make all HR salaries public.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Post-filtering after `Top-5` suffers "empty-context collapse" whenever top hits belong to unauthorized groups—AND prompt-level "please hide secrets" is trivially broken by prompt injection! Document ACLs (`allowed_groups[]`) MUST be enforced inside the retrieval filter (`pre-filter` / iterative HNSW traversal) BEFORE finalizing Top-K.',
          whyOptionsFail: [
            'Verified: index-aware ACL pre-filtering prevents both empty post-filter results AND prompt-injection data leaks.',
            'Prompt instructions NEVER provide real security—prompt injection leaks restricted context trivially!',
            'Kills latency and memory.',
            'Catastrophic privacy breach.',
          ],
          interviewerFollowUp:
            'Even inside pre-filtered HNSW vector indexes, what happens to recall when a user’s ACL filter matches **only 0.1% of the corpus** (`extreme selectivity`)—and how do iterative HNSW / partitioned per-tenant indexes handle that?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Contextual Retrieval (Prepending Document Summary/Hierarchy Before Embedding)',
        scenarioPrompt:
          'Inside a 200-page API manual, Section 14 (*"BigQuery Storage Write API"*) contains a standalone paragraph: *"Default throughput limit is 3 GB/s per region; exceeding it triggers HTTP 429."* Embedded alone, that chunk never mentions `"BigQuery"` or `"Storage Write API"`, so searching *"BigQuery Write API quota"* misses it! What zero-infrastructure chunking upgrade fixes this?',
        options: [
          'Prepend **structural/contextual metadata headers** (`"[Doc: GCP Quotas | Service: BigQuery Storage Write API] "`)—or a 1-sentence LLM contextual prefix—to the chunk text **BEFORE generating the embedding**!',
          'Train a brand-new 7B custom embedding model from scratch.',
          'Remove all pronouns with regex.',
          'Duplicate the chunk 50 times.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Isolated chunks routinely drop the subject noun mentioned 3 paragraphs earlier! Prepending hierarchical breadcrumbs (`Doc Title > H1 > H2`)—or Anthropic’s **Contextual Retrieval** (cheap batch LLM 1-sentence situational prefix cached per doc)—anchors every chunk’s semantic embedding and BM25 tokens firmly to its parent entity.',
          whyOptionsFail: [
            'Verified: Contextual Header / Breadcrumb prepending before embedding solves pronoun & missing-subject retrieval failures.',
            'Massive overkill when simple structural headers fix the missing context.',
            'Regex strips readability without injecting the missing entity name `"BigQuery"`.',
            'Pollutes Top-K with duplicates.',
          ],
          interviewerFollowUp:
            'How does **Prompt Caching** (e.g., Gemini Context Caching) slash cost by ~75–90% when generating contextual prefixes across all 100 chunks of a long PDF?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Metadata Pre-Filtering vs Semantic Embedding for Dates/Regions ("Latest Q4 2025")',
        scenarioPrompt:
          'A user asks *"What were our Europe Q4 2025 cloud costs?"*, and the vector store returns chunks from **Asia Q4 2024** and **Europe Q1 2023** because vector embeddings capture `"cloud costs"` strongly while blurring exact years (`2024` vs `2025`) and regions! What architectural pattern fixes structured constraints?',
        options: [
          '**Self-Query / Structured Metadata Filtering**: extract structured facets (`region="EU"`, `year=2025`, `quarter="Q4"`) from the user query (via fast LLM JSON extraction / entity parser) and pass them as **explicit SQL/metadata `WHERE` filters** alongside semantic search over `text`!',
          'Embed `"2025"` in ALL CAPS.',
          'Use 4,096-dimensional embeddings only.',
          'Increase `top_k` to `3`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Cosine similarity over text treats `"2024"` and `"2025"` (and `"US"` vs `"EU"`) as very close semantic neighbors! Combining **explicit typed metadata columns (`year INT, region STRING, doc_type STRING`)** with hybrid search guarantees hard structured constraints are respected 100%.',
          whyOptionsFail: [
            'Verified: enforce hard date/region/category constraints via typed metadata `WHERE` filters, never expecting embeddings alone to separate `2024` from `2025`.',
            'Tokenizers/embeddings still place years tightly together.',
            'Higher dims don’t enforce strict boolean exclusion.',
            'Tightening `top_k` doesn’t fix wrong-year chunks ranking #1–#3.',
          ],
          interviewerFollowUp:
            'Look closely at a common production risk with **LLM Metadata Filter Extraction**: what happens if the user asks *"Compare Q4 2025 vs Q4 2024"* or uses an alias `"EMEA"` when metadata stores `"Europe"`—and how do you fall back gracefully if a strict filter returns 0 hits?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'HyDE (Hypothetical Document Embeddings) & Query Expansion for Short Ambiguous Queries',
        scenarioPrompt:
          'Users type terse 3-word support queries like `"spark spill slow"`, whereas engineering wiki docs explain solutions using formal prose (*"Executors overflow JVM execution memory buffers to local scratch NVMe disks during wide shuffle stages..."*). Why is direct query-to-chunk similarity weak here, and how do **Query Expansion / HyDE** bridge the lexical/style gap?',
        options: [
          'Short 3-word user queries live in a different phrasing manifold than verbose technical answers! **Query Rewriting / Multi-Query Expansion** (generating 3 formal search sub-queries or **HyDE** hypothetical answer passage) embeds closer to actual solution chunks—at the cost of ~200ms pre-retrieval LLM latency!',
          'Replace embeddings with exact substring matching `LIKE "%spark spill slow%"`.',
          'Force users to type 500-word prompts.',
          'Set `chunk_overlap = 0`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Terse queries (*"auth 401 loop"*) often miss rich diagnostic docs that never contain those exact shorthand words. **Query Expansion / Multi-Query Rewriting** (or **HyDE**) bridges query-document vocabulary asymmetry (best paired carefully with BM25 so HyDE doesn’t hallucinate wrong specific numbers!).',
          whyOptionsFail: [
            'Verified: Query Expansion / Multi-Query Rewriting (+ HyDE when conceptual) bridges terse-query vs verbose-doc asymmetry.',
            '`LIKE "%spark spill slow%"` matches ZERO docs!',
            'Terrible UX.',
            'Unrelated.',
          ],
          interviewerFollowUp:
            'When can **HyDE** actually *hurt* retrieval accuracy (e.g., when a user asks about a brand-new internal API or specific rare error code the base LLM knows nothing about)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Embedding Model Version Pinning & Re-Embedding Migration Trap',
        scenarioPrompt:
          'Your RAG pipeline originally embedded 10M docs using `text-embedding-004` (`768 dims`). A teammate swaps **ONLY the query-time API** to `gemini-embedding-001` (`768 dims`) while keeping the 10M stored vectors from `text-embedding-004`! Retrieval accuracy drops to random noise! Why?',
        options: [
          'Different embedding models (even with identical `768` dimensions!) live in **completely incompatible, unaligned latent vector spaces**! You MUST ALWAYS store `embedding_model_version` on indexed chunks and **re-embed the full corpus into a blue/green shadow index** before switching query-time embedding models!',
          '768 dimensions can’t store cosine similarity.',
          'Old vectors auto-convert themselves on first query.',
          'Just normalize vectors to unit length and two different models align.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Two distinct embedding models assign completely different orthogonal coordinate systems (`dim 42` in Model A has zero relation to `dim 42` in Model B!). Never upgrade query embeddings independently—version indexes explicitly (`idx_v2`) and run a backfill re-embedding pipeline before cutover.',
          whyOptionsFail: [
            'Verified: query and document embeddings MUST come from the exact same embedding model version (Blue/Green re-index on upgrades!).',
            '768 dims work great within one model.',
            'Vectors are static floats.',
            'Unit normalization doesn’t align independent neural latent spaces.',
          ],
          interviewerFollowUp:
            'How do **Matryoshka Representation Learning (MRL)** embeddings (`output_dimensionality = 768 vs 3072`) let you shrink vector storage 4x cleanly if configured consistently for BOTH docs and queries?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Context Window Stuffing ("Lost in the Middle") & Token Budget Deduplication',
        scenarioPrompt:
          'To be extra thorough, an engineer sets `top_k = 40` (`~32,000` tokens of raw chunks) into the LLM prompt. Costs spike 8x, latency hits 9 seconds, AND accuracy actually **drops** when the critical fact sits at chunk #22! What phenomenon explains this?',
        options: [
          '**"Lost in the Middle"** + noise dilution: LLMs attend most strongly to the beginning and end of long contexts while noisy/redundant chunks in positions 10–30 distract reasoning and inflate TTFT/cost! Keep **`Top 5–8` reranked, deduplicated chunks** (~3–6k tokens) and order highest-confidence hits at edges/top cleanly.',
          'LLMs stop reading after 4,096 characters regardless of model.',
          'Vector scores flip sign above `top_k = 10`.',
          'More context ALWAYS guarantees higher LLM accuracy.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Dumping 40 noisy chunks floods the LLM with distractors, hurts signal-to-noise ("Lost in the Middle"), and burns huge input token costs/latency! High-precision Reranking (`50 -> 5–8`) delivers dramatically better accuracy AND 5x lower token spend.',
          whyOptionsFail: [
            'Verified: small curated reranked contexts (`Top 5–8`) beat noisy `Top 40` prompt stuffing in accuracy, cost, and latency.',
            'Modern context windows span 128k–2M tokens; attention quality still favors concise signal!',
            'False.',
            'Empirically disproven—distractor chunks degrade reasoning measurably.',
          ],
          interviewerFollowUp:
            'If 2 chunks retrieved from `Top 50` overlap heavily (`85%` duplicate text), why should you apply **MMR (Maximal Marginal Relevance)** or parent-deduplication before sending Top 5 to the LLM?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Semantic Chunking vs Fixed-Size + Overlap Chunking Cost Trade-Off',
        scenarioPrompt:
          'When building a batch RAG ingestion pipeline over 500,000 structured Markdown docs (`#`, `##`, code fences), why does **Markdown-Header + Recursive Token Splitting** usually beat running expensive **"Semantic Chunking" (calling an embedding model on every single sentence pair)**?',
        options: [
          'Explicit structural delimiters (`# Headings`, `\\n\\n`, code fences) already mark real topic boundaries cleanly at **zero embedding API cost and 100x faster CPU throughput**, whereas sentence-by-sentence semantic chunking multiplies embedding API calls 10x for inconsistent boundary gains on well-structured docs!',
          'Markdown documents cannot use embeddings.',
          'Semantic chunking doesn’t preserve headings.',
          'Fixed 10-character splitting is better than Markdown splitting.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Respecting native document structure (Markdown headings, HTML tags, AST functions in Python/SQL!) beats blind character slicing AND avoids the steep cost/latency of embedding every sentence just to guess topic breaks—reserve embedding-based semantic splitting strictly for unstructured raw transcripts lacking headers/paragraphs!',
          whyOptionsFail: [
            'Verified: exploit explicit document structure (Markdown/HTML/AST) first; save expensive sentence-similarity chunking only for unformatted transcripts.',
            'Markdown chunks embed cleanly.',
            'Wait—it actually can lose explicit structural boundaries if ignoring Markdown AST!',
            '10 characters shreds every word.',
          ],
          interviewerFollowUp:
            'Why must **code blocks (` ```sql ... ``` `)** in Markdown splitters receive a special rule so a 30-line SQL example isn’t sliced right in the middle of a `JOIN`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Near-Duplicate & Boilerplate Deduplication (`MinHash / LSH`) Before Indexing',
        scenarioPrompt:
          'Your company ingests 15M Slack threads, automated Jira bot tickets, and nightly runbook mirrors into one RAG corpus. Users ask *"How do we rotate API keys?"* and all 5 retrieved Top-5 slots return **5 identical copies of the same boilerplate template**—crowding out the actual troubleshooting guide! How do Data Engineers fix corpus duplication?',
        options: [
          'Run **Ingestion-Time Deduplication** (`exact SHA256` + **MinHash LSH near-duplicate clustering**) to collapse repeated templates/mirrors into 1 canonical chunk (retaining metadata provenance links!), plus query-time **MMR diversity**!',
          'Disable BM25 search.',
          'Return `top_k = 1` always.',
          'Randomly drop 80% of all Slack threads.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Bot-generated tickets, mirrored docs, and copy-pasted templates dominate Top-K slots and waste embedding/storage spend! Computing exact hash + **MinHash LSH** near-duplicate deduplication in the ingestion pipeline ensures each distinct fact occupies ONE clean slot in the vector index.',
          whyOptionsFail: [
            'Verified: deduplicate exact & near-duplicate boilerplate (`SHA256` + `MinHash LSH`) during ingestion + MMR at query time.',
            'Dense vectors suffer from identical duplicates even worse!',
            '`top_k = 1` still returns 1 useless boilerplate copy if it ranks #1, and starves multi-hop synthesis.',
            'Drops unique troubleshooting gems blindly.',
          ],
          interviewerFollowUp:
            'How does **MinHash + Locality Sensitive Hashing (LSH)** find near-duplicate docs (e.g., 92% Jaccard overlap across 15M docs) in near-`$O(N)` instead of `$O(N^2)` pairwise comparison?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Batch vs Streaming Freshness Pipeline for Operational RAG Docs',
        scenarioPrompt:
          'On-call SREs edit an incident runbook in GitHub/Confluence during an active outage and expect the RAG Incident Copilot to know the updated mitigation within **60 seconds**, while historical PDF archives only update weekly. What ingestion topology handles both without burning idle GPU/embedding pipelines?',
        options: [
          'Event-driven **Pub/Sub / Webhook streaming worker** triggered on doc-save events (chunking + embedding ONLY the modified page in ~3–5 seconds into the live hybrid store) for live runbooks, paired with a **scheduled batch Dataflow/Spark pipeline** for multi-TB historical PDF archives!',
          'Run a full 6-hour batch rebuild every 60 seconds.',
          'Wait until next Sunday’s cron job during an active outage.',
          'Pass the entire GitHub repository inside every system prompt.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Standard Lambda/Kappa Data Engineering applied to GenAI! High-value, low-volume operational runbooks update incrementally in seconds via webhook -> Pub/Sub -> Cloud Run/Dataflow diff upsert, while bulk multi-million PDF backfills run cost-effectively in scheduled batch jobs.',
          whyOptionsFail: [
            'Verified: event-driven incremental doc sync for live runbooks + batch pipelines for bulk archives.',
            'Impossible & insanely expensive.',
            'Useless during live incident response.',
            'Exceeds context windows and costs fortune per query.',
          ],
          interviewerFollowUp:
            'How do you prevent **out-of-order race conditions** if an SRE clicks Save at `10:00:01` (`v1`) and saves again at `10:00:03` (`v2`) while webhook workers execute concurrently?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'RAG Over Tabular Warehouse Data vs Document RAG (`Text-to-SQL` Routing)',
        scenarioPrompt:
          'Users ask your RAG chatbot *"What was total revenue in Karnataka in Q4 2025 across our 10M-row `fact_orders` table?"*, and someone vectorized every row of `fact_orders` into a vector database—returning completely wrong `SUM` answers! Why do aggregations fail in Vector RAG, and what hybrid architecture solves it?',
        options: [
          'Vector databases retrieve **top-K similar rows (`5` rows out of `10M`)**, NEVER scanning/summing all 10 million rows! Route aggregate/numeric/filtering analytical questions via an **Intent Router / Tool Call** to governed **Text-to-SQL / Semantic Layer Queries** against BigQuery, keeping Vector RAG strictly for unstructured text/docs!',
          'Increase `top_k` to `10,000,000` in the vector DB.',
          'Convert numbers to Roman numerals before embedding.',
          'Use BM25 instead of Vector search on `fact_orders`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'A fundamental GenAI Data Engineering boundary! Top-K Vector RAG cannot perform `SUM()`, `COUNT()`, `AVG()`, or `GROUP BY` across millions of rows—it only samples Top-K fragments! Use tool-calling agents / intent routers: **Unstructured Docs -> Hybrid RAG**, **Structured Analytics -> Semantic Layer / Verified Text-to-SQL**!',
          whyOptionsFail: [
            'Verified: never embed 10M structured transaction rows expecting Top-K RAG to do `SUM/COUNT`; route to governed SQL/Semantic tools.',
            'Dumps 10M rows into a 1M-token prompt—crashes completely.',
            'Unhelpful.',
            'BM25 still returns top-K rows, never full-table aggregations.',
          ],
          interviewerFollowUp:
            'What if the user asks a **hybrid question**: *"Show total Q4 revenue for customers mentioned in our recent Churn Postmortems"*—how does an Agentic RAG orchestrate **Document RAG -> extracted customer IDs -> Parameterized SQL** cleanly?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Semantic Caching (`Embedding Cache`) vs Exact Query Cache Cost Savings',
        scenarioPrompt:
          'In a high-QPS customer-support RAG system (`5M queries/day`), 35% of users ask minor phrasing variations of the exact same 200 FAQ questions (*"how do I reset password?"* vs *"forgot my login pwd"*). Exact Redis string caching misses 90% of variants! How does a **Semantic Cache** cut LLM & reranker spend?',
        options: [
          'Cache the **query embedding + verified LLM response** in a fast in-memory vector tier (Redis Vector / Valkey) with a **strict high similarity threshold (`cosine >= 0.96`) AND matching tenant/user-ACL context**—serving instant `<20ms` `$0`-LLM responses on paraphrased repeats!',
          'Set cosine threshold to `0.50` so almost every query hits cache.',
          'Disable caching completely for safety.',
          'Cache responses keyed only on first 3 characters.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'A high-precision Semantic Cache (`>= 0.95–0.97` cosine similarity, scoped by `user_acl` / `app_version` + short TTL!) intercepts redundant FAQ paraphrasing before hitting expensive Rerankers and LLMs—remembering that too-loose thresholds (`0.80`) falsely collide *"reset password"* with *"delete account"*!',
          whyOptionsFail: [
            'Verified: strict `>= 0.96` ACL-scoped Semantic Cache cuts FAQ LLM spend cleanly without false cache hits.',
            '`0.50` returns dangerously wrong cached answers to unrelated questions!',
            'Wastes ~35% redundant LLM compute.',
            'Prefix collision chaos.',
          ],
          interviewerFollowUp:
            'Why MUST your Semantic Cache key/filter ALWAYS include **`acl_group` + `corpus_version` / `TTL`** so a restricted answer for an Admin is NEVER served from cache to a regular customer?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Late Chunking / Long-Context Embedding Models Preserving Cross-Sentence Coreference',
        scenarioPrompt:
          'Even with overlap, traditional chunking embeds chunks independently—losing long-range pronouns (*"She approved the budget in Berlin..."* referring back to *"Elena (VP Finance)"* 400 tokens earlier). How does **Late Chunking** (with long-context embedding transformers) preserve cross-chunk references without extra LLM API calls?',
        options: [
          'Feed the **entire 8k-token document** through the embedding transformer’s token-level attention FIRST so every token absorbs full-document context (*"She"* attends to *"Elena"*!), **then apply mean-pooling per chunk boundary AFTER the transformer layers**!',
          'Chunk every word into 1-token chunks before transformer encoding.',
          'Run `CHUNK()` after storing vectors in BigQuery.',
          'Drop all pronouns with regex.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '**Late Chunking** runs full-document contextual self-attention across long-context embedding models (`jina-embeddings-v3`, etc.) BEFORE pooling token representations into chunk vectors—automatically resolving pronouns and entity context across chunk boundaries without extra LLM summarization calls!',
          whyOptionsFail: [
            'Verified: Late Chunking pools chunk boundaries *after* full-document transformer attention.',
            'Destroys context completely.',
            'Pooling must happen inside the embedding encoder pipeline on token states.',
            'Breaks grammar and loses entities.',
          ],
          interviewerFollowUp:
            'Contrast **Late Chunking** (zero extra LLM cost, requires long-context embedding model) vs **Anthropic Contextual Retrieval** (works with *any* embedding model + BM25 lexical boost by prepending text headers): when do you combine or pick each?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Grounding Citations & Preventing Fabricated URLs/References in RAG Output',
        scenarioPrompt:
          'Your RAG copilot generates helpful answers, yet occasionally invents fake runbook URLs (`https://wiki/fix-992`) or cites Doc `[2]` when the fact actually came from Doc `[4]`. What prompt + schema engineering enforces verifiable grounding?',
        options: [
          'Pass chunks tagged with **exact immutable `[doc_id / chunk_id]` + canonical URLs from database metadata**, instruct the LLM to return **structured JSON (`answer`, `citations: [{chunk_id, exact_quote}]`)**, and programmatically verify every cited `chunk_id` + URL exists in the retrieved set BEFORE rendering to the user!',
          'Tell the LLM *"never lie"* and leave output unparsed.',
          'Hide all sources so users can’t check citations.',
          'Set `temperature = 1.5`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Never trust unverified LLM URLs or free-form `[1]` citations! Binding structured output schemas (`citations[].chunk_id`) directly against the exact retrieved candidate IDs in backend code guarantees zero broken 404 hallucinated links and enables instant click-to-highlight verification.',
          whyOptionsFail: [
            'Verified: structured `chunk_id` citations validated against retrieved metadata guarantee trustworthy grounding.',
            'Unstructured prompts still occasionally misnumber or invent plausible URLs.',
            'Removes auditability and enterprise trust.',
            'Higher temperature *increases* hallucination!',
          ],
          interviewerFollowUp:
            'If **zero** retrieved chunks actually answer the user’s question (*"Is our office open on Mars?"*), why should your prompt + evaluation suite reward explicit **abstention (`"Not covered in available docs"`)** instead of guessing?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'GraphRAG vs Standard Flat Vector RAG for Multi-Hop Corpus-Wide Questions',
        scenarioPrompt:
          'Users ask corpus-wide synthesis questions like *"Which 5 engineering initiatives across 2,000 scattered design docs depend transitively on the delayed `Auth-v3` migration?"*. Standard Top-5 Vector RAG fails completely because no single doc lists all 5 initiatives! Which RAG architecture solves **multi-hop global aggregation**?',
        options: [
          '**GraphRAG / Knowledge-Graph + Community Summarization**: extract `(Entity)-[DEPENDS_ON]->(Entity)` triples during ingestion into a graph store (`Spanner Graph` / `Neo4j`) + hierarchical community summaries, allowing multi-hop graph traversal + global map-reduce synthesis alongside local vector chunks!',
          'Increase `top_k` from 5 to 7.',
          'Switch from cosine to dot-product similarity.',
          'Use smaller 50-token chunks.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Flat Top-K vector search only retrieves isolated *local* paragraphs—it cannot traverse `Doc A -> System X -> Service Y -> Auth-v3` multi-hop links or summarize themes across 2,000 docs! Extracting an explicit **Entity Dependency Graph (GraphRAG)** turns transitive impact and corpus-wide questions into fast deterministic graph traversals + hierarchical summaries.',
          whyOptionsFail: [
            'Verified: GraphRAG complements Vector+BM25 for multi-hop relational & global corpus queries.',
            'Top-7 still misses 99% of scattered multi-hop dependencies.',
            'Math metric doesn’t traverse multi-doc chains.',
            'Tiny chunks fragment entity links even worse.',
          ],
          interviewerFollowUp:
            'Because building a full LLM-extracted **GraphRAG** costs significantly more tokens at ingestion time than flat chunking, when should you stick to **Hybrid Vector+BM25** vs investing in **GraphRAG**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Evaluating Retrieval Separately From Generation (`Recall@K` vs `Faithfulness`)',
        scenarioPrompt:
          'Your RAG bot gives wrong answers 25% of the time, and the team immediately swaps `gemini-2.5-flash` for a 10x pricier flagship reasoning model—yet wrong answers stay at **24%**! Why did upgrading the generator fail, and what diagnostic split isolates the real culprit?',
        options: [
          'Always measure **Retrieval Metrics (`Context Recall@K`, `MRR`, `NDCG`) independently from Generation Metrics (`Faithfulness`, `Answer Relevance`)** on a golden QA benchmark! If the right chunk wasn’t in Top-K (`Recall@5 = 74%`), **no generator LLM on Earth can recover missing facts**—fix chunking/BM25/reranking first!',
          'Upgrading the LLM always fixes retrieval misses automatically.',
          'Only check BLEU word overlap on answers.',
          'Evaluation doesn’t work without 1 million human labelers.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'The golden rule of RAG debugging: **separate Retriever eval from Generator eval**! If `Context Recall@5` is 74%, your ceiling is 74% regardless of which LLM writes the response. Evaluating `Recall@K`/`MRR` against ground-truth `(query, expected_doc_ids)` pinpoints immediately whether to fix ingestion/retrieval vs prompting/LLM.',
          whyOptionsFail: [
            'Verified: always decouple Retriever metrics (`Recall@K`, `NDCG`) from Generator metrics (`Faithfulness`, `Correctness`).',
            'LLMs can’t synthesize private facts that retrieval never put in the prompt.',
            'BLEU fails terribly on paraphrased semantic answers.',
            'A curated 100–300 golden Q&A benchmark + LLM-as-a-Judge catches 90% of regressions cleanly.',
          ],
          interviewerFollowUp:
            'How do **Synthetic Golden Test Sets** (sampling real chunks -> generating grounded multi-hop test questions -> human review) bootstrap `Recall@K` evaluation on Day 1 before real user logs exist?',
        },
      },
    ],
  }),

  buildMcqSet({
    id: 'mcq-genai-02',
    setNumber: 40,
    trackId: 'genai',
    trackSetIndex: 2,
    title: 'BigQuery Vector Search / AlloyDB `pgvector`, HNSW / ScaNN Indexing & Pre-Filtering',
    focusSummary: 'IVF vs HNSW vs Google ScaNN vector indexes, BigQuery VECTOR_SEARCH vs Vertex AI Vector Search, AlloyDB pgvector ScaNN/HNSW recall vs filter selectivity bugs, and vector quantization FinOps.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Dives into the storage engines, ANN index algorithms (`IVF`, `HNSW`, `ScaNN`), and cloud vector architectures on GCP & Postgres.',
        explanation:
          'Putting 10M 1536-dim float vectors into a database without an **Approximate Nearest Neighbor (ANN)** index forces brute-force `$O(N \\cdot D)` scans on every query. Production data teams pick between **BigQuery `VECTOR_SEARCH`** (`IVF` / `TreeAH` native SQL warehouse integration), **Vertex AI Vector Search (`ScaNN`)** (sub-10ms billion-scale serving), and **AlloyDB / Cloud SQL `pgvector` (`ScaNN` / `HNSW`)** (ACID transactional updates + rich relational `WHERE` filters!). Understanding how each handles **metadata pre-filtering, memory footprint, and freshness** separates production architects from tutorial builders.',
        keyTerms: [
          {
            term: 'IVF (Inverted File Index) / `TreeAH`',
            definition: 'Clusters vectors into `K` centroids via K-means (`IVF` / BigQuery `VECTOR_SEARCH`), scanning ONLY the nearest `fraction_lists_to_search` clusters at query time—great disk/batch scalability, lower RAM than HNSW.',
          },
          {
            term: 'HNSW (Hierarchical Navigable Small World)',
            definition: 'Multi-layer proximity graph giving blazing sub-10ms `<98%+` recall—**but requires keeping the graph structure hot in RAM** (~3–6x raw vector bytes if unquantized!) and slows down on bulk inserts.',
          },
          {
            term: 'Google ScaNN (Scalable Nearest Neighbors)',
            definition: 'Google Research’s anisotropic vector quantization + tree partitioning algorithm (powering Vertex AI Vector Search & AlloyDB `pgvector` `scann` index)—achieving HNSW-class speed/recall at **3–4x lower RAM footprint**!',
          },
          {
            term: 'Scalar / Product / Binary Quantization (`SQ8` / `PQ`)',
            definition: 'Compressing 32-bit floats (`float32`, 4 bytes/dim) down to `int8` (4x smaller) or 1-bit binary (32x smaller!) for cheap coarse retrieval, then **rescoring Top-100 with exact `float32`** ("oversample + rescore")!',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows why standard `pgvector HNSW + WHERE tenant_id = 42` silently returns fewer than `LIMIT 10` rows and how `hnsw.iterative_scan` / ScaNN / partitioning fixes it.',
        title: 'Solving Empty `LIMIT 10` Results in Filtered `pgvector` HNSW Queries',
        input: 'Postgres `pgvector` table has 5M chunks with HNSW index (`ef_search = 40`). Query runs `WHERE tenant_id = 42 ORDER BY embedding <=> $q LIMIT 10`, where tenant 42 only owns 0.2% of chunks.',
        transformation:
          'Classic HNSW visits the top `ef_search = 40` global nearest neighbors first, **then applies `WHERE tenant_id = 42`**! Out of 40 global hits, maybe only **1** belongs to `tenant_id = 42` -> query returns **1 row instead of 10**! Enabling `pgvector 0.8+` **`SET hnsw.iterative_scan = strict_order`** (keep walking HNSW graph until 10 filtered rows match!), using **AlloyDB ScaNN**, or **PostgreSQL List Partitioning by `tenant_id`** restores 100% recall!',
        output: 'Consistent 10/10 relevant authorized chunks returned in `<12ms`.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Provides clear selection criteria across GCP / SQL / Managed Vector architectures.',
        steps: [
          {
            stepTitle: 'Step 1: Choose BigQuery `VECTOR_SEARCH` for Batch Enrichment & Warehouse-Native Hybrid AI',
            detail: 'When embeddings live next to 50 TB of BigQuery enterprise tables (batch classification, dedupe, nightly clustering, or low-QPS internal tools), `ML.GENERATE_EMBEDDING` + `VECTOR_SEARCH` avoids standing up an extra DB altogether!',
          },
          {
            stepTitle: 'Step 2: Choose AlloyDB `ScaNN` / `pgvector` for Low-Latency + Heavy Metadata Filtering + ACID Updates',
            detail: 'Operational RAG apps (<20ms p99) with complex relational ACLs, live `DELETE`/`UPDATE` syncs, and transactional joins thrive on AlloyDB `pgvector` (`ScaNN` + `iterative_scan` / partition pruning).',
          },
          {
            stepTitle: 'Step 3: Choose Vertex AI Vector Search (`ScaNN`) for 100M–1B+ Scale Ultra-High QPS',
            detail: 'At hundreds of millions of vectors and thousands of QPS (recommendations, visual product search), dedicated distributed `ScaNN` streaming endpoints outperform single-instance Postgres.',
          },
          {
            stepTitle: 'Step 4: Always Oversample + Rescore When Using Quantized (`int8`/`PQ`) Vectors',
            detail: 'Retrieve e.g. Top-100 using fast `4x`-smaller `int8`/`ScaNN` quantized vectors in RAM, then rescore exact `float32` cosine distances on just those 100 survivors for near-lossless recall!',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Sharpens your vector indexing answers on RAM sizing, recall vs latency knobs (`ef_search`, `fraction_lists_to_search`), and pre-filter collapse.',
        clarifyingChecks: [
          'What is QPS and latency SLA (`<20ms` interactive user traffic -> AlloyDB/Vertex Vector Search vs batch analytics -> BigQuery `VECTOR_SEARCH`)?',
          'How selective are metadata `WHERE` filters (`99%` match vs `0.05%` per-tenant selectivity)?',
          'Can all vectors + HNSW graph fit comfortably in RAM (`10M * 1536 * 4B ≈ 61 GB raw -> ~120+ GB HNSW RAM` unless quantized with ScaNN/SQ8)?',
        ],
        baselineToOptimal:
          'Baseline runs unindexed brute-force `<=>` scans on Postgres (`$O(N)` timeouts), buys giant 512 GB RAM instances for raw float32 HNSW, and suffers `ef_search` post-filter truncation. Optimal uses ScaNN / SQ8 quantization + rescoring, `iterative_scan` or tenant partitioning, and routes batch vs online serving to BigQuery vs AlloyDB/Vertex.',
        commonTraps: [
          'Sizing vector DB RAM as `num_vectors * dims * 4 bytes` forgetting HNSW’s **graph edges + index overhead** (`~1.5–2.5x` extra RAM)!',
          'Building a BigQuery `CREATE VECTOR INDEX ... (index_type=\'IVF\')` when the table only has **2,000 rows** (BigQuery requires minimum **5,000 rows** before building/using a Vector Index and falls back cleanly to exact brute force below that!).',
          'Calling BigQuery `VECTOR_SEARCH` synchronously on every keystroke of a **2,000 QPS** consumer autocomplete UI (BigQuery slot startup latency ~300–800ms + concurrency limits hurt interactive high-QPS apps!).',
        ],
      },
    },
    items: [
      {
        difficulty: 'Hard',
        conceptTag: 'HNSW Post-Filtering Recall Collapse (`ef_search` Truncation) & `iterative_scan`',
        scenarioPrompt:
          'Your multi-tenant Postgres `pgvector` HNSW index (`m=16, ef_search=40`) stores 5M chunks. When Tenant X (who owns only `0.1%` of rows) queries `WHERE tenant_id = \'X\' ORDER BY emb <=> $q LIMIT 10`, Postgres returns **only 1–2 results** instead of 10—even though Tenant X has 5,000 matching docs! Why, and what fixes it?',
        options: [
          'Because HNSW navigates globally first and checks `WHERE tenant_id = \'X\'` **on the 40 closest global candidates (`ef_search=40`)**—filtering out 39 non-Tenant-X rows leaves only 1 result! Fix by enabling **`pgvector 0.8+` `hnsw.iterative_scan = strict_order`**, using **AlloyDB ScaNN / Postgres list partitioning by `tenant_id`**, or `USE_BRUTE_FORCE` for tiny tenants!',
          'HNSW deletes chunks belonging to small tenants.',
          'Increase `m` from `16` to `17` only.',
          'Switch `<=>` cosine to `<->` L2.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Standard single-pass HNSW stops once it explores `ef_search` graph nodes globally, then discards rows failing `WHERE`! With `0.1%` selectivity (`1 in 1000`), checking `40` nodes yields ~0–1 survivor! `pgvector 0.8` `iterative_scan` keeps expanding graph search dynamically until `LIMIT 10` filtered results are collected (and Postgres table partitioning by `tenant_id` isolates giant tenants cleanly!).',
          whyOptionsFail: [
            'Verified: `hnsw.iterative_scan`, partition-pruned per-tenant indexes, or ScaNN inline filtering cure selective-filter HNSW starvation.',
            'All rows remain in table; search stops before reaching Tenant X’s rows.',
            'Graph connectivity `m` doesn’t fix `ef_search` stopping early on selective filters.',
            'Distance metric doesn’t change filter selectivity.',
          ],
          interviewerFollowUp:
            'Look at the flip side: if Tenant X ONLY has 400 total chunks (`tiny tenant`), why can **PostgreSQL Partitioning + Partial/Per-Tenant Index** (or brute force inside Tenant X’s partition!) run in `<1ms` with 100% exact recall?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'HNSW Memory Sizing Explosion vs Google `ScaNN` / `SQ8` Compression',
        scenarioPrompt:
          'You plan to serve **20 million 1536-dimensional `float32` vectors** with sub-15ms p99 latency. Raw float data alone is `20M * 1536 * 4 bytes ≈ 123 GB`, and unquantized **HNSW graph links push total RAM over ~220+ GB**! How do **Google `ScaNN` (AlloyDB / Vertex)** or **Scalar Quantization (`halfvec`/`int8`)** slash RAM ~3–4x without losing accuracy?',
        options: [
          'Drop 1,400 dimensions randomly without training.',
          'Compress vectors using **anisotropic quantization (`ScaNN`) or `halfvec` (`float16`) / `int8` (`SQ8`)** inside the index (cutting RAM 2x–4x down to ~35–60 GB!), then **rescore the Top-50 quantized candidates against exact `float32` on SSD**!',
          'Disable the vector index completely.',
          'Store vectors in JSON strings.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Keeping uncompressed `float32` + HNSW pointers entirely in RAM gets outrageously expensive past 10M vectors. **ScaNN** (anisotropic vector quantization) and `int8`/`float16` compression shrink the in-memory search footprint 2–4x cleanly, and **two-phase oversample + exact rescore** recovers >99% recall!',
          whyOptionsFail: [
            'Arbitrary dimension truncation breaks non-MRL embeddings completely!',
            'Verified: `ScaNN` / `SQ8` / `halfvec` + Top-K exact rescoring slashes vector RAM costs 2x–4x with near-zero recall loss.',
            'Brute-force scans on 20M vectors take seconds instead of `<15ms`.',
            'Expands storage 5x and destroys SIMD acceleration.',
          ],
          interviewerFollowUp:
            'Wait: when an embedding model DOES support **Matryoshka Representation Learning (MRL)** (like `text-embedding-3` or `gemini-embedding`), how does truncating `3072 -> 768` dims (and re-normalizing!) stack cleanly WITH `int8` quantization for a **16x total memory reduction**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery `VECTOR_SEARCH` vs Vertex AI Vector Search vs AlloyDB Fit',
        scenarioPrompt:
          'Compare two enterprise use cases on GCP: (A) **Nightly batch entity resolution** deduplicating 50M BigQuery customer descriptions, and (B) **Live e-commerce search bar** serving 3,000 QPS at `<20ms` p99 latency over 100M catalog embeddings. Which GCP vector engine matches each?',
        options: [
          'Run both inside a single BigQuery `VECTOR_SEARCH` endpoint.',
          '**Use Case A (50M Batch inside Warehouse):** **BigQuery `VECTOR_SEARCH` + `CREATE VECTOR INDEX`** (`0` ETL movement out of BigQuery!). **Use Case B (3,000 QPS `<20ms`):** **Vertex AI Vector Search (`ScaNN`)** (or AlloyDB Read Replicas if complex transactional SQL joins are needed)!',
          'Run both inside CSV files on GCS.',
          'Run 50M batch joins inside a single-node SQLite container.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'BigQuery `VECTOR_SEARCH` is built for warehouse-native batch enrichment, cross-joins (`VECTOR_SEARCH(TABLE queries, ...)`), and low-QPS analytics without moving petabytes out of BigQuery—but BigQuery isn’t a 3,000 QPS `<20ms` microservice store! **Vertex AI Vector Search (`ScaNN`)** handles massive QPS sub-20ms serving cleanly.',
          whyOptionsFail: [
            'BigQuery query startup latency (~300–800ms) and interactive QPS concurrency quotas make 3,000 QPS `<20ms` impossible.',
            'Verified: BigQuery `VECTOR_SEARCH` for batch/warehouse analytics; Vertex AI Vector Search (`ScaNN`) / AlloyDB for `<20ms` online serving.',
            'Slow & unindexed.',
            'Fails at 50M scale.',
          ],
          interviewerFollowUp:
            'Look at **BigQuery `VECTOR_SEARCH` Batch Tuning**: why does setting **`options => \'{"fraction_lists_to_search": 0.01}\'`** vs `0.1` trade off recall against BigQuery slot-hours on a 50M-row IVF index?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery `CREATE VECTOR INDEX` Minimum Row & IVF `options` Behavior',
        scenarioPrompt:
          'You create a prototype table `docs_emb` in BigQuery with **1,200 rows** and immediately run `CREATE VECTOR INDEX idx ON docs_emb(embedding) OPTIONS(index_type=\'IVF\')`. Why does BigQuery refuse to build the index (or fall back to exact brute force), and does `VECTOR_SEARCH` still work?',
        options: [
          'BigQuery IVF/TreeAH Vector Indexes require a minimum table size (**5,000 rows**); below 5,000 rows, index creation rejects/remains unpopulated, **while `VECTOR_SEARCH` still works seamlessly using fast exact brute-force scan** (actually returning 100% exact recall in milliseconds on 1,200 rows!).',
          'BigQuery `VECTOR_SEARCH` crashes below 1,000,000 rows.',
          'You must pad the table with 5,000 fake `[0,0,...]` vectors.',
          'IVF only indexes `STRING` columns.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Training K-means IVF centroids on tiny `<5,000`-row tables produces degenerate clusters and adds overhead when an exact scan finishes in `<100ms` anyway! BigQuery requires `>= 5,000` rows to populate a Vector Index (and handles `VECTOR_SEARCH` cleanly via exact brute-force fallback before/during index backfill or with `use_brute_force => TRUE`).',
          whyOptionsFail: [
            'Verified: `<5,000` rows in BigQuery falls back cleanly to exact `VECTOR_SEARCH` without IVF overhead.',
            '`VECTOR_SEARCH` works at any row count via brute-force fallback.',
            'Never pollute indexes with fake zero vectors!',
            'Vector indexes specifically index `ARRAY<FLOAT64>`.',
          ],
          interviewerFollowUp:
            'Look closely at `VECTOR_SEARCH(..., options => \'{"use_brute_force": true}\')`: when an **exact** answer on 50,000 rows with a super-selective pre-filter (`WHERE org_id = 7` -> only 200 rows!) is needed in BigQuery, why is `use_brute_force => true` actually **faster and 100% exact**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'BigQuery `TreeAH` vs `IVF` Vector Index at 100M+ Row Scale',
        scenarioPrompt:
          'Your BigQuery embedding table grows from 2M rows to **300 Million rows (`1.5 TB` of `ARRAY<FLOAT64>`)**, and your `IVF` vector index builds take hours and consume lots of slots per query. Which newer BigQuery vector index option uses **Google ScaNN’s asymmetric hashing** to shrink index footprint and speed up 100M+ row searches?',
        options: [
          'Switch `index_type` from `IVF` to **`TREE_AH`** (Google ScaNN’s Tree + Asymmetric Hashing quantization inside BigQuery), compressing vector scans heavily while supporting fast filtered ANN search at hundred-million scale!',
          'Convert `ARRAY<FLOAT64>` to `JSON` text.',
          'Disable partitioning and clustering.',
          'Run `ORDER BY ML.DISTANCE(...)` without `VECTOR_SEARCH`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery offers two vector index types: classic **`IVF`** (simple K-means inverted lists, good up to tens of millions) and **`TREE_AH`** (built on Google ScaNN’s Tree + Asymmetric Hashing quantization, shrinking RAM/slot I/O dramatically at 100M–1B+ vectors!).',
          whyOptionsFail: [
            'Verified: use `TREE_AH` in BigQuery for large-scale 100M+ vector tables.',
            'Destroys vector indexing completely.',
            'Partitioning/clustering still combine nicely with BigQuery vector tables (stored-column pre-filtering!).',
            'Manual `ORDER BY ML.DISTANCE` performs a slow unindexed brute-force full scan!',
          ],
          interviewerFollowUp:
            'What does **`STORING (tenant_id, doc_date, category)`** inside BigQuery’s `CREATE VECTOR INDEX ... STORING (...)` clause unlock for filtered `VECTOR_SEARCH` queries?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery `CREATE VECTOR INDEX ... STORING (...)` Colocated Pre-Filtering',
        scenarioPrompt:
          'In BigQuery, you create a vector index on `kb_chunks(embedding)` and run `VECTOR_SEARCH` filtering `WHERE doc_type = "RUNBOOK" AND region = "EU"`. Without listing `doc_type` and `region` in **`STORING (...)`** inside `CREATE VECTOR INDEX`, why does BigQuery scan far more base-table blocks and slow down?',
        options: [
          'Without **`STORING (doc_type, region)`**, BigQuery’s vector index cannot evaluate the `WHERE` filter while traversing index clusters—forcing it to resolve candidates against the base table first/after! Including low-to-medium cardinality filter columns in `STORING (...)` co-locates them directly inside the vector index for fast **pre-filtering**!',
          'BigQuery `VECTOR_SEARCH` ignores `WHERE` clauses unless `STORING` is set.',
          '`STORING` compresses the `embedding` float array.',
          'Only `STRING` columns can exist in BigQuery.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Like covering columns on a B-Tree index (`INCLUDE`), **`STORING (col1, col2)`** inside `CREATE VECTOR INDEX` embeds key filter attributes directly alongside quantized vectors inside the BigQuery Vector Index—turning slow post-index base-table lookups into fast single-pass pre-filtered index pruning!',
          whyOptionsFail: [
            'Verified: put key metadata filter columns in `CREATE VECTOR INDEX ... STORING (...)` (and/or partition base table by `DATE`!) for fast filtered BigQuery `VECTOR_SEARCH`.',
            '`WHERE` still filters, just without index-integrated pre-filtering.',
            '`STORING` stores *extra filter columns*, not the embedding itself.',
            'Supports ints, dates, strings, booleans.',
          ],
          interviewerFollowUp:
            'Can you put a giant **50 KB `chunk_text` string** inside `STORING (...)`—and why would doing that bloat the vector index terribly?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'AlloyDB `ScaNN` vs Vanilla `pgvector` HNSW Memory & Build Speed',
        scenarioPrompt:
          'Your team runs `pgvector` HNSW on standard Cloud SQL Postgres for 15M vectors (`1536 dims`). Building the HNSW index takes **9 hours** and forces upgrading to a 256 GB RAM tier just to keep HNSW hot in memory! Why does **AlloyDB with Google `pgvector` `ScaNN`** solve both build time and RAM?',
        options: [
          'AlloyDB `ScaNN` index compresses vectors via tree-quantization (using **3–4x less RAM than HNSW**), builds significantly faster via parallelized K-means trees + columnar engine integration, and supports inline metadata filtering without HNSW post-filter starvation!',
          'AlloyDB deletes 75% of rows automatically.',
          'Standard Cloud SQL doesn’t use SQL.',
          '`ScaNN` uses brute force with no index.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Google integrated its proprietary **ScaNN** algorithm right into AlloyDB’s `pgvector`-compatible SQL interface (`USING scann (num_leaves=...)`)—delivering faster builds, 3–4x lower memory consumption than HNSW, and strong filtered recall!',
          whyOptionsFail: [
            'Verified: AlloyDB `ScaNN` shrinks RAM footprint 3–4x and accelerates index builds vs vanilla HNSW.',
            'Retains 100% of rows cleanly.',
            'Both are PostgreSQL-compatible.',
            '`ScaNN` is an advanced tree + anisotropic quantization ANN index.',
          ],
          interviewerFollowUp:
            'Look at AlloyDB **`scann` `num_leaves`** tuning: as a rule of thumb on `N` rows, why is `num_leaves ≈ sqrt(N)` (and `quantizer = SQ8`) the standard starting point?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Unit Normalization & Cosine Distance (`<=>`) vs Inner Product (`<#>`)',
        scenarioPrompt:
          'OpenAI / Gemini normalized embeddings already have unit L2 norm (`||v|| = 1.0`). When calling `pgvector` or custom CUDA similarity kernels, why do high-QPS systems often prefer **Negative Inner Product (`<#>` / dot product)** over explicit Cosine Distance (`<=>`) on pre-normalized vectors?',
        options: [
          'When all vectors are already unit-normalized (`||a|| = ||b|| = 1`), `cosine_similarity(a, b) == dot(a, b)`—so computing **pure dot product (`<#>`) skips normalizing divisions (`||a|| * ||b||`) on every single candidate vector comparison**, speeding up CPU SIMD math cleanly!',
          'Dot product works even on unnormalized vectors of different lengths identically to cosine.',
          'Cosine distance ignores negative floats.',
          '`pgvector` `<#>` returns `1 - dot` positive.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Cosine similarity divides `dot(a, b)` by `sqrt(sum(a^2)) * sqrt(sum(b^2))`. Pre-normalizing vectors *once at ingestion time* lets query-time scoring use pure dot product (SIMD FMA instructions!) with exact equivalence to cosine!',
          whyOptionsFail: [
            'Verified: pre-normalize at ingest + inner-product dot scoring skips redundant norm sqrt/divisions at query time.',
            'On *unnormalized* vectors (like raw BM25 or some MRL/custom vectors), dot product favors longer magnitude vectors, diverging from cosine!',
            'Cosine supports `[-1, 1]`.',
            'Note the `pgvector` gotcha: `<#>` returns **negative** inner product because Postgres `ORDER BY ASC` sorts smallest first!',
          ],
          interviewerFollowUp:
            'Wait—catch that `pgvector` `<#>` detail: if `v1 · v2 = 0.85`, `v1 <#> v2` returns **`-0.85`**! What bug occurs if someone writes `WHERE (v1 <#> v2) > 0.8` instead of `ORDER BY v1 <#> v2 ASC` / `< -0.8`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'BigQuery `VECTOR_SEARCH` Staleness Coverage & Incremental Index Refresh',
        scenarioPrompt:
          'You stream 50,000 brand-new chunks per hour into a 20M-row BigQuery table with a `CREATE VECTOR INDEX`. A colleague asks: *"Wait—does `VECTOR_SEARCH` miss the 50,000 new chunks that arrived in the last hour while the background Vector Index hasn’t refreshed yet?"*',
        options: [
          'Yes—new unindexed rows are invisible until midnight.',
          'No! BigQuery `VECTOR_SEARCH` **combines the background Vector Index scan on older indexed partitions WITH a fast exact scan over the newly arrived unindexed delta rows**, guaranteeing **100% fresh recall** immediately after `INSERT`/`Streaming` commit (check `index_coverage_percentage` in `INFORMATION_SCHEMA.VECTOR_INDEXES`)!',
          'Streaming inserts fail whenever a Vector Index exists.',
          'You must run `DROP VECTOR INDEX` before inserting rows.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'BigQuery’s serverless index manager combines indexed storage blocks + unindexed recent deltas seamlessly during `VECTOR_SEARCH` (`0` stale data!). Monitoring `coverage_percentage` ensures background index rebuilds keep up so the unindexed delta tail stays small and cheap.',
          whyOptionsFail: [
            'BigQuery merges unindexed recent writes automatically for 100% freshness.',
            'Verified: BigQuery `VECTOR_SEARCH` preserves 100% freshness across indexed + unindexed delta blocks.',
            'BigQuery supports streaming inserts/Storage Write API right alongside Vector Indexes.',
            'Never drop indexes for normal writes.',
          ],
          interviewerFollowUp:
            'What happens to query latency and slot consumption if **50% of the table** (`10M` rows) gets updated/replaced every single hour so `coverage_percentage` drops to `50%`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Vertex AI Vector Search: `STREAM_UPDATE` vs `BATCH_UPDATE` Cost & Freshness',
        scenarioPrompt:
          'When deploying a Vertex AI Vector Search (`ScaNN`) index on GCP, why should you carefully distinguish **`BATCH_UPDATE`** indexes vs **`STREAM_UPDATE`** indexes?',
        options: [
          '`BATCH_UPDATE` rebuilds index shards on a scheduled GCS batch import (cheaper, ideal for daily catalog drops), whereas **`STREAM_UPDATE`** accepts real-time gRPC `upsert_datapoints` / `remove_datapoints` API calls reflected in searches within **seconds** (needed for live incident runbooks or breaking news)!',
          '`STREAM_UPDATE` cannot delete datapoints.',
          '`BATCH_UPDATE` updates in `<100ms` automatically from GCS.',
          'Both cost and behave identically.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Vertex AI Vector Search separates batch-rebuilt GCS snapshot indexes (`BATCH_UPDATE`—great for nightly catalog/archive updates) from real-time streaming mutation endpoints (`STREAM_UPDATE`—sub-second/few-second live upserts & deletes without full index rebuilds).',
          whyOptionsFail: [
            'Verified: choose `STREAM_UPDATE` for seconds-level live mutations and `BATCH_UPDATE` for periodic bulk index refreshes.',
            '`STREAM_UPDATE` natively supports `remove_datapoints`.',
            'Batch updates require explicit `update_index` batch rebuild jobs.',
            'They have distinct APIs, update latencies, and serving architectures.',
          ],
          interviewerFollowUp:
            'In Vertex AI Vector Search, why does **choosing the right Shard Size (`SHARD_SIZE_SMALL / MEDIUM / LARGE`)** upfront matter for deployment cost (`replicas * shard_count * VM/hr`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'PostgreSQL `pgvector` HNSW `maintenance_work_mem` Build Bottleneck',
        scenarioPrompt:
          'Building an HNSW index on 2 million vectors in Postgres/AlloyDB takes **4 hours** instead of 4 minutes! Checking Postgres config, `maintenance_work_mem` is left at the tiny default **`64 MB`**. Why does boosting `maintenance_work_mem = \'8GB\'` (for the index-build session) speed up HNSW builds 10x–30x?',
        options: [
          'When the HNSW graph being constructed exceeds `maintenance_work_mem` (`64 MB`), Postgres flushes/re-reads pages continuously from disk (`on-disk graph thrashing`)—whereas raising `maintenance_work_mem` lets the whole HNSW graph assemble **in RAM** in one fast parallel pass (`max_parallel_maintenance_workers`)!',
          '`maintenance_work_mem` shrinks vector dimensions.',
          'Postgres disables HNSW above `64 MB`.',
          'It changes cosine to Euclidean.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Classic Postgres DBA + `pgvector` optimization! HNSW construction builds multi-layer random-access graph pointers across millions of nodes—falling out of `maintenance_work_mem` turns RAM graph traversal into brutal random disk I/O! Raising session `maintenance_work_mem` + `max_parallel_maintenance_workers` makes builds 10x–30x faster.',
          whyOptionsFail: [
            'Verified: bump session `maintenance_work_mem` (and parallel maintenance workers) before building `pgvector` HNSW indexes.',
            'Dimensions stay identical.',
            'Higher memory specifically unlocks in-RAM HNSW builds.',
            'Unrelated.',
          ],
          interviewerFollowUp:
            'Notice too: why is loading all bulk vectors **FIRST (`COPY`) and creating the HNSW index AFTER** much faster than creating an empty HNSW index first and running 2M incremental `INSERT`s?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'HNSW Soft-Delete Bloat & `VACUUM` / Reindex Degradation Over High-Churn Tables',
        scenarioPrompt:
          'A `pgvector` HNSW table experiences heavy updates and deletes (50% of chunks replaced every week). Six months later, query latency doubled AND recall dropped even though active row count stayed 2M! Why did high churn degrade the HNSW graph?',
        options: [
          'Deleting rows in HNSW marks nodes dead/tombstoned in the graph while keeping stale navigation edges intact—leaving dead hops in traversal paths and bloating index pages until `VACUUM` + **`REINDEX INDEX CONCURRENTLY`** compacts and heals graph connectivity!',
          'HNSW automatically shrinks itself to 0 bytes on `DELETE`.',
          'Float numbers decay over time.',
          'Postgres disables HNSW after 180 days.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Proximity graphs (HNSW) suffer when nodes are deleted in place—deleted nodes stay in the graph as dead routing hops (hurting both traversal speed and recall paths) until vacuum cleanup and periodic `REINDEX INDEX CONCURRENTLY` rebuild clean graph edges.',
          whyOptionsFail: [
            'Verified: high-churn HNSW tables need `autovacuum` tuning + periodic `REINDEX CONCURRENTLY` (or `ScaNN` / partitioned rolling indexes).',
            'Index dead tuples bloat until vacuumed/reindexed.',
            'Numbers don’t decay.',
            'No time limit exists.',
          ],
          interviewerFollowUp:
            'If chunks are grouped by **`doc_updated_month` or `tenant`**, how do **partitioned tables + `pgvector` indexes per partition** let you `DROP PARTITION` instantaneously with zero HNSW dead-node bloat?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Hybrid Search Inside Postgres (`pgvector` + `tsvector` GIN) + RRF in 1 SQL Query',
        scenarioPrompt:
          'You don’t want to run two separate databases (Pinecone + Elasticsearch) for a 3M-chunk enterprise RAG app already hosted in AlloyDB/Postgres. How can a **single PostgreSQL SQL query** execute fast Hybrid Dense + Sparse Keyword Search with RRF?',
        options: [
          'Keep an indexed **`embedding vector(768)` (`ScaNN`/`HNSW`)** column AND an indexed **`fts tsvector` (`GIN`)** column on the same Postgres table, query Top-40 from each in two CTEs, and **`FULL OUTER JOIN` them by `chunk_id` summing `1.0/(60 + vec_rank) + 1.0/(60 + kw_rank)`**!',
          'Postgres cannot index full-text `tsvector` and `vector` in one database.',
          'Run `LIKE "%keyword%"` without GIN index across 3M chunks.',
          'Concatenate the 768 floats into the `tsvector` string.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'For 100k–20M chunks, Postgres/AlloyDB (`pgvector` + native `tsvector` GIN / `pg_search` BM25) eliminates cross-database distributed sync headaches completely—giving ACID transactional updates, relational RBAC `WHERE` clauses, and Hybrid RRF inside ONE `<25ms` SQL query!',
          whyOptionsFail: [
            'Verified: unified Postgres (`pgvector` + `tsvector`/BM25 GIN + SQL RRF) avoids dual-DB sync bugs.',
            'Postgres natively supports both side-by-side in one table.',
            'Sequential `LIKE "%...%"` full-scans 3M rows slowly without trigram/GIN indexes.',
            'Meaningless.',
          ],
          interviewerFollowUp:
            'Look at `FULL OUTER JOIN` in SQL RRF: why MUST you use **`FULL OUTER JOIN`** (with `COALESCE(..., 0.0)`) instead of `INNER JOIN` between the Vector CTE and the Keyword CTE?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Binary Quantization (1-Bit) Asymmetric Oversampling for Ultra-Cheap High-Scale Recall',
        scenarioPrompt:
          'To fit **100 million 1536-dim vectors** (~614 GB as raw `float32`!) into `< 25 GB RAM`, you apply **Binary Quantization (`sign(x) -> 1 bit`)**, compressing each 1536-dim vector into just `192 bytes` (`32x` smaller!) searched via fast CPU **`POPCNT` Hamming distance**. Why MUST you pair binary quantization with **oversampling + `float32`/`float16` rescoring**?',
        options: [
          '1-bit quantization loses fine magnitude nuance (`+0.01` and `+0.95` both map to `1`), hurting Top-5 accuracy alone—but retrieving **Top-100 by ultra-fast 1-bit Hamming distance** (~2ms!) and **rescoring those 100 candidates with exact `float32` on NVMe SSD** recovers ~96–98% of full-precision recall at 3% of the RAM cost!',
          'Hamming distance is always 100% identical to `float32` cosine.',
          'Binary quantization makes vectors 32x LARGER.',
          '`POPCNT` only works on strings.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Binary Quantization turns 1536 `float32`s (`6,144` bytes) into `192` bytes (`32x` compression!) and swaps floating-point multiplications for single-cycle CPU `XOR + POPCNT` instructions—making `Top-100` recall + SSD `float32` rescore one of the highest-ROI scale tricks in vector engineering!',
          whyOptionsFail: [
            'Verified: 1-bit Binary Quantization + 10x–20x Oversample + exact SSD rescore achieves huge RAM savings with high recall.',
            '1-bit loses magnitude precision unless rescored on Top-K candidates.',
            'Shrinks memory 32x.',
            'CPU hardware bitwise instruction.',
          ],
          interviewerFollowUp:
            'Wait: why does Binary Quantization work brilliantly on **high-dimensional OpenAI/Cohere/Gemini (`1024–3072` dim) embeddings**, yet degrade more noticeably on tiny **`128`-dim** embeddings?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Choosing `IVF` `lists` & `probes` (`ef_search`) Recall-vs-Latency Knobs',
        scenarioPrompt:
          'After deploying a vector index, retrieval recall drops from 99% (exact brute force) down to 78% because the ANN index misses relevant clusters! Which query-time parameter increases ANN search breadth/recall immediately **WITHOUT rebuilding the entire index**?',
        options: [
          'Increase query-time search breadth: **`hnsw.ef_search`** (HNSW) / **`ivfflat.probes`** / **`fraction_lists_to_search`** (BigQuery IVF) — trading a few extra milliseconds of query latency for higher recall immediately!',
          'Drop and re-embed all 10M documents with a new model.',
          'Shrink `ef_search` to `1`.',
          'Set `LIMIT 1`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Index build params (`m`, `ef_construction`, `num_lists`) require index rebuilds to change—whereas **`ef_search`** / **`probes`** / **`fraction_lists_to_search`** are dynamic per-session/per-query knobs let you trade latency vs recall interactively in milliseconds!',
          whyOptionsFail: [
            'Verified: tune query-time `ef_search` / `probes` / `fraction_lists_to_search` first before rebuilding indexes.',
            'Unnecessary.',
            '`ef_search = 1` tanks recall even further.',
            'Doesn’t expand ANN beam width.',
          ],
          interviewerFollowUp:
            'Why is benchmarking **`Recall@10` vs `p99 latency`** across `ef_search = [20, 40, 80, 160]` against an exact brute-force baseline the smartest way to pick your production knob?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Vertex AI Grounding / Hybrid Enterprise Search (`Vertex AI Search` vs DIY Pipeline)',
        scenarioPrompt:
          'A GCP retail consulting client needs a working internal policy & SOP search assistant across 50,000 SharePoint/GCS PDFs in **4 weeks** with built-in Google-grade OCR, RBAC ACL sync, hybrid ranking, and citations—without maintaining custom Dataflow PDF parsers, `pgvector` HNSW upgrades, and rerankers. When should you recommend **Managed Vertex AI Search (Discovery Engine)** vs DIY **AlloyDB/BigQuery RAG**?',
        options: [
          'Always build custom `pgvector` from scratch even with zero team bandwidth.',
          'Recommend **Managed Vertex AI Search** when fast time-to-value, built-in SharePoint/Drive/GCS connectors, managed OCR/chunking, enterprise ACL enforcement, and Google semantic+BM25 ranking fit cleanly; choose **DIY AlloyDB/BigQuery/Dataflow** when custom SQL/graph joins, custom multi-stage business logic, or specialized multi-model fine-tuning require full pipeline control!',
          'Never use managed services on GCP.',
          'Vertex AI Search doesn’t support PDFs.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Senior Google Cloud Consultants weigh build-vs-buy pragmatically! Managed **Vertex AI Search** handles standard enterprise doc search + Drive/SharePoint ACLs out of the box in days; DIY **BigQuery/AlloyDB/Dataflow** wins when RAG must fuse tightly with custom relational tables, specialized geospatial/CAD parsing, or proprietary ranking!',
          whyOptionsFail: [
            'Wastes months reinventing OCR, ACL connectors, and rerankers needlessly.',
            'Verified: weigh Managed Vertex AI Search (speed, connectors, standard enterprise doc RAG) vs DIY (custom data fusion, relational ACL joins, custom tuning).',
            'Anti-consulting bias.',
            'Natively parses PDFs, HTML, DOCX, and structured schemas.',
          ],
          interviewerFollowUp:
            'Even when a team chooses **Managed Vertex AI Search** for documents, what hybrid pattern still links it with **BigQuery** for live inventory/order lookups?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery `ML.GENERATE_EMBEDDING` Cost & Null-Vector Guardrails',
        scenarioPrompt:
          'You call BigQuery `ML.GENERATE_EMBEDDING` over a 5M-row product catalog table (`SELECT * FROM ML.GENERATE_EMBEDDING(...)`) inside a nightly dbt model without incremental filtering! Two things go wrong: (1) it re-embeds all 5M unchanged rows every night ($500/night!), AND (2) 20,000 rows with `description = NULL` fail or emit empty error statuses into the vector table! How do you harden this?',
        options: [
          'Filter `WHERE description IS NOT NULL AND TRIM(description) != ""` + **hash-diff incremental gate (`src.content_hash != tgt.content_hash`)** + **`WHERE ml_generate_embedding_status = ""`** before indexing!',
          'Run `--full-refresh` nightly on all 5M rows.',
          'Pass empty strings `""` for missing descriptions into the vector index.',
          'Disable Vertex AI connection quotas.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Calling `ML.GENERATE_EMBEDDING` inside incremental dbt/SQL models MUST check `content_hash` diffs (never re-embed unchanged rows!), skip null/empty strings upfront, and check `ml_generate_embedding_status = ""` (routing API throttling errors to retry rather than inserting `[]` empty arrays into the vector table!).',
          whyOptionsFail: [
            'Verified: incremental `content_hash` diff + non-empty filter + `ml_generate_embedding_status` validation.',
            'Burns huge redundant Vertex embedding fees every night.',
            'Empty strings produce meaningless noise vectors.',
            'Breaks pipelines.',
          ],
          interviewerFollowUp:
            'Look closely at `ml_generate_embedding_status`: what happens if Vertex AI throttles (`429 Resource Exhausted`) 300 rows during a batch BigQuery `ML.GENERATE_EMBEDDING` query—does the SQL query crash or return error strings in `ml_generate_embedding_status`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Late Updates / Asynchronous Consistency Between Postgres Source of Truth & External Vector DB',
        scenarioPrompt:
          'When storing metadata in **Postgres** (`orders`, `docs`) while vectors sit in an external **managed vector SaaS** (Pinecone/Qdrant), an update succeeds in Postgres, crashes before updating Pinecone, and search results now return deleted/stale documents! What architectural pattern prevents Postgres <-> External Vector DB sync drift?',
        options: [
          'Either keep vectors inside **AlloyDB/Postgres `pgvector` directly** (single ACID transaction!) OR use the **Transactional Outbox + Debezium CDC / PubSub consumer** so external vector upserts/deletes replay reliably idempotently!',
          'Write two uncoordinated REST calls in a `try/except`.',
          'Never delete vectors.',
          'Sync once a month manually.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Splitting transactional state across two independent databases re-creates the classic **dual-write problem**! Either collapse them into one ACID engine (`AlloyDB pgvector` = transactional doc + vector commit together!) or drive the external vector index asynchronously via **Outbox + CDC**.',
          whyOptionsFail: [
            'Verified: single-DB ACID (`pgvector`/`AlloyDB`) or Transactional Outbox + CDC eliminates dual-write sync drift.',
            'Pod crash between calls permanently desyncs the vector index.',
            'Leaves zombie deleted data forever.',
            'Months of stale/deleted hallucinations.',
          ],
          interviewerFollowUp:
            'In that **Outbox + CDC -> Vector DB** pipeline, why must the CDC worker ALSO skip re-calling the embedding API when an update only changed `last_viewed_count` (metadata update only, text unchanged)?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Handling Long-Tail Zero-Hit Queries With Sparse (`SPLADE`) vs Dense Embeddings',
        scenarioPrompt:
          'In e-commerce catalog search, users type exact part numbers (`"M8x1.25 hex bolt"`), chemical formulas (`"NaClO 12%"`), and brand names alongside conceptual queries (`"quiet dishwasher for small apartment"`). Beyond classic BM25, how do **Learned Sparse Embeddings (`SPLADE` / BGE-M3 Sparse)** improve lexical retrieval?',
        options: [
          'Unlike static BM25 (exact word match only), **SPLADE** predicts weighted vocabulary expansions (`"dishwasher"` -> `"appliances", "quiet", "dB"`) in a sparse term-weight vector—combining **exact SKU matching** with **learned synonym expansion** inside an inverted index!',
          'SPLADE turns sparse text into dense 1-dimensional floats.',
          'SPLADE disables exact token matching.',
          'BM25 already understands synonyms automatically without synonyms tables.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BM25 fails on synonyms (*"sofa"* misses *"couch"*) unless manually curated synonyms exist; Dense vectors blur exact part numbers (*"M8x1.25"*). **SPLADE** learns contextual term expansion over the full tokenizer vocabulary—outputting sparse weighted vectors searchable cleanly via fast inverted indexes!',
          whyOptionsFail: [
            'Verified: Learned Sparse (`SPLADE`) bridges exact lexical part matching and synonym expansion cleanly.',
            'Outputs high-dim *sparse* vocabulary-weighted vectors.',
            'Preserves exact rare token weights strongly.',
            'Pure BM25 has zero semantic synonym understanding.',
          ],
          interviewerFollowUp:
            'When running **Dense + Sparse (`SPLADE` or `BM25`) + Cross-Encoder** in production, why is BM25 STILL often preferred first over SPLADE for ultra-high-throughput systems (simpler inverted index, zero neural query encoder needed on the sparse branch!)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Vector Index Multi-Tenancy: Shared Index + Filter vs Namespace/Partition vs Separate Index',
        scenarioPrompt:
          'You host a B2B SaaS RAG platform serving **5,000 enterprise tenants**: 10 mega-tenants have 2M chunks each, while 4,990 small tenants have 500 chunks each. Compare: (1) **5,000 separate physical HNSW indexes**, (2) **1 flat shared index**, vs (3) **Tiered / Tenant-Partitioned Indexing**.',
        options: [
          'Creating 5,000 separate HNSW indexes explodes memory/connection overhead on tiny tenants, while 1 flat index hurts mega-tenant isolation & `ef_search` filtering! **Tiered Isolation** gives mega-tenants **dedicated partitions/namespaces**, and packs the 4,990 small tenants cleanly into a **shared tenant-filtered / `iterative_scan` partition**!',
          'Always create 5,000 separate AlloyDB clusters.',
          'Put all 5,000 tenants in one unindexed table without `tenant_id`.',
          'Force small tenants to share documents across companies.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Classic multi-tenant SaaS partitioning applied to Vector DBs! Dedicated partitions/namespaces for large tenants isolate noisy neighbors and give crisp `<10ms` local HNSW/ScaNN search, while a shared indexed pool with strict `tenant_id` ACL + `iterative_scan` serves thousands of long-tail tenants economically.',
          whyOptionsFail: [
            'Verified: Hybrid Tiered Multi-Tenancy balances operational density (small tenants) with isolation & recall (mega-tenants).',
            '5,000 DB clusters cost millions in idle overhead.',
            'Massive security breach and scan timeout.',
            'Immediate GDPR/confidentiality violation.',
          ],
          interviewerFollowUp:
            'If one mega-tenant churns and offboards your SaaS, why does having a **dedicated tenant partition (`DROP TABLE part_acme`)** make guaranteed data deletion 100x faster & cleaner than running `DELETE` across 2M HNSW nodes?',
        },
      },
    ],
  }),
];
