import { ProblemDataset, ProblemTestCase } from './types';

export interface PySparkFixtureBundle {
  datasets: ProblemDataset[];
  testCases: ProblemTestCase[];
}

const ORDERS_DS: ProblemDataset = {
  name: 'orders_df',
  description: 'Transactional order DataFrame with currency status and discount.',
  columns: [
    { name: 'order_id', type: 'LongType', role: 'PK', nullable: false },
    { name: 'customer_id', type: 'LongType', role: 'FK', nullable: false },
    { name: 'country', type: 'StringType', role: 'Partition', nullable: true },
    { name: 'status', type: 'StringType', role: 'Input', nullable: false },
    { name: 'amount', type: 'DoubleType', role: 'Metric', nullable: true },
    { name: 'discount', type: 'DoubleType', role: 'Metric', nullable: true },
    { name: 'order_ts', type: 'TimestampType', role: 'Timestamp', nullable: false },
  ],
  sampleRows: [
    [1001, 1, 'India', 'completed', 160.0, 10.0, '2026-03-01 10:00:00'],
    [1002, 2, 'USA', 'completed', 340.0, null, '2026-03-01 10:15:00'],
    [1003, 3, 'USA', 'cancelled', 120.0, 0.0, '2026-03-01 11:00:00'],
    [1004, 1, 'India', 'completed', 0.0, 0.0, '2026-03-02 09:30:00'],
    [1005, 4, 'UK', 'completed', 220.0, 15.0, '2026-03-02 14:20:00'],
  ],
};

const EVENTS_DS: ProblemDataset = {
  name: 'events_df',
  description: 'Raw event stream containing duplicate event_ids and late arrivals.',
  columns: [
    { name: 'event_id', type: 'StringType', role: 'Key', nullable: false },
    { name: 'user_id', type: 'LongType', role: 'FK', nullable: false },
    { name: 'event_type', type: 'StringType', role: 'Input', nullable: false },
    { name: 'event_ts', type: 'TimestampType', role: 'Timestamp', nullable: false },
    { name: 'payload', type: 'StringType', role: 'Input', nullable: true },
  ],
  sampleRows: [
    ['evt-1', 10, 'click', '2026-03-01 10:00:00', '{"page":"/home"}'],
    ['evt-1', 10, 'click', '2026-03-01 10:00:05', '{"page":"/home","retry":1}'],
    ['evt-2', 11, 'purchase', '2026-03-01 10:02:00', '{"amount":99.5}'],
    ['evt-3', 10, 'view', '2026-03-01 10:45:00', '{"page":"/cart"}'],
  ],
};

const SALES_DS: ProblemDataset = {
  name: 'sales_df',
  description: 'Store/category daily sales DataFrame.',
  columns: [
    { name: 'sale_id', type: 'LongType', role: 'PK', nullable: false },
    { name: 'category', type: 'StringType', role: 'Partition', nullable: false },
    { name: 'product_id', type: 'LongType', role: 'FK', nullable: false },
    { name: 'sale_month', type: 'StringType', role: 'Timestamp', nullable: false },
    { name: 'revenue', type: 'DoubleType', role: 'Metric', nullable: false },
  ],
  sampleRows: [
    [1, 'Electronics', 101, '2026-01', 420.0],
    [2, 'Electronics', 102, '2026-01', 420.0],
    [3, 'Electronics', 108, '2026-02', 660.0],
    [4, 'Office', 104, '2026-01', 180.0],
    [5, 'Office', 105, '2026-02', 240.0],
  ],
};

const COUNTRY_DIM_DS: ProblemDataset = {
  name: 'country_dim_df',
  description: 'Small broadcastable country dimension lookup.',
  columns: [
    { name: 'country', type: 'StringType', role: 'PK', nullable: false },
    { name: 'region', type: 'StringType', role: 'Input', nullable: false },
    { name: 'currency', type: 'StringType', role: 'Input', nullable: false },
  ],
  sampleRows: [
    ['India', 'APAC', 'INR'],
    ['USA', 'NA', 'USD'],
    ['UK', 'EMEA', 'GBP'],
  ],
};

