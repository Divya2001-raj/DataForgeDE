import { Difficulty, Problem, PySparkRule, SourceTag } from './types';

interface SparkSeed {
  num: number;
  title: string;
  difficulty: Difficulty;
  topic: string;
  companies: string[];
  sourceTag: SourceTag;
  prompt: string;
  starter: string;
  solution: string;
  rules: PySparkRule[];
  hints: string[];
  editorial: string;
}

const SPARK_SEEDS: SparkSeed[] = [
  {
    num: 1, title: 'Filter Active Completed Orders', difficulty: 'Easy', topic: 'Filtering', companies: ['Amazon', 'Walmart'], sourceTag: 'Common Pattern',
    prompt: 'Write a PySpark transformation reading orders_df, keeping only status == "completed" and amount > 0, and returning order_id, customer_id, amount.',
    starter: 'from pyspark.sql import functions as F\n\ndef transform(orders_df):\n    return orders_df\n',
    solution: 'from pyspark.sql import functions as F\n\ndef transform(orders_df):\n    return orders_df.filter((F.col("status") == "completed") & (F.col("amount") > 0)).select("order_id", "customer_id", "amount")\n',
    rules: [
      { id: 'r1', label: 'Filters status == "completed"', pattern: '(?:col\\s*\\(\\s*["\']status["\']\\s*\\)\\s*==\\s*["\']completed["\']|status\\s*=\\s*["\']completed["\'])', required: true, hint: 'Include F.col("status") == "completed" inside .filter().' },
      { id: 'r2', label: 'Filters amount > 0', pattern: '(?:col\\s*\\(\\s*["\']amount["\']\\s*\\)\\s*>\\s*0|amount\\s*>\\s*0)', required: true, hint: 'Include F.col("amount") > 0 combined with & inside .filter().' },
      { id: 'r3', label: 'Selects order_id, customer_id, amount', pattern: '\\.select\\s*\\(', required: true, hint: 'Project all 3 columns: .select("order_id", "customer_id", "amount").' },
    ],
    hints: ['Chain .filter() and .select().', 'Wrap compound boolean predicates in parentheses.', 'Use F.col() for column references.'],
    editorial: 'Predicate pushdown and column pruning cut Parquet bytes scanned at the source reader level.',
  },
  {
    num: 2, title: 'Deduplicate Events by Latest Timestamp', difficulty: 'Easy', topic: 'Deduplication', companies: ['Google', 'Amazon'], sourceTag: 'Candidate-Reported',
    prompt: 'Deduplicate events_df on event_id keeping the row with the latest event_ts using a Window and row_number().',
    starter: 'from pyspark.sql import functions as F, Window\n\ndef transform(events_df):\n    return events_df\n',
    solution: 'from pyspark.sql import functions as F, Window\n\ndef transform(events_df):\n    w = Window.partitionBy("event_id").orderBy(F.col("event_ts").desc())\n    return events_df.withColumn("rn", F.row_number().over(w)).filter(F.col("rn") == 1).drop("rn")\n',
    rules: [
      { id: 'r1', label: 'Window partitioned by event_id', pattern: 'Window\\.partitionBy\\s*\\(.*event_id', required: true, hint: 'Partition Window by event_id.' },
      { id: 'r2', label: 'Uses row_number()', pattern: 'row_number\\s*\\(', required: true, hint: 'Assign F.row_number().over(w).' },
      { id: 'r3', label: 'Filters rn == 1', pattern: 'rn.*==\\s*1', required: true, hint: 'Filter rn == 1 and drop the helper column.' },
    ],
    hints: ['Use Window.partitionBy("event_id").orderBy(desc("event_ts")).', 'Apply row_number().', 'Filter rn == 1 and drop rn.'],
    editorial: 'dropDuplicates() keeps an arbitrary row; row_number() with descending event_ts is deterministic.',
  },
  {
    num: 3, title: 'Total Revenue per Country', difficulty: 'Easy', topic: 'Aggregations', companies: ['Walmart', 'NielsenIQ'], sourceTag: 'Common Pattern',
    prompt: 'Group orders_df by country and compute total_revenue (sum of amount) and order_count.',
    starter: 'from pyspark.sql import functions as F\n\ndef transform(orders_df):\n    return orders_df\n',
    solution: 'from pyspark.sql import functions as F\n\ndef transform(orders_df):\n    return orders_df.groupBy("country").agg(F.round(F.sum("amount"), 2).alias("total_revenue"), F.count("*").alias("order_count"))\n',
    rules: [
      { id: 'r1', label: 'Groups by country', pattern: '\\.groupBy\\s*\\(.*country', required: true, hint: 'Use .groupBy("country").' },
      { id: 'r2', label: 'Uses .agg()', pattern: '\\.agg\\s*\\(', required: true, hint: 'Compute sum and count inside .agg().' },
    ],
    hints: ['Use groupBy("country").', 'Combine multiple metrics in one .agg().', 'Alias outputs cleanly.'],
    editorial: 'Combining sum and count in one .agg() runs a single partial hash-aggregate before the shuffle.',
  },
  {
    num: 4, title: 'Fill Missing Discounts Safely', difficulty: 'Easy', topic: 'NULL Handling', companies: ['Deloitte', 'EY'], sourceTag: 'Common Pattern',
    prompt: 'Replace NULL values in discount with 0.0 and compute net_amount = amount - discount.',
    starter: 'from pyspark.sql import functions as F\n\ndef transform(orders_df):\n    return orders_df\n',
    solution: 'from pyspark.sql import functions as F\n\ndef transform(orders_df):\n    return orders_df.withColumn("discount", F.coalesce(F.col("discount"), F.lit(0.0))).withColumn("net_amount", F.col("amount") - F.col("discount"))\n',
    rules: [
      { id: 'r1', label: 'Handles NULL discount', pattern: '(coalesce|fillna|na\\.fill)', required: true, hint: 'Use F.coalesce() or .fillna().' },
      { id: 'r2', label: 'Creates net_amount', pattern: 'withColumn\\s*\\(.*net_amount', required: true, hint: 'Add net_amount using withColumn().' },
    ],
    hints: ['Use F.coalesce(col, F.lit(0.0)) or .fillna({"discount": 0.0}).', 'Compute net_amount afterward.'],
    editorial: 'Coalescing nullable columns explicitly protects downstream sums and joins from NULL propagation.',
  },
  {
    num: 5, title: 'Broadcast Join With Small Dimension', difficulty: 'Easy', topic: 'Joins', companies: ['Google', 'Amazon'], sourceTag: 'Candidate-Reported',
    prompt: 'Join large orders_df with small country_dim_df using broadcast() on country_code to eliminate a shuffle of orders_df.',
    starter: 'from pyspark.sql import functions as F\n\ndef transform(orders_df, country_dim_df):\n    return orders_df\n',
    solution: 'from pyspark.sql import functions as F\n\ndef transform(orders_df, country_dim_df):\n    return orders_df.join(F.broadcast(country_dim_df), on="country_code", how="left")\n',
    rules: [
      { id: 'r1', label: 'Uses broadcast()', pattern: 'broadcast\\s*\\(.*country_dim', required: true, hint: 'Wrap country_dim_df with F.broadcast().' },
      { id: 'r2', label: 'Performs join on country_code', pattern: '\\.join\\s*\\(', required: true, hint: 'Use .join(..., on="country_code", how="left").' },
    ],
    hints: ['Broadcast the smaller DataFrame.', 'Use left join so unmatched facts are kept.'],
    editorial: 'BroadcastHashJoin sends the small dimension to every executor, avoiding a costly SortMergeJoin shuffle.',
  },
  {
    num: 6, title: 'Parse JSON Payload Column', difficulty: 'Easy', topic: 'Nested Data', companies: ['Microsoft', 'EPAM'], sourceTag: 'Common Pattern',
    prompt: 'Extract event_type and user_id from a JSON string column payload using from_json() and a StructType schema.',
    starter: 'from pyspark.sql import functions as F, types as T\n\ndef transform(raw_df):\n    return raw_df\n',
    solution: 'from pyspark.sql import functions as F, types as T\n\ndef transform(raw_df):\n    schema = T.StructType([T.StructField("event_type", T.StringType()), T.StructField("user_id", T.StringType())])\n    return raw_df.withColumn("parsed", F.from_json(F.col("payload"), schema)).select("*", "parsed.*").drop("parsed")\n',
    rules: [
      { id: 'r1', label: 'Defines StructType schema', pattern: 'StructType\\s*\\(', required: true, hint: 'Define explicit StructType with StructField entries.' },
      { id: 'r2', label: 'Calls from_json()', pattern: 'from_json\\s*\\(', required: true, hint: 'Use F.from_json(F.col("payload"), schema).' },
    ],
    hints: ['Always pass an explicit StructType.', 'Flatten parsed.* after from_json().'],
    editorial: 'Explicit schemas avoid expensive schema inference passes and catch upstream contract drift immediately.',
  },
  {
    num: 7, title: 'Explode Array of Order Line Items', difficulty: 'Easy', topic: 'Nested Data', companies: ['Walmart', 'Amazon'], sourceTag: 'Common Pattern',
    prompt: 'Flatten an array column items into one row per element using explode() while keeping order_id.',
    starter: 'from pyspark.sql import functions as F\n\ndef transform(orders_df):\n    return orders_df\n',
    solution: 'from pyspark.sql import functions as F\n\ndef transform(orders_df):\n    return orders_df.select("order_id", F.explode(F.col("items")).alias("item"))\n',
    rules: [
      { id: 'r1', label: 'Uses explode/explode_outer', pattern: 'explode(_outer)?\\s*\\(', required: true, hint: 'Use F.explode() or F.explode_outer().' },
    ],
    hints: ['Mention explode_outer() if empty arrays must be preserved.', 'Alias the exploded column clearly.'],
    editorial: 'explode() drops rows with NULL or empty arrays; explode_outer() keeps them with a NULL item.',
  },
  {
    num: 8, title: 'Cast String Timestamp & Partition Date', difficulty: 'Easy', topic: 'Dates & Partitioning', companies: ['Google', 'Accenture'], sourceTag: 'Common Pattern',
    prompt: 'Parse ISO string event_ts into a TimestampType column ts and derive event_date via to_date().',
    starter: 'from pyspark.sql import functions as F\n\ndef transform(df):\n    return df\n',
    solution: 'from pyspark.sql import functions as F\n\ndef transform(df):\n    return df.withColumn("ts", F.to_timestamp("event_ts")).withColumn("event_date", F.to_date("ts"))\n',
    rules: [
      { id: 'r1', label: 'Uses to_timestamp()', pattern: 'to_timestamp\\s*\\(', required: true, hint: 'Convert event_ts using F.to_timestamp().' },
      { id: 'r2', label: 'Derives event_date', pattern: 'to_date\\s*\\(', required: true, hint: 'Derive date partition key with F.to_date().' },
    ],
    hints: ['Normalize timestamps to UTC at ingestion.', 'Store event_date for partition pruning.'],
    editorial: 'Partitioning Parquet/Delta tables by event_date lets downstream queries prune entire folders.',
  },
  {
    num: 9, title: 'Drop Exact Duplicate Rows', difficulty: 'Easy', topic: 'Cleaning', companies: ['Deloitte', 'EY'], sourceTag: 'Common Pattern',
    prompt: 'Remove exact duplicate records on (user_id, event_type, event_ts) using dropDuplicates().',
    starter: 'def transform(df):\n    return df\n',
    solution: 'def transform(df):\n    return df.dropDuplicates(["user_id", "event_type", "event_ts"])\n',
    rules: [
      { id: 'r1', label: 'Uses dropDuplicates', pattern: 'dropDuplicates\\s*\\(', required: true, hint: 'Call df.dropDuplicates([...]).' },
    ],
    hints: ['Pass subset columns explicitly.', 'Remember this triggers a shuffle.'],
    editorial: 'Always pass the business key subset to dropDuplicates so metadata columns do not defeat deduplication.',
  },
  {
    num: 10, title: 'Normalize Column Names to Snake Case', difficulty: 'Easy', topic: 'Schema Hygiene', companies: ['EPAM', 'Accenture'], sourceTag: 'Common Pattern',
    prompt: 'Rename all DataFrame columns to lowercase snake_case replacing spaces with underscores using toDF().',
    starter: 'def transform(df):\n    return df\n',
    solution: 'def transform(df):\n    new_cols = [c.strip().lower().replace(" ", "_") for c in df.columns]\n    return df.toDF(*new_cols)\n',
    rules: [
      { id: 'r1', label: 'Normalizes names to lowercase/underscore', pattern: 'lower\\(\\)|replace\\(', required: true, hint: 'Lowercase and replace spaces with underscores.' },
      { id: 'r2', label: 'Uses toDF or withColumnRenamed', pattern: '(toDF|withColumnRenamed)\\s*\\(', required: true, hint: 'Apply names via df.toDF(*new_cols).' },
    ],
    hints: ['Build a list of cleaned names from df.columns.', 'Prefer toDF(*new_cols) over chaining 100 withColumnRenamed calls.'],
    editorial: 'Calling withColumnRenamed in a loop builds huge Catalyst logical plans; toDF(*cols) applies all renames in one projection.',
  },
  {
    num: 11, title: 'Conditional Tier Classification', difficulty: 'Easy', topic: 'Expressions', companies: ['JPMorgan', 'Goldman Sachs'], sourceTag: 'Common Pattern',
    prompt: 'Add a column tier classifying amount >= 500 as "high", >= 100 as "medium", else "low" using F.when().',
    starter: 'from pyspark.sql import functions as F\n\ndef transform(df):\n    return df\n',
    solution: 'from pyspark.sql import functions as F\n\ndef transform(df):\n    return df.withColumn("tier", F.when(F.col("amount") >= 500, "high").when(F.col("amount") >= 100, "medium").otherwise("low"))\n',
    rules: [
      { id: 'r1', label: 'Uses F.when().otherwise()', pattern: 'when\\s*\\(.*otherwise\\s*\\(', required: true, hint: 'Chain F.when(...).when(...).otherwise(...).' },
    ],
    hints: ['Evaluate highest threshold first.', 'Always terminate with .otherwise().'],
    editorial: 'Built-in Spark Catalyst expressions compile to JVM bytecode with zero Python serialization overhead.',
  },
  {
    num: 12, title: 'Write Partitioned Parquet Output', difficulty: 'Easy', topic: 'Storage & IO', companies: ['Amazon', 'Walmart'], sourceTag: 'Common Pattern',
    prompt: 'Coalesce to avoid excessive small files and write df to path in parquet format partitioned by event_date with overwrite mode.',
    starter: 'def write_output(df, path):\n    pass\n',
    solution: 'def write_output(df, path):\n    df.repartition("event_date").write.mode("overwrite").partitionBy("event_date").parquet(path)\n',
    rules: [
      { id: 'r1', label: 'Uses .write.mode()', pattern: '\\.write\\.mode\\s*\\(', required: true, hint: 'Use df.write.mode("overwrite").' },
      { id: 'r2', label: 'Partitions by event_date', pattern: 'partitionBy\\s*\\(.*event_date', required: true, hint: 'Call .partitionBy("event_date").' },
      { id: 'r3', label: 'Writes parquet', pattern: '\\.parquet\\s*\\(', required: true, hint: 'Terminate with .parquet(path).' },
    ],
    hints: ['Repartitioning by partition key avoids multiplying files per executor.', 'Use dynamic partition overwrite for incremental backfills.'],
    editorial: 'Aligning DataFrame partitioning with write partitionBy prevents the classic small-files problem.',
  },
  {
    num: 13, title: 'Top-N Products per Category With Dense Rank', difficulty: 'Medium', topic: 'Window Functions', companies: ['Walmart', 'Amazon'], sourceTag: 'Candidate-Reported',
    prompt: 'Return top 3 products per category ranked by revenue descending using dense_rank() over a Window.',
    starter: 'from pyspark.sql import functions as F, Window\n\ndef transform(sales_df):\n    return sales_df\n',
    solution: 'from pyspark.sql import functions as F, Window\n\ndef transform(sales_df):\n    w = Window.partitionBy("category").orderBy(F.col("revenue").desc())\n    return sales_df.withColumn("rnk", F.dense_rank().over(w)).filter(F.col("rnk") <= 3).drop("rnk")\n',
    rules: [
      { id: 'r1', label: 'Window partitioned by category', pattern: 'Window\\.partitionBy\\s*\\(.*category', required: true, hint: 'Partition Window by category.' },
      { id: 'r2', label: 'Uses dense_rank()', pattern: 'dense_rank\\s*\\(', required: true, hint: 'Use F.dense_rank().over(w).' },
    ],
    hints: ['Partition by category.', 'Order by revenue DESC.', 'Filter rnk <= 3.'],
    editorial: 'dense_rank() preserves ties cleanly when ranking SKU performance.',
  },
  {
    num: 14, title: 'Salted Join to Mitigate Hot Keys', difficulty: 'Medium', topic: 'Skew Mitigation', companies: ['Google', 'Amazon', 'Walmart'], sourceTag: 'Candidate-Reported',
    prompt: 'Mitigate skew on user_id by salting the large fact DataFrame with a random salt bucket (0..N-1) and exploding matching salt keys on the dimension DataFrame before joining.',
    starter: 'from pyspark.sql import functions as F\n\ndef salted_join(fact_df, dim_df, n_salts=8):\n    return fact_df\n',
    solution: 'from pyspark.sql import functions as F\n\ndef salted_join(fact_df, dim_df, n_salts=8):\n    f = fact_df.withColumn("salt", (F.rand() * n_salts).cast("int"))\n    d = dim_df.withColumn("salt_arr", F.array([F.lit(i) for i in range(n_salts)])).withColumn("salt", F.explode("salt_arr")).drop("salt_arr")\n    return f.join(d, on=["user_id", "salt"], how="inner").drop("salt")\n',
    rules: [
      { id: 'r1', label: 'Adds random salt column', pattern: 'salt.*rand|rand.*salt', required: true, hint: 'Salt fact_df with (F.rand() * n_salts).cast("int").' },
      { id: 'r2', label: 'Explodes salt keys on dimension', pattern: 'explode\\s*\\(', required: true, hint: 'Replicate dim_df rows across salt buckets with explode().' },
      { id: 'r3', label: 'Joins on composite key including salt', pattern: 'join\\s*\\(.*salt', required: true, hint: 'Join on ["user_id", "salt"].' },
    ],
    hints: ['Assign a random salt [0..n_salts-1] on the skewed side.', 'Explode all buckets on the small/non-skewed side.', 'Also note Spark AQE skewJoin as the automated alternative.'],
    editorial: 'Salting spreads one hot key across N reducers, trading small dimension replication for balanced task duration.',
  },
  {
    num: 15, title: 'Sessionize Clickstream Using 30-Minute Gap', difficulty: 'Medium', topic: 'Window Functions', companies: ['Google', 'Microsoft'], sourceTag: 'Candidate-Reported',
    prompt: 'Compute prev_ts with lag() per user_id, flag new sessions when gap exceeds 1800 seconds, and assign session_num via cumulative sum().',
    starter: 'from pyspark.sql import functions as F, Window\n\ndef sessionize(df):\n    return df\n',
    solution: 'from pyspark.sql import functions as F, Window\n\ndef sessionize(df):\n    w = Window.partitionBy("user_id").orderBy("event_ts")\n    df1 = df.withColumn("prev_ts", F.lag("event_ts").over(w))\n    df2 = df1.withColumn("is_new", F.when(F.col("prev_ts").isNull() | ((F.col("event_ts").cast("long") - F.col("prev_ts").cast("long")) > 1800), 1).otherwise(0))\n    return df2.withColumn("session_num", F.sum("is_new").over(w))\n',
    rules: [
      { id: 'r1', label: 'Uses lag() over user window', pattern: 'lag\\s*\\(', required: true, hint: 'Use F.lag("event_ts").over(w).' },
      { id: 'r2', label: 'Uses 1800s gap threshold', pattern: '1800', required: true, hint: 'Flag gaps > 1800 seconds (30 min).' },
      { id: 'r3', label: 'Cumulative sum for session_num', pattern: 'sum\\s*\\(.*is_new|sum\\s*\\(.*session', required: true, hint: 'Sum the new-session flag over the ordered window.' },
    ],
    hints: ['Compare current epoch seconds to lag epoch seconds.', 'First event per user has prev_ts IS NULL -> flag 1.', 'Cumulative sum assigns monotonically increasing session IDs.'],
    editorial: 'Sessionization with lag + cumulative sum runs in a single shuffle per user.',
  },
  {
    num: 16, title: 'Structured Streaming With Watermark', difficulty: 'Medium', topic: 'Streaming', companies: ['Google', 'Amazon', 'JPMorgan'], sourceTag: 'Candidate-Reported',
    prompt: 'Build a streaming aggregation on stream_df applying a 10-minute watermark on event_time and grouping by a 5-minute tumbling window and region.',
    starter: 'from pyspark.sql import functions as F\n\ndef build_stream(stream_df):\n    return stream_df\n',
    solution: 'from pyspark.sql import functions as F\n\ndef build_stream(stream_df):\n    return stream_df.withWatermark("event_time", "10 minutes").groupBy(F.window("event_time", "5 minutes"), "region").agg(F.sum("amount").alias("total_amount"))\n',
    rules: [
      { id: 'r1', label: 'Sets watermark', pattern: 'withWatermark\\s*\\(', required: true, hint: 'Call .withWatermark("event_time", "10 minutes").' },
      { id: 'r2', label: 'Uses tumbling window', pattern: 'F\\.window\\s*\\(', required: true, hint: 'Group by F.window("event_time", "5 minutes").' },
    ],
    hints: ['Apply withWatermark before groupBy.', 'Watermark bounds state store memory growth.'],
    editorial: 'Without a watermark, streaming aggregations retain infinite state and eventually OOM executors.',
  },
  {
    num: 17, title: 'SCD Type 2 Change Detection Hash', difficulty: 'Medium', topic: 'Data Warehousing', companies: ['Deloitte', 'EY', 'Walmart'], sourceTag: 'Candidate-Reported',
    prompt: 'Generate a deterministic SHA-256 hash column row_hash across mutable attribute columns (name, tier, country) handling NULLs consistently.',
    starter: 'from pyspark.sql import functions as F\n\ndef add_hash(df):\n    return df\n',
    solution: 'from pyspark.sql import functions as F\n\ndef add_hash(df):\n    cols = [F.coalesce(F.col(c).cast("string"), F.lit("__NULL__")) for c in ["name", "tier", "country"]]\n    return df.withColumn("row_hash", F.sha2(F.concat_ws("||", *cols), 256))\n',
    rules: [
      { id: 'r1', label: 'Uses sha2() hash', pattern: 'sha2\\s*\\(', required: true, hint: 'Compute F.sha2(..., 256).' },
      { id: 'r2', label: 'Guards NULL values before concat', pattern: 'coalesce\\s*\\(', required: true, hint: 'Coalesce NULLs to a sentinel string before concat_ws.' },
    ],
    hints: ['concat_ws skips NULLs silently, causing hash collisions.', 'Sentinel-fill NULLs first.'],
    editorial: 'Without NULL sentinels, ("A", NULL, "B") and ("A", "B", NULL) produce the exact same concatenated hash input.',
  },
  {
    num: 18, title: 'Rolling 7-Day Moving Average Revenue', difficulty: 'Medium', topic: 'Window Frames', companies: ['Amazon', 'NielsenIQ'], sourceTag: 'Common Pattern',
    prompt: 'Compute a 7-row rolling average revenue per store_id ordered by sale_date using Window.rowsBetween(-6, 0).',
    starter: 'from pyspark.sql import functions as F, Window\n\ndef transform(daily_df):\n    return daily_df\n',
    solution: 'from pyspark.sql import functions as F, Window\n\ndef transform(daily_df):\n    w = Window.partitionBy("store_id").orderBy("sale_date").rowsBetween(-6, 0)\n    return daily_df.withColumn("ma_7d", F.round(F.avg("revenue").over(w), 2))\n',
    rules: [
      { id: 'r1', label: 'Uses rowsBetween(-6, 0)', pattern: 'rowsBetween\\s*\\(\\s*-6\\s*,\\s*0\\s*\\)', required: true, hint: 'Use .rowsBetween(-6, 0).' },
      { id: 'r2', label: 'Uses avg() over window', pattern: 'avg\\s*\\(.*\\)\\.over', required: true, hint: 'Compute F.avg("revenue").over(w).' },
    ],
    hints: ['Define partitionBy("store_id") and orderBy("sale_date").', 'rowsBetween(-6, 0) covers 7 rows total.'],
    editorial: 'For calendar-day gaps, convert sale_date to unix days and use rangeBetween(-6*86400, 0).',
  },
  {
    num: 19, title: 'Pivot Monthly Sales Matrix', difficulty: 'Medium', topic: 'Reshaping', companies: ['Walmart', 'Accenture'], sourceTag: 'Common Pattern',
    prompt: 'Pivot sales_df so each store_id has one column per quarter (Q1..Q4) summing revenue.',
    starter: 'from pyspark.sql import functions as F\n\ndef transform(sales_df):\n    return sales_df\n',
    solution: 'from pyspark.sql import functions as F\n\ndef transform(sales_df):\n    return sales_df.groupBy("store_id").pivot("quarter", ["Q1", "Q2", "Q3", "Q4"]).agg(F.sum("revenue"))\n',
    rules: [
      { id: 'r1', label: 'Explicit pivot values list', pattern: '\\.pivot\\s*\\(.*\\[', required: true, hint: 'Pass explicit list ["Q1", "Q2", "Q3", "Q4"] to pivot().' },
    ],
    hints: ['Passing explicit pivot values avoids an extra distinct scan job.', 'Chain .agg(F.sum("revenue")).'],
    editorial: 'Explicit pivot keys eliminate the hidden Spark action that otherwise scans the dataset to discover distinct values.',
  },
  {
    num: 20, title: 'Left Anti-Join Orphan Detection', difficulty: 'Medium', topic: 'Data Quality', companies: ['JPMorgan', 'Goldman Sachs'], sourceTag: 'Candidate-Reported',
    prompt: 'Find orders whose customer_id does not exist in customers_df using left_anti join.',
    starter: 'def find_orphans(orders_df, customers_df):\n    return orders_df\n',
    solution: 'def find_orphans(orders_df, customers_df):\n    return orders_df.join(customers_df, on="customer_id", how="left_anti")\n',
    rules: [
      { id: 'r1', label: 'Uses left_anti join', pattern: 'left_anti', required: true, hint: 'Pass how="left_anti" to .join().' },
    ],
    hints: ['left_anti returns only unmatched left-side rows without duplicating columns.', 'Check NULL key behavior in interviews.'],
    editorial: 'left_anti is cleaner and faster than LEFT JOIN + IS NULL because Spark discards right-side payloads immediately.',
  },
  {
    num: 21, title: 'Schema Evolution Merge With unionByName', difficulty: 'Medium', topic: 'Schema Hygiene', companies: ['Google', 'EPAM'], sourceTag: 'Common Pattern',
    prompt: 'Combine two DataFrames with slightly different column orders and missing optional columns using unionByName(..., allowMissingColumns=True).',
    starter: 'def combine_dfs(df_old, df_new):\n    return df_old\n',
    solution: 'def combine_dfs(df_old, df_new):\n    return df_old.unionByName(df_new, allowMissingColumns=True)\n',
    rules: [
      { id: 'r1', label: 'Uses unionByName', pattern: 'unionByName\\s*\\(', required: true, hint: 'Use df_old.unionByName(df_new, allowMissingColumns=True).' },
      { id: 'r2', label: 'Enables allowMissingColumns', pattern: 'allowMissingColumns\\s*=\\s*True', required: true, hint: 'Pass allowMissingColumns=True.' },
    ],
    hints: ['Standard .union() matches by position and silently scrambles columns.'],
    editorial: 'unionByName prevents silent column swaps across evolving ingestion schemas.',
  },
  {
    num: 22, title: 'Delta Lake Idempotent Upsert (MERGE)', difficulty: 'Medium', topic: 'Lakehouse', companies: ['Databricks', 'Microsoft', 'Walmart'].map((c) => c === 'Databricks' ? 'Google' : c), sourceTag: 'Candidate-Reported',
    prompt: 'Upsert staging_df into target DeltaTable on id using merge(), updating matched rows and inserting unmatched rows.',
    starter: 'from delta.tables import DeltaTable\n\ndef upsert(spark, target_path, staging_df):\n    pass\n',
    solution: 'from delta.tables import DeltaTable\n\ndef upsert(spark, target_path, staging_df):\n    target = DeltaTable.forPath(spark, target_path)\n    target.alias("t").merge(staging_df.alias("s"), "t.id = s.id").whenMatchedUpdateAll().whenNotMatchedInsertAll().execute()\n',
    rules: [
      { id: 'r1', label: 'Uses DeltaTable.merge()', pattern: '\\.merge\\s*\\(', required: true, hint: 'Call target.alias("t").merge(...).' },
      { id: 'r2', label: 'Calls execute()', pattern: '\\.execute\\s*\\(', required: true, hint: 'End the merge chain with .execute().' },
    ],
    hints: ['Ensure staging_df is deduplicated on id first, otherwise Delta MERGE throws an error.', 'Add partition pruning predicates to the merge condition in production.'],
    editorial: 'Deduplicating the source batch before MERGE avoids runtime multiple-match failures.',
  },
  {
    num: 23, title: 'Vectorized Pandas UDF Pricing Helper', difficulty: 'Medium', topic: 'UDFs & Performance', companies: ['Google', 'Amazon'], sourceTag: 'Common Pattern',
    prompt: 'Define a vectorized @F.pandas_udf returning DoubleType that applies a discount multiplier across Apache Arrow batches.',
    starter: 'import pandas as pd\nfrom pyspark.sql import functions as F\n\n# Define vectorized Arrow UDF below\n',
    solution: 'import pandas as pd\nfrom pyspark.sql import functions as F\n\n@F.pandas_udf("double")\ndef apply_tax(s: pd.Series) -> pd.Series:\n    return s * 1.18\n',
    rules: [
      { id: 'r1', label: 'Uses pandas_udf', pattern: 'pandas_udf', required: true, hint: 'Use @F.pandas_udf instead of row-by-row @F.udf.' },
    ],
    hints: ['Arrow-backed pandas_udf processes columnar batches much faster than Python row UDFs.'],
    editorial: 'Prefer built-in Catalyst functions first; use pandas_udf only when custom Python/NumPy logic is mandatory.',
  },
  {
    num: 24, title: 'Quarantine Bad Records Into Dead-Letter Output', difficulty: 'Medium', topic: 'Data Quality', companies: ['JPMorgan', 'Goldman Sachs', 'EY'], sourceTag: 'Candidate-Reported',
    prompt: 'Split raw_df into valid_df (non-null order_id and amount >= 0) and quarantine_df for invalid records, caching raw_df so it is not scanned twice.',
    starter: 'from pyspark.sql import functions as F\n\ndef split_records(raw_df):\n    return raw_df, raw_df\n',
    solution: 'from pyspark.sql import functions as F\n\ndef split_records(raw_df):\n    raw_df.cache()\n    is_valid = F.col("order_id").isNotNull() & (F.col("amount") >= 0)\n    return raw_df.filter(is_valid), raw_df.filter(~is_valid)\n',
    rules: [
      { id: 'r1', label: 'Caches reused DataFrame', pattern: '\\.(cache|persist)\\s*\\(', required: true, hint: 'Cache raw_df before branching two filters.' },
      { id: 'r2', label: 'Checks isNotNull()', pattern: 'isNotNull\\s*\\(', required: true, hint: 'Validate order_id.isNotNull().' },
    ],
    hints: ['Wait: remember NULLs in ~is_valid! Use fillna or explicit null checks.', 'Unpersist after writes complete.'],
    editorial: 'Caching prevents recomputing expensive upstream parses when splitting valid and quarantine sinks.',
  },
];

