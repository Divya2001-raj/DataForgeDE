import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const CONCEPTS_SETS_1_2: McqSet[] = [
  buildMcqSet({
    id: 'mcq-concepts-01',
    setNumber: 21,
    trackId: 'concepts',
    trackSetIndex: 1,
    title: 'Parquet & ORC Columnar Internals (Row Groups, Encodings & Pruning)',
    focusSummary: 'Row Groups vs Column Chunks vs Data Pages, RLE/Dictionary encoding, min/max zone maps, Bloom filters, and wide-row small-row-group traps.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Demystifies what actually sits inside a `.parquet` or `.orc` binary file so you ace storage-engine interview deep-dives.',
        explanation:
          'Nearly every modern data platform (BigQuery Capacitor, Snowflake micro-partitions, Spark/Delta/Iceberg Parquet, DuckDB) relies on hybrid **columnar-within-horizontal-groups** storage. Instead of reading whole rows like CSV/Avro, Parquet splits a file into horizontal **Row Groups** (~128 MB) and stores each column contiguously in **Column Chunks** and **Data Pages**—accompanied by footer metadata that lets engines skip 95%+ of bytes without decompressing a single page.',
        keyTerms: [
          {
            term: 'Row Group (Parquet) / Stripe (ORC)',
            definition: 'A horizontal slice of rows (typically ~128 MB uncompressed or ~1M rows) inside a Parquet file; inside each Row Group, columns are stored separately.',
          },
          {
            term: 'Column Chunk & Data Page',
            definition: 'Within a Row Group, all values of one column form a Column Chunk, split into ~1 MB compressed Data Pages (the atomic unit of decompression and Page Index skipping).',
          },
          {
            term: 'Parquet Footer & Zone Maps (Min/Max Stats)',
            definition: 'Metadata stored at the **end** of the Parquet file containing schema, Row Group byte offsets, and min/max/null_count stats per Column Chunk/Page for predicate pruning.',
          },
          {
            term: 'Dictionary + RLE (Run-Length Encoding)',
            definition: 'Storing repeated values like `country = "US"` via compact integer dictionary IDs and `(value, repeat_count)` pairs—achieving 10–50x compression on sorted/low-cardinality columns.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Traces how a query engine skips 99% of a 1 GB Parquet file using footer min/max stats and column offsets.',
        title: 'Reading 1 Query From a 1 GB Sorted Parquet File (8 Row Groups × 100 Columns)',
        input: 'Query: `SELECT user_id, amount FROM orders WHERE country = "JP" AND order_id = 994021` on a file sorted by `country, order_id`.',
        transformation:
          'Step 1: Engine issues 1 HTTP Range GET for the last ~64 KB **Footer**. Step 2: Checks min/max stats on `country` & `order_id` -> 7 of 8 Row Groups pruned! Step 3: Inside Row Group #5, reads ONLY byte ranges for `user_id` and `amount` (ignoring the other 98 columns!).',
        output: 'Only ~1.8 MB read over network out of 1,024 MB (99.8% I/O pruned!).',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives actionable physical layout tuning guidelines for Parquet & ORC pipelines.',
        steps: [
          {
            stepTitle: 'Step 1: Target 128 MB–512 MB Row Groups (Not 1 MB, Not 5 GB)',
            detail: 'Tiny 2 MB Row Groups destroy compression/dictionary efficiency and bloat footers; giant 4 GB Row Groups exceed executor RAM and disable split parallelism.',
          },
          {
            stepTitle: 'Step 2: Sort Data by Primary Filter Columns Before Writing Parquet',
            detail: 'Sorting (`sortWithinPartitions("tenant_id", "event_ts")`) groups identical values together (boosting RLE compression 5x) AND tightens `[min, max]` ranges per Row Group so Zone Maps actually prune!',
          },
          {
            stepTitle: 'Step 3: Use Parquet Bloom Filters for High-Cardinality Random Needle Lookups',
            detail: 'Random UUIDs or unsorted `trace_id`s span `[0000..ffff]` in every Row Group, defeating min/max stats. Parquet Bloom Filters (`parquet.bloom.filter.enabled`) skip non-matching Row Groups in O(1)!',
          },
          {
            stepTitle: 'Step 4: Prefer Avro for Row-Based Streaming Buses & Parquet for Analytical Reads',
            detail: 'Avro excels at write-fast row-by-row serialization & schema evolution in Kafka; Parquet/ORC excel at vectorized columnar warehouse scans.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Prepares you to answer low-level storage format comparisons and Parquet tuning curveballs.',
        clarifyingChecks: [
          'Are queries selecting 3 out of 150 columns (Parquet/ORC) or reading whole rows sequentially in Kafka/CDC (Avro/Protobuf)?',
          'Is the filter column sorted/low-cardinality (Min/Max Zone Maps) or random high-cardinality UUIDs (Bloom Filters / Z-Order)?',
          'How wide is the table (500+ columns shrink Row Group row-count drastically unless tuned)?',
        ],
        baselineToOptimal:
          'Baseline writes unsorted 5 MB Parquet files (zero zone-map pruning, bloated S3/GCS metadata) or uses CSV/JSON for analytics. Optimal sorts/clusters within 128–512 MB Parquet/Zstd files with Page Indexes and Bloom filters on high-cardinality point keys.',
        commonTraps: [
          'Assuming Parquet files can be written "streaming 1 row at a time" cleanly (Parquet buffers entire Row Groups in writer RAM before writing Footer at close—so crashing mid-write leaves an unreadable file without footer!).',
          'Expecting `min/max` stats on an unsorted `UUIDv4` column to skip Row Groups (every Row Group has `min ~ 00...` and `max ~ ff...` -> 0% pruning!).',
          'Using a wide 1,000-column Parquet table with small 128 MB Row Group byte size -> each Row Group ends up holding only a few thousand rows, hurting columnar vectorization.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Parquet Footer-First Read & Why Corrupted Files Break',
        scenarioPrompt:
          'A Spark worker crashed halfway through writing `part-000.parquet` directly to disk. Why is a **truncated** `.parquet` file completely unreadable (unlike a truncated `.csv` where the first 90% of lines still parse)?',
        options: [
          'Parquet stores row count, column byte offsets, and schema inside the **Footer at the very END of the file** (written last when closing the file, ending with magic bytes `PAR1`)—so an unclosed/truncated file has no footer directory!',
          'Parquet encrypts the first byte using the last byte.',
          'Parquet files store data backwards from end to start.',
          'Parquet only works if `footer` is at byte 0.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Parquet writes Column Chunks sequentially as data arrives and buffers row-group metadata in RAM, flushing the authoritative **Footer** (`FileMetaData` + length + `PAR1`) at the end on `.close()`. That’s why atomic staging/temp-to-commit (or Iceberg/Delta manifests) is essential!',
          whyOptionsFail: [
            'Verified: Parquet stores schema, offsets, and stats in the trailing Footer written at close.',
            'No encryption coupling unless Parquet Modular Encryption is enabled.',
            'Data writes sequentially forward; only the directory Footer sits at the end.',
            'Header only has `PAR1`; metadata lives in the trailing Footer.',
          ],
          interviewerFollowUp:
            'Why did Parquet’s designers put the `FileMetaData` Footer at the **end** of the file instead of byte 0?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Unsorted UUID Defeating Min/Max Zone Maps',
        scenarioPrompt:
          'Your 2 TB Parquet table has 1,000 Row Groups and you frequently look up `WHERE order_uuid = "9f1a..."`. Querying reads **100% of Row Groups** despite Parquet `min/max` statistics! Why, and what Parquet feature fixes random UUID lookups?',
        options: [
          'Parquet does not store stats on `STRING` columns.',
          'Because random `UUIDv4` values spread uniformly across every Row Group, EVERY Row Group’s `[min, max]` spans `"0000..."` to `"ffff..."` so zero Row Groups prune! Enable **Parquet Bloom Filters** on `order_uuid` (or sort/Z-order/Liquid Cluster by `order_uuid`).',
          'Switch from Snappy to Gzip.',
          'Set `rowGroupSize = 1 KB`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Zone Maps (`min/max`) only prune when values correlate with physical row order. Random `UUIDv4`s fill `[0..f]` in every single Row Group! A per-Row-Group **Bloom Filter** bitset tests `"9f1a..."` in O(1) and skips ~99% of non-matching Row Groups.',
          whyOptionsFail: [
            'Parquet writes truncated min/max stats on strings cleanly.',
            'Verified: uniform UUIDs span `[min, max]` in every Row Group; Parquet Bloom Filters (or sorting/Z-ordering) restore skipping.',
            'Codec does not help pruning.',
            '1 KB row groups destroy compression and explode footer size.',
          ],
          interviewerFollowUp:
            'Why does **UUIDv7** (time-ordered prefix + random bits) behave vastly better than **UUIDv4** for both Parquet Zone Maps AND B-Tree/Bigtable/Spanner locality?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Row-Oriented Avro vs Columnar Parquet',
        scenarioPrompt:
          'Why do streaming architectures typically serialize individual Kafka messages in **Apache Avro / Protobuf** while storing analytical lakehouse tables in **Apache Parquet / ORC**?',
        options: [
          'Avro is **row-oriented** (fast per-message append/encode, compact binary schema registry headers, smooth schema evolution), whereas Parquet is **columnar** (must buffer whole Row Groups in RAM before closing, optimized for reading 5 of 100 columns in analytical scans).',
          'Kafka forbids Parquet because Parquet is ASCII text.',
          'Avro compresses analytical `SELECT SUM(col)` queries 10x better than Parquet.',
          'Parquet cannot store integers.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Row formats (Avro/Protobuf) serialize single records cleanly over streaming sockets (`O(1)` latency/RAM per message). Columnar formats (Parquet/ORC) buffer thousands of rows to encode columns together—yielding huge analytical compression and column pruning.',
          whyOptionsFail: [
            'Verified: Avro/Protobuf optimize row-by-row streaming serialization; Parquet/ORC optimize columnar OLAP scans.',
            'Parquet is binary, just unsuitable for single-row Kafka message payloads.',
            'Parquet crushes Avro on analytical column projections and RLE/dictionary compression.',
            'Parquet handles all primitive & nested types natively.',
          ],
          interviewerFollowUp:
            'In terms of **schema evolution**, how does Avro store/identify schemas differently from JSON?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Sorting Before Write Boosts Compression 5x',
        scenarioPrompt:
          'Two Parquet files contain the exact same 50M rows (`country`, `event_type`, `user_id`, `payload`). File A was written unsorted (`2.4 GB`); File B was sorted by `(country, event_type)` before writing (`480 MB`—5x smaller!). Why did sorting shrink File B so dramatically?',
        options: [
          'Parquet deletes duplicate rows automatically when sorted.',
          'Sorting groups identical consecutive values (`"US", "US", "US"...`), maximizing **Run-Length Encoding (RLE)** and **Dictionary Encoding** runs AND improving LZ4/Zstd sliding-window entropy!',
          'Sorting converts `DOUBLE` columns to `INT8`.',
          'Unsorted Parquet disables Snappy.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'In unsorted data, `"US", "IN", "UK", "US"` alternates constantly, yielding zero RLE runs. Sorting groups 10M `"US"` values consecutively so RLE encodes them in a handful of bytes AND dramatically tightens Row Group min/max bounds.',
          whyOptionsFail: [
            'Parquet never drops rows.',
            'Verified: sorting unlocks massive RLE + dictionary + compressor efficiency alongside tighter min/max pruning.',
            'Types remain identical.',
            'Snappy runs either way, just with poorer compression ratio on random order.',
          ],
          interviewerFollowUp:
            'When sorting by `(country, event_type)` before writing, why does putting the **lowest-cardinality** column first (`country` before `user_id`) yield tighter clustering/compression for *both* columns?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Column Index / Page Index Fine-Grained Skipping',
        scenarioPrompt:
          'Each Parquet Row Group is 128 MB, and your selective query only wants 10 rows. Legacy Parquet engines still had to read and decompress the entire 128 MB Row Group’s Column Chunk! Which modern Parquet v2 metadata structure lets engines skip individual **~1 MB Data Pages** *inside* a Row Group?',
        options: [
          '**Parquet Column Index & Offset Index (Page Index)**—stores per-Data-Page `min/max` bounds and byte offsets in the footer so engines read ONLY the single matching ~1 MB Data Page!',
          'Hive `_SUCCESS` empty marker file.',
          'CSV header row.',
          'Disabling Dictionary Encoding.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Row-Group pruning skips coarse 128 MB chunks; Parquet **Page Index (`ColumnIndex` + `OffsetIndex`)** pushes pruning down 100x finer to ~1 MB Data Pages inside matching Row Groups!',
          whyOptionsFail: [
            'Verified: Parquet Page Index (`ColumnIndex` + `OffsetIndex`) enables sub-Row-Group ~1 MB Data Page skipping.',
            '`_SUCCESS` is just an empty completion marker.',
            'Unrelated.',
            'Dictionary encoding improves compression/point lookups.',
          ],
          interviewerFollowUp:
            'Remember **Dremel / Parquet Repetition & Definition Levels** for nested `ARRAY<STRUCT>` columns: in 1 sentence, what do **Definition Level** and **Repetition Level** encode without storing bulky JSON pointers?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dremel Shredding: Repetition & Definition Levels',
        scenarioPrompt:
          'Follow-up: How does Parquet (based on Google Dremel) store deeply nested `orders.items[].sku` efficiently in flat columnar arrays (`Column Chunks`) so reading `items.sku` skips `order_note` completely?',
        options: [
          'It serializes `items[]` as raw JSON text inside one column.',
          'It shreds every leaf path (`items.sku`) into its own flat column array paired with two compact integers per value: **Repetition Level** (which repeated list boundary started a new element) and **Definition Level** (how many optional/nullable ancestor levels were defined vs NULL)!',
          'It flattens the whole table via `CROSS JOIN`, multiplying parent rows.',
          'It stores nested columns inside external SQLite files.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Google’s Dremel encoding shreds arbitrary nested `STRUCT`/`ARRAY` schemas into pure flat leaf arrays (`R` and `D` levels), allowing 100% columnar pruning (`SELECT items.sku` never reads `items.price` or `order_note`) with zero parent-row duplication.',
          whyOptionsFail: [
            'JSON blobs forbid columnar pruning of sub-fields.',
            'Verified: Dremel Repetition & Definition levels shred nested structs/arrays into independent prunable columnar arrays.',
            'Preserves nested cardinality natively without parent duplication.',
            'All stored inside Parquet Column Chunks.',
          ],
          interviewerFollowUp:
            'Why does reading a nested `items.sku` column in Parquet cost a tiny fraction of reading a raw JSON string column storing the same data?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dictionary Encoding Fallback Overhead',
        scenarioPrompt:
          'When writing a Parquet Column Chunk for a high-cardinality string column (like `request_url` with 2M unique URLs inside 1 Row Group), Parquet starts with Dictionary Encoding and then suddenly **falls back mid-chunk to PLAIN encoding** once the dictionary hits `1 MB`! Why does that impact query speed?',
        options: [
          'Dictionary-encoded pages allow ultra-fast vectorized **dictionary ID equality checks** without decoding strings; once a chunk falls back to PLAIN, engines must decode full variable-length UTF-8 strings on every row and lose dictionary-header filtering!',
          'Fallback to PLAIN deletes half the URLs.',
          'Parquet crashes whenever a column exceeds 1,000 distinct strings.',
          'PLAIN encoding compresses 10x smaller than Dictionary.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Parquet uses a default ~1 MB `dictionaryPageSizeLimit`. Keeping Row Group row counts reasonable (or sorting/prefix-splitting) preserves dictionary encoding, which accelerates equality predicates (`WHERE col = "x"` checks 1 dictionary entry instead of 1M strings!).',
          whyOptionsFail: [
            'Verified: falling back to PLAIN loses dictionary predicate pruning and fast integer-ID scans.',
            'All values remain lossless.',
            'Parquet handles fallback gracefully without crashing.',
            'PLAIN is larger than Dictionary+RLE on repeated strings.',
          ],
          interviewerFollowUp:
            'If a query filters `WHERE url = "https://rare.com/xyz"` on a column with an active **Dictionary Page**, how can the engine reject an entire Row Group *without scanning a single Data Page*?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Snappy vs Zstd Compression Trade-Off',
        scenarioPrompt:
          'Most legacy Spark pipelines default Parquet to **Snappy**, whereas modern Lakehouse pipelines (Iceberg, Delta, BigQuery exports) increasingly choose **Zstd (Zstandard)**! Why is Zstd winning?',
        options: [
          'Zstd achieves **25–40% tighter compression** than Snappy (slashing S3/GCS storage AND network transfer!) at comparable fast decompression speeds (unlike slow legacy Gzip).',
          'Snappy is not splittable inside Parquet Row Groups.',
          'Gzip decompresses 10x faster than Snappy.',
          'Zstd encrypts data with AES-256.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Parquet already splits at Row Group/Page boundaries so compression doesn’t break splittability—meaning Zstd’s superior compression ratio (near Gzip) combined with Snappy/LZ4-class decompression speed slashes cloud storage and network I/O simultaneously.',
          whyOptionsFail: [
            'Verified: Zstd delivers 25–40% smaller files than Snappy while staying fast on decompression.',
            'Both Snappy and Gzip inside Parquet compress per Data Page so Row Groups remain splittable.',
            'Gzip is much slower to compress and decompress than Snappy/Zstd.',
            'Zstd is lossless compression, not encryption.',
          ],
          interviewerFollowUp:
            'Wait: why is `file.csv.gz` (whole-file gzip) **non-splittable** in Spark, whereas `file.gz.parquet` (Parquet with Gzip/Zstd pages) **IS splittable**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Wide Schema Row-Group Shrinkage Trap',
        scenarioPrompt:
          'A feature table has **1,500 float/string columns** and is written to Parquet with `rowGroupSize = 128 MB`. Queries scanning 3 columns crawl! Inspecting Parquet metadata shows each Row Group contains only **~8,000 rows** (hundreds of tiny 64 KB Column Chunks per Row Group)! Why?',
        options: [
          'Because `128 MB` is split across all **1,500 columns** (~85 KB per column per Row Group!), resulting in thousands of tiny fragmented disk/HTTP seeks per column! On ultra-wide ML tables, raise Row Group size (`512 MB–1 GB`) or split cold/rarely-used features into separate companion tables.',
          'Parquet cannot store more than 100 columns.',
          '8,000 rows is too large for Spark.',
          'Gzip shrinks rows to 1 byte.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`RowGroupBytes / NumColumns` shrinks rapidly on ultra-wide 1,500-column ML tables! Tiny Column Chunks kill sequential GCS/S3 throughput and dictionary efficiency. Increasing target Row Group size (or normalizing cold features) restores healthy multi-MB Column Chunks.',
          whyOptionsFail: [
            'Verified: ultra-wide tables divide Row Group byte budget across 1,500 columns -> tiny Column Chunks and excessive S3/GCS seeks.',
            'Parquet supports thousands of columns.',
            'Healthy Row Groups typically hold 500k–1M+ rows.',
            'Unrelated.',
          ],
          interviewerFollowUp:
            'In Parquet writer memory, why does increasing `rowGroupSize` to `1 GB` on a 1,500-column table require watching Spark executor/Python writer heap carefully?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Parquet vs ORC Engine Affinity',
        scenarioPrompt:
          'Both **Apache Parquet** and **Apache ORC** are high-performance columnar formats with min/max stats, dictionary/RLE, and Bloom filters. Which ecosystem typically prefers which?',
        options: [
          '**Parquet** dominates Spark, Iceberg, Delta Lake, BigQuery, Snowflake, DuckDB, and Arrow/Python ecosystems (with superior nested Dremel shredding); **ORC** grew up natively optimized for legacy Hive/Tez/Presto/Trino workloads (and supports native Hive ACID updates).',
          'ORC is row-based JSON; Parquet is columnar.',
          'Parquet only runs on Windows.',
          'ORC cannot compress integers.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Both share core columnar principles (Row Groups = ORC Stripes, Page Index = ORC Row Index, Bloom Filters), while Parquet won universal adoption across Spark, Arrow, DuckDB, Iceberg, Delta, Snowflake, and BigQuery.',
          whyOptionsFail: [
            'Verified: Parquet is the universal lakehouse/Spark/Arrow standard; ORC originates in Hive/Tez.',
            'ORC ("Optimized Row Columnar") is also columnar!',
            'Cross-platform everywhere.',
            'ORC compresses integers aggressively via RLE v2.',
          ],
          interviewerFollowUp:
            'Notice ORC’s default **Stripe size** (64 MB) and **Row Index stride** (10,000 rows): how does ORC’s 10,000-row stride compare conceptually to Parquet’s Page Index?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Parquet String Min/Max Truncation Pitfall',
        scenarioPrompt:
          'You store long URLs starting with identical 70-character prefixes (`https://api.prod.company.com/v2/tenant_events/region_us_east/resource/...`) and filter `WHERE url = ".../id_999"`. Why did Parquet `min/max` stats still fail to skip Row Groups even after sorting by `url`?',
        options: [
          'Modern Parquet writers **truncate string `min/max` column statistics at 64 bytes** by default (`parquet.statistics.truncate.length`) so long URLs don’t bloat the footer! Because the first 64 chars are identical, `min` and `max` look identical across every Row Group!',
          'Parquet deletes URLs longer than 64 characters.',
          'Strings with slashes `/` bypass statistics.',
          'Sorting reverses strings.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Parquet truncates `ColumnStatistics` min/max values (default 64 bytes) to prevent multi-KB text strings from bloating the file Footer. Extracting `resource_id` / `path_suffix` into its own column (or enabling Bloom Filters) restores crisp pruning!',
          whyOptionsFail: [
            'Verified: 64-byte min/max truncation causes long shared-prefix URLs to look identical in stats; split keys into dedicated columns or add Bloom Filters.',
            'Actual column data is untouched; only footer statistics truncate.',
            'Slashes don’t disable stats.',
            'Sorting compares full strings cleanly.',
          ],
          interviewerFollowUp:
            'How does extracting `domain`, `tenant`, and `resource_id` into separate columns help BOTH Zone Map pruning AND Dictionary compression?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Parquet Writer Memory & Multi-Partition Spill',
        scenarioPrompt:
          'A single Spark task writes `.partitionBy("country")` without pre-repartitioning across 200 countries simultaneously. Each open Parquet writer buffers up to 128 MB of Row Group memory (`200 × 128 MB = 25.6 GB`!) on one executor and immediately crashes with **Java Heap OOM**! Fix?',
        options: [
          'Co-locate/repartition by the partition key (`df.repartition("country")`) or sort by `"country"` before writing so each task holds **only 1–2 active Parquet writers open at a time** instead of 200 concurrently!',
          'Increase `rowGroupSize` to `512 MB` while keeping 200 writers open.',
          'Switch from Parquet to uncompressed JSON.',
          'Remove `partitionBy` and dump everything in 1 file.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Parquet writers buffer an entire Row Group in RAM before flushing to disk. Opening 200 partition files simultaneously per task multiplies buffer RAM by 200x! `repartition("country")` (or `sortWithinPartitions("country")`) keeps only 1 writer open at a time.',
          whyOptionsFail: [
            'Verified: `repartition("country")` or `sortWithinPartitions("country")` bounds open Parquet writers per task to 1.',
            'Multiplies OOM by 4x (`200 × 512 MB = 102 GB`)!',
            'Creates huge slow JSON.',
            'Loses physical date/country directory pruning.',
          ],
          interviewerFollowUp:
            'Wait: why does **`sortWithinPartitions("country")`** alone (without shuffling!) also prevent opening 200 writers simultaneously—and when does it still create small files across tasks?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Delta Encoding for Monotonic Timestamps',
        scenarioPrompt:
          'Why can sorted 64-bit microsecond `TIMESTAMP` columns compress down from `8 bytes/row` to `<1 byte/row` in Parquet?',
        options: [
          'Using **Delta Binary Packed Encoding (`DELTA_BINARY_PACKED`)**: after sorting, adjacent timestamps differ by tiny positive deltas (`+12ms`, `+8ms`) requiring only a few bits per row instead of full 64-bit epoch numbers!',
          'Parquet drops millisecond precision on timestamps.',
          'Timestamps are stored as strings `"2026..."` without compression.',
          'Parquet stores only 1 timestamp per file.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Parquet’s `DELTA_BINARY_PACKED` stores a base value plus compact bit-packed deltas (`ts[i] - ts[i-1]`), shrinking sorted 8-byte timestamps and auto-increment IDs by >8x.',
          whyOptionsFail: [
            'Verified: `DELTA_BINARY_PACKED` stores tiny bit-packed differences between consecutive sorted values.',
            'Full microsecond/nanosecond precision stays lossless.',
            'Timestamps encode as `INT64`/`INT96` binary integers.',
            'Every row’s exact timestamp is preserved.',
          ],
          interviewerFollowUp:
            'Wait: when migrating legacy **Hive/Spark `INT96`** Parquet timestamps into **BigQuery / DuckDB**, what historic timezone pitfall bites engineers?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Vectorized Reading & SIMD Batching',
        scenarioPrompt:
          'Why do Parquet readers in BigQuery, DuckDB, Polars, and Spark Photon process columns in **fixed batches of ~1,024–4,096 values** rather than calling `nextRow()` Java/Python object getters one row at a time?',
        options: [
          'Contiguous primitive column arrays fit inside CPU **L1/L2 caches** and enable **SIMD CPU vector instructions**, zero virtual-dispatch overhead, and zero per-row object GC—delivering 10–50x faster scans.',
          'Because Parquet files cap at 4,096 rows total.',
          'Because CPUs cannot read single rows.',
          'To waste more RAM.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Vectorized execution ("Volcano-style batching") processes tight loops over contiguous primitive arrays fitting L1/L2 CPU cache lines, unlocking compiler auto-vectorization (SIMD) and eliminating per-row allocation/branch misprediction overhead.',
          whyOptionsFail: [
            'Verified: vectorized batch processing unlocks CPU L1/L2 cache locality and SIMD instructions.',
            'Parquet files store millions of rows.',
            'Row-by-row iterators work, just 20x slower due to cache misses & virtual calls.',
            'Vector batches actually shrink memory footprint vs boxed objects.',
          ],
          interviewerFollowUp:
            'How does **Dictionary Encoding** allow a vectorized engine to evaluate `WHERE country = "IN"` directly on packed integer codes *without even decompressing strings* ("Predicate Pushdown on Encoded Data")?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'NULL Bitmaps vs Sentinel Values in Columnar Memory',
        scenarioPrompt:
          'In Apache Arrow / Parquet / BigQuery Capacitor, how are `NULL` values represented inside a 10M-element `INT64` column vector without allocating a boxed wrapper object or reserving a magic sentinel integer like `-9999`?',
        options: [
          'A compact separate **Validity Bitmap** (`1 bit per row` -> 10M rows takes only `1.25 MB`!), leaving the aligned `INT64` data buffer contiguous for SIMD operations.',
          'Storing `"NULL"` strings inside an `INT64` array.',
          'Allocating a Python `None` pointer per row.',
          'Omitting NULL rows completely so row indices shift.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Separating a 1-bit-per-row validity bitmap (or Parquet Definition Levels) keeps numeric arrays cleanly aligned in contiguous memory without sacrificing any integer bit pattern (`-9999` remains a valid number!).',
          whyOptionsFail: [
            'Verified: 1-bit-per-row validity bitmaps preserve full 64-bit numeric range while keeping SIMD alignment.',
            'Cannot mix strings into typed `INT64` memory buffers.',
            'Per-row pointers destroy cache locality and blow RAM 8x.',
            'Row indices must align identically across all columns!',
          ],
          interviewerFollowUp:
            'In Parquet specifically, when a column has **ZERO NULLs** (`isRequired` / `D_max == 0`), how many bytes does the Definition Level buffer take?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Parquet Coalesced Range Reads on Cloud Storage',
        scenarioPrompt:
          'You query 12 columns out of 100 in a GCS Parquet file where 2 of those columns happen to sit adjacent in the Row Group (`bytes 100k–200k` and `210k–300k`). Why do modern readers (Spark/DuckDB/PyArrow `pre_buffer`) **coalesce nearby small byte ranges** into fewer HTTP `Range GET` calls?',
        options: [
          'Because GCS/S3 HTTP `GET` round-trip latency is ~15–40ms each (`$0.0004/1k` Class B ops): reading 12 tiny gaps with 1 combined 200 KB `Range GET` beats 12 separate HTTP round trips by 10x!',
          'Because GCS forbids HTTP Range headers smaller than 100 MB.',
          'Because coalescing converts Parquet back to CSV.',
          'To read all 100 columns unnecessarily.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Cloud object stores have ~20ms TTFB (Time-To-First-Byte) per HTTP request. Smart Parquet readers merge adjacent or tiny-gap column chunks (`<1 MB` apart) into one vectorized HTTP Range request, slashing request count and latency.',
          whyOptionsFail: [
            'Verified: coalescing nearby byte ranges eliminates redundant GCS/S3 HTTP TTFB round trips.',
            'GCS/S3 serve arbitrary byte ranges down to bytes.',
            'Format remains binary Parquet.',
            'Only nearby requested ranges merge; distant unselected columns stay skipped.',
          ],
          interviewerFollowUp:
            'Why does reading Parquet over **S3/GCS** need significantly larger I/O prefetch/coalescing (`1–4 MB`) than reading from local NVMe SSD (`4–64 KB`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Metadata Footer Size Bloat on Wide Tables',
        scenarioPrompt:
          'A team writes a 3,000-column feature table into Parquet with 200 small Row Groups per file. Just opening and parsing the **Parquet Footer** takes 3 seconds and 400 MB RAM per task! Why did the footer explode?',
        options: [
          'Because Parquet Footers store `RowGroups × Columns` (`200 × 3,000 = 600,000`) `ColumnMetaData` structs including 2× min/max stats each! Reducing Row Group count (bigger Row Groups) or disabling stats on un-filtered blob/embedding columns shrinks the footer 50x.',
          'Parquet Footers duplicate all raw row data at the end.',
          'Gzip expands footers by 100x.',
          'Footers only store table name.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Footer metadata grows as `O(NumRowGroups × NumColumns)`! On 3,000-column ML tables with embedding arrays or free text, turning off stats on non-filter columns and keeping fewer larger Row Groups keeps footers crisp (<few MB).',
          whyOptionsFail: [
            'Verified: footer metadata scales as `RowGroups × Columns`; keep fewer Row Groups and disable stats on huge embedding/text cols.',
            'Footers only hold metadata & stats, not raw rows.',
            'Footer Thrift metadata isn’t gzipped blindly to expand.',
            'Footers hold full RowGroup/ColumnChunk directories.',
          ],
          interviewerFollowUp:
            'Why should **1536-dim float embedding arrays** NEVER keep Parquet `min/max` stats enabled?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Self-Describing Schema Inside Parquet vs Headerless CSV',
        scenarioPrompt:
          'Why is handing a partner **Parquet** instead of **CSV** vastly safer for data engineering contracts?',
        options: [
          'Parquet embeds exact column names, data types (`INT64`, `DECIMAL(18,2)`, `TIMESTAMP`), nested structs, and nullability inside its binary footer—eliminating CSV delimiter/quoting bugs, `"02139"` leading-zero truncation, and type-inference guesswork!',
          'Parquet files can be opened directly in Notepad as readable plain text.',
          'Parquet skips column names completely.',
          'CSV is always smaller on disk than Parquet.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Parquet enforces typed schema contracts right inside the file while compressing 4–10x tighter than CSV and eliminating delimiter, newline, encoding, and leading-zero disasters.',
          whyOptionsFail: [
            'Verified: self-describing typed schema + compression eliminates CSV quoting/type-drift failures.',
            'Parquet is binary (requiring DuckDB/PyArrow/Spark/CLI viewers).',
            'Column names are stored explicitly in the footer.',
            'Columnar Zstd/Snappy Parquet is typically 4–10x *smaller* than CSV.',
          ],
          interviewerFollowUp:
            'Even though Parquet embeds its schema, what happens if File 1 has `col_a: INT32` and File 2 has `col_a: INT64` in a directory without an Iceberg/Delta catalog?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Late Materialization in Columnar Query Engines',
        scenarioPrompt:
          'A query executes `SELECT user_id, big_payload FROM logs WHERE country = "IN" AND status = 500` where only **0.1%** of rows match. How does **Late Materialization** save 99% of `big_payload` decompression work?',
        options: [
          'The engine scans and evaluates filters strictly on `country` and `status` first to build a matching **row-position bitmap**, and ONLY reads/decompresses `big_payload` for the 0.1% surviving row indices—never touching the other 99.9% of `big_payload` pages!',
          'It reads all 100% of `big_payload` first into memory before checking `country`.',
          'It drops `big_payload` completely from output.',
          'It runs `ORDER BY big_payload` first.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Because columnar rows share aligned positional indices across Column Chunks, engines evaluate selective filters first (`country`, `status`), then use the Parquet Offset Index to fetch/decompress heavy columns (`big_payload`) solely for matching row positions!',
          whyOptionsFail: [
            'Verified: Late Materialization evaluates selective predicates first and reads/decompresses heavy projection columns only at surviving row indices.',
            'That is *Early* Materialization, which wastes 99.9% CPU/I/O.',
            'Output still includes `big_payload`.',
            'Would destroy performance.',
          ],
          interviewerFollowUp:
            'When does **Late Materialization** lose its advantage (hint: when a query matches **90%** of rows uniformly across every Data Page)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Parquet Encryption (PME) Granularity',
        scenarioPrompt:
          'A compliance rule requires encrypting ONLY the 2 PII columns (`ssn`, `email`) with a strict KMS key while leaving the other 48 telemetry columns encrypted with a standard key (or fast-searchable without KMS bottlenecks). Can Parquet handle per-column encryption natively?',
        options: [
          'Yes—**Parquet Modular Encryption (PME)** encrypts individual Column Chunks and Footers with separate AES-GCM keys so non-PII analytical queries never even need KMS access to the `ssn` key!',
          'No—you must zip the entire Parquet file with 1 shared password.',
          'Parquet only encrypts CSV headers.',
          'You must drop the other 48 columns.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Parquet Modular Encryption supports per-column encryption keys and integrity GCM tags inside the standard Parquet spec—allowing analysts without `ssn` KMS key access to read the other 48 columns seamlessly from the same physical files.',
          whyOptionsFail: [
            'Verified: Parquet Modular Encryption enables fine-grained per-column AES-GCM encryption.',
            'Whole-file encryption blocks reading non-PII columns and breaks Row Group range pruning.',
            'Parquet is binary.',
            'Unnecessary.',
          ],
          interviewerFollowUp:
            'Compare **Parquet Modular Encryption** (file-level per-column keys) vs **BigQuery Column Policy Tags** (storage-service-enforced IAM masking).',
        },
      },
    ],
  }),
  buildMcqSet({
    id: 'mcq-concepts-02',
    setNumber: 22,
    trackId: 'concepts',
    trackSetIndex: 2,
    title: 'Open Table Formats (Iceberg vs Delta vs Hudi), Snapshot Isolation & Compaction',
    focusSummary: 'Iceberg metadata trees vs Delta _delta_log, Copy-on-Write vs Merge-on-Read, hidden partitioning, VACUUM dangers, and Z-Order/Liquid Clustering.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains how Open Table Formats turn dumb S3/GCS Parquet folders into ACID transactional warehouses.',
        explanation:
          'Plain Parquet directories on GCS/S3 lack transactions: concurrent writers corrupt reads, failed jobs leave half-written files, and `UPDATE`/`DELETE` require rewriting entire partitions blindly. **Apache Iceberg**, **Delta Lake**, and **Apache Hudi** add an immutable transactional metadata log over Parquet files—giving Snapshot Isolation, Time Travel, Schema Evolution, and fast deletes.',
        keyTerms: [
          {
            term: 'Snapshot Isolation (Optimistic Concurrency)',
            definition: 'Readers always read a consistent committed metadata snapshot while concurrent writers stage new files invisibly and commit atomically via catalog/log compare-and-swap.',
          },
          {
            term: 'Copy-on-Write (CoW) vs Merge-on-Read (MoR)',
            definition: 'CoW rewrites entire affected Parquet files on every `UPDATE`/`DELETE` (fast reads, slow frequent writes); MoR writes lightweight **deletion vectors / delta logs** merged lazily at read time (fast frequent CDC upserts, needs compaction).',
          },
          {
            term: 'Iceberg Hidden Partitioning',
            definition: 'Defining partitions via transforms like `days(event_ts)` in Iceberg metadata so queries filtering `WHERE event_ts >= "2026-03-01"` prune partitions automatically—no extra redundant `event_date` column needed!',
          },
          {
            term: 'Deletion Vectors / Position Deletes',
            definition: 'Bitmaps or `(file_path, row_pos)` tombstones marking individual deleted/updated rows inside immutable Parquet files without immediately rewriting a 256 MB Parquet file.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Contrasts what happens on a 1 GB Parquet file when updating 10 rows under Copy-on-Write vs Merge-on-Read.',
        title: 'Updating 10 Rows Inside a 1 GB Iceberg/Delta Table (CoW vs MoR)',
        input: '1 GB file (10M rows). CDC batch sends `UPDATE` for 10 rows.',
        transformation:
          'Under **Copy-on-Write**: engine reads all 10M rows in affected 128 MB files, applies 10 changes, writes brand-new 128 MB Parquet files (~10s–60s write amplification). Under **Merge-on-Read (Deletion Vectors)**: engine writes a tiny `<1 KB` deletion bitmap + 10-row new file (<1s write!), leaving physical file rewrite to async compaction.',
        output: 'CoW = zero read overhead, high write amplification; MoR = fast CDC upserts, slightly heavier reads until compaction runs.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Provides clear operational rules for designing, mutating, and maintaining Iceberg/Delta/Hudi lakehouse tables.',
        steps: [
          {
            stepTitle: 'Step 1: Match CoW vs MoR to Write Frequency',
            detail: 'Use **Copy-on-Write** for batch/hourly analytics where read speed is king; enable **Merge-on-Read (Deletion Vectors / Equality Deletes)** for frequent 1–5 min streaming CDC upserts, paired with regular compaction.',
          },
          {
            stepTitle: 'Step 2: Schedule Compaction (`OPTIMIZE`) AND Snapshot Expiration + Orphan Cleanup',
            detail: 'Streaming/MoR accumulates tiny files and delete files fast (`OPTIMIZE` compacts them). Then run `expire_snapshots` / `VACUUM` strictly **respecting the longest-running query SLA** (e.g. `RETAIN 168 HOURS`), never `0 hours`!',
          },
          {
            stepTitle: 'Step 3: Use Iceberg Partition Evolution Without Rewriting Petabytes',
            detail: 'Unlike Hive/plain Parquet where changing `month -> day` partitioning forces rewriting 100 TB, Iceberg updates its partition spec in metadata—old files stay monthly, new files write daily, and queries span both seamlessly.',
          },
          {
            stepTitle: 'Step 4: Prefer Liquid Clustering (Delta) / Sort+Bloom (Iceberg) Over Static Hive Partitioning on Mid-Size/Skewed Tables',
            detail: 'Over-partitioning by `country` or `hour` creates millions of tiny files; Liquid Clustering / Z-Ordering clusters dynamically without directory fragmentation.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Prepares you to compare Iceberg, Delta, and Hudi cleanly and avoid classic lakehouse operational pitfalls.',
        clarifyingChecks: [
          'Are multiple engines (BigQuery + Snowflake + Trino + Spark) reading/writing the table (`Iceberg` shines on multi-engine openness)?',
          'How frequently do `MERGE`/`DELETE` updates occur (`hourly CoW` vs `minute MoR`)?',
          'What is the longest running batch/ML read duration before running `VACUUM` / `remove_orphan_files`?',
        ],
        baselineToOptimal:
          'Baseline uses plain un-transactional Parquet folders (broken concurrent writes, manual `REPAIR TABLE` metadata). Optimal uses Iceberg/Delta with MoR Deletion Vectors for high-frequency CDC, scheduled compaction + safe `VACUUM` retention, and Liquid Clustering / Iceberg Hidden Partitioning.',
        commonTraps: [
          'Running `VACUUM RETAIN 0 HOURS` while a 2-hour Spark/Trino query is mid-flight—deleting live Parquet files referenced by that query’s active snapshot!',
          'Leaving un-compacted MoR Deletion Vectors / Hudi log files accumulating for weeks without compaction, tanking query read speed.',
          'Adding redundant Hive `year=2026/month=03/day=31` columns in Iceberg and forcing users to filter on `day`, instead of leveraging Iceberg Hidden Partitioning (`days(event_ts)`).',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Iceberg Hidden Partitioning vs Hive Column Trap',
        scenarioPrompt:
          'In legacy Hive/Spark Parquet partitioned by `event_date`, analysts frequently wrote `WHERE event_ts >= "2026-03-01"` (forgetting `AND event_date >= "2026-03-01"`) and scanned the whole 50 TB table! How does **Apache Iceberg Hidden Partitioning** eliminate this human error?',
        options: [
          'Iceberg records the relationship (`days(event_ts)`) inside table metadata rather than requiring a separate physical `event_date` column—so querying `WHERE event_ts >= "2026-03-01"` **automatically derives and prunes daily partitions** under the hood!',
          'Iceberg forbids filtering on `TIMESTAMP` columns.',
          'Iceberg puts every row in 1 single giant partition.',
          'Iceberg automatically adds `LIMIT 100` to unpruned queries.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'With Hive partitioning, `event_ts` and `event_date` are independent columns—the engine has no idea `event_date = DATE(event_ts)`, so filtering `event_ts` scans 100% of folders! Iceberg tracks transform specs (`days(event_ts)`, `bucket(16, user_id)`) explicitly in metadata and auto-pushes predicates down to partitions.',
          whyOptionsFail: [
            'Verified: Iceberg Hidden Partitioning translates raw timestamp filters automatically via metadata partition transforms.',
            'Iceberg handles timestamps natively.',
            'Iceberg partitions cleanly without directory sprawl.',
            'Never alters query limits.',
          ],
          interviewerFollowUp:
            'Even better: what happens in Iceberg if a table started partitioned by `months(event_ts)` in 2023 and traffic grew 20x so in 2026 you need **`days(event_ts)`**—do you have to rewrite 2023’s 100 TB?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Iceberg Partition Evolution Zero-Rewrite',
        scenarioPrompt:
          'Follow-up: Your 150 TB Iceberg table grew 20x, so you run `ALTER TABLE events REPLACE PARTITION FIELD month(ts) WITH day(ts)`. What happens to the existing 150 TB of 2023–2025 files?',
        options: [
          'Spark rewrites all 150 TB immediately during the `ALTER TABLE` command.',
          'Zero files are rewritten! Iceberg tracks multiple **Partition Specs (`spec_id = 0` monthly, `spec_id = 1` daily)** in metadata—old data remains untouched under `spec_id = 0`, new data writes daily under `spec_id = 1`, and Iceberg split-planning prunes across both transparently!',
          'Existing 2023–2025 files become unreadable.',
          'Iceberg deletes old partitions.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Because every Iceberg manifest entry tags data files with the `spec_id` used to write them, changing partitioning in Iceberg is a pure metadata operation (`O(1)` instant DDL) with zero data rewrite.',
          whyOptionsFail: [
            'Old files stay completely untouched unless you explicitly opt to compact historical partitions.',
            'Verified: multi-spec metadata lets old monthly files and new daily files coexist seamlessly.',
            'Queries filter across all specs seamlessly.',
            'No data deletion occurs.',
          ],
          interviewerFollowUp:
            'Why does Hive/plain Parquet fail completely if half a folder is `year/month` and half is `year/month/day`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'VACUUM Retention = 0 Hours Production Outage',
        scenarioPrompt:
          'An engineer wants to reclaim S3/GCS disk space urgently after running `OPTIMIZE` on a 40 TB Delta/Iceberg table, so they execute `VACUUM table RETAIN 0 HOURS` (or `expire_snapshots(older_than=now)`). What catastrophic failure hits live users?',
        options: [
          'Active long-running BI/ML Spark queries reading the previous pre-`OPTIMIZE` snapshot suddenly throw **`FileNotFoundException`** mid-query because `VACUUM 0h` physically deleted Parquet files still referenced by in-flight snapshots AND kills Time Travel!',
          'VACUUM 0h duplicates all data files 2x.',
          'VACUUM deletes the transaction log first, leaving Parquet files intact.',
          'Nothing happens; readers wait politely for VACUUM.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Snapshot Isolation only works while the underlying Parquet files of active snapshots stay on S3/GCS! Deleting unreferenced files with `0h` retention pulls the rug out from under running queries (and concurrent writers!). Always keep `VACUUM` retention well above your max query/job duration (default 7 days = 168 hours).',
          whyOptionsFail: [
            'Verified: `VACUUM 0h` breaks active readers (`FileNotFoundException`), races concurrent writers, and wipes Time Travel.',
            'VACUUM removes old files rather than duplicating them.',
            'VACUUM preserves active log heads and deletes old unreferenced data files.',
            'Readers cannot block physical S3/GCS deletes once log retention expires.',
          ],
          interviewerFollowUp:
            'Similarly, why must Iceberg’s **`remove_orphan_files`** ONLY target files older than e.g. 24–72 hours (never 1 minute old)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Copy-on-Write (CoW) vs Merge-on-Read (MoR)',
        scenarioPrompt:
          'You process CDC updates every **2 minutes** updating ~500 scattered rows across a 10 TB customer table (`256 MB` Parquet files). In **Copy-on-Write (CoW)** mode, every 2-minute `MERGE` rewrites 500 GB of Parquet files and falls behind real time! Which mode fixes write latency?',
        options: [
          'Switch the table to **Merge-on-Read (MoR)** using **Deletion Vectors / Position Deletes** (Delta Deletion Vectors / Iceberg v2/v3 Position Deletes / Hudi MoR): updates write tiny kilobyte delete-mask + delta files in `<5 seconds`, while background async compaction merges them hourly!',
          'Increase Parquet file size from 256 MB to 5 GB in CoW.',
          'Disable ACID transactions.',
          'Run `SELECT DISTINCT` every 2 minutes.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'With CoW, touching 1 row inside a 256 MB Parquet file forces rewriting all 256 MB (massive write amplification!). MoR records lightweight row-position tombstones + delta inserts in seconds, deferring file rewrites to async background compaction.',
          whyOptionsFail: [
            'Verified: MoR Deletion Vectors / Position Deletes slash write amplification for frequent CDC upserts.',
            'Larger files make CoW write amplification 20x *worse*!',
            'Risks corrupt reads.',
            'Unrelated.',
          ],
          interviewerFollowUp:
            'What happens to **query read latency** if you turn on MoR and forget to schedule background compaction for 30 days?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Iceberg vs Delta Lake vs Hudi Ecosystem Fit',
        scenarioPrompt:
          'A GCP consulting client wants an **Open Lakehouse** on GCS that is natively readable/writable across **BigQuery (BigLake Iceberg)**, **Dataproc Spark**, **Snowflake**, and **Trino/DuckDB** with zero proprietary lock-in. Which table format is the cleanest industry consensus here?',
        options: [
          '**Apache Iceberg** (governed by ASF, native first-class support across BigQuery BigLake, Snowflake, Spark, Trino, Flink, DuckDB, and AWS Athena)—note Delta UniForm also bridges Delta <-> Iceberg metadata.',
          'Legacy Hive Metastore unmanaged CSV.',
          'Proprietary SQLite files on one VM.',
          'Plain un-manifested Parquet without any table log.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Apache Iceberg has become the neutral multi-engine open standard across BigQuery, Snowflake, AWS, Spark, Flink, and Trino (while Delta Lake dominates Databricks-centric shops and Hudi excels at specialized record-key CDC indexing—and Delta UniForm translates Delta commits into Iceberg metadata).',
          whyOptionsFail: [
            'Verified: Apache Iceberg offers broadest multi-engine first-class interoperability across BigQuery, Snowflake, Spark, and Trino.',
            'Lacks ACID, snapshots, and fast updates.',
            'Single-node local DB.',
            'Lacks ACID transactions, schema evolution, and concurrent writer safety.',
          ],
          interviewerFollowUp:
            'Inside **BigQuery BigLake Iceberg Tables**, what happens under the hood when Spark commits a new Iceberg snapshot—how fast does BigQuery see it without duplicating data?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Why Catalog-Based Atomic Commits Beat File-Based Locks on S3/GCS',
        scenarioPrompt:
          'Two Spark jobs commit concurrently to the same table on GCS/S3. Why does **Apache Iceberg** require a lightweight **Catalog** (BigLake Metastore, Nessie, Polaris, Glue, or JDBC/REST Catalog) to perform atomic `compare-and-swap` (CAS) pointer flips rather than relying purely on S3/GCS files alone?',
        options: [
          'Wait: GCS has conditional `if-generation-match` (and modern S3 added `If-None-Match` conditional puts in 2024!), yet historically S3 lacked atomic `put-if-absent` rename/CAS, so Iceberg delegates the single atomic `current_metadata_vN -> vN+1` swap cleanly to an ACID Catalog (like REST/BigLake/Glue) for zero-race multi-engine commits!',
          'Iceberg doesn’t use Parquet files—it stores all table rows inside the Catalog database.',
          'Catalogs store raw customer PII passwords.',
          'GCS/S3 forbid reading JSON files.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Iceberg stores all table data/manifests on cheap object storage (GCS/S3) and uses a tiny atomic CAS pointer swap (`v100.metadata.json -> v101.metadata.json`) in the **Catalog** so concurrent writers serialize cleanly and detect conflicts safely (whereas Delta historically used sequential `_delta_log/00000N.json` conditional put-if-absent—which needed DynamoDB/coordination on older S3!).',
          whyOptionsFail: [
            'Verified: Iceberg catalogs perform atomic metadata-pointer CAS swaps to serialize concurrent writers safely.',
            'Catalogs store only the single pointer to `metadata.json`; data and manifests live in GCS/S3.',
            'Unrelated.',
            'GCS/S3 serve JSON manifests freely.',
          ],
          interviewerFollowUp:
            'Contrast **Optimistic Concurrency Control (OCC)** in Iceberg/Delta: if Job A **appends** new partition `2026-03-31` while Job B **compacts (`OPTIMIZE`)** partition `2026-01-15`, does Job B abort or auto-rebase & commit cleanly?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Optimistic Concurrency Conflict (Blind Append vs Compaction)',
        scenarioPrompt:
          'Follow-up: Live streaming Job A appends new rows continuously every 30 seconds while background Job B runs `OPTIMIZE` compaction on historical files. Both finish within 2 seconds of each other. Why doesn’t Job B’s compaction fail or corrupt Job A’s fresh rows?',
        options: [
          'Because `OPTIMIZE` is a pure **data-file rewrite (no logical row changes)** touching only historical closed files—under OCC, Iceberg/Delta checks that Job A didn’t mutate the exact files Job B compacted, rebases Job B’s commit cleanly onto the new snapshot, and commits zero logical conflicts!',
          'Streaming Job A must pause for 2 hours during `OPTIMIZE`.',
          'Compaction locks the entire bucket with POSIX `flock`.',
          'Both jobs overwrite the exact same `part-000.parquet` file.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Iceberg/Delta OCC inspects **logical conflict scope** at commit time: `append` and disjoint `replace_data_files` (`OPTIMIZE`) do not overlap logically, so the catalog/transaction retry succeeds seamlessly without blocking writers!',
          whyOptionsFail: [
            'Verified: non-conflicting appends and `OPTIMIZE` file rewrites resolve cleanly under OCC without blocking streams.',
            'No downtime needed during background `OPTIMIZE`!',
            'Object stores have no POSIX `flock`.',
            'Files use unique UUID names; never overwritten in-place.',
          ],
          interviewerFollowUp:
            'When **DOES** an OCC `ConcurrentModificationException` legitimately abort one writer (e.g., two concurrent `DELETE`/`MERGE` jobs touching the same partition)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Z-Ordering vs Liquid Clustering',
        scenarioPrompt:
          'A 100 TB Delta/Iceberg table is filtered constantly by `customer_id`, `merchant_id`, **and** `event_date` equally. Traditional hierarchical sorting (`SORT BY customer_id, merchant_id`) helps `customer_id` queries but gives near-zero pruning for `WHERE merchant_id = ?`! What multi-dimensional layout solves both?',
        options: [
          '**Space-filling curves (Z-Ordering / Hilbert Curves / Databricks Liquid Clustering)**—interleaving bits of multiple columns so data locality is preserved across **all** clustered columns simultaneously, and Liquid Clustering updates incrementally without rewriting the whole partition!',
          'Sort alphabetically by row UUID.',
          'Duplicate the 100 TB table 3 times with 3 different sort orders.',
          'Store everything in CSV.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Z-Ordering / Hilbert Curves map multi-dimensional `(customer_id, merchant_id)` coordinates onto a 1D locality-preserving curve so queries filtering on *either* column skip huge fractions of files. Liquid Clustering improves on static Z-Order by clustering incrementally without rigid partition directories or full re-Z-Ordering.',
          whyOptionsFail: [
            'Verified: Z-Ordering / Hilbert / Liquid Clustering preserves multi-column locality simultaneously.',
            'Destroys pruning for all columns.',
            'Triples storage and ETL cost.',
            'Loses columnar pruning completely.',
          ],
          interviewerFollowUp:
            'Why does adding **more than 3–4 columns** into a single Z-Order curve sharply dilute pruning effectiveness for every column?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Schema Evolution by Field ID (Iceberg) vs Column Name',
        scenarioPrompt:
          'In plain Hive/Parquet, renaming column `qty` -> `quantity` breaks historical Parquet reads or returns `NULL` for old files (`qty` doesn’t exist in new schema)! Why does **Apache Iceberg** support safe column renames without rewriting a single Parquet file?',
        options: [
          'Iceberg tracks every column by an immutable **unique integer `field_id`** inside its metadata and Parquet headers—so renaming `qty` (`id=4`) to `quantity` (`id=4`) maps seamlessly across old and new files without touching data!',
          'Iceberg translates English column synonyms with an LLM at read time.',
          'Iceberg rewrites all 50 TB of Parquet immediately on `RENAME COLUMN`.',
          'Iceberg forbids renaming columns.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Plain Parquet/Hive matches columns by **name** or **position** (`dropping + re-adding` a column name resurrects zombie old data!). Iceberg binds every column to a never-reused integer **Field ID**, enabling instant safe renames, drops, and reordering without data rewrites or zombie columns.',
          whyOptionsFail: [
            'Verified: immutable Iceberg `field_id` tracking prevents zombie columns and makes renames metadata-only `O(1)`.',
            'Purely deterministic integer Field IDs.',
            'Zero data rewrite on rename.',
            'Iceberg supports full `ADD`, `DROP`, `RENAME`, `REORDER`, and safe type widening (`INT -> LONG`, `FLOAT -> DOUBLE`).',
          ],
          interviewerFollowUp:
            'Wait: explain that **"Zombie Column"** bug! What happens in plain Hive/Parquet if someone drops `status` and 6 months later adds a brand-new unrelated column also named `status`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Hudi Record Index for High-Frequency Random Upserts',
        scenarioPrompt:
          'You receive 100k CDC updates/sec updating random historical rows spanning **5 full years** of a 50 TB table (no date partition key on the CDC update payload!). Naive Spark `MERGE` scans all 50 TB to find which files hold those `user_id`s! What **Apache Hudi** (or Iceberg/Delta index) feature avoids scanning 50 TB?',
        options: [
          '**Hudi Bloom/Record-Level Index** (mapping `record_key -> exact file_id` in metadata/HBase/Metadata Table)—so `MERGE`/upsert touches **only the exact Parquet file groups containing updated keys** rather than scanning 50 TB!',
          'Running `SELECT *` before every `MERGE`.',
          'Dropping `user_id` primary keys.',
          'Partitioning by `user_id` (creating 100 million directories!).',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Without a key-to-file index, updating 1,000 scattered primary keys across 5 years forces scanning every partition! Hudi’s Record-Level Index (and Bloom index per file group) pinpoints the exact target files in milliseconds without a 50 TB scan.',
          whyOptionsFail: [
            'Verified: key-to-file indexing (Hudi Record/Bloom Index) avoids full-table scans on unpartitioned random CDC upserts.',
            'Full table scan every batch destroys SLAs.',
            'Breaks upserts.',
            '100M directories crashes object listing and creates 1-row files.',
          ],
          interviewerFollowUp:
            'In Delta Lake or BigQuery when CDC payloads lack the target table’s `order_date` partition key, how can a tiny **Key-to-Partition lookup map** (`order_id -> order_date`) mimic that same pruning optimization cleanly?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Iceberg Snapshot Expiration vs Metadata Bloat',
        scenarioPrompt:
          'A streaming Flink job commits to an Iceberg table every **30 seconds** (`2,880 snapshots/day = ~105,000 snapshots/month`), and nobody scheduled `expire_snapshots`! Within 2 months, **even reading 10 rows takes 4 minutes**! Why?',
        options: [
          'Without `expire_snapshots`, Iceberg’s `metadata.json` keeps growing to hundreds of MBs holding 200,000 historical snapshot pointers + millions of un-compacted tiny manifest files! Regular `expire_snapshots` + `rewrite_manifests` keeps metadata sub-second.',
          'Iceberg pauses queries permanently after 100,000 snapshots.',
          'Flink writes CSV inside `metadata.json`.',
          'Parquet files corrupt after 60 days.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Frequent streaming commits spawn thousands of tiny Avro manifest lists and giant `metadata.json` histories. Scheduling `expire_snapshots` (keeping e.g. last 7 days) + `rewrite_manifests` (merging small manifest files) keeps query planning sub-second.',
          whyOptionsFail: [
            'Verified: `expire_snapshots` + `rewrite_manifests` prevent metadata JSON/manifest sprawl on frequent streaming commits.',
            'Planning simply slows dramatically as metadata bloats.',
            'Metadata is JSON + Avro manifests.',
            'Data files stay valid.',
          ],
          interviewerFollowUp:
            'What Iceberg table property (`write.metadata.delete-after-commit.enabled` + `previous-versions-max`) also keeps `metadata.json` file accumulation tidy?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Multi-Table Transactions & Nessie/Catalog Tagging',
        scenarioPrompt:
          'In Data Engineering, single-table ACID (Iceberg/Delta) solves single-table partial writes—but what if a job must update **`fact_orders` AND `dim_customers` together atomically** so a BI join never sees a new order referencing an uncommitted customer?',
        options: [
          'Use a **Git-for-Data Multi-Table Catalog like Project Nessie** (or BigQuery Multi-Statement `BEGIN TRANSACTION ... COMMIT` / Snowflake multi-table transactions)—branching both tables, committing both atomically on merge, so readers see either both updates or neither!',
          'Iceberg alone automatically commits 2 separate tables atomically across S3 without a multi-table catalog.',
          'Sleep 5 seconds between writing the two tables.',
          'Put `fact_orders` and `dim_customers` inside one un-normalized CSV.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Standard Iceberg/Delta snapshots are scoped **per single table**! Achieving atomic cross-table visibility requires either a multi-table branching catalog (**Project Nessie / LakeFS**) committing a branch merge across tables, or a warehouse multi-table transaction (**BigQuery `BEGIN TRANSACTION`**).',
          whyOptionsFail: [
            'Verified: multi-table ACID requires Nessie/LakeFS branch merges or warehouse `BEGIN TRANSACTION`—single-table Iceberg snapshots do not span tables.',
            'Standard Iceberg commits are atomic *per individual table*.',
            'Timing gaps still expose inconsistent joins.',
            'Breaks dimensional modeling.',
          ],
          interviewerFollowUp:
            'How does **LakeFS / Project Nessie** also let you run a **CI/CD Staging Branch over 100 TB of Production Data** with zero physical copy?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Delta Transaction Log Checkpoints (00010.checkpoint.parquet)',
        scenarioPrompt:
          'Delta Lake writes `_delta_log/000000.json`, `000001.json`, ... `000100.json` on every commit. Why doesn’t reading commit #100,000 require parsing 100,000 separate JSON files from S3/GCS?',
        options: [
          'Every N commits (default every **10 commits**), Delta writes a compacted **Parquet Checkpoint file** (`000010.checkpoint.parquet`) summarizing active files up to that version—so readers read ONLY the latest Parquet checkpoint + the few JSON files since!',
          'Delta deletes JSON logs every 10 commits automatically.',
          'Delta caches all JSON files inside DNS.',
          'Readers read only the last 1 JSON file and guess the rest.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Delta’s `_last_checkpoint` pointer + periodic Parquet checkpoint summaries collapse 100,000 historical commits into 1 fast columnar Parquet read + `<10` incremental JSON deltas.',
          whyOptionsFail: [
            'Verified: periodic Parquet checkpoints collapse log replay to `O(1)` checkpoint + trailing JSON deltas.',
            'JSON logs stay until `logRetentionDuration` (default 30 days) expires.',
            'Nonsensical.',
            'Last 1 JSON only contains the latest commit’s delta, not full table file list.',
          ],
          interviewerFollowUp:
            'And notice why the Delta checkpoint itself is stored as **Parquet**: when a table has 500,000 active files and a query filters `WHERE date = "2026-03-31"`, what does Delta’s reader skip *inside the checkpoint Parquet file itself*?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Equality Deletes vs Position Deletes in Iceberg',
        scenarioPrompt:
          'In Apache Iceberg v2 streaming sinks (e.g. Flink CDC without reading target files first), writing a **Position Delete** requires knowing `(file_path, row_offset)` inside existing Parquet files, whereas writing an **Equality Delete** only records `user_id = 42`! What read-side cost penalty do Equality Deletes carry?',
        options: [
          'Equality Deletes make streaming writes blazing fast (no lookup!), **but** force *every downstream reader* to evaluate an anti-join across equality delete files for every subsequent Parquet scan until compacted! Position Deletes / Deletion Vectors are dramatically cheaper to read.',
          'Equality Deletes corrupt Parquet schemas.',
          'Position Deletes cannot delete rows.',
          'Equality Deletes work only on strings.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Equality deletes push lookup work onto read time (`O(readers * delete_files)`), whereas Position Deletes / Deletion Vectors (Iceberg v3 / Delta) resolve exact file offsets or bitmaps so readers skip deleted rows in O(1) bit-mask operations.',
          whyOptionsFail: [
            'Verified: Equality Deletes trade ultra-fast blind streaming writes for heavier read-time anti-joins until compacted.',
            'Schemas stay intact.',
            'Position Deletes are the standard fast read-side delete mechanism.',
            'Works on any key type.',
          ],
          interviewerFollowUp:
            'How do **Deletion Vectors** (bitmaps introduced in Delta Lake and standardized in Iceberg v3) improve even further over Iceberg v2 Position Delete Parquet files?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Time Travel Retention vs Compliance Cost',
        scenarioPrompt:
          'A team keeps **365 days of Time Travel** enabled on a 50 TB Iceberg/Delta table that gets heavily updated daily (never running `expire_snapshots` or `VACUUM`). What happens to storage cost?',
        options: [
          'Every overwritten/compacted historical Parquet file must remain stored on GCS/S3 for all 365 days—easily exploding storage **10x–30x** (`500 TB–1.5 PB`)! Keep operational Time Travel short (7–30 days) and use explicit tagged monthly snapshots/exports if long-term audit history is needed.',
          'Time Travel takes 0 bytes regardless of daily updates.',
          'Iceberg deletes old rows automatically after 24 hours.',
          'Compaction deletes Time Travel files immediately.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Time Travel relies on retaining superseded Parquet files! On churn-heavy tables (`OPTIMIZE` + `MERGE`), 365-day snapshot retention pins every single historical rewrite in GCS/S3. Keep operational Time Travel 7–14 days and archive tagged monthly checkpoints if needed.',
          whyOptionsFail: [
            'Verified: retaining un-vacuumed historical rewrites for 365 days multiplies cloud storage bills dramatically.',
            'Only untouched partitions take 0 extra bytes; rewritten/compacted files keep both old and new copies!',
            'Snapshot expiration runs only when scheduled.',
            'Compaction creates *new* compacted files while keeping *old* files alive until `VACUUM`/`expire_snapshots` runs!',
          ],
          interviewerFollowUp:
            'Notice that key detail in D: running **`OPTIMIZE`** by itself temporarily *increases* S3/GCS storage until **`VACUUM` / `expire_snapshots`** cleans up the un-compacted old tiny files!',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Iceberg Write Distribution Mode (Hash vs Range vs None)',
        scenarioPrompt:
          'A Flink/Spark streaming job writes to a partitioned Iceberg table (`partitionBy(days(ts), bucket(16, tenant))`) without sorting/shuffling by partition first (`write.distribution-mode = none`). Result: every writer task opens 16 bucket files per day! Which Iceberg table property prevents writer task small-file explosion?',
        options: [
          'Set `write.distribution-mode = "hash"` (or `"range"` when sorted) on the Iceberg table so Spark/Flink automatically shuffles incoming rows by partition key *before* opening Parquet writers!',
          'Set `write.format.default = "csv"`.',
          'Lower `write.target-file-size-bytes` to `1 MB`.',
          'Disable Iceberg manifests.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`write.distribution-mode = hash` / `range` instructs engines like Spark and Flink to cluster rows by target Iceberg partition/sort columns before file writing—eliminating `tasks × buckets` tiny-file sprawl and OOMing multi-writer tasks.',
          whyOptionsFail: [
            'Verified: `write.distribution-mode = hash/range` enforces pre-write clustering by partition.',
            'CSV doesn’t prevent file count explosion.',
            '1 MB files multiply small files 100x.',
            'Manifests are mandatory in Iceberg.',
          ],
          interviewerFollowUp:
            'What is the trade-off of `write.distribution-mode = hash` inside a very low-latency 10-second Flink streaming pipeline (adds a network shuffle step)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Delta Shallow Clone vs Deep Clone for Dev/QA',
        scenarioPrompt:
          'Data scientists want an isolated **read-write sandbox** copy of a 100 TB production Delta/Iceberg table to test feature mutations safely for 1 week. Why use **Shallow Clone** (`CREATE TABLE dev.feat SHALLOW CLONE prod.feat`) instead of Deep Clone?',
        options: [
          '**Shallow Clone** copies **only the metadata log** (`O(seconds)` and `~$0` extra storage!) referencing prod’s immutable Parquet files via copy-on-write—whereas Deep Clone physically copies all 100 TB of Parquet files.',
          'Shallow Clone copies all 100 TB twice for extra safety.',
          'Shallow Clone lets `dev` overwrite `prod` rows directly.',
          'Deep Clone disables Time Travel.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Shallow Clone creates an independent metadata log pointing to existing prod Parquet files (zero copy, instant spin-up, isolated dev mutations write only new delta files). Warning: running `VACUUM` on `prod` while `dev` shallow-clones reference prod’s files can break `dev` unless tracked/deep-cloned!',
          whyOptionsFail: [
            'Verified: Shallow Clone copies metadata only (`~seconds`, `~$0`), isolating dev writes via copy-on-write.',
            'That’s Deep Clone.',
            'Dev writes create new files in `dev`’s log, never mutating `prod`.',
            'Both support Time Travel.',
          ],
          interviewerFollowUp:
            'Watch out for that exact Shallow Clone gotcha mentioned above: why does running `VACUUM` on `prod` risk breaking `dev`’s Shallow Clone?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Delta UniForm / Iceberg Interop Bridge',
        scenarioPrompt:
          'Half your company runs Databricks **Delta Lake** (using Photon & Liquid Clustering), while the other half queries via **BigQuery BigLake Iceberg** and Snowflake. How can you maintain **one single copy of Parquet files** readable natively by both Delta AND Iceberg engines?',
        options: [
          'Enable **Delta Universal Format (UniForm)** on the Delta table—on every Delta commit, Databricks asynchronously generates lightweight **Apache Iceberg metadata** over the exact same immutable Parquet files without copying a single data byte (or use Apache XTable)!',
          'Run a nightly job converting 100 TB from Delta Parquet into a duplicate 100 TB Iceberg folder.',
          'Query Databricks REST APIs row-by-row from BigQuery.',
          'Convert the table to un-partitioned CSV.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Because Delta, Iceberg, and Hudi all store identical **Apache Parquet** data files underneath and differ only in metadata logs, **Delta UniForm** (and open-source **Apache XTable**) emits lightweight dual metadata pointers over one single physical Parquet dataset.',
          whyOptionsFail: [
            'Verified: Delta UniForm / Apache XTable translates metadata logs over a single shared Parquet data footprint.',
            'Doubles storage and introduces cross-engine sync lag.',
            'Impossible for TB-scale SQL.',
            'Destroys performance and ACID.',
          ],
          interviewerFollowUp:
            'Wait: under **Delta UniForm**, which engine remains the **Single Writer** (Delta vs Iceberg) so the two metadata logs never diverge?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Check Constraints & Data Quality at Lakehouse Commit',
        scenarioPrompt:
          'You want an invalid batch containing `negative_price = -50.0` or `NULL user_id` to **abort atomically at commit time** in Delta/Iceberg rather than corrupting the Silver table. What table-level feature enforces this?',
        options: [
          'Define explicit **`NOT NULL` + `CHECK` Constraints** (`ALTER TABLE silver.orders ADD CONSTRAINT valid_amt CHECK (amount >= 0)`) in Delta Lake (or Iceberg `NOT NULL` + Write-Audit-Publish branch gates) so any violating task fails the atomic transaction cleanly!',
          'Add a SQL comment `-- amount >= 0` in the table DDL.',
          'Rely on Parquet `min/max` stats to reject negatives.',
          'Check `amount >= 0` only inside Looker filters.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Delta `CHECK` constraints validate every written row inside the transaction engine before committing `_delta_log`, preventing bad upstream data from ever becoming visible in prod.',
          whyOptionsFail: [
            'Verified: table-level `NOT NULL` / `CHECK` constraints (or WAP staging tests) reject bad data atomically before commit.',
            'Comments aren’t enforced.',
            'Parquet stats record min=-50 happily without failing.',
            'Leaves corrupt data inside the Silver/Gold tables.',
          ],
          interviewerFollowUp:
            'Wait: if 1 row out of 10M violates `CHECK (amount >= 0)` in Delta, it aborts the whole batch—when do you want a **batch abort** vs **DLQ quarantine split**?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Change Data Feed (CDF) in Lakehouse Tables',
        scenarioPrompt:
          'Your Silver Delta/Iceberg table receives nightly `MERGE` upserts (`INSERT`s, `UPDATE`s, `DELETE`s). Downstream Gold tables only want to process **changed rows since yesterday’s snapshot** instead of re-reading 50 TB! What lakehouse feature exposes row-level `INSERT`/`UPDATE_PREIMAGE`/`UPDATE_POSTIMAGE`/`DELETE` deltas?',
        options: [
          'Enable **Delta Change Data Feed (`delta.enableChangeDataFeed = true`)** (or Iceberg incremental append/changelog scans / BigQuery `CHANGES()` TVF) and read incremental versions via `startingVersion` / `startingTimestamp`.',
          'Re-scan the whole 50 TB table every hour with `EXCEPT`.',
          'Query `_delta_log` manually in regex.',
          'Turn off `MERGE` and only use `CREATE OR REPLACE`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Change Data Feed records compact row-level change metadata for `UPDATE`/`DELETE`/`MERGE` commits so downstream consumers consume only incremental deltas in seconds.',
          whyOptionsFail: [
            'Verified: Change Data Feed / Iceberg changelog scans / BigQuery `CHANGES()` expose efficient incremental row deltas.',
            'Scans 100 TB unnecessarily.',
            'Logs track files, not individual updated row pre/post images.',
            'Breaks incremental CDC tracking.',
          ],
          interviewerFollowUp:
            'Careful with `VACUUM` + **Change Data Feed**: if `CDF` uses separate `_change_data` files for `UPDATE`/`DELETE`, what happens if you `VACUUM` past the downstream consumer’s `startingVersion`?',
        },
      },
    ],
  }),
];