const CUSTOMERS_DS: ProblemDataset = {
  name: 'customers_df',
  description: 'Customer master DataFrame for anti-join / orphan checks.',
  columns: [
    { name: 'customer_id', type: 'LongType', role: 'PK', nullable: false },
    { name: 'customer_name', type: 'StringType', role: 'Input', nullable: false },
    { name: 'tier', type: 'StringType', role: 'Input', nullable: true },
  ],
  sampleRows: [
    [1, 'Asha Patel', 'Gold'],
    [2, 'Liam Chen', 'Platinum'],
    [4, 'Sofia Rossi', 'Gold'],
  ],
};

const DAILY_DS: ProblemDataset = {
  name: 'daily_df',
  description: 'Daily revenue time-series DataFrame ordered by date.',
  columns: [
    { name: 'dt', type: 'DateType', role: 'Timestamp', nullable: false },
    { name: 'store_id', type: 'LongType', role: 'Partition', nullable: false },
    { name: 'revenue', type: 'DoubleType', role: 'Metric', nullable: false },
  ],
  sampleRows: [
    ['2026-03-01', 1, 100.0],
    ['2026-03-02', 1, 140.0],
    ['2026-03-03', 1, 160.0],
    ['2026-03-04', 1, 200.0],
    ['2026-03-05', 1, 180.0],
  ],
};

const STREAM_DS: ProblemDataset = {
  name: 'stream_df',
  description: 'Structured Streaming micro-batch source with event_time watermark.',
  columns: [
    { name: 'event_id', type: 'StringType', role: 'Key', nullable: false },
    { name: 'region', type: 'StringType', role: 'Partition', nullable: false },
    { name: 'event_time', type: 'TimestampType', role: 'Timestamp', nullable: false },
    { name: 'ingested_at', type: 'TimestampType', role: 'Timestamp', nullable: false },
    { name: 'value', type: 'DoubleType', role: 'Metric', nullable: true },
  ],
  sampleRows: [
    ['s1', 'us-east', '2026-03-01 10:00:00', '2026-03-01 10:00:12', 42.5],
    ['s2', 'us-east', '2026-03-01 10:02:00', '2026-03-01 10:02:18', 18.0],
    ['s3', 'eu-west', '2026-03-01 09:40:00', '2026-03-01 10:05:00', 75.0],
  ],
};

const RAW_JSON_DS: ProblemDataset = {
  name: 'raw_df',
  description: 'Bronze landing DataFrame containing raw JSON strings or malformed rows.',
  columns: [
    { name: 'record_id', type: 'LongType', role: 'PK', nullable: false },
    { name: 'raw_json', type: 'StringType', role: 'Input', nullable: true },
    { name: 'ingested_ts', type: 'StringType', role: 'Timestamp', nullable: false },
  ],
  sampleRows: [
    [1, '{"order_id":101,"amount":45.5,"user_id":7}', '2026-03-01T10:00:00Z'],
    [2, '{"order_id":102,"amount":120.0,"user_id":9}', '2026-03-01T10:01:00Z'],
    [3, '{bad-json', '2026-03-01T10:02:00Z'],
  ],
};

const ARRAY_ORDERS_DS: ProblemDataset = {
  name: 'orders_df',
  description: 'Nested order DataFrame containing array of line-item structs.',
  columns: [
    { name: 'order_id', type: 'LongType', role: 'PK', nullable: false },
    { name: 'items', type: 'ArrayType<StructType>', role: 'Input', nullable: true },
  ],
  sampleRows: [
    [1001, '[{"sku":"A1","qty":2},{"sku":"B2","qty":1}]'],
    [1002, '[{"sku":"C3","qty":4}]'],
    [1003, '[]'],
  ],
};

