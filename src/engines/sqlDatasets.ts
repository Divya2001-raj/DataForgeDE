export interface TableMeta {
  name: string;
  domain: string;
  description: string;
  columns: { name: string; type: string; key?: string }[];
}

export const SQL_TABLE_CATALOG: TableMeta[] = [
  {
    name: 'customers',
    domain: 'Commerce',
    description: 'Registered customer accounts with signup date, country, and tier.',
    columns: [
      { name: 'customer_id', type: 'INTEGER', key: 'PK' },
      { name: 'customer_name', type: 'VARCHAR' },
      { name: 'email', type: 'VARCHAR' },
      { name: 'country', type: 'VARCHAR' },
      { name: 'tier', type: 'VARCHAR' },
      { name: 'signup_date', type: 'DATE' },
    ],
  },
  {
    name: 'orders',
    domain: 'Commerce',
    description: 'Order headers including status, total amount, and order date.',
    columns: [
      { name: 'order_id', type: 'INTEGER', key: 'PK' },
      { name: 'customer_id', type: 'INTEGER', key: 'FK' },
      { name: 'order_date', type: 'DATE' },
      { name: 'status', type: 'VARCHAR' },
      { name: 'amount', type: 'DOUBLE' },
      { name: 'discount', type: 'DOUBLE' },
    ],
  },
  {
    name: 'order_items',
    domain: 'Commerce',
    description: 'Line items tying orders to products and unit prices.',
    columns: [
      { name: 'item_id', type: 'INTEGER', key: 'PK' },
      { name: 'order_id', type: 'INTEGER', key: 'FK' },
      { name: 'product_id', type: 'INTEGER', key: 'FK' },
      { name: 'quantity', type: 'INTEGER' },
      { name: 'unit_price', type: 'DOUBLE' },
    ],
  },
  {
    name: 'products',
    domain: 'Commerce',
    description: 'Product catalog with category, unit price, and cost.',
    columns: [
      { name: 'product_id', type: 'INTEGER', key: 'PK' },
      { name: 'product_name', type: 'VARCHAR' },
      { name: 'category', type: 'VARCHAR' },
      { name: 'unit_price', type: 'DOUBLE' },
      { name: 'unit_cost', type: 'DOUBLE' },
    ],
  },
  {
    name: 'departments',
    domain: 'Enterprise',
    description: 'Company departments with office location.',
    columns: [
      { name: 'dept_id', type: 'INTEGER', key: 'PK' },
      { name: 'dept_name', type: 'VARCHAR' },
      { name: 'location', type: 'VARCHAR' },
    ],
  },
  {
    name: 'employees',
    domain: 'Enterprise',
    description: 'Employee roster with manager hierarchy, salary, and hire date.',
    columns: [
      { name: 'emp_id', type: 'INTEGER', key: 'PK' },
      { name: 'emp_name', type: 'VARCHAR' },
      { name: 'dept_id', type: 'INTEGER', key: 'FK' },
      { name: 'manager_id', type: 'INTEGER' },
      { name: 'salary', type: 'DOUBLE' },
      { name: 'hire_date', type: 'DATE' },
    ],
  },
  {
    name: 'transactions',
    domain: 'Payments',
    description: 'Payment ledger with merchant, currency, status, and timestamp.',
    columns: [
      { name: 'txn_id', type: 'INTEGER', key: 'PK' },
      { name: 'customer_id', type: 'INTEGER', key: 'FK' },
      { name: 'merchant', type: 'VARCHAR' },
      { name: 'category', type: 'VARCHAR' },
      { name: 'amount', type: 'DOUBLE' },
      { name: 'status', type: 'VARCHAR' },
      { name: 'txn_date', type: 'DATE' },
    ],
  },
  {
    name: 'sales',
    domain: 'Retail',
    description: 'Daily store-level product sales revenue and units sold.',
    columns: [
      { name: 'sale_id', type: 'INTEGER', key: 'PK' },
      { name: 'store_id', type: 'INTEGER', key: 'FK' },
      { name: 'product_id', type: 'INTEGER', key: 'FK' },
      { name: 'sale_date', type: 'DATE' },
      { name: 'units', type: 'INTEGER' },
      { name: 'revenue', type: 'DOUBLE' },
    ],
  },
  {
    name: 'trips',
    domain: 'Mobility',
    description: 'Ride-share trips with rider, driver, city, fare, and status.',
    columns: [
      { name: 'trip_id', type: 'INTEGER', key: 'PK' },
      { name: 'rider_id', type: 'INTEGER' },
      { name: 'driver_id', type: 'INTEGER' },
      { name: 'city', type: 'VARCHAR' },
      { name: 'trip_date', type: 'DATE' },
      { name: 'distance_km', type: 'DOUBLE' },
      { name: 'fare', type: 'DOUBLE' },
      { name: 'status', type: 'VARCHAR' },
    ],
  },
  {
    name: 'clickstream',
    domain: 'Telemetry',
    description: 'Web/mobile session clickstream events.',
    columns: [
      { name: 'event_id', type: 'INTEGER', key: 'PK' },
      { name: 'user_id', type: 'INTEGER' },
      { name: 'session_id', type: 'VARCHAR' },
      { name: 'event_type', type: 'VARCHAR' },
      { name: 'page', type: 'VARCHAR' },
      { name: 'event_ts', type: 'VARCHAR' },
    ],
  },
  {
    name: 'banking_accounts',
    domain: 'Banking',
    description: 'Retail banking accounts with type, balance, and opened date.',
    columns: [
      { name: 'account_id', type: 'INTEGER', key: 'PK' },
      { name: 'customer_id', type: 'INTEGER', key: 'FK' },
      { name: 'account_type', type: 'VARCHAR' },
      { name: 'balance', type: 'DOUBLE' },
      { name: 'opened_date', type: 'DATE' },
      { name: 'status', type: 'VARCHAR' },
    ],
  },
  {
    name: 'banking_transfers',
    domain: 'Banking',
    description: 'Account-to-account money transfers with timestamps and flags.',
    columns: [
      { name: 'transfer_id', type: 'INTEGER', key: 'PK' },
      { name: 'from_account_id', type: 'INTEGER' },
      { name: 'to_account_id', type: 'INTEGER' },
      { name: 'amount', type: 'DOUBLE' },
      { name: 'transfer_date', type: 'DATE' },
      { name: 'channel', type: 'VARCHAR' },
    ],
  },
  {
    name: 'retail_stores',
    domain: 'Retail',
    description: 'Physical retail store directory by region and format.',
    columns: [
      { name: 'store_id', type: 'INTEGER', key: 'PK' },
      { name: 'store_name', type: 'VARCHAR' },
      { name: 'region', type: 'VARCHAR' },
      { name: 'format', type: 'VARCHAR' },
      { name: 'opened_date', type: 'DATE' },
    ],
  },
  {
    name: 'retail_inventory',
    domain: 'Retail',
    description: 'Store SKU stock-on-hand and reorder thresholds.',
    columns: [
      { name: 'store_id', type: 'INTEGER', key: 'FK' },
      { name: 'product_id', type: 'INTEGER', key: 'FK' },
      { name: 'snapshot_date', type: 'DATE' },
      { name: 'on_hand', type: 'INTEGER' },
      { name: 'reorder_level', type: 'INTEGER' },
    ],
  },
];

