import { PrepareSqlDef } from './sql';

export const PREPARE_SNOWFLAKE_DEFS: PrepareSqlDef[] = [
  {
    id: 'DE-SF01',
    title: 'Filter Popular Videos on a Streaming Platform',
    company: 'Apple',
    difficulty: 'Easy',
    topic: 'Filtering',
    displayNote: 'dbt ref: {{ ref("stg_videos") }} mapped locally to sf_videos.',
    prompt: 'Select video_id and title of videos with views > 1,000,000 and likes >= 50,000, ordered by views desc.',
    tables: ['sf_videos'],
    datasets: [{ name: 'sf_videos', description: 'Streaming videos', columns: [{ name: 'video_id', type: 'INTEGER', role: 'PK' }, { name: 'title', type: 'TEXT', role: 'Input' }, { name: 'views', type: 'INTEGER', role: 'Metric' }, { name: 'likes', type: 'INTEGER', role: 'Metric' }], sampleRows: [[1, 'Keynote', 5000000, 120000], [2, 'Teaser', 1200000, 10000], [3, 'Demo', 1500000, 60000]] }],
    solution: `SELECT video_id, title FROM sf_videos WHERE views > 1000000 AND likes >= 50000 ORDER BY views DESC;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_videos; CREATE TABLE sf_videos (video_id INTEGER, title TEXT, views INTEGER, likes INTEGER);
       INSERT INTO sf_videos VALUES (1,'Keynote',5000000,120000); INSERT INTO sf_videos VALUES (2,'Teaser',1200000,10000); INSERT INTO sf_videos VALUES (3,'Demo',1500000,60000);`,
      `DROP TABLE IF EXISTS sf_videos; CREATE TABLE sf_videos (video_id INTEGER, title TEXT, views INTEGER, likes INTEGER);
       INSERT INTO sf_videos VALUES (1,'A',2000000,50000); INSERT INTO sf_videos VALUES (2,'B',3000000,90000);`,
      `DROP TABLE IF EXISTS sf_videos; CREATE TABLE sf_videos (video_id INTEGER, title TEXT, views INTEGER, likes INTEGER);
       INSERT INTO sf_videos VALUES (1,'Edge',1000000,50000);`,
    ],
    hints: ['Strict > on views (1,000,000 excluded) and inclusive >= on likes.'],
    editorial: 'Boundary operators (> vs >=) are the most common filter bug in analytics models.',
  },
  {
    id: 'DE-SF02',
    title: 'Replace Keywords in Social Media Post Text',
    company: 'PayPal',
    difficulty: 'Easy',
    topic: 'String Functions',
    displayNote: 'dbt ref: {{ ref("stg_posts") }} mapped locally to sf_posts.',
    prompt: 'Replace every occurrence of "paypal_old" with "PayPal" in post_text, returning post_id and cleaned_text ordered by post_id.',
    tables: ['sf_posts'],
    datasets: [{ name: 'sf_posts', description: 'Social posts', columns: [{ name: 'post_id', type: 'INTEGER', role: 'PK' }, { name: 'post_text', type: 'TEXT', role: 'Input' }], sampleRows: [[1, 'Use paypal_old today'], [2, 'Fast checkout']] }],
    solution: `SELECT post_id, REPLACE(post_text, 'paypal_old', 'PayPal') AS cleaned_text FROM sf_posts ORDER BY post_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_posts; CREATE TABLE sf_posts (post_id INTEGER, post_text TEXT);
       INSERT INTO sf_posts VALUES (1,'Use paypal_old today'); INSERT INTO sf_posts VALUES (2,'Fast checkout');`,
      `DROP TABLE IF EXISTS sf_posts; CREATE TABLE sf_posts (post_id INTEGER, post_text TEXT);
       INSERT INTO sf_posts VALUES (1,'paypal_old and paypal_old');`,
      `DROP TABLE IF EXISTS sf_posts; CREATE TABLE sf_posts (post_id INTEGER, post_text TEXT);
       INSERT INTO sf_posts VALUES (1,'clean');`,
    ],
    hints: ['REPLACE() works identically in Snowflake, DuckDB, and SQLite.'],
    editorial: 'For regex patterns in Snowflake use REGEXP_REPLACE; for literal substrings REPLACE is faster and portable.',
  },
  {
    id: 'DE-SF03',
    title: 'Filter Movies with Missing Box Office Data',
    company: 'Hulu',
    difficulty: 'Easy',
    topic: 'NULL Handling',
    displayNote: 'dbt ref: {{ ref("stg_movies") }} mapped locally to sf_movies.',
    prompt: 'Return movie_id and title where box_office_usd IS NULL, ordered by movie_id.',
    tables: ['sf_movies'],
    datasets: [{ name: 'sf_movies', description: 'Movie catalog', columns: [{ name: 'movie_id', type: 'INTEGER', role: 'PK' }, { name: 'title', type: 'TEXT', role: 'Input' }, { name: 'box_office_usd', type: 'REAL', role: 'Metric', nullable: true }], sampleRows: [[1, 'Alpha', 5000000], [2, 'Beta', null], [3, 'Gamma', 0]] }],
    solution: `SELECT movie_id, title FROM sf_movies WHERE box_office_usd IS NULL ORDER BY movie_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_movies; CREATE TABLE sf_movies (movie_id INTEGER, title TEXT, box_office_usd REAL);
       INSERT INTO sf_movies VALUES (1,'Alpha',5000000); INSERT INTO sf_movies VALUES (2,'Beta',NULL); INSERT INTO sf_movies VALUES (3,'Gamma',0);`,
      `DROP TABLE IF EXISTS sf_movies; CREATE TABLE sf_movies (movie_id INTEGER, title TEXT, box_office_usd REAL);
       INSERT INTO sf_movies VALUES (5,'X',NULL); INSERT INTO sf_movies VALUES (2,'Y',NULL);`,
      `DROP TABLE IF EXISTS sf_movies; CREATE TABLE sf_movies (movie_id INTEGER, title TEXT, box_office_usd REAL);
       INSERT INTO sf_movies VALUES (1,'Zero',0);`,
    ],
    hints: ['Always use IS NULL, never = NULL; 0 is a known value, not missing.'],
    editorial: 'SQL three-valued logic evaluates box_office_usd = NULL to UNKNOWN, returning zero rows.',
  },
  {
    id: 'DE-SF04',
    title: 'Daily Category Sales',
    company: 'Snowflake',
    difficulty: 'Easy',
    topic: 'Aggregations',
    displayNote: 'dbt ref: {{ ref("fct_sales") }} mapped locally to sf_daily_sales.',
    prompt: 'Compute total_sales (rounded 2 decimals) grouped by sale_date and category, ordered by sale_date, category.',
    tables: ['sf_daily_sales'],
    datasets: [{ name: 'sf_daily_sales', description: 'Category sales', columns: [{ name: 'sale_date', type: 'TEXT', role: 'Timestamp' }, { name: 'category', type: 'TEXT', role: 'Key' }, { name: 'amount', type: 'REAL', role: 'Metric' }], sampleRows: [['2026-04-01', 'Cloud', 100], ['2026-04-01', 'Cloud', 50], ['2026-04-01', 'BI', 75]] }],
    solution: `SELECT sale_date, category, ROUND(SUM(amount), 2) AS total_sales FROM sf_daily_sales GROUP BY sale_date, category ORDER BY sale_date, category;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_daily_sales; CREATE TABLE sf_daily_sales (sale_date TEXT, category TEXT, amount REAL);
       INSERT INTO sf_daily_sales VALUES ('2026-04-01','Cloud',100); INSERT INTO sf_daily_sales VALUES ('2026-04-01','Cloud',50); INSERT INTO sf_daily_sales VALUES ('2026-04-01','BI',75);`,
      `DROP TABLE IF EXISTS sf_daily_sales; CREATE TABLE sf_daily_sales (sale_date TEXT, category TEXT, amount REAL);
       INSERT INTO sf_daily_sales VALUES ('2026-04-02','B',10); INSERT INTO sf_daily_sales VALUES ('2026-04-01','A',20);`,
      `DROP TABLE IF EXISTS sf_daily_sales; CREATE TABLE sf_daily_sales (sale_date TEXT, category TEXT, amount REAL);
       INSERT INTO sf_daily_sales VALUES ('2026-04-05','Solo',0);`,
    ],
    hints: ['Include all non-aggregated SELECT columns in GROUP BY.'],
    editorial: 'A classic dbt mart summary grain: (sale_date, category).',
  },
  {
    id: 'DE-SF05',
    title: 'Filter and Uppercase Artifacts',
    company: 'AMD',
    difficulty: 'Easy',
    topic: 'String Functions',
    displayNote: 'dbt ref: {{ ref("stg_artifacts") }} mapped locally to sf_artifacts.',
    prompt: 'Return artifact_id and UPPER(artifact_name) AS artifact_name for artifacts where status = \'active\', ordered by artifact_id.',
    tables: ['sf_artifacts'],
    datasets: [{ name: 'sf_artifacts', description: 'Build artifacts', columns: [{ name: 'artifact_id', type: 'INTEGER', role: 'PK' }, { name: 'artifact_name', type: 'TEXT', role: 'Input' }, { name: 'status', type: 'TEXT', role: 'Input' }], sampleRows: [[1, 'driver_v1', 'active'], [2, 'legacy_bin', 'deprecated']] }],
    solution: `SELECT artifact_id, UPPER(artifact_name) AS artifact_name FROM sf_artifacts WHERE status = 'active' ORDER BY artifact_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_artifacts; CREATE TABLE sf_artifacts (artifact_id INTEGER, artifact_name TEXT, status TEXT);
       INSERT INTO sf_artifacts VALUES (1,'driver_v1','active'); INSERT INTO sf_artifacts VALUES (2,'legacy_bin','deprecated');`,
      `DROP TABLE IF EXISTS sf_artifacts; CREATE TABLE sf_artifacts (artifact_id INTEGER, artifact_name TEXT, status TEXT);
       INSERT INTO sf_artifacts VALUES (5,'b','active'); INSERT INTO sf_artifacts VALUES (2,'a','active');`,
      `DROP TABLE IF EXISTS sf_artifacts; CREATE TABLE sf_artifacts (artifact_id INTEGER, artifact_name TEXT, status TEXT);
       INSERT INTO sf_artifacts VALUES (1,'old','deprecated');`,
    ],
    hints: ['Use UPPER() after filtering status = \'active\'.'],
    editorial: 'Keep string casing normalization in staging models so downstream joins stay consistent.',
  },
  {
    id: 'DE-SF06',
    title: 'Merge Customer Records from Two Sources',
    company: 'Lyft',
    difficulty: 'Medium',
    topic: 'Set Operations',
    displayNote: 'dbt ref: {{ ref("crm_a") }} & {{ ref("crm_b") }} mapped locally to sf_crm_a / sf_crm_b.',
    prompt: 'Merge customer_id and email from sf_crm_a and sf_crm_b removing exact duplicates (UNION), ordered by customer_id, email.',
    tables: ['sf_crm_a', 'sf_crm_b'],
    datasets: [
      { name: 'sf_crm_a', description: 'Source A', columns: [{ name: 'customer_id', type: 'INTEGER', role: 'Key' }, { name: 'email', type: 'TEXT', role: 'Input' }], sampleRows: [[1, 'a@lyft.com'], [2, 'b@lyft.com']] },
      { name: 'sf_crm_b', description: 'Source B', columns: [{ name: 'customer_id', type: 'INTEGER', role: 'Key' }, { name: 'email', type: 'TEXT', role: 'Input' }], sampleRows: [[2, 'b@lyft.com'], [3, 'c@lyft.com']] },
    ],
    solution: `SELECT customer_id, email FROM sf_crm_a UNION SELECT customer_id, email FROM sf_crm_b ORDER BY customer_id, email;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_crm_a; DROP TABLE IF EXISTS sf_crm_b; CREATE TABLE sf_crm_a (customer_id INTEGER, email TEXT); CREATE TABLE sf_crm_b (customer_id INTEGER, email TEXT);
       INSERT INTO sf_crm_a VALUES (1,'a@lyft.com'); INSERT INTO sf_crm_a VALUES (2,'b@lyft.com'); INSERT INTO sf_crm_b VALUES (2,'b@lyft.com'); INSERT INTO sf_crm_b VALUES (3,'c@lyft.com');`,
      `DROP TABLE IF EXISTS sf_crm_a; DROP TABLE IF EXISTS sf_crm_b; CREATE TABLE sf_crm_a (customer_id INTEGER, email TEXT); CREATE TABLE sf_crm_b (customer_id INTEGER, email TEXT);
       INSERT INTO sf_crm_a VALUES (1,'x@y.com'); INSERT INTO sf_crm_b VALUES (1,'x@y.com');`,
      `DROP TABLE IF EXISTS sf_crm_a; DROP TABLE IF EXISTS sf_crm_b; CREATE TABLE sf_crm_a (customer_id INTEGER, email TEXT); CREATE TABLE sf_crm_b (customer_id INTEGER, email TEXT);
       INSERT INTO sf_crm_a VALUES (1,'solo@lyft.com');`,
    ],
    hints: ['UNION deduplicates exact rows across both sources.'],
    editorial: 'For conflicting attributes across sources, prefer UNION ALL + ROW_NUMBER() with source priority.',
  },
  {
    id: 'DE-SF07',
    title: 'Filter Funded Startups',
    company: 'Salesforce',
    difficulty: 'Easy',
    topic: 'Filtering',
    displayNote: 'dbt ref: {{ ref("stg_startups") }} mapped locally to sf_startups.',
    prompt: 'Select startup_name and funding_usd for startups with funding_usd >= 10000000 and status = \'active\', ordered by funding_usd desc.',
    tables: ['sf_startups'],
    datasets: [{ name: 'sf_startups', description: 'Startup directory', columns: [{ name: 'startup_name', type: 'TEXT', role: 'Input' }, { name: 'funding_usd', type: 'REAL', role: 'Metric' }, { name: 'status', type: 'TEXT', role: 'Input' }], sampleRows: [['Nova', 25000000, 'active'], ['SeedCo', 500000, 'active'], ['OldCo', 50000000, 'closed']] }],
    solution: `SELECT startup_name, funding_usd FROM sf_startups WHERE funding_usd >= 10000000 AND status = 'active' ORDER BY funding_usd DESC;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_startups; CREATE TABLE sf_startups (startup_name TEXT, funding_usd REAL, status TEXT);
       INSERT INTO sf_startups VALUES ('Nova',25000000,'active'); INSERT INTO sf_startups VALUES ('SeedCo',500000,'active'); INSERT INTO sf_startups VALUES ('OldCo',50000000,'closed');`,
      `DROP TABLE IF EXISTS sf_startups; CREATE TABLE sf_startups (startup_name TEXT, funding_usd REAL, status TEXT);
       INSERT INTO sf_startups VALUES ('A',10000000,'active'); INSERT INTO sf_startups VALUES ('B',15000000,'active');`,
      `DROP TABLE IF EXISTS sf_startups; CREATE TABLE sf_startups (startup_name TEXT, funding_usd REAL, status TEXT);
       INSERT INTO sf_startups VALUES ('C',9999999,'active');`,
    ],
    hints: ['Check both funding threshold (>= 10M) and active status.'],
    editorial: 'Combining numeric and categorical predicates allows Snowflake micro-partition pruning.',
  },
  {
    id: 'DE-SF08',
    title: 'Combine Customer Orders and Products',
    company: 'Twilio',
    difficulty: 'Easy',
    topic: 'Joins',
    displayNote: 'dbt ref: {{ ref("fct_orders") }} & {{ ref("dim_products") }} mapped locally to sf_orders / sf_products.',
    prompt: 'Join sf_orders and sf_products to return order_id, product_name, and line_total (qty * unit_price), ordered by order_id.',
    tables: ['sf_orders', 'sf_products'],
    datasets: [
      { name: 'sf_orders', description: 'Orders', columns: [{ name: 'order_id', type: 'INTEGER', role: 'PK' }, { name: 'product_id', type: 'INTEGER', role: 'FK' }, { name: 'qty', type: 'INTEGER', role: 'Metric' }], sampleRows: [[1, 10, 3], [2, 20, 2]] },
      { name: 'sf_products', description: 'Products', columns: [{ name: 'product_id', type: 'INTEGER', role: 'PK' }, { name: 'product_name', type: 'TEXT', role: 'Input' }, { name: 'unit_price', type: 'REAL', role: 'Metric' }], sampleRows: [[10, 'SMS Pack', 15.0], [20, 'Voice API', 40.0]] },
    ],
    solution: `SELECT o.order_id, p.product_name, ROUND(o.qty * p.unit_price, 2) AS line_total FROM sf_orders o INNER JOIN sf_products p ON o.product_id = p.product_id ORDER BY o.order_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_orders; DROP TABLE IF EXISTS sf_products; CREATE TABLE sf_orders (order_id INTEGER, product_id INTEGER, qty INTEGER); CREATE TABLE sf_products (product_id INTEGER, product_name TEXT, unit_price REAL);
       INSERT INTO sf_orders VALUES (1,10,3); INSERT INTO sf_orders VALUES (2,20,2); INSERT INTO sf_products VALUES (10,'SMS Pack',15.0); INSERT INTO sf_products VALUES (20,'Voice API',40.0);`,
      `DROP TABLE IF EXISTS sf_orders; DROP TABLE IF EXISTS sf_products; CREATE TABLE sf_orders (order_id INTEGER, product_id INTEGER, qty INTEGER); CREATE TABLE sf_products (product_id INTEGER, product_name TEXT, unit_price REAL);
       INSERT INTO sf_orders VALUES (5,10,10); INSERT INTO sf_products VALUES (10,'Email',2.5);`,
      `DROP TABLE IF EXISTS sf_orders; DROP TABLE IF EXISTS sf_products; CREATE TABLE sf_orders (order_id INTEGER, product_id INTEGER, qty INTEGER); CREATE TABLE sf_products (product_id INTEGER, product_name TEXT, unit_price REAL);
       INSERT INTO sf_orders VALUES (1,99,1); INSERT INTO sf_products VALUES (10,'SMS',5);`,
    ],
    hints: ['Multiply qty * unit_price after joining on product_id.'],
    editorial: 'Standard fact-to-dimension enrichment pattern used in dbt intermediate models.',
  },
  {
    id: 'DE-SF09',
    title: 'Anonymize User PII Data for a Social Media Platform',
    company: 'Atlassian',
    difficulty: 'Medium',
    topic: 'PII Masking',
    displayNote: 'dbt ref: {{ ref("stg_users") }} mapped locally to sf_pii_users. Uses portable SUBSTR masking instead of Snowflake SHA2.',
    prompt: 'Return user_id and masked_email preserving the first character, "***", and everything from "@" onward (e.g., "a***@co.com"). Order by user_id.',
    tables: ['sf_pii_users'],
    datasets: [{ name: 'sf_pii_users', description: 'Users with PII', columns: [{ name: 'user_id', type: 'INTEGER', role: 'PK' }, { name: 'email', type: 'TEXT', role: 'Input' }], sampleRows: [[1, 'alice@atlassian.com'], [2, 'bob@example.org']] }],
    solution: `SELECT user_id, SUBSTR(email, 1, 1) || '***' || SUBSTR(email, INSTR(email, '@')) AS masked_email FROM sf_pii_users ORDER BY user_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_pii_users; CREATE TABLE sf_pii_users (user_id INTEGER, email TEXT);
       INSERT INTO sf_pii_users VALUES (1,'alice@atlassian.com'); INSERT INTO sf_pii_users VALUES (2,'bob@example.org');`,
      `DROP TABLE IF EXISTS sf_pii_users; CREATE TABLE sf_pii_users (user_id INTEGER, email TEXT);
       INSERT INTO sf_pii_users VALUES (1,'z@x.io');`,
      `DROP TABLE IF EXISTS sf_pii_users; CREATE TABLE sf_pii_users (user_id INTEGER, email TEXT);
       INSERT INTO sf_pii_users VALUES (9,'dev.user@company.net');`,
    ],
    hints: ['Combine SUBSTR(email, 1, 1), \'***\', and SUBSTR(email, INSTR(email, \'@\')).'],
    editorial: 'In Snowflake production, combine dynamic masking policies with SHA2/salt hashing for non-reversible joins.',
  },
  {
    id: 'DE-SF10',
    title: 'Product Sales and Inventory Data',
    company: 'PayPal',
    difficulty: 'Medium',
    topic: 'Joins & Metrics',
    displayNote: 'dbt ref: {{ ref("dim_inventory") }} & {{ ref("fct_sales") }} mapped locally to sf_inventory / sf_prod_sales.',
    prompt: 'Return product_id, stock_qty, sold_qty (0 if none), and remaining_qty (stock_qty - sold_qty), ordered by product_id.',
    tables: ['sf_inventory', 'sf_prod_sales'],
    datasets: [
      { name: 'sf_inventory', description: 'Inventory', columns: [{ name: 'product_id', type: 'INTEGER', role: 'PK' }, { name: 'stock_qty', type: 'INTEGER', role: 'Metric' }], sampleRows: [[1, 100], [2, 50]] },
      { name: 'sf_prod_sales', description: 'Sales', columns: [{ name: 'product_id', type: 'INTEGER', role: 'FK' }, { name: 'qty', type: 'INTEGER', role: 'Metric' }], sampleRows: [[1, 20], [1, 15]] },
    ],
    solution: `WITH sold AS (SELECT product_id, SUM(qty) AS sold_qty FROM sf_prod_sales GROUP BY product_id) SELECT i.product_id, i.stock_qty, COALESCE(s.sold_qty, 0) AS sold_qty, i.stock_qty - COALESCE(s.sold_qty, 0) AS remaining_qty FROM sf_inventory i LEFT JOIN sold s ON i.product_id = s.product_id ORDER BY i.product_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_inventory; DROP TABLE IF EXISTS sf_prod_sales; CREATE TABLE sf_inventory (product_id INTEGER, stock_qty INTEGER); CREATE TABLE sf_prod_sales (product_id INTEGER, qty INTEGER);
       INSERT INTO sf_inventory VALUES (1,100); INSERT INTO sf_inventory VALUES (2,50); INSERT INTO sf_prod_sales VALUES (1,20); INSERT INTO sf_prod_sales VALUES (1,15);`,
      `DROP TABLE IF EXISTS sf_inventory; DROP TABLE IF EXISTS sf_prod_sales; CREATE TABLE sf_inventory (product_id INTEGER, stock_qty INTEGER); CREATE TABLE sf_prod_sales (product_id INTEGER, qty INTEGER);
       INSERT INTO sf_inventory VALUES (1,10); INSERT INTO sf_prod_sales VALUES (1,10);`,
      `DROP TABLE IF EXISTS sf_inventory; DROP TABLE IF EXISTS sf_prod_sales; CREATE TABLE sf_inventory (product_id INTEGER, stock_qty INTEGER); CREATE TABLE sf_prod_sales (product_id INTEGER, qty INTEGER);
       INSERT INTO sf_inventory VALUES (7,25);`,
    ],
    hints: ['Pre-aggregate sf_prod_sales before LEFT JOINing so inventory rows never fan out.'],
    editorial: 'Pre-aggregation prevents the classic SQL fan-out bug where stock_qty gets multiplied by sale rows.',
  },
  {
    id: 'DE-SF11',
    title: 'Products and Duplicates',
    company: 'JPMorgan',
    difficulty: 'Easy',
    topic: 'Data Quality',
    displayNote: 'dbt ref: {{ ref("stg_products") }} mapped locally to sf_dup_products.',
    prompt: 'Find sku values appearing more than once in sf_dup_products along with their duplicate count dup_count, ordered by sku.',
    tables: ['sf_dup_products'],
    datasets: [{ name: 'sf_dup_products', description: 'Raw SKU feed', columns: [{ name: 'sku', type: 'TEXT', role: 'Key' }], sampleRows: [['A1'], ['A1'], ['B2'], ['C3'], ['C3'], ['C3']] }],
    solution: `SELECT sku, COUNT(*) AS dup_count FROM sf_dup_products GROUP BY sku HAVING COUNT(*) > 1 ORDER BY sku;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_dup_products; CREATE TABLE sf_dup_products (sku TEXT);
       INSERT INTO sf_dup_products VALUES ('A1'); INSERT INTO sf_dup_products VALUES ('A1'); INSERT INTO sf_dup_products VALUES ('B2'); INSERT INTO sf_dup_products VALUES ('C3'); INSERT INTO sf_dup_products VALUES ('C3'); INSERT INTO sf_dup_products VALUES ('C3');`,
      `DROP TABLE IF EXISTS sf_dup_products; CREATE TABLE sf_dup_products (sku TEXT);
       INSERT INTO sf_dup_products VALUES ('X'); INSERT INTO sf_dup_products VALUES ('X');`,
      `DROP TABLE IF EXISTS sf_dup_products; CREATE TABLE sf_dup_products (sku TEXT);
       INSERT INTO sf_dup_products VALUES ('U1'); INSERT INTO sf_dup_products VALUES ('U2');`,
    ],
    hints: ['Use GROUP BY sku HAVING COUNT(*) > 1.'],
    editorial: 'Exact duplicate detection is a standard dbt singular uniqueness test.',
  },
  {
    id: 'DE-SF12',
    title: 'Mortgage Rate Calculator',
    company: 'WellsFargo',
    difficulty: 'Medium',
    topic: 'Math Expressions',
    displayNote: 'dbt ref: {{ ref("stg_loans") }} mapped locally to sf_loans.',
    prompt: 'Compute estimated first-month interest payment = ROUND(principal * (annual_rate_pct / 100.0) / 12.0, 2) as monthly_interest, ordered by loan_id.',
    tables: ['sf_loans'],
    datasets: [{ name: 'sf_loans', description: 'Mortgages', columns: [{ name: 'loan_id', type: 'INTEGER', role: 'PK' }, { name: 'principal', type: 'REAL', role: 'Metric' }, { name: 'annual_rate_pct', type: 'REAL', role: 'Metric' }], sampleRows: [[1, 360000, 6.0], [2, 240000, 5.5]] }],
    solution: `SELECT loan_id, ROUND(principal * (annual_rate_pct / 100.0) / 12.0, 2) AS monthly_interest FROM sf_loans ORDER BY loan_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_loans; CREATE TABLE sf_loans (loan_id INTEGER, principal REAL, annual_rate_pct REAL);
       INSERT INTO sf_loans VALUES (1,360000,6.0); INSERT INTO sf_loans VALUES (2,240000,5.5);`,
      `DROP TABLE IF EXISTS sf_loans; CREATE TABLE sf_loans (loan_id INTEGER, principal REAL, annual_rate_pct REAL);
       INSERT INTO sf_loans VALUES (1,120000,4.5);`,
      `DROP TABLE IF EXISTS sf_loans; CREATE TABLE sf_loans (loan_id INTEGER, principal REAL, annual_rate_pct REAL);
       INSERT INTO sf_loans VALUES (1,100000,0.0);`,
    ],
    hints: ['Divide by 100.0 and 12.0 to avoid integer division truncation.'],
    editorial: 'Always use decimal literals in financial calculations across warehouses.',
  },
  {
    id: 'DE-SF13',
    title: 'Weekend Order Detection',
    company: 'IBM',
    difficulty: 'Medium',
    topic: 'Date Functions',
    displayNote: 'Snowflake DAYOFWEEK/TRY_TO_DATE adapted locally to SQLite strftime(\'%w\', order_date) where 0=Sunday, 6=Saturday. dbt ref: {{ ref("stg_orders") }}.',
    prompt: 'Select order_id and order_date for orders placed on Saturday or Sunday, ordered by order_id.',
    tables: ['sf_wk_orders'],
    datasets: [{ name: 'sf_wk_orders', description: 'Orders', columns: [{ name: 'order_id', type: 'INTEGER', role: 'PK' }, { name: 'order_date', type: 'TEXT', role: 'Timestamp' }], sampleRows: [[1, '2026-04-03'], [2, '2026-04-04'], [3, '2026-04-05'], [4, '2026-04-06']] }],
    solution: `SELECT order_id, order_date FROM sf_wk_orders WHERE strftime('%w', order_date) IN ('0', '6') ORDER BY order_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_wk_orders; CREATE TABLE sf_wk_orders (order_id INTEGER, order_date TEXT);
       INSERT INTO sf_wk_orders VALUES (1,'2026-04-03'); INSERT INTO sf_wk_orders VALUES (2,'2026-04-04'); INSERT INTO sf_wk_orders VALUES (3,'2026-04-05'); INSERT INTO sf_wk_orders VALUES (4,'2026-04-06');`,
      `DROP TABLE IF EXISTS sf_wk_orders; CREATE TABLE sf_wk_orders (order_id INTEGER, order_date TEXT);
       INSERT INTO sf_wk_orders VALUES (10,'2026-04-11'); INSERT INTO sf_wk_orders VALUES (11,'2026-04-12');`,
      `DROP TABLE IF EXISTS sf_wk_orders; CREATE TABLE sf_wk_orders (order_id INTEGER, order_date TEXT);
       INSERT INTO sf_wk_orders VALUES (1,'2026-04-06');`,
    ],
    hints: ['In Snowflake use DAYOFWEEK(TRY_TO_DATE(order_date)) IN (0, 6); locally use strftime(\'%w\', order_date) IN (\'0\', \'6\').'],
    editorial: 'Watch weekday indexing: SQLite %w and Snowflake DAYOFWEEK default to 0=Sunday, 6=Saturday.',
  },
  {
    id: 'DE-SF14',
    title: 'Flooring Company Data',
    company: 'Databricks',
    difficulty: 'Medium',
    topic: 'Aggregations',
    displayNote: 'dbt ref: {{ ref("fct_floor_quotes") }} mapped locally to sf_flooring.',
    prompt: 'Calculate total area_sqft (length_ft * width_ft) and total material_cost (ROUND(length_ft * width_ft * cost_per_sqft, 2)) per project_id, ordered by project_id.',
    tables: ['sf_flooring'],
    datasets: [{ name: 'sf_flooring', description: 'Flooring rooms', columns: [{ name: 'project_id', type: 'INTEGER', role: 'Key' }, { name: 'length_ft', type: 'REAL', role: 'Metric' }, { name: 'width_ft', type: 'REAL', role: 'Metric' }, { name: 'cost_per_sqft', type: 'REAL', role: 'Metric' }], sampleRows: [[1, 10, 12, 5], [1, 8, 10, 4], [2, 15, 20, 6]] }],
    solution: `SELECT project_id, ROUND(SUM(length_ft * width_ft), 2) AS total_sqft, ROUND(SUM(length_ft * width_ft * cost_per_sqft), 2) AS total_cost FROM sf_flooring GROUP BY project_id ORDER BY project_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_flooring; CREATE TABLE sf_flooring (project_id INTEGER, length_ft REAL, width_ft REAL, cost_per_sqft REAL);
       INSERT INTO sf_flooring VALUES (1,10,12,5); INSERT INTO sf_flooring VALUES (1,8,10,4); INSERT INTO sf_flooring VALUES (2,15,20,6);`,
      `DROP TABLE IF EXISTS sf_flooring; CREATE TABLE sf_flooring (project_id INTEGER, length_ft REAL, width_ft REAL, cost_per_sqft REAL);
       INSERT INTO sf_flooring VALUES (3,10,10,3.5);`,
      `DROP TABLE IF EXISTS sf_flooring; CREATE TABLE sf_flooring (project_id INTEGER, length_ft REAL, width_ft REAL, cost_per_sqft REAL);
       INSERT INTO sf_flooring VALUES (9,0,10,5);`,
    ],
    hints: ['Compute area and cost inside SUM() before rounding.'],
    editorial: 'Rounding only the final aggregated value prevents cumulative rounding drift.',
  },
  {
    id: 'DE-SF15',
    title: 'Assign Row Numbers to Authors per Paper',
    company: 'Cloudflare',
    difficulty: 'Easy',
    topic: 'Window Functions',
    displayNote: 'dbt ref: {{ ref("paper_authors") }} mapped locally to sf_authors.',
    prompt: 'Assign author_order using ROW_NUMBER() partitioned by paper_id ordered by author_name ASC. Order output by paper_id, author_order.',
    tables: ['sf_authors'],
    datasets: [{ name: 'sf_authors', description: 'Paper authors', columns: [{ name: 'paper_id', type: 'INTEGER', role: 'Key' }, { name: 'author_name', type: 'TEXT', role: 'Input' }], sampleRows: [[1, 'Zoe'], [1, 'Ada'], [2, 'Bob']] }],
    solution: `SELECT paper_id, author_name, ROW_NUMBER() OVER (PARTITION BY paper_id ORDER BY author_name ASC) AS author_order FROM sf_authors ORDER BY paper_id, author_order;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_authors; CREATE TABLE sf_authors (paper_id INTEGER, author_name TEXT);
       INSERT INTO sf_authors VALUES (1,'Zoe'); INSERT INTO sf_authors VALUES (1,'Ada'); INSERT INTO sf_authors VALUES (2,'Bob');`,
      `DROP TABLE IF EXISTS sf_authors; CREATE TABLE sf_authors (paper_id INTEGER, author_name TEXT);
       INSERT INTO sf_authors VALUES (5,'C'); INSERT INTO sf_authors VALUES (5,'A'); INSERT INTO sf_authors VALUES (5,'B');`,
      `DROP TABLE IF EXISTS sf_authors; CREATE TABLE sf_authors (paper_id INTEGER, author_name TEXT);
       INSERT INTO sf_authors VALUES (1,'Solo');`,
    ],
    hints: ['Use ROW_NUMBER() OVER (PARTITION BY paper_id ORDER BY author_name ASC).'],
    editorial: 'Partitioning resets author numbering cleanly per paper.',
  },
  {
    id: 'DE-SF16',
    title: 'Amusement Park Rating Anomalies',
    company: 'GitHub',
    difficulty: 'Medium',
    topic: 'Data Quality',
    displayNote: 'dbt ref: {{ ref("park_ratings") }} mapped locally to sf_ratings.',
    prompt: 'Flag ride_id rows whose rating is outside the valid [1.0, 5.0] range or NULL. Order by ride_id.',
    tables: ['sf_ratings'],
    datasets: [{ name: 'sf_ratings', description: 'Ride ratings', columns: [{ name: 'ride_id', type: 'INTEGER', role: 'PK' }, { name: 'rating', type: 'REAL', role: 'Metric', nullable: true }], sampleRows: [[1, 4.5], [2, 6.2], [3, -1.0], [4, null]] }],
    solution: `SELECT ride_id, rating FROM sf_ratings WHERE rating IS NULL OR rating < 1.0 OR rating > 5.0 ORDER BY ride_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_ratings; CREATE TABLE sf_ratings (ride_id INTEGER, rating REAL);
       INSERT INTO sf_ratings VALUES (1,4.5); INSERT INTO sf_ratings VALUES (2,6.2); INSERT INTO sf_ratings VALUES (3,-1.0); INSERT INTO sf_ratings VALUES (4,NULL);`,
      `DROP TABLE IF EXISTS sf_ratings; CREATE TABLE sf_ratings (ride_id INTEGER, rating REAL);
       INSERT INTO sf_ratings VALUES (1,1.0); INSERT INTO sf_ratings VALUES (2,5.0); INSERT INTO sf_ratings VALUES (3,0.9);`,
      `DROP TABLE IF EXISTS sf_ratings; CREATE TABLE sf_ratings (ride_id INTEGER, rating REAL);
       INSERT INTO sf_ratings VALUES (1,3.5);`,
    ],
    hints: ['Include rating IS NULL explicitly alongside < 1.0 OR > 5.0.'],
    editorial: 'Range anomaly checks form the backbone of dbt_expectations / Great Expectations suites.',
  },
  {
    id: 'DE-SF17',
    title: 'Usage and Accuracy per Model Type',
    company: 'VMware',
    difficulty: 'Medium',
    topic: 'Aggregations',
    displayNote: 'dbt ref: {{ ref("ml_predictions") }} mapped locally to sf_model_runs.',
    prompt: 'Compute total_runs and accuracy_pct (correct predictions / total * 100, rounded 2 decimals) per model_type, ordered by model_type.',
    tables: ['sf_model_runs'],
    datasets: [{ name: 'sf_model_runs', description: 'Model inference logs', columns: [{ name: 'model_type', type: 'TEXT', role: 'Key' }, { name: 'is_correct', type: 'INTEGER', role: 'Metric' }], sampleRows: [['xgb', 1], ['xgb', 0], ['xgb', 1], ['rf', 1]] }],
    solution: `SELECT model_type, COUNT(*) AS total_runs, ROUND(SUM(is_correct) * 100.0 / COUNT(*), 2) AS accuracy_pct FROM sf_model_runs GROUP BY model_type ORDER BY model_type;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_model_runs; CREATE TABLE sf_model_runs (model_type TEXT, is_correct INTEGER);
       INSERT INTO sf_model_runs VALUES ('xgb',1); INSERT INTO sf_model_runs VALUES ('xgb',0); INSERT INTO sf_model_runs VALUES ('xgb',1); INSERT INTO sf_model_runs VALUES ('rf',1);`,
      `DROP TABLE IF EXISTS sf_model_runs; CREATE TABLE sf_model_runs (model_type TEXT, is_correct INTEGER);
       INSERT INTO sf_model_runs VALUES ('cnn',0); INSERT INTO sf_model_runs VALUES ('cnn',0);`,
      `DROP TABLE IF EXISTS sf_model_runs; CREATE TABLE sf_model_runs (model_type TEXT, is_correct INTEGER);
       INSERT INTO sf_model_runs VALUES ('llm',1);`,
    ],
    hints: ['Multiply SUM(is_correct) by 100.0 before dividing by COUNT(*).'],
    editorial: 'Boolean/0-1 flags aggregate cleanly in a single scan without subqueries.',
  },
  {
    id: 'DE-SF18',
    title: 'Find the Last Climber per Mountain',
    company: 'Bloomberg',
    difficulty: 'Medium',
    topic: 'Window Functions',
    displayNote: 'dbt ref: {{ ref("climb_logs") }} mapped locally to sf_climbs.',
    prompt: 'Return mountain, climber, and climb_date of the most recent climber per mountain (tie-break by climber ASC), ordered by mountain.',
    tables: ['sf_climbs'],
    datasets: [{ name: 'sf_climbs', description: 'Expedition logs', columns: [{ name: 'mountain', type: 'TEXT', role: 'Key' }, { name: 'climber', type: 'TEXT', role: 'Input' }, { name: 'climb_date', type: 'TEXT', role: 'Timestamp' }], sampleRows: [['K2', 'Ada', '2026-01-01'], ['K2', 'Ben', '2026-03-01'], ['Everest', 'Cara', '2026-02-01']] }],
    solution: `WITH r AS (SELECT mountain, climber, climb_date, ROW_NUMBER() OVER (PARTITION BY mountain ORDER BY climb_date DESC, climber ASC) AS rn FROM sf_climbs) SELECT mountain, climber, climb_date FROM r WHERE rn = 1 ORDER BY mountain;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_climbs; CREATE TABLE sf_climbs (mountain TEXT, climber TEXT, climb_date TEXT);
       INSERT INTO sf_climbs VALUES ('K2','Ada','2026-01-01'); INSERT INTO sf_climbs VALUES ('K2','Ben','2026-03-01'); INSERT INTO sf_climbs VALUES ('Everest','Cara','2026-02-01');`,
      `DROP TABLE IF EXISTS sf_climbs; CREATE TABLE sf_climbs (mountain TEXT, climber TEXT, climb_date TEXT);
       INSERT INTO sf_climbs VALUES ('Rainier','Zoe','2026-05-01'); INSERT INTO sf_climbs VALUES ('Rainier','Amy','2026-05-01');`,
      `DROP TABLE IF EXISTS sf_climbs; CREATE TABLE sf_climbs (mountain TEXT, climber TEXT, climb_date TEXT);
       INSERT INTO sf_climbs VALUES ('Fuji','Ken','2026-04-01');`,
    ],
    hints: ['Use ROW_NUMBER() partitioned by mountain, ordered by climb_date DESC, climber ASC.'],
    editorial: 'In Snowflake you can also shorten this to QUALIFY ROW_NUMBER() OVER (...) = 1.',
  },
  {
    id: 'DE-SF19',
    title: 'Rank Top Products by Revenue per Category',
    company: 'Coinbase',
    difficulty: 'Hard',
    topic: 'Window Functions',
    displayNote: 'dbt ref: {{ ref("fct_product_rev") }} mapped locally to sf_cat_rev.',
    prompt: 'Return the top 2 products per category by total revenue (using DENSE_RANK()), ordered by category, revenue desc, product_id.',
    tables: ['sf_cat_rev'],
    datasets: [{ name: 'sf_cat_rev', description: 'Category sales', columns: [{ name: 'category', type: 'TEXT', role: 'Key' }, { name: 'product_id', type: 'TEXT', role: 'Key' }, { name: 'revenue', type: 'REAL', role: 'Metric' }], sampleRows: [['Spot', 'BTC', 900], ['Spot', 'ETH', 600], ['Spot', 'SOL', 300]] }],
    solution: `WITH agg AS (SELECT category, product_id, SUM(revenue) AS revenue FROM sf_cat_rev GROUP BY category, product_id), ranked AS (SELECT category, product_id, revenue, DENSE_RANK() OVER (PARTITION BY category ORDER BY revenue DESC) AS rnk FROM agg) SELECT category, product_id, revenue FROM ranked WHERE rnk <= 2 ORDER BY category, revenue DESC, product_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_cat_rev; CREATE TABLE sf_cat_rev (category TEXT, product_id TEXT, revenue REAL);
       INSERT INTO sf_cat_rev VALUES ('Spot','BTC',900); INSERT INTO sf_cat_rev VALUES ('Spot','ETH',600); INSERT INTO sf_cat_rev VALUES ('Spot','SOL',300);`,
      `DROP TABLE IF EXISTS sf_cat_rev; CREATE TABLE sf_cat_rev (category TEXT, product_id TEXT, revenue REAL);
       INSERT INTO sf_cat_rev VALUES ('Fees','A',100); INSERT INTO sf_cat_rev VALUES ('Fees','A',50); INSERT INTO sf_cat_rev VALUES ('Fees','B',150); INSERT INTO sf_cat_rev VALUES ('Fees','C',20);`,
      `DROP TABLE IF EXISTS sf_cat_rev; CREATE TABLE sf_cat_rev (category TEXT, product_id TEXT, revenue REAL);
       INSERT INTO sf_cat_rev VALUES ('Staking','ETH',400);`,
    ],
    hints: ['Aggregate to (category, product_id) first, then apply DENSE_RANK().'],
    editorial: 'Pre-aggregating before ranking prevents duplicate rows for multi-sale products.',
  },
  {
    id: 'DE-SF20',
    title: 'Highest SEO Score Pages per Domain',
    company: 'Cisco',
    difficulty: 'Medium',
    topic: 'Window Functions',
    displayNote: 'dbt ref: {{ ref("seo_pages") }} mapped locally to sf_seo.',
    prompt: 'Return domain, page_url, and seo_score for the highest-scoring page(s) per domain (keep ties using DENSE_RANK() = 1). Order by domain, page_url.',
    tables: ['sf_seo'],
    datasets: [{ name: 'sf_seo', description: 'Page SEO scores', columns: [{ name: 'domain', type: 'TEXT', role: 'Key' }, { name: 'page_url', type: 'TEXT', role: 'Input' }, { name: 'seo_score', type: 'INTEGER', role: 'Metric' }], sampleRows: [['a.com', '/home', 95], ['a.com', '/docs', 80], ['b.com', '/api', 90]] }],
    solution: `WITH r AS (SELECT domain, page_url, seo_score, DENSE_RANK() OVER (PARTITION BY domain ORDER BY seo_score DESC) AS rnk FROM sf_seo) SELECT domain, page_url, seo_score FROM r WHERE rnk = 1 ORDER BY domain, page_url;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_seo; CREATE TABLE sf_seo (domain TEXT, page_url TEXT, seo_score INTEGER);
       INSERT INTO sf_seo VALUES ('a.com','/home',95); INSERT INTO sf_seo VALUES ('a.com','/docs',80); INSERT INTO sf_seo VALUES ('b.com','/api',90);`,
      `DROP TABLE IF EXISTS sf_seo; CREATE TABLE sf_seo (domain TEXT, page_url TEXT, seo_score INTEGER);
       INSERT INTO sf_seo VALUES ('x.com','/1',99); INSERT INTO sf_seo VALUES ('x.com','/2',99); INSERT INTO sf_seo VALUES ('x.com','/3',50);`,
      `DROP TABLE IF EXISTS sf_seo; CREATE TABLE sf_seo (domain TEXT, page_url TEXT, seo_score INTEGER);
       INSERT INTO sf_seo VALUES ('z.com','/',70);`,
    ],
    hints: ['Use DENSE_RANK() = 1 (not ROW_NUMBER()) so tied top pages are both kept.'],
    editorial: 'Choosing between ROW_NUMBER and RANK/DENSE_RANK depends directly on whether ties should be kept.',
  },
  {
    id: 'DE-SF21',
    title: 'Math Expressions',
    company: 'IBM',
    difficulty: 'Easy',
    topic: 'Math Expressions',
    displayNote: 'dbt ref: {{ ref("stg_metrics") }} mapped locally to sf_math.',
    prompt: 'Compute net_margin_pct = ROUND((revenue - cost) * 100.0 / NULLIF(revenue, 0), 2) per item_id, ordered by item_id.',
    tables: ['sf_math'],
    datasets: [{ name: 'sf_math', description: 'Unit economics', columns: [{ name: 'item_id', type: 'INTEGER', role: 'PK' }, { name: 'revenue', type: 'REAL', role: 'Metric' }, { name: 'cost', type: 'REAL', role: 'Metric' }], sampleRows: [[1, 200, 120], [2, 0, 50]] }],
    solution: `SELECT item_id, ROUND((revenue - cost) * 100.0 / NULLIF(revenue, 0), 2) AS net_margin_pct FROM sf_math ORDER BY item_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_math; CREATE TABLE sf_math (item_id INTEGER, revenue REAL, cost REAL);
       INSERT INTO sf_math VALUES (1,200,120); INSERT INTO sf_math VALUES (2,0,50);`,
      `DROP TABLE IF EXISTS sf_math; CREATE TABLE sf_math (item_id INTEGER, revenue REAL, cost REAL);
       INSERT INTO sf_math VALUES (1,100,25); INSERT INTO sf_math VALUES (2,50,75);`,
      `DROP TABLE IF EXISTS sf_math; CREATE TABLE sf_math (item_id INTEGER, revenue REAL, cost REAL);
       INSERT INTO sf_math VALUES (1,0,0);`,
    ],
    hints: ['NULLIF(revenue, 0) prevents division-by-zero errors and returns NULL safely.'],
    editorial: 'Always guard ratio denominators in BI SQL models with NULLIF(..., 0).',
  },
  {
    id: 'DE-SF22',
    title: 'Track Product Purchases',
    company: 'Microsoft',
    difficulty: 'Medium',
    topic: 'Window Functions',
    displayNote: 'dbt ref: {{ ref("fct_purchases") }} mapped locally to sf_purchases.',
    prompt: 'For each customer purchase, return customer_id, purchase_date, product_id, and prev_product_id via LAG() ordered by purchase_date, product_id.',
    tables: ['sf_purchases'],
    datasets: [{ name: 'sf_purchases', description: 'Purchase events', columns: [{ name: 'customer_id', type: 'INTEGER', role: 'Key' }, { name: 'purchase_date', type: 'TEXT', role: 'Timestamp' }, { name: 'product_id', type: 'TEXT', role: 'Input' }], sampleRows: [[1, '2026-01-01', 'P1'], [1, '2026-01-10', 'P2'], [2, '2026-01-05', 'P1']] }],
    solution: `SELECT customer_id, purchase_date, product_id, LAG(product_id) OVER (PARTITION BY customer_id ORDER BY purchase_date, product_id) AS prev_product_id FROM sf_purchases ORDER BY customer_id, purchase_date, product_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS sf_purchases; CREATE TABLE sf_purchases (customer_id INTEGER, purchase_date TEXT, product_id TEXT);
       INSERT INTO sf_purchases VALUES (1,'2026-01-01','P1'); INSERT INTO sf_purchases VALUES (1,'2026-01-10','P2'); INSERT INTO sf_purchases VALUES (2,'2026-01-05','P1');`,
      `DROP TABLE IF EXISTS sf_purchases; CREATE TABLE sf_purchases (customer_id INTEGER, purchase_date TEXT, product_id TEXT);
       INSERT INTO sf_purchases VALUES (5,'2026-02-01','A'); INSERT INTO sf_purchases VALUES (5,'2026-02-01','B');`,
      `DROP TABLE IF EXISTS sf_purchases; CREATE TABLE sf_purchases (customer_id INTEGER, purchase_date TEXT, product_id TEXT);
       INSERT INTO sf_purchases VALUES (9,'2026-03-01','ONLY');`,
    ],
    hints: ['Partition by customer_id and order by purchase_date, product_id.'],
    editorial: 'LAG() tracks product transition sequences cleanly for basket-affinity and upsell funnels.',
  },
];