const TRADES_DS: ProblemDataset = {
  name: 'trades_df',
  description: 'High-frequency financial trades requiring point-in-time FX lookup.',
  columns: [
    { name: 'trade_id', type: 'LongType', role: 'PK', nullable: false },
    { name: 'currency', type: 'StringType', role: 'Key', nullable: false },
    { name: 'trade_ts', type: 'TimestampType', role: 'Timestamp', nullable: false },
    { name: 'notional', type: 'DoubleType', role: 'Metric', nullable: false },
  ],
  sampleRows: [
    [1, 'EUR', '2026-03-01 09:05:00', 100000.0],
    [2, 'EUR', '2026-03-01 09:12:00', 250000.0],
    [3, 'GBP', '2026-03-01 09:15:00', 80000.0],
  ],
};

const FX_DS: ProblemDataset = {
  name: 'fx_rates_df',
  description: 'FX quote snapshots ordered by effective quote timestamp.',
  columns: [
    { name: 'currency', type: 'StringType', role: 'Key', nullable: false },
    { name: 'quote_ts', type: 'TimestampType', role: 'Timestamp', nullable: false },
    { name: 'rate_usd', type: 'DoubleType', role: 'Metric', nullable: false },
  ],
  sampleRows: [
    ['EUR', '2026-03-01 09:00:00', 1.08],
    ['EUR', '2026-03-01 09:10:00', 1.09],
    ['GBP', '2026-03-01 09:00:00', 1.27],
  ],
};

const EDGES_DS: ProblemDataset = {
  name: 'edges_df',
  description: 'Undirected graph edge list for connected components preprocessing.',
  columns: [
    { name: 'src', type: 'LongType', role: 'Key', nullable: false },
    { name: 'dst', type: 'LongType', role: 'Key', nullable: false },
  ],
  sampleRows: [
    [1, 2],
    [2, 3],
    [3, 1],
    [4, 5],
  ],
};

const DATES_DS: ProblemDataset = {
  name: 'dates_df',
  description: 'Daily partition landing log with missing delivery days.',
  columns: [
    { name: 'partition_date', type: 'DateType', role: 'Partition', nullable: false },
    { name: 'row_count', type: 'LongType', role: 'Metric', nullable: false },
  ],
  sampleRows: [
    ['2026-03-01', 12000],
    ['2026-03-02', 12450],
    ['2026-03-04', 11900],
    ['2026-03-05', 13100],
  ],
};

const GENERIC_DF_DS: ProblemDataset = {
  name: 'df',
  description: 'Input Spark DataFrame with mixed casing, duplicates, and null values.',
  columns: [
    { name: 'User ID', type: 'LongType', role: 'PK', nullable: true },
    { name: 'Country Code', type: 'StringType', role: 'Input', nullable: true },
    { name: 'Event Ts', type: 'StringType', role: 'Timestamp', nullable: true },
    { name: 'Order Amount', type: 'DoubleType', role: 'Metric', nullable: true },
  ],
  sampleRows: [
    [1, 'US', '2026-03-01 10:00:00', 120.5],
    [1, 'US', '2026-03-01 10:00:00', 120.5],
    [null, 'IN', '2026-03-02 12:30:00', 80.0],
    [2, 'UK', '2026-03-03 08:15:00', null],
  ],
};

const CIDR_DS: ProblemDataset = {
  name: 'cidr_df',
  description: 'IPv4 range lookup table for network/geo enrichment.',
  columns: [
    { name: 'start_ip', type: 'LongType', role: 'Key', nullable: false },
    { name: 'end_ip', type: 'LongType', role: 'Key', nullable: false },
    { name: 'bucket', type: 'LongType', role: 'Partition', nullable: false },
    { name: 'asn', type: 'StringType', role: 'Output', nullable: false },
  ],
  sampleRows: [
    [167772160, 167772415, 10, 'AS15169'],
    [167772416, 167772671, 10, 'AS16509'],
    [167772672, 167772927, 11, 'AS8075'],
  ],
};

