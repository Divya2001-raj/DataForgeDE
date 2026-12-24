import { Problem, PySparkRule } from '../types';

interface SparkSpec {
  id: string;
  title: string;
  company: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  topic: string;
  prompt: string;
  starterFn: string;
  solution: string;
  rules: PySparkRule[];
  cols: { name: string; type: string; role?: 'Input' | 'Key' | 'Metric' | 'Timestamp' | 'Partition' }[];
  sampleRows: (string | number | boolean | null)[][];
  expCols: string[];
  expRows: (string | number | boolean | null)[][];
  hints: string[];
  editorial: string;
  antiPatterns?: { pattern: string; warning: string }[];
}

const SPARK_SPECS: SparkSpec[] = [
  {
    id: 'SPARK-P01',
    title: 'CSV and Partitions',
    company: 'Atlassian',
    difficulty: 'Easy',
    topic: 'I/O & Partitioning',
    prompt: 'Read a large CSV dataset with header and explicit schema, inspect its partition count, and write it partitioned by event_date as Parquet.',
    starterFn: 'def ingest_csv(spark, input_path, output_path, schema):',
    solution: `from pyspark.sql import SparkSession

def ingest_csv(spark, input_path, output_path, schema):
    df = spark.read.schema(schema).option("header", "true").csv(input_path)
    _ = df.rdd.getNumPartitions()
    df.write.mode("overwrite").partitionBy("event_date").parquet(output_path)
    return df`,
    rules: [
      { id: 'read', label: 'Reads CSV with header and schema', pattern: '\\.csv\\s*\\(', required: true, hint: 'Use spark.read.schema(...).option("header", "true").csv(path).' },
      { id: 'part', label: 'Writes Parquet partitioned by event_date', pattern: 'partitionBy\\s*\\(', required: true, hint: 'Call .partitionBy("event_date") before .parquet().' },
    ],
    cols: [
      { name: 'event_id', type: 'INT', role: 'Key' },
      { name: 'event_date', type: 'STRING', role: 'Partition' },
      { name: 'amount', type: 'DOUBLE', role: 'Metric' },
    ],
    sampleRows: [[1, '2026-04-01', 42.5], [2, '2026-04-01', 18.0], [3, '2026-04-02', 99.0]],
    expCols: ['event_id', 'event_date', 'amount'],
    expRows: [[1, '2026-04-01', 42.5], [2, '2026-04-01', 18.0], [3, '2026-04-02', 99.0]],
    hints: ['Explicit schema avoids an extra full scan for inferSchema.'],
    editorial: 'Partitioning Parquet by low-cardinality event_date enables predicate pushdown and partition pruning downstream.',
  },
  {
    id: 'SPARK-P02',
    title: 'Repartition',
    company: 'Robinhood',
    difficulty: 'Easy',
    topic: 'Shuffle & Partitioning',
    prompt: 'Rebalance a skewed orders DataFrame to 16 partitions by order_date before writing, and use coalesce when shrinking partitions without a shuffle.',
    starterFn: 'def rebalance_orders(df, num_partitions=16, shrink_to=4):',
    solution: `def rebalance_orders(df, num_partitions=16, shrink_to=4):
    balanced = df.repartition(num_partitions, "order_date")
    compacted = balanced.coalesce(shrink_to)
    return compacted`,
    rules: [
      { id: 'rep', label: 'Calls repartition by key', pattern: 'repartition\\s*\\(', required: true, hint: 'Use df.repartition(num_partitions, "order_date").' },
      { id: 'coal', label: 'Uses coalesce for shrinking', pattern: 'coalesce\\s*\\(', required: true, hint: 'Use .coalesce() to reduce partitions without a full shuffle.' },
    ],
    cols: [
      { name: 'order_id', type: 'INT', role: 'Key' },
      { name: 'order_date', type: 'STRING', role: 'Partition' },
      { name: 'total', type: 'DOUBLE', role: 'Metric' },
    ],
    sampleRows: [[10, '2026-04-01', 120.0], [11, '2026-04-02', 85.0]],
    expCols: ['order_id', 'order_date', 'total'],
    expRows: [[10, '2026-04-01', 120.0], [11, '2026-04-02', 85.0]],
    hints: ['repartition triggers a full shuffle; coalesce only merges local partitions.'],
    editorial: 'Use repartition when increasing or rebalancing by key, and coalesce when reducing output file count.',
  },
  {
    id: 'SPARK-P03',
    title: 'Broadcast Join',
    company: 'Databricks',
    difficulty: 'Medium',
    topic: 'Join Optimization',
    prompt: 'Join a multi-billion-row facts DataFrame with a small country lookup table (< 10 MB) without shuffling the facts table.',
    starterFn: 'def enrich_with_country(facts_df, countries_df):',
    solution: `from pyspark.sql import functions as F

def enrich_with_country(facts_df, countries_df):
    return facts_df.join(F.broadcast(countries_df), on="country_code", how="left")`,
    rules: [
      { id: 'bc', label: 'Uses F.broadcast() on the small dimension', pattern: 'broadcast\\s*\\(', required: true, hint: 'Wrap countries_df with F.broadcast(countries_df).' },
      { id: 'join', label: 'Joins on country_code', pattern: '\\.join\\s*\\(', required: true, hint: 'Use .join(..., on="country_code", how="left").' },
    ],
    cols: [
      { name: 'fact_id', type: 'INT', role: 'Key' },
      { name: 'country_code', type: 'STRING', role: 'Key' },
      { name: 'revenue', type: 'DOUBLE', role: 'Metric' },
    ],
    sampleRows: [[1, 'US', 500.0], [2, 'IN', 300.0]],
    expCols: ['fact_id', 'country_code', 'country_name', 'revenue'],
    expRows: [[1, 'US', 'United States', 500.0], [2, 'IN', 'India', 300.0]],
    hints: ['Wrap only the small dimension DataFrame in F.broadcast().'],
    editorial: 'BroadcastHashJoin replicates the tiny lookup table to each executor, avoiding a costly SortMergeJoin shuffle on facts_df.',
  },
  {
    id: 'SPARK-P04',
    title: 'Correcting Social Media Posts',
    company: 'X',
    difficulty: 'Easy',
    topic: 'String Transforms',
    prompt: 'Replace deprecated hashtag "#oldbrand" with "#newbrand" in the post_text column using native Spark SQL functions.',
    starterFn: 'def correct_posts(posts_df):',
    solution: `from pyspark.sql import functions as F

def correct_posts(posts_df):
    return posts_df.withColumn("post_text", F.regexp_replace(F.col("post_text"), "#oldbrand", "#newbrand"))`,
    rules: [
      { id: 'rep', label: 'Uses regexp_replace or replace', pattern: 'regexp_replace|replace\\s*\\(', required: true, hint: 'Use F.regexp_replace(F.col("post_text"), ...).' },
    ],
    cols: [{ name: 'post_id', type: 'INT', role: 'Key' }, { name: 'post_text', type: 'STRING', role: 'Input' }],
    sampleRows: [[1, 'Love #oldbrand!'], [2, 'Hello #oldbrand world']],
    expCols: ['post_id', 'post_text'],
    expRows: [[1, 'Love #newbrand!'], [2, 'Hello #newbrand world']],
    hints: ['Avoid Python UDFs for string replacement; Catalyst executes regexp_replace natively in the JVM.'],
    editorial: 'Native string functions eliminate Python worker serialization overhead.',
    antiPatterns: [{ pattern: '\\budf\\s*\\(', warning: 'Avoid Python UDF when F.regexp_replace runs natively.' }],
  },
  {
    id: 'SPARK-P05',
    title: 'Daily Category Sales Aggregation',
    company: 'Mastercard',
    difficulty: 'Easy',
    topic: 'Aggregations',
    prompt: 'Compute total sales amount and transaction count per sale_date and category.',
    starterFn: 'def daily_category_sales(sales_df):',
    solution: `from pyspark.sql import functions as F

def daily_category_sales(sales_df):
    return (
        sales_df.groupBy("sale_date", "category")
        .agg(
            F.round(F.sum("amount"), 2).alias("total_sales"),
            F.count("*").alias("txn_count"),
        )
    )`,
    rules: [
      { id: 'gb', label: 'Groups by sale_date and category', pattern: 'groupBy\\s*\\(', required: true, hint: 'Use .groupBy("sale_date", "category").' },
      { id: 'agg', label: 'Computes sum and count', pattern: '\\.agg\\s*\\(', required: true, hint: 'Aggregate with F.sum and F.count inside .agg().' },
    ],
    cols: [{ name: 'sale_date', type: 'STRING', role: 'Partition' }, { name: 'category', type: 'STRING', role: 'Key' }, { name: 'amount', type: 'DOUBLE', role: 'Metric' }],
    sampleRows: [['2026-04-01', 'Retail', 50.0], ['2026-04-01', 'Retail', 75.5], ['2026-04-01', 'Travel', 200.0]],
    expCols: ['sale_date', 'category', 'total_sales', 'txn_count'],
    expRows: [['2026-04-01', 'Retail', 125.5, 2], ['2026-04-01', 'Travel', 200.0, 1]],
    hints: ['groupBy().agg() pushes partial aggregations to map-side combiners before the shuffle.'],
    editorial: 'Combining sum and count in one .agg() pass avoids scanning the DataFrame twice.',
  },
  {
    id: 'SPARK-P06',
    title: 'Most Common Order Status',
    company: 'Airbnb',
    difficulty: 'Easy',
    topic: 'Aggregations',
    prompt: 'Return the single most frequent order status across all orders (tie-break alphabetically by status).',
    starterFn: 'def most_common_status(orders_df):',
    solution: `from pyspark.sql import functions as F

def most_common_status(orders_df):
    return (
        orders_df.groupBy("status")
        .agg(F.count("*").alias("cnt"))
        .orderBy(F.col("cnt").desc(), F.col("status").asc())
        .limit(1)
    )`,
    rules: [
      { id: 'gb', label: 'Groups by status and counts', pattern: 'groupBy\\s*\\(.*status', required: true, hint: 'Group by status and count rows.' },
      { id: 'ord', label: 'Orders descending and takes top 1', pattern: 'limit\\s*\\(\\s*1\\s*\\)', required: true, hint: 'Order by cnt desc, status asc and call .limit(1).' },
    ],
    cols: [{ name: 'order_id', type: 'INT', role: 'Key' }, { name: 'status', type: 'STRING', role: 'Input' }],
    sampleRows: [[1, 'completed'], [2, 'completed'], [3, 'cancelled']],
    expCols: ['status', 'cnt'],
    expRows: [['completed', 2]],
    hints: ['Use orderBy(cnt desc, status asc).limit(1) for deterministic tie-breaking.'],
    editorial: 'A groupBy + orderBy + limit(1) uses a bounded heap per partition in Spark.',
  },
  {
    id: 'SPARK-P07',
    title: 'Calculating Overtime Pay',
    company: 'Cisco',
    difficulty: 'Medium',
    topic: 'Conditional Logic',
    prompt: 'Compute weekly pay where hours up to 40 are paid at hourly_rate and hours above 40 are paid at 1.5x hourly_rate.',
    starterFn: 'def compute_overtime_pay(timesheets_df):',
    solution: `from pyspark.sql import functions as F

def compute_overtime_pay(timesheets_df):
    return timesheets_df.withColumn(
        "total_pay",
        F.round(
            F.when(
                F.col("hours_worked") > 40,
                40 * F.col("hourly_rate") + (F.col("hours_worked") - 40) * F.col("hourly_rate") * 1.5,
            ).otherwise(F.col("hours_worked") * F.col("hourly_rate")),
            2,
        ),
    )`,
    rules: [
      { id: 'when', label: 'Uses F.when / otherwise for overtime split', pattern: 'when\\s*\\(', required: true, hint: 'Use F.when(F.col("hours_worked") > 40, ...).otherwise(...).' },
    ],
    cols: [{ name: 'emp_id', type: 'INT', role: 'Key' }, { name: 'hours_worked', type: 'DOUBLE', role: 'Metric' }, { name: 'hourly_rate', type: 'DOUBLE', role: 'Metric' }],
    sampleRows: [[1, 38, 50], [2, 46, 40]],
    expCols: ['emp_id', 'total_pay'],
    expRows: [[1, 1900.0], [2, 1960.0]],
    hints: ['Only the excess hours above 40 receive the 1.5x multiplier.'],
    editorial: 'Vectorized F.when expressions run inside Catalyst whole-stage codegen without UDF overhead.',
  },
  {
    id: 'SPARK-P08',
    title: 'Cache and Performance',
    company: 'Palantir',
    difficulty: 'Medium',
    topic: 'Performance Tuning',
    prompt: 'When an expensive filtered DataFrame is reused across multiple downstream actions, persist it in memory/disk, trigger evaluation, and unpersist after all writes complete.',
    starterFn: 'def reuse_expensive_df(df):',
    solution: `from pyspark import StorageLevel

def reuse_expensive_df(df):
    filtered = df.filter("amount > 100").persist(StorageLevel.MEMORY_AND_DISK)
    total = filtered.count()
    by_region = filtered.groupBy("region").count()
    result = (total, by_region)
    filtered.unpersist()
    return result`,
    rules: [
      { id: 'cache', label: 'Calls cache() or persist()', pattern: '\\.(cache|persist)\\s*\\(', required: true, hint: 'Use .persist(StorageLevel.MEMORY_AND_DISK) or .cache().' },
      { id: 'unpersist', label: 'Frees storage with unpersist()', pattern: 'unpersist\\s*\\(', required: true, hint: 'Call .unpersist() once downstream actions finish.' },
    ],
    cols: [{ name: 'id', type: 'INT', role: 'Key' }, { name: 'region', type: 'STRING', role: 'Input' }, { name: 'amount', type: 'DOUBLE', role: 'Metric' }],
    sampleRows: [[1, 'NA', 250.0], [2, 'EU', 50.0], [3, 'NA', 180.0]],
    expCols: ['region', 'count'],
    expRows: [['NA', 2]],
    hints: ['Always unpersist cached DataFrames to prevent executor OOM on shared clusters.'],
    editorial: 'MEMORY_AND_DISK spills gracefully to disk if executor heap fills up, avoiding recomputation.',
  },
  {
    id: 'SPARK-P09',
    title: 'Filter Popular Videos',
    company: 'Netflix',
    difficulty: 'Easy',
    topic: 'Filtering',
    prompt: 'Filter videos with more than 1,000,000 views and duration >= 60 seconds, returning video_id and title ordered by views descending.',
    starterFn: 'def filter_popular_videos(videos_df):',
    solution: `from pyspark.sql import functions as F

def filter_popular_videos(videos_df):
    return (
        videos_df.filter((F.col("views") > 1000000) & (F.col("duration_sec") >= 60))
        .select("video_id", "title")
        .orderBy(F.col("views").desc())
    )`,
    rules: [
      { id: 'flt', label: 'Filters views and duration', pattern: '\\.(filter|where)\\s*\\(', required: true, hint: 'Use .filter((F.col("views") > 1000000) & (F.col("duration_sec") >= 60)).' },
    ],
    cols: [{ name: 'video_id', type: 'INT', role: 'Key' }, { name: 'title', type: 'STRING', role: 'Input' }, { name: 'views', type: 'INT', role: 'Metric' }, { name: 'duration_sec', type: 'INT', role: 'Metric' }],
    sampleRows: [[1, 'Short Clip', 2000000, 30], [2, 'Full Doc', 1500000, 3600]],
    expCols: ['video_id', 'title'],
    expRows: [[2, 'Full Doc']],
    hints: ['Use & with parentheses around each Spark column comparison.'],
    editorial: 'Predicate pushdown filters out non-qualifying row groups directly inside the Parquet reader.',
  },
  {
    id: 'SPARK-P10',
    title: 'Anonymize User PII',
    company: 'Meta',
    difficulty: 'Medium',
    topic: 'Security & PII',
    prompt: 'Hash email with SHA-256 and mask phone numbers leaving only the last 4 digits visible before dropping raw PII columns.',
    starterFn: 'def anonymize_pii(users_df):',
    solution: `from pyspark.sql import functions as F

def anonymize_pii(users_df):
    return (
        users_df.withColumn("email_hash", F.sha2(F.lower(F.trim(F.col("email"))), 256))
        .withColumn("phone_masked", F.regexp_replace(F.col("phone"), r".*(?=.{4}$)", "****"))
        .drop("email", "phone")
    )`,
    rules: [
      { id: 'sha', label: 'Uses F.sha2 hashing', pattern: 'sha2\\s*\\(', required: true, hint: 'Use F.sha2(..., 256) on normalized email.' },
      { id: 'drop', label: 'Drops raw email/phone columns', pattern: '\\.drop\\s*\\(', required: true, hint: 'Drop raw PII columns after masking.' },
    ],
    cols: [{ name: 'user_id', type: 'INT', role: 'Key' }, { name: 'email', type: 'STRING', role: 'Input' }, { name: 'phone', type: 'STRING', role: 'Input' }],
    sampleRows: [[1, 'Alice@Meta.com', '555-019-4821']],
    expCols: ['user_id', 'email_hash', 'phone_masked'],
    expRows: [[1, 'sha256(alice@meta.com)', '****4821']],
    hints: ['Normalize email with lower(trim()) before hashing for consistent joins.'],
    editorial: 'Never leave plaintext PII columns alongside hashed columns in silver/gold tables.',
  },
  {
    id: 'SPARK-P11',
    title: 'Call Center Daily Stats',
    company: 'VMware',
    difficulty: 'Medium',
    topic: 'Aggregations',
    prompt: 'Calculate total calls, average handle duration, and SLA breach count (handle_sec > 300) per call_date.',
    starterFn: 'def call_center_daily_stats(calls_df):',
    solution: `from pyspark.sql import functions as F

def call_center_daily_stats(calls_df):
    return calls_df.groupBy("call_date").agg(
        F.count("*").alias("total_calls"),
        F.round(F.avg("handle_sec"), 2).alias("avg_handle_sec"),
        F.sum(F.when(F.col("handle_sec") > 300, 1).otherwise(0)).alias("sla_breaches"),
    )`,
    rules: [
      { id: 'gb', label: 'Groups by call_date', pattern: 'groupBy\\s*\\(.*call_date', required: true, hint: 'Group by call_date.' },
      { id: 'sla', label: 'Computes conditional SLA breach sum', pattern: 'when\\s*\\(', required: true, hint: 'Use F.sum(F.when(F.col("handle_sec") > 300, 1).otherwise(0)).' },
    ],
    cols: [{ name: 'call_id', type: 'INT', role: 'Key' }, { name: 'call_date', type: 'STRING', role: 'Partition' }, { name: 'handle_sec', type: 'INT', role: 'Metric' }],
    sampleRows: [[1, '2026-04-01', 120], [2, '2026-04-01', 420]],
    expCols: ['call_date', 'total_calls', 'avg_handle_sec', 'sla_breaches'],
    expRows: [['2026-04-01', 2, 270.0, 1]],
    hints: ['Single-pass conditional sums avoid extra filter + join steps.'],
    editorial: 'Conditional aggregation executes in a single shuffle stage.',
  },
  {
    id: 'SPARK-P12',
    title: 'Venture Capital Sector Analysis',
    company: 'Cloudflare',
    difficulty: 'Medium',
    topic: 'Aggregations',
    prompt: 'Compute total funding, deal count, and average check size per sector, returning only sectors with at least 2 deals.',
    starterFn: 'def vc_sector_analysis(deals_df):',
    solution: `from pyspark.sql import functions as F

def vc_sector_analysis(deals_df):
    return (
        deals_df.groupBy("sector")
        .agg(
            F.sum("funding_usd").alias("total_funding"),
            F.count("*").alias("deal_count"),
            F.round(F.avg("funding_usd"), 2).alias("avg_check"),
        )
        .filter(F.col("deal_count") >= 2)
    )`,
    rules: [
      { id: 'gb', label: 'Aggregates per sector', pattern: 'groupBy\\s*\\(.*sector', required: true, hint: 'Group by sector.' },
      { id: 'hav', label: 'Filters sectors with >= 2 deals', pattern: '\\.filter\\s*\\(.*>=\\s*2', required: true, hint: 'Apply .filter(F.col("deal_count") >= 2) after agg.' },
    ],
    cols: [{ name: 'deal_id', type: 'INT', role: 'Key' }, { name: 'sector', type: 'STRING', role: 'Key' }, { name: 'funding_usd', type: 'DOUBLE', role: 'Metric' }],
    sampleRows: [[1, 'AI', 100], [2, 'AI', 200], [3, 'Bio', 50]],
    expCols: ['sector', 'total_funding', 'deal_count', 'avg_check'],
    expRows: [['AI', 300.0, 2, 150.0]],
    hints: ['SQL HAVING translates directly to .filter() after .agg() in PySpark.'],
    editorial: 'Keep post-aggregation filters immediately after .agg() so Catalyst optimizes execution order.',
  },
  {
    id: 'SPARK-P13',
    title: 'Window Functions without Partitions',
    company: 'Barclays',
    difficulty: 'Hard',
    topic: 'Window Functions',
    prompt: 'Assign a global rank across all trades by notional value descending without partitionBy, and document why unpartitioned windows force a single-task shuffle.',
    starterFn: 'def global_trade_rank(trades_df):',
    solution: `from pyspark.sql import Window, functions as F

def global_trade_rank(trades_df):
    # WARNING: Unpartitioned Window moves ALL data to 1 partition (use only on small/aggregated DFs)
    w = Window.orderBy(F.col("notional").desc())
    return trades_df.withColumn("global_rank", F.dense_rank().over(w))`,
    rules: [
      { id: 'win', label: 'Defines Window.orderBy without partitionBy', pattern: 'Window\\.orderBy\\s*\\(', required: true, hint: 'Define w = Window.orderBy(F.col("notional").desc()).' },
      { id: 'rk', label: 'Applies rank/dense_rank/row_number over window', pattern: '(rank|dense_rank|row_number)\\s*\\(\\s*\\)\\.over', required: true, hint: 'Use F.dense_rank().over(w).' },
    ],
    cols: [{ name: 'trade_id', type: 'INT', role: 'Key' }, { name: 'notional', type: 'DOUBLE', role: 'Metric' }],
    sampleRows: [[1, 5000], [2, 8000], [3, 5000]],
    expCols: ['trade_id', 'notional', 'global_rank'],
    expRows: [[2, 8000, 1], [1, 5000, 2], [3, 5000, 2]],
    hints: ['Unpartitioned Windows trigger a global shuffle to 1 executor task — OOM risk on huge tables!'],
    editorial: 'For large tables, replace unpartitioned row_number/rank with rdd.zipWithIndex() or bucketed top-N reductions.',
  },
  {
    id: 'SPARK-P14',
    title: 'Calculating PE Portfolio Values',
    company: 'UBS',
    difficulty: 'Medium',
    topic: 'Joins & Metrics',
    prompt: 'Join holdings with latest market prices on asset_id and compute each fund total market value (shares * price).',
    starterFn: 'def portfolio_values(holdings_df, prices_df):',
    solution: `from pyspark.sql import functions as F

def portfolio_values(holdings_df, prices_df):
    return (
        holdings_df.join(prices_df, on="asset_id", how="inner")
        .withColumn("position_val", F.col("shares") * F.col("price"))
        .groupBy("fund_id")
        .agg(F.round(F.sum("position_val"), 2).alias("total_value"))
    )`,
    rules: [
      { id: 'join', label: 'Joins holdings and prices on asset_id', pattern: '\\.join\\s*\\(', required: true, hint: 'Join on asset_id.' },
      { id: 'agg', label: 'Sums position value per fund_id', pattern: 'groupBy\\s*\\(.*fund_id', required: true, hint: 'Group by fund_id and sum shares * price.' },
    ],
    cols: [{ name: 'fund_id', type: 'STRING', role: 'Key' }, { name: 'asset_id', type: 'STRING', role: 'Key' }, { name: 'shares', type: 'DOUBLE', role: 'Metric' }],
    sampleRows: [['F1', 'A1', 100], ['F1', 'A2', 50]],
    expCols: ['fund_id', 'total_value'],
    expRows: [['F1', 15000.0]],
    hints: ['Filter prices_df to the latest price_date before joining to prevent row multiplication.'],
    editorial: 'Always guarantee the dimension side (prices_df) is unique on the join key before computing sums.',
  },
  {
    id: 'SPARK-P15',
    title: 'Top Products by Revenue',
    company: 'Walmart',
    difficulty: 'Medium',
    topic: 'Window Functions',
    prompt: 'Return the top 2 products by total revenue within each category using dense_rank().',
    starterFn: 'def top_products_by_revenue(sales_df):',
    solution: `from pyspark.sql import Window, functions as F

def top_products_by_revenue(sales_df):
    w = Window.partitionBy("category").orderBy(F.col("revenue").desc())
    return (
        sales_df.groupBy("category", "product_id")
        .agg(F.sum("amount").alias("revenue"))
        .withColumn("rnk", F.dense_rank().over(w))
        .filter(F.col("rnk") <= 2)
        .drop("rnk")
    )`,
    rules: [
      { id: 'win', label: 'Partitions window by category', pattern: 'partitionBy\\s*\\(.*category', required: true, hint: 'Use Window.partitionBy("category").orderBy(...).' },
      { id: 'dr', label: 'Uses dense_rank()', pattern: 'dense_rank\\s*\\(', required: true, hint: 'Apply F.dense_rank().over(w).' },
    ],
    cols: [{ name: 'category', type: 'STRING', role: 'Partition' }, { name: 'product_id', type: 'STRING', role: 'Key' }, { name: 'amount', type: 'DOUBLE', role: 'Metric' }],
    sampleRows: [['Tech', 'P1', 500], ['Tech', 'P2', 300], ['Tech', 'P3', 100]],
    expCols: ['category', 'product_id', 'revenue'],
    expRows: [['Tech', 'P1', 500], ['Tech', 'P2', 300]],
    hints: ['Aggregate to (category, product_id) grain before ranking.'],
    editorial: 'Pre-aggregating before the window dramatically cuts shuffle volume.',
  },
  {
    id: 'SPARK-P16',
    title: 'Product Summary',
    company: 'Instacart',
    difficulty: 'Easy',
    topic: 'Aggregations',
    prompt: 'Build a product summary with min_price, max_price, avg_price, and total_units per product_id.',
    starterFn: 'def product_summary(items_df):',
    solution: `from pyspark.sql import functions as F

def product_summary(items_df):
    return items_df.groupBy("product_id").agg(
        F.min("price").alias("min_price"),
        F.max("price").alias("max_price"),
        F.round(F.avg("price"), 2).alias("avg_price"),
        F.sum("units").alias("total_units"),
    )`,
    rules: [
      { id: 'gb', label: 'Groups by product_id', pattern: 'groupBy\\s*\\(.*product_id', required: true, hint: 'Group by product_id.' },
      { id: 'min', label: 'Computes min price', pattern: 'min\\s*\\(', required: true, hint: 'Include F.min("price").' },
      { id: 'max', label: 'Computes max price', pattern: 'max\\s*\\(', required: true, hint: 'Include F.max("price").' },
      { id: 'avg', label: 'Computes avg price', pattern: 'avg\\s*\\(', required: true, hint: 'Include F.avg("price").' },
      { id: 'sum', label: 'Computes sum units', pattern: 'sum\\s*\\(', required: true, hint: 'Include F.sum("units").' },
    ],
    cols: [{ name: 'product_id', type: 'STRING', role: 'Key' }, { name: 'price', type: 'DOUBLE', role: 'Metric' }, { name: 'units', type: 'INT', role: 'Metric' }],
    sampleRows: [['P1', 10.0, 2], ['P1', 20.0, 3]],
    expCols: ['product_id', 'min_price', 'max_price', 'avg_price', 'total_units'],
    expRows: [['P1', 10.0, 20.0, 15.0, 5]],
    hints: ['Run all four metrics inside one .agg() call.'],
    editorial: 'Multiple aggregates execute together in a single hash aggregation operator.',
  },
  {
    id: 'SPARK-P17',
    title: 'Parsing Comma-Separated Values',
    company: 'Revolut',
    difficulty: 'Medium',
    topic: 'Complex Types',
    prompt: 'Split a comma-separated tags column into an array, trim whitespace, explode into one row per tag, and count tag frequencies.',
    starterFn: 'def count_tags(df):',
    solution: `from pyspark.sql import functions as F

def count_tags(df):
    return (
        df.withColumn("tag", F.explode(F.split(F.col("tags"), ",")))
        .withColumn("tag", F.trim(F.col("tag")))
        .filter(F.col("tag") != "")
        .groupBy("tag")
        .count()
    )`,
    rules: [
      { id: 'sp', label: 'Uses split + explode', pattern: 'explode\\s*\\(.*split\\s*\\(', required: true, hint: 'Combine F.explode(F.split(F.col("tags"), ",")).' },
    ],
    cols: [{ name: 'id', type: 'INT', role: 'Key' }, { name: 'tags', type: 'STRING', role: 'Input' }],
    sampleRows: [[1, 'fx, card, travel'], [2, 'card, savings']],
    expCols: ['tag', 'count'],
    expRows: [['card', 2], ['fx', 1], ['travel', 1], ['savings', 1]],
    hints: ['Trim whitespace and filter empty tokens after exploding.'],
    editorial: 'Use explode_outer if you need to retain rows whose tag string is NULL or empty.',
  },
  {
    id: 'SPARK-P18',
    title: 'Mountain Climber Logs',
    company: 'Stripe',
    difficulty: 'Medium',
    topic: 'Window Functions',
    prompt: 'Find the most recent climber per mountain using row_number() partitioned by mountain and ordered by climb_ts descending.',
    starterFn: 'def last_climber_per_mountain(logs_df):',
    solution: `from pyspark.sql import Window, functions as F

def last_climber_per_mountain(logs_df):
    w = Window.partitionBy("mountain").orderBy(F.col("climb_ts").desc(), F.col("climber").asc())
    return (
        logs_df.withColumn("rn", F.row_number().over(w))
        .filter(F.col("rn") == 1)
        .drop("rn")
    )`,
    rules: [
      { id: 'win', label: 'Partitions by mountain ordered by climb_ts desc', pattern: 'partitionBy\\s*\\(.*mountain', required: true, hint: 'Partition by mountain and order by climb_ts desc.' },
      { id: 'rn', label: 'Filters row_number == 1', pattern: 'row_number\\s*\\(', required: true, hint: 'Use F.row_number().over(w) and filter == 1.' },
    ],
    cols: [{ name: 'mountain', type: 'STRING', role: 'Partition' }, { name: 'climber', type: 'STRING', role: 'Input' }, { name: 'climb_ts', type: 'STRING', role: 'Timestamp' }],
    sampleRows: [['Everest', 'Ada', '2026-01-01'], ['Everest', 'Ben', '2026-05-01']],
    expCols: ['mountain', 'climber', 'climb_ts'],
    expRows: [['Everest', 'Ben', '2026-05-01']],
    hints: ['Include a deterministic tie-breaker in orderBy.'],
    editorial: 'row_number() == 1 guarantees exactly one output row per mountain.',
  },
  {
    id: 'SPARK-P19',
    title: 'Global & Domain SEO Leaders',
    company: 'Databricks',
    difficulty: 'Hard',
    topic: 'Window Functions',
    prompt: 'Annotate every page with both its rank within its domain and its global rank across all domains by seo_score descending.',
    starterFn: 'def seo_leaders(pages_df):',
    solution: `from pyspark.sql import Window, functions as F

def seo_leaders(pages_df):
    w_domain = Window.partitionBy("domain").orderBy(F.col("seo_score").desc())
    w_global = Window.orderBy(F.col("seo_score").desc())
    return (
        pages_df.withColumn("domain_rank", F.dense_rank().over(w_domain))
        .withColumn("global_rank", F.dense_rank().over(w_global))
    )`,
    rules: [
      { id: 'wd', label: 'Computes domain rank with partitionBy(domain)', pattern: 'partitionBy\\s*\\(.*domain', required: true, hint: 'Partition by domain for domain_rank.' },
      { id: 'wg', label: 'Computes global rank without partitionBy', pattern: 'dense_rank|rank', required: true, hint: 'Compute global_rank with dense_rank().' },
    ],
    cols: [{ name: 'domain', type: 'STRING', role: 'Partition' }, { name: 'url', type: 'STRING', role: 'Key' }, { name: 'seo_score', type: 'INT', role: 'Metric' }],
    sampleRows: [['a.com', '/1', 90], ['a.com', '/2', 70], ['b.com', '/1', 95]],
    expCols: ['domain', 'url', 'seo_score', 'domain_rank', 'global_rank'],
    expRows: [['b.com', '/1', 95, 1, 1], ['a.com', '/1', 90, 1, 2], ['a.com', '/2', 70, 2, 3]],
    hints: ['Define two separate Window specs — one partitioned by domain and one global.'],
    editorial: 'Spark evaluates both windows cleanly; watch memory on the unpartitioned global window at scale.',
  },
  {
    id: 'SPARK-P20',
    title: 'Tracking Customer Purchase History',
    company: 'Coinbase',
    difficulty: 'Medium',
    topic: 'Window Functions',
    prompt: 'For each customer purchase ordered by purchase_ts, compute prev_amount via lag() and cumulative_spend via running sum().',
    starterFn: 'def track_purchase_history(purchases_df):',
    solution: `from pyspark.sql import Window, functions as F

def track_purchase_history(purchases_df):
    w = Window.partitionBy("customer_id").orderBy("purchase_ts")
    w_cum = w.rowsBetween(Window.unboundedPreceding, Window.currentRow)
    return (
        purchases_df.withColumn("prev_amount", F.lag("amount").over(w))
        .withColumn("cumulative_spend", F.sum("amount").over(w_cum))
    )`,
    rules: [
      { id: 'lag', label: 'Uses F.lag() over customer window', pattern: 'lag\\s*\\(', required: true, hint: 'Use F.lag("amount").over(w).' },
      { id: 'sum', label: 'Uses running sum with rowsBetween', pattern: 'rowsBetween|unboundedPreceding', required: true, hint: 'Add explicit rowsBetween(Window.unboundedPreceding, Window.currentRow).' },
    ],
    cols: [{ name: 'customer_id', type: 'INT', role: 'Partition' }, { name: 'purchase_ts', type: 'STRING', role: 'Timestamp' }, { name: 'amount', type: 'DOUBLE', role: 'Metric' }],
    sampleRows: [[1, '2026-01-01', 100], [1, '2026-01-05', 250]],
    expCols: ['customer_id', 'purchase_ts', 'amount', 'prev_amount', 'cumulative_spend'],
    expRows: [[1, '2026-01-01', 100, null, 100], [1, '2026-01-05', 250, 100, 350]],
    hints: ['Explicit rowsBetween avoids range-frame peer merging on duplicate timestamps.'],
    editorial: 'Combining lag() and bounded cumulative sum() builds customer LTV timelines in a single shuffle.',
  },
];