// Portable DDL + seed INSERTs compatible with BOTH DuckDB SQL and SQLite (sql.js)
export const SQL_BOOTSTRAP_SCRIPT = `
DROP TABLE IF EXISTS retail_inventory;
DROP TABLE IF EXISTS retail_stores;
DROP TABLE IF EXISTS banking_transfers;
DROP TABLE IF EXISTS banking_accounts;
DROP TABLE IF EXISTS clickstream;
DROP TABLE IF EXISTS trips;
DROP TABLE IF EXISTS sales;
DROP TABLE IF EXISTS transactions;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS employees;
DROP TABLE IF EXISTS departments;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS customers;

CREATE TABLE customers (
  customer_id INTEGER PRIMARY KEY,
  customer_name VARCHAR(100),
  email VARCHAR(120),
  country VARCHAR(40),
  tier VARCHAR(20),
  signup_date VARCHAR(20)
);

INSERT INTO customers VALUES
(1, 'Asha Patel', 'asha@example.com', 'India', 'Gold', '2025-01-12'),
(2, 'Liam Chen', 'liam@example.com', 'USA', 'Platinum', '2025-02-03'),
(3, 'Noah Kim', 'noah@example.com', 'USA', 'Silver', '2025-02-19'),
(4, 'Sofia Rossi', 'sofia@example.com', 'Italy', 'Gold', '2025-03-04'),
(5, 'Maya Nair', 'maya@example.com', 'India', 'Silver', '2025-03-22'),
(6, 'Lucas Meyer', 'lucas@example.com', 'Germany', 'Platinum', '2025-04-08'),
(7, 'Emma Brooks', NULL, 'UK', 'Silver', '2025-04-15'),
(8, 'Arjun Rao', 'arjun@example.com', 'India', 'Gold', '2025-05-01'),
(9, 'Chloe Park', 'chloe@example.com', 'Korea', 'Silver', '2025-05-19'),
(10, 'Daniel Ortiz', 'daniel@example.com', 'USA', 'Gold', '2025-06-07'),
(11, 'Priya Iyer', 'priya@example.com', 'India', 'Platinum', '2025-06-21'),
(12, 'Ethan Wright', 'ethan@example.com', 'UK', 'Bronze', '2025-07-11');

CREATE TABLE products (
  product_id INTEGER PRIMARY KEY,
  product_name VARCHAR(100),
  category VARCHAR(40),
  unit_price DOUBLE,
  unit_cost DOUBLE
);

INSERT INTO products VALUES
(101, 'Wireless Mouse', 'Electronics', 40.0, 18.0),
(102, 'Mechanical Keyboard', 'Electronics', 120.0, 55.0),
(103, 'USB-C Hub', 'Electronics', 60.0, 24.0),
(104, 'Standing Desk Mat', 'Office', 55.0, 20.0),
(105, 'Laptop Stand', 'Office', 45.0, 16.0),
(106, 'Insulated Bottle', 'Lifestyle', 30.0, 11.0),
(107, 'Travel Backpack', 'Lifestyle', 95.0, 42.0),
(108, 'Noise-Cancel Headset', 'Electronics', 220.0, 105.0);

CREATE TABLE orders (
  order_id INTEGER PRIMARY KEY,
  customer_id INTEGER,
  order_date VARCHAR(20),
  status VARCHAR(20),
  amount DOUBLE,
  discount DOUBLE
);

INSERT INTO orders VALUES
(1001, 1, '2026-01-03', 'completed', 160.0, 10.0),
(1002, 2, '2026-01-05', 'completed', 340.0, 20.0),
(1003, 1, '2026-01-12', 'completed', 95.0, 0.0),
(1004, 3, '2026-01-14', 'cancelled', 120.0, 0.0),
(1005, 4, '2026-01-15', 'completed', 220.0, 15.0),
(1006, 2, '2026-02-02', 'completed', 180.0, 0.0),
(1007, 5, '2026-02-06', 'completed', 75.0, 5.0),
(1008, 6, '2026-02-10', 'completed', 460.0, 30.0),
(1009, 1, '2026-02-14', 'completed', 120.0, 0.0),
(1010, 8, '2026-02-18', 'completed', 260.0, 10.0),
(1011, 2, '2026-02-22', 'refunded', 60.0, 0.0),
(1012, 4, '2026-03-01', 'completed', 150.0, 0.0),
(1013, 6, '2026-03-03', 'completed', 310.0, 25.0),
(1014, 10, '2026-03-05', 'completed', 90.0, NULL),
(1015, 11, '2026-03-06', 'completed', 520.0, 40.0),
(1016, 1, '2026-03-09', 'completed', 85.0, 0.0),
(1017, 8, '2026-03-11', 'completed', 140.0, 0.0),
(1018, 9, '2026-03-14', 'cancelled', 45.0, 0.0),
(1019, 11, '2026-03-16', 'completed', 210.0, 10.0),
(1020, 3, '2026-03-18', 'completed', 60.0, 0.0);

CREATE TABLE order_items (
  item_id INTEGER PRIMARY KEY,
  order_id INTEGER,
  product_id INTEGER,
  quantity INTEGER,
  unit_price DOUBLE
);

INSERT INTO order_items VALUES
(1, 1001, 101, 1, 40.0),
(2, 1001, 102, 1, 120.0),
(3, 1002, 108, 1, 220.0),
(4, 1002, 102, 1, 120.0),
(5, 1003, 107, 1, 95.0),
(6, 1005, 108, 1, 220.0),
(7, 1006, 103, 3, 60.0),
(8, 1007, 105, 1, 45.0),
(9, 1007, 106, 1, 30.0),
(10, 1008, 108, 2, 220.0),
(11, 1009, 102, 1, 120.0),
(12, 1010, 104, 2, 55.0),
(13, 1010, 107, 1, 95.0),
(14, 1012, 103, 1, 60.0),
(15, 1012, 105, 2, 45.0),
(16, 1013, 108, 1, 220.0),
(17, 1013, 105, 2, 45.0),
(18, 1014, 106, 3, 30.0),
(19, 1015, 108, 2, 220.0),
(20, 1015, 101, 2, 40.0);

CREATE TABLE departments (
  dept_id INTEGER PRIMARY KEY,
  dept_name VARCHAR(60),
  location VARCHAR(60)
);

INSERT INTO departments VALUES
(10, 'Data Engineering', 'Bengaluru'),
(20, 'Analytics', 'Seattle'),
(30, 'Platform', 'New York'),
(40, 'Finance', 'London');

CREATE TABLE employees (
  emp_id INTEGER PRIMARY KEY,
  emp_name VARCHAR(100),
  dept_id INTEGER,
  manager_id INTEGER,
  salary DOUBLE,
  hire_date VARCHAR(20)
);

INSERT INTO employees VALUES
(1, 'Riya Verma', 10, NULL, 185000.0, '2021-03-01'),
(2, 'Kabir Shah', 10, 1, 155000.0, '2022-05-10'),
(3, 'Meera Nair', 10, 1, 155000.0, '2022-08-15'),
(4, 'Devon Cole', 10, 2, 162000.0, '2024-01-20'),
(5, 'Grace Lin', 20, NULL, 165000.0, '2021-07-12'),
(6, 'Samir Das', 20, 5, 130000.0, '2023-02-01'),
(7, 'Olivia Ward', 20, 5, 118000.0, '2024-04-11'),
(8, 'Marcus Hill', 30, NULL, 195000.0, '2020-11-05'),
(9, 'Hannah Cho', 30, 8, 162000.0, '2022-09-18'),
(10, 'Vikram Joshi', 30, 8, 148000.0, '2023-06-30'),
(11, 'Elena Cruz', 40, NULL, 142000.0, '2021-09-09'),
(12, 'Tom Baker', 40, 11, 112000.0, '2024-02-14');

CREATE TABLE transactions (
  txn_id INTEGER PRIMARY KEY,
  customer_id INTEGER,
  merchant VARCHAR(60),
  category VARCHAR(40),
  amount DOUBLE,
  status VARCHAR(20),
  txn_date VARCHAR(20)
);

INSERT INTO transactions VALUES
(501, 1, 'CloudHost', 'SaaS', 120.0, 'settled', '2026-03-01'),
(502, 1, 'FreshMart', 'Grocery', 65.5, 'settled', '2026-03-01'),
(503, 2, 'AirSwift', 'Travel', 480.0, 'settled', '2026-03-02'),
(504, 2, 'AirSwift', 'Travel', 480.0, 'failed', '2026-03-02'),
(505, 3, 'BookNest', 'Retail', 38.0, 'settled', '2026-03-02'),
(506, 4, 'FreshMart', 'Grocery', 92.0, 'settled', '2026-03-03'),
(507, 1, 'AirSwift', 'Travel', 310.0, 'settled', '2026-03-04'),
(508, 6, 'CloudHost', 'SaaS', 250.0, 'settled', '2026-03-04'),
(509, 6, 'CloudHost', 'SaaS', 250.0, 'settled', '2026-03-05'),
(510, 8, 'GadgetHub', 'Electronics', 199.99, 'settled', '2026-03-06'),
(511, 8, 'GadgetHub', 'Electronics', 199.99, 'reversed', '2026-03-06'),
(512, 11, 'FreshMart', 'Grocery', 115.0, 'settled', '2026-03-07'),
(513, 11, 'AirSwift', 'Travel', 620.0, 'settled', '2026-03-08'),
(514, 1, 'FreshMart', 'Grocery', 48.0, 'settled', '2026-03-09'),
(515, 2, 'CloudHost', 'SaaS', 140.0, 'settled', '2026-03-10');

CREATE TABLE retail_stores (
  store_id INTEGER PRIMARY KEY,
  store_name VARCHAR(60),
  region VARCHAR(30),
  format VARCHAR(30),
  opened_date VARCHAR(20)
);

INSERT INTO retail_stores VALUES
(1, 'Indiranagar Flagship', 'South', 'Flagship', '2022-01-10'),
(2, 'Koramangala Express', 'South', 'Express', '2023-04-15'),
(3, 'Bandra Central', 'West', 'Flagship', '2021-11-20'),
(4, 'Gurgaon Hub', 'North', 'Superstore', '2022-09-01');

CREATE TABLE sales (
  sale_id INTEGER PRIMARY KEY,
  store_id INTEGER,
  product_id INTEGER,
  sale_date VARCHAR(20),
  units INTEGER,
  revenue DOUBLE
);

INSERT INTO sales VALUES
(1, 1, 101, '2026-03-01', 5, 200.0),
(2, 1, 102, '2026-03-01', 2, 240.0),
(3, 1, 101, '2026-03-02', 4, 160.0),
(4, 1, 108, '2026-03-03', 1, 220.0),
(5, 2, 106, '2026-03-01', 8, 240.0),
(6, 2, 103, '2026-03-02', 3, 180.0),
(7, 2, 101, '2026-03-03', 6, 240.0),
(8, 3, 108, '2026-03-01', 3, 660.0),
(9, 3, 107, '2026-03-02', 4, 380.0),
(10, 3, 102, '2026-03-03', 2, 240.0),
(11, 4, 104, '2026-03-01', 6, 330.0),
(12, 4, 105, '2026-03-02', 5, 225.0),
(13, 4, 108, '2026-03-03', 2, 440.0),
(14, 1, 103, '2026-03-04', 2, 120.0),
(15, 3, 101, '2026-03-04', 7, 280.0);

CREATE TABLE retail_inventory (
  store_id INTEGER,
  product_id INTEGER,
  snapshot_date VARCHAR(20),
  on_hand INTEGER,
  reorder_level INTEGER
);

INSERT INTO retail_inventory VALUES
(1, 101, '2026-03-10', 14, 20),
(1, 102, '2026-03-10', 32, 15),
(1, 108, '2026-03-10', 5, 10),
(2, 106, '2026-03-10', 40, 25),
(2, 103, '2026-03-10', 8, 12),
(3, 108, '2026-03-10', 22, 15),
(3, 107, '2026-03-10', 6, 12),
(4, 104, '2026-03-10', 18, 20),
(4, 105, '2026-03-10', 29, 15);

CREATE TABLE trips (
  trip_id INTEGER PRIMARY KEY,
  rider_id INTEGER,
  driver_id INTEGER,
  city VARCHAR(40),
  trip_date VARCHAR(20),
  distance_km DOUBLE,
  fare DOUBLE,
  status VARCHAR(25)
);

INSERT INTO trips VALUES
(901, 1, 201, 'Bengaluru', '2026-03-01', 8.4, 210.0, 'completed'),
(902, 2, 202, 'Bengaluru', '2026-03-01', 12.1, 310.0, 'completed'),
(903, 3, 201, 'Bengaluru', '2026-03-01', 5.0, 140.0, 'cancelled_by_rider'),
(904, 4, 203, 'Mumbai', '2026-03-02', 14.5, 420.0, 'completed'),
(905, 5, 204, 'Mumbai', '2026-03-02', 3.2, 110.0, 'cancelled_by_driver'),
(906, 1, 202, 'Bengaluru', '2026-03-02', 9.0, 240.0, 'completed'),
(907, 6, 203, 'Mumbai', '2026-03-03', 18.0, 510.0, 'completed'),
(908, 2, 201, 'Bengaluru', '2026-03-03', 6.5, 180.0, 'completed'),
(909, 8, 205, 'Delhi', '2026-03-03', 11.2, 290.0, 'completed'),
(910, 9, 205, 'Delhi', '2026-03-04', 4.8, 130.0, 'cancelled_by_rider'),
(911, 10, 204, 'Mumbai', '2026-03-04', 7.3, 220.0, 'completed'),
(912, 11, 202, 'Bengaluru', '2026-03-04', 15.4, 395.0, 'completed');

CREATE TABLE clickstream (
  event_id INTEGER PRIMARY KEY,
  user_id INTEGER,
  session_id VARCHAR(40),
  event_type VARCHAR(30),
  page VARCHAR(60),
  event_ts VARCHAR(30)
);

INSERT INTO clickstream VALUES
(1, 1, 's1', 'view', '/home', '2026-03-01 10:00:00'),
(2, 1, 's1', 'view', '/product/101', '2026-03-01 10:01:20'),
(3, 1, 's1', 'add_to_cart', '/product/101', '2026-03-01 10:02:05'),
(4, 1, 's1', 'purchase', '/checkout', '2026-03-01 10:04:10'),
(5, 2, 's2', 'view', '/home', '2026-03-01 11:10:00'),
(6, 2, 's2', 'view', '/product/108', '2026-03-01 11:11:15'),
(7, 2, 's2', 'add_to_cart', '/product/108', '2026-03-01 11:13:00'),
(8, 3, 's3', 'view', '/home', '2026-03-01 12:00:00'),
(9, 1, 's4', 'view', '/home', '2026-03-02 09:00:00'),
(10, 1, 's4', 'view', '/product/102', '2026-03-02 09:02:00'),
(11, 4, 's5', 'view', '/home', '2026-03-02 14:20:00'),
(12, 4, 's5', 'add_to_cart', '/product/107', '2026-03-02 14:22:00'),
(13, 4, 's5', 'purchase', '/checkout', '2026-03-02 14:25:30'),
(14, 5, 's6', 'view', '/home', '2026-03-03 16:00:00'),
(15, 5, 's6', 'add_to_cart', '/product/106', '2026-03-03 16:02:10');

CREATE TABLE banking_accounts (
  account_id INTEGER PRIMARY KEY,
  customer_id INTEGER,
  account_type VARCHAR(25),
  balance DOUBLE,
  opened_date VARCHAR(20),
  status VARCHAR(20)
);

INSERT INTO banking_accounts VALUES
(7001, 1, 'checking', 4500.0, '2024-02-10', 'active'),
(7002, 1, 'savings', 18200.0, '2024-02-10', 'active'),
(7003, 2, 'checking', 12400.0, '2023-11-01', 'active'),
(7004, 3, 'checking', 980.0, '2025-01-18', 'active'),
(7005, 4, 'savings', 27500.0, '2023-08-22', 'active'),
(7006, 6, 'checking', 8300.0, '2024-06-05', 'active'),
(7007, 8, 'checking', 3100.0, '2025-03-14', 'frozen'),
(7008, 11, 'savings', 42000.0, '2022-12-19', 'active');

CREATE TABLE banking_transfers (
  transfer_id INTEGER PRIMARY KEY,
  from_account_id INTEGER,
  to_account_id INTEGER,
  amount DOUBLE,
  transfer_date VARCHAR(20),
  channel VARCHAR(20)
);

INSERT INTO banking_transfers VALUES
(801, 7001, 7002, 1200.0, '2026-03-01', 'ACH'),
(802, 7003, 7001, 850.0, '2026-03-02', 'Wire'),
(803, 7005, 7006, 3000.0, '2026-03-03', 'Wire'),
(804, 7001, 7004, 250.0, '2026-03-04', 'UPI'),
(805, 7008, 7003, 5500.0, '2026-03-05', 'Wire'),
(806, 7006, 7001, 900.0, '2026-03-06', 'ACH'),
(807, 7003, 7008, 1500.0, '2026-03-07', 'ACH'),
(808, 7001, 7004, 300.0, '2026-03-08', 'UPI');
`;