const SPECIFIC: Record<string, PySparkFixtureBundle> = {
  'SPARK-001': {
    datasets: [ORDERS_DS],
    testCases: [
      {
        id: 'SPARK-001-TC1',
        label: 'Happy Path',
        description: 'Filters status == "completed" and amount > 0 with column pruning.',
        inputData: { orders_df: ORDERS_DS.sampleRows },
        expectedColumns: ['order_id', 'customer_id', 'amount'],
        expectedRowsOrValue: [[1001, 1, 160.0], [1002, 2, 340.0], [1005, 4, 220.0]],
        orderSensitive: false,
      },
      {
        id: 'SPARK-001-TC2',
        label: 'Scale/Tie',
        description: 'Multiple completed orders for same customer_id with equal positive amounts.',
        inputData: { orders_df: [[2001, 9, 'USA', 'completed', 200.0, 0.0, '2026-03-03 10:00:00'], [2002, 9, 'USA', 'completed', 200.0, 5.0, '2026-03-03 10:05:00']] },
        expectedColumns: ['order_id', 'customer_id', 'amount'],
        expectedRowsOrValue: [[2001, 9, 200.0], [2002, 9, 200.0]],
        orderSensitive: false,
      },
      {
        id: 'SPARK-001-TC3',
        label: 'Edge Cases',
        description: 'Drops zero, negative, NULL amounts and non-completed statuses.',
        inputData: { orders_df: [[3001, 1, 'India', 'completed', 0.0, 0.0, '2026-03-04 09:00:00'], [3002, 2, 'USA', 'completed', null, 0.0, '2026-03-04 09:05:00'], [3003, 3, 'UK', 'refunded', 99.0, 0.0, '2026-03-04 09:10:00']] },
        expectedColumns: ['order_id', 'customer_id', 'amount'],
        expectedRowsOrValue: [],
        orderSensitive: false,
      },
    ],
  },
  'SPARK-002': {
    datasets: [EVENTS_DS],
    testCases: [
      {
        id: 'SPARK-002-TC1',
        label: 'Happy Path',
        description: 'Keeps the latest record per event_id using row_number() DESC.',
        inputData: { events_df: EVENTS_DS.sampleRows },
        expectedColumns: ['event_id', 'user_id', 'event_type', 'event_ts'],
        expectedRowsOrValue: [['evt-1', 10, 'click', '2026-03-01 10:00:05'], ['evt-2', 11, 'purchase', '2026-03-01 10:02:00'], ['evt-3', 10, 'view', '2026-03-01 10:45:00']],
        orderSensitive: false,
      },
      {
        id: 'SPARK-002-TC2',
        label: 'Scale/Tie',
        description: 'Exact timestamp tie on same event_id emits exactly 1 row.',
        inputData: { events_df: [['evt-9', 4, 'click', '2026-03-02 12:00:00', '{"v":1}'], ['evt-9', 4, 'click', '2026-03-02 12:00:00', '{"v":2}']] },
        expectedColumns: ['event_id', 'user_id', 'event_type', 'event_ts'],
        expectedRowsOrValue: [['evt-9', 4, 'click', '2026-03-02 12:00:00']],
        orderSensitive: false,
      },
      {
        id: 'SPARK-002-TC3',
        label: 'Edge Cases',
        description: 'Single-row partition remains intact without dropping.',
        inputData: { events_df: [['evt-only', 99, 'view', '2026-03-03 00:00:00', null]] },
        expectedColumns: ['event_id', 'user_id', 'event_type', 'event_ts'],
        expectedRowsOrValue: [['evt-only', 99, 'view', '2026-03-03 00:00:00']],
        orderSensitive: false,
      },
    ],
  },
  'SPARK-003': {
    datasets: [ORDERS_DS],
    testCases: [
      {
        id: 'SPARK-003-TC1',
        label: 'Happy Path',
        description: 'Aggregates sum(amount) grouped by country.',
        inputData: { orders_df: ORDERS_DS.sampleRows },
        expectedColumns: ['country', 'total_revenue'],
        expectedRowsOrValue: [['USA', 460.0], ['UK', 220.0], ['India', 160.0]],
        orderSensitive: true,
      },
      {
        id: 'SPARK-003-TC2',
        label: 'Scale/Tie',
        description: 'Tied country totals sorted deterministically.',
        inputData: { orders_df: [[1, 1, 'Germany', 'completed', 200.0, 0.0, '2026-03-01 10:00:00'], [2, 2, 'France', 'completed', 200.0, 0.0, '2026-03-01 10:00:00']] },
        expectedColumns: ['country', 'total_revenue'],
        expectedRowsOrValue: [['France', 200.0], ['Germany', 200.0]],
        orderSensitive: false,
      },
      {
        id: 'SPARK-003-TC3',
        label: 'Edge Cases',
        description: 'NULL country rows grouped or filtered cleanly without crashing.',
        inputData: { orders_df: [[1, 1, null, 'completed', 50.0, 0.0, '2026-03-01 10:00:00'], [2, 2, 'India', 'completed', null, 0.0, '2026-03-01 10:00:00']] },
        expectedColumns: ['country', 'total_revenue'],
        expectedRowsOrValue: [[null, 50.0], ['India', null]],
        orderSensitive: false,
      },
    ],
  },
  'SPARK-004': {
    datasets: [ORDERS_DS],
    testCases: [
      {
        id: 'SPARK-004-TC1',
        label: 'Happy Path',
        description: 'Replaces NULL discount values with 0.0.',
        inputData: { orders_df: [[1001, 1, 'India', 'completed', 160.0, 10.0, '2026-03-01 10:00:00'], [1002, 2, 'USA', 'completed', 340.0, null, '2026-03-01 10:15:00']] },
        expectedColumns: ['order_id', 'amount', 'discount'],
        expectedRowsOrValue: [[1001, 160.0, 10.0], [1002, 340.0, 0.0]],
        orderSensitive: false,
      },
      {
        id: 'SPARK-004-TC2',
        label: 'Scale/Tie',
        description: 'All rows non-null pass through unchanged.',
        inputData: { orders_df: [[2001, 1, 'UK', 'completed', 90.0, 5.0, '2026-03-02 10:00:00'], [2002, 2, 'UK', 'completed', 90.0, 5.0, '2026-03-02 10:00:00']] },
        expectedColumns: ['order_id', 'amount', 'discount'],
        expectedRowsOrValue: [[2001, 90.0, 5.0], [2002, 90.0, 5.0]],
        orderSensitive: false,
      },
      {
        id: 'SPARK-004-TC3',
        label: 'Edge Cases',
        description: 'Every discount is NULL; outputs 0.0 without altering amount.',
        inputData: { orders_df: [[3001, 1, 'USA', 'completed', 50.0, null, '2026-03-03 10:00:00']] },
        expectedColumns: ['order_id', 'amount', 'discount'],
        expectedRowsOrValue: [[3001, 50.0, 0.0]],
        orderSensitive: false,
      },
    ],
  },
  'SPARK-005': {
    datasets: [ORDERS_DS, COUNTRY_DIM_DS],
    testCases: [
      {
        id: 'SPARK-005-TC1',
        label: 'Happy Path',
        description: 'Broadcast-joins orders_df with country_dim_df avoiding shuffle.',
        inputData: { orders_df: ORDERS_DS.sampleRows.slice(0, 2), country_dim_df: COUNTRY_DIM_DS.sampleRows },
        expectedColumns: ['order_id', 'country', 'region', 'currency', 'amount'],
        expectedRowsOrValue: [[1001, 'India', 'APAC', 'INR', 160.0], [1002, 'USA', 'NA', 'USD', 340.0]],
        orderSensitive: false,
      },
      {
        id: 'SPARK-005-TC2',
        label: 'Scale/Tie',
        description: 'Multiple fact rows matching the same broadcast dimension key.',
        inputData: { orders_df: [[1, 1, 'USA', 'completed', 100.0, 0.0, '2026-03-01 10:00:00'], [2, 2, 'USA', 'completed', 200.0, 0.0, '2026-03-01 10:05:00']], country_dim_df: COUNTRY_DIM_DS.sampleRows },
        expectedColumns: ['order_id', 'country', 'region', 'currency', 'amount'],
        expectedRowsOrValue: [[1, 'USA', 'NA', 'USD', 100.0], [2, 'USA', 'NA', 'USD', 200.0]],
        orderSensitive: false,
      },
      {
        id: 'SPARK-005-TC3',
        label: 'Edge Cases',
        description: 'Unknown country key handled cleanly via left join semantics.',
        inputData: { orders_df: [[3, 5, 'Mars', 'completed', 50.0, 0.0, '2026-03-01 10:00:00']], country_dim_df: COUNTRY_DIM_DS.sampleRows },
        expectedColumns: ['order_id', 'country', 'region', 'currency', 'amount'],
        expectedRowsOrValue: [[3, 'Mars', null, null, 50.0]],
        orderSensitive: false,
      },
    ],
  },
  'SPARK-006': {
    datasets: [RAW_JSON_DS],
    testCases: [
      {
        id: 'SPARK-006-TC1',
        label: 'Happy Path',
        description: 'Extracts typed fields from raw JSON payload using from_json.',
        inputData: { raw_df: RAW_JSON_DS.sampleRows.slice(0, 2) },
        expectedColumns: ['record_id', 'order_id', 'amount', 'user_id'],
        expectedRowsOrValue: [[1, 101, 45.5, 7], [2, 102, 120.0, 9]],
        orderSensitive: false,
      },
      {
        id: 'SPARK-006-TC2',
        label: 'Scale/Tie',
        description: 'Handles extra unknown JSON fields without breaking schema.',
        inputData: { raw_df: [[4, '{"order_id":104,"amount":80.0,"user_id":12,"extra":"ok"}', '2026-03-01T10:05:00Z']] },
        expectedColumns: ['record_id', 'order_id', 'amount', 'user_id'],
        expectedRowsOrValue: [[4, 104, 80.0, 12]],
        orderSensitive: false,
      },
      {
        id: 'SPARK-006-TC3',
        label: 'Edge Cases',
        description: 'Malformed JSON string parses safely to NULL struct fields.',
        inputData: { raw_df: [RAW_JSON_DS.sampleRows[2]] },
        expectedColumns: ['record_id', 'order_id', 'amount', 'user_id'],
        expectedRowsOrValue: [[3, null, null, null]],
        orderSensitive: false,
      },
    ],
  },
  'SPARK-007': {
    datasets: [ARRAY_ORDERS_DS],
    testCases: [
      {
        id: 'SPARK-007-TC1',
        label: 'Happy Path',
        description: 'Explodes items array into one row per line item.',
        inputData: { orders_df: ARRAY_ORDERS_DS.sampleRows.slice(0, 2) },
        expectedColumns: ['order_id', 'sku', 'qty'],
        expectedRowsOrValue: [[1001, 'A1', 2], [1001, 'B2', 1], [1002, 'C3', 4]],
        orderSensitive: false,
      },
      {
        id: 'SPARK-007-TC2',
        label: 'Scale/Tie',
        description: 'Repeated SKUs in same order array emit separate line rows.',
        inputData: { orders_df: [[1010, '[{"sku":"A1","qty":1},{"sku":"A1","qty":3}]']] },
        expectedColumns: ['order_id', 'sku', 'qty'],
        expectedRowsOrValue: [[1010, 'A1', 1], [1010, 'A1', 3]],
        orderSensitive: false,
      },
      {
        id: 'SPARK-007-TC3',
        label: 'Edge Cases',
        description: 'Empty array drops row under explode() or keeps NULL under explode_outer().',
        inputData: { orders_df: [ARRAY_ORDERS_DS.sampleRows[2]] },
        expectedColumns: ['order_id', 'sku', 'qty'],
        expectedRowsOrValue: [],
        orderSensitive: false,
      },
    ],
  },
};

