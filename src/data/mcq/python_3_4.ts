import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const PYTHON_SETS_3_4: McqSet[] = [
  buildMcqSet({
    id: 'mcq-python-03',
    setNumber: 7,
    trackId: 'python',
    trackSetIndex: 3,
    title: 'API Pagination, Exponential Backoff & Checkpointing',
    focusSummary: 'Cursor vs offset pagination, HTTP 429 Retry-After + full jitter, atomic checkpoints, and idempotent REST ingestion.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains how production Python connectors pull millions of records from flaky third-party REST/GraphQL APIs without rate-limit bans or silent gaps.',
        explanation:
          'Third-party SaaS connectors (Stripe, Salesforce, HubSpot, imagery catalogs) fail in predictable ways: HTTP 429 rate limits, 502/504 timeouts, silent offset drift while live writes happen, and mid-run container restarts. Production connectors combine cursor-based pagination, jittered exponential backoff, and durable checkpointing.',
        keyTerms: [
          {
            term: 'Cursor (Seek) Pagination',
            definition: 'Using an opaque server token (`next_cursor` / `starting_after`) rather than numeric `page=100` offsets so live inserts/deletes do not shift page boundaries.',
          },
          {
            term: 'Exponential Backoff with Full Jitter',
            definition: 'Doubling retry wait (`base * 2**attempt`) plus random jitter (`random.uniform(0, wait)`) so 50 concurrent workers do not wake up simultaneously (thundering herd).',
          },
          {
            term: 'Retry-After Header',
            definition: 'An HTTP response header returned with 429/503 telling the client the exact minimum seconds (or timestamp) to wait before retrying.',
          },
          {
            term: 'High-Watermark Checkpoint',
            definition: 'Persisting the latest committed cursor/timestamp only *after* downstream storage confirms write success, enabling safe restart without duplicates or gaps.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Traces how a resilient connector handles an HTTP 429 spike and resumes cleanly after a crash.',
        title: 'Fetching 2M Orders Across HTTP 429 Throttles + Worker Restart',
        input: 'GET /v1/orders?cursor=abc -> returns HTTP 429 (Retry-After: 4), followed by 200 OK with next_cursor=xyz.',
        transformation:
          'Respect `max(int(Retry-After), exp_backoff_with_jitter)`, retry up to max_attempts, write page buffer to GCS/BigQuery, and commit `cursor=xyz` to checkpoint store only *after* sink ACK.',
        output: 'Zero 429 cascading failures, zero lost pages if worker crashes between page 400 and 401.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives you concrete coding rules for resilient API ingestion connectors.',
        steps: [
          {
            stepTitle: 'Step 1: Reuse HTTP Sessions & Always Set Timeouts',
            detail: 'Use `requests.Session()` (connection pooling) and ALWAYS pass `timeout=(connect_sec, read_sec)` (e.g., `(5, 30)`). Bare `requests.get(url)` hangs forever on stalled sockets!',
          },
          {
            stepTitle: 'Step 2: Retry Only Idempotent / Transient Failures',
            detail: 'Retry 429, 500, 502, 503, 504 and network timeouts. NEVER retry 400 Bad Request, 401 Unauthorized, or 404 Not Found blindly!',
          },
          {
            stepTitle: 'Step 3: Honor Retry-After + Add Jitter',
            detail: 'Check `resp.headers.get("Retry-After")` first; otherwise compute `random.uniform(0, min(cap, base * 2 ** attempt))`.',
          },
          {
            stepTitle: 'Step 4: Commit Checkpoints Strictly After Sink Durability',
            detail: 'Never advance the high-watermark before flushing to BigQuery/GCS—at-least-once replay + downstream `MERGE` guarantees zero loss.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Helps you diagnose hidden concurrency, retry, and pagination bugs in API connector questions.',
        clarifyingChecks: [
          'Does the API offer cursor pagination or only offset/updated_since filtering?',
          'Are rate limits per-API-key (shared across workers) or per-IP?',
          'What happens if two records share the exact same `updated_at` second at a page boundary?',
        ],
        baselineToOptimal:
          'Baseline uses `while True: requests.get(f"?page={p}")` with no timeout or backoff. Optimal uses `Session` pooling, `(connect, read)` timeouts, `Retry-After` + jittered backoff on transient codes only, inclusive overlap + downstream dedup.',
        commonTraps: [
          'Forgetting `timeout=` on `requests.get`, hanging Airflow workers for days.',
          'Advancing `last_synced_ts = max(row.ts)` using *page fetch time* instead of committed data time (skipping late-committed DB rows!).',
          'Retrying 401/403/400 errors in a loop and burning quota.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Easy',
        conceptTag: 'Missing requests Timeout Hang',
        scenarioPrompt:
          'Your Airflow PythonOperator pulling a third-party REST API has been stuck "running" for 19 hours with 0 CPU usage and no error logs. What classic `requests` omission causes this?',
        options: [
          'Calling `requests.get(url)` without `timeout=(5, 30)`—by default, `requests` waits **indefinitely** if a remote server accepts TCP and never sends bytes back!',
          '`requests.get` retries infinitely on HTTP 200.',
          'Python’s `json()` blocks forever on empty lists.',
          'Airflow kills tasks after 5 seconds unless timeout is omitted.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In Python’s `requests` (and `urllib3`), `timeout=None` is the default, meaning a half-open stalled TCP socket hangs the worker thread forever. Always pass `timeout=(connect_s, read_s)`.',
          whyOptionsFail: [
            'Verified: omitting `timeout=` allows stalled sockets to hang indefinitely.',
            'requests does not retry 200 OK.',
            '.json() throws immediately on empty body.',
            'Airflow keeps waiting unless execution_timeout or socket timeout fires.',
          ],
          interviewerFollowUp:
            'What is the difference between `timeout=10` vs `timeout=(5, 30)` in `requests`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'HTTP 429 Thundering Herd & Jitter',
        scenarioPrompt:
          '20 parallel Python workers hit an API rate limit (`HTTP 429`) simultaneously. You implemented `time.sleep(2 ** attempt)` without randomness, yet every retry still slams the API in sync and gets 429 again! Why?',
        options: [
          'Deterministic `2 ** attempt` wakes all 20 workers at the exact same millisecond (**thundering herd**). Add **Full Jitter** (`random.uniform(0, min(cap, base * 2**attempt))`) and honor any `Retry-After` response header.',
          'time.sleep() freezes all threads globally via the GIL.',
          'HTTP 429 permanently bans the IP after 1 hit.',
          'You should retry immediately with `sleep(0)` instead.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Synchronized workers with deterministic backoff collide again at `t+2s`, `t+4s`, `t+8s`. Full jitter spreads retries uniformly across the backoff window, smoothing server load.',
          whyOptionsFail: [
            'Verified: full jitter breaks synchronized retry collisions; `Retry-After` gives server-guided cooldowns.',
            '`time.sleep()` releases the GIL so other threads run normally.',
            '429 is a transient throttling response, usually temporary.',
            'Immediate retries worsen rate-limit exhaustion.',
          ],
          interviewerFollowUp:
            'If all 20 workers share ONE org-wide API token quota (e.g., 100 req/s), why is per-worker local backoff still noisy compared to a shared token-bucket rate limiter?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Do Not Retry Non-Transient 4xx',
        scenarioPrompt:
          'Your generic retry decorator retries *any* `requests.HTTPError` 5 times with exponential backoff. Why is retrying `HTTP 400`, `401`, or `404` harmful?',
        options: [
          'Client errors (`400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`) are deterministic—retrying wastes minutes of worker time and API quota instead of failing fast (or refreshing an expired OAuth token once on 401).',
          '404 automatically turns into 200 on the 3rd try.',
          'urllib3 forbids catching HTTPError.',
          'Retrying 400 deletes remote database rows.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Only transient errors (`429`, `500`, `502`, `503`, `504`, `ConnectionError`, `Timeout`) succeed on retry. Retrying `400`/`403`/`404` wastes compute and masks real config/auth bugs.',
          whyOptionsFail: [
            'Verified: fail fast on deterministic 4xx (except 429 rate limits and single 401 token refresh).',
            'Malformed requests fail identically every retry.',
            'HTTPError is a standard catchable exception.',
            'GET 400 does not mutate remote rows.',
          ],
          interviewerFollowUp:
            'When an OAuth access token expires mid-pagination (`HTTP 401`) after 55 minutes, how should your `Session` handle it cleanly?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Offset Pagination Drift During Live Writes',
        scenarioPrompt:
          'You paginate a live endpoint ordered newest-first using `?limit=100&offset=0, 100, 200...`. Between fetching `offset=0` and `offset=100`, 5 new orders arrive at the top. What data bug happens silently?',
        options: [
          'The 5 new orders push rows down by 5 positions, so `offset=100` **re-fetches 5 rows you already read** (duplicates)—and if 5 rows were *deleted* upstream, you **silently skip 5 rows permanently**!',
          'The API locks the whole database until you finish.',
          'offset=100 skips the newest 100 orders automatically.',
          'Nothing happens; SQL offsets freeze snapshots across HTTP calls.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Stateless HTTP `OFFSET` evaluates against shifting live state on every page request, causing duplicates on inserts and silent missing rows on deletes. Keyset/cursor pagination (`starting_after=last_id`) stays immune to shifts.',
          whyOptionsFail: [
            'Verified: live inserts shift offset windows causing overlaps; deletes cause silent skipped rows.',
            'REST endpoints do not hold multi-minute DB locks across paginated requests.',
            'Offsets shift dynamically with live rows.',
            'HTTP requests run in separate DB transactions unless using an explicit snapshot cursor.',
          ],
          interviewerFollowUp:
            'If a legacy vendor API *only* supports `page` + `sort=created_at:asc` (no cursors), why is ascending `created_at:asc` safer against new inserts than descending?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'High-Watermark Clock Skew & Uncommitted Gap',
        scenarioPrompt:
          'You sync incremental DB/API changes using `updated_since = last_run_ts`, saving `datetime.now(utc)` as the new checkpoint when the job finishes. A long DB transaction started at `10:00:00` (`updated_at = 10:00:00`) but didn’t commit until `10:02:30`. Your `10:01:00` sync misses it forever! Fix?',
        options: [
          'Use a **lookback overlap window** (e.g., query from `checkpoint - 5 minutes`) combined with **idempotent `MERGE` deduplication** downstream—OR sync via monotonic commit-ordered CDC/LSN logs instead of wall-clock `updated_at`.',
          'Set `last_run_ts` to `10:05:00` (5 minutes in the future).',
          'Remove `updated_since` and full-reload 100M rows every 5 minutes.',
          'Switch `datetime.now()` to local server timezone.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Wall-clock `updated_at` timestamps suffer from clock skew and in-flight uncommitted transactions becoming visible after the watermark passes. Overlapping lookback (`checkpoint - overlap`) + idempotent `MERGE` catches late-committed rows safely.',
          whyOptionsFail: [
            'Verified: lookback overlap + idempotent MERGE (or LSN CDC) closes uncommitted-transaction gaps.',
            'Advancing the checkpoint into the future widens the data-loss gap!',
            'Full reloads don’t scale to 100M rows every 5 minutes.',
            'Timezone changes do not fix transaction visibility lag.',
          ],
          interviewerFollowUp:
            'Even simpler: why is advancing your checkpoint to `MAX(row.updated_at)` returned in the result still vulnerable if *two* rows have timestamps `10:00:00` across a page boundary?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Checkpoint Ordering: Sink Before Commit',
        scenarioPrompt:
          'A developer saves `checkpoint.json` with `page_cursor` right after `requests.get()` returns, *before* `bq.load_table_from_json()` finishes. BigQuery throws a transient 503 and the task dies. On Airflow retry, what goes wrong?',
        options: [
          'Because the checkpoint already advanced past the failed page, the retry **skips that entire page permanently** (silent data loss)! Persist checkpoints strictly *after* the sink write commits.',
          'BigQuery automatically rolls back `checkpoint.json`.',
          'Airflow ignores `checkpoint.json` on retry.',
          'The retry duplicates all pages from page 1.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'At-least-once durability invariant: write to durable sink -> verify ACK -> update checkpoint. Updating the checkpoint first turns any transient sink failure into permanent silent data loss.',
          whyOptionsFail: [
            'Verified: checkpointing before sink ACK causes silent data loss on sink failure.',
            'BigQuery has no control over your external checkpoint file/Redis key.',
            'Your connector code reads the updated checkpoint on retry and skips the lost page.',
            'It skips forward, not backward.',
          ],
          interviewerFollowUp:
            'What happens in the rare split-second window if BigQuery ACK succeeds, and your container OOMs right *before* writing the checkpoint?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'requests.Session Connection Pooling',
        scenarioPrompt:
          'A script makes 50,000 sequential HTTPS GET calls to the same host using bare `requests.get(url)`. Over half the runtime is spent in TCP + TLS handshakes. What 2-line change cuts runtime dramatically?',
        options: [
          'Create one `with requests.Session() as session:` outside the loop and call `session.get(url)` to reuse persistent HTTP Keep-Alive TCP/TLS connections.',
          'Pass `verify=False` to disable TLS.',
          'Create a new `Session()` inside every loop iteration.',
          'Switch from HTTPS to FTP.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Bare `requests.get()` opens and tears down a brand-new TCP connection + TLS handshake on every call. `requests.Session()` maintains a `urllib3` connection pool for HTTP Keep-Alive reuse.',
          whyOptionsFail: [
            'Verified: `requests.Session()` reuses TCP/TLS sockets via connection pooling.',
            'Disabling TLS verification is insecure and still pays TCP handshake cost.',
            'A new Session per call gives zero reuse.',
            'APIs require HTTPS.',
          ],
          interviewerFollowUp:
            'When scaling `requests.Session()` across a 32-thread `ThreadPoolExecutor`, why must you raise `HTTPAdapter(pool_maxsize=32)` (default is 10)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Thread-Safety of requests.Session',
        scenarioPrompt:
          'You share one global `requests.Session()` across 16 threads in `ThreadPoolExecutor`. Occasionally cookies or auth headers leak or mutate unpredictably, and `Connection pool is full` warnings flood logs. What is best practice?',
        options: [
          'Use `threading.local()` so each worker thread lazily creates and reuses its own `requests.Session()` (avoiding shared mutable cookie/header state and pool contention).',
          'Create a brand-new `Session` on every single HTTP request.',
          'Wrap every `session.get()` call in one global `threading.Lock()`.',
          'Switch to `urllib.request.urlopen` without timeouts.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`requests.Session` is not guaranteed fully thread-safe when mutating cookies/adapters across threads. Thread-local sessions (`threading.local()`) give each thread its own pooled Keep-Alive session safely.',
          whyOptionsFail: [
            'Verified: `threading.local()` gives per-thread pooled sessions with zero shared mutation or pool contention.',
            'Per-request Session destroys Keep-Alive reuse.',
            'One global lock serializes all 16 threads back down to 1 concurrent request!',
            'Loser on pooling and timeout safety.',
          ],
          interviewerFollowUp:
            'If you use `httpx.AsyncClient` inside `asyncio` instead of threads, why doesn’t it need `threading.local()`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Webhook Idempotency Key & Out-of-Order Delivery',
        scenarioPrompt:
          'Your ingestion endpoint receives Stripe webhooks (`invoice.paid`, `invoice.updated`) and writes to BigQuery. Stripe may deliver the same `event.id` 3 times or deliver `updated` before `created`. How do you guarantee clean state?',
        options: [
          'Verify HMAC webhook signature, return `200 OK` fast after durable Pub/Sub publish (containing `event.id` + `created` ts), and deduplicate downstream via `MERGE` keyed by `event.id` (or latest entity version by `created` ts).',
          'Process synchronous BigQuery SQL `MERGE` directly inside the HTTP webhook handler before returning `200`.',
          'Keep an in-memory Python `set()` of seen `event.id`s on the web server.',
          'Reject duplicate webhooks with HTTP 500.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Decoupling HTTP receipt -> Pub/Sub prevents webhook timeouts (which trigger even more retries!) and scales bursts, while downstream `MERGE` keyed by `event.id` / monotonic version guarantees idempotency across container restarts.',
          whyOptionsFail: [
            'Verified: fast durable enqueue + downstream idempotent MERGE handles retries and out-of-order events.',
            'Slow synchronous BigQuery writes inside HTTP handlers time out Stripe webhooks and trigger retries.',
            'In-memory sets vanish on scale-out across multiple pods or restarts.',
            'Returning 500 causes Stripe to retry endlessly for days.',
          ],
          interviewerFollowUp:
            'Why should webhook consumers verify signatures against the **raw request bytes** rather than re-serializing `json.dumps(parsed_body)`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'GraphQL / Cursor Loop Cycle Guard',
        scenarioPrompt:
          'A buggy third-party API returns `has_more: true` along with the **exact same `next_cursor`** on page 42, sending your `while has_more:` ingestion loop into an infinite bill-burning loop! What 2 defensive checks stop this?',
        options: [
          'Track `seen_cursors = set()` (abort if `next_cursor in seen_cursors` or `not next_cursor`) AND enforce a `max_pages` / empty-page guard.',
          'Add `try: ... except KeyboardInterrupt: break`.',
          'Remove `while` and hardcode 10 pages.',
          'Check `len(seen_cursors) == 0`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Checking for repeated/null `next_cursor` catches stuck server pagination cursors immediately instead of hammering the API endlessly until rate limits or budget burn.',
          whyOptionsFail: [
            'Verified: cursor cycle detection + `max_pages` safety cap halts stuck API pagination.',
            'Automated Cloud Run jobs never receive KeyboardInterrupt.',
            'Hardcoding 10 pages silently truncates legitimate 100-page syncs.',
            'Only checks on page 1.',
          ],
          interviewerFollowUp:
            'What if `has_more=True` legitimately returns an *empty* `data: []` page with a *new* `next_cursor` (common in filtered SaaS APIs like HubSpot/Slack)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Streaming Response Download (stream=True)',
        scenarioPrompt:
          'A REST endpoint exports a 4 GB CSV report. Calling `resp = requests.get(url); open("out.csv", "wb").write(resp.content)` OOMKills your 1 GB pod. How do you download it in constant memory?',
        options: [
          'Pass `stream=True` to `requests.get(url, stream=True, timeout=...)` and iterate `for chunk in resp.iter_content(chunk_size=1024*1024): f.write(chunk)` inside `with resp:`.',
          'Use `resp.text` instead of `resp.content`.',
          'Use `requests.post()` instead of `requests.get()`.',
          'Set `Allow-Redirects: False`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`stream=True` defers reading the HTTP response body until `iter_content()` pulls bounded 1 MB chunks straight to disk/GCS, keeping RAM ~1 MB across 4 GB files.',
          whyOptionsFail: [
            'Verified: `stream=True` + `iter_content()` keeps download memory constant.',
            '`resp.text` buffers all 4 GB AND decodes it into an even larger Unicode string in RAM.',
            'HTTP method doesn’t stream bodies.',
            'Redirects do not prevent body buffering.',
          ],
          interviewerFollowUp:
            'If `resp.iter_content(chunk_size=1024)` sits inside a long download and disconnects at 3.8 GB, how does HTTP `Range: bytes=3800000000-` allow resuming without restarting from 0?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Idempotent POST Requests With Idempotency-Key',
        scenarioPrompt:
          'Your Python pipeline pushes enrichment records to an external billing API via `POST /charges`, and retries on `504 Gateway Timeout`. Why could retrying `POST` double-charge customers unless you attach an `Idempotency-Key` header?',
        options: [
          'Because `504 Timeout` means the server might have *already processed and committed* the charge before the network response timed out; unlike `GET`/`PUT`, `POST` is not naturally idempotent without a deterministic `Idempotency-Key` (e.g., deterministic UUID per `order_id`).',
          'Because HTTP 504 only occurs before the server receives TCP packets.',
          'Because `requests` automatically adds an Idempotency-Key.',
          'Because Python retries only run in dry-run mode.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Network timeouts are ambiguous: the server may have succeeded just before the socket timed out. Supplying a deterministic `Idempotency-Key` (derived from `order_id`, NOT a fresh `uuid4()` per retry!) lets the server deduplicate retries safely.',
          whyOptionsFail: [
            'Verified: deterministic `Idempotency-Key` across retries prevents duplicate side effects on ambiguous timeouts.',
            '504 often means the upstream completed work past the proxy’s deadline.',
            '`requests` never injects Idempotency-Key automatically.',
            'Retries execute real mutating POSTs.',
          ],
          interviewerFollowUp:
            'Why is generating `uuid.uuid4()` *inside* the retry loop completely broken for idempotency?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Dynamic Partitioned Backfill CLI Safety',
        scenarioPrompt:
          'You write a Python backfill script `backfill.py --start 2025-01-01 --end 2025-12-31`. An operator runs it and it dies on `2025-07-14`. How should the script be designed so re-running is safe, resumable, and verifiable?',
        options: [
          'Process one `dt` partition per atomic unit (idempotent `WRITE_TRUNCATE` onto `table$YYYYMMDD` or `DELETE+INSERT` transaction), record each completed `dt` in a state table (or `--skip-existing`), and support `--dry-run`.',
          'TRUNCATE the entire `2025` table at the start of `backfill.py` and load all 365 days sequentially.',
          'Use `WRITE_APPEND` without deleting old partition data first.',
          'Sleep 10 seconds between days so it never fails.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Partition-by-partition atomic overwrites + state tracking make partial failures cleanly resumable (`2025-07-14` onward) without corrupting earlier days or duplicating already-written partitions.',
          whyOptionsFail: [
            'Verified: per-partition idempotent overwrites + resumable state + dry-run make backfills production-safe.',
            'Truncating all 365 days at the start destroys prod history if the script fails midway.',
            'Appending on retry duplicates every previously loaded day!',
            'Sleeping doesn’t make retries idempotent.',
          ],
          interviewerFollowUp:
            'Why should a multi-month backfill also support `--concurrency` throttling so it doesn’t overwhelm downstream API rate limits or BigQuery reservation slots?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'tenacity vs Custom Try-Except Loop',
        scenarioPrompt:
          'Using `tenacity.retry` on a Python API fetch helper, why is `@retry(stop=stop_after_attempt(5), wait=wait_exponential_jitter(), retry=retry_if_exception_type(TransientApiError))` safer than retrying `Exception`?',
        options: [
          'Narrowing `retry_if_exception_type(TransientApiError)` ensures programming bugs (`KeyError`, `TypeError`) and deterministic `400/401` errors fail immediately instead of burning 5 exponential sleeps.',
          'tenacity disables exceptions altogether.',
          'wait_exponential_jitter retries forever.',
          'retrying `Exception` fails to compile in Python 3.12.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Retrying base `Exception` wastes minutes sleeping on bugs (`AttributeError`, `400 Bad Request`) that can never succeed. Classifying transient vs fatal errors fails fast on bugs while gracefully absorbing blips.',
          whyOptionsFail: [
            'Verified: narrow transient exception matching fails fast on bugs and permanent 4xx.',
            'tenacity re-raises after exhausting attempts (unless configured otherwise).',
            '`stop_after_attempt(5)` bounds retries.',
            'Syntactically valid, just bad engineering practice.',
          ],
          interviewerFollowUp:
            'How do you configure `tenacity` to log a warning on each retry *before* sleeping (`before_sleep=before_sleep_log(...)`) for observability?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Secret Hygiene & Env Injection',
        scenarioPrompt:
          'A junior engineer checks in `API_KEY = "sk_live_..."` inside `connectors/stripe.py`, or logs `logger.info(f"Calling {url} with headers={headers}")` when debugging `401`. What two security rules are violated?',
        options: [
          '1) Secrets belong in Secret Manager / env vars (`os.environ`), never source code; 2) Never log `headers`, `Authorization`, or signed URLs—scrub/redact sensitive tokens in structured loggers.',
          'Only `API_KEY` inside comments is bad; logging headers is fine in internal Cloud Logging.',
          'Secret Manager prevents Python from reading env vars.',
          'Use `base64.b64encode(API_KEY)` inside Git so it is encrypted.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Git history preserves committed secrets permanently, and Cloud Logging / Datadog retains debug logs accessible to wider teams. Inject secrets from Secret Manager at runtime and redact `Authorization`/`api_key` from logs.',
          whyOptionsFail: [
            'Verified: runtime Secret Manager injection + log redaction protect credentials end-to-end.',
            'Cloud Logging leaks Bearer tokens to anyone with Logs Viewer IAM role.',
            'Secret Manager integrates cleanly via env vars or SDK.',
            'Base64 is trivial encoding, not encryption!',
          ],
          interviewerFollowUp:
            'If a developer *did* commit a real API key to GitHub an hour ago and deleted it in a new commit, why is the secret still compromised?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'DNS Caching & Long-Lived Daemon Pitfall',
        scenarioPrompt:
          'A long-running Python Kubernetes worker maintains a persistent `Session` pool for 3 weeks. Upstream rotates its load-balancer IP, and the worker keeps failing TCP connections to the stale IP until restarted. Why?',
        options: [
          'Long-lived HTTP Keep-Alive sockets pinned to an old backend IP (or stale connection pools) may not re-resolve DNS until the socket closes or max connection age / pool recycle triggers.',
          'Kubernetes deletes `/etc/hosts` every 3 weeks.',
          'Python `requests` caches DNS forever in `/tmp`.',
          'TCP ports expire after 7 days.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Persistent Keep-Alive sockets stay bound to the resolved IP from connection time. Periodically recycling/closing idle pooled connections or handling connection reset -> new lookup prevents pinning to retired endpoints.',
          whyOptionsFail: [
            'Verified: Keep-Alive connection pinning skips fresh DNS until connections recycle.',
            'CoreDNS serves fresh records when new sockets open.',
            'requests doesn’t keep a disk DNS cache.',
            'Sockets drop on idle timeout or server close, not 7-day port expiry.',
          ],
          interviewerFollowUp:
            'How does this compare to SQLAlchemy `pool_recycle=1800` and `pool_pre_ping=True` for Cloud SQL connections?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Sub-Second Timestamp Boundary Pagination',
        scenarioPrompt:
          'An API paginates with `?updated_after=<ISO_TS>&limit=100`, where 150 orders were updated in the exact same second `2026-03-10T14:00:00Z`. Querying the next page with `updated_after=2026-03-10T14:00:00Z` skips the remaining 50 orders! If you change `>` to `>=`, it loops on the first 100 forever! Fix?',
        options: [
          'If the API lacks a composite `(updated_at, id)` cursor, widen `limit` or step backward/use `>=` while tracking `seen_ids_at_max_ts`—OR if the API supports an opaque `page_token` for that filtered window, iterate `page_token` to completion before advancing `updated_after`.',
          'Add 1 millisecond (`+1ms`) to `updated_after`.',
          'Sort randomly on every page.',
          'Ignore the remaining 50 orders.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'When `limit < count(same timestamp)`, neither strict `>` (skips 50!) nor naive `>=` (infinite loop!) works alone. Stepping `page_token` within a bounded time window `[t_start, t_end)` or deduplicating `seen_ids` at the boundary closes the gap without looping.',
          whyOptionsFail: [
            'Verified: bounded window + opaque page token (or composite `(ts, id)` cursor) solves same-second ties cleanly.',
            'Adding +1ms still skips all 50 orders sitting at `14:00:00.000Z`!',
            'Random sorting loses deterministic paging completely.',
            'Drops 33% of burst orders silently.',
          ],
          interviewerFollowUp:
            'When querying a Postgres source table directly via SQL for incremental CDC, what exact `WHERE` predicate avoids the same-timestamp split cleanly?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Structured JSON Logging for Data Pipelines',
        scenarioPrompt:
          'Your Python ingestion service prints `print(f"Loaded {n} rows for {table}")`. On Cloud Run, stack traces split across 12 separate log entries and dashboards cannot alert on `rows_quarantined > 100`. What replaces `print()`?',
        options: [
          'Emit single-line structured JSON logs (e.g., `structlog` or `logging` JSON formatter with `severity`, `run_id`, `table`, `rows_loaded`, `rows_dlq`, `latency_ms`) so Cloud Logging indexes fields for metrics and keeps stack traces inside one log entry.',
          'Write logs to `~/debug.txt` inside the container.',
          'Use `pprint.pprint()` for multi-line formatting.',
          'Send an email on every `print()`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Cloud Logging automatically parses single-line JSON on stdout/stderr into queryable structured fields (`jsonPayload.rows_dlq > 100`), powers log-based alerting metrics, and groups multi-line tracebacks into one atomic event.',
          whyOptionsFail: [
            'Verified: structured JSON logging enables log-based metrics, trace correlation, and atomic stack traces.',
            'Container disk logs vanish when ephemeral Cloud Run instances terminate.',
            'Multi-line pretty-printing fragments one event into dozens of separate log rows.',
            'Emailing per log line triggers instant spam blocks.',
          ],
          interviewerFollowUp:
            'Why should `run_id` / `correlation_id` be injected into every structured log record across an orchestrated pipeline?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'HTTP Compression Accept-Encoding',
        scenarioPrompt:
          'Downloading 10 GB of JSON daily from an API over NAT costs hefty egress and takes 45 minutes. Inspecting raw headers shows uncompressed `Content-Type: application/json`. How do you cut payload transfer size by ~80% effortlessly?',
        options: [
          'Ensure `Accept-Encoding: gzip, br` is sent (standard in `requests`, often stripped by custom proxies/headers) and verify the server responds with `Content-Encoding: gzip`—letting `urllib3` decompress transparently on the fly.',
          'Ask the API to send CSV inside XML.',
          'Set `Content-Encoding: gzip` on a GET request with no body.',
          'Lower `chunk_size` to `1` byte.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'JSON compresses 5–10x with gzip/brotli. Sending `Accept-Encoding: gzip` (and ensuring custom header dicts don’t overwrite `Session` defaults with `Accept-Encoding: identity`) slashes transfer time and egress fees.',
          whyOptionsFail: [
            'Verified: HTTP response compression via `Accept-Encoding: gzip` cuts JSON wire bytes by ~80%.',
            'XML is bulkier than JSON.',
            'Content-Encoding describes *your* request body, whereas Accept-Encoding requests compressed *responses*.',
            '1-byte chunks destroy throughput.',
          ],
          interviewerFollowUp:
            'If a REST server returns `Content-Encoding: gzip` and you read `resp.raw` directly with `requests(stream=True)`, why might you get compressed bytes instead of plain JSON unless `decode_content=True`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Clock Monotonicity for Latency Metrics',
        scenarioPrompt:
          'You measure step duration in Python using `start = time.time(); ...; dur = time.time() - start`. Occasionally NTP clock sync jumps backward and your pipeline logs `-0.42 seconds` latency, crashing a Prometheus histogram! What function fixes duration measurement?',
        options: [
          '`time.perf_counter()` (or `time.monotonic()`)—guaranteed monotonic and immune to wall-clock NTP adjustments.',
          '`datetime.now().timestamp()`',
          '`time.gmtime()`',
          '`abs(time.time() - start)`',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Wall clocks (`time.time()`, `datetime.now()`) step backward or leap-smear during NTP adjustments. `time.perf_counter()` / `time.monotonic()` measures elapsed duration strictly forward.',
          whyOptionsFail: [
            'Verified: `perf_counter()` / `monotonic()` guarantees non-negative elapsed timings.',
            '`datetime.now()` also tracks wall clock and can jump backward.',
            'gmtime() returns a struct_time tuple with 1-second resolution.',
            '`abs()` turns a 2-second step backward into a fake `+2s` latency spike!',
          ],
          interviewerFollowUp:
            'When should you still use `datetime.now(timezone.utc)` instead of `time.monotonic()`?',
        },
      },
    ],
  }),
  buildMcqSet({
    id: 'mcq-python-04',
    setNumber: 8,
    trackId: 'python',
    trackSetIndex: 4,
    title: 'Concurrency, GIL Bottlenecks & Memory Profiling',
    focusSummary: 'ThreadPoolExecutor vs ProcessPoolExecutor vs asyncio, Python GIL mechanics, backpressure bounded queues, and tracemalloc diagnostics.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Clarifies when Python threads, processes, or asyncio actually speed up Data Engineering workloads—and when the GIL slows you down.',
        explanation:
          'A classic Python Data Engineering interview question asks: "You have 10,000 GCS files to parse/compress/load—do you use `ThreadPoolExecutor`, `ProcessPoolExecutor`, or `asyncio`?" Choosing the wrong model either hits the Global Interpreter Lock (GIL) with 0% speedup or exhausts pod RAM with 32 forked processes.',
        keyTerms: [
          {
            term: 'Global Interpreter Lock (GIL)',
            definition: 'A mutex in CPython allowing only one thread to execute Python bytecode at a time—meaning CPU-heavy pure-Python loops cannot scale across cores via `threading`, though C-extensions (NumPy/PyArrow) and I/O calls release the GIL.',
          },
          {
            term: 'I/O-Bound vs CPU-Bound',
            definition: 'I/O-bound tasks spend time waiting on networks/disks (GCS downloads, SQL APIs -> `ThreadPool` / `asyncio`); CPU-bound tasks crunch bytes/parsing in Python (`ProcessPoolExecutor`).',
          },
          {
            term: 'Bounded Queue / Semaphore Backpressure',
            definition: 'Capping in-flight tasks (e.g., `asyncio.Semaphore(20)` or `queue.Queue(maxsize=100)`) so fast producers don’t buffer millions of queued payloads into OOM.',
          },
          {
            term: 'tracemalloc',
            definition: 'Python’s built-in memory allocation profiler that tracks exact file/line numbers holding growing heap objects to diagnose memory leaks.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Compares runtime across threading, multiprocessing, and asyncio on a mixed I/O + CPU pipeline.',
        title: 'Downloading 4,000 Parquet Files & Running Heavy Python Regex Scrubbing',
        input: '4,000 × 10 MB files. Download = 200ms I/O each; Python regex PII scrubbing = 300ms CPU each.',
        transformation:
          'Threads alone serialize the 300ms Python regex CPU work under the GIL (4,000 × 0.3s = 1,200s!). ProcessPoolExecutor(8) parallelizes the CPU scrubbing across 8 cores (~150s), while async/threads overlap downloads cleanly.',
        output: 'Hybrid I/O pool -> bounded queue -> ProcessPool(8) cuts total runtime from 33 min to < 3 min.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives clear decision rules for choosing concurrency primitives and avoiding deadlocks/leaks.',
        steps: [
          {
            stepTitle: 'Step 1: Match Concurrency Primitive to Bottleneck',
            detail: 'Network/API/GCS I/O -> `ThreadPoolExecutor` or `asyncio` (`aiohttp`/`httpx`). Pure-Python CPU parsing/compression -> `ProcessPoolExecutor` (or C-backed Polars/PyArrow which release the GIL).',
          },
          {
            stepTitle: 'Step 2: Never Unboundedly Submit 1M Futures at Once',
            detail: '`[executor.submit(fn, item) for item in million_items]` allocates 1M Future objects + payloads in RAM before #1 finishes! Submit bounded windows via `islice` + `wait(..., FIRST_COMPLETED)`.',
          },
          {
            stepTitle: 'Step 3: Beware Blocking Calls Inside asyncio Event Loops',
            detail: 'Calling synchronous `requests.get()` or `time.sleep()` inside `async def` freezes the entire event loop! Offload sync libs via `await asyncio.to_thread(...)`.',
          },
          {
            stepTitle: 'Step 4: Handle Worker Exceptions Explicitly (`future.result()`)',
            detail: '`executor.submit()` swallows exceptions inside the `Future` object unless you inspect `.result()` or iterate `as_completed()`.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Prepares you to answer Python concurrency and memory-leak debugging questions crisply.',
        clarifyingChecks: [
          'Is the bottleneck network/DB wait (I/O) or pure-Python parsing/math (CPU)?',
          'Do downstream C libraries (PyArrow, Polars, zlib, NumPy) release the GIL already?',
          'How much RAM does each worker copy require under `ProcessPoolExecutor`?',
        ],
        baselineToOptimal:
          'Baseline uses sequential loops or blind `ThreadPoolExecutor` on CPU work / unbounded `asyncio.gather(*100k_tasks)`. Optimal matches the bottleneck, limits concurrency with semaphores/bounded queues, and avoids pickling huge DataFrames across processes.',
        commonTraps: [
          'Forking `ProcessPoolExecutor` *after* loading a 2 GB lookup dict or open DB/GCS client (forked sockets corrupt SSL state and Copy-on-Write breaks when refcounts mutate!).',
          'Forgetting `if __name__ == "__main__":` with `spawn` multiprocessing.',
          'Expecting `asyncio.gather` to parallelize pure-Python `for` loops across CPU cores.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'GIL & ThreadPool on CPU-Bound Work',
        scenarioPrompt:
          'You parallelized a heavy pure-Python JSON validation + custom hash loop across 16 cores using `ThreadPoolExecutor(max_workers=16)`. Total runtime actually got **5% slower** than single-threaded! Why?',
        options: [
          'Pure-Python bytecode runs under the **Global Interpreter Lock (GIL)**—16 threads take turns on 1 core while paying lock-contention overhead. Switch to `ProcessPoolExecutor` (separate Python processes) or GIL-releasing C engines like Polars/PyArrow.',
          'ThreadPoolExecutor always runs at most 1 thread in Python.',
          'Threads cannot read dictionaries.',
          'max_workers=16 exceeds Python’s limit of 4 threads.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'CPython’s GIL serializes CPU-bound Python bytecode execution across threads. Multi-thread contention adds context-switch overhead without parallel CPU speedup; `ProcessPoolExecutor` bypasses the GIL via OS processes.',
          whyOptionsFail: [
            'Verified: GIL blocks multi-core CPU parallelism in threads; use `ProcessPoolExecutor` or C extensions.',
            'ThreadPoolExecutor spawns 16 threads, ideal for I/O wait (where the GIL is released).',
            'Threads read shared dicts freely.',
            'Python supports hundreds of threads.',
          ],
          interviewerFollowUp:
            'Why *does* `ThreadPoolExecutor` speed up calling `requests.get()` or `pyarrow.parquet.read_table()` across 16 threads even though the GIL exists?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Unbounded executor.submit() OOM',
        scenarioPrompt:
          'A script queues 2,000,000 payloads into `ThreadPoolExecutor(max_workers=16)` via `[ex.submit(upload, row) for row in stream]`. Before task #50 finishes, the container OOMKills! Why did `max_workers=16` not cap memory?',
        options: [
          '`max_workers=16` only caps *active executing* threads—the list comprehension eagerly materialized all 2,000,000 `Future` objects and payload arguments in RAM! Feed a bounded window (e.g. `islice` + `concurrent.futures.wait(..., return_when=FIRST_COMPLETED)`).',
          'ThreadPoolExecutor ignores `max_workers` above 8.',
          'Each Future spawns a separate OS process.',
          'upload() runs synchronously inside the list comprehension.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Executor queues are unbounded by default. Submitting 2M futures ahead of time buffers 2M payloads in memory. Keeping only `2 * max_workers` in-flight futures via `FIRST_COMPLETED` enforces true backpressure.',
          whyOptionsFail: [
            'Verified: unbounded executor queues + `[ex.submit(...)]` buffer all 2M payloads in RAM.',
            'max_workers=16 is respected for thread count.',
            'ThreadPoolExecutor uses threads, not processes.',
            'submit() returns Future objects immediately without waiting.',
          ],
          interviewerFollowUp:
            'How does `asyncio.Semaphore(16)` *still* OOM if you write `await asyncio.gather(*(worker(row) for row in 2M_rows))`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Blocking Sync I/O Inside asyncio',
        scenarioPrompt:
          'You rewrote a concurrent API scraper using `asyncio.gather` over 50 coroutines, calling `requests.get(url)` inside `async def fetch(url):`. Throughput is identical to running 1 request at a time! Why?',
        options: [
          '`requests.get()` is synchronous blocking I/O—it freezes the entire single-threaded `asyncio` event loop while waiting on the network! Replace it with `httpx.AsyncClient`/`aiohttp` or wrap in `await asyncio.to_thread(requests.get, url)`.',
          '`asyncio.gather` runs coroutines sequentially unless `parallel=True` is passed.',
          '50 coroutines exceed Python’s async limit.',
          'HTTP GET cannot run asynchronously.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`asyncio` achieves concurrency via cooperative `await` yields on a single thread. Any non-async blocking call (`requests.get`, `time.sleep`, `psycopg2`) blocks the event loop for all coroutines.',
          whyOptionsFail: [
            'Verified: blocking `requests.get` stalls the event loop; use `aiohttp`/`httpx` or `asyncio.to_thread`.',
            'gather() schedules coroutines concurrently.',
            'asyncio easily handles thousands of coroutines.',
            'Async HTTP is standard.',
          ],
          interviewerFollowUp:
            'Why does calling `time.sleep(5)` inside an `async def` pause *all* concurrent tasks, whereas `await asyncio.sleep(5)` only pauses the current task?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Multiprocessing Fork Corrupting Open Clients',
        scenarioPrompt:
          'A developer initializes a global `google.cloud.bigquery.Client()` (with open gRPC/TLS channels) *before* spawning `ProcessPoolExecutor`. Child workers hang forever or crash with SSL decryption errors! Why?',
        options: [
          'On Linux (`fork` default in older Python), child processes inherit duplicated file descriptors and locked mutexes from parent gRPC/TLS/DB clients—causing deadlocks or corrupted crypto streams. Use `"spawn"` context (`mp.get_context("spawn")`) and initialize clients inside each worker (`initializer=`).',
          'BigQuery clients only work inside the main thread.',
          'ProcessPoolExecutor strips environment variables.',
          'gRPC requires UDP ports.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Forking a multi-threaded process (like gRPC or OpenSSL pools) copies thread locks in arbitrary locked states and shares raw TLS socket FDs across processes. Using `"spawn"` and lazy per-worker client initialization eliminates fork corruption.',
          whyOptionsFail: [
            'Verified: `fork` after initializing gRPC/TLS/DB clients corrupts FDs and locks; use `spawn` + worker `initializer`.',
            'Clients work fine in worker processes if created *inside* the child.',
            'Child processes inherit env vars.',
            'gRPC uses HTTP/2 over TCP.',
          ],
          interviewerFollowUp:
            'Note that Python 3.14+ changes the default POSIX start method away from `fork`—why did Python make that change?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Pickling Overhead in ProcessPoolExecutor',
        scenarioPrompt:
          'To parallelize across 8 CPU cores, you pass a 500 MB lookup `dict` as an argument to `ex.map(enrich, records, repeat(lookup))`. Runtime explodes and RAM hits 8 × 500 MB + serialization overhead! Why?',
        options: [
          'Every task call in `ProcessPoolExecutor` **pickles and IPC-copies** arguments across pipes into workers! Pass huge read-only state once via `initializer` (or OS shared memory `multiprocessing.shared_memory` / Arrow IPC zero-copy) rather than per task.',
          'ProcessPoolExecutor compresses dicts with gzip on every element.',
          'repeat(lookup) mutates `lookup` in-place.',
          'Only strings can cross ProcessPoolExecutor boundaries.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Passing a 500 MB dict in `ex.map` re-pickles 500 MB over IPC on *every single record*! Loading shared lookup tables once inside worker `initializer` (or using `shared_memory` / Polars multi-threading) avoids repeated IPC serialization.',
          whyOptionsFail: [
            'Verified: per-call pickling of large arguments kills ProcessPoolExecutor throughput.',
            'No gzip is applied; pickle overhead itself dominates.',
            'repeat() just yields references, triggering repeated pickling.',
            'Any picklable object crosses, at serialization cost.',
          ],
          interviewerFollowUp:
            'If `lookup` is a 4 GB read-only NumPy/Arrow buffer, how does `multiprocessing.shared_memory` let 8 processes read it with **1 copy** in RAM?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Silent Swallowed Exception in Future',
        scenarioPrompt:
          'Half of your 100 files failed to upload inside `ThreadPoolExecutor`, yet your script exited `0` with no traceback! The code called `futures = [ex.submit(upload, f) for f in files]` and exited the `with` block without inspecting `futures`. Why?',
        options: [
          '`executor.submit()` stores any raised exception inside the `Future` object—the `with` block waits for threads to finish, but **never raises** exceptions unless you call `f.result()` (or use `executor.map()`, which raises on iteration).',
          'ThreadPoolExecutor catches and deletes all exceptions.',
          'Python disables tracebacks inside threads.',
          'with blocks ignore `raise` keywords globally.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Calling `submit()` defers exception raising until `future.result()` is invoked. Always loop `for fut in as_completed(futures): fut.result()` to surface failures (or collect per-file errors cleanly).',
          whyOptionsFail: [
            'Verified: exceptions sit silently inside un-inspected `Future` objects until `.result()` is called.',
            'Exceptions are stored on the Future, not deleted.',
            'Tracebacks are preserved inside the Future.',
            'Normal `with` blocks propagate exceptions, just not uncollected Futures.',
          ],
          interviewerFollowUp:
            'If file #3 out of 100 raises inside `for res in executor.map(...)`, what happens to files #4–#100 still running in the pool?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Memory Leak Diagnosis with tracemalloc',
        scenarioPrompt:
          'A long-running Python Kafka consumer slowly climbs from 150 MB to 4 GB over 12 hours and OOMKills. How do you pinpoint the exact line of Python code retaining leaked objects in production/staging?',
        options: [
          'Use Python’s built-in `tracemalloc` (`tracemalloc.start(10)` -> periodically diff `snap2.compare_to(snap1, "lineno")` and inspect top growing allocation tracebacks).',
          'Run `gc.disable()` to freeze memory.',
          'Call `sys.getsizeof(globals())` once.',
          'Check `os.cpu_count()`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`tracemalloc` snapshots track Python heap allocations per source file/line; comparing two snapshots separated by 1,000 messages immediately pinpoints the exact growing cache, list, or unclosed structure.',
          whyOptionsFail: [
            'Verified: `tracemalloc` snapshot diffs isolate leaking allocation sites.',
            'Disabling GC stops reference-cycle cleanup and accelerates OOM.',
            'getsizeof only measures the shallow dict wrapper (~few KB), not nested contents.',
            'Unrelated to memory allocations.',
          ],
          interviewerFollowUp:
            'What if `tracemalloc` shows Python heap stays flat at 150 MB, yet container RSS still grows to 4 GB (e.g., C-extension buffer leak in `lxml`/`pyarrow`/`pandas`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Reference Cycles & Unbounded Cache Leak',
        scenarioPrompt:
          'You cache user metadata in a global dict `USER_CACHE[uid] = profile` (or `@functools.lru_cache(maxsize=None)`) inside a 24/7 streaming consumer processing 50M distinct users. It crashes after 6 hours. Fix?',
        options: [
          'Never use unbounded caches (`dict` or `maxsize=None` / `@cache`) in streaming workers! Use bounded `functools.lru_cache(maxsize=10_000)` or TTL-evicting `cachetools.TTLCache(maxsize=10_000, ttl=300)`.',
          'Replace `dict` with `defaultdict`.',
          'Call `USER_CACHE.clear()` only when `len == 0`.',
          'Switch from `str` keys to `tuple` keys.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Unbounded caches retain every distinct key seen forever (`O(total_unique_users)`). Bounding both capacity (`maxsize`) and freshness (`TTLCache`) caps memory strictly and prevents stale profile data.',
          whyOptionsFail: [
            'Verified: bounded LRU/TTL cache caps memory and prevents stale metadata.',
            'defaultdict grows unboundedly just like dict.',
            '`len == 0` never clears anything.',
            'Tuple keys still retain every entry indefinitely.',
          ],
          interviewerFollowUp:
            'Why does putting `@lru_cache` directly on an **instance method** `def fetch(self, uid)` silently leak every `self` instance in Python?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Bound Method lru_cache Leak',
        scenarioPrompt:
          'Follow-up: A data pipeline creates one `BatchProcessor()` object per hourly file, and its method `@lru_cache(maxsize=128) def lookup(self, code):` keeps all old `BatchProcessor` objects (each holding a 200 MB table) alive forever! Why?',
        options: [
          'Because `@lru_cache` sits on the class method and uses `(self, code)` as the cache key—holding a strong reference to every `self` instance until evicted from the global 128-slot cache! Store `lru_cache` on a helper inside `__init__` or pass `weakref`.',
          'Because Python never garbage-collects classes with `__init__`.',
          'Because `maxsize=128` means 128 GB.',
          'Because `self` is stored inside `sys.modules`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'A class-level `@lru_cache` stores `self` inside its shared global key tuple `(self, code)`, pinning large temporary instances in memory even after the batch finishes.',
          whyOptionsFail: [
            'Verified: class-level `@lru_cache` retains `self` strongly in cache keys; bind per-instance or use weak references.',
            'Instances are GC’d normally once unreferenced.',
            'maxsize=128 counts cache entries, not GB.',
            'sys.modules stores modules, not instances.',
          ],
          interviewerFollowUp:
            'If 200 hourly `BatchProcessor` objects are short-lived, what’s the cleanest 2-line fix in `__init__`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Asyncio Semaphore vs Bounded Worker Pool',
        scenarioPrompt:
          'You need to hit a partner API concurrently for 500,000 IDs using `asyncio`, limiting in-flight HTTP calls to `25`. Why do `asyncio.Queue(maxsize=100)` + 25 long-lived worker coroutines beat spawning 500,000 `asyncio.create_task` coroutines wrapped in `Semaphore(25)`?',
        options: [
          'Spawning 500,000 tasks upfront still allocates 500,000 coroutine/Task objects in RAM immediately, whereas a bounded `asyncio.Queue(maxsize=100)` + 25 worker coroutines holds at most ~100 items in RAM with clean producer backpressure.',
          'asyncio.Semaphore cannot limit HTTP calls.',
          'Queue automatically runs across 25 CPU cores.',
          'create_task disables SSL.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'A fixed pool of 25 consumer coroutines reading from a bounded `asyncio.Queue(maxsize=100)` guarantees `O(100)` memory overhead even if there are 50 million IDs to process.',
          whyOptionsFail: [
            'Verified: bounded Queue + fixed worker coroutines prevents buffering 500k task objects in RAM.',
            'Semaphore limits active execution, just not upfront Task allocation.',
            'asyncio runs on 1 event loop thread.',
            'SSL is unaffected.',
          ],
          interviewerFollowUp:
            'How do you cleanly signal the 25 consumer coroutines to shut down once the producer finishes pushing all IDs (`None` sentinels vs `queue.join()` + cancel)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Polars / PyArrow Releasing the GIL',
        scenarioPrompt:
          'You benchmark reading & aggregating 20 Parquet partitions in Python. Why can running **Polars** (`pl.scan_parquet(...)`) or **DuckDB** inside a single Python process saturate all 16 CPU cores without `ProcessPoolExecutor`?',
        options: [
          'Polars (Rust) and DuckDB (C++) execute columnar vectorized plans in native compiled threads **outside the Python GIL**, sharing zero-copy memory across cores.',
          'Polars disables the GIL permanently for the entire Python interpreter.',
          'DuckDB uses `ThreadPoolExecutor` on Python dicts.',
          'Parquet files run SQL natively on disk controllers.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Native Rust/C++ engines (Polars, DuckDB, PyArrow) drop the GIL when entering compiled query engines and run internal lock-free work-stealing thread pools across all CPU cores with zero pickling overhead.',
          whyOptionsFail: [
            'Verified: native compiled extensions release the GIL and parallelize across cores in-process.',
            'They release the GIL during native work; they don’t disable Python’s interpreter GIL globally (unless free-threaded 3.13t+).',
            'DuckDB operates on columnar C++ vectors, not Python dicts.',
            'Execution occurs in host CPU/RAM.',
          ],
          interviewerFollowUp:
            'What happens if you embed a **pure-Python UDF** inside `df.with_columns(pl.col("x").map_elements(py_func))` inside Polars?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Subprocess Shell Injection & Zombie Processes',
        scenarioPrompt:
          'An orchestration wrapper runs `subprocess.run(f"bq load {table} {gcs_uri}", shell=True)`. Why should `shell=True` be replaced with an argument list `subprocess.run(["bq", "load", table, gcs_uri], check=True)`?',
        options: [
          'Passing a list with `shell=False` eliminates shell command injection (if `gcs_uri` contains `; rm -rf`) and `check=True` raises `CalledProcessError` immediately when `bq` exits non-zero instead of silently succeeding!',
          'shell=True blocks stdout completely.',
          'Argument lists make `bq` execute inside Python’s GIL.',
          'shell=True disables GCP authentication.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`shell=False` passes args straight to `execve` without shell metacharacter expansion (`;`, `$()`, backticks), and `check=True` prevents silent failures when subprocesses return exit code 1.',
          whyOptionsFail: [
            'Verified: `shell=False` arg list prevents injection and `check=True` catches non-zero exits.',
            'Both capture stdout/stderr identically.',
            'Subprocesses always run in separate OS processes outside the GIL.',
            'Env vars pass through either way.',
          ],
          interviewerFollowUp:
            'Even better than shelling out to `bq` CLI from Python: why does using the official `google-cloud-bigquery` Python SDK beat `subprocess.run(["bq", ...])` in production?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Thread-Safe Aggregation With Queue vs Lock',
        scenarioPrompt:
          'Multiple threads parse files and need to append batches to one shared BigQuery loader or output Parquet writer. Why is a **single dedicated writer thread consuming from a `queue.Queue`** cleaner than putting `threading.Lock()` around `pq_writer.write_table()`?',
        options: [
          'A single writer consumer owns the ParquetWriter / file handle exclusively (preventing subtle C-library non-thread-safe state), guarantees non-interleaved ordered writes, and lets workers return to parsing immediately without lock stalls.',
          'Python `queue.Queue` is lock-free hardware memory.',
          'threading.Lock() crashes if held longer than 100ms.',
          'Parquet files allow concurrent uncoordinated writes from 16 threads to the same file.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Single-writer / multi-producer (`queue.Queue(maxsize=64)`) isolates stateful file/writer objects to one thread, provides built-in backpressure (`maxsize`), and cleanly separates CPU/network workers from sequential sink commits.',
          whyOptionsFail: [
            'Verified: dedicated sink thread + bounded queue ensures writer safety and clean backpressure.',
            'queue.Queue uses internal mutex/conditions safely under the hood.',
            'Locks have no 100ms timeout crash.',
            'Concurrent uncoordinated writes corrupt Parquet footers/buffers.',
          ],
          interviewerFollowUp:
            'How do you propagate a fatal sink error from the dedicated writer thread back to the main thread so the pipeline aborts cleanly instead of hanging on `queue.put()`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Graceful SIGTERM Shutdown in Containers',
        scenarioPrompt:
          'Cloud Run / Kubernetes scales down your Python streaming consumer by sending `SIGTERM`, then `SIGKILL` 10 seconds later. Right now, your loop ignores `SIGTERM` and gets `SIGKILL`ed mid-batch, leaving uncommitted offsets and duplicate rows. How do you handle `SIGTERM` cleanly?',
        options: [
          'Register `signal.signal(signal.SIGTERM, handler)` to flip a `shutdown_requested = True` flag so the loop finishes committing the *current* in-flight batch, flushes checkpoints/offsets, closes connections, and exits `0` within the grace period.',
          'Call `sys.exit(0)` immediately inside the signal handler mid-transaction.',
          'Ignore `SIGTERM` by catching `BaseException` inside `while True`.',
          'Spawn a new thread to restart the container.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Setting a cooperative `shutdown_requested` flag lets the active micro-batch complete, flush checkpoints, and ACK offsets gracefully before `SIGKILL` arrives, avoiding partial state or unnecessary duplicate replays.',
          whyOptionsFail: [
            'Verified: cooperative `SIGTERM` flag lets active batch commit + close cleanly before `SIGKILL`.',
            'Calling sys.exit() inside a signal handler interrupts mid-write just like a crash.',
            'SIGKILL cannot be caught and will still kill the pod after 10s.',
            'Containers cannot self-restart safely on termination.',
          ],
          interviewerFollowUp:
            'Why must a `signal.signal()` handler do almost nothing (just set a boolean or write to a self-pipe) rather than calling `logger.info()` or `db.commit()` directly inside the signal callback?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'NumPy / Pandas Vectorization vs iterrows()',
        scenarioPrompt:
          'A feature pipeline computes distance/scoring on 5M Pandas rows using `for idx, row in df.iterrows():`. It takes 14 minutes! What is the cleanest fix?',
        options: [
          'Replace `.iterrows()` with vectorized NumPy/Pandas column arithmetic (`np.where`, `df["a"] * df["b"]`) or Polars expressions—eliminating 5M Python `Series` object allocations and running ~100–500x faster in C.',
          'Switch `.iterrows()` to `.apply(axis=1)`—it always runs in C.',
          'Convert the DataFrame to a nested Python `dict` first.',
          'Split the DataFrame into 5M single-row DataFrames.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`iterrows()` constructs a brand-new `pd.Series` object for every single row (5M allocations + Python loop overhead). Vectorized array ops execute inside contiguous C loops in milliseconds.',
          whyOptionsFail: [
            'Verified: columnar vectorization eliminates millions of Python Series allocations and Python-loop overhead.',
            '`.apply(axis=1)` is still a Python row loop (only ~2x faster than iterrows, ~100x slower than vectorization!).',
            'Plain Python dicts are still interpreted loops.',
            'Creates 5M overhead wrappers.',
          ],
          interviewerFollowUp:
            'What subtle bug can `.iterrows()` also cause when a DataFrame has mixed `int` and `float` columns (upcasting integers silently)?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'PyArrow Zero-Copy & Pandas Copy-on-Write',
        scenarioPrompt:
          'Your Python container doubles RAM (`4 GB -> 8 GB`) right at `df2 = df[df["country"] == "IN"]; df2["tax"] = ...`, plus emits `SettingWithCopyWarning`. Why does Pandas 2.x PyArrow / Copy-on-Write (CoW) or explicit `.copy()` help?',
        options: [
          'Ambiguous view-vs-copy slicing silently copies huge buffers unpredictably or mutates the parent `df`! Enabling CoW (`pd.options.mode.copy_on_write = True`) / using Polars guarantees predictable copy semantics and avoids unnecessary eager copies on read-only slices.',
          'Copy-on-Write writes DataFrames straight to BigQuery.',
          'SettingWithCopyWarning means syntax error.',
          'PyArrow disables filtering.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Pandas 1.x/legacy slicing could return either a view or copy depending on memory layout, causing silent bugs or double RAM copies. CoW (default in Pandas 3.0) delays physical copies until mutation and avoids chained-assignment surprises; Polars avoids mutation altogether.',
          whyOptionsFail: [
            'Verified: CoW / immutable Polars expressions eliminate view-vs-copy ambiguity and redundant intermediate copies.',
            'CoW is in-memory semantics, not BigQuery export.',
            'It is a runtime warning about chained assignment, not syntax error.',
            'PyArrow accelerates filtering cleanly.',
          ],
          interviewerFollowUp:
            'Why does `df = df.dropna(); df = df.assign(...)` chained style still consume peak `2x` memory in Pandas compared to lazy query planning in Polars/DuckDB?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'ProcessPool Hang on Exception / BrokenProcessPool',
        scenarioPrompt:
          'One child process inside `ProcessPoolExecutor` hits a C-level segfault (or OS `OOMKiller` Exit 137) while parsing a corrupt binary file. Every remaining task raises `BrokenProcessPool`. Why, and how do you isolate poison binary files?',
        options: [
          'When any worker dies abruptly (`SIGKILL`/`SIGSEGV`), the pool’s IPC pipes may hold half-written frames so `ProcessPoolExecutor` marks the entire pool `BrokenProcessPool`. Isolate risky C/native parsing in short-lived subprocesses (`max_tasks_per_child=100`) or separate worker pods with dead-letter retry caps.',
          'Because `BrokenProcessPool` means syntax error in Python.',
          'Add `try: ... except BrokenProcessPool: continue` inside the child.',
          'Switch to `ThreadPoolExecutor` to survive `SIGSEGV`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'A native `SIGSEGV` or OS OOM kill tears down the child process mid-IPC, poisoning `ProcessPoolExecutor`’s shared pipe. Recovering by recreating the pool / isolating suspect files / setting `max_tasks_per_child` (to curb native C leaks!) keeps pipelines resilient.',
          whyOptionsFail: [
            'Verified: abrupt child termination breaks IPC pipes; recreate pools/quarantine failing files and set `max_tasks_per_child` for native C leaks.',
            'BrokenProcessPool is an abrupt worker crash, not Python syntax.',
            'The exception raises in the *parent* caller, not inside the dead child.',
            'A `SIGSEGV` in a thread kills the entire Python process immediately!',
          ],
          interviewerFollowUp:
            'Why is `max_tasks_per_child` (available in Python 3.11+ `ProcessPoolExecutor`) also a lifesaver for native C-library memory fragmentation leaks?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Generator Pipeline vs Intermediate Lists Benchmark',
        scenarioPrompt:
          'Compare `sum([x * x for x in range(10_000_000)])` vs `sum(x * x for x in range(10_000_000))`. Which uses vastly less memory and why?',
        options: [
          'The generator expression `sum(x * x for ...)` uses ~O(1) memory (~bytes) because it feeds values one-by-one into `sum()`, whereas `[...]` allocates a 10M-element list (~80+ MB plus integer objects) before `sum()` even starts.',
          'List comprehension uses less memory because lists are contiguous.',
          'Both allocate a 10M-element list internally.',
          'Generator expressions cannot be passed to `sum()`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Brackets `[...]` eagerly allocate the full 10M-pointer list + 10M integer references in RAM; bare generator parentheses inside `sum(...)` stream each value lazily into the accumulator.',
          whyOptionsFail: [
            'Verified: generator expression computes the exact same sum in O(1) memory.',
            'Contiguous pointer array + 10M objects still consumes ~400 MB total RAM.',
            '`sum()` consumes any iterator lazily without building a list.',
            '`sum(gen)` is idiomatic Python.',
          ],
          interviewerFollowUp:
            'Why is `any(is_bad(r) for r in stream)` *dramatically* faster than `any([is_bad(r) for r in stream])` when row #3 is bad out of 10M rows?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'ContextVar Propagation Across Async Tasks',
        scenarioPrompt:
          'In an `asyncio` ingestion service handling 50 concurrent tenant webhooks, you stored `current_tenant_id` in a module-level global variable or `threading.local()` for logging. Suddenly Tenant A’s logs show Tenant B’s `tenant_id`! Why?',
        options: [
          'All 50 coroutines run on the **same thread**, so globals and `threading.local()` are overwritten across `await` yields! Use `contextvars.ContextVar` so each async task gets isolated logical context.',
          'asyncio runs each coroutine on a random OS thread.',
          'logging automatically swaps tenant IDs.',
          'ContextVar only works in `ProcessPoolExecutor`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`threading.local()` isolates per *OS thread*, not per *coroutine*. `contextvars.ContextVar` isolates state cleanly per async `Task` across `await` suspension points.',
          whyOptionsFail: [
            'Verified: `ContextVar` isolates per-task context across `await` yields on a single event-loop thread.',
            'Standard asyncio runs tasks on 1 thread.',
            'The leak comes from shared thread-local/global storage.',
            'ContextVar is built specifically for asyncio + threads.',
          ],
          interviewerFollowUp:
            'When an `async def` calls `await asyncio.to_thread(sync_fn)`, does Python copy the active `ContextVar` context into that worker thread automatically?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'In-Memory Python Sort Key Memory Bloat',
        scenarioPrompt:
          'You sort 5M log dicts by parsed timestamp using `rows.sort(key=lambda r: datetime.fromisoformat(r["ts"]))`. Peak memory jumps cleanly? No—actually CPU + GC spikes because you re-parse ISO strings `N log N` or `N` times and allocate 5M `datetime` objects! Actually, in Python `key=` runs once per item (`N`), so why does storing an ISO UTC string `r["ts"]` directly (`key=itemgetter("ts")`) beat `fromisoformat` when timestamps are normalized UTC RFC3339?',
        options: [
          'Fixed-format UTC ISO-8601 strings (`2026-03-10T14:05:00.123456Z`) sort identically in lexicographical byte order—so `key=operator.itemgetter("ts")` avoids allocating 5M temporary `datetime` objects and runs in fast C.',
          'Python `sort()` calls `key=` `N^2` times.',
          'datetime objects cannot be compared with `<`.',
          'operator.itemgetter runs on GPU.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'ISO-8601 UTC strings with zero-padded fields (`YYYY-MM-DDTHH:MM:SSZ`) are already lexicographically time-ordered. Using C-implemented `operator.itemgetter("ts")` skips 5M `fromisoformat` parses and `datetime` object allocations.',
          whyOptionsFail: [
            'Verified: normalized UTC ISO-8601 strings sort identically to datetimes via fast C `itemgetter`.',
            'Python Timsort evaluates `key` once per item (Schwartzian transform), still costing 5M allocations here.',
            'Datetimes support `<` comparison normally.',
            'Runs in C on CPU.',
          ],
          interviewerFollowUp:
            'When does lexicographical sorting of ISO-8601 strings **BREAK** (e.g., mixed `+05:30` / `-08:00` offsets or variable-digit fractional seconds without normalization)?',
        },
      },
    ],
  }),
];
