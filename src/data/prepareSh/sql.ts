import { FixtureColumn, Problem, ProblemDataset, ProblemTestCase } from '../types';

export interface PrepareSqlDef {
  id: string;
  title: string;
  company: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  topic: string;
  prompt: string;
  executionFlag?: 'Local / Hybrid';
  displayNote?: string;
  tables: string[];
  datasets: { name: string; description: string; columns: FixtureColumn[]; sampleRows: (string | number | boolean | null)[][] }[];
  solution: string;
  orderSensitive: boolean;
  setups: [string, string, string];
  hints: string[];
  editorial: string;
}

const mkCaseInputs = (sql: string): Record<string, (string | number | boolean | null)[][]> => {
  const out: Record<string, (string | number | boolean | null)[][]> = {};
  const re = /INSERT\s+INTO\s+(\w+)\s+VALUES\s*\(([^)]+)\)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sql)) !== null) {
    const tbl = m[1];
    const vals = m[2].split(',').map((raw) => {
      const t = raw.trim();
      if (/^NULL$/i.test(t)) return null;
      if ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"'))) {
        return t.slice(1, -1);
      }
      const n = Number(t);
      return Number.isFinite(n) ? n : t;
    });
    if (!out[tbl]) out[tbl] = [];
    out[tbl].push(vals);
  }
  return out;
};

export function materializePrepareSql(
  defs: PrepareSqlDef[],
  track: 'SQL' | 'Data Engineering',
  section: 'SQL' | 'Snowflake',
  snapshots: Record<string, { columns: string[]; rows: (string | number | boolean | null)[][] }[]>
): Problem[] {
  const labels: ['Happy Path', 'Scale/Tie', 'Edge Cases'] = ['Happy Path', 'Scale/Tie', 'Edge Cases'];
  return defs.map((d) => {
    const snaps = snapshots[d.id] ?? [
      { columns: ['result'], rows: [] },
      { columns: ['result'], rows: [] },
      { columns: ['result'], rows: [] },
    ];
    const datasets: ProblemDataset[] = d.datasets.map((ds) => ({
      name: ds.name,
      description: ds.description,
      columns: ds.columns,
      sampleRows: ds.sampleRows,
    }));
    const testCases: ProblemTestCase[] = d.setups.map((setup, idx) => ({
      id: `${d.id}-TC${idx + 1}`,
      label: labels[idx],
      description:
        idx === 0
          ? 'Representative multi-row dataset.'
          : idx === 1
          ? 'Ties, duplicates, or expanded records.'
          : 'NULLs, boundary, or empty-match edge case.',
      inputData: mkCaseInputs(setup),
      expectedColumns: snaps[idx]?.columns ?? ['result'],
      expectedRowsOrValue: snaps[idx]?.rows ?? [],
      orderSensitive: d.orderSensitive,
      sqlSetup: setup,
    }));
    return {
      id: d.id,
      track,
      title: d.title,
      difficulty: d.difficulty,
      topic: section === 'Snowflake' ? `Snowflake · ${d.topic}` : d.topic,
      companies: [d.company],
      sourceTag: 'Candidate-Reported',
      origin: 'prepare.sh',
      prepareSection: section,
      executionFlag: d.executionFlag,
      displayNote: d.displayNote,
      prompt: d.prompt,
      constraints: [
        d.orderSensitive ? 'Result ordering must match the specification.' : 'Row order does not affect grading.',
        'Float comparisons use 0.01 tolerance.',
        ...(d.executionFlag ? ['SQL step runs locally in DuckDB-WASM/sql.js; downstream Pandas/CSV/Parquet/Excel export step is verified locally as Hybrid.'] : []),
      ],
      examples: [
        {
          input: d.datasets.map((ds) => `${ds.name}(${ds.columns.map((c) => `${c.name}:${c.type}`).join(', ')})`).join(' · '),
          output: (snaps[0]?.columns ?? ['result']).join(' | '),
        },
      ],
      hints: d.hints,
      editorial: d.editorial,
      starterCode: `-- ${d.id}: ${d.title}\n-- Write your SQL query using table(s): ${d.tables.join(', ')}\nSELECT\n  -- add required columns\nFROM ${d.tables[0]};\n`,
      solutionCode: d.solution,
      sqlExpectedQuery: d.solution,
      sqlTables: d.tables,
      sqlOrderMatters: d.orderSensitive,
      datasets,
      testCases,
    };
  });
}