function selectDefaultDatasets(id: string, topic: string, prompt: string): ProblemDataset[] {
  const lower = prompt.toLowerCase();
  if (lower.includes('trades_df') || lower.includes('fx_rates_df')) return [TRADES_DS, FX_DS];
  if (lower.includes('edges_df')) return [EDGES_DS];
  if (lower.includes('dates_df')) return [DATES_DS];
  if (lower.includes('cidr_df')) return [EVENTS_DS, CIDR_DS];
  if (lower.includes('daily_df')) return [DAILY_DS];
  if (lower.includes('stream_df') || topic === 'Streaming' || topic === 'Streaming Lakehouse') return [STREAM_DS];
  if (lower.includes('raw_df')) return [RAW_JSON_DS];
  if (lower.includes('customers_df') && lower.includes('orders_df')) return [ORDERS_DS, CUSTOMERS_DS];
  if (lower.includes('country_dim_df') || lower.includes('dim_df')) return [ORDERS_DS, COUNTRY_DIM_DS];
  if (lower.includes('sales_df')) return [SALES_DS];
  if (lower.includes('events_df')) return [EVENTS_DS];
  if (lower.includes('orders_df')) return [ORDERS_DS];
  if (id === 'SPARK-015') return [EVENTS_DS];
  return [GENERIC_DF_DS];
}

