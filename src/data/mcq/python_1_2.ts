import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const PYTHON_SETS_1_2: McqSet[] = [
  buildMcqSet({
    id: 'mcq-python-01',
    setNumber: 5,
    trackId: 'python',
    trackSetIndex: 1,
    title: 'Constant-Memory Generators & Large File Streaming I/O',
    focusSummary: 'yield pipelines, chunked GCS/S3 streaming, itertools.islice, avoiding list bloat, and OOM prevention in 2 GB Cloud Run workers.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains how Python lazy iteration keeps memory O(1) when processing multi-gigabyte log or NDJSON files.',
        explanation:
          'Data Engineering Python interviews rarely test web frameworks—they test whether your ingestion script crashes a 1 GB container when a 40 GB NDJSON file lands. Reading files via `.readlines()` or `[row for row in f]` allocates every object in RAM at once. Generators (`yield`), `itertools`, and streaming buffers pull one line or fixed-size batch at a time.',
        keyTerms: [
          {
            term: 'Generator (yield)',
            definition: 'A Python function that pauses on `yield`, returns one item at a time, and resumes state on `next()`—keeping memory O(1) instead of materializing a full list.',
          },
          {
            term: 'Lazy Evaluation',
            definition: 'Deferring computation until a downstream consumer requests the next element, avoiding intermediate list allocations.',
          },
          {
            term: 'Chunked Batching (itertools.batched)',
            definition: 'Grouping a lazy stream into bounded lists of N items (e.g., 5,000 rows) before flushing to BigQuery/Postgres, bounding RAM while keeping bulk network writes fast.',
          },
          {
            term: 'Generator Exhaustion',
            definition: 'Once iterated through, a generator cannot be rewound; looping over it a second time silently yields zero items.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Contrasts an OOM list-comprehension script with a constant-memory streaming generator pipeline.',
        title: 'Processing a 25 GB Compressed NDJSON Log in a 512 MB Container',
        input: 'events_2026_03.ndjson.gz (25 GB uncompressed, ~80M lines) inside a 512 MB Cloud Run job.',
        transformation:
          'Bad: `lines = gzip.open(path).readlines()` loads 25 GB -> instant OOMKill (Exit 137). Good: stream line-by-line with `with gzip.open(path, "rt") as f: yield json.loads(line)` -> `batched(stream, 5000)` -> upload batch -> release batch.',
        output: 'Peak RSS memory stays ~28 MB across all 80M rows.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives you concrete Python idioms for writing constant-memory ingestion scripts.',
        steps: [
          {
            stepTitle: 'Step 1: Replace List Comprehensions with Generator Expressions or yield',
            detail: 'Use `(parse(line) for line in f)` instead of `[parse(line) for line in f]` when chaining transforms before a sink.',
          },
          {
            stepTitle: 'Step 2: Batch Before Network/Warehouse Sinks',
            detail: 'Never call `bq.insert_rows()` 1 row at a time (too slow) and never load 10M rows at once (OOM). Use `itertools.batched(stream, 5000)` (Python 3.12+) or `islice` loop.',
          },
          {
            stepTitle: 'Step 3: Stream Remote Objects Without Full Disk Download',
            detail: 'Use `smart_open` or `gcsfs` / `blob.open("rb")` wrapped in `io.TextIOWrapper` or `gzip.GzipFile(fileobj=...)` to decompress on the fly.',
          },
          {
            stepTitle: 'Step 4: Guard Context Managers Around Generators',
            detail: 'Close file handles inside the generator (`with open(...) as f: for line in f: yield line`) so early consumer breaks (`break` / `islice`) still close descriptors cleanly.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Helps you quickly diagnose memory leaks, generator exhaustion bugs, and I/O bottlenecks in Python coding rounds.',
        clarifyingChecks: [
          'How large is the file vs available container RAM (and is it compressed `.gz` / `.parquet`)?',
          'Does the downstream consumer need 1 pass or multiple passes (e.g., computing global count + writing rows)?',
          'Are lines guaranteed newline-delimited JSON, or can multi-line JSON objects span lines?',
        ],
        baselineToOptimal:
          'Baseline calls `pd.read_json()` or `.readlines()` into memory. Optimal uses composable `yield` generators + bounded `batched()` sinks, cutting RAM from `O(N)` to `O(batch_size)`.',
        commonTraps: [
          'Iterating a generator twice (second loop runs 0 times silently).',
          'Returning a generator from inside `with open(...)` *without* yielding inside it (`return (line for line in f)` closes the file immediately before iteration!).',
          'Using `len(gen)` or indexing `gen[0]` on a generator (raises `TypeError`).',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Premature File Close With Generator Expression',
        scenarioPrompt:
          'A colleague wrote `read_events()` expecting lazy streaming, but every caller gets `ValueError: I/O operation on closed file`. Why?',
        codeLanguage: 'python',
        codeSnippet: `def read_events(path):
    with open(path, "r") as f:
        return (json.loads(line) for line in f)`,
        options: [
          '`json.loads` closes the file automatically after line 1.',
          'Returning a generator expression exits the `with open(...)` block immediately *before* the caller iterates, closing `f`; use `for line in f: yield json.loads(line)` inside the `with` block.',
          'Generator expressions cannot call `json.loads`.',
          'Python forbids returning generators from functions.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'A `return (gen_expr)` does not suspend execution inside `with open(...)`; `read_events()` returns immediately, exiting the `with` context and closing `f`. Using `yield` turns `read_events` into a generator function whose `with` stays open until iteration finishes or closes.',
          whyOptionsFail: [
            'json.loads operates purely on strings.',
            'Verified: `with` closes `f` upon `return`, whereas `yield` keeps `with` active across yields.',
            'Generator expressions can call any function.',
            'Returning generators is standard; the bug is closing the context manager on `return`.',
          ],
          interviewerFollowUp:
            'If the caller stops iterating early (`next(gen)` once and breaks), when does `with open(...)` inside a `yield` generator actually close `f`?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Generator Exhaustion Bug',
        scenarioPrompt:
          'A QA validation step checks `if sum(1 for _ in rows) == 0: raise ValueError`, and then passes `rows` to `write_to_bigquery(rows)`. Zero rows land in BigQuery even though validation passed! Why?',
        options: [
          '`rows` is a single-pass generator/iterator; counting it in `sum(1 for _ in rows)` consumed and exhausted every item before `write_to_bigquery(rows)` ran.',
          'sum() mutates BigQuery row schemas.',
          'BigQuery ignores generators and requires tuples.',
          'Python garbage-collected `rows` after `if`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Iterators/generators maintain a single forward cursor. Exhausting `rows` to count records leaves zero items for the sink. Count rows *inside* the writing loop (`written = 0`) and raise afterward if `written == 0`.',
          whyOptionsFail: [
            'Verified: counting an iterator exhausts it before the sink runs.',
            'sum() only iterates.',
            'Any iterable works if non-exhausted.',
            'The object still exists, just exhausted (`StopIteration`).',
          ],
          interviewerFollowUp:
            'Why is `itertools.tee(rows, 2)` *also* dangerous if you tee a 40 GB stream and consume one branch completely before the other?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Streaming Gzip Over GCS Without Disk',
        scenarioPrompt:
          'A 15 GB `.ndjson.gz` file sits in GCS inside a Cloud Run worker with only 1 GB RAM and 2 GB `/tmp` disk. Which approach parses it cleanly without blowing RAM or `/tmp`?',
        options: [
          'Download the full 15 GB file to `/tmp`, decompress to disk, and run `json.load()`.',
          'Stream `blob.open("rb")` into `gzip.GzipFile(fileobj=stream)` wrapped in `io.TextIOWrapper(..., encoding="utf-8")` and `yield json.loads(line)` per line.',
          'Load `blob.download_as_bytes()` into `zlib.decompress()`.',
          'Use `pandas.read_json("gs://...", lines=True)` without `chunksize`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Wrapping a streaming GCS binary file-like object (`blob.open("rb")`) inside `gzip.GzipFile` + `io.TextIOWrapper` decodes compressed chunks on the fly in ~KB buffers without downloading the 15 GB object to RAM or `/tmp`.',
          whyOptionsFail: [
            '15 GB compressed (likely 80+ GB uncompressed) exceeds 2 GB `/tmp`.',
            'Verified: chained binary -> gzip -> text stream parses arbitrarily huge objects in O(1) RAM/disk.',
            'download_as_bytes() loads the entire 15 GB into 1 GB RAM -> OOMKill.',
            'Unchunked pandas.read_json loads the entire DataFrame in RAM.',
          ],
          interviewerFollowUp:
            'How does `gcsfs` / `smart_open` handle transient HTTP connection resets mid-stream on a 15 GB read?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Chunked Batching vs Row-by-Row Inserts',
        scenarioPrompt:
          'Your streaming pipeline reads 5M rows from a generator and inserts them into Postgres. Writing 1 row per `INSERT` takes 3 hours; collecting `list(rows)` first OOMs at 1.2M rows. What is the standard fix?',
        options: [
          'Use `itertools.batched(rows, 5000)` (or `islice(it, 5000)`) to accumulate fixed 5,000-row buffers and flush via `executemany` / `COPY` before clearing the buffer.',
          'Increase Postgres `max_connections` to 5,000,000.',
          'Wrap all 5M `INSERT`s in `asyncio.gather()` without batching.',
          'Write `rows` to a Python `set()` first.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Bounded micro-batching caps memory at `O(batch_size)` (~5 MB for 5,000 rows) while cutting network round-trips 5,000x via bulk `COPY`/`execute_values`.',
          whyOptionsFail: [
            'Verified: fixed-size generator chunking gets both O(1) bounded RAM and bulk I/O throughput.',
            'Postgres cannot hold 5M concurrent connections.',
            '5M concurrent coroutines still buffer 5M row tasks in RAM and overwhelm DB connections.',
            'Sets still store all 5M items in RAM and dicts are unhashable.',
          ],
          interviewerFollowUp:
            'If batch #47 out of 1,000 fails halfway through due to a DB restart, how do you make batch retries idempotent?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'dict / list Memory Overhead vs __slots__',
        scenarioPrompt:
          'When you *must* hold 10M small lookup records `(user_id, country_id, tier)` in worker RAM, why do plain Python `dict` objects consume ~2.4 GB whereas `dataclass(slots=True)` or `namedtuple` cuts RAM by 60%+?',
        options: [
          'Every Python `dict` (and regular class `__dict__`) allocates a sparse per-instance hash table (~200+ bytes each). Defining `slots=True` stores fields in a compact fixed C-array struct without `__dict__`.',
          'slots=True compresses strings with LZ4 automatically.',
          'Python dicts store values twice on disk.',
          'namedtuple converts all strings into 8-bit integers.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Standard Python objects attach a dynamic `__dict__` hash table per instance (~104–240 bytes overhead before storing keys/values). `@dataclass(slots=True)` removes `__dict__` and packs fixed attribute offsets cleanly.',
          whyOptionsFail: [
            'Verified: eliminating per-instance hash tables via `__slots__` / `slots=True` drastically shrinks per-object RAM.',
            '__slots__ does not compress string payloads.',
            'Dicts live in memory, not disk.',
            'Strings stay strings.',
          ],
          interviewerFollowUp:
            'Why is a Pandas/Polars DataFrame or PyArrow Table *even more* memory-compact than 10M `@dataclass(slots=True)` objects?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Pandas chunksize Type Drift Across Chunks',
        scenarioPrompt:
          'You stream a 10 GB CSV with `pd.read_csv(path, chunksize=100_000)` to convert to Parquet. Chunk 1 infers `zip_code` as `int64`, Chunk 2 sees `"02139"` or `"N/A"` and infers `object`, crashing `pyarrow.Table.from_pandas` on append! How do you prevent chunk schema drift?',
        options: [
          'Explicitly pass `dtype={"zip_code": "string", ...}` (or `pyarrow.csv.open_csv` with explicit `ConvertOptions(column_types=...)`) so every chunk enforces an identical contract.',
          'Lower `chunksize` to `100`.',
          'Set `low_memory=True` in `pd.read_csv`.',
          'Concatenate all chunks with `pd.concat` before writing Parquet.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Inferring types per chunk lets chunks disagree (`int64` vs `float64` when NULLs appear vs `object` strings). Locking an explicit `dtype` schema (or PyArrow schema) eliminates chunk-to-chunk schema mismatch.',
          whyOptionsFail: [
            'Verified: explicit `dtype` / PyArrow schema locks consistent types across every streamed chunk.',
            'Smaller chunks *increase* the odds of a chunk seeing all-numeric or all-null rows and drifting.',
            'low_memory=True actually causes mixed-type inference warnings rather than fixing schemas.',
            'pd.concat loads all 10 GB back into RAM, causing OOM.',
          ],
          interviewerFollowUp:
            'What happens in Pandas if Chunk 1 has no NULLs in `age` (`int64`) and Chunk 2 has one missing `age` (`float64`) without nullable `Int64` or PyArrow backend?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'itertools.groupby Unsorted Trap',
        scenarioPrompt:
          'You stream sorted-by-user log lines (`(user_id, event)`) and use `itertools.groupby(stream, key=lambda r: r["user_id"])` to aggregate per user without loading the whole file. Suddenly one `user_id` appears in two separate groups! Why?',
        options: [
          '`itertools.groupby` only groups **consecutive** equal keys (like Unix `uniq`); if upstream rows for the same `user_id` aren’t strictly contiguous (e.g., two partitions concatenated), `groupby` starts a brand-new group on every key switch.',
          'itertools.groupby randomly shuffles keys for load balancing.',
          'itertools.groupby buffers at most 1,000 rows per key.',
          'lambda keys are cached globally across runs.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'To stay O(1) memory, `itertools.groupby` never builds a global hash map—it only yields a new group whenever `key(item)` changes from the immediately preceding item.',
          whyOptionsFail: [
            'Verified: `itertools.groupby` assumes strictly pre-sorted/contiguous input keys.',
            'It never shuffles.',
            'It has no 1,000-row cap; it keeps reading until the key changes.',
            'Keys are evaluated per element.',
          ],
          interviewerFollowUp:
            'How do you aggregate a 50 GB *unsorted* log file by `user_id` on a 1 GB RAM machine when `dict` won’t fit in memory?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'External Merge Sort / K-Way Spill',
        scenarioPrompt:
          'Follow-up: You must sort or deduplicate a 50 GB log file on a single VM with 2 GB RAM (`sort` / `heapq.merge` problem). What is the classic Python architecture?',
        options: [
          'Split the 50 GB stream into sorted ~250 MB temporary chunk files on disk (releasing RAM each chunk), then open all sorted chunk generators together and stream-merge them with `heapq.merge(*chunk_iters)`.',
          'Read all 50 GB into a Python `list` and call `.sort()` because Timsort works in-place.',
          'Use `collections.Counter` on all raw log lines in RAM.',
          'Increase `sys.setrecursionlimit(10_000_000)`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'External merge sort bounds RAM to `chunk_size` (~250 MB) during run generation, then `heapq.merge` lazily pulls 1 line per sorted run file in `O(K)` RAM + `O(N log K)` time.',
          whyOptionsFail: [
            'Verified: external chunked sort + `heapq.merge` processes 50 GB in <500 MB RAM.',
            'Timsort in-place still requires holding all 50 GB of objects in RAM first.',
            'Counter holds every distinct line in RAM -> OOM.',
            'Recursion limit does not create RAM.',
          ],
          interviewerFollowUp:
            'Why does `heapq.merge` accept a `key=` argument cleanly in modern Python, and what if the number of chunk files `K` exceeds `ulimit -n` open file descriptors?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Tail-Log Rolling Buffer (deque maxlen)',
        scenarioPrompt:
          'A log monitor reads an infinite stream and must keep only the last 500 error lines in memory for anomaly alerts. Why is `collections.deque(maxlen=500)` preferred over `buf.append(x); buf = buf[-500:]`?',
        options: [
          '`deque(maxlen=500)` evicts the oldest element in `O(1)` time and fixed memory without slicing/copying arrays, whereas `buf.pop(0)` or `buf[-500:]` copies elements every append.',
          'deque compresses strings automatically.',
          'Python lists raise OverflowError above 500 elements.',
          'deque writes overflow elements automatically to `/tmp`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`collections.deque(maxlen=N)` is a C-implemented doubly-linked block ring buffer with O(1) `append` and automatic oldest-item eviction, zero slice reallocation.',
          whyOptionsFail: [
            'Verified: bounded ring buffer semantics in O(1) without slice copies.',
            'No compression occurs.',
            'Lists have no 500-item cap.',
            'Evicted items are discarded, not spilled to `/tmp`.',
          ],
          interviewerFollowUp:
            'What happens to time complexity if you try random access `dq[250]` on a 1M-element `deque` vs a `list`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Buffer Flushing & Partial Writes on Crash',
        scenarioPrompt:
          'Your script writes transformed rows to a local staging `.ndjson` file before uploading to GCS, and crashes at row 980,000. On inspection, the last line in the file is cut off mid-JSON (`{"id": 98`). How do you ensure downstream readers never ingest a truncated atomic file?',
        options: [
          'Write to a temporary path (`out.ndjson.part`), call `f.flush(); os.fsync(f.fileno())` inside `with`, and only `os.replace(tmp, final_path)` after complete success (or write atomic `_SUCCESS` / staging-then-rename in GCS).',
          'Write directly to `final_path` and call `print()` after every row.',
          'Pass `buffering=0` to `open(..., "w")` in text mode.',
          'Ignore `JSONDecodeError` silently on read.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Atomic temp-file-then-rename (`os.replace`) guarantees readers only ever observe a complete file or nothing—never half-flushed JSON. (Note: GCS objects are immutable and only appear atomically after upload commit, though multi-part resumable uploads shouldn’t overwrite live paths directly.)',
          whyOptionsFail: [
            'Verified: temp file + atomic `os.replace` prevents partial writes from leaking downstream.',
            'Direct writes expose torn lines if the process dies mid-buffer.',
            'Python rejects unbuffered (`buffering=0`) text-mode files.',
            'Silently ignoring decode errors causes silent data loss.',
          ],
          interviewerFollowUp:
            'In GCS (`gs://`), since `rename` isn’t O(1) atomic across millions of files, what pattern (staging prefix / manifest / BigQuery Load Job) guarantees downstream consumers never read partial batches?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Mutable Default Argument Bug',
        scenarioPrompt:
          'An ETL helper batches records per tenant using `def add_row(row, batch=[]):`. After processing Tenant A, Tenant B’s BigQuery table receives all of Tenant A’s rows too! Why?',
        options: [
          'Default mutable arguments (`batch=[]`) are evaluated **once** at function definition time, not per call—so every invocation without an explicit `batch` mutates the exact same shared list!',
          'Python caches function return values automatically.',
          'Lists in Python are process-global singletons by default.',
          'BigQuery SDK merges lists sharing the same variable name.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Python binds default parameter objects once when `def` runs. Always write `def add_row(row, batch=None): if batch is None: batch = []` to allocate a fresh list per call.',
          whyOptionsFail: [
            'Verified: `batch=[]` is shared across every default call; use `batch=None`.',
            'Python does not memoize unless `@lru_cache` is applied.',
            'Lists created inside the body (`batch = []`) are local per call.',
            'The leak happens inside Python before BigQuery sees the data.',
          ],
          interviewerFollowUp:
            'How does the exact same trap bite `@dataclass` definitions if someone writes `tags: list[str] = []` instead of `field(default_factory=list)`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Late-Binding Closure in Pipeline Loop',
        scenarioPrompt:
          'You dynamically register 5 transformation functions in a loop: `funcs = [lambda x: x + offset for offset in range(5)]`. Calling `funcs[0](10)` returns `14` instead of `10`! Why?',
        options: [
          'Python closures are **late-binding**: `offset` is looked up when the lambda executes (after the loop finishes, when `offset == 4`). Fix via default arg binding `lambda x, offset=offset: x + offset` or `functools.partial`.',
          'range(5) yields 4 first.',
          'List comprehensions reverse execution order.',
          'Lambdas only accept integer constants.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'All 5 lambdas capture the same `offset` loop variable reference, which equals `4` when the loop ends. Binding `offset=offset` captures each iteration’s current value at creation time.',
          whyOptionsFail: [
            'Verified: late-binding closure captures the final loop value (`4`) unless bound eagerly via default arg or `partial`.',
            'range(5) yields 0, 1, 2, 3, 4 in ascending order.',
            'List comprehensions preserve order.',
            'Lambdas accept variables and closures normally.',
          ],
          interviewerFollowUp:
            'Where does this exact late-binding closure bug hit Airflow dynamic DAG task generation loops?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'yield from Recursive Flattening',
        scenarioPrompt:
          'You receive arbitrarily nested JSON event envelopes (`{"batch": [{"batch": [...]}, {"id": 1}]}`) and must stream leaf records lazily with minimal overhead. How do you write the recursive generator cleanly?',
        options: [
          'Use `yield from flatten(child)` inside the recursive generator so sub-generators delegate cleanly without building intermediate lists.',
          'Use `return flatten(child)` inside the generator.',
          'Append to a global list inside recursion and return the full list.',
          'Use `json.dumps` + regex replacement.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`yield from sub_gen()` delegates iteration directly from inner generators to the outer caller in O(depth) stack space without allocating intermediate lists at every recursion level.',
          whyOptionsFail: [
            'Verified: `yield from` composes recursive generators lazily in O(depth) memory.',
            'A bare `return value` inside a generator raises `StopIteration` and skips yielding sub-items!',
            'Global list builds O(N) RAM and violates laziness.',
            'Regex on nested JSON breaks easily on escaped quotes/braces.',
          ],
          interviewerFollowUp:
            'What happens if malicious/corrupted JSON nests 2,000 levels deep, and how do you protect your generator from `RecursionError`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Context Manager Cleanup on Streaming Error',
        scenarioPrompt:
          'A generator opens a database cursor and streams rows, but an upstream consumer raises `ValueError` after reading 100 rows. Why might the DB connection leak until GC unless `try ... finally: cursor.close()` (or `with`) wraps the `yield` loop?',
        options: [
          'When a caller stops iterating or errors externally, Python raises `GeneratorExit` on the generator when garbage-collected—which might be delayed or skipped in reference cycles; a `with` / `try...finally` block guarantees deterministic teardown.',
          'Database cursors ignore `with` statements inside generators.',
          'Python never runs `finally` inside a generator.',
          'Generators automatically commit transactions on `ValueError`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Wrapping resource acquisition inside `with` or `try...finally` inside the generator (and optionally calling `contextlib.closing(gen)` at the consumer) guarantees cleanup runs immediately when the generator exits or throws `GeneratorExit`.',
          whyOptionsFail: [
            'Verified: deterministic cleanup via `with`/`try...finally` (plus `closing()`) prevents cursor leaks.',
            '`with` works cleanly inside generators.',
            '`finally` *does* execute on `gen.close()` / `GeneratorExit` / completion.',
            'Generators do not auto-commit DB transactions.',
          ],
          interviewerFollowUp:
            'What does `contextlib.ExitStack` let you do when opening a *dynamic* number of partition output files inside a Python splitter?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'PyArrow Streaming Parquet Reader',
        scenarioPrompt:
          'You need to scan a 12 GB multi-row-group Parquet file in Python and extract only 2 columns where `status == "FAILED"` without exceeding 512 MB RAM. Which pattern achieves this?',
        options: [
          '`pq.ParquetFile(path).iter_batches(batch_size=65_536, columns=["id", "status"])` (or `pyarrow.dataset.dataset(path).to_batches(columns=..., filter=pc.field("status") == "FAILED")`).',
          '`pd.read_parquet(path)` and then `df[["id", "status"]]`.',
          '`json.load(open(path))`',
          '`pq.read_table(path).to_pandas()`',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'PyArrow `ParquetFile.iter_batches` / `dataset.to_batches` pushes down column projection (reading only 2 columns instead of all) and predicate filtering per row-group batch in bounded RAM.',
          whyOptionsFail: [
            'Verified: PyArrow column projection + row-group batch iteration keeps peak RAM tiny.',
            'Unfiltered `pd.read_parquet(path)` reads every column and materializes the full 12 GB table in RAM.',
            'Parquet is binary columnar format, not JSON.',
            'read_table() loads the entire file before converting to pandas.',
          ],
          interviewerFollowUp:
            'If a Parquet file was mistakenly written as **one single giant row group** of 12 GB, how does `iter_batches` behave on memory?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'String Concatenation O(N^2) vs join()',
        scenarioPrompt:
          'A Python serializer builds a 50 MB CSV payload in a tight loop using `out += f"{a},{b},{c}\n"`. CPU spikes for 40 seconds. Why does `"".join(lines)` (or `csv.writer` streaming to file) run ~50x faster?',
        options: [
          'Python `str` is immutable: repeated `+=` in loops (especially across slices/references) risks quadratic copying/reallocation, whereas `csv.writer(f)` streams directly to buffered C file I/O in O(N) without building one giant string.',
          '+= runs Python’s GIL twice per character.',
          'join() executes on GPU cores.',
          'csv.writer skips encoding UTF-8.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Streaming rows via `csv.writer(file_handle)` or `"\n".join(batch)` avoids repeated immutable string reallocations and cuts peak memory completely when writing straight to disk/buffer.',
          whyOptionsFail: [
            'Verified: streaming `csv.writer` or `"".join` runs in linear O(N) time and avoids giant string copies.',
            'The GIL is per bytecode slice, not per character in `+=`.',
            'Runs purely on CPU.',
            'csv.writer writes using the file handle’s UTF-8 encoding.',
          ],
          interviewerFollowUp:
            'Why should you pass `newline=""` to `open(path, "w", newline="")` when using Python’s standard `csv.writer`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Line-by-Line NDJSON vs Monolithic JSON Array',
        scenarioPrompt:
          'Upstream sends a 6 GB file formatted as one giant JSON array `[{...}, {...}, ...]` instead of NDJSON (`{...}\n{...}`). Standard `json.load(f)` OOMs immediately. Which library parses giant single-array JSON streams in O(1) RAM?',
        options: [
          '`ijson` (`ijson.items(f, "item")`)—an incremental SAX/YAGL-style streaming JSON parser that yields one object at a time.',
          '`ujson.load(f)`',
          '`ast.literal_eval(f.read())`',
          '`pickle.load(f)`',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`json.load` and `ujson.load` both build the entire Python AST list/dict tree in RAM before returning. `ijson` parses tokens incrementally from the byte stream and yields each array element lazily.',
          whyOptionsFail: [
            'Verified: `ijson.items(f, "item")` streams huge JSON arrays in constant memory.',
            'ujson is faster in C, but still materializes the full 6 GB tree in RAM -> OOM.',
            'ast.literal_eval loads everything in RAM and fails on JSON `true`/`null`.',
            'pickle is Python binary serialization, not JSON.',
          ],
          interviewerFollowUp:
            'Why should you recommend upstream teams emit **NDJSON** (or Parquet/Avro) instead of monolithic `[...]` JSON arrays for streaming pipelines?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Byte Offset vs Character Offset Seeking',
        scenarioPrompt:
          'A checkpointed log reader stores `offset = f.tell()` after every 10,000 lines, and later resumes with `f.seek(offset)`. Why does opening the file in `"rb"` mode and decoding explicitly beat `"r"` text mode for resuming mid-file?',
        options: [
          'In Python text mode (`"r"`), multi-byte UTF-8 decoding and universal newline translation can make arbitrary arithmetic on `seek()` offsets unsafe (`io.UnsupportedOperation: can\'t do nonzero cur-relative seeks`), whereas `"rb"` byte offsets are exact.',
          'Text mode does not allow `readline()`.',
          'Binary mode automatically decrypts KMS files.',
          'seek() in text mode resets the file to empty.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Byte offsets in binary mode (`"rb"`) correspond 1:1 with exact physical file positions (`f.seek(byte_pos)` works reliably, handles arbitrary seeks/ranges, and lets you decode each complete line safely with `errors="replace"`).',
          whyOptionsFail: [
            'Verified: `"rb"` byte-offset seeking avoids text-mode buffer/encoding state pitfalls.',
            'readline() works in text mode.',
            'Binary mode reads raw bytes without KMS decryption.',
            'seek() moves the file cursor, never truncates.',
          ],
          interviewerFollowUp:
            'If a UTF-8 log line contains one corrupted non-UTF-8 byte from a legacy POS terminal, how do you prevent `UnicodeDecodeError` from crashing the whole batch?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Hash-Partitioned Spill to Avoid OOM',
        scenarioPrompt:
          'You need to deduplicate 100M string `event_id`s in pure Python on a machine with 512 MB RAM (where a single 100M-string `set()` requires ~8 GB). How do you stay under 100 MB RAM without an external database?',
        options: [
          'Hash-partition the stream into `K = 128` bucket files (`bucket = crc32(event_id) % 128`) on disk, then deduplicate each bucket file independently in RAM (~780k IDs ≈ 50 MB RAM each) and concatenate!',
          'Store MD5 strings inside a Python `list` instead of a `set`.',
          'Use `frozenset` because it uses 100x less RAM than `set`.',
          'Sort only the first 100,000 rows.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Hash partitioning guarantees identical `event_id`s always land in the same bucket file, dividing RAM requirement cleanly by `K` (`8 GB / 128 ≈ 62 MB` per bucket).',
          whyOptionsFail: [
            'Verified: hash-bucket partitioning reduces O(N) memory to O(N/K) deterministically.',
            'A list of 100M hashes still takes gigabytes and O(N) lookup per row becomes O(N^2)!',
            'frozenset has nearly identical hash table memory size to set.',
            'Drops 99.9% of the dataset.',
          ],
          interviewerFollowUp:
            'How does this exact "partition by hash -> process bucket in RAM" trick mirror Spark/BigQuery shuffle?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'MemoryView Zero-Copy Slicing',
        scenarioPrompt:
          'A binary telemetry decoder slices fixed 64-byte frames out of a 500 MB `bytes` buffer (`chunk = buf[i:i+64]`) 8 million times. Latency is high due to millions of mini-allocations. How do you avoid copying slices?',
        options: [
          'Wrap `buf` in `mv = memoryview(buf)` so `mv[i:i+64]` creates a zero-copy view into the existing buffer without allocating new byte objects.',
          'Convert `buf` to `str` using `repr(buf)`.',
          'Use `copy.deepcopy(buf[i:i+64])`.',
          'Split `buf` with `buf.split(b"\\n")`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Slicing `bytes` copies data into a fresh heap object on every slice; `memoryview` exposes Python’s buffer protocol for O(1) zero-copy slicing.',
          whyOptionsFail: [
            'Verified: `memoryview` slices without copying underlying bytes.',
            'repr() allocates an even larger escaped ASCII string.',
            'deepcopy doubles allocation cost.',
            'split() allocates millions of byte copies and breaks on binary `0x0A` bytes inside floats/ints.',
          ],
          interviewerFollowUp:
            'Which standard Python module parses packed C structs (`struct.unpack_from`) directly out of a `memoryview` without extra copies?',
        },
      },
    ],
  }),
  buildMcqSet({
    id: 'mcq-python-02',
    setNumber: 6,
    trackId: 'python',
    trackSetIndex: 2,
    title: 'Schema Drift, Malformed JSON Quarantine & Type Contracts',
    focusSummary: 'Dead-letter quarantine routing, Pydantic/dataclass validation, decimal currency precision, and backward-compatible schema evolution.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains how production Python ingestion pipelines handle messy, evolving real-world JSON without crashing or corrupting downstream tables.',
        explanation:
          'Real-world upstream services constantly ship unannounced schema changes: a string `"12.50"` instead of float `12.5`, missing optional keys, extra unexpected fields, or corrupted UTF-8. An interview-grade ingestion script never blindly drops bad rows and never lets 1 bad record abort a 10M-row batch—it validates explicitly and routes failures to a Quarantine / Dead-Letter Queue (DLQ).',
        keyTerms: [
          {
            term: 'Quarantine / Dead-Letter Queue (DLQ)',
            definition: 'A separate side-channel sink (table or GCS bucket) capturing invalid records along with the raw payload, error reason, and timestamp so the main pipeline keeps moving and bad data can be replayed.',
          },
          {
            term: 'Schema Drift',
            definition: 'Unexpected changes in upstream payload structure—such as renamed keys, newly added columns, or numeric fields arriving as strings.',
          },
          {
            term: 'Pydantic / Type Contract',
            definition: 'Declarative schema validation in Python that coerces safe types, rejects corrupt types with structured field-level error messages, and blocks silent nulls.',
          },
          {
            term: 'ISO-8601 Timezone Awareness',
            definition: 'Storing datetimes with explicit timezone offsets (e.g. `Z` or `+05:30`) rather than naive Python `datetime` objects so DST/region bugs cannot creep in.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows one valid and one malformed record flowing through a quarantine-aware validator.',
        title: 'Routing Schema-Violating Events to Quarantine While Advancing Clean Rows',
        input: 'Row 1: {"event_id":"e1","amt":"49.99","ts":"2026-03-01T10:00:00Z"} | Row 2: {"event_id":"e2","amt":"FREE","ts":"bad-date"}',
        transformation:
          'Row 1 parses `Decimal("49.99")` + UTC `datetime` -> passes contract -> buffered for `silver.orders`. Row 2 fails `InvalidOperation` / `ValueError` -> caught per-record -> written to `quarantine.orders_dlq` with `(raw_json, error_msg, ingested_at)`.',
        output: 'Clean sink receives Row 1; DLQ captures Row 2 for alerting & replay; pipeline exits 0.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Lists concrete validation patterns so your Python ETL enforces strict data contracts.',
        steps: [
          {
            stepTitle: 'Step 1: Catch Narrow Exceptions Per Record (Never Bare Except)',
            detail: 'Wrap record parsing in `try ... except (json.JSONDecodeError, ValidationError, KeyError, ValueError) as exc:` so system errors (`MemoryError`, `KeyboardInterrupt`) still surface while bad payloads go to DLQ.',
          },
          {
            stepTitle: 'Step 2: Set a Poison-Pill Circuit Breaker Threshold',
            detail: 'If 100% of rows fail validation (e.g., upstream deployed a breaking rename of `user_id` -> `account_id`), fail the job loud once DLQ error rate exceeds e.g. >5%!',
          },
          {
            stepTitle: 'Step 3: Use Decimal for Money and Timezone-Aware UTC Datetimes',
            detail: 'Parse currency strings via `Decimal(str(val))` (not `float`), and normalize timestamps via `datetime.fromisoformat(...).astimezone(timezone.utc)`.',
          },
          {
            stepTitle: 'Step 4: Preserve Unknown Extra Fields in an overflow/extras JSON Column',
            detail: 'Use `extra="ignore"` or capture unknown keys in `extra_attributes` so additive upstream fields never break downstream ingestion.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Gives you the interview checklist for designing resilient Python data-validation layers.',
        clarifyingChecks: [
          'Should unknown additive columns be dropped, captured in a JSON overflow column, or fail validation?',
          'What DLQ error rate threshold should trigger a P1 halt vs keep streaming?',
          'Are floats representing measurements or exact financial currency (`Decimal`)?',
        ],
        baselineToOptimal:
          'Baseline uses `try: ... except Exception: pass` (silent data loss!) or lets one bad row crash the job. Optimal enforces typed Pydantic/schema validation, routes failures with context to DLQ, preserves unknown fields safely, and enforces a % error circuit breaker.',
        commonTraps: [
          'Using `json.loads` directly on NaN/Infinity tokens in non-standard JSON (Python accepts `NaN` by default unless `parse_constant` rejects it, which later breaks BigQuery JSON!).',
          'Converting float `19.99` to `Decimal(19.99)` instead of `Decimal("19.99")` (retaining binary float inaccuracy!).',
          'Comparing naive `datetime.utcnow()` with timezone-aware `datetime.now(timezone.utc)`.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Decimal From Float Precision Bug',
        scenarioPrompt:
          'Your ingestion script parses JSON currency safely into `Decimal`, yet `Decimal(payload["amount"])` produces `Decimal("19.989999999999998436805981327779591083526611328125")` in BigQuery! Why?',
        options: [
          'Because `payload["amount"]` was already parsed by `json.loads` as a binary IEEE 754 `float` before `Decimal(...)` saw it! Pass `parse_float=Decimal` directly to `json.loads(line, parse_float=Decimal)` (or serialize amounts as strings).',
          'Because Python’s `Decimal` defaults to binary rounding.',
          'Because JSON strings drop precision.',
          'Because `Decimal` converts floats to 16-bit precision.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Calling `Decimal(19.99)` passes an already-imprecise binary `float`. Passing `parse_float=Decimal` into `json.loads` constructs exact `Decimal("19.99")` directly from the JSON text token.',
          whyOptionsFail: [
            'Verified: `json.loads(..., parse_float=Decimal)` parses raw decimal digits before binary float conversion occurs.',
            'Decimal uses exact base-10 arithmetic when constructed from string/int.',
            'Strings preserve exact decimal digits.',
            'Decimal preserves full IEEE float expansion if passed a float object.',
          ],
          interviewerFollowUp:
            'When serializing `Decimal` back out via `json.dumps`, why does standard `json.dumps` raise `TypeError` and what custom encoder or string contract do you use?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Poison-Pill Circuit Breaker Threshold',
        scenarioPrompt:
          'You added a DLQ try/except block per row so bad records never crash the nightly job. Yesterday, upstream renamed `customer_id` to `account_id` across 100% of 5M rows; your job succeeded with Exit 0, loaded **0 rows**, and nobody noticed until execs opened empty dashboards! What guardrail was missing?',
        options: [
          'A **circuit breaker / error-rate threshold** (e.g. abort & page P1 if DLQ rate > 5% after the first 1,000 rows, or if `valid_count == 0`).',
          'Removing the DLQ completely so even 1 typo stops 5M rows.',
          'Using `except BaseException: pass`.',
          'Adding `time.sleep(1)` between rows.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'DLQs are meant for isolated malformed records (<1%), not systemic upstream schema breaks! Adding a ratio/threshold circuit breaker catches systemic breaks immediately while tolerating occasional poison pills.',
          whyOptionsFail: [
            'Verified: DLQ + failure-ratio circuit breaker prevents silent zero-row "green" failures.',
            'Zero-tolerance for 1 typo causes brittle operational paging on noisy third-party feeds.',
            'Catching BaseException silently hides everything including KeyboardInterrupt.',
            'Sleeping does not detect broken schemas.',
          ],
          interviewerFollowUp:
            'If a pipeline legitimately receives an empty file (`0` total rows) on a holiday vs `5M` rejected rows, how should your circuit breaker treat `total == 0`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Python json.loads NaN Trap',
        scenarioPrompt:
          'A Python microservice uses `json.loads()` on third-party sensor JSON containing `"temp": NaN` and re-emits it with `json.dumps()`. BigQuery / Postgres JSONB immediately rejects the batch as invalid RFC 8259 JSON! Why?',
        options: [
          'Python’s `json` module accepts non-standard `NaN`/`Infinity` by default! Pass `parse_constant=reject_nan` to `json.loads` AND `allow_nan=False` to `json.dumps` so non-RFC values route to DLQ or sanitize to `None`/`null`.',
          'BigQuery requires `NaN` to be capitalized `NAN`.',
          'json.dumps omits keys whose value is `NaN`.',
          'Python converts `NaN` to `0.0` during `json.loads`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'RFC 8259 JSON forbids `NaN`, `Infinity`, and `-Infinity`, yet Python’s `json` allows them by default (`allow_nan=True`). Enforcing `allow_nan=False` and `parse_constant` catches them early before warehouse ingestion fails.',
          whyOptionsFail: [
            'Verified: strict RFC compliance (`allow_nan=False` + `parse_constant`) prevents invalid JSON tokens reaching BigQuery.',
            'BigQuery JSON strictly rejects NaN in any casing.',
            'json.dumps emits literal `NaN` unless `allow_nan=False`.',
            'json.loads produces `float("nan")`, not `0.0`.',
          ],
          interviewerFollowUp:
            'How does Pandas `to_json(orient="records")` handle `NaN` by default compared to `json.dumps`?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Safe Nested Dict Extraction',
        scenarioPrompt:
          'Your parser extracts `country` via `record.get("geo", {}).get("country")`. It crashes anyway with `AttributeError: \'NoneType\' object has no attribute \'get\'`. How did that happen?',
        options: [
          'The JSON contained `"geo": null` (key exists with value `None`), so `.get("geo", {})` returned `None` instead of the default `{}`! Write `(record.get("geo") or {}).get("country")`.',
          '`dict.get()` cannot be chained twice in Python.',
          '`country` was an integer.',
          'The default `{}` is immutable.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`d.get(k, default)` ONLY returns `default` when `k` is missing from `d`—when JSON explicitly has `"geo": null`, `d.get("geo", {})` returns `None`. Using `(record.get("geo") or {}).get("country")` guards both missing and explicit `null`.',
          whyOptionsFail: [
            'Verified: explicit `"geo": null` bypasses `.get("geo", {})` default.',
            'Chaining .get() is valid whenever the intermediate value is a dict.',
            'AttributeError happened on `.get` of `geo`, before reading `country`.',
            'Default `{}` is a normal mutable dict.',
          ],
          interviewerFollowUp:
            'What happens if `"geo"` is accidentally a list `[]` or string `"US"` instead of `null` or `dict`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Naive vs Aware Datetime Crash',
        scenarioPrompt:
          'Your validation compares an incoming ISO timestamp `datetime.fromisoformat(ts)` against `datetime.now(timezone.utc)` to reject events > 1 year in the future. On payloads without a `Z` suffix (`"2026-03-01T12:00:00"`), Python throws `TypeError: can\'t compare offset-naive and offset-aware datetimes`. What fixes this cleanly?',
        options: [
          'Check `if dt.tzinfo is None: dt = dt.replace(tzinfo=timezone.utc)` (assuming agreed UTC contract, or quarantine missing-tz rows) and convert aware timestamps via `.astimezone(timezone.utc)`.',
          'Switch `datetime.now(timezone.utc)` to `datetime.utcnow()`.',
          'Convert both datetimes to strings and compare alphabetically.',
          'Catch `TypeError` and pass the row anyway.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Enforcing timezone awareness (`tzinfo` check + normalize to `timezone.utc`) makes all timestamp comparisons consistent and avoids subtle local-DST bugs (`datetime.utcnow()` is deprecated in Python 3.12+ because it returns a naive object!).',
          whyOptionsFail: [
            'Verified: explicitly normalize naive vs aware timestamps to UTC aware objects.',
            '`datetime.utcnow()` is deprecated and hides timezone bugs when payloads arrive with `+05:30` offsets.',
            'Lexicographical comparison breaks across different timezone offsets (`10:00+05:30` vs `06:00Z`)!',
            'Bypassing future-date validation corrupts analytics.',
          ],
          interviewerFollowUp:
            'In Python < 3.11, why did `datetime.fromisoformat("2026-03-01T12:00:00Z")` fail on trailing `"Z"`, and how did Python 3.11 fix it?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Boolean String Coercion Trap',
        scenarioPrompt:
          'A developer casts CSV `"false"` to boolean using `bool(row["is_active"])`, turning every single `"false"` row into `True`! Why, and how do you parse CSV booleans safely?',
        options: [
          'In Python, ANY non-empty string (`bool("false")`, `bool("0")`) evaluates to `True`! Explicitly map `{"true", "1", "yes"}` / `{"false", "0", "no"}` after `.strip().lower()`, and quarantine unknown values.',
          '`bool()` only works on uppercase `"FALSE"`.',
          'CSV readers convert `"false"` to `None`.',
          'Use `not not row["is_active"]`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`bool("false")` checks string truthiness (non-empty = True), not English semantics! Explicit allowlist mapping catches `"true"`/`"false"`/`"1"`/`"0"` cleanly and rejects unexpected tokens like `"maybe"`.',
          whyOptionsFail: [
            'Verified: non-empty strings are always truthy in Python; explicit allowlist mapping is required.',
            '`bool("FALSE")` is also `True`.',
            'csv.reader emits raw strings.',
            '`not not "false"` is still `True`.',
          ],
          interviewerFollowUp:
            'How does Pydantic v2 coerce `"false"` vs `"invalid"` on a `bool` field?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Pydantic Extra Fields & Evolution',
        scenarioPrompt:
          'Upstream analytics adds two harmless new tracking fields (`sdk_build`, `ab_bucket`) to JSON payloads without telling Data Engineering. Your Pydantic model had `model_config = ConfigDict(extra="forbid")`, halting the entire pipeline. Which Pydantic configuration handles additive fields gracefully while protecting known fields?',
        options: [
          'Use `extra="ignore"` (or `extra="allow"` + capture `model_extra` into a JSON `extra_attributes` column) so known fields stay strictly validated while additive keys don’t break ingestion.',
          'Turn off Pydantic completely and accept raw dicts.',
          'Hardcode `sdk_build` only and hope they never add another.',
          'Catch `ValidationError` and drop the whole record.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Additive schema evolution should be non-breaking ("tolerant reader" pattern). Capturing `model_extra` into an `extra_attributes` JSON column (or `extra="ignore"`) keeps pipelines green while preserving newly shipped telemetry.',
          whyOptionsFail: [
            'Verified: tolerant-reader config (`extra="ignore"` / `extra="allow"` + overflow JSON) handles additive drift safely.',
            'Disabling validation lets corrupt core types slip into warehouse tables.',
            'Breaks again on the next upstream deployment.',
            'Dropping valid events over harmless extra keys causes unnecessary data loss.',
          ],
          interviewerFollowUp:
            'When *should* you use `extra="forbid"` instead of `extra="ignore"`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Schema Registry Compatibility Modes',
        scenarioPrompt:
          'You manage Avro/Protobuf schemas in Confluent/GCP Pub/Sub Schema Registry for Kafka/PubSub topics feeding BigQuery. Which compatibility setting guarantees old consumers/BigQuery tables won’t break when producers deploy a new field?',
        options: [
          '**BACKWARD** (or **FULL**) compatibility with a **default value** on every newly added field (and never renaming/changing types of existing fields).',
          '**NONE** compatibility.',
          'Adding a required field with no default under BACKWARD.',
          'Renaming `user_id` to `uid` in v2.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BACKWARD compatibility ensures a new schema version can read old data (and adding optional fields with defaults preserves both backward and forward compatibility under FULL). Required fields without defaults or renames break compatibility immediately.',
          whyOptionsFail: [
            'Verified: BACKWARD/FULL compatibility + optional defaults enables zero-downtime producer/consumer upgrades.',
            'NONE allows arbitrary breaking changes in prod.',
            'Required fields without defaults violate BACKWARD compatibility on old messages.',
            'Field renames break existing consumers unless aliased cleanly.',
          ],
          interviewerFollowUp:
            'In Kafka/PubSub rollouts, why do teams upgrade **consumers first** under BACKWARD compatibility, vs **producers first** under FORWARD compatibility?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Quarantine Schema Design',
        scenarioPrompt:
          'When writing rejected records to a BigQuery quarantine table (`dlq_events`), why should you store `raw_payload STRING` (or `BYTES`) alongside `error_reason` rather than trying to write into the broken typed columns?',
        options: [
          'Because the record already failed typed schema parsing (e.g., an unparseable string in an INT64 field or corrupt JSON), so storing the exact raw string/bytes guarantees the DLQ insert itself never fails and preserves the original bytes for replay!',
          'Because BigQuery STRING columns are free.',
          'Because DLQ tables cannot have `TIMESTAMP` columns.',
          'Because BigQuery drops rows with > 3 columns in DLQs.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'A DLQ write must **never fail** due to the same bad data! Storing raw unparsed payload + failure metadata (`source_file`, `error_stage`, `error_msg`, `ingested_at`) ensures 100% capture and faithful replay after bugfixes.',
          whyOptionsFail: [
            'Verified: DLQ rows store raw payload + diagnostic metadata so the DLQ sink itself is schema-crash-proof.',
            'STRING columns bill storage normally.',
            'DLQs typically include `ingested_at TIMESTAMP`.',
            'BigQuery tables support up to 10,000 columns.',
          ],
          interviewerFollowUp:
            'If `raw_payload` contains sensitive PII (like an unmasked credit card or email), how do you prevent the DLQ table from becoming an unredacted PII leak?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Dict KeyError vs Explicit Required Check',
        scenarioPrompt:
          'A nested JSON validator uses `event.get("user_id")` for a required primary key. When a producer sends `{}` without `user_id`, `user_id` silently becomes `None` and inserts `NULL` primary keys downstream! How do you enforce required keys cleanly?',
        options: [
          'Validate explicitly (`uid = event.get("user_id"); if not uid: route_to_dlq(...)`) or use a Pydantic required field (`user_id: str = Field(min_length=1)`), rejecting both missing keys and `None`/`""`.',
          'Use `event.get("user_id", "")` so primary keys are never `None`.',
          'Use `defaultdict(str)` around `event`.',
          'Sort keys alphabetically before `.get()`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Silent `.get()` defaults mask missing required identifiers (or collapse missing keys onto `""`, causing catastrophic key collisions!). Required fields must fail fast into quarantine if missing, `None`, or empty.',
          whyOptionsFail: [
            'Verified: explicit required-field validation rejects missing/`None`/`""` keys into DLQ.',
            'Replacing missing keys with `""` groups every broken event under one fake primary key `""`!',
            'defaultdict(str) has the same `""` collision bug.',
            'Key order has no effect.',
          ],
          interviewerFollowUp:
            'What if `user_id = 0` is a valid integer ID in a legacy system—why would `if not uid:` wrongly reject `0`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'UTF-8 BOM & Encoding Corruption',
        scenarioPrompt:
          'A finance CSV exported from Windows Excel fails your header check `cols[0] == "account_id"` even though `"account_id"` looks identical when printed! Inspecting `repr(cols[0])` shows `\'\\ufeffaccount_id\'`. What is the clean fix?',
        options: [
          'Open the CSV with `encoding="utf-8-sig"` so Python strips the UTF-8 Byte Order Mark (`\\ufeff`) automatically.',
          'Open in `"ascii"` mode.',
          'Use `cols[0].replace(" ", "")`.',
          'Re-encode to Latin-1 (`iso-8859-1`).',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Excel and Windows tools prepend a 3-byte UTF-8 BOM (`0xEF 0xBB 0xBF` = `\\ufeff`). Opening with `encoding="utf-8-sig"` strips the BOM cleanly if present while reading normal UTF-8 files untouched.',
          whyOptionsFail: [
            'Verified: `utf-8-sig` strips the invisible BOM character cleanly.',
            'ASCII mode crashes with `UnicodeDecodeError` on BOM bytes.',
            '`\\ufeff` is not an ASCII space.',
            'Latin-1 turns UTF-8 BOM into 3 garbled characters `ï»¿`.',
          ],
          interviewerFollowUp:
            'What happens if a client drops a `Latin-1` / `Windows-1252` encoded CSV containing `€` or `é` into a pipeline expecting `utf-8-sig`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Duck-Typed List vs String Iteration Bug',
        scenarioPrompt:
          'A config helper expects `tags: list[str]`, and runs `for t in tags: ...`. Someone passes `"prod"` (a single `str`) instead of `["prod"]`, and the pipeline silently creates 4 tags `["p", "r", "o", "d"]`! How do you guard against accidental string iteration?',
        options: [
          'Check `if isinstance(tags, str): tags = [tags]` (or reject `str` explicitly via Pydantic `Strict` / `isinstance(tags, (list, tuple))` before iterating).',
          'Use `len(tags) > 0` before looping.',
          'Iterate with `enumerate(tags)`.',
          'Cast with `list(tags)`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In Python, `str` is an `Iterable[str]`, so iterating or calling `list("prod")` splits it into single-character strings `["p","r","o","d"]`. Checking `isinstance(x, str)` explicitly prevents this classic silent bug.',
          whyOptionsFail: [
            'Verified: explicit `isinstance(tags, str)` guard stops character-by-character splitting.',
            '`len("prod")` is 4 > 0, so it still loops over characters.',
            'enumerate("prod") still yields characters.',
            '`list("prod")` explicitly produces `["p", "r", "o", "d"]`!',
          ],
          interviewerFollowUp:
            'Why is checking `isinstance(x, collections.abc.Sequence) and not isinstance(x, (str, bytes))` the safest generic Python guard?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Pydantic Strict vs Coercion Pitfall',
        scenarioPrompt:
          'In Pydantic v2, an integer `port: int` receives `"8080"` and parses cleanly, whereas `is_fraud: bool` receives `1` or `"true"`. When a strict telemetry table *must* detect upstream type drift (string `"8080"` sent instead of JSON number `8080`), what parameter stops silent coercion?',
        options: [
          '`ConfigDict(strict=True)` (or `Annotated[int, Strict()]`), which rejects `"8080"` for `int` fields so type-drift alerts fire.',
          '`frozen=True`',
          '`arbitrary_types_allowed=True`',
          '`validate_default=False`',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'By default Pydantic is "lax" and coerces `"8080"` -> `8080`. Enabling `strict=True` enforces exact JSON wire types so upstream producer bugs surface immediately.',
          whyOptionsFail: [
            'Verified: `strict=True` disables implicit string-to-int/bool coercion.',
            'frozen=True makes instances immutable after creation.',
            'arbitrary_types_allowed permits custom non-Pydantic classes.',
            'validate_default controls whether default values are checked.',
          ],
          interviewerFollowUp:
            'In practice, why might you use `strict=False` on CSV pipelines (where every column starts as a string) vs `strict=True` on Protobuf/JSON API contracts?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Idempotent Deterministic Row Hashing',
        scenarioPrompt:
          'You generate a deterministic `row_hash` fingerprint in Python across fields `(user_id, event_ts, amount)` for deduplication. Why is Python’s built-in `hash((user_id, event_ts, amount))` broken across worker restarts?',
        options: [
          'Python’s `hash()` uses randomized **HASHSEED (`PYTHONHASHSEED`)** per process start for HashDoS protection! Use cryptographic `hashlib.sha256` / `blake2b` over a canonical delimiter/JSON serialization.',
          'Python `hash()` only works on integers.',
          'hash() changes based on CPU temperature.',
          'Tuples cannot be hashed in Python.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Since Python 3.3, `hash("abc")` changes on every new process/container restart due to randomized `PYTHONHASHSEED`. Deterministic cross-run dedup keys require `hashlib.sha256` or `xxhash` over canonical serialized fields.',
          whyOptionsFail: [
            'Verified: built-in `hash()` is randomized per process; use `hashlib.sha256` or `blake2b`.',
            'hash() works on strings and immutable tuples, just non-deterministically across processes.',
            'Randomized via OS entropy seed on interpreter startup.',
            'Tuples of hashables are hashable.',
          ],
          interviewerFollowUp:
            'When building a `sha256` key from two strings `("ab", "c")` vs `("a", "bc")`, why is `f"{a}{b}"` buggy and why should you serialize `json.dumps([a, b])` or length-prefix fields?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Hash Collision Delimiter Injection',
        scenarioPrompt:
          'Follow-up: You compute `sha256(f"{tenant}:{user}".encode())`. Why can `tenant="a:b", user="c"` collide with `tenant="a", user="b:c"`?',
        options: [
          'Concatenating with a delimiter that can appear inside values causes boundary ambiguity! Serialize with `json.dumps([tenant, user], separators=(",", ":"))` (or length-prefixed framing) so boundaries are unambiguous.',
          'SHA-256 strips colons automatically.',
          'f-strings reorder arguments.',
          'UTF-8 encodes `:` identically to whitespace.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Unescaped delimiters like `:` or `|` let two distinct tuples produce identical byte streams. Canonical JSON arrays `json.dumps([...])` escape embedded quotes/delimiters cleanly.',
          whyOptionsFail: [
            'Verified: delimiter-free canonical serialization (`json.dumps([...])`) prevents boundary collisions.',
            'SHA-256 hashes raw bytes as given.',
            'f-strings preserve order.',
            'Colons encode to 0x3A uniquely.',
          ],
          interviewerFollowUp:
            'When hashing a Python `dict` for payload fingerprinting, why must you pass `sort_keys=True` to `json.dumps`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Enum Validation & Unknown Categories',
        scenarioPrompt:
          'An upstream payments gateway introduces a new status `"PARTIALLY_REFUNDED"`. Your Python `PaymentStatus(Enum)` raises `ValueError` and drops all new transactions into DLQ! How should resilient analytics pipelines model evolving categorical enums?',
        options: [
          'Either map unknown enum strings to an explicit `"UNKNOWN"` bucket while preserving `raw_status` + emitting a metric/warning, or validate against a flexible `str` with non-empty check rather than hard-failing valid revenue events.',
          'Convert the Enum into an integer.',
          'Drop `"PARTIALLY_REFUNDED"` records silently with `pass`.',
          'Restart the producer service.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'For critical business facts (payments), losing revenue records over a harmless new status string is worse than recording `status_raw = "PARTIALLY_REFUNDED"` + `status_category = "OTHER"` while firing an observability alert to update downstream dims.',
          whyOptionsFail: [
            'Verified: preserving `raw_status` + alerting avoids dropping valid financial events on new categories.',
            'Unknown strings still fail enum lookup.',
            'Silently dropping payments corrupts revenue ledger.',
            'Producers intentionally ship new statuses; data pipelines must adapt cleanly.',
          ],
          interviewerFollowUp:
            'When *should* an unrecognized enum value strictly quarantine rather than fall back to `"OTHER"` (e.g., currency codes or PII consent flags)?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'CSV Dialect & Quoted Newlines',
        scenarioPrompt:
          'A junior engineer splits CSV rows using `for line in f: cols = line.split(",")`. It breaks whenever `address` contains `"123 Main St, Apt 4"` or an embedded newline! What is the proper Python standard-library fix?',
        options: [
          'Use `csv.DictReader(f)` (or `csv.reader(f)`)—it properly respects RFC 4180 quotes, escaped quotes, and embedded newlines inside quoted cells.',
          'Use `line.split(",", maxsplit=5)`.',
          'Replace all commas with spaces before splitting.',
          'Use `re.split(r",", line)`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Manual `.split(",")` fails on quoted commas and multi-line fields. `csv.reader`/`csv.DictReader` implements full RFC 4180 state-machine parsing across multi-line quoted strings.',
          whyOptionsFail: [
            'Verified: `csv.reader`/`DictReader` handles quotes, commas inside quotes, and quoted newlines.',
            'maxsplit still splits on commas inside the first quoted address.',
            'Destroys commas inside actual text values.',
            'Naive regex split still breaks on quoted commas.',
          ],
          interviewerFollowUp:
            'What happens in `csv.reader` if a single malicious/broken CSV field exceeds Python’s default 128 KB `csv.field_size_limit()`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Deep Copy vs Shallow Copy Mutation Leak',
        scenarioPrompt:
          'You enrich a template `base = {"meta": {"env": "prod"}, "tags": []}` using `row = base.copy()`, then append `"pii"` to `row["tags"]`. Suddenly *every* subsequent row inherits `"pii"` in `tags`! Why?',
        options: [
          '`dict.copy()` creates a **shallow copy**—the nested `tags` list and `meta` dict inside `row` still point to the exact same objects inside `base`. Use `copy.deepcopy(base)` or construct fresh nested objects per row.',
          'Python `copy()` aliases the entire dict.',
          'tags is immutable.',
          'Dictionaries share keys globally.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Shallow `.copy()` only copies top-level key references. Mutating `row["tags"].append(...)` mutates the nested list shared with `base`. Using `copy.deepcopy` or a clean factory function prevents cross-row contamination.',
          whyOptionsFail: [
            'Verified: shallow copy shares nested mutable containers (`list`, `dict`).',
            'Top-level keys are copied, only nested objects are shared.',
            'lists are mutable.',
            'Keys are strings; shared nested object references caused the leak.',
          ],
          interviewerFollowUp:
            'Why is writing a clean factory function `make_row()` much faster than `copy.deepcopy()` inside a 10M-row tight loop?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'JSON Schema Compatibility vs Duck Typing',
        scenarioPrompt:
          'A Spark/BigQuery ingestion job infers schema from a JSON sample where `discount` is `0` on the first 1,000 rows (`INT64`) and `12.5` on row 1,001 (`FLOAT64`), failing ingestion! How do you protect Python-to-BigQuery JSON pipelines?',
        options: [
          'Never rely on runtime schema inference in production: supply an explicit `bigquery.SchemaField` list (or Pydantic -> Arrow/BQ schema), casting `discount` consistently to `NUMERIC`/`FLOAT64` in Python before load.',
          'Increase sample size to 2,000 rows.',
          'Convert every column in BigQuery to `STRING`.',
          'Remove `discount` from rows where it equals `0`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Schema autodetect can guess `INT64` from integer-looking sample rows (`0`) and then reject `12.5` later. Explicit schema contracts + normalizing `0` -> `Decimal("0.00")` or `float(0)` eliminate runtime load errors.',
          whyOptionsFail: [
            'Verified: explicit warehouse schema contracts + consistent Python serialization beat flaky autodetect.',
            'Row 500,000 can still break any finite sample.',
            'Turning everything into STRING destroys analytical performance and type safety.',
            'Missing columns can still fail strict schemas or alter null semantics.',
          ],
          interviewerFollowUp:
            'If you use Avro or Parquet instead of NDJSON when loading from Python into BigQuery, why does schema drift vanish at the load boundary?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Structural Pattern Matching / Union Normalization',
        scenarioPrompt:
          'An external webhook delivers `geo` inconsistently across SDK versions: sometimes `{"lat": 12.9, "lon": 77.6}`, sometimes `[77.6, 12.9]`, sometimes `"12.9,77.6"`. Which Python pattern normalizes all 3 cleanly into `(lat, lon)` or quarantine?',
        options: [
          'Use a dedicated normalizer function (`match payload.get("geo"):` or explicit `isinstance` branches for `dict`, 2-elem `list`, comma `str`) validating `-90 <= lat <= 90` and `-180 <= lon <= 180`, routing anything else to DLQ.',
          'Always assume `[0]` is latitude and `[1]` is longitude.',
          'Store all 3 shapes raw in BigQuery `GEOGRAPHY` and let SQL crash.',
          'Convert `geo` to `bool`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Explicit structural normalization (`dict` keys vs GeoJSON `[lon, lat]` vs CSV `"lat,lon"`) plus coordinate bounds validation guarantees clean canonical `(lat, lon)` while catching swapped/out-of-range coordinates before BigQuery GIS rejects them.',
          whyOptionsFail: [
            'Verified: explicit polymorphic normalization + range checks handle multi-version SDK drift safely.',
            'GeoJSON arrays are `[lon, lat]`, opposite of `"lat,lon"`—blind indexing flips coordinates into the ocean!',
            'BigQuery `ST_GEOGPOINT` crashes the batch on malformed strings or out-of-range latitudes.',
            'Destroys the coordinates.',
          ],
          interviewerFollowUp:
            'Notice `[77.6, 12.9]` (Bengaluru `[lon, lat]` in GeoJSON) vs `(12.9, 77.6)` (`(lat, lon)`): how would you catch an SDK bug that accidentally sent `(77.6, 12.9)`?',
        },
      },
    ],
  }),
];
