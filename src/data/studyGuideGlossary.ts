import {
  EXTRA_STUDY_GUIDE_GLOSSARY,
  GLOSSARY_FROM_SCRATCH_ANALOGIES,
} from './studyGuideExtraGlossary';

export interface StudyGuideTermDetail {
  term: string;
  category: string;
  fromScratch?: string;
  plainMeaning: string;
  howToUse: string;
  whatItIs?: string;
  whyUsed?: string;
  whatIsUsed?: string;
  howUsed?: string;
  whereUsed?: string;
  tradeOff?: string;
}

export interface StudyGuideGlossaryEntry extends StudyGuideTermDetail {
  id: string;
  keywords: string[];
  excludeTracks?: string[];
  domain?:
    | 'sql'
    | 'pyspark'
    | 'dsa'
    | 'python'
    | 'streaming'
    | 'storage'
    | 'warehouse'
    | 'modeling'
    | 'genai'
    | 'ml'
    | 'dataops'
    | 'geospatial'
    | 'behavioral'
    | 'cloud';
}

export interface StudyGuideMiniTable {
  columns: string[];
  rows: string[][];
}

export interface SelfContainedStudyGuide {
  id: string;
  kind: 'track' | 'problem';
  badgeLabel: string;
  title: string;
  subtitle: string;
  bigPicture: {
    summary: string;
    whyItMatters: string;
    coreMentalModel: string;
  };
  glossaryTerms: StudyGuideTermDetail[];
  stepByStep: {
    intro: string;
    steps: Array<{
      title: string;
      detail: string;
    }>;
    patternTitle: string;
    patternCode: string;
  };
  workedExample: {
    title: string;
    scenario: string;
    inputLabel: string;
    inputTable?: StudyGuideMiniTable;
    inputText?: string;
    traceSteps: string[];
    outputLabel: string;
    outputTable?: StudyGuideMiniTable;
    outputText?: string;
    takeaway: string;
  };
  edgeCases: Array<{
    caseTitle: string;
    whyItBreaks: string;
    exactRule: string;
  }>;
}

export interface FourPartLearnCard {
  meaning: string;
  syntax: string;
  howItWorksHere: string;
  watchOut: string;
}