export function getPySparkFixtures(
  id: string,
  title: string,
  topic: string,
  prompt: string,
  ruleLabels: string[]
): PySparkFixtureBundle {
  if (SPECIFIC[id]) return SPECIFIC[id];
  const datasets = selectDefaultDatasets(id, topic, prompt);
  const primary = datasets[0];
  const cols = primary.columns.map((c) => c.name);
  const outputCols = cols.length > 0 ? cols.slice(0, Math.min(4, cols.length)) : ['key', 'value'];
  const happyRows = primary.sampleRows.slice(0, 3).map((r) => r.slice(0, outputCols.length));
  const tieRow = primary.sampleRows[0] ? primary.sampleRows[0].slice(0, outputCols.length) : ['sample', 1];
  const nullRow = outputCols.map((_, idx) => (idx === 0 ? primary.sampleRows[0]?.[0] ?? 'edge-1' : null));

  const ruleSummary = ruleLabels.length > 0 ? ruleLabels.join('; ') : title;
  return {
    datasets,
    testCases: [
      {
        id: `${id}-TC1`,
        label: 'Happy Path',
        description: `Validates logical plan for: ${ruleSummary}.`,
        inputData: { [primary.name]: primary.sampleRows },
        expectedColumns: outputCols,
        expectedRowsOrValue: happyRows,
        orderSensitive: /rank|order|window|session|moving|gap/i.test(prompt),
      },
      {
        id: `${id}-TC2`,
        label: 'Scale/Tie',
        description: 'Handles skewed keys, duplicate timestamps, or tied partition values without driver collect.',
        inputData: { [primary.name]: [primary.sampleRows[0], primary.sampleRows[0]].filter(Boolean) },
        expectedColumns: outputCols,
        expectedRowsOrValue: [tieRow],
        orderSensitive: /rank|order|window|session/i.test(prompt),
      },
      {
        id: `${id}-TC3`,
        label: 'Edge Cases',
        description: 'Safely handles NULL keys, malformed records, or empty partition batches.',
        inputData: { [primary.name]: [nullRow] },
        expectedColumns: outputCols,
        expectedRowsOrValue: [nullRow],
        orderSensitive: false,
      },
    ],
  };
}