export const PREPARE_SQL_DEFS: PrepareSqlDef[] = [
  {
    id: 'SQL-P01',
    title: 'Average Order Value',
    company: 'Accenture',
    difficulty: 'Easy',
    topic: 'Aggregations',
    prompt: 'Calculate the average order value rounded to 2 decimal places across all completed orders in prep_orders.',
    tables: ['prep_orders'],
    datasets: [{ name: 'prep_orders', description: 'Customer orders', columns: [{ name: 'order_id', type: 'INTEGER', role: 'PK' }, { name: 'customer_id', type: 'INTEGER', role: 'FK' }, { name: 'status', type: 'TEXT', role: 'Input' }, { name: 'amount', type: 'REAL', role: 'Metric' }], sampleRows: [[1, 10, 'completed', 120.5], [2, 11, 'completed', 79.5], [3, 12, 'cancelled', 300.0]] }],
    solution: `SELECT ROUND(AVG(amount), 2) AS avg_order_value FROM prep_orders WHERE status = 'completed';`,
    orderSensitive: false,
    setups: [
      `DROP TABLE IF EXISTS prep_orders; CREATE TABLE prep_orders (order_id INTEGER, customer_id INTEGER, status TEXT, amount REAL);
       INSERT INTO prep_orders VALUES (1,10,'completed',120.5); INSERT INTO prep_orders VALUES (2,11,'completed',79.5); INSERT INTO prep_orders VALUES (3,12,'cancelled',300.0);`,
      `DROP TABLE IF EXISTS prep_orders; CREATE TABLE prep_orders (order_id INTEGER, customer_id INTEGER, status TEXT, amount REAL);
       INSERT INTO prep_orders VALUES (1,1,'completed',50.0); INSERT INTO prep_orders VALUES (2,2,'completed',100.0); INSERT INTO prep_orders VALUES (3,3,'completed',150.0);`,
      `DROP TABLE IF EXISTS prep_orders; CREATE TABLE prep_orders (order_id INTEGER, customer_id INTEGER, status TEXT, amount REAL);
       INSERT INTO prep_orders VALUES (1,1,'completed',0.0); INSERT INTO prep_orders VALUES (2,2,'completed',40.0); INSERT INTO prep_orders VALUES (3,3,'pending',900.0);`,
    ],
    hints: ['Filter status = \'completed\' before aggregating with AVG(amount).'],
    editorial: 'Filtering in WHERE ensures cancelled or pending orders never skew average order value.',
  },
  {
    id: 'SQL-P02',
    title: 'Join Employees and Departments',
    company: 'Adobe',
    difficulty: 'Easy',
    topic: 'Joins',
    prompt: 'Return emp_name and dept_name for every employee who belongs to a department, ordered by emp_name.',
    tables: ['p_employees', 'p_departments'],
    datasets: [
      { name: 'p_employees', description: 'Employees', columns: [{ name: 'emp_id', type: 'INTEGER', role: 'PK' }, { name: 'emp_name', type: 'TEXT', role: 'Input' }, { name: 'dept_id', type: 'INTEGER', role: 'FK' }], sampleRows: [[1, 'Alice', 10], [2, 'Bob', 20]] },
      { name: 'p_departments', description: 'Departments', columns: [{ name: 'dept_id', type: 'INTEGER', role: 'PK' }, { name: 'dept_name', type: 'TEXT', role: 'Input' }], sampleRows: [[10, 'Data'], [20, 'Platform']] },
    ],
    solution: `SELECT e.emp_name, d.dept_name FROM p_employees e INNER JOIN p_departments d ON e.dept_id = d.dept_id ORDER BY e.emp_name;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_employees; DROP TABLE IF EXISTS p_departments; CREATE TABLE p_employees (emp_id INTEGER, emp_name TEXT, dept_id INTEGER); CREATE TABLE p_departments (dept_id INTEGER, dept_name TEXT);
       INSERT INTO p_employees VALUES (1,'Alice',10); INSERT INTO p_employees VALUES (2,'Bob',20); INSERT INTO p_departments VALUES (10,'Data'); INSERT INTO p_departments VALUES (20,'Platform');`,
      `DROP TABLE IF EXISTS p_employees; DROP TABLE IF EXISTS p_departments; CREATE TABLE p_employees (emp_id INTEGER, emp_name TEXT, dept_id INTEGER); CREATE TABLE p_departments (dept_id INTEGER, dept_name TEXT);
       INSERT INTO p_employees VALUES (1,'Zoe',10); INSERT INTO p_employees VALUES (2,'Ben',10); INSERT INTO p_employees VALUES (3,'Mia',30); INSERT INTO p_departments VALUES (10,'ML'); INSERT INTO p_departments VALUES (30,'Core');`,
      `DROP TABLE IF EXISTS p_employees; DROP TABLE IF EXISTS p_departments; CREATE TABLE p_employees (emp_id INTEGER, emp_name TEXT, dept_id INTEGER); CREATE TABLE p_departments (dept_id INTEGER, dept_name TEXT);
       INSERT INTO p_employees VALUES (1,'Solo',99); INSERT INTO p_employees VALUES (2,'Ada',10); INSERT INTO p_departments VALUES (10,'Data');`,
    ],
    hints: ['Use INNER JOIN on dept_id so unmatched employees are excluded.'],
    editorial: 'An INNER JOIN matches employees strictly to existing department records.',
  },
  {
    id: 'SQL-P03',
    title: 'Filter Orders by Date Range',
    company: 'Ebay',
    difficulty: 'Easy',
    topic: 'Filtering',
    prompt: 'Select order_id, order_date, and amount for orders placed inclusively between 2026-01-01 and 2026-03-31, ordered by order_id.',
    tables: ['p_orders_dt'],
    datasets: [{ name: 'p_orders_dt', description: 'Dated orders', columns: [{ name: 'order_id', type: 'INTEGER', role: 'PK' }, { name: 'order_date', type: 'TEXT', role: 'Timestamp' }, { name: 'amount', type: 'REAL', role: 'Metric' }], sampleRows: [[1, '2025-12-31', 50], [2, '2026-01-01', 100], [3, '2026-03-31', 200], [4, '2026-04-01', 300]] }],
    solution: `SELECT order_id, order_date, amount FROM p_orders_dt WHERE order_date >= '2026-01-01' AND order_date <= '2026-03-31' ORDER BY order_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_orders_dt; CREATE TABLE p_orders_dt (order_id INTEGER, order_date TEXT, amount REAL);
       INSERT INTO p_orders_dt VALUES (1,'2025-12-31',50); INSERT INTO p_orders_dt VALUES (2,'2026-01-01',100); INSERT INTO p_orders_dt VALUES (3,'2026-03-31',200); INSERT INTO p_orders_dt VALUES (4,'2026-04-01',300);`,
      `DROP TABLE IF EXISTS p_orders_dt; CREATE TABLE p_orders_dt (order_id INTEGER, order_date TEXT, amount REAL);
       INSERT INTO p_orders_dt VALUES (10,'2026-02-14',75); INSERT INTO p_orders_dt VALUES (11,'2026-02-14',125); INSERT INTO p_orders_dt VALUES (12,'2026-05-01',90);`,
      `DROP TABLE IF EXISTS p_orders_dt; CREATE TABLE p_orders_dt (order_id INTEGER, order_date TEXT, amount REAL);
       INSERT INTO p_orders_dt VALUES (1,'2025-06-01',10); INSERT INTO p_orders_dt VALUES (2,'2026-01-01',25);`,
    ],
    hints: ['BETWEEN is inclusive for ISO dates YYYY-MM-DD.'],
    editorial: 'Explicit >= and <= comparisons also generalize safely to timestamps (with < next day).',
  },
  {
    id: 'SQL-P04',
    title: 'Find Customers Without Orders',
    company: 'LinkedIn',
    difficulty: 'Easy',
    topic: 'Anti-Join',
    prompt: 'Find customer_id and name of customers who have never placed an order, ordered by customer_id.',
    tables: ['p_customers', 'p_cust_orders'],
    datasets: [
      { name: 'p_customers', description: 'Customers', columns: [{ name: 'customer_id', type: 'INTEGER', role: 'PK' }, { name: 'name', type: 'TEXT', role: 'Input' }], sampleRows: [[1, 'Ada'], [2, 'Bob'], [3, 'Cara']] },
      { name: 'p_cust_orders', description: 'Orders', columns: [{ name: 'order_id', type: 'INTEGER', role: 'PK' }, { name: 'customer_id', type: 'INTEGER', role: 'FK' }], sampleRows: [[10, 1]] },
    ],
    solution: `SELECT c.customer_id, c.name FROM p_customers c LEFT JOIN p_cust_orders o ON c.customer_id = o.customer_id WHERE o.order_id IS NULL ORDER BY c.customer_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_customers; DROP TABLE IF EXISTS p_cust_orders; CREATE TABLE p_customers (customer_id INTEGER, name TEXT); CREATE TABLE p_cust_orders (order_id INTEGER, customer_id INTEGER);
       INSERT INTO p_customers VALUES (1,'Ada'); INSERT INTO p_customers VALUES (2,'Bob'); INSERT INTO p_customers VALUES (3,'Cara'); INSERT INTO p_cust_orders VALUES (10,1);`,
      `DROP TABLE IF EXISTS p_customers; DROP TABLE IF EXISTS p_cust_orders; CREATE TABLE p_customers (customer_id INTEGER, name TEXT); CREATE TABLE p_cust_orders (order_id INTEGER, customer_id INTEGER);
       INSERT INTO p_customers VALUES (1,'A'); INSERT INTO p_customers VALUES (2,'B'); INSERT INTO p_cust_orders VALUES (10,1); INSERT INTO p_cust_orders VALUES (11,1);`,
      `DROP TABLE IF EXISTS p_customers; DROP TABLE IF EXISTS p_cust_orders; CREATE TABLE p_customers (customer_id INTEGER, name TEXT); CREATE TABLE p_cust_orders (order_id INTEGER, customer_id INTEGER);
       INSERT INTO p_customers VALUES (1,'Solo'); INSERT INTO p_cust_orders VALUES (10,NULL);`,
    ],
    hints: ['LEFT JOIN + IS NULL avoids the NOT IN NULL-trap.'],
    editorial: 'NOT IN returns 0 rows if any subquery value is NULL; LEFT JOIN anti-join or NOT EXISTS is always NULL-safe.',
  },
  {
    id: 'SQL-P05',
    title: 'Use COALESCE for Null Handling',
    company: 'WellsFargo',
    difficulty: 'Easy',
    topic: 'NULL Handling',
    prompt: 'Return account_id and effective_phone using phone, falling back to backup_phone, then \'UNKNOWN\' when both are NULL. Order by account_id.',
    tables: ['p_accounts'],
    datasets: [{ name: 'p_accounts', description: 'Customer contacts', columns: [{ name: 'account_id', type: 'INTEGER', role: 'PK' }, { name: 'phone', type: 'TEXT', role: 'Input', nullable: true }, { name: 'backup_phone', type: 'TEXT', role: 'Input', nullable: true }], sampleRows: [[1, '555-1000', '555-2000'], [2, null, '555-3000'], [3, null, null]] }],
    solution: `SELECT account_id, COALESCE(phone, backup_phone, 'UNKNOWN') AS effective_phone FROM p_accounts ORDER BY account_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_accounts; CREATE TABLE p_accounts (account_id INTEGER, phone TEXT, backup_phone TEXT);
       INSERT INTO p_accounts VALUES (1,'555-1000','555-2000'); INSERT INTO p_accounts VALUES (2,NULL,'555-3000'); INSERT INTO p_accounts VALUES (3,NULL,NULL);`,
      `DROP TABLE IF EXISTS p_accounts; CREATE TABLE p_accounts (account_id INTEGER, phone TEXT, backup_phone TEXT);
       INSERT INTO p_accounts VALUES (1,NULL,NULL); INSERT INTO p_accounts VALUES (2,'555-0001',NULL);`,
      `DROP TABLE IF EXISTS p_accounts; CREATE TABLE p_accounts (account_id INTEGER, phone TEXT, backup_phone TEXT);
       INSERT INTO p_accounts VALUES (5,NULL,'555-9999');`,
    ],
    hints: ['COALESCE returns the first non-NULL expression from left to right.'],
    editorial: 'COALESCE is ANSI SQL standard and works identically across DuckDB, Snowflake, Postgres, BigQuery, and SQLite.',
  },
  {
    id: 'SQL-P06',
    title: 'Merge Multiple Address Fields',
    company: 'Datadog',
    difficulty: 'Easy',
    topic: 'String Functions',
    prompt: 'Combine street, city, and state into a single comma-space separated column full_address (skipping NULL parts). Order by id.',
    tables: ['p_addresses'],
    datasets: [{ name: 'p_addresses', description: 'Raw addresses', columns: [{ name: 'id', type: 'INTEGER', role: 'PK' }, { name: 'street', type: 'TEXT', role: 'Input', nullable: true }, { name: 'city', type: 'TEXT', role: 'Input', nullable: true }, { name: 'state', type: 'TEXT', role: 'Input', nullable: true }], sampleRows: [[1, '10 Main St', 'NYC', 'NY'], [2, null, 'Austin', 'TX']] }],
    solution: `SELECT id, TRIM(COALESCE(street || ', ', '') || COALESCE(city || ', ', '') || COALESCE(state, ''), ', ') AS full_address FROM p_addresses ORDER BY id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_addresses; CREATE TABLE p_addresses (id INTEGER, street TEXT, city TEXT, state TEXT);
       INSERT INTO p_addresses VALUES (1,'10 Main St','NYC','NY'); INSERT INTO p_addresses VALUES (2,NULL,'Austin','TX');`,
      `DROP TABLE IF EXISTS p_addresses; CREATE TABLE p_addresses (id INTEGER, street TEXT, city TEXT, state TEXT);
       INSERT INTO p_addresses VALUES (1,'1 Way',NULL,'CA'); INSERT INTO p_addresses VALUES (2,'2 Rd','Boston',NULL);`,
      `DROP TABLE IF EXISTS p_addresses; CREATE TABLE p_addresses (id INTEGER, street TEXT, city TEXT, state TEXT);
       INSERT INTO p_addresses VALUES (1,NULL,'Seattle',NULL);`,
    ],
    hints: ['Watch out for NULL propagation during string concatenation with ||.'],
    editorial: 'Wrapping each part in COALESCE (or using CONCAT_WS in DuckDB/Snowflake) prevents one NULL field from wiping the whole address.',
  },
  {
    id: 'SQL-P07',
    title: 'String Concatenation in SELECT',
    company: 'Wix',
    difficulty: 'Easy',
    topic: 'String Functions',
    prompt: 'Return user_id and display_label formatted as "Last, First" (using last_name and first_name), ordered by user_id.',
    tables: ['p_users'],
    datasets: [{ name: 'p_users', description: 'Users', columns: [{ name: 'user_id', type: 'INTEGER', role: 'PK' }, { name: 'first_name', type: 'TEXT', role: 'Input' }, { name: 'last_name', type: 'TEXT', role: 'Input' }], sampleRows: [[1, 'Ada', 'Lovelace'], [2, 'Alan', 'Turing']] }],
    solution: `SELECT user_id, last_name || ', ' || first_name AS display_label FROM p_users ORDER BY user_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_users; CREATE TABLE p_users (user_id INTEGER, first_name TEXT, last_name TEXT);
       INSERT INTO p_users VALUES (1,'Ada','Lovelace'); INSERT INTO p_users VALUES (2,'Alan','Turing');`,
      `DROP TABLE IF EXISTS p_users; CREATE TABLE p_users (user_id INTEGER, first_name TEXT, last_name TEXT);
       INSERT INTO p_users VALUES (1,'Grace','Hopper'); INSERT INTO p_users VALUES (2,'Ken','Thompson');`,
      `DROP TABLE IF EXISTS p_users; CREATE TABLE p_users (user_id INTEGER, first_name TEXT, last_name TEXT);
       INSERT INTO p_users VALUES (7,'Linus','Torvalds');`,
    ],
    hints: ['ANSI SQL uses || for string concatenation.'],
    editorial: 'Avoid + for concatenation because dialects like SQLite/Postgres treat + as numeric addition.',
  },
  {
    id: 'SQL-P08',
    title: 'Find Nth Highest Revenue',
    company: 'Dropbox',
    difficulty: 'Medium',
    topic: 'Window Functions',
    prompt: 'Find the 2nd highest distinct revenue value from p_revenues. Return NULL if fewer than 2 distinct values exist.',
    tables: ['p_revenues'],
    datasets: [{ name: 'p_revenues', description: 'Revenue entries', columns: [{ name: 'id', type: 'INTEGER', role: 'PK' }, { name: 'revenue', type: 'REAL', role: 'Metric' }], sampleRows: [[1, 500], [2, 800], [3, 800], [4, 300]] }],
    solution: `SELECT MAX(revenue) AS nth_highest_revenue FROM (SELECT revenue, DENSE_RANK() OVER (ORDER BY revenue DESC) AS rnk FROM p_revenues) t WHERE rnk = 2;`,
    orderSensitive: false,
    setups: [
      `DROP TABLE IF EXISTS p_revenues; CREATE TABLE p_revenues (id INTEGER, revenue REAL);
       INSERT INTO p_revenues VALUES (1,500); INSERT INTO p_revenues VALUES (2,800); INSERT INTO p_revenues VALUES (3,800); INSERT INTO p_revenues VALUES (4,300);`,
      `DROP TABLE IF EXISTS p_revenues; CREATE TABLE p_revenues (id INTEGER, revenue REAL);
       INSERT INTO p_revenues VALUES (1,100); INSERT INTO p_revenues VALUES (2,200); INSERT INTO p_revenues VALUES (3,150); INSERT INTO p_revenues VALUES (4,200);`,
      `DROP TABLE IF EXISTS p_revenues; CREATE TABLE p_revenues (id INTEGER, revenue REAL);
       INSERT INTO p_revenues VALUES (1,999); INSERT INTO p_revenues VALUES (2,999);`,
    ],
    hints: ['Use DENSE_RANK() so duplicate top revenues do not skip rank 2.'],
    editorial: 'Wrapping in MAX() guarantees a single NULL row when fewer than N distinct values exist.',
  },
  {
    id: 'SQL-P09',
    title: 'Self-Join to Identify Missing Supervisors',
    company: 'Meta',
    difficulty: 'Medium',
    topic: 'Self-Join',
    prompt: 'Find emp_id and emp_name of employees whose supervisor_id is non-NULL yet does not exist in p_staff (orphaned hierarchy pointers). Order by emp_id.',
    tables: ['p_staff'],
    datasets: [{ name: 'p_staff', description: 'Employee hierarchy', columns: [{ name: 'emp_id', type: 'INTEGER', role: 'PK' }, { name: 'emp_name', type: 'TEXT', role: 'Input' }, { name: 'supervisor_id', type: 'INTEGER', role: 'FK', nullable: true }], sampleRows: [[1, 'CEO', null], [2, 'VP', 1], [3, 'IC', 99]] }],
    solution: `SELECT e.emp_id, e.emp_name FROM p_staff e LEFT JOIN p_staff s ON e.supervisor_id = s.emp_id WHERE e.supervisor_id IS NOT NULL AND s.emp_id IS NULL ORDER BY e.emp_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_staff; CREATE TABLE p_staff (emp_id INTEGER, emp_name TEXT, supervisor_id INTEGER);
       INSERT INTO p_staff VALUES (1,'CEO',NULL); INSERT INTO p_staff VALUES (2,'VP',1); INSERT INTO p_staff VALUES (3,'IC',99);`,
      `DROP TABLE IF EXISTS p_staff; CREATE TABLE p_staff (emp_id INTEGER, emp_name TEXT, supervisor_id INTEGER);
       INSERT INTO p_staff VALUES (1,'CEO',NULL); INSERT INTO p_staff VALUES (2,'A',50); INSERT INTO p_staff VALUES (3,'B',60);`,
      `DROP TABLE IF EXISTS p_staff; CREATE TABLE p_staff (emp_id INTEGER, emp_name TEXT, supervisor_id INTEGER);
       INSERT INTO p_staff VALUES (1,'CEO',NULL); INSERT INTO p_staff VALUES (2,'VP',1);`,
    ],
    hints: ['Check e.supervisor_id IS NOT NULL AND s.emp_id IS NULL after the LEFT JOIN.'],
    editorial: 'A self LEFT JOIN quickly surfaces referential integrity bugs inside org charts.',
  },
  {
    id: 'SQL-P10',
    title: 'Year-over-Year Revenue Growth',
    company: 'OpenAI',
    difficulty: 'Medium',
    topic: 'Window Functions',
    prompt: 'Compute yearly revenue and YoY growth percentage rounded to 2 decimals using LAG() ordered by yr.',
    tables: ['p_yearly_rev'],
    datasets: [{ name: 'p_yearly_rev', description: 'Annual revenue', columns: [{ name: 'yr', type: 'INTEGER', role: 'Timestamp' }, { name: 'revenue', type: 'REAL', role: 'Metric' }], sampleRows: [[2024, 100], [2025, 150], [2026, 210]] }],
    solution: `WITH prev AS (SELECT yr, revenue, LAG(revenue) OVER (ORDER BY yr) AS prev_rev FROM p_yearly_rev) SELECT yr, revenue, ROUND((revenue - prev_rev) * 100.0 / NULLIF(prev_rev, 0), 2) AS yoy_pct FROM prev ORDER BY yr;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_yearly_rev; CREATE TABLE p_yearly_rev (yr INTEGER, revenue REAL);
       INSERT INTO p_yearly_rev VALUES (2024,100); INSERT INTO p_yearly_rev VALUES (2025,150); INSERT INTO p_yearly_rev VALUES (2026,210);`,
      `DROP TABLE IF EXISTS p_yearly_rev; CREATE TABLE p_yearly_rev (yr INTEGER, revenue REAL);
       INSERT INTO p_yearly_rev VALUES (2023,200); INSERT INTO p_yearly_rev VALUES (2024,180); INSERT INTO p_yearly_rev VALUES (2025,225);`,
      `DROP TABLE IF EXISTS p_yearly_rev; CREATE TABLE p_yearly_rev (yr INTEGER, revenue REAL);
       INSERT INTO p_yearly_rev VALUES (2025,0); INSERT INTO p_yearly_rev VALUES (2026,100);`,
    ],
    hints: ['Protect division with NULLIF(prev_rev, 0) and multiply by 100.0 for floating-point division.'],
    editorial: 'NULLIF avoids division-by-zero failures when the prior year revenue is 0.',
  },
  {
    id: 'SQL-P11',
    title: 'Above Average Price Products',
    company: 'Hulu',
    difficulty: 'Easy',
    topic: 'Subqueries',
    prompt: 'Return product_name and price of products priced strictly above the catalog average price, ordered by price desc, product_name asc.',
    tables: ['p_products'],
    datasets: [{ name: 'p_products', description: 'Products', columns: [{ name: 'product_id', type: 'INTEGER', role: 'PK' }, { name: 'product_name', type: 'TEXT', role: 'Input' }, { name: 'price', type: 'REAL', role: 'Metric' }], sampleRows: [[1, 'Basic', 10], [2, 'Standard', 20], [3, 'Premium', 60]] }],
    solution: `SELECT product_name, price FROM p_products WHERE price > (SELECT AVG(price) FROM p_products) ORDER BY price DESC, product_name ASC;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_products; CREATE TABLE p_products (product_id INTEGER, product_name TEXT, price REAL);
       INSERT INTO p_products VALUES (1,'Basic',10); INSERT INTO p_products VALUES (2,'Standard',20); INSERT INTO p_products VALUES (3,'Premium',60);`,
      `DROP TABLE IF EXISTS p_products; CREATE TABLE p_products (product_id INTEGER, product_name TEXT, price REAL);
       INSERT INTO p_products VALUES (1,'A',10); INSERT INTO p_products VALUES (2,'B',30); INSERT INTO p_products VALUES (3,'C',30);`,
      `DROP TABLE IF EXISTS p_products; CREATE TABLE p_products (product_id INTEGER, product_name TEXT, price REAL);
       INSERT INTO p_products VALUES (1,'Same',25); INSERT INTO p_products VALUES (2,'Same2',25);`,
    ],
    hints: ['Compare price against a scalar subquery (SELECT AVG(price) FROM p_products).'],
    editorial: 'A scalar subquery computes the global benchmark once before filtering rows.',
  },
  {
    id: 'SQL-P12',
    title: 'Calculate Cumulative Sales',
    company: 'Uber',
    difficulty: 'Medium',
    topic: 'Window Functions',
    prompt: 'Calculate daily running cumulative sales ordered by sale_date.',
    tables: ['p_daily_sales'],
    datasets: [{ name: 'p_daily_sales', description: 'Daily sales', columns: [{ name: 'sale_date', type: 'TEXT', role: 'Timestamp' }, { name: 'amount', type: 'REAL', role: 'Metric' }], sampleRows: [['2026-04-01', 100], ['2026-04-02', 150], ['2026-04-03', 50]] }],
    solution: `SELECT sale_date, amount, SUM(amount) OVER (ORDER BY sale_date ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS cumulative_sales FROM p_daily_sales ORDER BY sale_date;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_daily_sales; CREATE TABLE p_daily_sales (sale_date TEXT, amount REAL);
       INSERT INTO p_daily_sales VALUES ('2026-04-01',100); INSERT INTO p_daily_sales VALUES ('2026-04-02',150); INSERT INTO p_daily_sales VALUES ('2026-04-03',50);`,
      `DROP TABLE IF EXISTS p_daily_sales; CREATE TABLE p_daily_sales (sale_date TEXT, amount REAL);
       INSERT INTO p_daily_sales VALUES ('2026-04-01',20); INSERT INTO p_daily_sales VALUES ('2026-04-02',80); INSERT INTO p_daily_sales VALUES ('2026-04-03',200);`,
      `DROP TABLE IF EXISTS p_daily_sales; CREATE TABLE p_daily_sales (sale_date TEXT, amount REAL);
       INSERT INTO p_daily_sales VALUES ('2026-04-01',42);`,
    ],
    hints: ['Explicitly specify ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW.'],
    editorial: 'ROWS framing guarantees strictly row-by-row running totals even if duplicate dates appear.',
  },
  {
    id: 'SQL-P13',
    title: 'Find Overlapping Date Ranges',
    company: 'X',
    difficulty: 'Hard',
    topic: 'Self-Join',
    prompt: 'Find all distinct pairs (id1, id2) with id1 < id2 whose date ranges [start_date, end_date] overlap inclusively. Order by id1, id2.',
    tables: ['p_bookings'],
    datasets: [{ name: 'p_bookings', description: 'Booking windows', columns: [{ name: 'booking_id', type: 'INTEGER', role: 'PK' }, { name: 'start_date', type: 'TEXT', role: 'Timestamp' }, { name: 'end_date', type: 'TEXT', role: 'Timestamp' }], sampleRows: [[1, '2026-01-01', '2026-01-05'], [2, '2026-01-04', '2026-01-08'], [3, '2026-01-10', '2026-01-12']] }],
    solution: `SELECT a.booking_id AS id1, b.booking_id AS id2 FROM p_bookings a INNER JOIN p_bookings b ON a.booking_id < b.booking_id AND a.start_date <= b.end_date AND b.start_date <= a.end_date ORDER BY id1, id2;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_bookings; CREATE TABLE p_bookings (booking_id INTEGER, start_date TEXT, end_date TEXT);
       INSERT INTO p_bookings VALUES (1,'2026-01-01','2026-01-05'); INSERT INTO p_bookings VALUES (2,'2026-01-04','2026-01-08'); INSERT INTO p_bookings VALUES (3,'2026-01-10','2026-01-12');`,
      `DROP TABLE IF EXISTS p_bookings; CREATE TABLE p_bookings (booking_id INTEGER, start_date TEXT, end_date TEXT);
       INSERT INTO p_bookings VALUES (1,'2026-01-01','2026-01-10'); INSERT INTO p_bookings VALUES (2,'2026-01-02','2026-01-03'); INSERT INTO p_bookings VALUES (3,'2026-01-05','2026-01-12');`,
      `DROP TABLE IF EXISTS p_bookings; CREATE TABLE p_bookings (booking_id INTEGER, start_date TEXT, end_date TEXT);
       INSERT INTO p_bookings VALUES (1,'2026-01-01','2026-01-03'); INSERT INTO p_bookings VALUES (2,'2026-01-03','2026-01-05');`,
    ],
    hints: ['Two inclusive intervals overlap iff a.start_date <= b.end_date AND b.start_date <= a.end_date.'],
    editorial: 'Adding a.booking_id < b.booking_id prevents self-matches and mirrored duplicate pairs.',
  },
  {
    id: 'SQL-P14',
    title: 'Set Operation: INTERSECT',
    company: 'DoorDash',
    difficulty: 'Easy',
    topic: 'Set Operations',
    prompt: 'Find customer_id values that appear in both p_web_users and p_mobile_users, ordered by customer_id.',
    tables: ['p_web_users', 'p_mobile_users'],
    datasets: [
      { name: 'p_web_users', description: 'Web users', columns: [{ name: 'customer_id', type: 'INTEGER', role: 'Key' }], sampleRows: [[1], [2], [3]] },
      { name: 'p_mobile_users', description: 'Mobile users', columns: [{ name: 'customer_id', type: 'INTEGER', role: 'Key' }], sampleRows: [[2], [3], [4]] },
    ],
    solution: `SELECT customer_id FROM p_web_users INTERSECT SELECT customer_id FROM p_mobile_users ORDER BY customer_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_web_users; DROP TABLE IF EXISTS p_mobile_users; CREATE TABLE p_web_users (customer_id INTEGER); CREATE TABLE p_mobile_users (customer_id INTEGER);
       INSERT INTO p_web_users VALUES (1); INSERT INTO p_web_users VALUES (2); INSERT INTO p_web_users VALUES (3); INSERT INTO p_mobile_users VALUES (2); INSERT INTO p_mobile_users VALUES (3); INSERT INTO p_mobile_users VALUES (4);`,
      `DROP TABLE IF EXISTS p_web_users; DROP TABLE IF EXISTS p_mobile_users; CREATE TABLE p_web_users (customer_id INTEGER); CREATE TABLE p_mobile_users (customer_id INTEGER);
       INSERT INTO p_web_users VALUES (5); INSERT INTO p_web_users VALUES (5); INSERT INTO p_mobile_users VALUES (5); INSERT INTO p_mobile_users VALUES (6);`,
      `DROP TABLE IF EXISTS p_web_users; DROP TABLE IF EXISTS p_mobile_users; CREATE TABLE p_web_users (customer_id INTEGER); CREATE TABLE p_mobile_users (customer_id INTEGER);
       INSERT INTO p_web_users VALUES (1); INSERT INTO p_mobile_users VALUES (2);`,
    ],
    hints: ['INTERSECT returns distinct rows present in both SELECT sets.'],
    editorial: 'INTERSECT naturally deduplicates matching keys across both channels.',
  },
  {
    id: 'SQL-P15',
    title: 'Subquery for Best Order per Customer',
    company: 'Anthropic',
    difficulty: 'Medium',
    topic: 'Subqueries',
    prompt: 'For each customer, return customer_id, order_id, and amount of their highest-value order (tie-break by lowest order_id). Order by customer_id.',
    tables: ['p_best_orders'],
    datasets: [{ name: 'p_best_orders', description: 'Orders', columns: [{ name: 'order_id', type: 'INTEGER', role: 'PK' }, { name: 'customer_id', type: 'INTEGER', role: 'FK' }, { name: 'amount', type: 'REAL', role: 'Metric' }], sampleRows: [[1, 10, 50], [2, 10, 120], [3, 20, 80]] }],
    solution: `SELECT customer_id, order_id, amount FROM (SELECT customer_id, order_id, amount, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY amount DESC, order_id ASC) AS rn FROM p_best_orders) t WHERE rn = 1 ORDER BY customer_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_best_orders; CREATE TABLE p_best_orders (order_id INTEGER, customer_id INTEGER, amount REAL);
       INSERT INTO p_best_orders VALUES (1,10,50); INSERT INTO p_best_orders VALUES (2,10,120); INSERT INTO p_best_orders VALUES (3,20,80);`,
      `DROP TABLE IF EXISTS p_best_orders; CREATE TABLE p_best_orders (order_id INTEGER, customer_id INTEGER, amount REAL);
       INSERT INTO p_best_orders VALUES (5,1,100); INSERT INTO p_best_orders VALUES (2,1,100); INSERT INTO p_best_orders VALUES (9,2,50);`,
      `DROP TABLE IF EXISTS p_best_orders; CREATE TABLE p_best_orders (order_id INTEGER, customer_id INTEGER, amount REAL);
       INSERT INTO p_best_orders VALUES (7,99,25);`,
    ],
    hints: ['ROW_NUMBER() with order_id ASC breaks ties deterministically.'],
    editorial: 'A partitioned window scales better than a correlated subquery on large fact tables.',
  },
  {
    id: 'SQL-P16',
    title: 'Ranking with Dense_Rank',
    company: 'Expedia',
    difficulty: 'Easy',
    topic: 'Window Functions',
    prompt: 'Rank hotels by rating descending using DENSE_RANK() as rnk, ordered by rnk, hotel_id.',
    tables: ['p_hotels'],
    datasets: [{ name: 'p_hotels', description: 'Hotel ratings', columns: [{ name: 'hotel_id', type: 'INTEGER', role: 'PK' }, { name: 'rating', type: 'REAL', role: 'Metric' }], sampleRows: [[1, 4.8], [2, 4.8], [3, 4.5]] }],
    solution: `SELECT hotel_id, rating, DENSE_RANK() OVER (ORDER BY rating DESC) AS rnk FROM p_hotels ORDER BY rnk, hotel_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_hotels; CREATE TABLE p_hotels (hotel_id INTEGER, rating REAL);
       INSERT INTO p_hotels VALUES (1,4.8); INSERT INTO p_hotels VALUES (2,4.8); INSERT INTO p_hotels VALUES (3,4.5);`,
      `DROP TABLE IF EXISTS p_hotels; CREATE TABLE p_hotels (hotel_id INTEGER, rating REAL);
       INSERT INTO p_hotels VALUES (10,5.0); INSERT INTO p_hotels VALUES (11,4.0); INSERT INTO p_hotels VALUES (12,4.0); INSERT INTO p_hotels VALUES (13,3.5);`,
      `DROP TABLE IF EXISTS p_hotels; CREATE TABLE p_hotels (hotel_id INTEGER, rating REAL);
       INSERT INTO p_hotels VALUES (1,4.2);`,
    ],
    hints: ['DENSE_RANK leaves no gaps after tied scores (1, 1, 2).'],
    editorial: 'Use DENSE_RANK for contiguous ranking tiers; use RANK when gaps after ties are desired.',
  },
  {
    id: 'SQL-P17',
    title: 'Median Salary by Job Title',
    company: 'ActivisionBlizzard',
    difficulty: 'Hard',
    topic: 'Window Functions',
    prompt: 'Compute the median salary per job_title (for even counts, average the two middle salaries). Order by job_title.',
    tables: ['p_salaries'],
    datasets: [{ name: 'p_salaries', description: 'Job salaries', columns: [{ name: 'job_title', type: 'TEXT', role: 'Key' }, { name: 'salary', type: 'REAL', role: 'Metric' }], sampleRows: [['DE', 100], ['DE', 120], ['DE', 150], ['SWE', 100], ['SWE', 200]] }],
    solution: `WITH ranked AS (SELECT job_title, salary, ROW_NUMBER() OVER (PARTITION BY job_title ORDER BY salary) AS rn, COUNT(*) OVER (PARTITION BY job_title) AS cnt FROM p_salaries) SELECT job_title, ROUND(AVG(salary), 2) AS median_salary FROM ranked WHERE rn IN ((cnt + 1) / 2, (cnt + 2) / 2) GROUP BY job_title ORDER BY job_title;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_salaries; CREATE TABLE p_salaries (job_title TEXT, salary REAL);
       INSERT INTO p_salaries VALUES ('DE',100); INSERT INTO p_salaries VALUES ('DE',120); INSERT INTO p_salaries VALUES ('DE',150); INSERT INTO p_salaries VALUES ('SWE',100); INSERT INTO p_salaries VALUES ('SWE',200);`,
      `DROP TABLE IF EXISTS p_salaries; CREATE TABLE p_salaries (job_title TEXT, salary REAL);
       INSERT INTO p_salaries VALUES ('MLE',10); INSERT INTO p_salaries VALUES ('MLE',20); INSERT INTO p_salaries VALUES ('MLE',30); INSERT INTO p_salaries VALUES ('MLE',40);`,
      `DROP TABLE IF EXISTS p_salaries; CREATE TABLE p_salaries (job_title TEXT, salary REAL);
       INSERT INTO p_salaries VALUES ('Solo',175);`,
    ],
    hints: ['Integer division (cnt + 1)/2 and (cnt + 2)/2 picks the exact middle element(s) for both odd and even counts.'],
    editorial: 'This portable ANSI SQL median pattern avoids dialect-specific PERCENTILE_CONT differences.',
  },
  {
    id: 'SQL-P18',
    title: 'String Splitting and Aggregation',
    company: 'Vercel',
    difficulty: 'Hard',
    topic: 'CTEs & Strings',
    prompt: 'Given comma-separated tags in p_tagged_items, split every tag and count occurrences per tag, ordered by cnt desc, tag asc.',
    tables: ['p_tagged_items'],
    datasets: [{ name: 'p_tagged_items', description: 'Tagged items', columns: [{ name: 'id', type: 'INTEGER', role: 'PK' }, { name: 'tags', type: 'TEXT', role: 'Input' }], sampleRows: [[1, 'sql,python,sql'], [2, 'python,spark']] }],
    solution: `WITH RECURSIVE split(tag, rest) AS (SELECT '', tags || ',' FROM p_tagged_items WHERE tags IS NOT NULL AND tags <> '' UNION ALL SELECT TRIM(SUBSTR(rest, 1, INSTR(rest, ',') - 1)), SUBSTR(rest, INSTR(rest, ',') + 1) FROM split WHERE INSTR(rest, ',') > 0) SELECT tag, COUNT(*) AS cnt FROM split WHERE tag <> '' GROUP BY tag ORDER BY cnt DESC, tag ASC;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_tagged_items; CREATE TABLE p_tagged_items (id INTEGER, tags TEXT);
       INSERT INTO p_tagged_items VALUES (1,'sql,python,sql'); INSERT INTO p_tagged_items VALUES (2,'python,spark');`,
      `DROP TABLE IF EXISTS p_tagged_items; CREATE TABLE p_tagged_items (id INTEGER, tags TEXT);
       INSERT INTO p_tagged_items VALUES (1,'a, b, c'); INSERT INTO p_tagged_items VALUES (2,'b, c');`,
      `DROP TABLE IF EXISTS p_tagged_items; CREATE TABLE p_tagged_items (id INTEGER, tags TEXT);
       INSERT INTO p_tagged_items VALUES (1,'single'); INSERT INTO p_tagged_items VALUES (2,NULL);`,
    ],
    hints: ['Use a recursive CTE with INSTR/SUBSTR in SQLite, or UNNEST(STRING_SPLIT(...)) in DuckDB/Snowflake.'],
    editorial: 'Recursive token splitting makes string normalization portable across pure ANSI/SQLite engines.',
  },
  {
    id: 'SQL-P19',
    title: 'Salary Comparison with CTE Aggregation',
    company: 'Crypto.Com',
    difficulty: 'Medium',
    topic: 'CTEs',
    prompt: 'Using a CTE for department average salary, return emp_name, dept_id, salary, and dept_avg (rounded 2 decimals) for employees earning more than their department average. Order by emp_name.',
    tables: ['p_comp'],
    datasets: [{ name: 'p_comp', description: 'Compensation', columns: [{ name: 'emp_name', type: 'TEXT', role: 'Input' }, { name: 'dept_id', type: 'INTEGER', role: 'Key' }, { name: 'salary', type: 'REAL', role: 'Metric' }], sampleRows: [['Ada', 1, 120], ['Bob', 1, 80], ['Cara', 2, 90]] }],
    solution: `WITH dept_avg AS (SELECT dept_id, AVG(salary) AS avg_sal FROM p_comp GROUP BY dept_id) SELECT c.emp_name, c.dept_id, c.salary, ROUND(d.avg_sal, 2) AS dept_avg FROM p_comp c INNER JOIN dept_avg d ON c.dept_id = d.dept_id WHERE c.salary > d.avg_sal ORDER BY c.emp_name;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_comp; CREATE TABLE p_comp (emp_name TEXT, dept_id INTEGER, salary REAL);
       INSERT INTO p_comp VALUES ('Ada',1,120); INSERT INTO p_comp VALUES ('Bob',1,80); INSERT INTO p_comp VALUES ('Cara',2,90);`,
      `DROP TABLE IF EXISTS p_comp; CREATE TABLE p_comp (emp_name TEXT, dept_id INTEGER, salary REAL);
       INSERT INTO p_comp VALUES ('X',1,100); INSERT INTO p_comp VALUES ('Y',1,200); INSERT INTO p_comp VALUES ('Z',1,300);`,
      `DROP TABLE IF EXISTS p_comp; CREATE TABLE p_comp (emp_name TEXT, dept_id INTEGER, salary REAL);
       INSERT INTO p_comp VALUES ('Only',5,100);`,
    ],
    hints: ['Pre-aggregate department averages inside a CTE, then join back on dept_id.'],
    editorial: 'A CTE cleanly separates department grain aggregation from employee-level filtering.',
  },
  {
    id: 'SQL-P20',
    title: 'String Pattern Extraction in Descriptions',
    company: 'Zscaler',
    difficulty: 'Medium',
    topic: 'String Functions',
    prompt: 'Extract the ticket code immediately after "TICKET-" (before the next space or end of string) for rows containing "TICKET-", ordered by id.',
    tables: ['p_logs'],
    datasets: [{ name: 'p_logs', description: 'Ticket logs', columns: [{ name: 'id', type: 'INTEGER', role: 'PK' }, { name: 'description', type: 'TEXT', role: 'Input' }], sampleRows: [[1, 'Resolved TICKET-402 today'], [2, 'No ticket here'], [3, 'Escalated TICKET-99']] }],
    solution: `WITH hit AS (SELECT id, SUBSTR(description, INSTR(description, 'TICKET-') + 7) AS tail FROM p_logs WHERE INSTR(description, 'TICKET-') > 0) SELECT id, CASE WHEN INSTR(tail, ' ') > 0 THEN SUBSTR(tail, 1, INSTR(tail, ' ') - 1) ELSE tail END AS ticket_code FROM hit ORDER BY id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_logs; CREATE TABLE p_logs (id INTEGER, description TEXT);
       INSERT INTO p_logs VALUES (1,'Resolved TICKET-402 today'); INSERT INTO p_logs VALUES (2,'No ticket here'); INSERT INTO p_logs VALUES (3,'Escalated TICKET-99');`,
      `DROP TABLE IF EXISTS p_logs; CREATE TABLE p_logs (id INTEGER, description TEXT);
       INSERT INTO p_logs VALUES (1,'TICKET-1001 opened'); INSERT INTO p_logs VALUES (2,'See TICKET-7 for details');`,
      `DROP TABLE IF EXISTS p_logs; CREATE TABLE p_logs (id INTEGER, description TEXT);
       INSERT INTO p_logs VALUES (1,'clean message');`,
    ],
    hints: ['Use INSTR/SUBSTR (or REGEXP_EXTRACT in DuckDB/Snowflake) to slice right after the prefix.'],
    editorial: 'Handle the end-of-string case explicitly when no trailing delimiter space is present.',
  },
  {
    id: 'SQL-P21',
    title: 'Nested Subquery for Latest Record',
    company: 'DoorDash',
    difficulty: 'Medium',
    topic: 'Subqueries',
    prompt: 'Return driver_id, status, and updated_at of the latest status record per driver_id, ordered by driver_id.',
    tables: ['p_driver_status'],
    datasets: [{ name: 'p_driver_status', description: 'Driver heartbeat log', columns: [{ name: 'driver_id', type: 'INTEGER', role: 'Key' }, { name: 'status', type: 'TEXT', role: 'Input' }, { name: 'updated_at', type: 'TEXT', role: 'Timestamp' }], sampleRows: [[1, 'idle', '2026-04-01 09:00:00'], [1, 'delivering', '2026-04-01 10:00:00'], [2, 'offline', '2026-04-01 08:00:00']] }],
    solution: `SELECT d.driver_id, d.status, d.updated_at FROM p_driver_status d INNER JOIN (SELECT driver_id, MAX(updated_at) AS max_ts FROM p_driver_status GROUP BY driver_id) m ON d.driver_id = m.driver_id AND d.updated_at = m.max_ts ORDER BY d.driver_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_driver_status; CREATE TABLE p_driver_status (driver_id INTEGER, status TEXT, updated_at TEXT);
       INSERT INTO p_driver_status VALUES (1,'idle','2026-04-01 09:00:00'); INSERT INTO p_driver_status VALUES (1,'delivering','2026-04-01 10:00:00'); INSERT INTO p_driver_status VALUES (2,'offline','2026-04-01 08:00:00');`,
      `DROP TABLE IF EXISTS p_driver_status; CREATE TABLE p_driver_status (driver_id INTEGER, status TEXT, updated_at TEXT);
       INSERT INTO p_driver_status VALUES (3,'a','2026-01-01 00:00:00'); INSERT INTO p_driver_status VALUES (3,'b','2026-01-02 00:00:00'); INSERT INTO p_driver_status VALUES (4,'c','2026-01-01 12:00:00');`,
      `DROP TABLE IF EXISTS p_driver_status; CREATE TABLE p_driver_status (driver_id INTEGER, status TEXT, updated_at TEXT);
       INSERT INTO p_driver_status VALUES (9,'online','2026-04-05 12:00:00');`,
    ],
    hints: ['Join the table back to (SELECT driver_id, MAX(updated_at) ... GROUP BY driver_id).'],
    editorial: 'Prefer ROW_NUMBER() if duplicate timestamps can exist for the same driver.',
  },
  {
    id: 'SQL-P22',
    title: 'Window Function for Moving Average',
    company: 'DeutscheBank',
    difficulty: 'Medium',
    topic: 'Window Functions',
    prompt: 'Compute a 3-day moving average (current row plus 2 preceding rows) of close_price rounded to 2 decimals, ordered by trade_date.',
    tables: ['p_stocks'],
    datasets: [{ name: 'p_stocks', description: 'Stock closes', columns: [{ name: 'trade_date', type: 'TEXT', role: 'Timestamp' }, { name: 'close_price', type: 'REAL', role: 'Metric' }], sampleRows: [['2026-04-01', 10], ['2026-04-02', 20], ['2026-04-03', 30], ['2026-04-04', 40]] }],
    solution: `SELECT trade_date, ROUND(AVG(close_price) OVER (ORDER BY trade_date ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS ma_3d FROM p_stocks ORDER BY trade_date;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_stocks; CREATE TABLE p_stocks (trade_date TEXT, close_price REAL);
       INSERT INTO p_stocks VALUES ('2026-04-01',10); INSERT INTO p_stocks VALUES ('2026-04-02',20); INSERT INTO p_stocks VALUES ('2026-04-03',30); INSERT INTO p_stocks VALUES ('2026-04-04',40);`,
      `DROP TABLE IF EXISTS p_stocks; CREATE TABLE p_stocks (trade_date TEXT, close_price REAL);
       INSERT INTO p_stocks VALUES ('2026-04-01',100); INSERT INTO p_stocks VALUES ('2026-04-02',105); INSERT INTO p_stocks VALUES ('2026-04-03',110);`,
      `DROP TABLE IF EXISTS p_stocks; CREATE TABLE p_stocks (trade_date TEXT, close_price REAL);
       INSERT INTO p_stocks VALUES ('2026-04-01',55);`,
    ],
    hints: ['Use ROWS BETWEEN 2 PRECEDING AND CURRENT ROW.'],
    editorial: 'SQL automatically shrinks the window frame for the first two rows where fewer than 2 preceding rows exist.',
  },
  {
    id: 'SQL-P23',
    title: 'Re-enrollment Rate Calculator',
    company: 'Google',
    difficulty: 'Hard',
    topic: 'Cohorts',
    prompt: 'Calculate the percentage of students enrolled in term 2025 who also re-enrolled in term 2026, rounded to 2 decimal places.',
    tables: ['p_enrollments'],
    datasets: [{ name: 'p_enrollments', description: 'Term enrollments', columns: [{ name: 'student_id', type: 'INTEGER', role: 'Key' }, { name: 'term', type: 'INTEGER', role: 'Timestamp' }], sampleRows: [[1, 2025], [1, 2026], [2, 2025], [3, 2026]] }],
    solution: `WITH t25 AS (SELECT DISTINCT student_id FROM p_enrollments WHERE term = 2025), t26 AS (SELECT DISTINCT student_id FROM p_enrollments WHERE term = 2026) SELECT ROUND(COUNT(t26.student_id) * 100.0 / NULLIF(COUNT(t25.student_id), 0), 2) AS reenrollment_pct FROM t25 LEFT JOIN t26 ON t25.student_id = t26.student_id;`,
    orderSensitive: false,
    setups: [
      `DROP TABLE IF EXISTS p_enrollments; CREATE TABLE p_enrollments (student_id INTEGER, term INTEGER);
       INSERT INTO p_enrollments VALUES (1,2025); INSERT INTO p_enrollments VALUES (1,2026); INSERT INTO p_enrollments VALUES (2,2025); INSERT INTO p_enrollments VALUES (3,2026);`,
      `DROP TABLE IF EXISTS p_enrollments; CREATE TABLE p_enrollments (student_id INTEGER, term INTEGER);
       INSERT INTO p_enrollments VALUES (1,2025); INSERT INTO p_enrollments VALUES (1,2025); INSERT INTO p_enrollments VALUES (1,2026); INSERT INTO p_enrollments VALUES (2,2025); INSERT INTO p_enrollments VALUES (2,2026);`,
      `DROP TABLE IF EXISTS p_enrollments; CREATE TABLE p_enrollments (student_id INTEGER, term INTEGER);
       INSERT INTO p_enrollments VALUES (1,2026);`,
    ],
    hints: ['Deduplicate student_id per term before LEFT JOINing 2025 to 2026.'],
    editorial: 'COUNT(t26.student_id) ignores unmatched NULL rows, yielding exact retention rate.',
  },
  {
    id: 'SQL-P24',
    title: 'String Pattern Matching Using LIKE',
    company: 'Apple',
    difficulty: 'Easy',
    topic: 'Filtering',
    prompt: 'Select id and email of users whose email ends with "@apple.com" (case-insensitive), ordered by id.',
    tables: ['p_emails'],
    datasets: [{ name: 'p_emails', description: 'User emails', columns: [{ name: 'id', type: 'INTEGER', role: 'PK' }, { name: 'email', type: 'TEXT', role: 'Input' }], sampleRows: [[1, 'ada@apple.com'], [2, 'bob@other.com'], [3, 'CAT@APPLE.COM']] }],
    solution: `SELECT id, email FROM p_emails WHERE LOWER(email) LIKE '%@apple.com' ORDER BY id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_emails; CREATE TABLE p_emails (id INTEGER, email TEXT);
       INSERT INTO p_emails VALUES (1,'ada@apple.com'); INSERT INTO p_emails VALUES (2,'bob@other.com'); INSERT INTO p_emails VALUES (3,'CAT@APPLE.COM');`,
      `DROP TABLE IF EXISTS p_emails; CREATE TABLE p_emails (id INTEGER, email TEXT);
       INSERT INTO p_emails VALUES (1,'a@apple.com.fake'); INSERT INTO p_emails VALUES (2,'b@apple.com');`,
      `DROP TABLE IF EXISTS p_emails; CREATE TABLE p_emails (id INTEGER, email TEXT);
       INSERT INTO p_emails VALUES (1,'nobody@gmail.com');`,
    ],
    hints: ['Use LOWER(email) LIKE \'%@apple.com\' for portable case-insensitive suffix matching.'],
    editorial: 'Note that trailing % is omitted so spoofed domains like @apple.com.fake are excluded.',
  },
  {
    id: 'SQL-P25',
    title: 'Customer Order Aggregation',
    company: 'BMW',
    difficulty: 'Easy',
    topic: 'Aggregations',
    prompt: 'Compute total_orders and total_spend per customer_id, ordered by total_spend desc, customer_id asc.',
    tables: ['p_bmw_orders'],
    datasets: [{ name: 'p_bmw_orders', description: 'Orders', columns: [{ name: 'order_id', type: 'INTEGER', role: 'PK' }, { name: 'customer_id', type: 'INTEGER', role: 'Key' }, { name: 'amount', type: 'REAL', role: 'Metric' }], sampleRows: [[1, 10, 500], [2, 10, 700], [3, 20, 400]] }],
    solution: `SELECT customer_id, COUNT(*) AS total_orders, ROUND(SUM(amount), 2) AS total_spend FROM p_bmw_orders GROUP BY customer_id ORDER BY total_spend DESC, customer_id ASC;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_bmw_orders; CREATE TABLE p_bmw_orders (order_id INTEGER, customer_id INTEGER, amount REAL);
       INSERT INTO p_bmw_orders VALUES (1,10,500); INSERT INTO p_bmw_orders VALUES (2,10,700); INSERT INTO p_bmw_orders VALUES (3,20,400);`,
      `DROP TABLE IF EXISTS p_bmw_orders; CREATE TABLE p_bmw_orders (order_id INTEGER, customer_id INTEGER, amount REAL);
       INSERT INTO p_bmw_orders VALUES (1,2,100); INSERT INTO p_bmw_orders VALUES (2,1,100);`,
      `DROP TABLE IF EXISTS p_bmw_orders; CREATE TABLE p_bmw_orders (order_id INTEGER, customer_id INTEGER, amount REAL);
       INSERT INTO p_bmw_orders VALUES (1,99,0);`,
    ],
    hints: ['Group by customer_id and tie-break ordering with customer_id ASC.'],
    editorial: 'Always specify deterministic tie-breakers on aggregated leaderboards.',
  },
  {
    id: 'SQL-P26',
    title: 'SQL JOIN with Pandas Data Processing and CSV Export',
    company: 'Intel',
    difficulty: 'Medium',
    topic: 'Local / Hybrid ETL',
    executionFlag: 'Local / Hybrid',
    displayNote: 'Local / Hybrid: SQL JOIN executes live in DuckDB-WASM/sql.js; Pandas CSV export step is documented in the Editorial.',
    prompt: 'Execute the core SQL JOIN returning region and total_qty per region from p_shipments joined to p_warehouses (ordered by region).',
    tables: ['p_shipments', 'p_warehouses'],
    datasets: [
      { name: 'p_shipments', description: 'Shipments', columns: [{ name: 'ship_id', type: 'INTEGER', role: 'PK' }, { name: 'wh_id', type: 'INTEGER', role: 'FK' }, { name: 'qty', type: 'INTEGER', role: 'Metric' }], sampleRows: [[1, 1, 10], [2, 2, 25], [3, 1, 15]] },
      { name: 'p_warehouses', description: 'Warehouses', columns: [{ name: 'wh_id', type: 'INTEGER', role: 'PK' }, { name: 'region', type: 'TEXT', role: 'Input' }], sampleRows: [[1, 'US-West'], [2, 'EU-Central']] },
    ],
    solution: `SELECT w.region, SUM(s.qty) AS total_qty FROM p_shipments s INNER JOIN p_warehouses w ON s.wh_id = w.wh_id GROUP BY w.region ORDER BY w.region;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_shipments; DROP TABLE IF EXISTS p_warehouses; CREATE TABLE p_shipments (ship_id INTEGER, wh_id INTEGER, qty INTEGER); CREATE TABLE p_warehouses (wh_id INTEGER, region TEXT);
       INSERT INTO p_shipments VALUES (1,1,10); INSERT INTO p_shipments VALUES (2,2,25); INSERT INTO p_shipments VALUES (3,1,15); INSERT INTO p_warehouses VALUES (1,'US-West'); INSERT INTO p_warehouses VALUES (2,'EU-Central');`,
      `DROP TABLE IF EXISTS p_shipments; DROP TABLE IF EXISTS p_warehouses; CREATE TABLE p_shipments (ship_id INTEGER, wh_id INTEGER, qty INTEGER); CREATE TABLE p_warehouses (wh_id INTEGER, region TEXT);
       INSERT INTO p_shipments VALUES (1,1,5); INSERT INTO p_shipments VALUES (2,1,5); INSERT INTO p_warehouses VALUES (1,'APAC');`,
      `DROP TABLE IF EXISTS p_shipments; DROP TABLE IF EXISTS p_warehouses; CREATE TABLE p_shipments (ship_id INTEGER, wh_id INTEGER, qty INTEGER); CREATE TABLE p_warehouses (wh_id INTEGER, region TEXT);
       INSERT INTO p_shipments VALUES (1,9,99); INSERT INTO p_warehouses VALUES (1,'US-East');`,
    ],
    hints: ['In production Python: pd.read_sql(query, conn).to_csv("out.csv", index=False).'],
    editorial: 'Push JOIN and SUM into SQL first to minimize DataFrame memory before calling .to_csv(..., index=False) in Pandas.',
  },
  {
    id: 'SQL-P27',
    title: 'Insert New Records into SQLite Database from CSV',
    company: 'Visa',
    difficulty: 'Medium',
    topic: 'Local / Hybrid ETL',
    executionFlag: 'Local / Hybrid',
    displayNote: 'Local / Hybrid: Verify deduplicated target table state in SQL; bulk executemany/CSV load runs in local Python.',
    prompt: 'Given staging table p_csv_stage and target table p_txn_target, select the new records (id not yet present in target) ordered by id.',
    tables: ['p_csv_stage', 'p_txn_target'],
    datasets: [
      { name: 'p_csv_stage', description: 'Incoming CSV rows', columns: [{ name: 'id', type: 'INTEGER', role: 'PK' }, { name: 'amount', type: 'REAL', role: 'Metric' }], sampleRows: [[1, 10], [2, 20], [3, 30]] },
      { name: 'p_txn_target', description: 'Existing DB rows', columns: [{ name: 'id', type: 'INTEGER', role: 'PK' }, { name: 'amount', type: 'REAL', role: 'Metric' }], sampleRows: [[1, 10]] },
    ],
    solution: `SELECT s.id, s.amount FROM p_csv_stage s LEFT JOIN p_txn_target t ON s.id = t.id WHERE t.id IS NULL ORDER BY s.id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_csv_stage; DROP TABLE IF EXISTS p_txn_target; CREATE TABLE p_csv_stage (id INTEGER, amount REAL); CREATE TABLE p_txn_target (id INTEGER, amount REAL);
       INSERT INTO p_csv_stage VALUES (1,10); INSERT INTO p_csv_stage VALUES (2,20); INSERT INTO p_csv_stage VALUES (3,30); INSERT INTO p_txn_target VALUES (1,10);`,
      `DROP TABLE IF EXISTS p_csv_stage; DROP TABLE IF EXISTS p_txn_target; CREATE TABLE p_csv_stage (id INTEGER, amount REAL); CREATE TABLE p_txn_target (id INTEGER, amount REAL);
       INSERT INTO p_csv_stage VALUES (10,50); INSERT INTO p_csv_stage VALUES (11,60); INSERT INTO p_txn_target VALUES (10,50); INSERT INTO p_txn_target VALUES (11,60);`,
      `DROP TABLE IF EXISTS p_csv_stage; DROP TABLE IF EXISTS p_txn_target; CREATE TABLE p_csv_stage (id INTEGER, amount REAL); CREATE TABLE p_txn_target (id INTEGER, amount REAL);
       INSERT INTO p_csv_stage VALUES (5,99.5);`,
    ],
    hints: ['Anti-join staging to target so re-runs stay idempotent (or use INSERT OR IGNORE / executemany).'],
    editorial: 'Idempotent CSV ingestion always separates new keys from existing primary keys inside a single transaction.',
  },
  {
    id: 'SQL-P28',
    title: 'Aggregate SQL Query Results with Pandas and Export to Excel',
    company: 'Meta',
    difficulty: 'Medium',
    topic: 'Local / Hybrid ETL',
    executionFlag: 'Local / Hybrid',
    displayNote: 'Local / Hybrid: Verify aggregated SQL extract locally; openpyxl .to_excel() export runs locally.',
    prompt: 'Produce the monthly revenue summary (month_key, total_rev rounded to 2 decimals) from p_meta_sales ordered by month_key.',
    tables: ['p_meta_sales'],
    datasets: [{ name: 'p_meta_sales', description: 'Sales ledger', columns: [{ name: 'month_key', type: 'TEXT', role: 'Timestamp' }, { name: 'revenue', type: 'REAL', role: 'Metric' }], sampleRows: [['2026-01', 100.5], ['2026-01', 49.5], ['2026-02', 200.0]] }],
    solution: `SELECT month_key, ROUND(SUM(revenue), 2) AS total_rev FROM p_meta_sales GROUP BY month_key ORDER BY month_key;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_meta_sales; CREATE TABLE p_meta_sales (month_key TEXT, revenue REAL);
       INSERT INTO p_meta_sales VALUES ('2026-01',100.5); INSERT INTO p_meta_sales VALUES ('2026-01',49.5); INSERT INTO p_meta_sales VALUES ('2026-02',200.0);`,
      `DROP TABLE IF EXISTS p_meta_sales; CREATE TABLE p_meta_sales (month_key TEXT, revenue REAL);
       INSERT INTO p_meta_sales VALUES ('2026-03',10); INSERT INTO p_meta_sales VALUES ('2026-01',20); INSERT INTO p_meta_sales VALUES ('2026-03',15);`,
      `DROP TABLE IF EXISTS p_meta_sales; CREATE TABLE p_meta_sales (month_key TEXT, revenue REAL);
       INSERT INTO p_meta_sales VALUES ('2026-06',0);`,
    ],
    hints: ['Aggregate in SQL, then write Excel sheets via pd.ExcelWriter(path, engine="openpyxl").'],
    editorial: 'Always push GROUP BY into the database engine before exporting formatted summary tabs to Excel.',
  },
  {
    id: 'SQL-P29',
    title: 'Merge Employee and Department Records',
    company: 'Anthropic',
    difficulty: 'Easy',
    topic: 'Joins',
    prompt: 'Return every employee with their department name, displaying \'Unassigned\' when dept_id has no matching department. Order by emp_id.',
    tables: ['p_anth_emp', 'p_anth_dept'],
    datasets: [
      { name: 'p_anth_emp', description: 'Employees', columns: [{ name: 'emp_id', type: 'INTEGER', role: 'PK' }, { name: 'emp_name', type: 'TEXT', role: 'Input' }, { name: 'dept_id', type: 'INTEGER', role: 'FK', nullable: true }], sampleRows: [[1, 'Ada', 10], [2, 'Lin', null]] },
      { name: 'p_anth_dept', description: 'Departments', columns: [{ name: 'dept_id', type: 'INTEGER', role: 'PK' }, { name: 'dept_name', type: 'TEXT', role: 'Input' }], sampleRows: [[10, 'Research']] },
    ],
    solution: `SELECT e.emp_id, e.emp_name, COALESCE(d.dept_name, 'Unassigned') AS dept_name FROM p_anth_emp e LEFT JOIN p_anth_dept d ON e.dept_id = d.dept_id ORDER BY e.emp_id;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_anth_emp; DROP TABLE IF EXISTS p_anth_dept; CREATE TABLE p_anth_emp (emp_id INTEGER, emp_name TEXT, dept_id INTEGER); CREATE TABLE p_anth_dept (dept_id INTEGER, dept_name TEXT);
       INSERT INTO p_anth_emp VALUES (1,'Ada',10); INSERT INTO p_anth_emp VALUES (2,'Lin',NULL); INSERT INTO p_anth_dept VALUES (10,'Research');`,
      `DROP TABLE IF EXISTS p_anth_emp; DROP TABLE IF EXISTS p_anth_dept; CREATE TABLE p_anth_emp (emp_id INTEGER, emp_name TEXT, dept_id INTEGER); CREATE TABLE p_anth_dept (dept_id INTEGER, dept_name TEXT);
       INSERT INTO p_anth_emp VALUES (1,'A',99); INSERT INTO p_anth_emp VALUES (2,'B',10); INSERT INTO p_anth_dept VALUES (10,'Infra');`,
      `DROP TABLE IF EXISTS p_anth_emp; DROP TABLE IF EXISTS p_anth_dept; CREATE TABLE p_anth_emp (emp_id INTEGER, emp_name TEXT, dept_id INTEGER); CREATE TABLE p_anth_dept (dept_id INTEGER, dept_name TEXT);
       INSERT INTO p_anth_emp VALUES (1,'Solo',NULL);`,
    ],
    hints: ['LEFT JOIN preserves employees without a matching department; COALESCE labels NULLs.'],
    editorial: 'Use LEFT JOIN whenever dimension mismatches must remain visible in reporting.',
  },
  {
    id: 'SQL-P30',
    title: 'Sequence Products by Price',
    company: 'GoDaddy',
    difficulty: 'Easy',
    topic: 'Window Functions',
    prompt: 'Assign a unique sequential number price_seq starting at 1 ordered by price ascending, product_id ascending.',
    tables: ['p_gd_products'],
    datasets: [{ name: 'p_gd_products', description: 'Products', columns: [{ name: 'product_id', type: 'INTEGER', role: 'PK' }, { name: 'price', type: 'REAL', role: 'Metric' }], sampleRows: [[1, 30], [2, 10], [3, 10]] }],
    solution: `SELECT product_id, price, ROW_NUMBER() OVER (ORDER BY price ASC, product_id ASC) AS price_seq FROM p_gd_products ORDER BY price_seq;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_gd_products; CREATE TABLE p_gd_products (product_id INTEGER, price REAL);
       INSERT INTO p_gd_products VALUES (1,30); INSERT INTO p_gd_products VALUES (2,10); INSERT INTO p_gd_products VALUES (3,10);`,
      `DROP TABLE IF EXISTS p_gd_products; CREATE TABLE p_gd_products (product_id INTEGER, price REAL);
       INSERT INTO p_gd_products VALUES (9,5); INSERT INTO p_gd_products VALUES (4,5); INSERT INTO p_gd_products VALUES (1,99);`,
      `DROP TABLE IF EXISTS p_gd_products; CREATE TABLE p_gd_products (product_id INTEGER, price REAL);
       INSERT INTO p_gd_products VALUES (1,42);`,
    ],
    hints: ['ROW_NUMBER() always returns distinct sequential integers.'],
    editorial: 'Always include product_id in ORDER BY so ties produce reproducible sequence numbers.',
  },
  {
    id: 'SQL-P31',
    title: 'Top Categories by Average Price',
    company: 'Samsung',
    difficulty: 'Medium',
    topic: 'Aggregations',
    prompt: 'Return the top 2 categories by average product price (rounded to 2 decimals), ordered by avg_price desc, category asc.',
    tables: ['p_sam_products'],
    datasets: [{ name: 'p_sam_products', description: 'Product catalog', columns: [{ name: 'category', type: 'TEXT', role: 'Key' }, { name: 'price', type: 'REAL', role: 'Metric' }], sampleRows: [['TV', 900], ['TV', 1100], ['Phone', 700], ['Accessory', 30]] }],
    solution: `SELECT category, ROUND(AVG(price), 2) AS avg_price FROM p_sam_products GROUP BY category ORDER BY avg_price DESC, category ASC LIMIT 2;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_sam_products; CREATE TABLE p_sam_products (category TEXT, price REAL);
       INSERT INTO p_sam_products VALUES ('TV',900); INSERT INTO p_sam_products VALUES ('TV',1100); INSERT INTO p_sam_products VALUES ('Phone',700); INSERT INTO p_sam_products VALUES ('Accessory',30);`,
      `DROP TABLE IF EXISTS p_sam_products; CREATE TABLE p_sam_products (category TEXT, price REAL);
       INSERT INTO p_sam_products VALUES ('B',500); INSERT INTO p_sam_products VALUES ('A',500); INSERT INTO p_sam_products VALUES ('C',100);`,
      `DROP TABLE IF EXISTS p_sam_products; CREATE TABLE p_sam_products (category TEXT, price REAL);
       INSERT INTO p_sam_products VALUES ('Solo',250);`,
    ],
    hints: ['Group by category, compute ROUND(AVG(price), 2), order descending, and LIMIT 2.'],
    editorial: 'Tie-breaking alphabetically makes LIMIT 2 deterministic across engines.',
  },
  {
    id: 'SQL-P32',
    title: 'Export SQLite Database to Parquet Format with Metadata',
    company: 'GitLab',
    difficulty: 'Hard',
    topic: 'Local / Hybrid ETL',
    executionFlag: 'Local / Hybrid',
    displayNote: 'Local / Hybrid: Validate schema/row-count metadata query in SQL; PyArrow Parquet writer runs locally.',
    prompt: 'Produce the export metadata summary (row_count, min_id, max_id, null_amounts) for table p_export_events prior to writing Parquet.',
    tables: ['p_export_events'],
    datasets: [{ name: 'p_export_events', description: 'Export source table', columns: [{ name: 'id', type: 'INTEGER', role: 'PK' }, { name: 'amount', type: 'REAL', role: 'Metric', nullable: true }], sampleRows: [[1, 10], [2, null], [3, 30]] }],
    solution: `SELECT COUNT(*) AS row_count, MIN(id) AS min_id, MAX(id) AS max_id, SUM(CASE WHEN amount IS NULL THEN 1 ELSE 0 END) AS null_amounts FROM p_export_events;`,
    orderSensitive: false,
    setups: [
      `DROP TABLE IF EXISTS p_export_events; CREATE TABLE p_export_events (id INTEGER, amount REAL);
       INSERT INTO p_export_events VALUES (1,10); INSERT INTO p_export_events VALUES (2,NULL); INSERT INTO p_export_events VALUES (3,30);`,
      `DROP TABLE IF EXISTS p_export_events; CREATE TABLE p_export_events (id INTEGER, amount REAL);
       INSERT INTO p_export_events VALUES (10,1); INSERT INTO p_export_events VALUES (20,2); INSERT INTO p_export_events VALUES (30,3);`,
      `DROP TABLE IF EXISTS p_export_events; CREATE TABLE p_export_events (id INTEGER, amount REAL);
       INSERT INTO p_export_events VALUES (1,NULL);`,
    ],
    hints: ['Attach row_count and source checksums into Parquet schema metadata using pyarrow.Table.replace_schema_metadata().'],
    editorial: 'Capturing row counts and null checks pre-export makes downstream Parquet ingestion audits instant.',
  },
  {
    id: 'SQL-P33',
    title: 'Combine Data from Multiple Sources into Unified Report',
    company: 'Vercel',
    difficulty: 'Hard',
    topic: 'Local / Hybrid ETL',
    executionFlag: 'Local / Hybrid',
    displayNote: 'Local / Hybrid: Unified UNION ALL SQL query runs live locally; multi-connector ingestion runs in Python.',
    prompt: 'Combine p_web_rev and p_api_rev using UNION ALL, label source (\'web\' or \'api\'), and aggregate total_revenue per source ordered by source.',
    tables: ['p_web_rev', 'p_api_rev'],
    datasets: [
      { name: 'p_web_rev', description: 'Web revenue', columns: [{ name: 'amount', type: 'REAL', role: 'Metric' }], sampleRows: [[100], [50]] },
      { name: 'p_api_rev', description: 'API revenue', columns: [{ name: 'amount', type: 'REAL', role: 'Metric' }], sampleRows: [[200], [75]] },
    ],
    solution: `WITH combined AS (SELECT 'web' AS source, amount FROM p_web_rev UNION ALL SELECT 'api' AS source, amount FROM p_api_rev) SELECT source, ROUND(SUM(amount), 2) AS total_revenue FROM combined GROUP BY source ORDER BY source;`,
    orderSensitive: true,
    setups: [
      `DROP TABLE IF EXISTS p_web_rev; DROP TABLE IF EXISTS p_api_rev; CREATE TABLE p_web_rev (amount REAL); CREATE TABLE p_api_rev (amount REAL);
       INSERT INTO p_web_rev VALUES (100); INSERT INTO p_web_rev VALUES (50); INSERT INTO p_api_rev VALUES (200); INSERT INTO p_api_rev VALUES (75);`,
      `DROP TABLE IF EXISTS p_web_rev; DROP TABLE IF EXISTS p_api_rev; CREATE TABLE p_web_rev (amount REAL); CREATE TABLE p_api_rev (amount REAL);
       INSERT INTO p_web_rev VALUES (10); INSERT INTO p_web_rev VALUES (10); INSERT INTO p_api_rev VALUES (20);`,
      `DROP TABLE IF EXISTS p_web_rev; DROP TABLE IF EXISTS p_api_rev; CREATE TABLE p_web_rev (amount REAL); CREATE TABLE p_api_rev (amount REAL);
       INSERT INTO p_api_rev VALUES (42.5);`,
    ],
    hints: ['Use UNION ALL (never UNION) so identical dollar amounts are not accidentally deduplicated!'],
    editorial: 'UNION removes duplicate amounts across rows and corrupts revenue totals; UNION ALL preserves every transaction.',
  },
];