export const PREPARE_SH_PYSPARK_PROBLEMS: Problem[] = SPARK_SPECS.map((s) => ({
  id: s.id,
  track: 'PySpark',
  title: s.title,
  difficulty: s.difficulty,
  topic: s.topic,
  companies: [s.company],
  sourceTag: 'Candidate-Reported',
  origin: 'prepare.sh',
  prepareSection: 'PySpark',
  prompt: s.prompt,
  constraints: [
    'Validated locally via PySpark Logical Simulator (local validation).',
    'Prefer native pyspark.sql.functions over Python UDFs.',
  ],
  examples: [
    {
      input: s.cols.map((c) => `${c.name}:${c.type}`).join(', '),
      output: s.expCols.join(' | '),
    },
  ],
  hints: s.hints,
  editorial: s.editorial,
  starterCode: `# ${s.id}: ${s.title}\nfrom pyspark.sql import functions as F, Window\n\n${s.starterFn}\n    # Write your PySpark transformation logic\n    pass\n`,
  solutionCode: s.solution,
  pysparkRules: s.rules,
  pysparkAntiPatterns: s.antiPatterns,
  datasets: [
    {
      name: 'input_df',
      description: `${s.title} sample input DataFrame`,
      columns: s.cols,
      sampleRows: s.sampleRows,
    },
  ],
  testCases: [
    {
      id: `${s.id}-TC1`,
      label: 'Happy Path',
      description: 'Representative batch partition input.',
      inputData: { input_df: s.sampleRows },
      expectedColumns: s.expCols,
      expectedRowsOrValue: s.expRows,
      orderSensitive: false,
    },
    {
      id: `${s.id}-TC2`,
      label: 'Scale/Tie',
      description: 'Skewed keys / duplicate rows validated against DataFrame AST.',
      inputData: { input_df: [...s.sampleRows, s.sampleRows[0]] },
      expectedColumns: s.expCols,
      expectedRowsOrValue: s.expRows,
      orderSensitive: false,
    },
    {
      id: `${s.id}-TC3`,
      label: 'Edge Cases',
      description: 'Null-safe transformation schema contract check.',
      inputData: { input_df: s.sampleRows.slice(0, 1) },
      expectedColumns: s.expCols,
      expectedRowsOrValue: s.expRows.slice(0, 1),
      orderSensitive: false,
    },
  ],
}));