// Generate remaining 16 PySpark items (SPARK-025..SPARK-040) covering Hard & additional Medium production patterns
const SPARK_EXTRA: SparkSeed[] = [
  { num: 25, title: 'Easy: Rename and Cast Silver Table Columns', difficulty: 'Easy', topic: 'ETL Basics', companies: ['Deloitte', 'Accenture'], sourceTag: 'Common Pattern', prompt: 'Rename amt to amount_usd and cast it to double.', starter: 'from pyspark.sql import functions as F\n\ndef transform(df):\n    return df\n', solution: 'from pyspark.sql import functions as F\n\ndef transform(df):\n    return df.withColumn("amount_usd", F.col("amt").cast("double")).drop("amt")\n', rules: [{ id: 'r1', label: 'Casts to double', pattern: '\\.cast\\s*\\(.*double', required: true, hint: 'Use .cast("double").' }], hints: ['Use withColumn and cast("double").', 'Drop the legacy column.', 'Keep explicit schemas.'], editorial: 'Standardizing types in the silver layer prevents silent string comparisons downstream.' },
  { num: 26, title: 'Easy: Filter Null Keys Before Join', difficulty: 'Easy', topic: 'Data Hygiene', companies: ['EPAM', 'EY'], sourceTag: 'Common Pattern', prompt: 'Remove rows where customer_id is NULL before joining with customers.', starter: 'from pyspark.sql import functions as F\n\ndef transform(df):\n    return df\n', solution: 'from pyspark.sql import functions as F\n\ndef transform(df):\n    return df.filter(F.col("customer_id").isNotNull())\n', rules: [{ id: 'r1', label: 'Filters NULL customer_id', pattern: 'isNotNull\\s*\\(|dropna', required: true, hint: 'Filter customer_id.isNotNull().' }], hints: ['Use isNotNull() or dropna(subset=["customer_id"]).', 'Null join keys skew a single reducer task.', 'Route nulls to quarantine if audited.'], editorial: 'Filtering NULL join keys early prevents skewed empty-bucket shuffles.' },
  { num: 27, title: 'Repartition vs Coalesce Strategy', difficulty: 'Medium', topic: 'Performance', companies: ['Google', 'Amazon'], sourceTag: 'Candidate-Reported', prompt: 'Reduce a 1000-partition DataFrame to 16 balanced output files before writing to cloud storage without unnecessary wide shuffle.', starter: 'def compact_output(df):\n    return df\n', solution: 'def compact_output(df):\n    return df.coalesce(16)\n', rules: [{ id: 'r1', label: 'Uses coalesce(16)', pattern: '\\.coalesce\\s*\\(\\s*16\\s*\\)', required: true, hint: 'Use .coalesce(16) when shrinking partitions.' }], hints: ['coalesce avoids a full shuffle when reducing partitions.', 'Use repartition only when increasing partitions or balancing skewed data.'], editorial: 'Remember coalesce pushes up into upstream narrow stages — verify upstream compute parallelism is not accidentally starved.' },
  { num: 28, title: 'Approximate Distinct Count With HyperLogLog', difficulty: 'Medium', topic: 'Approximation', companies: ['Google', 'NielsenIQ'], sourceTag: 'Candidate-Reported', prompt: 'Use approx_count_distinct(user_id, 0.05) per event_date to count daily active users at TB scale.', starter: 'from pyspark.sql import functions as F\n\ndef daily_dau(df):\n    return df\n', solution: 'from pyspark.sql import functions as F\n\ndef daily_dau(df):\n    return df.groupBy("event_date").agg(F.approx_count_distinct("user_id", 0.05).alias("approx_dau"))\n', rules: [{ id: 'r1', label: 'Uses approx_count_distinct', pattern: 'approx_count_distinct\\s*\\(', required: true, hint: 'Use F.approx_count_distinct("user_id", 0.05).' }], hints: ['HLL++ cuts shuffle memory drastically for high-cardinality keys.'], editorial: 'Trading exactness for a bounded 1-5% error turns multi-hour shuffles into seconds.' },
  { num: 29, title: 'Detect Late-Arriving Streaming Records', difficulty: 'Medium', topic: 'Streaming', companies: ['Amazon', 'JPMorgan'], sourceTag: 'Candidate-Reported', prompt: 'Add ingestion_lag_sec = unix_timestamp(ingest_ts) - unix_timestamp(event_ts) and flag records arriving > 300s late.', starter: 'from pyspark.sql import functions as F\n\ndef flag_late(df):\n    return df\n', solution: 'from pyspark.sql import functions as F\n\ndef flag_late(df):\n    return df.withColumn("ingestion_lag_sec", F.unix_timestamp("ingest_ts") - F.unix_timestamp("event_ts")).withColumn("is_late", F.col("ingestion_lag_sec") > 300)\n', rules: [{ id: 'r1', label: 'Computes lag using unix_timestamp', pattern: 'unix_timestamp', required: true, hint: 'Subtract event epoch from ingest epoch.' }], hints: ['Track P95/P99 lag for watermark tuning.'], editorial: 'Measuring real ingestion lag informs watermark delay instead of guessing.' },
  { num: 30, title: 'Multi-Column Null Profiling Report', difficulty: 'Medium', topic: 'Data Quality', companies: ['Deloitte', 'EY'], sourceTag: 'Common Pattern', prompt: 'Compute NULL counts across every column in df in a single .agg() scan.', starter: 'from pyspark.sql import functions as F\n\ndef null_profile(df):\n    return df\n', solution: 'from pyspark.sql import functions as F\n\ndef null_profile(df):\n    exprs = [F.sum(F.col(c).isNull().cast("int")).alias(c) for c in df.columns]\n    return df.agg(*exprs)\n', rules: [{ id: 'r1', label: 'Single pass aggregation across columns', pattern: 'for\\s+\\w+\\s+in\\s+df\\.columns', required: true, hint: 'Build expressions in a list comprehension over df.columns.' }], hints: ['Avoid calling df.filter().count() inside a loop.'], editorial: 'Single-pass profiling reads the table once instead of N full table scans.' },
  { num: 31, title: 'Bucketed Join Setup on High-Cardinality Tables', difficulty: 'Medium', topic: 'Performance', companies: ['Amazon', 'Walmart'], sourceTag: 'Candidate-Reported', prompt: 'Write orders_df bucketed by customer_id into 64 buckets sorted by order_date using saveAsTable().', starter: 'def save_bucketed(df, table_name):\n    pass\n', solution: 'def save_bucketed(df, table_name):\n    df.write.mode("overwrite").bucketBy(64, "customer_id").sortBy("order_date").saveAsTable(table_name)\n', rules: [{ id: 'r1', label: 'Uses bucketBy()', pattern: 'bucketBy\\s*\\(', required: true, hint: 'Call .bucketBy(64, "customer_id").' }, { id: 'r2', label: 'Uses saveAsTable()', pattern: 'saveAsTable\\s*\\(', required: true, hint: 'Bucketing requires catalog metadata via saveAsTable().' }], hints: ['Both joined tables must use matching bucket counts and keys.'], editorial: 'Bucketing pre-shuffles large recurring join tables so SortMergeJoin skips the exchange stage.' },
  { num: 32, title: 'Read Kafka Topic and Parse Value String', difficulty: 'Medium', topic: 'Streaming', companies: ['Google', 'Goldman Sachs'], sourceTag: 'Common Pattern', prompt: 'Configure readStream from kafka format subscribing to orders topic and cast value to string.', starter: 'def read_kafka(spark, brokers):\n    pass\n', solution: 'from pyspark.sql import functions as F\n\ndef read_kafka(spark, brokers):\n    return spark.readStream.format("kafka").option("kafka.bootstrap.servers", brokers).option("subscribe", "orders").load().selectExpr("CAST(key AS STRING) AS key", "CAST(value AS STRING) AS value", "timestamp")\n', rules: [{ id: 'r1', label: 'Uses kafka format', pattern: 'format\\s*\\(.*kafka', required: true, hint: 'Use .format("kafka").' }, { id: 'r2', label: 'Casts value to STRING', pattern: 'CAST\\s*\\(.*value.*STRING', required: true, hint: 'Cast Kafka binary value to STRING.' }], hints: ['Always configure checkpointLocation when writing the stream.'], editorial: 'Kafka keys and values arrive as raw binary bytes and must be deserialized with explicit schemas.' },
  { num: 33, title: 'Hard: Incremental Watermark Backfill Pipeline', difficulty: 'Hard', topic: 'Orchestration & State', companies: ['Google', 'Amazon'], sourceTag: 'Candidate-Reported', prompt: 'Read only rows newer than high_watermark, compute max event_ts per partition, and union safely with partition overwrite.', starter: 'from pyspark.sql import functions as F\n\ndef incremental_load(df, high_watermark):\n    return df\n', solution: 'from pyspark.sql import functions as F\n\ndef incremental_load(df, high_watermark):\n    inc = df.filter(F.col("updated_at") > F.lit(high_watermark))\n    return inc.withColumn("event_date", F.to_date("event_ts")).repartition("event_date")\n', rules: [{ id: 'r1', label: 'Filters strictly after high_watermark', pattern: 'updated_at.*>.*high_watermark|high_watermark', required: true, hint: 'Filter updated_at > F.lit(high_watermark).' }, { id: 'r2', label: 'Repartitions by partition date', pattern: 'repartition\\s*\\(.*event_date', required: true, hint: 'Repartition by event_date before dynamic overwrite.' }], hints: ['Combine with dynamic partition overwrite mode.'], editorial: 'Watermark filtering avoids full-table scans while allowing targeted date-range replays.' },
  { num: 34, title: 'Hard: Point-in-Time As-Of Join for Finance', difficulty: 'Hard', topic: 'Time Series Joins', companies: ['Goldman Sachs', 'JPMorgan'], sourceTag: 'Candidate-Reported', prompt: 'Join trades_df to the latest fx_rates_df effective_ts <= trade_ts per currency using Window row_number().', starter: 'from pyspark.sql import functions as F, Window\n\ndef asof_join(trades_df, fx_rates_df):\n    return trades_df\n', solution: 'from pyspark.sql import functions as F, Window\n\ndef asof_join(trades_df, fx_rates_df):\n    joined = trades_df.join(fx_rates_df, (trades_df.currency == fx_rates_df.currency) & (fx_rates_df.effective_ts <= trades_df.trade_ts), "left")\n    w = Window.partitionBy("trade_id").orderBy(F.col("effective_ts").desc())\n    return joined.withColumn("rn", F.row_number().over(w)).filter(F.col("rn") == 1).drop("rn")\n', rules: [{ id: 'r1', label: 'Range inequality on effective_ts', pattern: 'effective_ts.*<=.*trade_ts|<=', required: true, hint: 'Join on fx_rates_df.effective_ts <= trades_df.trade_ts.' }, { id: 'r2', label: 'Picks latest via row_number()', pattern: 'row_number\\s*\\(', required: true, hint: 'Order effective_ts DESC and keep rn == 1.' }], hints: ['Bound the lookback window in production to prevent join explosion.'], editorial: 'Unbounded inequality joins blow up memory; always constrain lookback horizon (e.g., 7 days).' },
  { num: 35, title: 'Hard: Multi-Hop Graph Connected Components Prep', difficulty: 'Hard', topic: 'Graphs & Iterative Spark', companies: ['Google', 'Goldman Sachs'], sourceTag: 'Candidate-Reported', prompt: 'Normalize directed edges into undirected (src, dst) pairs and drop self-loops with unionByName and distinct.', starter: 'from pyspark.sql import functions as F\n\ndef normalize_edges(edges_df):\n    return edges_df\n', solution: 'from pyspark.sql import functions as F\n\ndef normalize_edges(edges_df):\n    rev = edges_df.select(F.col("dst").alias("src"), F.col("src").alias("dst"))\n    return edges_df.select("src", "dst").unionByName(rev).filter(F.col("src") != F.col("dst")).dropDuplicates()\n', rules: [{ id: 'r1', label: 'Reverses edges', pattern: 'alias\\s*\\(.*dst|unionByName', required: true, hint: 'Create reversed edge pairs and unionByName.' }, { id: 'r2', label: 'Removes self-loops', pattern: '!=|<>', required: true, hint: 'Filter src != dst.' }], hints: ['Checkpoint intermediate iterative DataFrames to truncate lineage.'], editorial: 'Truncating lineage prevents StackOverflowError in Spark driver DAG planning during iterative graph passes.' },
  { num: 36, title: 'Hard: foreachBatch Upsert Sink for Streaming', difficulty: 'Hard', topic: 'Streaming Lakehouse', companies: ['Walmart', 'Microsoft'], sourceTag: 'Candidate-Reported', prompt: 'Implement a foreachBatch callback function writing micro-batch updates idempotently to a Delta target using batch_id guard.', starter: 'def make_sink(target_table):\n    def process_batch(batch_df, batch_id):\n        pass\n    return process_batch\n', solution: 'from pyspark.sql import functions as F\n\ndef make_sink(target_table):\n    def process_batch(batch_df, batch_id):\n        dedup = batch_df.dropDuplicates(["event_id"])\n        dedup.withColumn("batch_id", F.lit(batch_id)).write.mode("append").saveAsTable(target_table)\n    return process_batch\n', rules: [{ id: 'r1', label: 'Accepts batch_df and batch_id', pattern: 'def\\s+\\w+\\s*\\(.*batch_id', required: true, hint: 'Use foreachBatch signature (batch_df, batch_id).' }, { id: 'r2', label: 'Deduplicates micro-batch', pattern: 'dropDuplicates|row_number', required: true, hint: 'Deduplicate within the micro-batch before writing.' }], hints: ['Always store checkpointLocation for exactly-once replay semantics.'], editorial: 'Idempotent foreachBatch sinks guarantee safe restarts after executor crashes.' },
  { num: 37, title: 'Hard: Optimize AQE Configuration for Skewed Batch', difficulty: 'Hard', topic: 'Spark Tuning', companies: ['Google', 'Amazon', 'JPMorgan'], sourceTag: 'Candidate-Reported', prompt: 'Configure spark.conf for Adaptive Query Execution (AQE), coalescing partitions, and skew join optimization.', starter: 'def configure_spark(spark):\n    pass\n', solution: 'def configure_spark(spark):\n    spark.conf.set("spark.sql.adaptive.enabled", "true")\n    spark.conf.set("spark.sql.adaptive.coalescePartitions.enabled", "true")\n    spark.conf.set("spark.sql.adaptive.skewJoin.enabled", "true")\n    spark.conf.set("spark.sql.autoBroadcastJoinThreshold", str(64 * 1024 * 1024))\n', rules: [{ id: 'r1', label: 'Enables AQE', pattern: 'adaptive\\.enabled', required: true, hint: 'Set spark.sql.adaptive.enabled to true.' }, { id: 'r2', label: 'Enables skewJoin', pattern: 'skewJoin\\.enabled', required: true, hint: 'Set spark.sql.adaptive.skewJoin.enabled to true.' }], hints: ['Enable coalescePartitions alongside skewJoin.'], editorial: 'AQE dynamically adapts shuffle partition counts and splits skewed partitions using runtime stage statistics.' },
  { num: 38, title: 'Hard: Detect Gaps in Daily Partition Landing', difficulty: 'Hard', topic: 'Observability', companies: ['NielsenIQ', 'Deloitte'], sourceTag: 'Common Pattern', prompt: 'Use lag() and datediff() over partition_date to find gaps strictly greater than 1 day.', starter: 'from pyspark.sql import functions as F, Window\n\ndef find_gaps(dates_df):\n    return dates_df\n', solution: 'from pyspark.sql import functions as F, Window\n\ndef find_gaps(dates_df):\n    w = Window.orderBy("partition_date")\n    return dates_df.dropDuplicates(["partition_date"]).withColumn("prev_date", F.lag("partition_date").over(w)).withColumn("gap_days", F.datediff("partition_date", "prev_date")).filter(F.col("gap_days") > 1)\n', rules: [{ id: 'r1', label: 'Computes datediff', pattern: 'datediff\\s*\\(', required: true, hint: 'Use F.datediff("partition_date", "prev_date").' }, { id: 'r2', label: 'Filters gap_days > 1', pattern: 'gap_days.*>\\s*1', required: true, hint: 'Filter gap_days > 1.' }], hints: ['Deduplicate dates first.'], editorial: 'Automated partition completeness checks catch silent upstream feed outages before executives spot missing KPIs.' },
  { num: 39, title: 'Hard: Nested Struct Transformation Without UDF', difficulty: 'Hard', topic: 'Complex Types', companies: ['Google', 'EPAM'], sourceTag: 'Common Pattern', prompt: 'Transform an array of item structs using higher-order F.transform() to compute line_total inside Spark JVM.', starter: 'from pyspark.sql import functions as F\n\ndef enrich_items(df):\n    return df\n', solution: 'from pyspark.sql import functions as F\n\ndef enrich_items(df):\n    return df.withColumn("items_total", F.transform("items", lambda x: x.withField("line_total", x["qty"] * x["price"])))\n', rules: [{ id: 'r1', label: 'Uses F.transform()', pattern: 'transform\\s*\\(', required: true, hint: 'Use higher-order F.transform() instead of exploding.' }], hints: ['Higher-order array functions avoid explode -> aggregate round trips.'], editorial: 'F.transform() and F.filter() execute natively inside Catalyst without altering row grain.' },
  { num: 40, title: 'Hard: Broadcast Range Join Alternative With Buckets', difficulty: 'Hard', topic: 'Performance', companies: ['Amazon', 'Goldman Sachs'], sourceTag: 'Candidate-Reported', prompt: 'Join IP lookup ranges safely by broadcasting the small CIDR range table and filtering start_ip <= ip <= end_ip.', starter: 'from pyspark.sql import functions as F\n\ndef lookup_ip(events_df, cidr_df):\n    return events_df\n', solution: 'from pyspark.sql import functions as F\n\ndef lookup_ip(events_df, cidr_df):\n    return events_df.join(F.broadcast(cidr_df), (F.col("ip_int") >= F.col("start_ip")) & (F.col("ip_int") <= F.col("end_ip")), "left")\n', rules: [{ id: 'r1', label: 'Broadcasts range table', pattern: 'broadcast\\s*\\(', required: true, hint: 'Wrap cidr_df in F.broadcast().' }, { id: 'r2', label: 'Checks range bounds', pattern: '>=.*<=|between', required: true, hint: 'Check start_ip <= ip_int <= end_ip.' }], hints: ['Without broadcasting, Spark falls back to BroadcastNestedLoopJoin or Cartesian shuffle.'], editorial: 'Pre-converting IPs to integers and broadcasting the range table keeps enrichment latency predictable.' },
];

export const PYSPARK_PROBLEMS: Problem[] = [...SPARK_SEEDS, ...SPARK_EXTRA].map((s) => ({
  id: `SPARK-${String(s.num).padStart(3, '0')}`,
  track: 'PySpark',
  title: s.title,
  difficulty: s.difficulty,
  topic: s.topic,
  companies: s.companies,
  sourceTag: s.sourceTag,
  prompt: s.prompt,
  constraints: [],
  examples: [
    {
      input: 'Spark DataFrame input(s)',
      output: 'Clean, shuffle-aware PySpark transformation pipeline passing logical AST validation.',
    },
  ],
  hints: s.hints,
  editorial: s.editorial,
  starterCode: s.starter,
  solutionCode: s.solution,
  pysparkRules: s.rules,
}));