function cleanSyntaxString(raw: string): string {
  return raw
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function resolveFiveDimensions(item: StudyGuideTermDetail): Required<
  Pick<
    StudyGuideTermDetail,
    'fromScratch' | 'whatItIs' | 'whyUsed' | 'whatIsUsed' | 'howUsed' | 'whereUsed' | 'tradeOff'
  >
> {
  const fromScratch = item.fromScratch || item.plainMeaning;
  const whatItIs = item.whatItIs || item.plainMeaning;
  const whyUsed =
    item.whyUsed ||
    `Without ${item.term}, implementations in ${item.category} miss edge cases or incur avoidable compute/latency overhead.`;
  const whatIsUsed = item.whatIsUsed || item.term;
  const howUsed = item.howUsed || item.howToUse;
  const whereUsed =
    item.whereUsed || `Production ${item.category.toLowerCase()} pipelines and technical design reviews.`;
  const tradeOff =
    item.tradeOff ||
    `Applying ${item.term} blindly without checking grain, bounds, or failure modes can introduce subtle bugs or cost spikes.`;

  return {
    fromScratch,
    whatItIs,
    whyUsed,
    whatIsUsed,
    howUsed,
    whereUsed,
    tradeOff,
  };
}

export function resolveFourPartLearnCard(item: StudyGuideTermDetail): FourPartLearnCard {
  const dims = resolveFiveDimensions(item);
  const meaning = (item.fromScratch || item.plainMeaning || dims.whatItIs).trim();
  const syntax = cleanSyntaxString(item.whatIsUsed || item.term);
  const howItWorksHere = (dims.howUsed || item.howToUse).trim();
  const watchOut = dims.tradeOff.trim();

  return {
    meaning,
    syntax,
    howItWorksHere,
    watchOut,
  };
}

const CORE_STUDY_GUIDE_GLOSSARY: StudyGuideGlossaryEntry[] = [
  // ================= BASIC & INTERMEDIATE SQL CLAUSES (SEPARATE 1-TERM CARDS) =================
  {
    id: 'sql-select-projection',
    term: 'SELECT (Column Projection)',
    category: 'SQL Basics',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Picks only the exact columns you want to return instead of pulling every column in the table.',
    howToUse:
      'List exact column names (`SELECT product_id, name`) and rename output columns with `AS alias_name` when needed.',
    whatItIs:
      'The SQL clause that chooses which columns (or calculated expressions) appear in your final output table.',
    whyUsed:
      'Keeps output clean and avoids reading unused columns in columnar warehouses like BigQuery and Snowflake—directly cutting cost and run time.',
    whatIsUsed: '`SELECT col1, col2 AS clean_name FROM table_name`.',
    howUsed:
      'Check the expected output columns in the problem statement first and project only those exact columns in order.',
    whereUsed:
      'Every SQL query, warehouse reporting view, and BI extract.',
    tradeOff:
      'Using `SELECT *` in production reads unneeded columns and breaks downstream jobs whenever a new column is added.',
    keywords: ['select', 'projection', 'column projection', 'alias'],
  },
  {
    id: 'sql-where-filtering',
    term: 'WHERE (Row Filtering)',
    category: 'SQL Basics',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Filters individual rows BEFORE grouping or calculations happen—keeping only rows that pass your condition.',
    howToUse:
      'Combine conditions with `AND` (both must be true) or `OR` (either can be true), and group `OR` conditions inside parentheses `(...)`.',
    whatItIs:
      'A row-by-row filter evaluated before `GROUP BY`, `HAVING`, or `SELECT` expressions run.',
    whyUsed:
      'Removes cancelled, invalid, or out-of-range rows early so sums, counts, and joins only process valid data.',
    whatIsUsed: '`WHERE col = value AND col2 >= 100` (or `IS NULL` / `IN (...)`).',
    howUsed:
      'Put raw column conditions in `WHERE` (`status = "COMPLETED"`) and avoid wrapping filter columns in functions so indexes/partitions still work.',
    whereUsed:
      'Almost every SQL query, data cleaning step, and incremental partition filter.',
    tradeOff:
      'Mixing `AND` and `OR` without parentheses `(a OR b) AND c` changes the logic because `AND` runs before `OR`.',
    keywords: ['where clause', 'and condition', 'or condition'],
  },
  {
    id: 'sql-distinct',
    term: 'DISTINCT (Removing Duplicate Rows)',
    category: 'SQL Deduplication',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Drops identical duplicate rows so each unique value or combination appears only once in the output.',
    howToUse:
      'Put `DISTINCT` right after `SELECT` (`SELECT DISTINCT author_id AS id`) or inside `COUNT(DISTINCT user_id)`.',
    whatItIs:
      'A SQL keyword that collapses exact duplicate rows (across all selected columns) down to one copy.',
    whyUsed:
      'Prevents counting the same user, author, or event multiple times when the table has repeated actions.',
    whatIsUsed: '`SELECT DISTINCT col1, col2` or `COUNT(DISTINCT col)`.',
    howUsed:
      'Use `DISTINCT` when any duplicate copy is identical; use `ROW_NUMBER()` instead when you need to keep the earliest or latest row specifically.',
    whereUsed:
      'Unique visitor reports, self-view audits, and quick dedup queries.',
    tradeOff:
      '`SELECT DISTINCT` requires sorting or hashing all selected columns—do not use it blindly to hide broken fan-out joins.',
    keywords: ['distinct', 'without duplicates', 'unique values'],
  },
  {
    id: 'sql-order-by',
    term: 'ORDER BY (Sorting Output Rows)',
    category: 'SQL Basics',
    domain: 'sql',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Sorts the final query output from smallest to largest (`ASC`) or largest to smallest (`DESC`).',
    howToUse:
      'Add a tie-breaker column (`ORDER BY total_spend DESC, customer_id ASC`) so equal values always sort predictably.',
    whatItIs:
      'The sorting step that runs near the end of a SQL query to order returned rows.',
    whyUsed:
      'SQL tables have no guaranteed row order—without `ORDER BY`, results can shuffle differently between runs.',
    whatIsUsed: '`ORDER BY col1 DESC, col2 ASC`.',
    howUsed:
      'Check whether the problem asks for ascending (`ASC`, default) or descending (`DESC`) order, and add a primary key tie-breaker when ties are possible.',
    whereUsed:
      'Leaderboards, Top-N queries, time-series logs, and paginated UI feeds.',
    tradeOff:
      'Sorting billions of rows in a distributed warehouse is expensive—pair with `LIMIT` or filter early before sorting.',
    keywords: ['sorted by', 'order by', 'ascending', 'descending'],
  },
  {
    id: 'sql-limit-offset',
    term: 'LIMIT & OFFSET (Slicing Top N or Page)',
    category: 'SQL Paging & Top-N',
    domain: 'sql',
    excludeTracks: ['behavioral'],
    plainMeaning:
      '`LIMIT N` stops after returning N rows; `OFFSET M` skips the first M sorted rows before starting.',
    howToUse:
      'Always pair `LIMIT` and `OFFSET` with a deterministic `ORDER BY` (including a unique tie-breaker column).',
    whatItIs:
      'SQL result-slicing clauses that cap how many rows return and skip a starting count.',
    whyUsed:
      'Fetches Top-1 / Top-N rows or specific pages cleanly without returning the whole table.',
    whatIsUsed: '`ORDER BY metric DESC, id ASC LIMIT 5 OFFSET 5`.',
    howUsed:
      'Sort first, then apply `LIMIT` (and `OFFSET` only for small pages); if ties must all be included, use `DENSE_RANK()` instead of `LIMIT`.',
    whereUsed:
      'Second highest value queries, Top-N lists, and basic SQL page slices.',
    tradeOff:
      '`OFFSET` slows down on deep pages (page 10,000 scans and discards 100k rows) and `LIMIT 1` hides tied winners.',
    keywords: ['limit', 'offset', 'second highest', 'nth highest'],
  },
  {
    id: 'sql-group-by',
    term: 'GROUP BY (Grouping & Summarizing)',
    category: 'SQL Aggregation',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Buckets rows that share the same key (such as per department, per user, or per day) and collapses each bucket into one summary row.',
    howToUse:
      'Put every non-aggregated column from `SELECT` inside `GROUP BY`, then compute `COUNT()`, `SUM()`, or `AVG()` per group.',
    whatItIs:
      'The SQL clause that turns many detail rows into one summary row per unique group key.',
    whyUsed:
      'Answers "per-group" questions—total spend per customer, trips per zone, or average salary per department.',
    whatIsUsed: '`GROUP BY group_col1, group_col2` paired with `SUM()`, `COUNT()`, `AVG()`, `MIN()`, `MAX()`.',
    howUsed:
      'Decide what ONE output row should represent ("one row per customer"), put that key in `GROUP BY`, and aggregate everything else.',
    whereUsed:
      'Daily KPI tables, customer rollups, cohort counts, and billing reports.',
    tradeOff:
      'Collapses individual rows into summaries—if you still need row-level details alongside group totals, use `PARTITION BY` window functions instead.',
    keywords: ['group by', 'per category', 'per customer', 'per department', 'per user', 'grouped by'],
  },
  {
    id: 'sql-having',
    term: 'HAVING (Filtering Groups After Aggregation)',
    category: 'SQL Aggregation',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      '`WHERE` filters raw rows BEFORE grouping; `HAVING` filters summary groups AFTER `GROUP BY` has added things up.',
    howToUse:
      'Use `WHERE` for row conditions (`status = "COMPLETED"`) and `HAVING` for group totals (`HAVING COUNT(*) > 1` or `HAVING SUM(amount) >= 200`).',
    whatItIs:
      'A post-aggregation filter applied to groups created by `GROUP BY`.',
    whyUsed:
      'SQL cannot check `SUM()` or `COUNT()` inside `WHERE` because those totals do not exist yet before grouping.',
    whatIsUsed: '`GROUP BY key HAVING COUNT(*) > 1` (or `HAVING SUM(col) >= N`).',
    howUsed:
      'Filter individual rows in `WHERE` first for speed, group with `GROUP BY`, and put aggregate thresholds in `HAVING`.',
    whereUsed:
      'Finding duplicate emails (`COUNT(*) > 1`), high-spend accounts, and relational division (`COUNT(DISTINCT cat) = total_cats`).',
    tradeOff:
      'Putting raw row filters in `HAVING` instead of `WHERE` wastes work grouping rows that should have been thrown out upfront.',
    keywords: ['having', 'at least', 'more than', 'duplicate email'],
  },
  {
    id: 'sql-inner-join',
    term: 'INNER JOIN (Matching Rows in Both Tables)',
    category: 'SQL Joins',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Combines columns from two tables only when the join key matches on BOTH sides—rows without a match are left out.',
    howToUse:
      'Always check whether unmatched rows (like customers with 0 orders) must stay (`LEFT JOIN`) or be excluded (`INNER JOIN`).',
    whatItIs:
      'The default table join returning only pairs where the `ON` condition evaluates to true in both tables.',
    whyUsed:
      'Enriches facts (like orders) with dimension attributes (like product names or customer tiers) cleanly.',
    whatIsUsed: '`FROM table_a a JOIN table_b b ON a.key = b.key`.',
    howUsed:
      'Verify key uniqueness on at least one side before joining so 1-to-many or many-to-many keys do not accidentally multiply row counts.',
    whereUsed:
      'Combining normalized tables, filtering only active matched entities, and star-schema queries.',
    tradeOff:
      'Silently drops entities with zero matching child rows—use `LEFT JOIN` whenever 0-count entities must still show up.',
    keywords: ['inner join', 'join two tables'],
  },
  {
    id: 'sql-self-join',
    term: 'Self Join (Joining a Table to Itself)',
    category: 'SQL Joins',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Joins a table to a second alias of itself (`FROM Employee e JOIN Employee m ON e.managerId = m.id`) to compare two rows inside the same table.',
    howToUse:
      'Give the table two clear aliases (like `e` for employee and `m` for manager, or `today` and `yesterday`) and join on the relationship.',
    whatItIs:
      'Comparing two rows from the exact same table side-by-side using two distinct table aliases.',
    whyUsed:
      'Solves parent-child lookups (`managerId -> id`), consecutive day comparisons, and same-table pair matching.',
    whatIsUsed: '`FROM tbl a JOIN tbl b ON a.parent_id = b.id` (or `DATE(a.dt, "-1 day") = b.dt`).',
    howUsed:
      'Use clear aliases (`a`, `b` or `emp`, `mgr`) and watch for duplicate symmetric pairs (`a.id < b.id`). For sequential rows, check if `LAG()` is cleaner.',
    whereUsed:
      'Employee-manager salary comparisons, Rising Temperature day-over-day checks, and mutual friendships.',
    tradeOff:
      'Self-joining without an equality key or date index can trigger slow quadratic O(N^2) scans compared to window functions like `LAG()`.',
    keywords: ['self join', 'self-join', 'manager', 'rising temperature', 'consecutive day'],
  },
  {
    id: 'sql-cross-join',
    term: 'CROSS JOIN (All Combinations / Scaffold Grid)',
    category: 'SQL Joins',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Pairs every row in Table A with every row in Table B to build a complete grid of all possible combinations—even pairs with zero real events.',
    howToUse:
      'Build a full grid (`Students CROSS JOIN Subjects`), then `LEFT JOIN` actual events (`Examinations`) onto it so missing combinations show `0`.',
    whatItIs:
      'Cartesian product join pairing each row of the first table with every row of the second table.',
    whyUsed:
      'Missing combinations (like a student who attended 0 exams for Math) cannot appear via `GROUP BY` alone unless you scaffold the grid first.',
    whatIsUsed: '`FROM dim_a CROSS JOIN dim_b LEFT JOIN fact_events ON ...`.',
    howUsed:
      'Use `CROSS JOIN` only between small dimension/calendar tables before `LEFT JOIN`ing your large fact table.',
    whereUsed:
      'Student-exam attendance matrices, store-by-date zero-sales reports, and calendar date spines.',
    tradeOff:
      'Running `CROSS JOIN` between two large tables explodes row count (`M x N`) and crashes memory—never cross-join raw fact tables.',
    keywords: ['cross join', 'scaffold', 'every combination', 'cartesian'],
  },
  {
    id: 'sql-case-when',
    term: 'CASE WHEN (Conditional If / Else & Pivoting)',
    category: 'SQL Expressions',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Works like an `if / elif / else` check inside SQL—assigning labels, buckets, or turning row statuses into separate summary columns.',
    howToUse:
      'Write `SUM(CASE WHEN status = "COMPLETED" THEN amount ELSE 0 END)` to pivot multiple metrics side by side in one pass.',
    whatItIs:
      'SQL’s conditional expression returning different values depending on which boolean rule matches first.',
    whyUsed:
      'Creates buckets ("Low/Medium/High"), safely handles custom flags, and pivots statuses into columns in a single scan.',
    whatIsUsed: '`CASE WHEN condition THEN val1 ELSE val2 END`.',
    howUsed:
      'Order `WHEN` rules from most specific to most general (SQL stops at the first true match), and always include an explicit `ELSE` fallback.',
    whereUsed:
      'Conditional aggregation (`SUM(CASE WHEN ...)`), salary brackets, cancellation rates, and pivot reports.',
    tradeOff:
      'Forgetting `ELSE 0` returns `NULL` on unmatched rows, which makes `COUNT(CASE WHEN ... END)` count non-nulls (`1` vs `NULL`!) while `SUM` prefers `0`.',
    keywords: ['case when', 'conditional aggregation', 'pivot', 'if else'],
  },
  {
    id: 'sql-count-distinct',
    term: 'COUNT(DISTINCT ...) vs. COUNT(*)',
    category: 'SQL Aggregation',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      '`COUNT(*)` counts every row (including duplicates and NULLs); `COUNT(col)` skips NULLs; `COUNT(DISTINCT col)` counts how many different non-NULL values exist.',
    howToUse:
      'Use `COUNT(DISTINCT user_id)` for unique users or unique categories, and use `COUNT(right.id)` (never `COUNT(*)`) after a `LEFT JOIN` so unmatched rows count as `0`.',
    whatItIs:
      'Aggregation counting rules differing in whether duplicates and NULL values are included.',
    whyUsed:
      'Counting `COUNT(*)` after a `LEFT JOIN` counts the unmatched NULL placeholder row as `1` instead of `0`—one of the most common SQL bugs.',
    whatIsUsed: '`COUNT(DISTINCT col)` for unique counts; `COUNT(right_table.id)` for safe `LEFT JOIN` counts.',
    howUsed:
      'Check if a row with zero matches should report `0`: if so, always count a non-null column from the right table, not `*`.',
    whereUsed:
      'Daily Active Users (DAU), distinct categories bought, and zero-match `LEFT JOIN` reports.',
    tradeOff:
      'Exact `COUNT(DISTINCT ...)` requires memory across distributed workers—in huge streaming estimates, warehouses offer `APPROX_COUNT_DISTINCT` (HyperLogLog).',
    keywords: ['count(distinct', 'distinct count', 'unique users', 'dau', 'active users'],
  },
  {
    id: 'sql-union-all',
    term: 'UNION ALL vs. UNION',
    category: 'SQL Set Operations',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      '`UNION ALL` stacks two query results together as-is (fast, keeps duplicates); `UNION` stacks them and deduplicates identical rows (slower sort/hash).',
    howToUse:
      'Default to `UNION ALL` whenever the two blocks already produce distinct rows or when duplicates should be preserved; match column counts and types in both queries.',
    whatItIs:
      'SQL set operators that vertically combine rows from two `SELECT` statements with matching columns.',
    whyUsed:
      'Stacks friend/follower pairs (`id1 -> id2` and `id2 -> id1`), combines `OR` branches into index-friendly queries, and merges multi-source tables.',
    whatIsUsed: '`SELECT col1, col2 FROM a UNION ALL SELECT col1, col2 FROM b`.',
    howUsed:
      'Make sure both `SELECT` queries return the same number of columns in the same order, and apply `ORDER BY` only once at the very end.',
    whereUsed:
      'Unpivoting friend pairs, combining regional tables, and `OR` -> `UNION ALL` optimization.',
    tradeOff:
      'Using `UNION` by habit adds an extra deduplication shuffle and can silently drop valid identical rows (like two different users having the same name).',
    keywords: ['union all', 'union'],
  },
  {
    id: 'sql-string-funcs',
    term: 'SQL String Cleanup (LOWER, TRIM, LENGTH, SUBSTR)',
    category: 'SQL String Functions',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Cleans and checks text values: `TRIM()` removes leading/trailing spaces, `LOWER()`/`UPPER()` normalizes letter case, `LENGTH()` counts characters, and `SUBSTR()` slices text.',
    howToUse:
      'Normalize keys (`LOWER(TRIM(email))`) in BOTH `SELECT` and `GROUP BY` before deduplicating dirty CRM or user text.',
    whatItIs:
      'Built-in SQL text helpers for standardizing casing, spacing, length validation, and substring extraction.',
    whyUsed:
      '`" Alice@Co.com "` and `"alice@co.com"` look different to `GROUP BY` unless cleaned first.',
    whatIsUsed: '`LOWER()`, `UPPER()`, `TRIM()`, `LENGTH()`, `SUBSTR()` / `CONCAT()`.',
    howUsed:
      'Apply string normalization inside a CTE or `GROUP BY` expression before counting or joining.',
    whereUsed:
      'Dirty CRM lead deduplication, invalid tweet length filtering, name formatting, and email checks.',
    tradeOff:
      'Wrapping an indexed filter column inside `LOWER(col)` in `WHERE` prevents index/partition pruning—store pre-normalized columns when possible.',
    keywords: ['lower', 'upper', 'trim', 'length', 'substr', 'concat', 'string', 'whitespace', 'case-insensitive', 'email'],
  },
  {
    id: 'sql-string-agg',
    term: 'GROUP_CONCAT() / STRING_AGG()',
    category: 'SQL Aggregation',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Glues multiple text values from a group into one comma-separated string (like `"apple,banana,pear"`).',
    howToUse:
      'Deduplicate or sort distinct values inside a CTE first (`SELECT DISTINCT sell_date, product ORDER BY product`), then combine with `GROUP_CONCAT(product, ",")`.',
    whatItIs:
      'String-concatenating aggregate function collapsing rows in a group into one delimited text list.',
    whyUsed:
      'Displays all products sold on a date, all tags on an order, or all group members in a single compact row.',
    whatIsUsed: '`GROUP_CONCAT(col ORDER BY col SEPARATOR ",")` (MySQL/SQLite CTE) or `STRING_AGG(col, "," ORDER BY col)` (BigQuery/Postgres).',
    howUsed:
      'Note that SQLite does not allow `ORDER BY` inside `GROUP_CONCAT(DISTINCT ...)` directly—sort in a pre-deduped subquery first!',
    whereUsed:
      'Group Sold Products By Date, order tag summaries, and comma-separated audit lists.',
    tradeOff:
      'Long concatenated strings can hit engine byte caps—for structured analytics, `ARRAY_AGG` or keeping rows normalized is safer.',
    keywords: ['group_concat', 'string_agg', 'comma-separated'],
  },
  {
    id: 'sql-date-math',
    term: 'SQL Date Arithmetic & Bucketing',
    category: 'SQL Dates & Time',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Extracts calendar parts (`YEAR`, `MONTH`, `DATE`), computes gaps between two dates (`JULIANDAY` / `DATEDIFF`), or shifts dates by +/- N days.',
    howToUse:
      'Filter dates with half-open ranges (`ts >= "2026-02-01" AND ts < "2026-03-01"`) so timestamps near `23:59:59` are never missed.',
    whatItIs:
      'SQL functions and interval math for comparing timestamps, bucketing into months/days, and finding day gaps.',
    whyUsed:
      'Powers retention cohorts ("returned next day"), consecutive-day streaks, and monthly revenue rollups cleanly.',
    whatIsUsed: '`DATE()`, `STRFTIME("%Y-%m", dt)` (SQLite), `DATE_TRUNC()` (BigQuery/Snowflake), `DATE(dt, "+1 day")`, `DATEDIFF` / `JULIANDAY`.',
    howUsed:
      'Keep raw date columns unwrapped in `WHERE` when filtering time windows, and bucket in `SELECT`/`GROUP BY`.',
    whereUsed:
      'Day-1 retention, 30-minute session timeouts, monthly transactions, and Rising Temperature.',
    tradeOff:
      'Wrapping `WHERE DATE(ts) = ...` disables warehouse partition pruning—prefer `ts >= start AND ts < next_day`.',
    keywords: ['datediff', 'julianday', 'strftime', 'date_trunc', 'date_add', 'date arithmetic', '30-minute', 'day-1 retention', 'cohort'],
  },
  {
    id: 'sql-three-valued-null',
    term: 'IS NULL & Three-Valued Logic (TRUE / FALSE / UNKNOWN)',
    category: 'SQL NULL-Safety',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'In SQL, `NULL` means "unknown"—comparing `referee_id != 2` when `referee_id` is `NULL` evaluates to `UNKNOWN`, so SQL drops that row unless you also check `IS NULL`.',
    howToUse:
      'Never write `col = NULL` or `col != NULL`. Always write `col IS NULL`, `col IS NOT NULL`, or `COALESCE(col, -1) != 2`.',
    whatItIs:
      'SQL’s three-valued boolean rule where any normal comparison (`=`, `!=`, `<`) involving `NULL` produces `UNKNOWN`, which `WHERE` treats as false.',
    whyUsed:
      'Prevents silently losing valid rows that simply have missing optional attributes (like customers with no referee or uncategorized items).',
    whatIsUsed: '`WHERE referee_id IS NULL OR referee_id != 2` (or `IS NOT DISTINCT FROM`).',
    howUsed:
      'Whenever filtering with `!=` or `NOT IN`, ask: "What should happen if this column is `NULL`?"',
    whereUsed:
      'Customer Referee queries, optional foreign keys, anti-joins, and sparse survey fields.',
    tradeOff:
      'Using `COALESCE(col, -1) != 2` is concise, but explicit `col IS NULL OR col != 2` preserves index/optimizer clarity.',
    keywords: ['is null', 'three-valued', 'referee_id', 'unknown'],
  },
  {
    id: 'sql-float-division',
    term: 'Float Division (`1.0 *`) & ROUND()',
    category: 'SQL Precision & Metrics',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Dividing two whole integers in SQL (`1 / 2`) throws away decimals and gives `0`. Multiplying by `1.0` or `100.0` first keeps exact decimals, and `ROUND(..., 2)` formats them.',
    howToUse:
      'Always write `ROUND(100.0 * numerator / NULLIF(denominator, 0), 2)` for rates and percentages.',
    whatItIs:
      'Explicit floating-point promotion (`1.0 *` or `CAST AS REAL/FLOAT`) combined with decimal rounding.',
    whyUsed:
      'Fixes one of the sneakiest silent SQL bugs where CTR, pass rate, or average scores round down to `0`.',
    whatIsUsed: '`1.0 * col`, `100.0 * SUM(a) / NULLIF(SUM(b), 0)`, `ROUND(expr, 2)`.',
    howUsed:
      'Promote the numerator to float BEFORE dividing (`100.0 *`), guard zero denominators with `NULLIF(..., 0)`, and round only at the very end.',
    whereUsed:
      'CTR rates, cancellation rates, RRF scores (`1.0 / (60 + rank)`), average prices, and SLA metrics.',
    tradeOff:
      'Rounding intermediate numbers before summing creates rounding drift—always `ROUND()` once at final display.',
    keywords: ['round(', 'integer division', 'float division', 'decimal', 'cancellation rate', 'percentage', 'ctr_pct'],
  },
  {
    id: 'sql-gaps-islands',
    term: 'Gaps & Islands (`id - ROW_NUMBER()` Streak Trick)',
    category: 'SQL Pattern',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet', 'python'],
    plainMeaning:
      'Groups consecutive numbers or consecutive days into streaks: because both the date (or `id`) and `ROW_NUMBER()` step up by +1 on consecutive rows, their difference stays constant for the whole streak!',
    howToUse:
      'Compute `grp = DATE(dt, "-" || ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY dt) || " days")` (or `id - ROW_NUMBER()`), then `GROUP BY user_id, grp`.',
    whatItIs:
      'A classic SQL window pattern for merging uninterrupted sequences into `[start, end, length]` summary rows.',
    whyUsed:
      'Finds active user streaks, consecutive stadium attendance, or continuous server uptime in one clean pass without self-joins or loops.',
    whatIsUsed: '`ROW_NUMBER() OVER (PARTITION BY entity ORDER BY seq)` subtracted from `seq` or `date`.',
    howUsed:
      '1) Deduplicate duplicate dates per user first so `ROW_NUMBER()` steps strictly by 1 per day, 2) Subtract rank from sequence, 3) Group by that constant key.',
    whereUsed:
      'Consecutive Numbers, Human Traffic of Stadium, user login streaks, and SLA outage intervals.',
    tradeOff:
      'Duplicate dates for the same user break `dt - ROW_NUMBER()` unless you deduplicate to one row per `(user_id, dt)` first.',
    keywords: ['gaps and islands', 'gaps & islands', 'consecutive', 'streak', 'stadium'],
  },

  // ================= SQL WINDOW FUNCTIONS (1-CARD-PER-FUNCTION) =================
  {
    id: 'partition-by',
    term: 'PARTITION BY (Window Grouping)',
    category: 'SQL Window Function',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Splits rows into separate groups (one per `user_id`, `category`, or `department`) for a window calculation—while keeping every original row visible instead of collapsing them like `GROUP BY`.',
    howToUse:
      'Place your grouping key inside `OVER (PARTITION BY key_col ORDER BY sort_col)`. Leave `PARTITION BY` out only when the whole table is one group.',
    whatItIs:
      'The grouping clause inside `OVER (...)` that runs calculations independently per entity while preserving row-level detail.',
    whyUsed:
      'Lets you attach a user’s rank, running total, or previous timestamp directly onto every event row without messy self-joins.',
    whatIsUsed: '`OVER (PARTITION BY col_a, col_b ORDER BY ...)`.',
    howUsed:
      'Ask "for EACH what?" (each user? each category? each campaign?) and put that column inside `PARTITION BY`.',
    whereUsed:
      'Top-N per category, user sessionization, deduplication, and running balances.',
    tradeOff:
      'Leaving out `PARTITION BY` on big data sends all rows to a single worker; putting a skewed key (like `NULL`) causes a slow straggler partition.',
    keywords: ['partition by', 'over (', 'over(', 'window function', 'window frame', 'running total', 'running sum'],
  },
  {
    id: 'order-by-window',
    term: 'ORDER BY inside OVER (...)',
    category: 'SQL Window Function',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Sets the exact step-by-step sequence inside each window group so functions like `ROW_NUMBER()`, `LAG()`, and running sums know which row comes first.',
    howToUse:
      'Always add a unique tie-breaker column (`ORDER BY event_ts ASC, event_id ASC`) whenever two rows could share the same timestamp or score.',
    whatItIs:
      'The sorting rule inside `OVER (...)` controlling sequence order for ranking, navigation, and cumulative math.',
    whyUsed:
      'Without a deterministic order + tie-breaker, running totals and "latest row" winners can flip unpredictably across runs.',
    whatIsUsed: '`OVER (PARTITION BY ... ORDER BY ts ASC, unique_id ASC)`.',
    howUsed:
      'Sort by the metric or timestamp first, then append a unique key (`id`, `event_id`) to break any ties.',
    whereUsed:
      'Cumulative sums, chronological `LAG()` gaps, and latest-record deduplication.',
    tradeOff:
      'Adding `ORDER BY` inside `OVER(...)` changes the default window frame from the whole group to `UNBOUNDED PRECEDING AND CURRENT ROW`—watch out with `LAST_VALUE()`!',
    keywords: ['over (order by', 'over(order by', 'tie-breaker', 'cumulative'],
  },
  {
    id: 'rows-between',
    term: 'ROWS BETWEEN (Physical Window Frame)',
    category: 'SQL Window Frame',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Tells a window calculation to look at an exact count of neighboring rows before/after the current row (like "this row plus the 6 rows above it").',
    howToUse:
      'Use `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW` for 7-row rolling averages, or `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING` for `LAST_VALUE()`.',
    whatItIs:
      'A physical row-offset window frame counting exact rows relative to the current row inside a partition.',
    whyUsed:
      'Unlike `RANGE`, `ROWS` handles duplicate timestamps cleanly one row at a time and fixes `LAST_VALUE()` only seeing up to `CURRENT ROW`.',
    whatIsUsed: '`OVER (... ORDER BY dt ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)`.',
    howUsed:
      'Ensure there is 1 row per day first (fill missing calendar days if needed), then specify exact `PRECEDING` and `FOLLOWING` bounds.',
    whereUsed:
      '7-day moving averages, rolling 3-month sums, cumulative capacity caps, and `LAST_VALUE()`.',
    tradeOff:
      'If a date is missing from the table, `6 PRECEDING` steps back 6 existing rows rather than 6 calendar days—use `RANGE` on epoch seconds or left-join a calendar table when days can be missing.',
    keywords: ['rows between', 'rolling', 'moving average', '7-day', 'window frame', 'preceding', 'following'],
  },
  {
    id: 'range-between',
    term: 'RANGE BETWEEN (Value / Time Window Frame)',
    category: 'SQL Window Frame',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Includes every row whose value or timestamp falls within a numeric/time distance from the current row—and automatically groups tied values together.',
    howToUse:
      'Use `RANGE BETWEEN INTERVAL 6 DAY PRECEDING AND CURRENT ROW` (BigQuery/Postgres) when calendar dates have gaps and you want a true 7-day time span.',
    whatItIs:
      'A logical value-based window frame based on the `ORDER BY` column’s value rather than physical row count.',
    whyUsed:
      'Handles sparse event timestamps cleanly (like a true 7-day or 60-minute rolling window even when some days have 0 events).',
    whatIsUsed: '`RANGE BETWEEN INTERVAL 6 DAY PRECEDING AND CURRENT ROW` (or numeric offset).',
    howUsed:
      'Remember that `RANGE` is the hidden default whenever you write `ORDER BY` inside `OVER(...)` without an explicit frame!',
    whereUsed:
      '7-day rolling active users with sparse dates, time-bounded fraud windows, and running totals with ties.',
    tradeOff:
      'With `RANGE`, two rows having the same `ORDER BY` value get lumped together in the frame—causing unexpected jumps in running totals if ties aren’t expected.',
    keywords: ['range between', 'sliding calendar', 'time window frame'],
  },
  {
    id: 'sql-last-first-value',
    term: 'FIRST_VALUE() & LAST_VALUE()',
    category: 'SQL Window Function',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Grabs the very first or very last value in an ordered group—useful for comparing every order against a user’s first purchase or latest status.',
    howToUse:
      'For `LAST_VALUE()`, ALWAYS add `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`—otherwise it only returns the current row!',
    whatItIs:
      'Window navigation functions returning the first or last row’s expression inside the active window frame.',
    whyUsed:
      'Attaches first-touch or last-touch attributes (like signup channel or final status) onto every row in one scan.',
    whatIsUsed: '`LAST_VALUE(col) OVER (PARTITION BY id ORDER BY ts ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)`.',
    howUsed:
      'Always declare the full partition frame for `LAST_VALUE()`, or reverse `ORDER BY ts DESC` and use `FIRST_VALUE()`.',
    whereUsed:
      'First-touch / last-touch attribution, initial tier lookups, and latest status propagation.',
    tradeOff:
      'Forgetting `ROWS BETWEEN ... UNBOUNDED FOLLOWING` on `LAST_VALUE()` is a classic silent bug that returns the current row itself.',
    keywords: ['last_value', 'first_value', 'first touch', 'last touch'],
  },
  {
    id: 'sql-lag',
    term: 'LAG() (Look Back at Previous Row)',
    category: 'SQL Window Function',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Reads a column value from the previous row inside the same group—without doing a slow self-join.',
    howToUse:
      'Write `LAG(event_ts, 1) OVER (PARTITION BY user_id ORDER BY event_ts)` and remember the very first row of each group returns `NULL`.',
    whatItIs:
      'A window function that peeks 1 (or N) rows backward in an ordered partition.',
    whyUsed:
      'Computes time gaps between clicks (sessionization), day-over-day changes, and tier upgrades/downgrades cleanly.',
    whatIsUsed: '`LAG(col, 1, default_val) OVER (PARTITION BY key ORDER BY ts)`.',
    howUsed:
      'Check `prev_ts IS NULL` for the first event in each group so new users or first sessions are counted properly.',
    whereUsed:
      '30-minute user sessionization, click-fraud 5-second checks, SCD2 upgrade/downgrade tracking, and WoW/MoM growth.',
    tradeOff:
      'Fails to flag the very first row if you only compare `col != prev_col` without checking `prev_col IS NULL`.',
    keywords: ['lag(', 'lag', 'previous row', 'previous value', 'sessionization', 'inactivity gap'],
  },
  {
    id: 'sql-lead',
    term: 'LEAD() (Look Ahead at Next Row)',
    category: 'SQL Window Function',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Reads a column value from the next row inside the same group—handy for finding when an interval ends or checking the next action.',
    howToUse:
      'Write `LEAD(effective_from, 1, "9999-12-31") OVER (PARTITION BY id ORDER BY effective_from)`—supply a default value for the last row!',
    whatItIs:
      'A window function that peeks 1 (or N) rows forward in an ordered partition.',
    whyUsed:
      'Builds SCD2 `effective_to` end dates from event start dates or checks next-step funnel conversions in a single scan.',
    whatIsUsed: '`LEAD(col, 1, fallback) OVER (PARTITION BY key ORDER BY ts)`.',
    howUsed:
      'Pass a third argument as a fallback (`"9999-12-31"` or `NULL`) for the final row of each group.',
    whereUsed:
      'Constructing SCD2 validity windows, funnel next-page tracking, and seat/pair swapping.',
    tradeOff:
      'Returns `NULL` on the last row of every group unless a default third argument is supplied.',
    keywords: ['lead(', 'next row', 'next event', 'adjacent pair'],
  },
  {
    id: 'sql-row-number',
    term: 'ROW_NUMBER() (Unique 1, 2, 3 Ranking)',
    category: 'SQL Ranking Function',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Numbers every row inside a group sequentially (`1, 2, 3, 4...`) with zero ties—so `rn = 1` picks exactly ONE winner per group.',
    howToUse:
      'Filter `WHERE rn = 1` in a CTE (or `QUALIFY`) to keep only the earliest or latest row per ID—always include a unique tie-breaker in `ORDER BY`.',
    whatItIs:
      'Window ranking function assigning strictly unique consecutive integers (`1, 2, 3`) per partition.',
    whyUsed:
      'The gold-standard way to deduplicate streaming retries or keep strictly 1 latest/earliest row per entity.',
    whatIsUsed: '`ROW_NUMBER() OVER (PARTITION BY event_id ORDER BY event_ts ASC, row_id ASC) AS rn`.',
    howUsed:
      'Put `ROW_NUMBER()` inside a CTE, then select `WHERE rn = 1` outside (because SQL forbids window functions inside `WHERE`).',
    whereUsed:
      'Deduplicating retries, latest CDC snapshot picking, and Top-1 without ties.',
    tradeOff:
      'If two rows tie on the sort column without a secondary tie-breaker, `ROW_NUMBER()` picks an arbitrary winner.',
    keywords: ['row_number', 'earliest timestamp', 'latest version', 'latest record'],
  },
  {
    id: 'sql-rank',
    term: 'RANK() (Gap-Skipping Tie Ranking: 1, 1, 3)',
    category: 'SQL Ranking Function',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Gives tied rows the exact same rank (`1, 1`), then SKIPS the taken spots on the next rank (`3`)—like Olympic medals.',
    howToUse:
      'Use `RANK()` when tied winners share a spot AND consume rank positions (`1, 1, 3`); use `DENSE_RANK()` if you want `1, 1, 2`.',
    whatItIs:
      'Window ranking function assigning equal ranks to ties while leaving gaps equal to the number of tied rows.',
    whyUsed:
      'Preserves true positional cutoff when ties happen (e.g., if two items tie for 1st, the next item is 3rd, not 2nd).',
    whatIsUsed: '`RANK() OVER (PARTITION BY category ORDER BY score DESC)`.',
    howUsed:
      'Wrap in a CTE and filter `WHERE rnk = 1` (all tied 1st-place winners) or `<= N`.',
    whereUsed:
      'Top-1 per group with ties, leaderboard standings, and RRF rank scoring.',
    tradeOff:
      'Confusing `RANK()` with `DENSE_RANK()` breaks "Top 3 distinct salaries" questions whenever two people tie at the top.',
    keywords: ['rank(', 'with ties'],
  },
  {
    id: 'sql-dense-rank',
    term: 'DENSE_RANK() (No-Gap Tie Ranking: 1, 1, 2)',
    category: 'SQL Ranking Function',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Gives tied rows the same rank (`1, 1`) and continues immediately with the next integer (`2`)—leaving zero gaps.',
    howToUse:
      'Use `WHERE dr <= 3` whenever a question asks for "Top N highest distinct scores/salaries/products per group handling ties".',
    whatItIs:
      'Window ranking function that assigns equal ranks to ties without skipping subsequent rank numbers.',
    whyUsed:
      'Guarantees that "Top 2" or "Top 3 distinct values per department" includes all tied values cleanly.',
    whatIsUsed: '`DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS dr`.',
    howUsed:
      'Aggregate or group metrics first if needed, compute `DENSE_RANK()` in a CTE, and filter `WHERE dr <= K`.',
    whereUsed:
      'Department Top Three Salaries, Top-2 revenue products per category with dense ties, and leaderboard tiers.',
    tradeOff:
      'Can return more than K rows if multiple items tie inside the top K ranks—which is expected when ties must be preserved.',
    keywords: ['dense_rank', 'dense ties', 'top three', 'top 2', 'top 3'],
  },
  {
    id: 'qualify-clause',
    term: 'QUALIFY Clause (Direct Window Filter)',
    category: 'Analytical SQL',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Lets you filter window function results directly in the same query—saving you from writing a wrapper CTE just to check `WHERE rn = 1`.',
    howToUse:
      'Use `QUALIFY ROW_NUMBER() OVER (...) = 1` in BigQuery, Snowflake, or DuckDB; in SQLite or Postgres, wrap the window in a CTE + `WHERE`.',
    whatItIs:
      'A post-window filtering clause supported by modern analytical warehouses after window functions finish.',
    whyUsed:
      'Makes deduplication and Top-N SQL shorter and easier to read.',
    whatIsUsed: '`SELECT ... FROM tbl QUALIFY ROW_NUMBER() OVER (...) = 1`.',
    howUsed:
      'Put your window filter right in `QUALIFY` for warehouse dialects, or convert to `WITH ranked AS (...) SELECT ... WHERE rn = 1` for portable SQL.',
    whereUsed:
      'BigQuery, Snowflake, Databricks SQL, and DuckDB analytical queries.',
    tradeOff:
      'Not supported in SQLite, MySQL, or PostgreSQL—always know the portable CTE + `WHERE` equivalent.',
    keywords: ['qualify'],
  },
  {
    id: 'sql-coalesce',
    term: 'COALESCE() (Fallback Value for NULL)',
    category: 'SQL NULL-Safety',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Returns the first non-NULL value from a list—most commonly turning missing `NULL` counts or totals into `0` after a `LEFT JOIN`.',
    howToUse:
      'Wrap optional outer-join numbers like `COALESCE(SUM(o.amount), 0.0)` so empty groups show `0` instead of `NULL`.',
    whatItIs:
      'Standard SQL function returning the leftmost non-NULL argument.',
    whyUsed:
      'Keeps dashboards and arithmetic math clean instead of letting one `NULL` blank out an entire calculation (`10 + NULL = NULL`).',
    whatIsUsed: '`COALESCE(expr, 0)` or `COALESCE(phone, email, "N/A")`.',
    howUsed:
      'Apply `COALESCE(..., 0)` around outer-joined sums/averages AFTER joining, not inside `WHERE` filters.',
    whereUsed:
      'Zero-order customers, empty departments, multi-fallback lookups, and clean BI outputs.',
    tradeOff:
      'Wrapping a date/partition column inside `COALESCE(col, ...)` inside `WHERE` prevents warehouse partition pruning.',
    keywords: ['coalesce(', 'coalesce'],
  },
  {
    id: 'sql-nullif',
    term: 'NULLIF() (Safe Zero-Division Guard)',
    category: 'SQL NULL-Safety',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Returns `NULL` if two values match—used as `NULLIF(denominator, 0)` so dividing by zero returns `NULL` safely instead of crashing your query.',
    howToUse:
      'Always wrap denominators in `NULLIF(..., 0)` when computing CTR, conversion rates, or averages (`100.0 * clicks / NULLIF(impressions, 0)`).',
    whatItIs:
      'A two-argument SQL function returning `NULL` when `a = b`, and `a` otherwise.',
    whyUsed:
      'Prevents `Division by zero` pipeline crashes when a campaign has 0 impressions or a batch has 0 rows.',
    whatIsUsed: '`100.0 * numerator / NULLIF(denominator, 0)` (often paired with `COALESCE(..., 0.0)`).',
    howUsed:
      'Put `NULLIF(denom, 0)` around the denominator expression and `COALESCE(..., 0.0)` outside if a 0% fallback is wanted.',
    whereUsed:
      'CTR, conversion rates, error rates, completeness SLIs, and financial ratios.',
    tradeOff:
      'Without outer `COALESCE`, `x / NULLIF(0, 0)` evaluates to `NULL`—decide explicitly whether 0-denominator rows should display `NULL` or `0.0`.',
    keywords: ['nullif(', 'nullif', 'zero division', 'divide by zero', 'zero-division'],
  },
  {
    id: 'left-join-on-vs-where',
    term: 'LEFT JOIN Filter Placement (ON vs. WHERE)',
    category: 'SQL Join Semantics',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Keeps ALL rows from the left table even if the right table has no match. Putting a right-table filter in `WHERE` accidentally deletes those unmatched `NULL` rows and turns it into an `INNER JOIN`.',
    howToUse:
      'Put right-table conditions inside the `ON` clause (`LEFT JOIN trips t ON z.id = t.id AND t.status = "COMPLETED"`) or pre-filter the right table in a CTE.',
    whatItIs:
      'Outer join rule governing whether unmatched left rows survive when filtering optional right-table attributes.',
    whyUsed:
      'Keeps zero-trip zones, zero-click campaigns, or zero-order users visible instead of silently dropping them.',
    whatIsUsed: '`LEFT JOIN right_tbl r ON l.id = r.id AND r.filter_col = ...`.',
    howUsed:
      'Keep left-table filters in `WHERE`; move right-table filters into `ON` or a CTE; count `COUNT(r.id)` instead of `COUNT(*)`.',
    whereUsed:
      'Zero-activity reports, outer joins with status filters, and missing-record audits.',
    tradeOff:
      'Putting a LEFT-table filter inside `ON` does NOT filter out left rows—only right-table filters belong in `ON`.',
    keywords: ['left join', 'outer join', 'zero-impression', 'zero-employee', 'zero completed', 'including 0', 'zero trips'],
  },
  {
    id: 'not-exists-vs-not-in',
    term: 'NOT EXISTS vs. NOT IN (Anti-Join NULL Trap)',
    category: 'SQL Anti-Join',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Finds rows in Table A missing from Table B. Watch out: if `NOT IN (SELECT ...)` sees even ONE `NULL`, SQL returns 0 rows completely! `NOT EXISTS` handles `NULL`s safely.',
    howToUse:
      'Use `WHERE NOT EXISTS (SELECT 1 FROM table_b b WHERE b.id = a.id)` or `LEFT JOIN table_b b ON a.id = b.id WHERE b.id IS NULL`.',
    whatItIs:
      'NULL-safe SQL anti-join patterns for checking absence in another table.',
    whyUsed:
      'Eliminates catastrophic empty-result bugs whenever the subquery column allows `NULL` values.',
    whatIsUsed: '`NOT EXISTS (SELECT 1 FROM sub WHERE sub.key = main.key)` or `LEFT JOIN ... WHERE sub.key IS NULL`.',
    howUsed:
      'Match outer and inner keys inside `NOT EXISTS`; if using `NOT IN`, you must add `WHERE key IS NOT NULL` inside the subquery.',
    whereUsed:
      'Customers who never ordered, unreferenced IDs, missing events, and churn detection.',
    tradeOff:
      '`NOT IN` only works reliably with hardcoded non-null literals like `NOT IN ("CANCELLED", "REFUNDED")`, never nullable subqueries.',
    keywords: ['not exists', 'not in (', 'anti-join', 'never ordered', 'never purchased'],
  },
  {
    id: 'sql-cte',
    term: 'CTE (`WITH` Clause)',
    category: 'SQL Query Structure',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Gives a temporary name (`WITH clean_orders AS (...)`) to an intermediate query step so complex SQL reads top-to-bottom like clean building blocks.',
    howToUse:
      'Split multi-step problems into clear CTE stages: e.g., `deduped -> aggregated -> ranked`, then filter at the bottom.',
    whatItIs:
      'Common Table Expression (`WITH cte AS (...)`) defining a named temporary result set inside one SQL statement.',
    whyUsed:
      'Makes complex joins, pre-aggregations, and window filtering (`WHERE rn = 1`) clean and debuggable without deeply nested subqueries.',
    whatIsUsed: '`WITH step1 AS (...), step2 AS (...) SELECT ... FROM step2`.',
    howUsed:
      'Keep each CTE focused on ONE job (such as deduplicating before joining) so fan-out bugs are easy to spot.',
    whereUsed:
      'Every multi-step analytical SQL query, dbt model, and Top-N / sessionization pipeline.',
    tradeOff:
      'Overusing too many un-materialized CTEs without filtering early can cause some SQL engines to rescan raw tables multiple times.',
    keywords: ['cte', 'with clause', 'common table expression'],
  },
  {
    id: 'cte-with-recursive',
    term: 'Recursive CTE (`WITH RECURSIVE`)',
    category: 'SQL Trees & Spines',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'A `WITH RECURSIVE` query runs repeatedly on its own output—ideal for walking org charts (employee -> manager -> CEO) or generating a continuous calendar of dates.',
    howToUse:
      'Pair a starting base query (`anchor`) with `UNION ALL` and a recursive step (`JOIN cte`), plus a stopping condition or `max_depth` limit.',
    whatItIs:
      'A self-referencing SQL query that loops step-by-step until no new rows are produced.',
    whyUsed:
      'Standard SQL cannot walk variable-depth hierarchies or build missing date ranges cleanly without recursion.',
    whatIsUsed: '`WITH RECURSIVE tree AS (SELECT ... UNION ALL SELECT ... FROM tree JOIN ... WHERE depth < 50)`.',
    howUsed:
      'Always include a depth guard (`depth < N`) or cycle check (`UNION` instead of `UNION ALL`) so bad loops never run forever.',
    whereUsed:
      'Manager hierarchies, category trees, data lineage graphs, and calendar date spines.',
    tradeOff:
      'Forgetting a termination condition or hitting circular data (`A -> B -> A`) causes infinite loops or query depth errors.',
    keywords: ['with recursive', 'recursive cte', 'date spine', 'org chart', 'hierarchy'],
  },
  {
    id: 'unnest-array-agg',
    term: 'UNNEST() / explode() & ARRAY_AGG()',
    category: 'Nested & Repeated Data',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      '`UNNEST()` / `explode()` unpacks a list/array column into separate rows; `ARRAY_AGG()` packs multiple rows back into a single list.',
    howToUse:
      'Use `LEFT JOIN UNNEST(tags)` (BigQuery) or `explode_outer()` (PySpark) so parent rows with empty `[]` lists don’t vanish silently!',
    whatItIs:
      'SQL and Spark helpers for flattening nested array columns into rows and packing rows back into arrays.',
    whyUsed:
      'Warehouses store order items and event tags as nested arrays to avoid joins—unnesting lets you count or filter individual elements cleanly.',
    whatIsUsed: '`LEFT JOIN UNNEST(arr)`, `LEFT JOIN json_each(arr_json) ON 1=1` (SQLite), `F.explode_outer()`, `ARRAY_AGG()`.',
    howUsed:
      'Watch out for fan-out: never `SUM(order.total_amount)` AFTER unnesting `order.items` unless you aggregate items first or divide cleanly.',
    whereUsed:
      'BigQuery repeated `RECORD`/`STRUCT` tables, order line-item arrays, and event parameters.',
    tradeOff:
      'Writing `CROSS JOIN UNNEST(arr)` (the default comma syntax `FROM orders, UNNEST(tags)`) silently drops every row with an empty or NULL array.',
    keywords: ['unnest', 'explode', 'posexplode', 'array_agg', 'json_each', 'nested struct', 'repeated field', 'json array', 'array-of-structs', 'repeated records'],
  },
  {
    id: 'merge-upsert',
    term: 'MERGE INTO (Upsert: Update + Insert)',
    category: 'Warehouse & Lakehouse DML',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Compares incoming staging rows against a target table in one atomic step: updates rows whose key already exists, and inserts brand-new keys.',
    howToUse:
      'Deduplicate your staging rows on the primary key BEFORE running `MERGE INTO`, and include a partition filter on the target `ON` clause.',
    whatItIs:
      'A single SQL command combining conditional `UPDATE`, `INSERT`, and `DELETE` against a target table.',
    whyUsed:
      'Lets pipelines re-run safely after failures (idempotency) without creating duplicate rows or needing manual delete+insert scripts.',
    whatIsUsed: '`MERGE INTO target t USING deduped_src s ON t.id = s.id AND t.dt >= ... WHEN MATCHED THEN UPDATE ... WHEN NOT MATCHED THEN INSERT ...`.',
    howUsed:
      '1) Deduplicate source keys first (`ROW_NUMBER() = 1`), 2) Filter target partition range inside `ON`, 3) Run atomic `MERGE`.',
    whereUsed:
      'CDC warehouse loads, Delta Lake / Iceberg upserts, and dbt incremental `merge` models.',
    tradeOff:
      'If two staged rows match the same target row, `MERGE` crashes with a cardinality error—and omitting a target partition filter forces a full-table scan.',
    keywords: ['merge into', 'upsert'],
  },
  {
    id: 'ratio-of-sums',
    term: 'Ratio-of-Sums vs. Average-of-Ratios',
    category: 'Metrics & Accuracy',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Averaging pre-computed percentages (`AVG(pct)`) treats a tiny 2-row batch the same as a 10M-row batch. Ratio-of-Sums adds up ALL numerators and ALL denominators first, then divides once.',
    howToUse:
      'Compute `ROUND(100.0 * SUM(valid_tiles) / NULLIF(SUM(expected_tiles), 0), 2)` instead of `AVG(batch_pct)`.',
    whatItIs:
      'Weighted aggregation rule that keeps rates, percentages, and averages accurate across groups of different sizes.',
    whyUsed:
      'Prevents Simpson’s paradox and skewed KPIs whenever batch or campaign sizes vary.',
    whatIsUsed: '`100.0 * SUM(numerator) / NULLIF(SUM(denominator), 0)`.',
    howUsed:
      'Store raw numerator and denominator integers in Fact tables rather than pre-divided percentages, and divide at query time.',
    whereUsed:
      'CTR reporting, pipeline completeness SLIs, SLA reliability metrics, and executive dashboards.',
    tradeOff:
      'Slightly longer SQL than `AVG(rate)`, but mathematically required so small outliers do not distort company totals.',
    keywords: ['ratio-of-sums', 'ratio of sums', 'average-of-ratios', 'weighted average', 'completeness_pct', 'ctr'],
  },
  {
    id: 'sql-relational-division',
    term: 'Relational Division ("Matched Every Item in Set")',
    category: 'SQL Set Pattern',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Finds entities (like customers or candidates) that bought or possess EVERY item from a required reference list—not just any item.',
    howToUse:
      'Group by `customer_id` and compare `HAVING COUNT(DISTINCT product_key) = (SELECT COUNT(*) FROM Product)` (and filter valid catalog keys if needed).',
    whatItIs:
      'SQL set-matching pattern verifying full coverage of every member in a target dimension table.',
    whyUsed:
      'Plain `JOIN` + `WHERE` only checks if an entity has at least one match; comparing `COUNT(DISTINCT ...)` against the total target count proves full coverage.',
    whatIsUsed: '`GROUP BY entity_id HAVING COUNT(DISTINCT item_id) = (SELECT COUNT(DISTINCT item_id) FROM items)`.',
    howUsed:
      'Verify foreign keys belong to the target table (in case stray/retired IDs exist) and use `COUNT(DISTINCT item_id)` so buying the same item twice does not count as two items.',
    whereUsed:
      'Customers Who Bought All Products, candidates with all required skills, and pipeline SLA checklist checks.',
    tradeOff:
      'Forgetting `DISTINCT` inside `COUNT(...)` lets someone who bought Product A twice pass a 2-product requirement without buying Product B.',
    keywords: ['purchased every category', 'bought all products', 'relational division', 'all required skills'],
  },

  // ================= PYSPARK & DISTRIBUTED COMPUTE (SEPARATE 1-TERM CARDS) =================
  {
    id: 'broadcast-join',
    term: 'Broadcast Join (Broadcast Hash Join)',
    category: 'PySpark & Distributed Compute',
    domain: 'pyspark',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Sends one full copy of a small lookup table (like country codes under ~10–100MB) to every worker’s memory so the huge table joins locally without moving across the network.',
    howToUse:
      'Wrap the small DataFrame with `F.broadcast(small_df)` inside `.join(...)`—only after checking that it comfortably fits in executor RAM.',
    whatItIs:
      'A Spark join strategy where the Driver broadcasts the smaller DataFrame to all executors so no network shuffle occurs on the giant table.',
    whyUsed:
      'Skips expensive all-to-all sorting and network shuffles—often speeding up joins 10x–50x and avoiding small-side skew.',
    whatIsUsed: '`F.broadcast(dim_df)`, `/*+ BROADCAST(dim) */`, and `spark.sql.autoBroadcastJoinThreshold`.',
    howUsed:
      'Filter and select only needed columns on `dim_df` first, then run `large_df.join(F.broadcast(dim_df), on="key", how="left")`.',
    whereUsed:
      'Enriching huge event/clickstream tables with small user, zone, or country lookup tables in Spark and Databricks.',
    tradeOff:
      'Broadcasting a table larger than executor or driver memory (`spark.driver.maxResultSize`) crashes the job immediately with `OutOfMemoryError`.',
    keywords: ['broadcast', 'f.broadcast', 'autobroadcastjointhreshold', 'map-side join', 'broadcast join'],
  },
  {
    id: 'key-skew',
    term: 'Data / Key Skew (Straggler Tasks)',
    category: 'PySpark & Distributed Compute',
    domain: 'pyspark',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Happens when one ultra-common key (like `NULL`, `"guest"`, or a giant merchant) dumps 90% of the data onto ONE single worker while 199 other workers finish in seconds and sit idle.',
    howToUse:
      'Check Spark UI Stage metrics: if Max Task Duration >> Median Duration and 1 task spills GBs to disk, isolate `NULL`s, enable AQE skew join, or salt hot keys.',
    whatItIs:
      'Severe imbalance across distributed hash partitions caused by a few disproportionately frequent join or grouping keys.',
    whyUsed:
      'Diagnosing key skew is the #1 way Data Engineers rescue 2-hour stuck stages and executor OOM crashes.',
    whatIsUsed: 'Spark UI Max vs. Median Task Time, `groupBy(key).count().orderBy(desc("count"))`, and `NULL` isolation.',
    howUsed:
      'Find the hot keys first, split `NULL` rows out before joining if not needed, and choose AQE or Salting for the remaining hot keys.',
    whereUsed:
      'Spark `join`, `groupBy`, `Window.partitionBy`, and BigQuery/Flink hot-key stages.',
    tradeOff:
      'Adding more executors or raising `spark.sql.shuffle.partitions` does NOT help single-key skew—every row with the same key still hashes to the same 1 partition.',
    keywords: ['key skew', 'data skew', 'skewed', 'skewjoin', 'straggler', 'hot key', 'hot shard', 'hot shards'],
  },
  {
    id: 'salting',
    term: 'Key Salting (Splitting Hot Keys)',
    category: 'PySpark & Distributed Compute',
    domain: 'pyspark',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Attaches a random bucket number (`0..K-1`) to a hot key so Spark spreads that single giant key across K workers instead of overloading one worker.',
    howToUse:
      'For `groupBy`: Stage 1 aggregates by `(key, salt)` and Stage 2 strips `salt` and sums partials. For joins: salt the huge side `0..K-1` and `explode` the matching rows on the other side.',
    whatItIs:
      'A key-splitting pattern (`key + "_" + rand % K`) that breaks single-key bottlenecks across multiple partitions.',
    whyUsed:
      'Solves extreme skew when both tables are too big for Broadcast Join or when `groupBy` / `Window` chokes on one huge key.',
    whatIsUsed: '`F.floor(F.rand() * K)`, `F.explode(F.array([F.lit(i) for i in range(K)]))`, and Two-Stage aggregation.',
    howUsed:
      '1) Salt skewed rows (`0..K-1`), 2) Aggregate partial sums per `(key, salt)`, 3) Re-aggregate final totals by `key` alone.',
    whereUsed:
      'Massive fact-to-fact joins, bot/guest ID traffic, mega-merchants, and busy H3 downtown cells.',
    tradeOff:
      'Exploding the non-skewed join table by factor `K` multiplies its rows `K` times—only salt the identified hot keys (selective salting) when both tables are huge.',
    keywords: ['salting', 'salt', 'salted', 'two-stage aggregation'],
  },
  {
    id: 'spark-aqe',
    term: 'Adaptive Query Execution (AQE)',
    category: 'PySpark & Distributed Compute',
    domain: 'pyspark',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Lets Spark inspect real data sizes *between* stages at runtime so it can merge tiny partitions, switch to Broadcast Joins automatically, and split skewed partitions.',
    howToUse:
      'Ensure `spark.sql.adaptive.enabled = true`, `skewJoin.enabled = true`, and `coalescePartitions.enabled = true` are turned on in Spark 3.x+.',
    whatItIs:
      'Spark 3+ runtime re-optimizer that adjusts physical execution plans using actual shuffle statistics.',
    whyUsed:
      'Static query plans guess wrong when filters or skew distort row sizes—AQE adapts automatically without manual tuning per job.',
    whatIsUsed: '`spark.sql.adaptive.enabled`, `spark.sql.adaptive.skewJoin.enabled`, `spark.sql.adaptive.coalescePartitions.enabled`.',
    howUsed:
      'Verify AQE is enabled in SparkConf and inspect the final AdaptiveSparkPlan in Spark UI SQL tab.',
    whereUsed:
      'Production Spark 3.x, Databricks Runtime, and Dataproc ETL pipelines.',
    tradeOff:
      'AQE only optimizes across shuffle stage boundaries—skew inside custom Python UDFs or single-task aggregations without shuffles still needs explicit fixes.',
    keywords: ['aqe', 'adaptive query', 'adaptive.enabled', 'skewjoin'],
  },
  {
    id: 'spark-spill',
    term: 'Disk Spill & Executor OOM',
    category: 'PySpark & Distributed Compute',
    domain: 'pyspark',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'When a Spark partition holds more data than fits in worker RAM, Spark dumps overflow data onto slow local SSD/disk ("Spill")—or crashes completely with OutOfMemory (`OOM`).',
    howToUse:
      'Watch `Memory Bytes Spilled` and `Disk Bytes Spilled` in Spark UI; fix via smaller partitions, salting skew, avoiding `.collect()`, and dropping Python UDFs.',
    whatItIs:
      'Memory-to-disk overflow during wide shuffles/sorts (`Spill`) and heap exhaustion (`OutOfMemoryError`).',
    whyUsed:
      'Disk spill makes Spark jobs 10x–100x slower and burns cloud SSD/compute costs before crashing outright.',
    whatIsUsed: 'Spark UI `Shuffle Spill (Memory / Disk)`, NVMe scratch tuning, `spark.executor.memoryOverhead`, and skew mitigation.',
    howUsed:
      'Check whether spill happens across ALL tasks (increase shuffle partitions / filter columns early) or just 1–2 tasks (key skew!).',
    whereUsed:
      'Large Sort-Merge Joins, Photon sort tuning, PySpark window sorts, and Driver `.collect()` crashes.',
    tradeOff:
      'Simply raising executor RAM hides leaks temporarily while costing more money—fixing skew and shrinking shuffled columns is cheaper and faster.',
    keywords: ['spill', 'disk spill', 'spill-to-nvme', 'bytes spilled', 'executor oom', 'worker oom', 'oom'],
  },
  {
    id: 'spark-shuffle',
    term: 'Spark Shuffle (Wide vs. Narrow Transformations)',
    category: 'PySpark & Distributed Compute',
    domain: 'pyspark',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Narrow steps (`filter`, `select`, `withColumn`) stay inside each worker partition with zero network traffic; Wide steps (`join`, `groupBy`, `repartition`) shuffle matching keys across the network.',
    howToUse:
      'Filter rows and drop unused columns BEFORE wide shuffles (`join`/`groupBy`), and avoid redundant `.repartition()` calls right before a join.',
    whatItIs:
      'Physical stage boundaries in Spark distinguishing partition-local (narrow) work from all-to-all network transfers (wide shuffle).',
    whyUsed:
      'Network shuffle + serialization + disk sort is usually 70–90% of a Spark job’s runtime and failure risk.',
    whatIsUsed: 'Narrow (`filter`, `map`, `withColumn`) vs. Wide (`groupBy`, `join`, `repartition`, `distinct`, `Window`).',
    howUsed:
      'Look at the Spark UI DAG: every `Exchange` box is a Shuffle—eliminate unnecessary `Exchange` boxes and shrink row width before them.',
    whereUsed:
      'PySpark ETL optimization, Spark SQL DAG tuning, and shuffle partition sizing.',
    tradeOff:
      'Shuffles are unavoidable when grouping or joining huge unsorted tables—unless you pre-bucket/cluster or broadcast the small side.',
    keywords: ['shuffle', 'wide transformation', 'narrow transformation', 'sort-merge join'],
  },
  {
    id: 'spark-repartition-coalesce',
    term: 'repartition() vs. coalesce() vs. repartitionByRange()',
    category: 'PySpark & Distributed Compute',
    domain: 'pyspark',
    excludeTracks: ['behavioral'],
    plainMeaning:
      '`coalesce(N)` shrinks partition count cleanly without a full network shuffle (great before saving files); `repartition(N)` runs a full shuffle to evenly spread or increase partitions.',
    howToUse:
      'Use `coalesce(N)` only to reduce output file count safely; use `repartitionByRange(N, col)` when writing sorted ranges without hot-partition skew.',
    whatItIs:
      'PySpark DataFrame partitioning methods controlling task parallelism and output file counts.',
    whyUsed:
      'Prevents saving 10,000 tiny files into S3/GCS while avoiding slow unnecessary shuffles.',
    whatIsUsed: '`df.coalesce(n)`, `df.repartition(n, "key")`, `df.repartitionByRange(n, "col")`.',
    howUsed:
      'Beware: calling `df.coalesce(1)` right after a heavy transform forces the upstream work to run on 1 single executor unless a shuffle happened first.',
    whereUsed:
      'Output file sizing (~128MB–1GB Parquet files), range-sorted Parquet writes, and pre-partitioning.',
    tradeOff:
      '`coalesce()` can create uneven partition sizes if upstream partitions varied wildly—`repartition()` balances evenly at the cost of a shuffle.',
    keywords: ['repartition', 'coalesce(', 'repartitionbyrange'],
  },

  // ================= STORAGE, PARTITIONING, CLUSTERING & WAREHOUSES =================
  {
    id: 'table-partitioning',
    term: 'Table Partitioning',
    category: 'Warehouse & Lakehouse Storage',
    domain: 'storage',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Splits one giant table into smaller separate slices/folders—most often by day (`DATE(event_ts)`)—so each day’s data lives in its own compartment.',
    howToUse:
      'Choose a low-cardinality time column (`DATE(event_ts)`) so each partition holds ~1GB+; never partition directly by high-cardinality IDs like `user_id`.',
    whatItIs:
      'Coarse-grained physical table organization dividing files into discrete slices by date, timestamp, or integer range.',
    whyUsed:
      'Gives queries hard byte caps, lets ETL swap/drop one day (`insert_overwrite`) cleanly, and makes GDPR data expiration instant.',
    whatIsUsed: 'BigQuery `PARTITION BY DATE(...)`, Iceberg hidden partitioning, Delta `PARTITIONED BY`.',
    howUsed:
      'Require partition filters (`require_partition_filter = TRUE`) on huge fact tables so accidental `SELECT *` queries are blocked.',
    whereUsed:
      'Multi-TB warehouse Fact tables, BigQuery/Iceberg lakes, and daily incremental pipelines.',
    tradeOff:
      'Too many fine-grained partitions (hourly partitions or partitioning by `user_id`) creates millions of tiny files that destroy metadata speed.',
    keywords: ['table partitioning', 'partitioned by', 'partition by date', 'hive partitioning', 'hidden partitioning', 'require_partition_filter', 'over-partition'],
  },
  {
    id: 'partition-pruning',
    term: 'Partition Pruning (Sargable Filtering)',
    category: 'Query Optimization',
    domain: 'storage',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'When your query filters directly on the partition column (`ts >= "2026-11-01"`), the database skips all other date folders completely without opening their files.',
    howToUse:
      'Keep the partitioned/clustered column unwrapped in `WHERE`: write `event_ts >= "2026-11-01" AND event_ts < "2026-11-02"`, NEVER `DATE(event_ts) = ...`!',
    whatItIs:
      'Query-planner optimization that eliminates irrelevant partitions/blocks before scanning storage.',
    whyUsed:
      'Turns a $500 100TB full-table scan into a $0.50 100GB scan in seconds.',
    whatIsUsed: 'Unwrapped range predicates (`>=` and `<`), sargable filters, and `require_partition_filter`.',
    howUsed:
      'Check query plans / `total_bytes_billed` or `partitionsScanned` vs `partitionsTotal`—if they match, pruning failed!',
    whereUsed:
      'BigQuery, Snowflake Micro-Partitions, Spark Parquet/Iceberg/Delta scans, and FinOps tuning.',
    tradeOff:
      'Wrapping a column inside `DATE_TRUNC()`, `DATE()`, `CAST()`, or `COALESCE()` in `WHERE` blinds the optimizer and forces a full scan.',
    keywords: ['partition pruning', 'pruning', 'sargable', 'date_trunc', 'non-sargable', 'full-table scan'],
  },
  {
    id: 'table-clustering',
    term: 'Clustering (`CLUSTER BY` / Z-Order / Liquid Clustering)',
    category: 'Warehouse & Lakehouse Storage',
    domain: 'storage',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Sorts and groups related rows (like `tenant_id` or `user_id`) close together inside storage blocks so filters jump straight to matching files instead of scanning every block.',
    howToUse:
      'Pick 1–4 commonly filtered high-cardinality columns in `CLUSTER BY (tenant_id, user_id)`—ordered from lowest to highest cardinality.',
    whatItIs:
      'Fine-grained intra-partition sorting/colocation using block min/max metadata or space-filling curves (Hilbert / Z-Order).',
    whyUsed:
      'Handles high-cardinality columns like `customer_id` or `h3_index` cleanly without creating millions of tiny partition folders.',
    whatIsUsed: 'BigQuery `CLUSTER BY`, Snowflake `CLUSTER BY`, Delta `CLUSTER BY` (Liquid Clustering) or `ZORDER BY`.',
    howUsed:
      'Pair coarse daily `PARTITION BY` with `CLUSTER BY` on your top join/filter keys; use Liquid Clustering in Delta for evolving query patterns.',
    whereUsed:
      'Multi-tenant SaaS warehouses, Lakehouse storage optimization, and high-cardinality point/range lookups.',
    tradeOff:
      'Re-clustering high-churn tables costs background compute; adding >4 cluster columns dilutes the sort effectiveness of each column.',
    keywords: ['clustering', 'cluster by', 'clustering key', 'z-order', 'zorder', 'liquid clustering'],
  },
  {
    id: 'bigquery-slots',
    term: 'BigQuery Slots & Reservations',
    category: 'GCP BigQuery',
    domain: 'cloud',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'A BigQuery Slot is a virtual CPU that executes SQL stages. On-Demand pricing charges per TB scanned; Editions / Reservations rent steady or autoscaling Slot capacity.',
    howToUse:
      'Monitor `slot_ms` in `INFORMATION_SCHEMA.JOBS`; isolate BI dashboards from heavy ETL backfills using separate Slot Reservations so dashboards never lag.',
    whatItIs:
      'BigQuery’s serverless unit of compute capacity combining CPU, RAM, and shuffle bandwidth.',
    whyUsed:
      'Protects interactive Looker/BI SLAs from noisy-neighbor batch jobs and makes heavy analytical workloads far cheaper than On-Demand TB billing.',
    whatIsUsed: 'BigQuery Editions (Standard/Enterprise/Enterprise Plus), `RESERVATION`, `ASSIGNMENT`, Autoscaling Slots, and `INFORMATION_SCHEMA.JOBS`.',
    howUsed:
      'Split workloads into `BI` vs `PIPELINE` reservations with baseline + autoscaling max slots and track `slot_utilization`.',
    whereUsed:
      'Enterprise Google Cloud analytics, FinOps governance, and mixed BI + ETL concurrency.',
    tradeOff:
      'Over-provisioning baseline slots wastes money during quiet nights; setting max autoscale slots too low causes query queuing.',
    keywords: ['slot', 'slots', 'slot reservation', 'slot reservations', 'slot_ms', 'editions'],
  },
  {
    id: 'bigquery-storage-finops',
    term: 'BigQuery FinOps (`bytes_billed` & Cost Control)',
    category: 'GCP BigQuery',
    domain: 'cloud',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'BigQuery On-Demand bills by how many bytes your query actually reads (`total_bytes_billed`). Dividing raw bytes by `1e9` gives GB (`1e12` gives TB) accurately without integer truncation.',
    howToUse:
      'Project only needed columns (no `SELECT *`), enforce `require_partition_filter`, and divide `bytes_billed / 1e9` as a float.',
    whatItIs:
      'Cloud warehouse telemetry metrics and SQL habits controlling query scan volume and dollar spend.',
    whyUsed:
      'One unpartitioned `SELECT *` query over a 50TB table costs ~$250 every time it runs.',
    whatIsUsed: '`ROUND(SUM(bytes_billed) / 1e9, 2)`, `INFORMATION_SCHEMA.JOBS_BY_PROJECT`, and custom cost quotas.',
    howUsed:
      'Audit top spending teams/queries weekly via billing export tables and fix non-sargable `WHERE` filters.',
    whereUsed:
      'GCP billing exports, chargeback dashboards, and FinOps cost optimization.',
    tradeOff:
      'BigQuery enforces a minimum 10MB billing floor per referenced partition—even if `LIMIT 1` returns 1 row without clustering.',
    keywords: ['bytes_billed', 'finops', 'chargeback', 'cost attribution', 'cost_usd', 'billing export'],
  },
  {
    id: 'snowflake-micro-partitions',
    term: 'Snowflake Micro-Partitions',
    category: 'Snowflake Internals',
    domain: 'warehouse',
    excludeTracks: ['behavioral', 'dsa', 'leetneet', 'databricks'],
    plainMeaning:
      'Snowflake automatically stores all table data inside small compressed columnar files (50–500MB uncompressed) and tracks every file’s min/max values in Cloud Services so irrelevant files are skipped.',
    howToUse:
      'Keep `WHERE` filters sargable (`ts >= ...`, not `DATE_TRUNC("day", ts) = ...`) and check `Query Profile` for `Partitions scanned` vs `Partitions total`.',
    whatItIs:
      'Immutable 50–500MB compressed columnar storage units managed automatically by Snowflake’s storage and metadata layers.',
    whyUsed:
      'Delivers sub-second pruning across petabytes without manual B-tree indexes when filters match natural or clustered order.',
    whatIsUsed: 'Micro-partition min/max metadata, `SYSTEM$CLUSTERING_INFORMATION`, and Query Profile pruning stats.',
    howUsed:
      'Sort data on insert or define `CLUSTER BY` for large tables (>1TB) whose query filters miss natural ingestion order.',
    whereUsed:
      'Snowflake Query Profile tuning, large fact scans, and Time Travel / Zero-Copy Clones.',
    tradeOff:
      'Re-clustering high-churn tables burns background Automatic Clustering credits; always verify query volume justifies clustering.',
    keywords: ['micro-partition', 'micro-partitions', 'snowpark', 'search optimization', 'unistore', 'hybrid tables'],
  },
  {
    id: 'dynamic-tables-vs-streams',
    term: 'Snowflake Dynamic Tables vs. Streams + Tasks',
    category: 'Snowflake Orchestration',
    domain: 'warehouse',
    excludeTracks: ['behavioral', 'dsa', 'leetneet', 'databricks'],
    plainMeaning:
      'Dynamic Tables refresh declarative SQL tables automatically to stay within a freshness target (`TARGET_LAG`); Streams + Tasks let you write custom step-by-step CDC logic with stored procedures.',
    howToUse:
      'Pick Dynamic Tables for straightforward declarative SQL DAGs; pick Streams + Tasks when you need imperative `MERGE` branching or external procedure calls.',
    whatItIs:
      'Declarative (`DYNAMIC TABLE`) vs. imperative (`STREAM` change tracking + `TASK` scheduler) incremental pipelines in Snowflake.',
    whyUsed:
      'Runs continuous incremental ELT inside Snowflake without managing external Airflow servers for simple transformations.',
    whatIsUsed: '`CREATE DYNAMIC TABLE ... TARGET_LAG = "5 minutes"` vs. `CREATE STREAM` + `CREATE TASK WHEN SYSTEM$STREAM_HAS_DATA(...)`.',
    howUsed:
      'Chain intermediate Dynamic Tables with `TARGET_LAG = DOWNSTREAM` so they only refresh when final Gold tables need them.',
    whereUsed:
      'Snowflake Medallion ELT pipelines and continuous CDC transformations.',
    tradeOff:
      'Unconsumed Snowflake Streams go stale if data changes past `DATA_RETENTION_TIME`; Dynamic Tables disallow non-deterministic SQL functions.',
    keywords: ['dynamic table', 'dynamic tables', 'target_lag', 'system$stream_has_data', 'snowflake stream'],
  },
  {
    id: 'snowpipe-streaming',
    term: 'Snowpipe & Snowpipe Streaming',
    category: 'Snowflake Ingestion',
    domain: 'warehouse',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Snowpipe automatically loads new cloud files as soon as S3/GCS arrival notifications fire; Snowpipe Streaming writes live event rows straight into Snowflake tables in seconds without staging files.',
    howToUse:
      'Use Snowpipe for staged file batches (10–100MB); use Snowpipe Streaming + Kafka Connector when 5–15 second freshness is needed.',
    whatItIs:
      'Serverless continuous ingestion mechanisms moving object-store files or streaming events into Snowflake.',
    whyUsed:
      'Avoids paying for an idle Virtual Warehouse 24/7 just to poll S3/GCS buckets for incoming files.',
    whatIsUsed: 'Snowpipe (`AUTO_INGEST = TRUE` via SQS/PubSub) and Snowpipe Streaming SDK.',
    howUsed:
      'Deduplicate downstream with a Stream or Dynamic Table because Snowpipe prevents reloading the same filename rather than deduplicating row keys.',
    whereUsed:
      'Continuous cloud-bucket Snowflake loading and Kafka-to-Snowflake event streaming.',
    tradeOff:
      'Dropping thousands of tiny KB files per minute into file-based Snowpipe inflates per-file load fees—batch files or use Snowpipe Streaming.',
    keywords: ['snowpipe', 'auto_ingest', 'auto-ingest', 'copy into'],
  },
  {
    id: 'cortex-ai',
    term: 'Snowflake Cortex AI & Cortex Search',
    category: 'Snowflake GenAI',
    domain: 'warehouse',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Runs managed LLMs (`COMPLETE`, `SUMMARIZE`) and hybrid document search (`CORTEX SEARCH`) directly via SQL inside Snowflake—so governed company data never leaves your warehouse.',
    howToUse:
      'Parse PDFs with `PARSE_DOCUMENT`, chunk into tables, and attach `CREATE CORTEX SEARCH SERVICE` with RBAC filters for safe enterprise RAG.',
    whatItIs:
      'In-warehouse managed GenAI SQL functions and hybrid vector+keyword retrieval inside Snowflake.',
    whyUsed:
      'Avoids syncing sensitive PII documents into external vector databases while inheriting Snowflake RBAC permissions automatically.',
    whatIsUsed: '`SNOWFLAKE.CORTEX.COMPLETE`, `EMBED_TEXT_768`, `PARSE_DOCUMENT`, `CREATE CORTEX SEARCH SERVICE`.',
    howUsed:
      'Pre-chunk documents incrementally via Dynamic Tables and query Cortex Search via SQL/Python.',
    whereUsed:
      'Snowflake RAG chatbots, document summarization, and SQL ticket classification.',
    tradeOff:
      'Compute/token billing scales with prompt token volume—filter and chunk tightly before calling `COMPLETE`.',
    keywords: ['cortex', 'cortex ai', 'cortex search', 'parse_document', 'embed_text'],
  },
  {
    id: 'parquet-row-groups',
    term: 'Parquet Row Groups & Column Chunks',
    category: 'Storage Internals',
    domain: 'storage',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'A Parquet file splits rows into big vertical slices called Row Groups (~128MB each), and inside each Row Group stores each column separately in Column Chunks with min/max stats in the footer.',
    howToUse:
      'Sort data by filter keys before writing Parquet, target 128MB–1GB file sizes, and select only needed columns so unread Column Chunks stay untouched on disk.',
    whatItIs:
      'Columnar binary storage layout grouping ~128–256MB of rows into Row Groups subdivided into per-column chunks.',
    whyUsed:
      'Reading 3 columns out of 100 in a billion-row table reads ~3% of the file instead of 100%—making analytics orders of magnitude faster.',
    whatIsUsed: 'Apache Parquet, Capacitor (BigQuery), ORC, Row Group footer min/max zone maps.',
    howUsed:
      'Inspect Parquet footer metadata vs Row Group size: avoid tiny Row Groups (poor compression/skipping) or multi-GB Row Groups (poor parallelism).',
    whereUsed:
      'S3/GCS data lakes, Iceberg, Delta Lake, Spark SQL, and BigQuery external tables.',
    tradeOff:
      'Columnar files are slow for single-row `UPDATE`/`DELETE` unless using Lakehouse Deletion Vectors or periodic compaction.',
    keywords: ['parquet', 'row group', 'row groups', 'column chunk', 'column chunks', 'capacitor', 'orc'],
  },
  {
    id: 'columnar-compression',
    term: 'Columnar Compression (Dictionary, RLE, Bit-Packing, Zstd)',
    category: 'Storage Internals',
    domain: 'storage',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Because values of the same type sit side-by-side in a column, Parquet can shrink repeating strings with Dictionary IDs, long runs with Run-Length Encoding (RLE), small ints with Bit-Packing, and finish with Zstd.',
    howToUse:
      'Sort by low-cardinality columns (`country`, `status`, `event_date`) before writing so RLE collapses thousands of identical repeats into `(value, count)`.',
    whatItIs:
      'Column-oriented encoding and compression schemes exploiting repeated values and narrow value ranges within a single column.',
    whyUsed:
      'Achieves 5x–20x storage savings and accelerates scans because CPUs decode compact arrays right inside L1/L2 cache.',
    whatIsUsed: 'Dictionary Encoding, RLE (Run-Length Encoding), Bit-Packing, Frame-of-Reference (FOR), Delta Encoding, and Zstd/Snappy.',
    howUsed:
      'Use Dictionary + RLE for low/medium-cardinality columns; use Zstd for high-ratio archival or Snappy/LZ4 for fastest CPU decompression.',
    whereUsed:
      'Parquet, ORC, BigQuery Capacitor, Snowflake Micro-Partitions, and ClickHouse.',
    tradeOff:
      'Dictionary encoding falls back to plain/Zstd when column cardinality is nearly unique (like UUIDs), so sort low-cardinality fields first.',
    keywords: ['dictionary encoding', 'rle', 'bit-packing', 'frame-of-reference', 'zstd', 'compression codec'],
  },
  {
    id: 'predicate-pushdown',
    term: 'Predicate Pushdown',
    category: 'Query Optimization',
    domain: 'storage',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Pushes your `WHERE` filter as close to disk storage as possible—skipping whole Parquet Row Groups whose min/max stats prove no row inside can match.',
    howToUse:
      'Keep filter conditions simple (`amount > 500`), sort/cluster tables by common filter keys, and verify `PushedFilters` in Spark/warehouse query plans.',
    whatItIs:
      'Optimizer rule forwarding `WHERE` filters down into the storage/Parquet file reader before rows are decoded into memory.',
    whyUsed:
      'Skips 80–99% of disk reads and network bytes before CPU/RAM ever unpacks a row.',
    whatIsUsed: 'Parquet min/max footer zone maps, Spark `PushedFilters`, and sargable `WHERE` clauses.',
    howUsed:
      'Avoid wrapping filtered columns in Python UDFs or complex casts (`CAST(ts AS STRING)`) that block filter pushdown.',
    whereUsed:
      'Spark Parquet scans, BigQuery/Snowflake pruning, and federated Postgres/Iceberg queries.',
    tradeOff:
      'Min/max pushdown only skips blocks well if data is somewhat sorted/clustered—randomly scattered keys force reading every block.',
    keywords: ['predicate pushdown', 'pushedfilters', 'zone map'],
  },
  {
    id: 'delta-lake-log',
    term: 'Delta Lake `_delta_log` & Optimistic Concurrency',
    category: 'Lakehouse Storage',
    domain: 'storage',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Stores an ordered JSON ledger (`_delta_log/0000N.json`) listing which immutable Parquet files belong to each table snapshot—giving S3/GCS lakes full ACID transactions and Time Travel.',
    howToUse:
      'Commit updates atomically through `_delta_log`; when two writers edit disjoint partitions simultaneously, Optimistic Concurrency lets both succeed—conflicting edits retry cleanly.',
    whatItIs:
      'Transaction log metadata layer enabling ACID isolation, versioning, and optimistic conflict checking on cloud object storage.',
    whyUsed:
      'Stops readers from seeing half-written files or broken concurrent overwrites in S3/GCS data lakes.',
    whatIsUsed: '`_delta_log/*.json`, periodic `.checkpoint.parquet`, `OPTIMIZE`, and `VACUUM`.',
    howUsed:
      'Write commits per disjoint partition (`replaceWhere`) so parallel streaming/backfill writers do not throw `ConcurrentAppendException`.',
    whereUsed:
      'Databricks Lakehouse, Delta Live Tables (DLT), and Bronze/Silver/Gold lakehouse pipelines.',
    tradeOff:
      'Frequent tiny commits bloat `_delta_log` and file counts unless checkpoints and `OPTIMIZE` compaction run regularly.',
    keywords: ['_delta_log', 'delta lake', 'optimistic concurrency', 'conflict exception', 'concurrentappendexception'],
  },
  {
    id: 'apache-iceberg',
    term: 'Apache Iceberg (Metadata Snapshots & Hidden Partitioning)',
    category: 'Lakehouse Storage',
    domain: 'storage',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'An open lakehouse table format tracking Parquet files through a tree of metadata snapshots (`metadata.json -> manifest list -> manifest files`) so engines like Spark, Trino, BigQuery, and Snowflake share one ACID table.',
    howToUse:
      'Use Iceberg Hidden Partitioning (`PARTITIONED BY (days(event_ts))`) so analysts filter directly on `event_ts` without needing extra `dt` string columns.',
    whatItIs:
      'Vendor-neutral open table format supporting ACID commits, Time Travel, Schema Evolution, and Hidden Partitioning.',
    whyUsed:
      'Eliminates S3 `LIST` directory bottlenecks, supports multi-engine interoperability, and makes changing partition granularity zero-rewrite.',
    whatIsUsed: 'Iceberg v2 snapshots, Manifest files, Hidden Partitioning (`days()`, `bucket()`), and `rewrite_data_files`.',
    howUsed:
      'Filter directly on the raw timestamp (`WHERE event_ts >= ...`)—Iceberg translates it to partitions automatically—and schedule `expire_snapshots` + compaction.',
    whereUsed:
      'Multi-engine lakes (Spark + Trino + BigQuery BigLake + Snowflake Iceberg Tables) and CDC lakehouses.',
    tradeOff:
      'High-frequency streaming commits create small files and large snapshot trees unless `rewrite_data_files` and `expire_snapshots` run on schedule.',
    keywords: ['iceberg', 'hidden partitioning', 'manifest', 'hudi'],
  },
  {
    id: 'small-file-compaction',
    term: 'Small-File Problem & Compaction (`OPTIMIZE`)',
    category: 'Lakehouse Storage',
    domain: 'storage',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Fast streaming jobs often write thousands of tiny 50KB Parquet files, making file-open overhead slower than reading data. Compaction merges those tiny files into healthy ~256MB–1GB files.',
    howToUse:
      'Stream small micro-batches fast for freshness, then run `OPTIMIZE` (Delta) or `rewrite_data_files` (Iceberg) asynchronously in the background.',
    whatItIs:
      'Background bin-packing maintenance merging lots of tiny files into fewer optimal-sized Parquet files.',
    whyUsed:
      'Cuts query planning latency, cloud API `LIST`/`GET` bills, and footer overhead by 10x–50x.',
    whatIsUsed: 'Delta `OPTIMIZE` + Auto-Compaction, Iceberg `rewrite_data_files`, `TARGET_FILE_SIZE`.',
    howUsed:
      'Run compaction per recent partition (`OPTIMIZE tbl WHERE dt >= current_date - 3`), never touching cold unchanging history.',
    whereUsed:
      'Kafka-to-Lakehouse sinks, Databricks Auto-Optimize, and Iceberg table maintenance.',
    tradeOff:
      'Compaction rewrites files and spends background compute—trigger it when file counts rise rather than on every 10-second micro-batch.',
    keywords: ['compaction', 'compact', 'small file', 'small-file', 'bin-packing', 'optimize'],
  },
  {
    id: 'zero-copy-cloning',
    term: 'Zero-Copy Cloning (Metadata-Only Copy)',
    category: 'Warehouse & Lakehouse',
    domain: 'storage',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Creates an instant dev or test copy of a multi-TB table in seconds by copying only pointers to existing files—spending zero extra storage until you actually edit rows.',
    howToUse:
      'Run `CREATE TABLE dev_orders CLONE prod_orders` (Snowflake/BigQuery) or `SHALLOW CLONE` (Delta) before testing risky migrations.',
    whatItIs:
      'Copy-on-Write metadata snapshot sharing immutable storage blocks between source and clone.',
    whyUsed:
      'Lets engineers test against real production scale immediately without paying to duplicate terabytes of storage.',
    whatIsUsed: '`CREATE TABLE ... CLONE ...` (Snowflake/BigQuery) or `SHALLOW CLONE` (Delta/Iceberg).',
    howUsed:
      'Clone prod into dev, test your `MERGE` or schema upgrade (only changed blocks allocate new storage), and drop the clone afterward.',
    whereUsed:
      'CI/CD staging tests, pre-migration dry runs, and incident forensics.',
    tradeOff:
      'Because a clone points to older storage blocks, keeping a clone alive retains storage bills for blocks deleted from prod.',
    keywords: ['zero-copy', 'zero copy', 'shallow clone', 'clone'],
  },
  {
    id: 'time-travel-snapshots',
    term: 'Time Travel & Snapshot Retention (`AS OF` / `VACUUM`)',
    category: 'Lakehouse Versioning',
    domain: 'storage',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Lets you query or restore a table exactly as it looked at an earlier timestamp or version number (`VERSION AS OF 42`) before `VACUUM` cleans up old files.',
    howToUse:
      'Use `SELECT * FROM tbl VERSION AS OF N` to recover from bad writes, and keep `VACUUM` retention safely longer than max running jobs (usually 7+ days).',
    whatItIs:
      'Versioned snapshot read and rollback capability powered by immutable files and transaction logs.',
    whyUsed:
      'Turns catastrophic accidental `DELETE` or bad backfill overwrites into a 10-second `RESTORE TABLE` fix.',
    whatIsUsed: '`FOR SYSTEM_TIME AS OF` (BigQuery), `AT(TIMESTAMP => ...)` (Snowflake), `VERSION AS OF` + `VACUUM` (Delta/Iceberg).',
    howUsed:
      'Diff today’s snapshot vs yesterday’s snapshot to audit changes, and never run `VACUUM RETAIN 0 HOURS` while queries are active.',
    whereUsed:
      'Disaster recovery, ML training-set reproducibility, and regulatory audits.',
    tradeOff:
      'Long Time Travel retention keeps old mutated Parquet files around, increasing storage cost on high-churn tables.',
    keywords: ['time travel', 'time-travel', 'version as of', 'timestamp as of', 'system_time as of', 'vacuum'],
  },
  {
    id: 'deletion-vectors',
    term: 'Deletion Vectors (Merge-on-Read vs. Copy-on-Write)',
    category: 'Lakehouse Storage',
    domain: 'storage',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Instead of rewriting an entire 1GB Parquet file when 5 rows are deleted, Deletion Vectors save a tiny bitmap noting which row numbers were deleted so readers skip them.',
    howToUse:
      'Enable Deletion Vectors on tables with frequent GDPR deletes or CDC `MERGE` updates, then clean them up physically during scheduled `OPTIMIZE`.',
    whatItIs:
      'A Merge-on-Read sidecar bitmap marking deleted row offsets inside immutable Parquet files.',
    whyUsed:
      'Makes row-level `DELETE`/`UPDATE`/`MERGE` 5x–20x faster with much less write amplification.',
    whatIsUsed: '`delta.enableDeletionVectors = true` / Iceberg Positional Delete files.',
    howUsed:
      'Writers emit tiny delete bitmaps fast; readers apply the mask on scan; periodic `OPTIMIZE` merges clean files.',
    whereUsed:
      'GDPR right-to-be-forgotten purges, heavy CDC upserts, and Databricks Photon / Iceberg v2.',
    tradeOff:
      'Too many uncompacted delete bitmaps add tiny read overhead until periodic `OPTIMIZE` rewrites clean files.',
    keywords: ['deletion vector', 'deletion vectors', 'merge-on-read', 'copy-on-write'],
  },
  {
    id: 'photon-vectorized-engine',
    term: 'Photon Vectorized Execution Engine',
    category: 'Databricks Compute',
    domain: 'storage',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Databricks’ native C++ engine that crunches columnar batches of rows simultaneously inside CPU cache instead of slow row-by-row JVM loops.',
    howToUse:
      'Stick to built-in Spark SQL expressions (`F.*`, `MERGE`, SQL aggregates) so queries stay inside Photon—avoid Python UDFs that kick execution back to slow Python serialization.',
    whatItIs:
      'Native C++ vectorized SIMD query execution engine inside Databricks Runtime and DBSQL.',
    whyUsed:
      'Speeds up scans, joins, and merges 3x–8x while eliminating JVM garbage-collection stalls.',
    whatIsUsed: 'Databricks Photon runtime, Spark UI `Photon` operator badges, and native `F.*` expressions.',
    howUsed:
      'Check the Spark UI SQL DAG: if a node lacks the Photon badge, look for an unsupported UDF or complex type causing JVM fallback.',
    whereUsed:
      'Databricks SQL warehouses, heavy `MERGE INTO` pipelines, and compute-intensive ETL.',
    tradeOff:
      'Custom Python UDFs silently exit Photon and pay JVM/Python row serialization overhead.',
    keywords: ['photon', 'vectorized', 'tungsten', 'off-heap'],
  },
  {
    id: 'unity-catalog-governance',
    term: 'Unity Catalog & 3-Level Namespace (`catalog.schema.table`)',
    category: 'Lakehouse Governance',
    domain: 'storage',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'A central security and lineage control plane organizing all lakehouse data as `catalog.schema.table` with fine-grained permissions, masking, and audit logs across every workspace.',
    howToUse:
      'Isolate environments by catalog (`dev`, `prod`), manage unstructured files via UC Volumes, and attach Row Filters / Column Masks centrally.',
    whatItIs:
      'Unified lakehouse governance catalog tracking permissions, row/column policies, Volumes, and column-level lineage.',
    whyUsed:
      'Prevents fragmented per-workspace Hive permissions and proves PII compliance across SQL, Spark, and ML.',
    whatIsUsed: '3-level names (`prod.gold.orders`), UC Volumes, `ROW FILTER`, `MASK`, and `system.access` lineage tables.',
    howUsed:
      'Grant least-privilege `USE CATALOG` + `SELECT` to groups rather than individuals, and enforce masking at the catalog layer.',
    whereUsed:
      'Enterprise Databricks platforms, regulated PII lakes, and multi-team governance.',
    tradeOff:
      'Shared Unity Catalog clusters restrict arbitrary legacy RDD/JVM code so users cannot bypass credential policies.',
    keywords: ['unity catalog', '3-level namespace', 'volumes', 'lakehouse federation', 'privatelink'],
  },

  // ================= STREAMING TIME AXES, SEMANTICS & RELIABILITY =================
  {
    id: 'data-semantics',
    term: 'Data Delivery Semantics (At-Most-Once, At-Least-Once, Exactly-Once)',
    category: 'Streaming Guarantees',
    domain: 'streaming',
    excludeTracks: ['dsa', 'leetneet'],
    plainMeaning:
      'Defines what happens when networks glitch or workers crash: At-Most-Once can lose messages; At-Least-Once retries so nothing is lost (but duplicates can happen); Exactly-Once makes sure each event affects output totals once.',
    howToUse:
      'Combine reliable At-Least-Once broker delivery with deterministic `event_id` deduplication and idempotent `MERGE INTO` sinks for effective Exactly-Once results.',
    whatItIs:
      'The delivery reliability contract between message producers, brokers (Kafka/PubSub), stream processors, and storage sinks.',
    whyUsed:
      'Without clear delivery guarantees, retries double-count ad clicks/payments or silent packet drops corrupt financial ledgers.',
    whatIsUsed: 'Broker ACKs, Kafka `enable.idempotence=true`, checkpointed offsets, and idempotent `MERGE INTO` sinks.',
    howUsed:
      'State your SLA upfront: most analytical pipelines choose At-Least-Once + `event_id` dedup because strict 2PC Exactly-Once adds latency.',
    whereUsed:
      'Kafka/PubSub pipelines, payment ledgers, ad billing counters, and Flink/Dataflow jobs.',
    tradeOff:
      'End-to-end distributed Exactly-Once two-phase commit adds tail latency and lock overhead compared to At-Least-Once + idempotent upsert.',
    keywords: ['data semantics', 'delivery semantics', 'exactly-once', 'exactly once', 'at-least-once', 'at least once', 'at-most-once', 'at most once'],
  },
  {
    id: 'event-time',
    term: 'Event Time',
    category: 'Streaming Time Axes',
    domain: 'streaming',
    excludeTracks: ['dsa', 'leetneet'],
    plainMeaning:
      'The timestamp inside the event message showing when the user or sensor action actually happened—even if the phone was offline in a tunnel and uploaded it 20 minutes later.',
    howToUse:
      'Always bucket business metrics (hourly revenue, sessions, funnels) by `event_ts` so delayed mobile events still land in their true business hour.',
    whatItIs:
      'The origin timestamp created at the source device or application when an event occurred.',
    whyUsed:
      'Keeps historical reports accurate and reproducible even when networks delay traffic or pipelines replay yesterday’s logs.',
    whatIsUsed: 'Payload `event_ts` paired with `.withWatermark("event_ts", ...)` in Spark or `WithTimestamps` in Dataflow/Beam.',
    howUsed:
      'Store both `event_ts` (when it happened) and `ingest_ts` (when it arrived), clamping bogus future client clocks.',
    whereUsed:
      'Mobile app analytics, e-commerce checkouts, IoT telemetry, and streaming session windows.',
    tradeOff:
      'Client device clocks can be wrong (set to the past or future)—always validate sanity bounds against server `ingest_ts`.',
    keywords: ['event time', 'event-time', 'event_ts', 'time axes', 'late event', 'late events', 'late arrival', 'late arrivals', 'out-of-order'],
  },
  {
    id: 'ingestion-time',
    term: 'Ingestion Time',
    category: 'Streaming Time Axes',
    domain: 'streaming',
    excludeTracks: ['dsa', 'leetneet'],
    plainMeaning:
      'The timestamp automatically stamped by the message broker (Kafka / Pub/Sub) at the exact moment an event arrives at your cloud platform.',
    howToUse:
      'Partition raw Bronze landing tables by `DATE(ingest_ts)` so incremental ETL never misses late-arriving offline mobile events—while still aggregating Silver KPIs by `event_ts`.',
    whatItIs:
      'Trusted server-side arrival timestamp recorded when an event enters the messaging or landing layer.',
    whyUsed:
      'Unlike mobile device clocks, broker arrival times are monotonic and immune to client clock bugs—so incremental reads never skip late data.',
    whatIsUsed: 'Pub/Sub `publish_time`, Kafka `LogAppendTime`, BigQuery `_PARTITIONTIME`, or Bronze `ingested_at`.',
    howUsed:
      'Track `ingest_ts - event_ts` to measure mobile/network lag SLAs, and use `ingest_ts` for Bronze partition sweeps.',
    whereUsed:
      'Bronze ingestion layers, SLA freshness dashboards, and replayable audit trails.',
    tradeOff:
      'A purchase made on Tuesday while offline that syncs Wednesday has Wednesday’s `ingest_ts`—never confuse it with Tuesday’s `event_ts`.',
    keywords: ['ingestion time', 'ingestion-time', 'ingest_ts', 'ingested_at', 'publish_time', '_partitiontime', 'time axes'],
  },
  {
    id: 'processing-time',
    term: 'Processing Time',
    category: 'Streaming Time Axes',
    domain: 'streaming',
    excludeTracks: ['dsa', 'leetneet'],
    plainMeaning:
      'The wall-clock time on the compute worker/server at the exact moment it processes a record (`CURRENT_TIMESTAMP()`).',
    howToUse:
      'Use Processing Time for system audit columns (`processed_at`, worker throughput), NEVER for business revenue or session windows that must match during backfills.',
    whatItIs:
      'The local machine clock observed by Spark, Flink, or Dataflow executors when running a transformation.',
    whyUsed:
      'Requires zero waiting or watermarks—great for instant operational health counters and lineage audit stamps.',
    whatIsUsed: 'Worker `CURRENT_TIMESTAMP()`, `F.current_timestamp()`, or Beam `ProcessingTime` triggers.',
    howUsed:
      'Log `processed_at` for operational debugging and keep business windows strictly on `event_ts`.',
    whereUsed:
      'Operational worker throughput metrics, audit timestamps, and instant system alerts.',
    tradeOff:
      'Replaying yesterday’s topic today shifts every Processing Time result to today—making historical backfills completely non-deterministic.',
    keywords: ['processing time', 'processing-time', 'processed_at', 'wall-clock', 'wall clock', 'time axes'],
  },
  {
    id: 'watermarks',
    term: 'Watermark (Streaming Progress Cutoff)',
    category: 'Streaming Architecture',
    domain: 'streaming',
    excludeTracks: ['dsa', 'leetneet'],
    plainMeaning:
      'A moving cutoff clock (`max_event_ts_seen - delay`) telling a streaming job when a past time window has waited long enough for normal network delays and can safely emit its result.',
    howToUse:
      'Measure real `(ingest_ts - event_ts)` p99 delay first, then set your Watermark bound (e.g., 10 minutes) in `.withWatermark("event_ts", "10 minutes")`.',
    whatItIs:
      'An Event-Time progress threshold balancing low result latency against tolerance for out-of-order arrivals.',
    whyUsed:
      'Without a watermark, a streaming job wouldn’t know when an hour is "done" and would hold open windows in RAM forever until crashing.',
    whatIsUsed: 'Spark `.withWatermark(...)`, Flink `BoundedOutOfOrdernessWatermarks`, Dataflow Event-Time Watermarks.',
    howUsed:
      'Set delay tight enough for business freshness SLAs, and pair with Allowed Lateness or Side Outputs for ultra-late mobile traffic.',
    whereUsed:
      'Tumbling, sliding, and session windows in Flink, Dataflow, and Spark Structured Streaming.',
    tradeOff:
      'One stalled Kafka/PubSub partition with an old timestamp can hold back the entire job’s watermark unless idle-partition timeouts are configured.',
    keywords: ['watermark', 'watermarks', 'watermarking'],
  },
  {
    id: 'allowed-lateness',
    term: 'Allowed Lateness & Side Outputs',
    category: 'Streaming Architecture',
    domain: 'streaming',
    excludeTracks: ['dsa', 'leetneet'],
    plainMeaning:
      'Allowed Lateness keeps an already-emitted window open for an extra grace period so slightly late events trigger clean updates; anything arriving even later gets routed to a Side Output for batch repair.',
    howToUse:
      'Set `withAllowedLateness(Duration.standardHours(1))` when late updates are acceptable, and attach a Side Output / DLQ + idempotent `MERGE` for ultra-late data.',
    whatItIs:
      'A grace-period state retention setting (`allowedLateness`) paired with an overflow branch (`Side Output`) for expired stragglers.',
    whyUsed:
      'Prevents silently losing offline mobile events that miss the initial watermark without blowing up worker state memory forever.',
    whatIsUsed: 'Dataflow/Beam `withAllowedLateness(...).withLateData(...)`, Flink `.allowedLateness(...).sideOutputLateData(...)`.',
    howUsed:
      'Route ultra-late Side Output records into a Bronze/reconciliation table and re-merge affected partitions nightly.',
    whereUsed:
      'Mobile telemetry, billing pipelines, and stateful Flink/Dataflow aggregations.',
    tradeOff:
      'Long `allowedLateness` retains RocksDB/worker state longer, increasing memory and checkpoint size.',
    keywords: ['allowed lateness', 'side output', 'side outputs', 'late-arriving', 'late event', 'late events', 'late arrival'],
  },
  {
    id: 'delta-processing-mode',
    term: 'Delta Processing Mode (Incremental vs. Full Refresh)',
    category: 'Incremental Pipelines',
    domain: 'dataops',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Processes ONLY newly arrived or changed rows since the last run instead of wiping and rebuilding the whole multi-TB table every single day.',
    howToUse:
      'Track the last processed date/watermark, add a safe 2–3 day lookback window for late updates, deduplicate staged keys, and update target partitions via `insert_overwrite` or `MERGE`.',
    whatItIs:
      'Change-only incremental execution mode contrasting with full-table recomputation.',
    whyUsed:
      'Cuts daily warehouse compute costs by 80–99% and shrinks batch jobs from hours to minutes.',
    whatIsUsed: 'dbt `is_incremental()`, `insert_overwrite`, `MERGE INTO`, Spark Auto Loader checkpoints, CDC `op` logs.',
    howUsed:
      'Read `(dt >= max_dt - 3 days)`, deduplicate per key, and support `--full-refresh` whenever column logic changes.',
    whereUsed:
      'Bronze-to-Silver-to-Gold ELT pipelines, dbt incremental models, and Auto Loader streams.',
    tradeOff:
      'Lookback windows miss edits older than N days unless paired with CDC `MERGE` or periodic backfills.',
    keywords: ['delta processing', 'processing mode', 'incremental', 'full refresh', 'autoloader', 'auto loader', 'is_incremental'],
  },
  {
    id: 'pagination',
    term: 'Pagination (Offset vs. Keyset / Cursor)',
    category: 'APIs & Data Extraction',
    domain: 'python',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Breaks huge API or SQL results into manageable pages. `OFFSET` counts and throws away skipped rows (slow and breaks when new rows arrive); Cursor / Keyset pagination remembers the last seen `(ts, id)` and jumps straight to the next page.',
    howToUse:
      'In SQL: `WHERE (created_at, id) > (:last_ts, :last_id) ORDER BY created_at, id LIMIT 100`. In Python APIs: loop while `next_cursor` is returned and save checkpoints.',
    whatItIs:
      'Chunked page-by-page retrieval preventing memory crashes and timeouts on large APIs or SQL tables.',
    whyUsed:
      'Keeps extraction fast in O(log N) and guarantees no duplicate or skipped items even while live users write new rows.',
    whatIsUsed: 'Tuple Keyset seek `(col, id) > (...)`, opaque API `cursor` / `page_token`, deterministic `ORDER BY col, id`.',
    howUsed:
      'Always include a unique tie-breaker column in `ORDER BY` + cursor check so tied timestamps are never skipped.',
    whereUsed:
      'REST API ingestion (Stripe/GitHub/HubSpot connectors), database extractors, and resumable backfills.',
    tradeOff:
      'Keyset/cursor paging walks forward/backward sequentially and cannot jump straight to an arbitrary "Page 42".',
    keywords: ['pagination', 'paginate', 'paginated', 'keyset', 'page_token', 'next_cursor', 'cursor'],
  },
  {
    id: 'idempotency-dedup',
    term: 'Idempotency & Deterministic Deduplication',
    category: 'Pipeline Reliability',
    domain: 'streaming',
    excludeTracks: ['dsa', 'leetneet'],
    plainMeaning:
      'Running the exact same job or retry 1 time or 10 times leaves the exact same clean result—zero duplicate rows and zero doubled revenue.',
    howToUse:
      'Deduplicate incoming rows by unique `event_id` (ordered deterministically by `ingest_ts, seq`), then commit with `MERGE INTO` or atomic partition overwrite.',
    whatItIs:
      'Guarantee (`f(f(x)) = f(x)`) that duplicate deliveries, retries, and backfills never corrupt downstream state.',
    whyUsed:
      'Network retries, Airflow task restarts, and webhook bursts guarantee duplicates—non-idempotent jobs silently inflate every metric.',
    whatIsUsed: '`ROW_NUMBER() OVER (PARTITION BY event_id ORDER BY ts, id) = 1`, `MERGE INTO`, atomic `insert_overwrite`.',
    howUsed:
      'Never run blind `INSERT INTO` inside a retryable pipeline step—always overwrite a partition or deduplicate + `MERGE`.',
    whereUsed:
      'Every production ETL job, webhook consumer, Airflow backfill, and billing ledger.',
    tradeOff:
      'Requires maintaining unique keys and extra merge/dedup compute compared to blind append-only writes.',
    keywords: ['idempotent', 'idempotency', 'dedup', 'deduplicate', 'deduplicating', 'deduplication', 'duplicate clicks', 'checksum validation'],
  },
  {
    id: 'backpressure',
    term: 'Backpressure (Rate & Flow Control)',
    category: 'Streaming Resilience',
    domain: 'streaming',
    excludeTracks: ['dsa', 'leetneet'],
    plainMeaning:
      'When a downstream database slows down, Backpressure tells upstream workers to slow down reading new messages instead of piling data in memory until they crash with OutOfMemory.',
    howToUse:
      'Cap how many records each batch pulls (`maxOffsetsPerTrigger` in Spark, `max_messages` in Pub/Sub, or bounded async queues).',
    whatItIs:
      'A flow-control signal preventing fast producers from flooding slower consumers or storage sinks.',
    whyUsed:
      'Without backpressure, a brief downstream warehouse slowdown crashes streaming workers and causes cascading restarts.',
    whatIsUsed: 'Spark `maxOffsetsPerTrigger`, Kafka `max.poll.records`, Pub/Sub flow-control limits, and async bounded queues.',
    howUsed:
      'Let durable brokers (Kafka/PubSub) absorb traffic spikes on disk while consumers pull at steady sustainable throughput.',
    whereUsed:
      'High-volume Kafka/Flink/Dataflow pipelines and webhook ingestion gateways.',
    tradeOff:
      'Applying backpressure raises end-to-end consumer lag temporarily during spikes—pair with autoscaling workers and lag alerts.',
    keywords: ['backpressure', 'maxoffsetspertrigger', 'consumer lag', 'flow control'],
  },
  {
    id: 'dead-letter-queue',
    term: 'Dead-Letter Queue (DLQ / Quarantine)',
    category: 'Streaming & ETL Reliability',
    domain: 'streaming',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'When a bad or broken message ("poison pill" corrupt JSON) arrives, instead of crashing the whole job or looping forever, move that bad row into a separate Quarantine / DLQ bucket with its error message.',
    howToUse:
      'Catch parse/schema errors cleanly, write `{raw_payload, error_reason, failed_at}` to a DLQ topic/table, alert if DLQ rate spikes, and let healthy rows keep flowing.',
    whatItIs:
      'A fault-isolation side-route storing malformed or failed records safely for debugging and replay.',
    whyUsed:
      'One broken event from a buggy app update should never halt an entire company pipeline.',
    whatIsUsed: 'Pub/Sub Dead-Letter Topics, Dataflow side-outputs, Spark `badRecordsPath` / `PERMISSIVE` mode, dbt quarantine models.',
    howUsed:
      'Include original raw bytes + error message + timestamp in every DLQ record so engineers can fix and replay them later.',
    whereUsed:
      'JSONL parsers, Kafka/PubSub consumers, dbt staging quarantines, and webhook processors.',
    tradeOff:
      'A DLQ nobody monitors quietly loses data—always set alerts when bad-row rates exceed thresholds (like >0.1%).',
    keywords: ['dlq', 'dead-letter', 'dead letter', 'quarantine', 'poison pill', 'corrupt', 'malformed', 'schema-tolerant'],
  },
  {
    id: 'cdc-change-data-capture',
    term: 'Change Data Capture (CDC / WAL Replication)',
    category: 'Database Ingestion',
    domain: 'streaming',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Streams every `INSERT`, `UPDATE`, and `DELETE` straight out of a live database’s transaction log (WAL / binlog) into your data warehouse—without running heavy `SELECT *` queries on the app DB.',
    howToUse:
      'Keep the log sequence number (`lsn`) + operation flag (`op`), deduplicate by `(pk, lsn)` in staging, and apply `MERGE INTO` (handling `DELETE` tombstones!).',
    whatItIs:
      'Low-impact log-based database replication streaming row-level changes as an ordered event feed.',
    whyUsed:
      'Captures hard `DELETE`s and real-time changes in milliseconds without slowing down production customer traffic.',
    whatIsUsed: 'Debezium, Postgres WAL, MySQL binlog, GCP Datastream, AWS DMS, and target `MERGE INTO`.',
    howUsed:
      'Combine an initial consistent table snapshot with continuous WAL streaming, and handle out-of-order restarts via LSN ordering.',
    whereUsed:
      'Replicating Postgres/MySQL/Oracle orders into BigQuery, Snowflake, or Iceberg.',
    tradeOff:
      'If CDC consumers stay offline too long, un-read WAL logs can fill up disk space on the primary production database.',
    keywords: ['cdc', 'change data capture', 'debezium', 'wal', 'binlog', 'datastream', 'aws dms'],
  },

  // ================= PYTHON, TIMEZONES & SYSTEMS =================
  {
    id: 'python-generators',
    term: 'Python Generators & `yield` (O(1) Streaming Memory)',
    category: 'Python Data Pipelines',
    domain: 'python',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Reads and processes one row at a time using `yield` instead of loading a whole 50GB file into a giant Python list in RAM.',
    howToUse:
      'Replace `results.append(row); return results` with `yield row` inside file/API loops so memory stays flat at O(1).',
    whatItIs:
      'Lazy Python iterator functions that pause and hand back one item per step without buffering everything in RAM.',
    whyUsed:
      'Prevents OutOfMemory crashes when parsing multi-GB NDJSON/CSV files or merging huge sorted logs.',
    whatIsUsed: '`yield`, generator expressions `(x for x in src)`, `itertools.islice`, `heapq.merge`.',
    howUsed:
      'Chain generators step-by-step (read line -> parse JSON -> filter -> yield) and write out in small micro-batches.',
    whereUsed:
      'Multi-GB log parsing, streaming merge-joins, and memory-constrained cloud workers.',
    tradeOff:
      'Generators work in one single forward pass—you cannot check `len(gen)` or index `gen[0]` without consuming items.',
    keywords: ['generator', 'generators', 'yield', 'lazy generator', 'o(1) memory', 'multi-gb jsonl', 'jsonl', 'file iterators'],
  },
  {
    id: 'dst-utc-timezones',
    term: 'Daylight Saving Time (DST) & UTC Normalization',
    category: 'Python Dates & Pipelines',
    domain: 'python',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Local clocks jump forward 1 hour in spring (skipping `02:30`) and repeat 1 hour in fall (two `01:30`s, `fold=0` vs `fold=1`). Always convert timestamps to UTC (`Z`) at ingestion so time math never breaks.',
    howToUse:
      'Use Python `zoneinfo.ZoneInfo("America/New_York")` (checking `fold=0/1` on fall-back ambiguities) and normalize immediately via `.astimezone(timezone.utc)`.',
    whatItIs:
      'Handling non-existent spring-forward times and ambiguous fall-back times (`fold`) before storing canonical UTC instants.',
    whyUsed:
      'Prevents 1-hour billing spikes, skipped scheduled runs, and negative session durations twice every year.',
    whatIsUsed: '`zoneinfo.ZoneInfo`, `datetime.replace(fold=...)`, `.astimezone(timezone.utc)`.',
    howUsed:
      'Keep raw local timestamp + timezone name for display, and use normalized UTC for all ordering, joins, and session math.',
    whereUsed:
      'Global e-commerce timestamps, Airflow cron schedules, mobile logs, and IoT meters.',
    tradeOff:
      'Naive `datetime` objects (missing `tzinfo`) silently mix timezones—always enforce timezone-aware `datetime` objects.',
    keywords: ['daylight saving', 'dst', 'zoneinfo', 'fold', 'utc', 'timezone'],
  },
  {
    id: 'rate-limiting-backoff',
    term: 'Rate Limiting & Exponential Backoff (With Jitter)',
    category: 'API & Gateway Engineering',
    domain: 'python',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Rate Limiting caps how many requests can pass per second; Exponential Backoff + Jitter waits progressively longer (`1s, 2s, 4s + random ms`) on HTTP 429/503 retries so clients don’t hammer a struggling server all at once.',
    howToUse:
      'On 429/5xx, respect `Retry-After` headers first, double sleep duration up to a cap with random jitter, and never retry 400 Bad Request errors.',
    whatItIs:
      'Traffic protection algorithms (Sliding Window / Token Bucket) paired with polite randomized retry delays.',
    whyUsed:
      'Stops "thundering herd" synchronized retries from turning a minor slowdown into a complete outage.',
    whatIsUsed: 'Sliding-window `deque`, Token Bucket counters, `time.sleep(base * 2**attempt + random_jitter)`.',
    howUsed:
      'Separate non-retryable client errors (`400/401/404`) from transient failures (`429/502/503`) and cap total retry attempts.',
    whereUsed:
      'Ingestion API gateways, SaaS REST extractors, and webhook delivery pipelines.',
    tradeOff:
      'Too many synchronous backoff retries stretch total pipeline runtime—offload long retries to async queues.',
    keywords: ['rate limiter', 'rate limiting', 'exponential backoff', 'exponential retry', 'jitter', '429'],
  },
  {
    id: 'protobuf-varint-encoding',
    term: 'Protobuf, Varint & ZigZag Encoding',
    category: 'Binary Serialization',
    domain: 'python',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Varint saves space by storing small numbers in 1 byte instead of 8 bytes (using the top bit `0x80` as a "more bytes follow" flag); ZigZag turns negative numbers (`-1 -> 1, 1 -> 2, -2 -> 3`) into tiny positive numbers first.',
    howToUse:
      'Read 7 payload bits per byte (`b & 0x7F`) until the continuation bit (`b & 0x80`) is `0`; for signed ints (`sint32/64`), decode ZigZag via `(n >> 1) ^ -(n & 1)`.',
    whatItIs:
      'Compact variable-length binary integer encoding used by Protocol Buffers, Parquet, and gRPC.',
    whyUsed:
      'Shrinks network payloads and schemas by 3x–10x compared to verbose JSON text.',
    whatIsUsed: '7-bit little-endian continuation bit `0x80`, ZigZag bitwise transform, and Protobuf schemas.',
    howUsed:
      'For signed values that are often negative, use `sint32`/`sint64` (ZigZag) in `.proto` files—regular `int32` encodes `-1` as 10 bytes!',
    whereUsed:
      'gRPC microservices, Kafka Protobuf topics, Parquet RLE headers, and telemetry collectors.',
    tradeOff:
      'Very large 64-bit random hashes take 9–10 bytes in Varint (worse than fixed 8-byte ints)—use `fixed64` for hashes/UUIDs.',
    keywords: ['varint', 'zigzag', 'protobuf', 'wire format'],
  },
  {
    id: 'optimistic-concurrency',
    term: 'Optimistic Concurrency Control (OCC)',
    category: 'Distributed Consistency',
    domain: 'storage',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Instead of locking an entire table so nobody else can write, OCC lets writers prepare changes freely and checks right before saving: "Did anyone else touch these exact rows while I worked?" If no conflict, commit; if conflict, retry.',
    howToUse:
      'Use isolated partition predicates (`replaceWhere`) so two concurrent jobs editing different dates never collide at commit time.',
    whatItIs:
      'Lock-free transaction validation checking read/write conflicts at commit time using version numbers or conditional file puts.',
    whyUsed:
      'Allows many readers and non-overlapping writers to run in parallel over cloud object storage without centralized DB locks.',
    whatIsUsed: 'Delta `_delta_log` conditional puts, Iceberg atomic snapshot swaps, and version-number CAS checks.',
    howUsed:
      'Scope writers to separate partitions and separate `OPTIMIZE` runs cleanly from `MERGE` runs on hot partitions.',
    whereUsed:
      'Delta Lake, Apache Iceberg, GCS/S3 conditional object writes, and metadata catalogs.',
    tradeOff:
      'Under heavy contention where two jobs keep editing the exact same partition simultaneously, retries can thrash.',
    keywords: ['optimistic concurrency', 'occ', 'conflict resolution', 'vector clock', 'crdt', 'read-your-own-writes', 'replica lag'],
  },

  // ================= DSA & ALGORITHMS (SEPARATE 1-TERM CARDS) =================
  {
    id: 'dsa-hash-map',
    term: 'Hash Map (`dict` / Complement & Frequency Lookup)',
    category: 'DSA Data Structure',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'A Python dictionary (`dict`) stores `(key -> value)` pairs so you can look up counts, indices, or complements (`target - x`) instantly in `O(1)` time instead of looping through the whole list again.',
    howToUse:
      'In Two Sum, check `if (target - x) in seen` BEFORE inserting `x`. Use `collections.Counter` or `defaultdict(list)` for frequencies and grouping.',
    whatItIs:
      'Hash-indexed key-value table giving average `O(1)` insert and lookup.',
    whyUsed:
      'Turns slow `O(N^2)` nested pair/group loops into fast single-pass `O(N)` algorithms.',
    whatIsUsed: 'Python `dict`, `collections.Counter`, `collections.defaultdict`, immutable keys like `tuple(counts)`.',
    howUsed:
      'Trade `O(N)` memory for `O(1)` lookups; watch out that dictionary keys must be immutable (use `tuple`, not `list`).',
    whereUsed:
      'Two Sum, Valid Anagram, Group Anagrams, Top K Frequent, Subarray Sum = K, and streaming joins.',
    tradeOff:
      'Uses `O(N)` extra RAM—when inputs are already sorted or `O(1)` space is required, prefer Two Pointers.',
    keywords: ['hash map', 'hashmap', 'frequency count', 'complement lookup', 'two sum', 'anagram', 'counting key', 'encode and decode'],
  },
  {
    id: 'dsa-hash-set',
    term: 'Hash Set (`set` / O(1) Duplicate Check)',
    category: 'DSA Data Structure',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'A Python `set` stores unique items with no order—letting you ask `"have I seen x before?"` in instant `O(1)` time instead of scanning an entire list.',
    howToUse:
      'Write `seen = set(); if x in seen: return True; seen.add(x)` for O(N) duplicate detection or sequence start checks.',
    whatItIs:
      'Unordered collection of unique hashable elements supporting `O(1)` average membership testing.',
    whyUsed:
      'Eliminates `O(N^2)` `x in my_list` linear checks inside loops.',
    whatIsUsed: 'Python `set()`, `.add()`, `in` operator, set intersection/difference.',
    howUsed:
      'Convert input lists to a `set` upfront when checking membership repeatedly (like `Longest Consecutive Sequence`).',
    whereUsed:
      'Contains Duplicate, Longest Consecutive Sequence, visited-node tracking in BFS/DFS, and deduplication.',
    tradeOff:
      'Does not preserve insertion counts or duplicate elements; requires `O(N)` memory.',
    keywords: ['hash set', 'hashset', 'contains duplicate', 'consecutive sequence', 'visited set'],
  },
  {
    id: 'dsa-two-pointers',
    term: 'Two Pointers (Converging / Slow-Fast)',
    category: 'DSA Technique',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Uses two index variables (`left` and `right`) moving across an array from opposite ends or at different speeds—solving sorted pair/palindrome problems in `O(N)` time and `O(1)` memory.',
    howToUse:
      'Place `l = 0, r = len(nums) - 1` and move whichever pointer safely narrows the answer (e.g., move the shorter wall inward in Container With Most Water; skip duplicates in 3Sum).',
    whatItIs:
      'In-place dual-index scanning pattern avoiding extra hash maps or nested loops.',
    whyUsed:
      'Achieves linear post-sort speed using zero extra heap memory.',
    whatIsUsed: 'Converging `(l, r)` indices, `while l < r`, and duplicate-skipping guards.',
    howUsed:
      'Sort first when searching for pair/triplet sums; preserve original indices separately if asked for original positions.',
    whereUsed:
      'Valid Palindrome, 3Sum, Container With Most Water, Two Sum II, and sorted stream merges.',
    tradeOff:
      'Requires sorting (`O(N log N)`) if the input isn’t already sorted.',
    keywords: ['two pointers', '3sum', 'palindrome', 'container with most water', 'container with most capacity'],
  },
  {
    id: 'dsa-intervals',
    term: 'Intervals & Sweep-Line Merging',
    category: 'DSA & Timeline Logic',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Sorts `[start, end]` time windows by start (or end) time so you can merge overlapping blocks, insert a new window, or count peak concurrent meetings in one linear sweep.',
    howToUse:
      'Sort intervals by `start` (`intervals.sort(key=lambda x: x[0])`), check `curr[0] <= prev[1]` to overlap, and update `prev[1] = max(prev[1], curr[1])`.',
    whatItIs:
      'Sorted range-comparison technique for coalescing, pruning, or counting overlapping `[start, end]` intervals.',
    whyUsed:
      'Turns messy N-to-N overlap comparisons into a clean `O(N log N)` sort + `O(N)` sweep.',
    whatIsUsed: '`intervals.sort(...)`, `max(end)`, min-heap of active end times (Meeting Rooms II), and exact `<` vs `<=` boundary checks.',
    howUsed:
      'Always clarify whether touching endpoints like `[1, 4]` and `[4, 5]` count as overlapping (`<=`) or separate (`<`).',
    whereUsed:
      'Merge Intervals, Insert Interval, Meeting Rooms I/II, Non-overlapping Intervals, and maintenance window checks.',
    tradeOff:
      'Mutates input order when sorting in place; for greedy removal (`Non-overlapping Intervals`), sort by `end` time instead of `start`!',
    keywords: ['interval', 'intervals', 'meeting rooms', 'maintenance windows', 'overlapping windows', 'sweep-line'],
  },
  {
    id: 'dsa-sliding-window',
    term: 'Sliding Window (Dynamic `[left..right]` Subarray)',
    category: 'DSA Technique',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Slides a dynamic `[left..right]` window across a string or array: expand `right` one step at a time, and shrink `left` whenever the window breaks the rule.',
    howToUse:
      'Track character counts or sums inside the window; each pointer (`left` and `right`) moves forward at most N times -> `O(N)` total runtime.',
    whatItIs:
      'Two-index contiguous subarray/substring pattern reusing prior window state instead of restarting from scratch.',
    whyUsed:
      'Cuts `O(N^2)` substring/subarray brute-force checks down to linear `O(N)` single-pass execution.',
    whatIsUsed: '`left`, `right` indices, frequency map/`Counter`, and `while` shrink loop.',
    howUsed:
      'For `Longest Substring Without Repeating Chars`, jump `left = max(left, last_seen[ch] + 1)` directly!',
    whereUsed:
      'Buy/Sell Stock, Longest Substring Without Repeating Chars, Minimum Window Substring, Character Replacement, and Rate Limiters.',
    tradeOff:
      'Standard two-pointer shrinking requires window validity to be monotonic (adding elements cannot turn an invalid window valid again).',
    keywords: ['sliding window', 'longest substring', 'character replacement', 'minimum window', 'best time to buy and sell stock'],
  },
  {
    id: 'dsa-deque',
    term: 'Double-Ended Queue (`collections.deque`)',
    category: 'DSA Data Structure',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'A `deque` lets you add AND remove items from BOTH ends in `O(1)` time—unlike a regular Python list where `list.pop(0)` takes slow `O(N)` time.',
    howToUse:
      'Use `q = collections.deque()`, push new timestamps with `.append()`, and evict expired old items from the front with `.popleft()`.',
    whatItIs:
      'Doubly-linked queue providing `O(1)` front/back appends and pops.',
    whyUsed:
      'Essential for sliding-window rate limiters and BFS queues so popping expired elements doesn’t degrade to `O(N^2)`.',
    whatIsUsed: '`from collections import deque`, `.append()`, `.popleft()`, `.pop()`.',
    howUsed:
      'Evict expired timestamps with `while q and q[0] <= now - window: q.popleft()` before checking window size.',
    whereUsed:
      'Sliding-window API rate limiters, level-order tree BFS, and graph shortest paths.',
    tradeOff:
      'Random indexing `q[i]` in the middle of a `deque` is `O(N)`—use it only for front/back access.',
    keywords: ['deque', 'collections.deque', 'double-ended'],
  },
  {
    id: 'dsa-stack',
    term: 'Stack (LIFO: Last-In, First-Out)',
    category: 'DSA Data Structure',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Like a stack of plates: the last item pushed onto the top is the first one popped off—ideal for matching nested brackets or evaluating expressions.',
    howToUse:
      'Always check `if not stack:` before calling `.pop()`, and verify `len(stack) == 0` at the end when checking balanced brackets.',
    whatItIs:
      'Last-In, First-Out data structure implemented in Python with a list (`stack.append()`, `stack.pop()`).',
    whyUsed:
      'Matches the most recently opened bracket or sub-expression immediately in `O(1)` per token.',
    whatIsUsed: 'Python `stack = []`, `.append(x)`, `.pop()`, and `{")": "(", "]": "[", "}": "{"}` map.',
    howUsed:
      'Push openers onto `stack`; on closers verify `stack` is non-empty and top matches.',
    whereUsed:
      'Valid Parentheses, Reverse Polish Notation AST evaluation, SQL syntax parsers, and iterative DFS.',
    tradeOff:
      'Forgetting an empty-stack guard before `.pop()` crashes on strings starting with a closing bracket `")("`.',
    keywords: ['stack', 'valid parentheses', 'reverse polish', 'lifo', 'delimiter'],
  },
  {
    id: 'dsa-binary-search',
    term: 'Binary Search (`O(log N)`)',
    category: 'DSA Technique',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Cuts a sorted (or rotated-sorted) search range in half at every step—finding an item among 1,000,000 rows in just ~20 checks.',
    howToUse:
      'Keep your loop condition and pointer updates consistent: use `l < r` with `r = mid`, OR `l <= r` with `l = mid + 1, r = mid - 1`.',
    whatItIs:
      'Divide-and-conquer search halving candidate space each iteration using sorted ordering.',
    whyUsed:
      'Drops `O(N)` linear scans to `O(log N)` logarithmic time.',
    whatIsUsed: '`l, r` pointers, `mid = l + (r - l) // 2`, `bisect.bisect_left`.',
    howUsed:
      'In a rotated sorted array, check `nums[l] <= nums[mid]` to see which half is cleanly sorted, then test if `target` lies inside that half.',
    whereUsed:
      'Find Minimum in Rotated Sorted Array, Search in Rotated Sorted Array, Time-Based Key Store, and SSTable index lookups.',
    tradeOff:
      'Off-by-one boundary mistakes (`<` vs `<=`) cause infinite loops—always dry-run a 2-element array `[2, 1]`.',
    keywords: ['binary search', 'rotated sorted', 'bisect', 'o(log n)'],
  },
  {
    id: 'dsa-linked-list',
    term: 'Linked List & Dummy Sentinel Node',
    category: 'DSA Data Structure',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Nodes linked one-to-next via `.next` pointers. Putting a fake `dummy = ListNode(0)` before `head` removes tricky special cases when deleting or merging the very first node.',
    howToUse:
      'Save `nxt = curr.next` BEFORE flipping `curr.next = prev` when reversing pointers, and return `dummy.next` at the end.',
    whatItIs:
      'Pointer-linked sequential node structure paired with a sentinel head node to simplify edge updates.',
    whyUsed:
      'Inserts, removes, and splices nodes cleanly in `O(1)` extra space without special-casing `head is None` everywhere.',
    whatIsUsed: '`dummy = ListNode(0, head)`, `(prev, curr, nxt)` 3-pointer reversal.',
    howUsed:
      'Trace pointer rewiring step-by-step on a 2-node list `[1 -> 2 -> None]` so you never lose the rest of the chain.',
    whereUsed:
      'Reverse Linked List, Merge Two Sorted Lists, Reorder List, and Remove Nth Node From End.',
    tradeOff:
      'Singly linked lists lack `O(1)` random index access (`node[5]`)—you must walk pointers sequentially.',
    keywords: ['linked list', 'listnode', 'reverse linked', 'merge k sorted', 'merge two sorted', 'remove nth', 'reorder list'],
  },
  {
    id: 'dsa-fast-slow',
    term: 'Fast & Slow Pointers (Floyd’s Algorithm)',
    category: 'DSA Technique',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Two pointers move at different speeds (`slow` moves 1 step, `fast` moves 2 steps): if there is a loop, `fast` laps `slow` and they meet; if not, `slow` lands right at the middle when `fast` finishes.',
    howToUse:
      'Always check `while fast and fast.next:` before advancing `fast = fast.next.next`.',
    whatItIs:
      'Dual-speed pointer traversal detecting cycles or finding midpoints in `O(1)` extra space.',
    whyUsed:
      'Detects infinite cycles or finds list midpoints without allocating an `O(N)` hash set.',
    whatIsUsed: '`slow = slow.next; fast = fast.next.next` with `while fast and fast.next:`.',
    howUsed:
      'Remember to cut `slow.next = None` when splitting a linked list in half (like in `Reorder List`).',
    whereUsed:
      'Linked List Cycle, Find Middle Node, Reorder List, and Find Duplicate Number.',
    tradeOff:
      'Forgetting `fast.next` in the `while` condition crashes with `AttributeError: NoneType has no attribute next`.',
    keywords: ['linked list cycle', 'floyd', 'fast and slow', 'slow and fast', 'detect cycle'],
  },
  {
    id: 'dsa-binary-tree-dfs',
    term: 'Binary Tree & Recursive DFS',
    category: 'DSA Data Structure',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'A tree where each node splits into up to two children (`left`, `right`). Depth-First Search (DFS) solves each subtree recursively from the base case (`if not root: return ...`) upward.',
    howToUse:
      'Write the `if not node:` base case first, recurse on `node.left` and `node.right`, and combine the child answers.',
    whatItIs:
      'Hierarchical binary node structure traversed deeply down each branch via recursion or an explicit stack.',
    whyUsed:
      'Every tree is made of smaller subtrees—making height, mirroring, path sums, and serialization short and clean.',
    whatIsUsed: 'Base case `if not node:`, recursive `(node.left, node.right)`, preorder/inorder/postorder traversal.',
    howUsed:
      'Verify whether work happens before recursing (top-down preorder) or after combining left/right (bottom-up postorder).',
    whereUsed:
      'Invert Binary Tree, Maximum Depth, Same Tree, Subtree of Another Tree, Max Path Sum, Construct Tree.',
    tradeOff:
      'Deep one-sided skewed trees (`depth = N`) can hit Python’s default recursion limit (~1,000)—switch to an iterative stack on huge trees.',
    keywords: ['binary tree', 'invert binary', 'maximum depth', 'same tree', 'subtree', 'path sum', 'preorder', 'inorder'],
  },
  {
    id: 'dsa-bfs-level',
    term: 'Breadth-First Search (BFS / Level Order)',
    category: 'DSA Traversal',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Explores a tree or graph ring-by-ring / level-by-level using a `deque` queue—guarantees finding the shortest number of steps in unweighted graphs.',
    howToUse:
      'Snapshot `level_size = len(q)` at the start of each level loop, and mark graph nodes `visited` right when you enqueue them (not when popping!).',
    whatItIs:
      'Queue-driven layer-by-layer traversal of trees or graphs.',
    whyUsed:
      'Groups each tree depth into separate lists cleanly and finds shortest paths in unweighted grids/graphs.',
    whatIsUsed: '`collections.deque([root])`, `for _ in range(len(q)):`, and `visited` set.',
    howUsed:
      'Guard `if not root: return []` before pushing `root` onto `deque([root])`.',
    whereUsed:
      'Binary Tree Level Order Traversal, Word Ladder, Shortest Path in Grid, and Kahn’s Topological Sort.',
    tradeOff:
      'Uses `O(W)` memory where `W` is the widest level—marking `visited` late causes duplicate enqueues and timeouts.',
    keywords: ['level order', 'level-order', 'bfs', 'breadth-first', 'breadth first'],
  },
  {
    id: 'dsa-bst',
    term: 'Binary Search Tree (BST) Bounds Invariant',
    category: 'DSA Data Structure',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'In a BST, EVERY node in the left subtree must be strictly smaller than the root—and EVERY node in the right subtree must be strictly larger—not just the immediate child!',
    howToUse:
      'Pass `(low, high)` ancestor bounds down recursion (`valid(node.left, low, node.val)` and `valid(node.right, node.val, high)`), or walk in-order for sorted output.',
    whatItIs:
      'Ordered binary tree invariant enforcing strict ancestor range limits `(low < node.val < high)` at every node.',
    whyUsed:
      'Supports `O(H)` fast search, Kth smallest lookup via in-order traversal, and instant Lowest Common Ancestor (`p.val < root.val < q.val`).',
    whatIsUsed: 'Recursive `(low, high)` bounds (`float("-inf"), float("inf")`) and in-order traversal (`left -> root -> right`).',
    howUsed:
      'Never validate a BST by only checking `node.left.val < node.val < node.right.val`—that misses invalid grandchildren deeper down!',
    whereUsed:
      'Validate Binary Search Tree, Kth Smallest in BST, and Lowest Common Ancestor of a BST.',
    tradeOff:
      'An unbalanced BST degrades into a linked list of height `O(N)` instead of `O(log N)`.',
    keywords: ['bst', 'binary search tree', 'kth smallest', 'lowest common ancestor', 'validate binary'],
  },
  {
    id: 'dsa-trie',
    term: 'Trie (Prefix Tree)',
    category: 'DSA String Structure',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'A tree of characters where words sharing a prefix (like `"app"` and `"apple"`) share the same starting path—letting you search or autocomplete in `O(word_length)` time.',
    howToUse:
      'Store `children = {}` and `is_end = False` on each `TrieNode`. Always check `curr.is_end` for full-word `search()`, vs returning `True` right away for `startsWith()`.',
    whatItIs:
      'Character-by-character prefix dictionary tree.',
    whyUsed:
      'Checks prefixes fast across thousands of words and supports `.` wildcard matching via DFS branching.',
    whatIsUsed: '`TrieNode(children={}, is_end=False)` and DFS over `node.children.values()` on `.` wildcards.',
    howUsed:
      'Remember to set `node.is_end = True` only on the final character when inserting a word.',
    whereUsed:
      'Implement Trie, Design Add & Search Words, Word Search II, and search autocomplete.',
    tradeOff:
      'Uses more per-character dict memory than a hash set when words share very few prefixes.',
    keywords: ['trie', 'prefix tree', 'add and search', 'word search ii', 'worddictionary', 'startswith'],
  },
  {
    id: 'dsa-heap',
    term: 'Min-Heap / Priority Queue (`heapq`)',
    category: 'DSA Data Structure',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Keeps the smallest item right at the top (`heap[0]`) in `O(1)` peek and `O(log N)` insert/remove—great for Top-K, merging K sorted streams, or streaming medians.',
    howToUse:
      'Python `heapq` is a Min-Heap only: negate numbers (`-x`) to make a Max-Heap, and keep a Min-Heap of size `K` for Top-K largest elements in `O(N log K)`.',
    whatItIs:
      'Binary heap priority queue maintaining quick min/max access without fully sorting on every arrival.',
    whyUsed:
      'Avoids re-sorting the whole dataset (`O(N log N)`) every time a new item arrives on a stream.',
    whatIsUsed: '`import heapq`, `heapq.heappush`, `heapq.heappop`, `heapq.heapify`.',
    howUsed:
      'When pushing non-comparable objects `(score, node)`, insert a unique counter `(score, idx, node)` so ties never throw `TypeError`.',
    whereUsed:
      'Find Median from Data Stream (Two Heaps), Merge K Sorted Lists, Meeting Rooms II, and Top-K streams.',
    tradeOff:
      'Heaps do not support fast `O(1)` searching or removing arbitrary items from the middle.',
    keywords: ['heap', 'heapq', 'priority queue', 'median from data stream', 'merge k', 'top k'],
  },
  {
    id: 'dsa-topological-sort',
    term: 'Topological Sort (DAG Execution Order & Cycle Check)',
    category: 'DSA & DAG Scheduling',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Orders tasks in a Directed Acyclic Graph (DAG) so every prerequisite runs before the tasks that depend on it—and catches circular dependency cycles automatically.',
    howToUse:
      'Use Kahn’s BFS: count incoming prerequisites (`indeg[u]`), push all `indeg == 0` nodes into a queue, pop & decrement neighbors’ `indeg`, and check `visited == num_nodes`.',
    whatItIs:
      'Linear ordering of vertices in a directed graph such that every edge `u -> v` puts `u` before `v`.',
    whyUsed:
      'Powers Airflow/dbt task scheduling, column lineage ordering, and course/dependency cycle detection.',
    whatIsUsed: '`adj` adjacency list, `indeg` count array, and `collections.deque` (Kahn’s algorithm).',
    howUsed:
      'If Kahn’s BFS finishes with `len(order) < num_nodes`, a circular cycle exists and valid ordering is impossible.',
    whereUsed:
      'Course Schedule, Alien Dictionary, Airflow DAG validators, and column-level data lineage.',
    tradeOff:
      'Only valid when the graph has zero cycles (must be a DAG).',
    keywords: ['topological', 'course schedule', 'alien dictionary', 'dag', 'dependency order', 'indegree', 'lineage graph'],
  },
  {
    id: 'dsa-graph-traversal',
    term: 'Graph Traversal (DFS / BFS & `visited` Tracking)',
    category: 'DSA Graphs & Grids',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Explores connected nodes or 2D grid islands by walking neighbors (`4 directions`) while marking a `visited` set so cycles never loop forever.',
    howToUse:
      'Check grid bounds (`0 <= r < rows and 0 <= c < cols`) and mark `visited` BEFORE or right when enqueuing.',
    whatItIs:
      'Systematic graph exploration using DFS recursion or BFS queues with cycle prevention.',
    whyUsed:
      'Finds connected components, clones pointer graphs with `{old: new}` maps, and traces spatial flow.',
    whatIsUsed: 'Adjacency list, `visited = set()` (or `clones = {}`), 4-neighbor directions `[(1,0),(-1,0),(0,1),(0,-1)]`.',
    howUsed:
      'In Clone Graph, create `clones[node]` BEFORE recursing on neighbors so mutual edges terminate cleanly.',
    whereUsed:
      'Number of Islands, Clone Graph, Pacific Atlantic Water Flow, and Graph Valid Tree.',
    tradeOff:
      'Recursive DFS on huge grids can exceed stack limits—prefer iterative `deque` BFS on large graphs.',
    keywords: ['number of islands', 'clone graph', 'pacific atlantic', 'graph valid tree', 'connected components', 'flood fill'],
  },
  {
    id: 'dsa-dp',
    term: 'Dynamic Programming (Subproblem Caching)',
    category: 'DSA Optimization',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Breaks a big optimization problem into smaller overlapping steps, saves each small step’s answer in a `dp` array/variable so you never recompute the same subproblem twice.',
    howToUse:
      'Define clearly what `dp[i]` means (e.g., max loot up to house `i`), write base cases (`dp[0]`), and convert choices into a recurrence (`dp[i] = max(dp[i-1], dp[i-2] + nums[i])`).',
    whatItIs:
      'Bottom-up table (`dp[]`) or top-down memoization (`@lru_cache`) caching overlapping subproblems in polynomial time.',
    whyUsed:
      'Turns exponential `O(2^N)` retry trees into fast `O(N)` or `O(N*M)` solutions.',
    whatIsUsed: '1D/2D `dp` arrays, rolling `prev1, prev2` variables, and `@functools.lru_cache`.',
    howUsed:
      'Always handle edge lengths (`len(nums) == 1` in House Robber II) and initialize impossible DP states clearly (like `amount + 1` in Coin Change).',
    whereUsed:
      'Climbing Stairs, House Robber I/II, Coin Change, LIS, Unique Paths, LCS, Word Break, Decode Ways.',
    tradeOff:
      'Uses `O(N)` or `O(N*M)` memory for DP tables unless compressed to rolling 1D variables.',
    keywords: ['dynamic programming', 'climbing stairs', 'house robber', 'coin change', 'longest increasing subsequence', 'longest common subsequence', 'unique paths', 'word break', 'decode ways'],
  },
  {
    id: 'dsa-backtracking',
    term: 'Backtracking (Choose -> Recurse -> Undo)',
    category: 'DSA Search',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Explores every valid combination by trying one choice, recursing deeper, and undoing that choice (`pop()` or restoring a grid letter) before trying the next branch.',
    howToUse:
      'Copy `path[:]` when saving a valid combination (`res.append(path[:])`) so later `path.pop()` steps don’t erase your saved answer!',
    whatItIs:
      'Depth-first decision-tree search that explores valid branches and resets state when backtracking.',
    whyUsed:
      'Generates combinations or searches constrained 2D grid paths cleanly without allocating separate state copies at every step.',
    whatIsUsed: '`path.append(x); dfs(...); path.pop()` and grid temporary marker (`board[r][c] = "#"`) restored afterward.',
    howUsed:
      'Pass `start_idx` (reuse allowed) or `start_idx + 1` (no reuse) cleanly to avoid duplicate permutations.',
    whereUsed:
      'Combination Sum, Word Search, Subsets, Permutations, and N-Queens.',
    tradeOff:
      'Exponential worst-case runtime—prune dead branches early (`if remain < 0: return`).',
    keywords: ['backtracking', 'combination sum', 'word search', 'subsets', 'permutations'],
  },
  {
    id: 'dsa-bit-manipulation',
    term: 'Bit Manipulation & XOR Masks',
    category: 'DSA Low-Level Ops',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Operates directly on `0/1` bits inside integers: `x ^ x == 0` cancels duplicates cleanly, `n & (n - 1)` turns off the rightmost `1`-bit, and `<<`/`>>` shifts bits in `O(1)` space.',
    howToUse:
      'To count `1` bits fast (Brian Kernighan’s trick), loop `while n: n &= n - 1; count += 1`. In Python signed 32-bit addition, mask with `& 0xFFFFFFFF`.',
    whatItIs:
      'Fast binary bitwise operations (`&`, `|`, `^`, `<<`, `>>`) replacing extra arrays or loops.',
    whyUsed:
      'Finds missing numbers, counts set bits, or adds integers in constant `O(1)` memory.',
    whatIsUsed: 'XOR (`^`), `n & (n - 1)`, `x << 1`, and Python 32-bit mask `0xFFFFFFFF`.',
    howUsed:
      'Remember Python integers grow arbitrarily large—mask to 32 bits (`& 0xFFFFFFFF`) whenever emulating signed 32-bit overflow.',
    whereUsed:
      'Number of 1 Bits, Counting Bits, Missing Number, Reverse Bits, Sum of Two Integers.',
    tradeOff:
      'Bit hacks are harder to read for teammates—leave a 1-line comment explaining the invariant.',
    keywords: ['1 bits', 'counting bits', 'reverse bits', 'missing number', 'sum of two integers', 'bitmask', 'xor'],
  },
  {
    id: 'dsa-greedy',
    term: 'Greedy Algorithm (Local Optimal Step)',
    category: 'DSA Optimization',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Makes the single best immediate choice at each step (like tracking the farthest reachable index in Jump Game or running max subarray in Kadane’s) without looking back.',
    howToUse:
      'Verify why the local best choice never blocks a better global solution before choosing Greedy over Dynamic Programming.',
    whatItIs:
      'Single-pass optimization making an irrevocable locally optimal step at every index.',
    whyUsed:
      'Runs in `O(N)` time and `O(1)` extra space when DP tables aren’t needed.',
    whatIsUsed: '`max_reach = max(max_reach, i + nums[i])` (Jump Game), Kadane’s `curr = max(x, curr + x)`.',
    howUsed:
      'Test a small counterexample first (like Coin Change `[1, 3, 4], target=6`)—if Greedy fails it, switch to DP!',
    whereUsed:
      'Jump Game, Maximum Subarray (Kadane), Non-overlapping Intervals (sort by end), and Gas Station.',
    tradeOff:
      'Looks deceptively simple—always test tricky counterexamples before trusting a greedy shortcut.',
    keywords: ['greedy', 'kadane', 'maximum subarray', 'jump game'],
  },

  // ================= MODELING, GENAI, ML FEATURES, DATAOPS, GEOSPATIAL & CLOUD =================
  {
    id: 'scd-type-2',
    term: 'SCD Type 2 (Full Historical Versioning)',
    category: 'Dimensional Modeling',
    domain: 'modeling',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Keeps every historical version of a customer or product by closing out the old row (`effective_to`, `is_current = 0`) and adding a new row whenever an attribute changes.',
    howToUse:
      'Join past facts using `order_ts >= effective_from AND order_ts <= effective_to` (or pre-resolve the historical Surrogate Key `_sk`)—NEVER filter `is_current = 1` on historical spend!',
    whatItIs:
      'Slowly Changing Dimension Type 2 pattern tracking full validity timelines (`effective_from`, `effective_to`, `is_current`).',
    whyUsed:
      'Stops a customer’s tier upgrade today from retroactively rewriting last year’s revenue numbers.',
    whatIsUsed: '`effective_from`, `effective_to` (open `9999-12-31`), `is_current`, and versioned Surrogate Key (`_sk`).',
    howUsed:
      'Keep validity intervals non-overlapping per entity key and use half-open or inclusive range joins consistently.',
    whereUsed:
      'Kimball enterprise warehouses, subscription tier attribution, and audit-compliant reporting.',
    tradeOff:
      'Grows dimension tables with each attribute edit and adds complexity when late-arriving facts arrive out of order.',
    keywords: ['scd type 2', 'scd2', 'slowly changing', 'effective_from', 'effective_to', 'is_current', 'bi-temporal', 'tier progression'],
  },
  {
    id: 'surrogate-vs-natural-key',
    term: 'Surrogate Key (`_sk`) vs. Natural Key (`_id`)',
    category: 'Dimensional Modeling',
    domain: 'modeling',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'A Natural Key (`customer_id`) comes from the source app and repeats across history rows; a Surrogate Key (`customer_sk`) is a warehouse-created unique integer identifying ONE exact historical snapshot.',
    howToUse:
      'Resolve the right `customer_sk` once during ETL fact loading (`BETWEEN effective_from AND effective_to`), then let BI dashboards join fast on `fact.customer_sk = dim.customer_sk`.',
    whatItIs:
      'Separation between business source keys (Natural Keys) and immutable warehouse version keys (Surrogate Keys).',
    whyUsed:
      'Replaces slow timestamp range joins in BI dashboards with fast integer equijoins and protects against source ID reuse.',
    whatIsUsed: 'Integer/hash `_sk` primary key on dimensions stored as foreign key on Fact tables.',
    howUsed:
      'Add a default `-1 / Unknown` surrogate key row so facts arriving before their dimension never fail foreign-key joins.',
    whereUsed:
      'Star schemas, Kimball Facts/Dimensions, and multi-system merged warehouses.',
    tradeOff:
      'Requires an ETL key-lookup step during Fact loading and re-keying if late dimensions backfill earlier windows.',
    keywords: ['surrogate key', 'surrogate keys', 'natural key', 'customer_sk'],
  },
  {
    id: 'grain-fan-out',
    term: 'Atomic Grain & Join Fan-Out',
    category: 'Dimensional Modeling',
    domain: 'modeling',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Grain states exactly what ONE row in a table represents (e.g., 1 order vs 1 line item). Mixing grains and joining a 1-row order to 5 line items accidentally multiplies order-level totals by 5 ("Fan-Out").',
    howToUse:
      'Write the grain sentence before designing any table, separate header vs item Facts, and pre-aggregate any 1:N side in a CTE before joining.',
    whatItIs:
      'Strict single-granularity rule preventing silent duplicate row multiplication across joins.',
    whyUsed:
      'Eliminates 2x–10x revenue double-counting bugs in executive dashboards and finance reports.',
    whatIsUsed: 'Explicit table grain statements, separate `fact_orders` vs `fact_order_items`, and pre-aggregated CTEs.',
    howUsed:
      'Verify `SUM(metric)` before and after every join—if the sum jumps unexpectedly, you hit Join Fan-Out.',
    whereUsed:
      'Kimball Star Schemas, e-commerce order/refund models, and BI semantic layers.',
    tradeOff:
      'Splitting mixed grains into separate Fact tables means cross-grain reports must join pre-aggregated CTEs.',
    keywords: ['atomic grain', 'fan-out', 'double-count', 'star schema', 'kimball', 'line items'],
  },
  {
    id: 'bridge-table',
    term: 'Bridge Table (Many-to-Many Modeling)',
    category: 'Dimensional Modeling',
    domain: 'modeling',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'A linking table sitting between a Fact and a multi-value Dimension (e.g., an order with 3 promo tags), often carrying `weight_factor` summing to `1.0` so revenue isn’t tripled.',
    howToUse:
      'Store `weight_factor = 1.0 / COUNT(*) OVER (PARTITION BY group_key)` so `SUM(amount * weight_factor)` adds back to 100% accurately.',
    whatItIs:
      'Associative M:N resolution table connecting multi-valued groups or ragged hierarchies to Fact rows.',
    whyUsed:
      'Handles arbitrary tags, categories, or authors per event cleanly without hardcoding N columns or inflating totals.',
    whatIsUsed: '`bridge_order_tags(tag_group_sk, tag_sk, weight_factor)`.',
    howUsed:
      'Multiply measures by `weight_factor` for split attribution, or drop the weight when simply counting distinct `order_id`s.',
    whereUsed:
      'Marketing multi-touch attribution, product categories, medical claims, and org-hierarchy flattening.',
    tradeOff:
      'Adds an extra join and requires educating analysts when to multiply by `weight_factor`.',
    keywords: ['bridge table', 'many-to-many', 'weight_factor', 'ragged hierarchy'],
  },
  {
    id: 'data-vault-2',
    term: 'Data Vault 2.0 (Hubs, Links & Satellites)',
    category: 'Enterprise Data Modeling',
    domain: 'modeling',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Splits raw business data into three clean pieces: **Hubs** hold unique business keys, **Links** record relationships between keys, and **Satellites** store changing attributes with full append-only history.',
    howToUse:
      'Use Data Vault in the integration layer when ingesting many changing audit-heavy enterprise sources in parallel, then build Kimball Star marts on top for BI.',
    whatItIs:
      'An insert-only, hash-key-driven enterprise modeling methodology built around Hubs, Links, and Satellites.',
    whyUsed:
      'Lets multiple source feeds load in parallel without foreign-key blocking and preserves 100% raw audit lineage.',
    whatIsUsed: 'Hash Keys (`MD5/SHA256`), `Hub` (keys), `Link` (relationships), `Satellite` (descriptive history + `load_dts`).',
    howUsed:
      'Add Point-in-Time (PIT) and Bridge tables over Satellites before serving BI dashboards so analysts get fast equijoins.',
    whereUsed:
      'Banking, healthcare, insurance, and regulated multi-ERP enterprise warehouses.',
    tradeOff:
      'Too many joins for direct BI querying—always serve curated Kimball views or PIT tables downstream.',
    keywords: ['data vault', 'hub table', 'hubs', 'satellite', 'pit table'],
  },
  {
    id: 'hybrid-rag-rrf',
    term: 'Hybrid Search & Reciprocal Rank Fusion (RRF)',
    category: 'GenAI & RAG Engineering',
    domain: 'genai',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Runs both semantic meaning search (`cosine_score` vectors) AND exact keyword search (`bm25_score`), then combines their ranks using `1/(60 + rank_a) + 1/(60 + rank_b)` so great matches from both rise to the top.',
    howToUse:
      'Rank each signal separately per `query_id`, sum `1.0 / (60 + rank)` using float `1.0`, and ALWAYS apply user ACL security filters BEFORE `LIMIT K`!',
    whatItIs:
      'Dual-signal retrieval fusion uniting vector similarity and lexical keyword search by rank position.',
    whyUsed:
      'Vectors miss exact error codes/SKUs (`ERR_504`) while keywords miss synonyms—RRF combines both without fragile score weighting.',
    whatIsUsed: 'Dense vector embeddings (HNSW/ScaNN), sparse/BM25 lexical search, and RRF rank score (`1.0 / (60 + rank)`).',
    howUsed:
      'Compute separate ranks per `query_id`, merge via RRF, and optionally pass the top 20–50 candidates to a Cross-Encoder Reranker.',
    whereUsed:
      'Enterprise RAG assistants, Vertex AI Search, Snowflake Cortex Search, and AlloyDB `pgvector`.',
    tradeOff:
      'Filtering document permissions AFTER top-K vector search leaks zero results or unauthorized snippets—always enforce ACL pre-filtering.',
    keywords: ['hybrid rag', 'hybrid search', 'rrf', 'reciprocal rank', 'bm25', 'cosine_score', 'groundedness', 'splade'],
  },
  {
    id: 'embedding-vector-search',
    term: 'Vector Embeddings & ANN Search (HNSW / ScaNN)',
    category: 'GenAI & Vector Databases',
    domain: 'genai',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Turns text or images into numeric coordinate lists ("embeddings") where similar meanings sit close together; ANN indexes (HNSW / ScaNN) find nearest neighbors in milliseconds instead of scanning millions of vectors.',
    howToUse:
      'Chunk documents cleanly along headings/tables before embedding, hash chunks so unchanged text isn’t re-embedded, and tune `ef_search` / index recall.',
    whatItIs:
      'Semantic vector representations paired with Approximate Nearest Neighbor graph/tree search indexes.',
    whyUsed:
      'Finds conceptually relevant passages even when a user’s question shares zero exact keywords with the document.',
    whatIsUsed: 'Text/multimodal embedding models, Cosine/Dot-product distance, HNSW, ScaNN, IVF, and AlloyDB `pgvector`.',
    howUsed:
      'Pre-filter tenant/ACL metadata cleanly so ANN indexes maintain high recall inside permission boundaries.',
    whereUsed:
      'Semantic RAG search, duplicate detection, multimodal media retrieval, and recommendations.',
    tradeOff:
      'Exact k-NN is slow at scale while ANN trades ~1–5% recall for 100x faster latency.',
    keywords: ['vector search', 'embeddings', 'embedding', 'hnsw', 'scann', 'pgvector', 'alloydb', 'ann'],
  },
  {
    id: 'bigquery-ai-generate',
    term: 'BigQuery `AI.GENERATE` & Multimodal Analytics',
    category: 'GCP Warehouse GenAI',
    domain: 'genai',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Calls Gemini models directly inside a BigQuery SQL query (`AI.GENERATE`) over text rows or BigQuery Object Tables (PDFs, images, audio in GCS)—without writing external glue scripts.',
    howToUse:
      'Use `AI.GENERATE` (or `AI.GENERATE_BOOL` / `AI.GENERATE_DOUBLE`) with structured output schemas and Object Tables referencing GCS files.',
    whatItIs:
      'Native serverless SQL GenAI inference inside BigQuery over both structured columns and unstructured GCS Object Tables.',
    whyUsed:
      'Lets data analysts classify tickets, extract receipt fields, and evaluate RAG outputs right inside governed SQL pipelines.',
    whatIsUsed: 'BigQuery `AI.GENERATE`, `AI.GENERATE_TABLE`, `ML.GENERATE_EMBEDDING`, and BigLake Object Tables.',
    howUsed:
      'Batch and filter rows before invoking `AI.GENERATE` so LLM inference only runs on new/relevant records.',
    whereUsed:
      'GCP Data & AI pipelines, unstructured invoice/media extraction, and BigQuery ML.',
    tradeOff:
      'Running `AI.GENERATE` over millions of raw rows without incremental filtering incurs high Vertex AI token latency and cost.',
    keywords: ['ai.generate', 'object table', 'object tables', 'multimodal'],
  },
  {
    id: 'agentic-adk-mcp-a2a',
    term: 'Agentic AI (`ADK`, `MCP`, `A2A`, `Model Armor`)',
    category: 'Google Cloud Agentic AI',
    domain: 'genai',
    excludeTracks: ['behavioral'],
    plainMeaning:
      '**MCP** gives an AI agent standardized tools (like safe read-only SQL queries); **A2A** lets specialized agents delegate tasks to each other; **ADK + Agent Engine** orchestrate tools & memory; **Model Armor** blocks prompt injection and PII leaks.',
    howToUse:
      'Sandbox any agent SQL execution (`dryRun` byte caps + read-only IAM), sanitize user prompts/outputs with Model Armor, and separate short-term Sessions from long-term Memory Bank.',
    whatItIs:
      'Production building blocks and safety guardrails for multi-step, tool-using AI data agents on Google Cloud.',
    whyUsed:
      'Turns brittle custom agent scripts into governed, sandboxed, auditable workflows.',
    whatIsUsed: 'Agent Development Kit (`ADK`), `MCP` (Model Context Protocol), `A2A` (Agent2Agent), Vertex Agent Engine, `Model Armor`.',
    howUsed:
      'Use MCP to connect agents to BigQuery/databases safely, A2A across independent agent services, and Model Armor at ingress/egress.',
    whereUsed:
      'Sandboxed AI SQL analysts, automated data-triage agents, and Google Cloud AI architectures.',
    tradeOff:
      'Unbounded agent tool-calling loops can spiral costs and run destructive queries unless capped by step limits, read-only roles, and dry-run checks.',
    keywords: ['sandboxed sql', 'prompt injection', 'agent studio'],
  },
  {
    id: 'asof-point-in-time-join',
    term: 'Point-in-Time (`ASOF`) Join',
    category: 'ML Feature Engineering',
    domain: 'ml',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Matches each training event to the most recent feature value computed AT OR BEFORE that event’s timestamp (`feature_ts <= label_ts`)—never peeking into the future.',
    howToUse:
      'Sort by key and timestamp and use `pandas.merge_asof(..., direction="backward")`, Snowflake/DuckDB `ASOF JOIN`, or a window filter with `feature_ts <= label_ts`.',
    whatItIs:
      'Temporal inequality join finding the latest historical snapshot valid prior to each target timestamp.',
    whyUsed:
      'Ensures offline ML training datasets use only facts that actually existed at prediction time.',
    whatIsUsed: '`feature_ts <= label_ts`, `ASOF JOIN`, Spark/SQL `ROW_NUMBER()` over `f.ts <= l.ts`, and `max_lookback` staleness bounds.',
    howUsed:
      'Always cap how old a stale feature can be (e.g., `label_ts - INTERVAL 30 DAY <= feature_ts`) so missing history doesn’t match 2-year-old stale rows.',
    whereUsed:
      'Fraud training sets, churn models, pricing ML pipelines, and Feast/Vertex Feature Store backfills.',
    tradeOff:
      'Inequality joins across billions of rows shuffle heavily unless partitioned/range-bucketed by entity and time window.',
    keywords: ['asof', 'point-in-time', 'point in time', 'feature parity'],
  },
  {
    id: 'label-leakage-training-serving-skew',
    term: 'Label Leakage & Training-Serving Skew',
    category: 'ML Feature Engineering',
    domain: 'ml',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      '**Label Leakage** happens when a training row accidentally includes future information (`order_cancelled` flag before fraud checkout); **Training-Serving Skew** happens when offline SQL computes a feature differently than live Python inference.',
    howToUse:
      'Share ONE single feature definition inside a Feature Store (`Feast` / Vertex Feature Store) across offline training and online serving, and enforce `feature_ts <= label_ts`.',
    whatItIs:
      'Two silent ML pipeline bugs causing models to score 99% offline yet fail badly in production.',
    whyUsed:
      'Prevents deploying broken fraud/ranking models built on future data or mismatched formulas.',
    whatIsUsed: 'Single-source feature definitions, Feature Stores (BigQuery offline + Redis/Bigtable online), and parity checksums.',
    howUsed:
      'Log live serving feature vectors at inference time and compare them directly against replayed offline historical features.',
    whereUsed:
      'Real-time fraud detection, dynamic pricing, ETA prediction, and recommendation engines.',
    tradeOff:
      'Strict online/offline feature parity requires disciplined Feature Store governance rather than ad-hoc notebook scripts.',
    keywords: ['label leakage', 'leakage', 'training-serving skew', 'feature store', 'feast', 'cold-start'],
  },
  {
    id: 'feature-drift-psi',
    term: 'Feature Drift (PSI & KL Divergence)',
    category: 'ML Observability',
    domain: 'ml',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Measures whether live incoming input features have shifted away from what the model saw during training (e.g., new currency inflation or broken mobile app versions sending `0`s).',
    howToUse:
      'Bin feature values cleanly and compute Population Stability Index (`PSI = sum((actual% - expected%) * ln(actual% / expected%))`); investigate when `PSI > 0.1` and retrain/alert at `PSI > 0.2`.',
    whatItIs:
      'Statistical distribution shift metrics monitoring feature health between training baselines and live production traffic.',
    whyUsed:
      'Catches silent model accuracy decay or upstream telemetry breakages weeks before business KPIs crash.',
    whatIsUsed: 'Population Stability Index (`PSI`), Kullback-Leibler (`KL`) divergence, Kolmogorov-Smirnov test, and Vertex Model Monitoring.',
    howUsed:
      'Guard zero-frequency bins with tiny epsilon smoothing (`1e-6`) so `ln()` never divides by zero.',
    whereUsed:
      'ML production monitoring, fraud drift alerts, and upstream schema/pipeline health tracking.',
    tradeOff:
      'PSI sensitivity depends on bin boundaries—keep baseline quantile bins fixed once chosen.',
    keywords: ['psi', 'drift', 'kl divergence', 'population stability'],
  },
  {
    id: 'h3-s2-geospatial',
    term: 'H3 Hexagons & Google S2 Spatial Indexing',
    category: 'Geospatial Engineering',
    domain: 'geospatial',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Divides the Earth’s map into numbered grid cells (`H3` hexagons or `S2` hierarchical squares) so matching GPS points to city zones becomes a fast integer key match instead of slow map-polygon geometry math.',
    howToUse:
      'Pick cell resolution carefully (e.g. H3 Res 8 for city neighborhoods): use H3 for uniform neighbor distances (`kRing`) and S2 for BigQuery native `GEOGRAPHY` clustering.',
    whatItIs:
      'Discrete Global Grid Systems encoding 2D `(lat, lng)` coordinates into compact 64-bit integer cell IDs.',
    whyUsed:
      'Turns slow `O(N * M)` point-in-polygon geometry intersections into fast `O(N)` equijoins and clustered scans.',
    whatIsUsed: '`h3_index`, `h3.geo_to_h3`, `h3.k_ring`, Google S2 `CellID`, BigQuery `ST_S2CELLIDFROMPOINT`, `ST_DWITHIN`.',
    howUsed:
      'Salting or clustering helps when busy downtown/airport cells create hot-key skew in spatial joins.',
    whereUsed:
      'Uber surge pricing grids, delivery catchment ETAs, weather polygon joins, and BigQuery GIS.',
    tradeOff:
      'Too fine a resolution explodes cell counts per polygon; too coarse causes hot-shard skew in dense city centers.',
    keywords: ['h3', 's2', 'geospatial', 'st_contains', 'st_dwithin', 'hexagon', 'hilbert', 'point-in-polygon', 'spatial', 'geotiff', 'dbscan'],
  },
  {
    id: 'dbt-incremental-strategies',
    term: 'dbt Incremental Strategies (`insert_overwrite` vs. `merge`)',
    category: 'DataOps & dbt',
    domain: 'dataops',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'In dbt, `insert_overwrite` swaps entire recent date partitions cheaply at once; `merge` updates/inserts individual primary keys inside target partitions.',
    howToUse:
      'Use `insert_overwrite` for append-mostly partitioned event logs (with a 2–3 day lookback inside `is_incremental()`); use `merge` + `incremental_predicates` for mutable CDC/order records.',
    whatItIs:
      'Configurable incremental warehouse materialization patterns in dbt Core / Cloud.',
    whyUsed:
      'Saves up to 95% warehouse compute costs compared to full-table rebuilds while preventing duplicate rows.',
    whatIsUsed: '`materialized="incremental"`, `incremental_strategy`, `unique_key`, `is_incremental()`, `incremental_predicates`.',
    howUsed:
      'Always add partition filter bounds via `incremental_predicates` when using `merge` so BigQuery/Snowflake doesn’t scan the entire target table.',
    whereUsed:
      'Production dbt Silver/Gold models, Slim CI runs, and multi-TB ELT.',
    tradeOff:
      '`insert_overwrite` misses late updates older than its lookback window unless paired with periodic partition backfills.',
    keywords: ['dbt', 'insert_overwrite', 'incremental strategy', 'incremental_predicates', 'slim ci'],
  },
  {
    id: 'write-audit-publish',
    term: 'Write-Audit-Publish (WAP) & Data Contracts',
    category: 'DataOps & Quality',
    domain: 'dataops',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Writes new data into a hidden staging table/branch first, runs automated data quality & contract tests, and swaps it into production ONLY if every check passes.',
    howToUse:
      'Separate pipeline runs into 3 stages: Write to staging/branch -> Run dbt/contract assertions (`unique`, `not_null`, row-count bounds) -> Atomic swap/publish to prod.',
    whatItIs:
      'Staging-isolation release pattern (WAP) paired with explicit producer-consumer YAML Schema Contracts.',
    whyUsed:
      'Guarantees executive dashboards and ML jobs NEVER see half-written, duplicate, or broken schema changes.',
    whatIsUsed: 'Iceberg/Nessie branches, BigQuery staging swap, dbt model `contract: {enforced: true}`, YAML Schema Contracts.',
    howUsed:
      'Block bad upstream schema breaks at CI/ingestion time (into DLQ) rather than letting bad columns reach Gold marts.',
    whereUsed:
      'Enterprise dbt pipelines, Iceberg WAP branches, and regulated finance reporting.',
    tradeOff:
      'Publishing delays by the time needed to finish quality checks, and strict producer contracts require coordination when evolving schemas.',
    keywords: ['write-audit-publish', 'wap', 'data contract', 'data contracts', 'model contract', 'yaml schema'],
  },
  {
    id: 'airflow-deferrable-sensors',
    term: 'Airflow Deferrable Operators & Execution Stability',
    category: 'Orchestration & Airflow',
    domain: 'dataops',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Normal Airflow Sensors tie up an expensive worker slot doing nothing while waiting hours for a file or BigQuery job. Deferrable Operators suspend themselves onto a lightweight async `Triggerer` process so workers stay free.',
    howToUse:
      'Enable `deferrable=True` on cloud sensors/operators, tune `CeleryExecutor`/`KubernetesExecutor` pod memory limits to prevent zombie OOMs, and avoid heavy DB calls inside top-level DAG Python files.',
    whatItIs:
      'Async `asyncio` Triggerer-backed orchestration pattern freeing worker slots during external waits.',
    whyUsed:
      'Slashes Cloud Composer / Airflow worker costs by 5x–10x and eliminates worker-slot deadlocks and zombie tasks.',
    whatIsUsed: 'Airflow `deferrable=True`, `Triggerer` service, `KubernetesExecutor`, Assets / Datasets, and smart sensors.',
    howUsed:
      'Keep top-level DAG parsing pure and fast (<1s); move heavy API/SQL work strictly inside `execute()`.',
    whereUsed:
      'Google Cloud Composer, Astronomer / Managed Airflow, and cross-DAG file/table wait orchestration.',
    tradeOff:
      'Async Triggerers must be kept lightweight—blocking synchronous HTTP/DB calls inside a custom Trigger freezes all deferred tasks sharing that Triggerer!',
    keywords: ['airflow', 'deferrable', 'triggerer', 'zombie', 'kubernetesexecutor', 'celery', 'cloud composer', 'smart sensors'],
  },
  {
    id: 'pubsub-kafka',
    term: 'Pub/Sub & Kafka (Durable Event Streaming Bus)',
    category: 'Cloud Streaming & Messaging',
    domain: 'cloud',
    excludeTracks: ['dsa', 'leetneet'],
    plainMeaning:
      'A high-speed, durable inbox sitting between data producers and consumers—so traffic spikes buffer safely without crashing downstream databases, and failed jobs can replay missed events.',
    howToUse:
      'Partition Kafka topics by high-cardinality entity keys (avoid hot shards), enable ordering keys only where strictly needed, and attach dead-letter topics.',
    whatItIs:
      'Distributed publish-subscribe event log decoupling producers from consumers with durable replay.',
    whyUsed:
      'Absorbs 10x burst spikes cleanly, lets multiple independent consumers read the same stream, and recovers cleanly from worker crashes.',
    whatIsUsed: 'Google Cloud Pub/Sub, Apache Kafka / AWS MSK, partitions, consumer groups, and retention windows.',
    howUsed:
      'Keep message payloads compact (under MB limits, use Claim Check pattern with GCS for big blobs) and monitor consumer lag.',
    whereUsed:
      'Real-time clickstreams, CDC ingestion, microservices events, and Dataflow/Flink pipelines.',
    tradeOff:
      'Global strict ordering limits parallelism to 1 partition—use per-key ordering (`user_id` / `order_id`) instead.',
    keywords: ['pub/sub', 'pubsub', 'kafka', 'msk', 'event bus'],
  },
  {
    id: 'dataflow-beam',
    term: 'Cloud Dataflow (Apache Beam)',
    category: 'GCP Compute & Streaming',
    domain: 'cloud',
    excludeTracks: ['dsa', 'leetneet'],
    plainMeaning:
      'Google Cloud’s fully managed serverless engine running Apache Beam pipelines for both streaming and batch—handling autoscaling workers, Event-Time windows, watermarks, and Side Outputs automatically.',
    howToUse:
      'Use Dataflow Streaming Engine to offload state/shuffle off workers, size BigQuery Storage Write API sinks cleanly, and route invalid rows to a `TupleTag` Side Output.',
    whatItIs:
      'Serverless unified batch + streaming data processing service built on Apache Beam.',
    whyUsed:
      'Autoscales up/down during burst traffic without manual cluster sizing and natively handles late events + watermarks.',
    whatIsUsed: 'Apache Beam (`ParDo`, `Window`, `GroupByKey`), Dataflow Prime / Streaming Engine, and BigQuery Storage Write API.',
    howUsed:
      'Avoid hot-key bottlenecks in `GroupByKey` via `.withHotKeyFanout(...)` or `Combine.perKey` partial pre-aggregation.',
    whereUsed:
      'GCP real-time lakehouses, Flume-to-GCP migrations, fraud streams, and Pub/Sub-to-BigQuery pipelines.',
    tradeOff:
      'Pipeline updates with breaking DoFn state schemas require Dataflow Drain + clean restart or snapshot coordination.',
    keywords: ['dataflow', 'apache beam', 'beam'],
  },
  {
    id: 'dataplex-governance',
    term: 'Dataplex & Cloud Data Governance',
    category: 'GCP Governance',
    domain: 'cloud',
    excludeTracks: ['dsa', 'leetneet'],
    plainMeaning:
      'Google Cloud’s central catalog and governance layer for discovering tables across GCS and BigQuery, tracking lineage, running automated Data Quality scans, and tagging PII columns.',
    howToUse:
      'Attach Dataplex Data Quality rules to critical Gold tables, organize assets into Zones/Lakes, and enforce BigQuery Policy Tags on PII fields.',
    whatItIs:
      'Unified Google Cloud data fabric providing metadata catalog, lineage, automated quality checks, and centralized security tags.',
    whyUsed:
      'Gives large enterprises one place to discover trusted tables, track where data came from, and block unmasked PII access.',
    whatIsUsed: 'Dataplex AutoDQ scans, Data Catalog Policy Tags, Cloud DLP, and BigQuery Row/Column access policies.',
    howUsed:
      'Publish quality scan results to Cloud Monitoring alerts so upstream schema drift fails fast before hurting Looker dashboards.',
    whereUsed:
      'Regulated GCP data lakes, multi-domain Data Mesh platforms, and PII compliance.',
    tradeOff:
      'Automated quality scans cost extra slot/dataplex compute—focus strict checks on Tier-1 Bronze->Gold gates.',
    keywords: ['dataplex', 'dlp', 'data lineage', 'lineage', 'pii', 'gdpr', 'masking', 'row-level security'],
  },
  {
    id: 'semantic-layer-bi',
    term: 'BI Semantic Layer, Materialized Views & BI Engine',
    category: 'BI Acceleration',
    domain: 'warehouse',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'A **Semantic Layer** (like LookML/MetricFlow) defines company KPIs in one single place so every dashboard agrees; **Materialized Views + BI Engine** pre-compute and cache hot columns in RAM for <250ms dashboards.',
    howToUse:
      'Define KPI ratios once in LookML/MetricFlow, keep MV SQL incremental-eligible, and check `bi_engine_mode = FULL` in BigQuery job stats.',
    whatItIs:
      'Governed metric definitions paired with automatic pre-aggregation (MVs) and vectorized in-memory caching (BI Engine).',
    whyUsed:
      'Prevents two teams from showing different "Revenue" numbers on the same slide while cutting dashboard wait times from 10s to <250ms.',
    whatIsUsed: 'Looker / LookML, MetricFlow, `CREATE MATERIALIZED VIEW`, and BigQuery BI Engine Reservations.',
    howUsed:
      'Pre-compute complex regexes/UDFs in Gold tables so BI Engine stays in `FULL` RAM acceleration mode instead of falling back.',
    whereUsed:
      'Executive Looker dashboards, high-concurrency SaaS analytics, and self-serve BI.',
    tradeOff:
      'Unsupported SQL constructs silently drop BI Engine to `PARTIAL` or `DISABLED`—audit `bi_engine_statistics` regularly.',
    keywords: ['bi engine', 'materialized view', 'materialized views', 'looker', 'lookml', 'semantic layer', 'metricflow', 'used_bi_engine'],
  },
  {
    id: 'sli-slo-error-budget',
    term: 'SLI, SLO, SLA & Error Budgets',
    category: 'Reliability & Observability',
    domain: 'dataops',
    excludeTracks: ['dsa', 'leetneet'],
    plainMeaning:
      '**SLI** is the real measurement (like `% of batches arriving within 15 min`), **SLO** is your internal reliability goal (`99.9%`), **SLA** is the external contract with penalties, and **Error Budget** (`0.1%`) is how much failure room remains before freezing risky launches.',
    howToUse:
      'Measure freshness lag, completeness %, and anomaly rates as SLIs; burn-rate alerts wake on-call only when Error Budget burns too fast.',
    whatItIs:
      'Quantitative Site Reliability Engineering (SRE) targets adapted for data pipelines and freshness guarantees.',
    whyUsed:
      'Replaces noisy alert fatigue with clear engineering contracts balancing feature velocity against pipeline stability.',
    whatIsUsed: '`freshness_lag_min`, `completeness_pct`, `error_budget_remaining`, multi-window burn-rate alerts.',
    howUsed:
      'Tie pipeline SLO breaches to automated pause/backfill runbooks rather than vague Slack pings.',
    whereUsed:
      'Tier-1 executive pipelines, geospatial imagery ops, and SRE data observability.',
    tradeOff:
      'Setting an unnecessarily strict 99.999% SLO skyrockets infrastructure and on-call costs—match SLOs to real business need.',
    keywords: ['sli', 'slo', 'sla', 'error budget', 'error-budget', 'burn rate', 'freshness lag'],
  },
  {
    id: 'shadow-run-cutover',
    term: 'Shadow-Run Parity & Zero-Downtime Cutover',
    category: 'Cloud Migrations & Consulting',
    domain: 'cloud',
    excludeTracks: ['dsa', 'leetneet'],
    plainMeaning:
      'Runs the new cloud pipeline side-by-side with the old system on live data, comparing row counts and financial totals automatically until parity hits ~100%—before flipping the final switch.',
    howToUse:
      'Build automated row-count + column checksum diff tables during the dual-run window and keep a 1-click rollback toggle ready during cutover.',
    whatItIs:
      'Risk-free migration verification pattern comparing legacy vs. target outputs on identical production traffic.',
    whyUsed:
      'Proves accuracy quantitatively to skeptical stakeholders and prevents midnight outages during big migrations.',
    whatIsUsed: 'Dual-write / replay staging, automated parity diff SQL checks, feature flags, and rollback runbooks.',
    howUsed:
      'Time-box the dual-run window (e.g., 14 days) and shut down legacy infrastructure immediately after automated parity sign-off.',
    whereUsed:
      'Hadoop / Flume / Teradata -> BigQuery & Dataflow migrations and Cloud Consulting cutovers.',
    tradeOff:
      'Running two pipelines temporarily doubles compute spend—plan a fixed migration cutover budget upfront.',
    keywords: ['shadow-run', 'shadow run', 'cutover', 'rollback', 'flume', 'hadoop migration', 'parity validation'],
  },

  // ================= BEHAVIORAL / GOOGLEYNESS / CONSULTING =================
  {
    id: 'behav-starl',
    term: 'STAR+L Behavioral Framework (Personal Ownership)',
    category: 'Behavioral / Googleyness',
    domain: 'behavioral',
    plainMeaning:
      'Structures your real story in 5 crisp parts: **S**ituation (brief context), **T**ask (your specific goal), **A**ction (**"I"** did X, not "we"), **R**esult (exact numbers/impact), and **L**earning (one honest takeaway).',
    howToUse:
      'Spend ~15% on Situation/Task, ~60% on YOUR specific actions and trade-offs, and ~25% on measurable Results + Learning.',
    whatItIs:
      'Structured storytelling rubric interviewers use to evaluate ownership, technical judgment, and growth mindset.',
    whyUsed:
      'Stops rambling stories and ensures interviewers clearly hear what YOU personally decided and delivered.',
    whatIsUsed: 'First-person `"I"` ownership, quantified metrics (`-78% lag`, `$240k/yr saved`), and 1 concrete follow-up guardrail.',
    howUsed:
      'Prepare 4–5 versatile project stories covering ambiguity, conflict, technical failure, and customer impact.',
    whereUsed:
      'Google Googleyness & Leadership, Staff DE behavioral rounds, and Cloud Consulting loops.',
    tradeOff:
      'Saying "we migrated..." hides your individual signal—always clarify the exact piece you led.',
    keywords: ['star+l', 'carl', 'behavioral', 'personal ownership'],
  },
  {
    id: 'behav-ambiguity',
    term: 'Navigating Severe Ambiguity',
    category: 'Behavioral / Googleyness',
    domain: 'behavioral',
    plainMeaning:
      'Turning vague, half-defined goals ("we need real-time data!") into concrete, testable milestones—asking clarifying questions, aligning on measurable success criteria, and shipping a small thin slice first.',
    howToUse:
      'Show how you mapped constraints (latency needed vs budget vs compliance), wrote a 1-page RFC/prototype to surface assumptions early, and iterated cleanly.',
    whatItIs:
      'Structured problem-framing skill used when requirements, volumes, or ownership boundaries are unclear.',
    whyUsed:
      'Senior engineers and Cloud Consultants are hired specifically to create clarity where none exists yet.',
    whatIsUsed: 'Stakeholder discovery questions, thin-slice POCs, written RFC decision logs, and explicit non-goals.',
    howUsed:
      'Explain what was unknown at the start, how you gathered evidence quickly, and what concrete decision unblocked the team.',
    whereUsed:
      'Greenfield data platforms, vague client requests, and cross-functional Googleyness scenarios.',
    tradeOff:
      'Waiting passively for perfect specs stalls projects, while building blindly without alignment wastes months—validate assumptions fast with a small milestone.',
    keywords: ['ambiguity', 'uncertainty', 'vague requirements', 'shifting business requirements'],
  },
  {
    id: 'behav-stakeholder',
    term: 'Stakeholder Alignment & Disagree-and-Commit',
    category: 'Behavioral / Googleyness',
    domain: 'behavioral',
    plainMeaning:
      'Handling technical or business pushback respectfully by listening to the other side’s real constraint (cost, compliance, deadline) and bringing data/benchmarks rather than ego.',
    howToUse:
      'Describe how you understood WHY a stakeholder/VP disagreed, tested options side-by-side (e.g., cost vs latency table), and aligned without damaging trust.',
    whatItIs:
      'Collaborative influence and conflict-resolution approach grounded in shared goals and objective data.',
    whyUsed:
      'Great architecture fails if product, finance, or client teams refuse to adopt or trust it.',
    whatIsUsed: 'Active discovery listening, written trade-off matrices, small proof-of-concept benchmarks, and transparent follow-ups.',
    howUsed:
      'Always treat the other person’s objection as a valid constraint to solve—never frame them as "difficult".',
    whereUsed:
      'Client pushback in Cloud Consulting, VP architecture reviews, and cross-team priority conflicts.',
    tradeOff:
      'Winning an argument by pulling rank destroys long-term collaboration—co-owning success metrics keeps partnerships strong.',
    keywords: ['stakeholder', 'pushback', 'client', 'executive', 'consensus', 'conflict', 'handoff', 'upskilling'],
  },
  {
    id: 'behav-postmortem',
    term: 'Blameless Postmortem & Systemic Guardrails',
    category: 'Behavioral / Googleyness',
    domain: 'behavioral',
    plainMeaning:
      'After a pipeline outage or bad data bug, focus on fixing the missing system safety check ("why did the pipeline allow this?") rather than blaming a person—and ship permanent automated guardrails.',
    howToUse:
      'Walk through: fast customer mitigation/rollback first -> timeline & root cause -> automated prevention (CI contract, DLQ alert, dry-run cap) -> sharing learnings openly.',
    whatItIs:
      'Google SRE-style incident review culture targeting systemic flaws instead of human blame.',
    whyUsed:
      'Psychological safety gets problems reported fast, and systemic guardrails ensure the same outage never repeats.',
    whatIsUsed: '5 Whys root cause, immediate rollback/mitigation, automated regression checks, and blameless review docs.',
    howUsed:
      'Own your mistake plainly ("I missed adding X check"), explain how you minimized user impact, and name the permanent test/alert you shipped.',
    whereUsed:
      'Production outages, data corruption incidents, and Googleyness reliability questions.',
    tradeOff:
      'Writing action items that never get prioritized wastes postmortems—pair every postmortem with tracked P0/P1 engineering fixes.',
    keywords: ['postmortem', 'blameless', 'mistake', 'failure', 'outage', 'incident', 'alert fatigue', 'on-call'],
  },

  // ================= ADDITIONAL GRANULAR DE CONCEPTS =================
  {
    id: 'hash-partitioning-modulo',
    term: 'Deterministic Hash Partitioning & Avoiding Modulo Bias',
    category: 'Distributed Sharding & Hashing',
    domain: 'python',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Sends identical keys reliably to the same shard (`hash(key) % K`), while avoiding skew/modulo bias (when hash ranges don’t divide evenly by bucket count `K`) and avoiding Python’s randomized per-run `hash()`.',
    howToUse:
      'Always use a stable cryptographic hash (`hashlib.blake2b` / `sha256` / FarmHash)—NEVER Python’s built-in `hash()`, which changes every process restart—and use rejection sampling or 64-bit hashes when avoiding modulo bias.',
    whatItIs:
      'Cross-run repeatable hash routing assigning keys evenly across shards/buckets without bucket skew.',
    whyUsed:
      'Re-running a sharding script later must map `user_id=42` to the exact same shard—and biased buckets overload specific workers.',
    whatIsUsed: '`hashlib.sha256` / `blake2b`, 64-bit integer slicing, Jump Consistent Hash, or rejection sampling.',
    howUsed:
      'Decode a fixed big-endian digest slice (`int.from_bytes(..., "big")`) and ensure bucket range divisibility or use Jump Consistent Hashing.',
    whereUsed:
      'Splitting giant NDJSON streams into shards, A/B experiment bucketing, and distributed cache routing.',
    tradeOff:
      'Simple `% N` breaks rebalancing whenever `N` changes from 10 to 12 shards—Consistent Hashing moves only ~1/N keys.',
    keywords: ['hash-partitioned', 'hash buckets', 'modulo bias', 'deterministic hash', 'sharding', 'shards'],
  },
  {
    id: 'streaming-window-types',
    term: 'Tumbling, Sliding & Session Time Windows',
    category: 'Streaming Windowing',
    domain: 'streaming',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      '**Tumbling** cuts time into neat back-to-back non-overlapping boxes (`00:00–00:05`, `00:05–00:10`); **Sliding** moves overlapping snapshots; **Session** closes only after N minutes of quiet inactivity.',
    howToUse:
      'Round epoch seconds down for Tumbling (`ts - (ts % 300)`), pair Sliding with smaller step intervals, and use `LAG(ts)` gap checks for Sessions.',
    whatItIs:
      'Three fundamental streaming time-grouping strategies (fixed non-overlapping, overlapping sliding, activity-gap session).',
    whyUsed:
      'Powers live traffic graphs, 5-minute error alerts, and user engagement analytics cleanly.',
    whatIsUsed: 'Integer floor bucketing (`ts // width * width`), Spark `F.window()`, Dataflow Fixed/Sliding/Session Windows.',
    howUsed:
      'Store bucket boundaries consistently as `[start, end)` half-open intervals so an event on `00:05:00` never lands in two tumbling buckets.',
    whereUsed:
      '5-minute telemetry rollups, Kafka/Flink/Dataflow metrics, and clickstream user sessions.',
    tradeOff:
      'Short-step Sliding Windows multiply state storage (`window_size / slide_step` copies per event).',
    keywords: ['tumbling', 'time buckets', '5-minute', 'sliding-window', 'cooldown window', 'fixed window'],
  },
  {
    id: 'rag-document-chunking',
    term: 'Heading-Aware Document Chunking & Overlap',
    category: 'GenAI & RAG Pipelines',
    domain: 'genai',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Splits long Markdown/PDF documents into right-sized pieces along natural `# Heading` boundaries while repeating a small overlap strip across neighbors so sentences aren’t sliced in half.',
    howToUse:
      'Track the breadcrumb stack (`# Root > ## Section`), prepend heading context onto each chunk, and keep chunk sizes + overlap within embedding token limits.',
    whatItIs:
      'Structure-preserving text segmentation keeping semantic context and cross-boundary continuity intact for vector search.',
    whyUsed:
      'Blind character splitting cuts code blocks and tables in half, destroying RAG answer accuracy.',
    whatIsUsed: 'Markdown heading parser, token-bounded chunk splits, overlap tail window, and section metadata.',
    howUsed:
      'Respect headings/code blocks first; only split inside paragraphs when a section exceeds max token budget, copying the tail `overlap` tokens forward.',
    whereUsed:
      'RAG knowledge bases, runbook assistants, and Confluence/GitHub doc ingestion.',
    tradeOff:
      'Too much overlap bloats vector index size and returns redundant duplicate passages in Top-K retrieval.',
    keywords: ['chunk', 'chunking', 'heading boundaries', 'overlap', 'markdown runbooks'],
  },
  {
    id: 'schema-contract-validation',
    term: 'Strict Column Schema Contracts & Type Validation',
    category: 'Data Quality & Ingestion',
    domain: 'dataops',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Checks every incoming record batch against a strict expected schema (exact column names, required types, non-null rules) right at the gate—stopping bad data before it silently corrupts tables.',
    howToUse:
      'Verify required columns exist, check value types (`bool` is a subclass of `int` in Python—guard `isinstance(v, bool)`!), and send invalid rows to quarantine/DLQ.',
    whatItIs:
      'Automated structural validation gate enforcing column names, types, nullability, and unexpected-column policies.',
    whyUsed:
      'Upstream JSON changes (`price: "19.99"` instead of `19.99`) crash downstream pipelines hours later unless caught at ingestion.',
    whatIsUsed: 'Schema contract dicts, Pydantic models, dbt model contracts, and quarantine routing.',
    howUsed:
      'Separate hard breaks (missing required column / wrong type) from warnings, and reject invalid types explicitly before writing.',
    whereUsed:
      'API/JSON ingestion validators, dbt contracts, Kafka Schema Registry, and ETL gateways.',
    tradeOff:
      'Ultra-strict mode rejecting unknown extra columns can break pipelines on harmless additive fields—choose `allow_extra` deliberately.',
    keywords: ['schema contract', 'strict column', 'column schema', 'quality rule', 'dbt tests'],
  },
  {
    id: 'producer-consumer-buffer',
    term: 'Bounded Producer-Consumer Buffer (Thread-Safe Queue)',
    category: 'Concurrency & ETL Runtime',
    domain: 'python',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'A fixed-capacity thread-safe queue where fast producers pause cleanly when the buffer is full, slow consumers pause when empty, and sentinel tokens (`None`) signal clean shutdown.',
    howToUse:
      'Use `threading.Condition` / `queue.Queue(maxsize=N)` with explicit timeouts or shutdown flags so consumer threads drain remaining items cleanly and never hang forever.',
    whatItIs:
      'Synchronized finite-capacity FIFO buffer coordinating concurrent producer and consumer workers with backpressure.',
    whyUsed:
      'Prevents unbounded memory growth when producers read faster than database sinks write.',
    whatIsUsed: '`threading.Lock` + `Condition`, `queue.Queue(maxsize)`, `not_full` / `not_empty` waits, sentinel values.',
    howUsed:
      'Wait inside a `while` loop (never `if`, to guard against spurious wakeups!) before inserting or popping.',
    whereUsed:
      'Multi-threaded ETL extractors, async sink writers, and streaming batch flushes.',
    tradeOff:
      'Too small a buffer causes excessive thread context switching; too large wastes RAM and hides sink stalls.',
    keywords: ['producer-consumer', 'bounded', 'thread-safe', 'etl buffer'],
  },
  {
    id: 'regex-log-parsing',
    term: 'Compiled Regex (`re.compile`) & Structured Log Parsing',
    category: 'Python Text & Log Processing',
    domain: 'python',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Compiles a named-group regex pattern (`re.compile(...)`) ONCE before looping over millions of log lines—turning unstructured Nginx/Apache text into clean typed fields quickly.',
    howToUse:
      'Compile the pattern outside the loop using named capture groups `(?P<ip>...)`, anchor boundaries (`^...$`), cast ints cleanly, and route non-matching lines safely.',
    whatItIs:
      'Pre-compiled regular expression parsing transforming raw web/server text logs into typed structured tuples/records.',
    whyUsed:
      'Pre-compiling avoids re-parsing regex syntax on every line, and named groups prevent fragile index errors when fields change.',
    whatIsUsed: '`re.compile(r"...")`, named groups `(?P<name>...)`, `pattern.match(line)`, malformed line counter.',
    howUsed:
      'Avoid nested catastrophic backtracking quantifiers (`(.*)+`) that freeze CPUs on malformed input lines ("ReDoS").',
    whereUsed:
      'Apache/Nginx access log pipelines, security log ingestion, and clickstream pre-parsers.',
    tradeOff:
      'Complex regexes become unreadable—pair with unit tests covering IPv6, quoted URLs, `-` byte fields, and corrupt lines.',
    keywords: ['compiled regex', 'access logs', 'apache/nginx', 'regex'],
  },
  {
    id: 'hierarchy-bridge-flattening',
    term: 'Tree Flattening & Closure / Bridge Tables',
    category: 'Hierarchical Data Modeling',
    domain: 'python',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Turns nested JSON parent->child trees (`Electronics > Audio > Headphones`) into flat `(ancestor_id, descendant_id, depth)` bridge rows so SQL can filter entire subtrees in one fast join without recursion.',
    howToUse:
      'Walk the tree with iterative DFS/BFS tracking the ancestor stack (and visited cycle guard!) to emit `(ancestor, descendant, depth)` rows cleanly.',
    whatItIs:
      'Pre-computing all ancestor-descendant paths + depth distances into a flat relational Closure/Bridge table.',
    whyUsed:
      'BI tools can roll up `"all revenue under Electronics"` via a simple equijoin instead of slow recursive SQL.',
    whatIsUsed: 'Closure table rows `(ancestor_id, descendant_id, depth)`, iterative DFS traversal, and cycle detection.',
    howUsed:
      'Include `depth = 0` self-links `(node, node, 0)` so queries including the parent itself work uniformly.',
    whereUsed:
      'E-commerce category trees, org-chart reporting permissions, and chart-of-accounts rollups.',
    tradeOff:
      'Rebuilding deep/wide closure tables grows up to `O(N * depth)` rows when parent categories move frequently.',
    keywords: ['hierarchical json', 'flattened bridge', 'category tree', 'closure table'],
  },
  {
    id: 'hyperloglog-cardinality',
    term: 'HyperLogLog (`HLL`) Approximate Distinct Counting',
    category: 'Probabilistic Streaming Sketches',
    domain: 'streaming',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Estimates how many unique visitors exist among 1 BILLION events using only ~1.5KB of memory—by tracking the longest streak of leading zeros seen in hashed IDs.',
    howToUse:
      'Hash IDs to 64 bits, split top bits into `m = 2^p` register buckets, record max leading-zero count per bucket, and merge distributed worker sketches cleanly via element-wise `MAX(register[i])`.',
    whatItIs:
      'Memory-bounded streaming sketch estimating unique cardinality within ~1–2% error using `O(m)` small registers.',
    whyUsed:
      'Exact `COUNT(DISTINCT user_id)` over rolling windows explodes RAM; HLL sketches stay ~2KB and merge additively across shards!',
    whatIsUsed: '`HLL(p)` registers, BigQuery `HLL_COUNT.INIT/MERGE`, Spark `approx_count_distinct`, harmonic mean estimator.',
    howUsed:
      'Never sum HLL estimates from two days to get a weekly distinct count—merge their raw binary sketches (`MAX`) instead!',
    whereUsed:
      'Rolling 30-day DAU/MAU dashboards, ad-tech reach counting, and DDoS unique-IP monitoring.',
    tradeOff:
      'Trades ~1% approximation error for 1,000x less memory—never use HLL for financial billing where exact counts are legally required.',
    keywords: ['hyperloglog', 'hll', 'approx_count_distinct'],
  },
  {
    id: 'bulk-cloud-transfer',
    term: 'Bulk Cloud Transfer (Direct Connect / Snowball / Transfer Appliance)',
    category: 'Cloud Data Migration',
    domain: 'cloud',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Ships physical encrypted storage appliances (Snowball / Transfer Appliance) for massive initial petabyte backfills faster than internet pipes can push, paired with dedicated private fiber (Direct Connect / Interconnect) for ongoing incremental syncs.',
    howToUse:
      'Compare `(Total Bytes / Available Bandwidth)` math upfront: if internet/Direct Connect takes months, ship physical appliances for historical cold partitions while streaming live CDC changes over Direct Connect.',
    whatItIs:
      'Hybrid physical-appliance + dedicated-network migration strategy for moving 100TB–10PB datasets safely to cloud object storage.',
    whyUsed:
      'Moving 500TB over a 1Gbps link saturates company bandwidth for >45 days; physical devices seed history in days without choking office traffic.',
    whatIsUsed: 'AWS Direct Connect + Snowball Edge, GCP Cloud Interconnect + Transfer Appliance, Storage Transfer Service.',
    howUsed:
      'Seed cold historical date partitions via physical appliances, then catch up recent diffs & live CDC over encrypted Direct Connect/Interconnect.',
    whereUsed:
      'On-prem Hadoop/Teradata -> AWS S3 / GCP GCS enterprise migrations.',
    tradeOff:
      'Physical appliances add shipping/custody lead time (1–2 weeks), so plan dual-write/delta catchup from day 1.',
    keywords: ['direct connect', 'snowball', 'transfer appliance', 'interconnect', 'bulk historical'],
  },
  {
    id: 'arrow-storage-read-api',
    term: 'Apache Arrow & Parallel Storage Read API',
    category: 'High-Speed Data Access',
    domain: 'cloud',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Streams columnar BigQuery/warehouse tables straight into Python/PyTorch/Spark in memory as **Apache Arrow** batches over parallel gRPC streams—skipping slow REST pagination and JSON/CSV parsing.',
    howToUse:
      'Use `BigQuery Storage Read API` with multiple parallel read streams, column projection (`selected_fields`), and row restrictions (`row_restriction`) pushed straight to storage.',
    whatItIs:
      'Zero-copy columnar in-memory format (Arrow) paired with multi-stream parallel storage-layer gRPC exports.',
    whyUsed:
      'Exports multi-TB ML training tables 10x–30x faster than standard `SELECT *` paginated JDBC/REST APIs without hitting 10GB query result caps.',
    whatIsUsed: 'BigQuery Storage Read API (`BigQueryReadClient`), Apache Arrow RecordBatches, ADBC, and parallel `max_stream_count`.',
    howUsed:
      'Open 1 `ReadSession` specifying projected columns + filter predicates, then distribute stream tokens across worker processes.',
    whereUsed:
      'Petabyte ML training pipelines (PyTorch/TF/XGBoost), Spark-BigQuery connector, and DuckDB/Polars exports.',
    tradeOff:
      'Storage Read API bypasses query compute—so joins and complex SQL aggregations must still be materialized into a snapshot/table beforehand.',
    keywords: ['storage read api', 'arrow', 'adbc', 'ml training', 'parallel arrow'],
  },
  {
    id: 'cloud-native-geo-tiles',
    term: 'Cloud-Optimized GeoTIFF (COG) & PMTiles Vector Tiles',
    category: 'Geospatial Storage Formats',
    domain: 'geospatial',
    excludeTracks: ['behavioral'],
    plainMeaning:
      '**COG** arranges giant satellite/radar raster images in cloud object storage so map viewers fetch only the zoomed-in bounding tile via HTTP Range Requests; **PMTiles** packs millions of vector map tiles into one single serverless file.',
    howToUse:
      'Tile and compress rasters with internal overviews (`COG`), or pack static vector zoom pyramids into `PMTiles` on S3/GCS with CloudFront/CDN caching—zero tile database servers needed.',
    whatItIs:
      'HTTP-range-readable cloud-native raster (`COG`) and single-archive vector tile (`PMTiles`) formats.',
    whyUsed:
      'Eliminates heavy GeoServer/TileServer fleets and million-tiny-file S3 costs while keeping map panning sub-100ms.',
    whatIsUsed: 'COG internal tiling + overviews, HTTP `Range` requests, PMTiles archive header + Hilbert curve directory, CDN.',
    howUsed:
      'Enable CORS + HTTP `Range` support on your bucket/CDN and store pre-built zoom overviews inside the file header.',
    whereUsed:
      'Weather radar mosaics, satellite imagery platforms, and serverless interactive maps.',
    tradeOff:
      'Rebuilding a single monolithic PMTiles file for frequently changing live data is slow—pair static PMTiles base layers with live query overlays.',
    keywords: ['geotiff', 'cog', 'pmtiles', 'vector tile', 'radar mosaic'],
  },
  {
    id: 'geofencing-spatial-distance',
    term: 'Geofencing (`ST_DWITHIN`), Spatial Caching & Trajectory Monitoring',
    category: 'Geospatial Pipelines',
    domain: 'geospatial',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Checks in real time whether moving drones, trucks, or ships cross virtual boundaries (`ST_DWITHIN` / `ST_CONTAINS`) or go silent, using S2/H3 grid bucketing + spatial caching to avoid repeating heavy math.',
    howToUse:
      'Index static zones/addresses using `S2` / `H3` grid cells + cache repeated address lookups before falling back to exact spherical `GEOGRAPHY` geometry checks (`ST_DWITHIN`).',
    whatItIs:
      'Streaming/batch geospatial containment, proximity, and movement-gap monitoring anchored on spherical earth math (`GEOGRAPHY`).',
    whyUsed:
      'Powers drone corridor safety, maritime dark-fleet alerts, and cheap geocoding API usage at 100k+ events/sec.',
    whatIsUsed: '`ST_DWITHIN`, `ST_CONTAINS`, S2/H3 pre-filtering, Redis/Bigtable geocoding cache, stateful Flink gap timers.',
    howUsed:
      'Run cheap bounding-box / H3 cell pre-filters FIRST, then exact `ST_DWITHIN` geometry math only on surviving candidates.',
    whereUsed:
      'Drone corridors, last-mile geocoding caches, fleet geofencing, and maritime AIS monitoring.',
    tradeOff:
      'Flat planar geometry (`lat/lng` Euclidean math) distorts distances wildly near poles—always use ellipsoidal/spherical `GEOGRAPHY` functions.',
    keywords: ['geofence', 'geocoding', 'ais', 'maritime', 'drone', 'dark-store', 'catchment', 'foot-traffic', 'port congestion'],
  },
  {
    id: 'spark-lazy-caching',
    term: 'Spark Lazy Evaluation, Lineage & `.cache()` / `.persist()`',
    category: 'PySpark Internals',
    domain: 'pyspark',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'Spark builds a recipe (DAG) lazily and only runs work when an **Action** (`count()`, `write()`, `collect()`) triggers it. Calling 3 Actions without caching re-runs the entire pipeline 3 times from disk!',
    howToUse:
      'Combine stats in a single `.agg(...)` pass when possible; if a cleaned DataFrame truly branches into multiple writes/actions, call `.persist(StorageLevel.MEMORY_AND_DISK)` and `.unpersist()` when done.',
    whatItIs:
      'Deferred DAG execution model paired with explicit intermediate RAM/disk checkpointing across branched pipelines.',
    whyUsed:
      'Avoids silently paying 2x–5x compute bills and repeating expensive shuffles every time an extra `.count()` audit runs.',
    whatIsUsed: 'Transformations vs. Actions, `.persist()`, `.unpersist()`, `.checkpoint()`, and `Accumulator` metrics.',
    howUsed:
      'Collect row-count audits via streaming write listeners or single `.agg()` queries instead of adding extra `df.count()` calls before `.write`.',
    whereUsed:
      'Multi-output PySpark jobs, ML feature splits, and Delta audit metrics.',
    tradeOff:
      'Over-caching giant DataFrames crowds out execution shuffle RAM and actually slows Spark down due to GC and spill.',
    keywords: ['multiple actions', 'lineage re-computation', 'lazy evaluation', 'persist', 'cache'],
  },
  {
    id: 'multi-region-failover',
    term: 'Active-Passive DR, RPO/RTO & Cross-Region Failover',
    category: 'Distributed Reliability & DR',
    domain: 'cloud',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      '**RPO** measures how many minutes of recent data you can afford to lose during a region outage; **RTO** measures how fast the backup region must resume processing. Active-Passive replicates storage + checkpoints so secondary regions take over cleanly.',
    howToUse:
      'Replicate immutable lakehouse files (`_delta_log` + Parquet) and streaming offset checkpoints asynchronously to a paired DR region, and guard against split-brain dual writers with active-region leases.',
    whatItIs:
      'Cross-region Disaster Recovery architecture defining data loss bounds (RPO), recovery time goals (RTO), and clean failover.',
    whyUsed:
      'Prevents a single cloud region outage from halting mission-critical pipelines or corrupting tables via split-brain writes.',
    whatIsUsed: 'Cross-region bucket replication, metastore/Unity Catalog sync, checkpoint offset mapping, and active-writer fencing.',
    howUsed:
      'Practice automated DR failover drills regularly—because Kafka offsets differ between primary and mirror clusters!',
    whereUsed:
      'Multi-region Spark/Databricks failover, banking lakehouses, and Tier-1 cloud architectures.',
    tradeOff:
      'Zero-RPO synchronous multi-region commits add high cross-continent write latency—most analytical lakehouses target asynchronous minutes-RPO.',
    keywords: ['active-passive', 'failover', 'multi-region', 'disaster recovery', 'rpo', 'rto'],
  },
  {
    id: 'jinja-secrets-security',
    term: 'Parameterized SQL & Zero-Trust Secret Injection',
    category: 'DataOps Security & CI/CD',
    domain: 'dataops',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Never glue raw user strings directly into SQL (`SELECT * WHERE x = "{{ user_input }}"`) or bake passwords into DAG code—use **bound SQL parameters** (separation of code and data) and **ephemeral workload identity / Secrets Manager** injected only at task runtime.',
    howToUse:
      'Replace string-concatenated Jinja identifiers with validated allowlists + bound parameters (`@param`), and mount Kubernetes secrets via Workload Identity / External Secrets without logging env vars.',
    whatItIs:
      'SQL-injection defense and short-lived least-privilege secret delivery inside orchestrators and SQL templates.',
    whyUsed:
      'Prevents malicious or buggy dynamic parameters from running `DROP TABLE` and prevents credentials from leaking into DAG logs or container layers.',
    whatIsUsed: 'Parameterized SQL (`@param`), identifier allowlists, Workload Identity / IRSA, and Secret Manager CSI / KubernetesPodOperator secrets.',
    howUsed:
      'Disable log printing of resolved templates/env vars, bind values rather than string-interpolating them, and rotate short-lived OIDC/IAM tokens automatically.',
    whereUsed:
      'Self-serve SQL generators, Airflow `KubernetesPodOperator`, dbt macros, and cloud CI/CD.',
    tradeOff:
      'SQL parameters work for values (not table/column names)—dynamic table names must still pass a strict regex/catalog allowlist check.',
    keywords: ['jinja injection', 'sql templating', 'zero-trust secrets', 'kubernetespodoperator', 'workload identity'],
  },
  {
    id: 'metastore-partition-discovery',
    term: 'Metastore Partition Registration & Orphaned Object Detection',
    category: 'Data Lake Metadata & Catalog',
    domain: 'dataops',
    excludeTracks: ['behavioral'],
    plainMeaning:
      'A table catalog (Hive Metastore / Glue / Unity Catalog) only knows about date folders that have been explicitly registered. If files land in S3/GCS without registration, SQL queries miss those "orphaned" folders completely.',
    howToUse:
      'Prefer modern Lakehouse metadata formats (Delta `_delta_log` / Iceberg manifests) or explicit `ALTER TABLE ADD PARTITION` scripts—and audit prefix listings (`prefix/dt=...`) against catalog `SHOW PARTITIONS` diffs.',
    whatItIs:
      'Synchronization between physical object-store prefix directories and logical catalog partition metadata.',
    whyUsed:
      'Prevents silent missing-data incidents when S3/GCS writers drop new partition files without notifying Glue or Hive Metastore.',
    whatIsUsed: 'Prefix diff audits, `ALTER TABLE ... ADD PARTITION`, AWS Glue crawlers, and Delta/Iceberg open table formats.',
    howUsed:
      'Avoid running slow `MSCK REPAIR TABLE` over millions of partitions—pass targeted `ADD IF NOT EXISTS PARTITION (...)` statements or adopt Iceberg/Delta.',
    whereUsed:
      'S3/GCS Hive-style Parquet lakes, AWS Glue Catalogs, and orphaned-file cleanup jobs.',
    tradeOff:
      '`MSCK REPAIR TABLE` lists the entire object bucket sequentially and stalls at scale; Delta/Iceberg remove Hive directory scanning entirely.',
    keywords: ['metastore registration', 'orphaned cloud object', 'msck repair', 'glue catalog'],
  },
  {
    id: 'hierarchical-namespace-acls',
    term: 'Hierarchical Namespace & POSIX ACLs (Cloud Data Lakes)',
    category: 'Cloud Storage Security & Layout',
    domain: 'cloud',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Unlike plain flat object buckets where renaming a directory copies every file inside, a **Hierarchical Namespace** (like ADLS Gen2 / GCS HNS) adds true folder metadata so renames are instant O(1) atomic moves and directory ACL permissions work like Linux.',
    howToUse:
      'Design clear Bronze/Silver/Gold directory boundaries, assign POSIX ACLs to Security Groups (not individual users!), and set Default ACL masks on root folders so newly written sub-files inherit permissions automatically.',
    whatItIs:
      'Directory-aware cloud object storage combining atomic folder renames with granular POSIX Access Control Lists.',
    whyUsed:
      'Makes Spark/Hadoop directory commits (`rename _temporary -> prod`) atomic and fast while enforcing fine-grained folder RBAC + ACL security.',
    whatIsUsed: 'ADLS Gen2 Hierarchical Namespace, GCS HNS, POSIX RWX ACLs, Default ACL inheritance, and Entra/IAM Security Groups.',
    howUsed:
      'Grant Traverse (`--x`) on parent directories and Read/Write (`rwx`) only on the specific leaf zone group folder.',
    whereUsed:
      'Azure Synapse/Databricks ADLS Gen2 lakes, GCP GCS HNS Spark jobs, and multi-tenant data lakes.',
    tradeOff:
      'Exceeding the ~32 explicit ACL entries limit per folder breaks access audits—always bind ACLs to Security Groups rather than individuals.',
    keywords: ['hierarchical namespace', 'adls gen2', 'acl design', 'posix acl'],
  },
  // ================= GOOGLE DE & CLOUD ENGINEER (DATA & AI) REAL-INTERVIEW TERMS =================
  {
    id: 'bq-streaming-buffer-write-api',
    term: 'BigQuery Streaming Buffer & Storage Write API',
    category: 'BigQuery Ingestion',
    domain: 'cloud',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Legacy `insertAll` writes JSON rows into an uncompressed Streaming Buffer with best-effort 1-minute dedup and extra cost; the **Storage Write API** streams compact binary Protobuf over gRPC with offset-based **exactly-once** commits.',
    howToUse:
      'Pick Storage Write API `COMMITTED` streams for exact offset deduplication (financial/order tables) or `DEFAULT` stream when cheap at-least-once speed + downstream MERGE dedup wins.',
    whatItIs:
      'Modern bidirectional gRPC binary ingestion path replacing REST `tabledata.insertAll` in BigQuery.',
    whyUsed:
      'Eliminates ~50% legacy streaming fees (includes 2 TB/month free tier), boosts throughput, and enables immediate CDC / DML compatibility.',
    whatIsUsed: 'gRPC Protocol Buffers, `WriteStream` offsets (`COMMITTED` vs `DEFAULT`), and Dataflow BigQueryIO.',
    howUsed:
      'Use `STORAGE_WRITE_API` in Apache Beam/Dataflow and reserve legacy `insertAll` only for unmigrated tools.',
    whereUsed:
      'Real-time Pub/Sub → Dataflow → BigQuery clickstream and IoT telemetry sinks.',
    tradeOff:
      '`COMMITTED` exactly-once streams coordinate connection state and locks slightly tighter than fire-and-forget `DEFAULT` streams.',
    keywords: ['streaming buffer', 'storage write api', 'insertall', 'insertid'],
  },
  {
    id: 'gcp-storage-matrix',
    term: 'GCP Storage Matrix (GCS vs Filestore vs Cloud SQL vs Bigtable)',
    category: 'GCP Storage Architecture',
    domain: 'storage',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      '**GCS** stores cheap PB-scale blobs/Parquet; **Filestore** gives shared POSIX NFS folders; **Cloud SQL** handles regional Postgres/MySQL OLTP (<64 TB); **Bigtable** serves sub-10ms key-value time-series at millions of QPS.',
    howToUse:
      'Match access pattern first: analytical Parquet scans -> GCS/BigQuery; legacy file locks -> Filestore; relational joins -> Cloud SQL/Spanner; single-key low-latency lookups -> Bigtable.',
    whatItIs:
      'Architectural decision matrix mapping latency, concurrency, schema, and cost across Google Cloud storage services.',
    whyUsed:
      'Prevents classic multi-million-dollar mistakes like running Spark analytics over NFS Filestore or ad-hoc SQL GROUP BYs on Bigtable.',
    whatIsUsed: 'Cloud Storage (GCS), Filestore (NFS), Cloud SQL, Cloud Bigtable, and Cloud Spanner.',
    howUsed:
      'Pair Bigtable (hot <10ms key lookups) with GCS/BigQuery (petabyte analytical scans) via dual sinks.',
    whereUsed:
      'Google Data Engineer RRK interviews and hybrid cloud architecture reviews.',
    tradeOff:
      'Bigtable delivers <10ms p99 reads ONLY when queries access the row-key prefix directly—full table scans starve latency.',
    keywords: ['filestore', 'cloud sql', 'gcp storage', 'nfs', 'storage selection'],
  },
  {
    id: 'bq-ai-generate-ml-predict',
    term: 'BigQuery `AI.GENERATE` & `ML.PREDICT` In-Warehouse Inference',
    category: 'BigQuery AI & SQL',
    domain: 'genai',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Lets analysts invoke Gemini LLMs (`AI.GENERATE`) or trained tabular models (`ML.PREDICT`) directly inside BigQuery SQL without exporting millions of rows to external Python servers.',
    howToUse:
      'Always filter `status = "OPEN"` and `ai_sentiment IS NULL` inside a tight CTE BEFORE calling `AI.GENERATE()` so repeated batch runs never re-pay LLM tokens on already-classified historical rows.',
    whatItIs:
      'Serverless SQL functions connecting BigQuery rows directly to Vertex AI foundation and BQML models.',
    whyUsed:
      'Eliminates fragile Spark/Python ETL orchestration for text classification, sentiment scoring, and entity extraction inside governed SQL.',
    whatIsUsed: '`AI.GENERATE(...)`, `ML.PREDICT(MODEL ...)`, Vertex AI Remote Connections, and delta pre-filters.',
    howUsed:
      'Bind a Cloud Resource Connection to Gemini, project minimal columns, and write outputs incrementally with `MERGE`.',
    whereUsed:
      'Support ticket triage, catalog tagging, and SQL enrichment pipelines on Google Cloud.',
    tradeOff:
      'Calling `AI.GENERATE` inside unpartitioned `SELECT *` queries blows LLM quota and latency budgets quickly.',
    keywords: ['ai.generate', 'ml.predict', 'legacy sql', 'legacy vs standard sql'],
  },
  {
    id: 'adk-agent-engine-a2a-mcp',
    term: 'Google ADK, Agent Engine, Memory Bank, MCP vs A2A & Model Armor',
    category: 'Agentic AI & Security',
    domain: 'genai',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      '**ADK** builds the agent code; **Agent Engine** runs & scales it serverlessly; **Memory Bank** recalls long-term user facts; **MCP** connects one agent to tools/DBs; **A2A** lets peer agents collaborate; **Model Armor** blocks prompt injections & PII leaks.',
    howToUse:
      'Build workflows with ADK, expose BigQuery/SaaS actions via MCP servers, connect external org agents via A2A Agent Cards, and put Model Armor in front of every prompt/response.',
    whatItIs:
      'End-to-end Google Cloud production architecture for stateful, tool-connected, guarded enterprise AI agents.',
    whyUsed:
      'Replaces brittle custom agent loops, hardcoded tool glue, and unguarded LLM endpoints with standardized protocols and runtime isolation.',
    whatIsUsed: 'Agent Development Kit (ADK), Vertex AI Agent Engine, Memory Bank, MCP, A2A, Model Armor.',
    howUsed:
      'Start with single-agent ADK + MCP tools first; introduce horizontal A2A federation only across distinct team/vendor trust boundaries.',
    whereUsed:
      'Cloud Engineer (Data & AI) GenAI customer architecture & agentic solutioning rounds.',
    tradeOff:
      'Multi-agent A2A hops add cumulative tail latency and debugging complexity compared to deterministic single-agent tool pipelines.',
    keywords: ['adk', 'agent engine', 'memory bank', 'a2a', 'mcp', 'model armor'],
  },
  {
    id: 'model-garden-alloydb-pgvector',
    term: 'Vertex AI Model Garden & AlloyDB AI (`pgvector` / ScaNN)',
    category: 'GenAI & Vector Storage',
    domain: 'genai',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      '**Model Garden** hosts Gemini plus open-weights (Gemma/Llama) in one catalog; **AlloyDB AI** adds ultra-fast **ScaNN / `pgvector`** vector search directly inside PostgreSQL ACID transactions.',
    howToUse:
      'Pick RAG Grounding before fine-tuning when facts change daily; pick AlloyDB AI (`pgvector`/ScaNN) when relational SQL joins + ACID writes coexist with <50M embeddings, or Vector Search for billion-scale read corpora.',
    whatItIs:
      'Managed model deployment catalog paired with PostgreSQL-compatible hybrid vector + relational search.',
    whyUsed:
      'Lets enterprise apps filter user ACLs, inventory stock, and vector cosine similarity in a single consistent SQL transaction.',
    whatIsUsed: 'Vertex AI Model Garden, AlloyDB AI, `pgvector` HNSW/ScaNN indexes, and RAG Grounding.',
    howUsed:
      'Keep metadata filters and vector distance in one indexed AlloyDB query and tune `ef_search` / ScaNN quantization for recall vs p99 latency.',
    whereUsed:
      'Enterprise RAG assistants, SaaS semantic search, and Cloud Engineer AI discovery interviews.',
    tradeOff:
      'Fine-tuning bakes static patterns into weights (great for style/format, slow/expensive for dynamic factual updates compared to RAG).',
    keywords: ['model garden', 'alloydb ai', 'alloydb', 'grounding vs fine-tuning'],
  },
  {
    id: 'ml-shap-explainability',
    term: 'SHAP / Explainable AI & Feature Drift vs Skew',
    category: 'ML Monitoring & Explainability',
    domain: 'ml',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      '**SHAP** calculates how much each input feature pushed a single prediction up or down; **Skew** compares serving vs training data pipelines, whereas **Drift** compares today’s live distribution against last week.',
    howToUse:
      'Use exact `TreeSHAP` (<10ms) for gradient-boosted trees or Vertex Explainable AI sampled Shapley values, and run Vertex Model Monitoring on logged serving payloads in BigQuery.',
    whatItIs:
      'Game-theoretic per-prediction feature attribution paired with continuous distribution monitoring.',
    whyUsed:
      'Fulfills banking/credit adverse-action compliance and catches broken ETL/stale features before accuracy collapses.',
    whatIsUsed: 'TreeSHAP, Vertex Explainable AI, PSI / KL / Jensen-Shannon divergence, and serving payload logs.',
    howUsed:
      'Separate synchronous score responses from async SHAP audit logging whenever attribution latency exceeds strict <50ms SLAs.',
    whereUsed:
      'Regulated credit scoring, fraud APIs, and Vertex AI MLOps production pipelines.',
    tradeOff:
      'Sampled KernelSHAP over neural networks scales linearly with path count—too few paths creates noisy attributions; too many hurts latency.',
    keywords: ['shap', 'explainable ai', 'feature drift', 'training-serving skew'],
  },
  {
    id: 'ml-two-tower-ranking',
    term: 'Two-Tower Candidate Retrieval & Cross-Encoder Reranking',
    category: 'Recommendations & Search',
    domain: 'ml',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'A **Two-Tower** network embeds users and items separately so 50M item vectors can be precomputed offline for ~5ms Vector Search recall; a heavier **Cross-Encoder** then reranks the Top ~500 candidates accurately.',
    howToUse:
      'Optimize Stage 1 Two-Tower retrieval for `Recall@500` using in-batch negatives, then optimize Stage 2 Ranker for `NDCG@10` using live context + business constraints.',
    whatItIs:
      'Two-stage industrial retrieval + ranking architecture balancing billion-item scale with deep feature interactions.',
    whyUsed:
      'Running a cross-attention model over 50M items per user click would take minutes; Two-Tower + Reranker solves it in <40ms.',
    whatIsUsed: 'Two-Tower dot-product embeddings, Vertex AI Vector Search (ScaNN), Recall@K, MRR@K, NDCG@10.',
    howUsed:
      'Feed item metadata (category/text/price) into the Item Tower so brand-new cold-start items still retrieve cleanly on day 0.',
    whereUsed:
      'E-commerce recommendations, YouTube/ad matching, and semantic RAG retrieval.',
    tradeOff:
      'Pure Two-Tower retrieval cannot capture direct cross-terms (`user_query` token x `item_title` token) until the Stage 2 Reranker runs.',
    keywords: ['two-tower', 'reranking', 'ndcg', 'mrr@k', 'candidate retrieval'],
  },
  {
    id: 'sql-pivot-conditional-agg',
    term: 'SQL PIVOT & Conditional Aggregation (`SUM(CASE WHEN ...)` )',
    category: 'Analytical SQL',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Turns row categories (like `"Hardware"`, `"Cloud"`, `"Ads"`) sideways into separate metric columns—using portable `SUM(CASE WHEN ... THEN val ELSE 0 END)` or BigQuery/Snowflake `PIVOT(...)`.',
    howToUse:
      'Use `CASE WHEN` inside `SUM()` so it works across SQLite, Postgres, and BigQuery cleanly, and pair with `NULLIF(SUM(total) OVER (), 0)` for safe percentage share.',
    whatItIs:
      'Cross-tab transformation rotating distinct row attribute values into fixed output summary columns.',
    whyUsed:
      'Produces executive matrix reports and store/category comparison scorecards cleanly without application-side reshaping.',
    whatIsUsed: '`SUM(CASE WHEN category = "X" THEN revenue ELSE 0 END)`, `PIVOT(...)`, and window denominator `SUM(...) OVER ()`.',
    howUsed:
      'Wrap unknown categories in `COALESCE(..., 0)` so stores missing one product line show `0` instead of `NULL`.',
    whereUsed:
      'Monthly category breakdowns, cohort matrices, and EAV-to-wide flattening.',
    tradeOff:
      'Requires knowing target column names ahead of time—unbounded enum values require dynamic SQL scripting.',
    keywords: ['pivot', 'percentage contribution', 'conditional aggregation', 'ratio-to-report'],
  },
  {
    id: 'sql-calendar-spine',
    term: 'Calendar Date Spine (`GENERATE_DATE_ARRAY` / Recursive CTE)',
    category: 'Time-Series SQL',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Generates a continuous row for every calendar date (`Mar 01, Mar 02, Mar 03...`) and `LEFT JOIN`s your sparse sales table onto it so missing zero-sale days still get `0` in 7-day rolling averages.',
    howToUse:
      'Build the date spine via `GENERATE_DATE_ARRAY` (BigQuery) or `WITH RECURSIVE` (SQLite/Postgres), `LEFT JOIN` events, wrap NULLs in `COALESCE(cnt, 0)`, then apply `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW`.',
    whatItIs:
      'Dense continuous date scaffolding joined ahead of `LEFT JOIN` time-series window computations.',
    whyUsed:
      'Without a spine, `ROWS BETWEEN 6 PRECEDING` silently reaches back across skipped weeks instead of a true 7-day calendar average.',
    whatIsUsed: '`WITH RECURSIVE`, `GENERATE_DATE_ARRAY()`, `LEFT JOIN`, and `COALESCE(metric, 0)`.',
    howUsed:
      'Always filter `COALESCE(..., 0)` inside the `LEFT JOIN` output rather than putting event-table filters in `WHERE` (which destroys the spine!).',
    whereUsed:
      'Sparse rolling averages, SLA gap detection, and retention curves.',
    tradeOff:
      'Expands output size to `entities x days`—keep the date bounds tight so high-cardinality cross joins don’t blow up memory.',
    keywords: ['calendar spine', 'sparse dates', 'zero-fill', 'generate_date_array', 'recursive cte'],
  },
  {
    id: 'migration-strangler-fig-dvt',
    term: 'Strangler-Fig EDW Migration & Data Validation Tool (DVT)',
    category: 'Cloud Migration',
    domain: 'cloud',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    plainMeaning:
      'Instead of risking a dangerous weekend "big-bang" warehouse cutover, **Strangler-Fig** migrates marts slice-by-slice behind views while Google’s **DVT** verifies row counts, sums, and column hashes match 100% before switching traffic.',
    howToUse:
      'Shadow-ingest CDC into BigQuery alongside Teradata/Hadoop, run nightly automated DVT checks, and flip BI aliases once 14 days pass with zero drift—keeping a 15-minute rollback switch ready.',
    whatItIs:
      'Incremental, zero-downtime warehouse modernization strategy paired with automated cross-engine parity verification.',
    whyUsed:
      'Protects CFO financial close SLAs and eliminates multi-month freezes during legacy Teradata/Oracle/Hadoop exits.',
    whatIsUsed: 'BigQuery SQL Translator, Dual CDC Shadow Ingestion, Google Cloud DVT, and 15-min BI View Cutover.',
    howUsed:
      'Start with high-cost/low-coupling downstream read marts first so stakeholders see fast FinOps wins early.',
    whereUsed:
      'Enterprise Teradata/Hadoop/Spark-to-BigQuery consulting architectures.',
    tradeOff:
      'Dual-write shadow runs briefly increase cross-cloud ingress & compute costs during the 2–4 week verification window.',
    keywords: ['strangler-fig', 'dvt', 'teradata', 'shadow-run', 'edw modernization'],
  },
];

export const STUDY_GUIDE_GLOSSARY: StudyGuideGlossaryEntry[] = [
  ...CORE_STUDY_GUIDE_GLOSSARY.map((entry) => ({
    ...entry,
    fromScratch: entry.fromScratch || GLOSSARY_FROM_SCRATCH_ANALOGIES[entry.id] || entry.plainMeaning,
  })),
  ...EXTRA_STUDY_GUIDE_GLOSSARY,
];

function containsGlossaryKeyword(haystack: string, kw: string): boolean {
  const lowerKw = kw.toLowerCase();
  if (/^[a-z0-9_ .-]+$/.test(lowerKw)) {
    const escaped = lowerKw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?:^|[^a-z0-9_])${escaped}(?:$|[^a-z0-9_])`);
    return re.test(haystack);
  }
  return haystack.includes(lowerKw);
}

export function matchGlossaryTermsForText(
  textBlob: string,
  maxTerms = 8,
  context?: { title?: string; language?: string; trackId?: string }
): StudyGuideTermDetail[] {
  const lower = textBlob.toLowerCase();
  const titleLower = (context?.title || '').toLowerCase();
  const trackId = context?.trackId || '';
  const scored: Array<{ entry: StudyGuideGlossaryEntry; score: number }> = [];

  for (const entry of STUDY_GUIDE_GLOSSARY) {
    if (entry.excludeTracks?.includes(trackId)) continue;

    // Prevent behavioral-only entries from leaking onto non-behavioral tasks
    if (entry.domain === 'behavioral' && trackId && trackId !== 'behavioral') {
      continue;
    }

    // Prevent SQL syntax cards (NOT IN, HAVING, LIMIT, UNION) from leaking onto non-SQL Python/GenAI/DSA tasks
    const isSqlTrack =
      context?.language === 'sql' ||
      ['sql', 'leetcode-sql', 'neetcode-sql', 'modeling'].includes(trackId) ||
      /\bsql\b/.test(titleLower);
    if (entry.domain === 'sql' && !isSqlTrack) {
      continue;
    }

    let score = 0;
    let titleHits = 0;
    for (const kw of entry.keywords) {
      if (containsGlossaryKeyword(lower, kw)) {
        score += kw.length > 6 ? 4 : 2;
        if (titleLower && containsGlossaryKeyword(titleLower, kw)) {
          score += 6;
          titleHits += 1;
        }
      }
    }

    if (score > 0) {
      if ((context?.language === 'pyspark' || trackId === 'pyspark') && entry.domain === 'pyspark') {
        score += 5;
      } else if (context?.language === 'sql' && entry.domain === 'sql') {
        score += 3;
      } else if ((trackId === 'dsa' || trackId === 'leetneet') && entry.domain === 'dsa') {
        score += 5;
      } else if (trackId === 'behavioral' && entry.domain === 'behavioral') {
        score += 6;
      } else if (trackId === 'snowflake' && entry.domain === 'warehouse') {
        score += 4;
      } else if (trackId === 'genai' && entry.domain === 'genai') {
        score += 5;
      } else if (trackId === 'mlfeatures' && entry.domain === 'ml') {
        score += 5;
      } else if (trackId === 'geospatial' && entry.domain === 'geospatial') {
        score += 5;
      } else if (trackId === 'dataops' && entry.domain === 'dataops') {
        score += 4;
      } else if (trackId === 'modeling' && entry.domain === 'modeling') {
        score += 5;
      }

      // Strongly prioritize entries whose keyword actually appeared in the question's title
      if (titleHits > 0) score += 3;

      scored.push({ entry, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, maxTerms).map(({ entry }) => ({
    term: entry.term,
    category: entry.category,
    fromScratch: entry.fromScratch,
    plainMeaning: entry.plainMeaning,
    howToUse: entry.howToUse,
    whatItIs: entry.whatItIs,
    whyUsed: entry.whyUsed,
    whatIsUsed: entry.whatIsUsed,
    howUsed: entry.howUsed,
    whereUsed: entry.whereUsed,
    tradeOff: entry.tradeOff,
  }));
}
