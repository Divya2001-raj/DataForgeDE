import { ProblemTestCase } from './types';

export const SDE_SQL_SNAPSHOTS: Record<string, ProblemTestCase[]> = {
  "SDE-001": [
    {
      "id": "SDE-001-TC1",
      "label": "Happy Path",
      "description": "Multi-user clickstream with intra-session clicks (<= 12 min) and > 30 min inactivity gaps splitting into distinct sessions.",
      "inputData": {
        "user_events": [
          [
            1,
            "2026-04-01 10:00:00",
            "page_view"
          ],
          [
            1,
            "2026-04-01 10:12:00",
            "click"
          ],
          [
            1,
            "2026-04-01 10:55:00",
            "page_view"
          ],
          [
            1,
            "2026-04-01 11:05:00",
            "purchase"
          ],
          [
            2,
            "2026-04-01 09:00:00",
            "page_view"
          ],
          [
            2,
            "2026-04-01 10:30:00",
            "click"
          ]
        ]
      },
      "expectedColumns": [
        "user_id",
        "event_ts",
        "event_type",
        "session_id"
      ],
      "expectedRowsOrValue": [
        [
          1,
          "2026-04-01 10:00:00",
          "page_view",
          "1-S1"
        ],
        [
          1,
          "2026-04-01 10:12:00",
          "click",
          "1-S1"
        ],
        [
          1,
          "2026-04-01 10:55:00",
          "page_view",
          "1-S2"
        ],
        [
          1,
          "2026-04-01 11:05:00",
          "purchase",
          "1-S2"
        ],
        [
          2,
          "2026-04-01 09:00:00",
          "page_view",
          "2-S1"
        ],
        [
          2,
          "2026-04-01 10:30:00",
          "click",
          "2-S2"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS user_events;\nCREATE TABLE user_events (user_id INTEGER NOT NULL, event_ts TEXT NOT NULL, event_type TEXT NOT NULL);\nINSERT INTO user_events VALUES\n(1, '2026-04-01 10:00:00', 'page_view'),\n(1, '2026-04-01 10:12:00', 'click'),\n(1, '2026-04-01 10:55:00', 'page_view'),\n(1, '2026-04-01 11:05:00', 'purchase'),\n(2, '2026-04-01 09:00:00', 'page_view'),\n(2, '2026-04-01 10:30:00', 'click');"
    },
    {
      "id": "SDE-001-TC2",
      "label": "Scale/Tie",
      "description": "Out-of-order deliveries, exact duplicate (user_id, event_ts, event_type) replays, and equal-timestamp different event_types.",
      "inputData": {
        "user_events": [
          [
            10,
            "2026-04-01 14:40:00",
            "checkout"
          ],
          [
            10,
            "2026-04-01 14:00:00",
            "view"
          ],
          [
            10,
            "2026-04-01 14:00:00",
            "view"
          ],
          [
            10,
            "2026-04-01 14:00:00",
            "click"
          ],
          [
            10,
            "2026-04-01 14:40:00",
            "checkout"
          ],
          [
            20,
            "2026-04-01 08:50:00",
            "search"
          ],
          [
            20,
            "2026-04-01 08:10:00",
            "login"
          ],
          [
            20,
            "2026-04-01 08:10:00",
            "login"
          ]
        ]
      },
      "expectedColumns": [
        "user_id",
        "event_ts",
        "event_type",
        "session_id"
      ],
      "expectedRowsOrValue": [
        [
          10,
          "2026-04-01 14:00:00",
          "click",
          "10-S1"
        ],
        [
          10,
          "2026-04-01 14:00:00",
          "view",
          "10-S1"
        ],
        [
          10,
          "2026-04-01 14:40:00",
          "checkout",
          "10-S2"
        ],
        [
          20,
          "2026-04-01 08:10:00",
          "login",
          "20-S1"
        ],
        [
          20,
          "2026-04-01 08:50:00",
          "search",
          "20-S2"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS user_events;\nCREATE TABLE user_events (user_id INTEGER NOT NULL, event_ts TEXT NOT NULL, event_type TEXT NOT NULL);\nINSERT INTO user_events VALUES\n(10, '2026-04-01 14:40:00', 'checkout'),\n(10, '2026-04-01 14:00:00', 'view'),\n(10, '2026-04-01 14:00:00', 'view'),\n(10, '2026-04-01 14:00:00', 'click'),\n(10, '2026-04-01 14:40:00', 'checkout'),\n(20, '2026-04-01 08:50:00', 'search'),\n(20, '2026-04-01 08:10:00', 'login'),\n(20, '2026-04-01 08:10:00', 'login');"
    },
    {
      "id": "SDE-001-TC3",
      "label": "Edge Cases",
      "description": "Exact 30-min boundary: 1800s gap stays in the same session, 1801s gap starts a new session, plus a single-event user.",
      "inputData": {
        "user_events": [
          [
            7,
            "2026-04-01 12:00:00",
            "start"
          ],
          [
            7,
            "2026-04-01 12:30:00",
            "exact_30m"
          ],
          [
            7,
            "2026-04-01 13:00:01",
            "after_30m_1s"
          ],
          [
            99,
            "2026-04-01 23:59:59",
            "lone_event"
          ]
        ]
      },
      "expectedColumns": [
        "user_id",
        "event_ts",
        "event_type",
        "session_id"
      ],
      "expectedRowsOrValue": [
        [
          7,
          "2026-04-01 12:00:00",
          "start",
          "7-S1"
        ],
        [
          7,
          "2026-04-01 12:30:00",
          "exact_30m",
          "7-S1"
        ],
        [
          7,
          "2026-04-01 13:00:01",
          "after_30m_1s",
          "7-S2"
        ],
        [
          99,
          "2026-04-01 23:59:59",
          "lone_event",
          "99-S1"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS user_events;\nCREATE TABLE user_events (user_id INTEGER NOT NULL, event_ts TEXT NOT NULL, event_type TEXT NOT NULL);\nINSERT INTO user_events VALUES\n(7, '2026-04-01 12:00:00', 'start'),\n(7, '2026-04-01 12:30:00', 'exact_30m'),\n(7, '2026-04-01 13:00:01', 'after_30m_1s'),\n(99, '2026-04-01 23:59:59', 'lone_event');"
    }
  ],
  "SDE-002": [
    {
      "id": "SDE-002-TC1",
      "label": "Happy Path",
      "description": "Multiple logins on same date collapsed into daily active days.",
      "inputData": {
        "logins": [
          [
            1,
            "2026-04-01 08:00:00"
          ],
          [
            1,
            "2026-04-01 19:00:00"
          ],
          [
            1,
            "2026-04-02 09:00:00"
          ],
          [
            1,
            "2026-04-03 10:00:00"
          ],
          [
            1,
            "2026-04-06 11:00:00"
          ],
          [
            2,
            "2026-04-01 12:00:00"
          ],
          [
            2,
            "2026-04-02 12:00:00"
          ]
        ]
      },
      "expectedColumns": [
        "user_id",
        "streak_len",
        "start_date",
        "end_date"
      ],
      "expectedRowsOrValue": [
        [
          1,
          3,
          "2026-04-01",
          "2026-04-03"
        ],
        [
          2,
          2,
          "2026-04-01",
          "2026-04-02"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS logins;\nCREATE TABLE logins (user_id INTEGER NOT NULL, login_ts TEXT NOT NULL);\nINSERT INTO logins VALUES\n(1, '2026-04-01 08:00:00'),\n(1, '2026-04-01 19:00:00'),\n(1, '2026-04-02 09:00:00'),\n(1, '2026-04-03 10:00:00'),\n(1, '2026-04-06 11:00:00'),\n(2, '2026-04-01 12:00:00'),\n(2, '2026-04-02 12:00:00');"
    },
    {
      "id": "SDE-002-TC2",
      "label": "Scale/Tie",
      "description": "Two tied 2-day streaks — must pick the latest end_date.",
      "inputData": {
        "logins": [
          [
            5,
            "2026-04-01 01:00:00"
          ],
          [
            5,
            "2026-04-02 02:00:00"
          ],
          [
            5,
            "2026-04-10 03:00:00"
          ],
          [
            5,
            "2026-04-11 04:00:00"
          ],
          [
            6,
            "2026-04-05 23:59:00"
          ],
          [
            6,
            "2026-04-06 00:01:00"
          ]
        ]
      },
      "expectedColumns": [
        "user_id",
        "streak_len",
        "start_date",
        "end_date"
      ],
      "expectedRowsOrValue": [
        [
          5,
          2,
          "2026-04-10",
          "2026-04-11"
        ],
        [
          6,
          2,
          "2026-04-05",
          "2026-04-06"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS logins;\nCREATE TABLE logins (user_id INTEGER NOT NULL, login_ts TEXT NOT NULL);\nINSERT INTO logins VALUES\n(5, '2026-04-01 01:00:00'),\n(5, '2026-04-02 02:00:00'),\n(5, '2026-04-10 03:00:00'),\n(5, '2026-04-11 04:00:00'),\n(6, '2026-04-05 23:59:00'),\n(6, '2026-04-06 00:01:00');"
    },
    {
      "id": "SDE-002-TC3",
      "label": "Edge Cases",
      "description": "Single-day repeated logins and month boundary.",
      "inputData": {
        "logins": [
          [
            9,
            "2026-03-31 23:00:00"
          ],
          [
            9,
            "2026-04-01 01:00:00"
          ],
          [
            10,
            "2026-04-15 09:00:00"
          ],
          [
            10,
            "2026-04-15 09:30:00"
          ]
        ]
      },
      "expectedColumns": [
        "user_id",
        "streak_len",
        "start_date",
        "end_date"
      ],
      "expectedRowsOrValue": [
        [
          9,
          2,
          "2026-03-31",
          "2026-04-01"
        ],
        [
          10,
          1,
          "2026-04-15",
          "2026-04-15"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS logins;\nCREATE TABLE logins (user_id INTEGER NOT NULL, login_ts TEXT NOT NULL);\nINSERT INTO logins VALUES\n(9, '2026-03-31 23:00:00'),\n(9, '2026-04-01 01:00:00'),\n(10, '2026-04-15 09:00:00'),\n(10, '2026-04-15 09:30:00');"
    }
  ],
  "SDE-003": [
    {
      "id": "SDE-003-TC1",
      "label": "Happy Path",
      "description": "Each trade matches latest prior FX rate without lookahead bias.",
      "inputData": {
        "trades": [
          [
            1,
            "EUR",
            100,
            "2026-04-01 10:15:00"
          ],
          [
            2,
            "EUR",
            200,
            "2026-04-01 12:00:00"
          ],
          [
            3,
            "GBP",
            50,
            "2026-04-01 09:00:00"
          ]
        ],
        "fx_rates": [
          [
            "EUR",
            1.1,
            "2026-04-01 09:00:00"
          ],
          [
            "EUR",
            1.2,
            "2026-04-01 11:00:00"
          ],
          [
            "GBP",
            1.25,
            "2026-04-01 08:00:00"
          ]
        ]
      },
      "expectedColumns": [
        "trade_id",
        "ccy",
        "notional_usd"
      ],
      "expectedRowsOrValue": [
        [
          1,
          "EUR",
          110
        ],
        [
          2,
          "EUR",
          240
        ],
        [
          3,
          "GBP",
          62.5
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS trades;\nCREATE TABLE trades (trade_id INTEGER, ccy TEXT, notional REAL, trade_ts TEXT);\nINSERT INTO trades VALUES\n(1, 'EUR', 100, '2026-04-01 10:15:00'),\n(2, 'EUR', 200, '2026-04-01 12:00:00'),\n(3, 'GBP', 50, '2026-04-01 09:00:00');\nDROP TABLE IF EXISTS fx_rates;\nCREATE TABLE fx_rates (ccy TEXT, rate_to_usd REAL, effective_ts TEXT);\nINSERT INTO fx_rates VALUES\n('EUR', 1.1, '2026-04-01 09:00:00'),\n('EUR', 1.2, '2026-04-01 11:00:00'),\n('GBP', 1.25, '2026-04-01 08:00:00');"
    },
    {
      "id": "SDE-003-TC2",
      "label": "Scale/Tie",
      "description": "Exact timestamp match between effective_ts and trade_ts.",
      "inputData": {
        "trades": [
          [
            1,
            "EUR",
            100,
            "2026-04-01 11:00:00"
          ],
          [
            2,
            "EUR",
            100,
            "2026-04-01 10:59:59"
          ]
        ],
        "fx_rates": [
          [
            "EUR",
            1.05,
            "2026-04-01 09:00:00"
          ],
          [
            "EUR",
            1.15,
            "2026-04-01 11:00:00"
          ],
          [
            "EUR",
            1.99,
            "2026-04-01 15:00:00"
          ]
        ]
      },
      "expectedColumns": [
        "trade_id",
        "ccy",
        "notional_usd"
      ],
      "expectedRowsOrValue": [
        [
          1,
          "EUR",
          115
        ],
        [
          2,
          "EUR",
          105
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS trades;\nCREATE TABLE trades (trade_id INTEGER, ccy TEXT, notional REAL, trade_ts TEXT);\nINSERT INTO trades VALUES\n(1, 'EUR', 100, '2026-04-01 11:00:00'),\n(2, 'EUR', 100, '2026-04-01 10:59:59');\nDROP TABLE IF EXISTS fx_rates;\nCREATE TABLE fx_rates (ccy TEXT, rate_to_usd REAL, effective_ts TEXT);\nINSERT INTO fx_rates VALUES\n('EUR', 1.05, '2026-04-01 09:00:00'),\n('EUR', 1.15, '2026-04-01 11:00:00'),\n('EUR', 1.99, '2026-04-01 15:00:00');"
    },
    {
      "id": "SDE-003-TC3",
      "label": "Edge Cases",
      "description": "Trade before any available FX quote returns NULL (no lookahead leakage).",
      "inputData": {
        "trades": [
          [
            1,
            "JPY",
            1000,
            "2026-04-01 07:00:00"
          ],
          [
            2,
            "JPY",
            1000,
            "2026-04-01 09:00:00"
          ]
        ],
        "fx_rates": [
          [
            "JPY",
            0.0067,
            "2026-04-01 08:00:00"
          ]
        ]
      },
      "expectedColumns": [
        "trade_id",
        "ccy",
        "notional_usd"
      ],
      "expectedRowsOrValue": [
        [
          1,
          "JPY",
          null
        ],
        [
          2,
          "JPY",
          6.7
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS trades;\nCREATE TABLE trades (trade_id INTEGER, ccy TEXT, notional REAL, trade_ts TEXT);\nINSERT INTO trades VALUES\n(1, 'JPY', 1000, '2026-04-01 07:00:00'),\n(2, 'JPY', 1000, '2026-04-01 09:00:00');\nDROP TABLE IF EXISTS fx_rates;\nCREATE TABLE fx_rates (ccy TEXT, rate_to_usd REAL, effective_ts TEXT);\nINSERT INTO fx_rates VALUES\n('JPY', 0.0067, '2026-04-01 08:00:00');"
    }
  ],
  "SDE-004": [
    {
      "id": "SDE-004-TC1",
      "label": "Happy Path",
      "description": "Odd/even rolling 7-calendar-day windows across one store.",
      "inputData": {
        "store_orders": [
          [
            1,
            "2026-04-01",
            10
          ],
          [
            1,
            "2026-04-02",
            20
          ],
          [
            1,
            "2026-04-03",
            100
          ],
          [
            1,
            "2026-04-08",
            40
          ]
        ]
      },
      "expectedColumns": [
        "store_id",
        "order_date",
        "rolling_7d_median"
      ],
      "expectedRowsOrValue": [
        [
          1,
          "2026-04-01",
          10
        ],
        [
          1,
          "2026-04-02",
          15
        ],
        [
          1,
          "2026-04-03",
          20
        ],
        [
          1,
          "2026-04-08",
          40
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS store_orders;\nCREATE TABLE store_orders (store_id INTEGER, order_date TEXT, amount REAL);\nINSERT INTO store_orders VALUES\n(1, '2026-04-01', 10),\n(1, '2026-04-02', 20),\n(1, '2026-04-03', 100),\n(1, '2026-04-08', 40);"
    },
    {
      "id": "SDE-004-TC2",
      "label": "Scale/Tie",
      "description": "Multiple stores with tied amounts and out-of-window drops.",
      "inputData": {
        "store_orders": [
          [
            1,
            "2026-04-01",
            10
          ],
          [
            1,
            "2026-04-05",
            30
          ],
          [
            1,
            "2026-04-05",
            50
          ],
          [
            2,
            "2026-04-02",
            100
          ],
          [
            2,
            "2026-04-10",
            20
          ]
        ]
      },
      "expectedColumns": [
        "store_id",
        "order_date",
        "rolling_7d_median"
      ],
      "expectedRowsOrValue": [
        [
          1,
          "2026-04-01",
          10
        ],
        [
          1,
          "2026-04-05",
          30
        ],
        [
          2,
          "2026-04-02",
          100
        ],
        [
          2,
          "2026-04-10",
          20
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS store_orders;\nCREATE TABLE store_orders (store_id INTEGER, order_date TEXT, amount REAL);\nINSERT INTO store_orders VALUES\n(1, '2026-04-01', 10),\n(1, '2026-04-05', 30),\n(1, '2026-04-05', 50),\n(2, '2026-04-02', 100),\n(2, '2026-04-10', 20);"
    },
    {
      "id": "SDE-004-TC3",
      "label": "Edge Cases",
      "description": "NULL amounts ignored from median calculation.",
      "inputData": {
        "store_orders": [
          [
            3,
            "2026-04-01",
            15
          ],
          [
            3,
            "2026-04-02",
            null
          ],
          [
            3,
            "2026-04-03",
            25
          ]
        ]
      },
      "expectedColumns": [
        "store_id",
        "order_date",
        "rolling_7d_median"
      ],
      "expectedRowsOrValue": [
        [
          3,
          "2026-04-01",
          15
        ],
        [
          3,
          "2026-04-02",
          15
        ],
        [
          3,
          "2026-04-03",
          20
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS store_orders;\nCREATE TABLE store_orders (store_id INTEGER, order_date TEXT, amount REAL);\nINSERT INTO store_orders VALUES\n(3, '2026-04-01', 15),\n(3, '2026-04-02', NULL),\n(3, '2026-04-03', 25);"
    }
  ],
  "SDE-005": [
    {
      "id": "SDE-005-TC1",
      "label": "Happy Path",
      "description": "New, Expansion, and Contraction transitions.",
      "inputData": {
        "monthly_subscriptions": [
          [
            1,
            "2026-01-01",
            100
          ],
          [
            1,
            "2026-02-01",
            150
          ],
          [
            2,
            "2026-01-01",
            200
          ],
          [
            2,
            "2026-02-01",
            120
          ]
        ]
      },
      "expectedColumns": [
        "account_id",
        "month",
        "mrr_type"
      ],
      "expectedRowsOrValue": [
        [
          1,
          "2026-01-01",
          "New"
        ],
        [
          1,
          "2026-02-01",
          "Expansion"
        ],
        [
          2,
          "2026-01-01",
          "New"
        ],
        [
          2,
          "2026-02-01",
          "Contraction"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS monthly_subscriptions;\nCREATE TABLE monthly_subscriptions (account_id INTEGER, month TEXT, mrr REAL);\nINSERT INTO monthly_subscriptions VALUES\n(1, '2026-01-01', 100),\n(1, '2026-02-01', 150),\n(2, '2026-01-01', 200),\n(2, '2026-02-01', 120);"
    },
    {
      "id": "SDE-005-TC2",
      "label": "Scale/Tie",
      "description": "Flat retained month plus multi-month gap reactivation.",
      "inputData": {
        "monthly_subscriptions": [
          [
            1,
            "2026-01-01",
            100
          ],
          [
            1,
            "2026-02-01",
            100
          ],
          [
            1,
            "2026-05-01",
            120
          ]
        ]
      },
      "expectedColumns": [
        "account_id",
        "month",
        "mrr_type"
      ],
      "expectedRowsOrValue": [
        [
          1,
          "2026-01-01",
          "New"
        ],
        [
          1,
          "2026-02-01",
          "Retained"
        ],
        [
          1,
          "2026-05-01",
          "Reactivation"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS monthly_subscriptions;\nCREATE TABLE monthly_subscriptions (account_id INTEGER, month TEXT, mrr REAL);\nINSERT INTO monthly_subscriptions VALUES\n(1, '2026-01-01', 100),\n(1, '2026-02-01', 100),\n(1, '2026-05-01', 120);"
    },
    {
      "id": "SDE-005-TC3",
      "label": "Edge Cases",
      "description": "Single-month brand new account.",
      "inputData": {
        "monthly_subscriptions": [
          [
            9,
            "2026-04-01",
            50
          ]
        ]
      },
      "expectedColumns": [
        "account_id",
        "month",
        "mrr_type"
      ],
      "expectedRowsOrValue": [
        [
          9,
          "2026-04-01",
          "New"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS monthly_subscriptions;\nCREATE TABLE monthly_subscriptions (account_id INTEGER, month TEXT, mrr REAL);\nINSERT INTO monthly_subscriptions VALUES\n(9, '2026-04-01', 50);"
    }
  ],
  "SDE-006": [
    {
      "id": "SDE-006-TC1",
      "label": "Happy Path",
      "description": "Overlapping window followed by separate outage.",
      "inputData": {
        "outages": [
          [
            "srv-a",
            "2026-04-01 10:00:00",
            "2026-04-01 10:30:00"
          ],
          [
            "srv-a",
            "2026-04-01 10:15:00",
            "2026-04-01 10:45:00"
          ],
          [
            "srv-a",
            "2026-04-01 12:00:00",
            "2026-04-01 12:20:00"
          ]
        ]
      },
      "expectedColumns": [
        "server_id",
        "merged_start",
        "merged_end"
      ],
      "expectedRowsOrValue": [
        [
          "srv-a",
          "2026-04-01 10:00:00",
          "2026-04-01 10:45:00"
        ],
        [
          "srv-a",
          "2026-04-01 12:00:00",
          "2026-04-01 12:20:00"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS outages;\nCREATE TABLE outages (server_id TEXT, start_ts TEXT, end_ts TEXT);\nINSERT INTO outages VALUES\n('srv-a', '2026-04-01 10:00:00', '2026-04-01 10:30:00'),\n('srv-a', '2026-04-01 10:15:00', '2026-04-01 10:45:00'),\n('srv-a', '2026-04-01 12:00:00', '2026-04-01 12:20:00');"
    },
    {
      "id": "SDE-006-TC2",
      "label": "Scale/Tie",
      "description": "Deeply nested interval inside outer window (tests running MAX vs LAG).",
      "inputData": {
        "outages": [
          [
            "srv-b",
            "2026-04-01 08:00:00",
            "2026-04-01 12:00:00"
          ],
          [
            "srv-b",
            "2026-04-01 09:00:00",
            "2026-04-01 09:30:00"
          ],
          [
            "srv-b",
            "2026-04-01 10:00:00",
            "2026-04-01 13:00:00"
          ]
        ]
      },
      "expectedColumns": [
        "server_id",
        "merged_start",
        "merged_end"
      ],
      "expectedRowsOrValue": [
        [
          "srv-b",
          "2026-04-01 08:00:00",
          "2026-04-01 13:00:00"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS outages;\nCREATE TABLE outages (server_id TEXT, start_ts TEXT, end_ts TEXT);\nINSERT INTO outages VALUES\n('srv-b', '2026-04-01 08:00:00', '2026-04-01 12:00:00'),\n('srv-b', '2026-04-01 09:00:00', '2026-04-01 09:30:00'),\n('srv-b', '2026-04-01 10:00:00', '2026-04-01 13:00:00');"
    },
    {
      "id": "SDE-006-TC3",
      "label": "Edge Cases",
      "description": "Exact touching windows merge cleanly into one interval.",
      "inputData": {
        "outages": [
          [
            "srv-c",
            "2026-04-01 10:00:00",
            "2026-04-01 10:15:00"
          ],
          [
            "srv-c",
            "2026-04-01 10:15:00",
            "2026-04-01 10:30:00"
          ]
        ]
      },
      "expectedColumns": [
        "server_id",
        "merged_start",
        "merged_end"
      ],
      "expectedRowsOrValue": [
        [
          "srv-c",
          "2026-04-01 10:00:00",
          "2026-04-01 10:30:00"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS outages;\nCREATE TABLE outages (server_id TEXT, start_ts TEXT, end_ts TEXT);\nINSERT INTO outages VALUES\n('srv-c', '2026-04-01 10:00:00', '2026-04-01 10:15:00'),\n('srv-c', '2026-04-01 10:15:00', '2026-04-01 10:30:00');"
    }
  ],
  "SDE-007": [
    {
      "id": "SDE-007-TC1",
      "label": "Happy Path",
      "description": "Tied top salary included via DENSE_RANK.",
      "inputData": {
        "sde_employees": [
          [
            1,
            10,
            180000,
            1
          ],
          [
            2,
            10,
            180000,
            1
          ],
          [
            3,
            10,
            160000,
            1
          ],
          [
            4,
            10,
            150000,
            1
          ],
          [
            5,
            10,
            140000,
            1
          ]
        ]
      },
      "expectedColumns": [
        "dept_id",
        "emp_id",
        "salary"
      ],
      "expectedRowsOrValue": [
        [
          10,
          1,
          180000
        ],
        [
          10,
          2,
          180000
        ],
        [
          10,
          3,
          160000
        ],
        [
          10,
          4,
          150000
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS sde_employees;\nCREATE TABLE sde_employees (emp_id INTEGER, dept_id INTEGER, salary INTEGER, active INTEGER);\nINSERT INTO sde_employees VALUES\n(1, 10, 180000, 1),\n(2, 10, 180000, 1),\n(3, 10, 160000, 1),\n(4, 10, 150000, 1),\n(5, 10, 140000, 1);"
    },
    {
      "id": "SDE-007-TC2",
      "label": "Scale/Tie",
      "description": "Department with fewer than 3 employees returns all active.",
      "inputData": {
        "sde_employees": [
          [
            1,
            20,
            200000,
            1
          ],
          [
            2,
            20,
            150000,
            1
          ],
          [
            3,
            30,
            190000,
            1
          ]
        ]
      },
      "expectedColumns": [
        "dept_id",
        "emp_id",
        "salary"
      ],
      "expectedRowsOrValue": [
        [
          20,
          1,
          200000
        ],
        [
          20,
          2,
          150000
        ],
        [
          30,
          3,
          190000
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS sde_employees;\nCREATE TABLE sde_employees (emp_id INTEGER, dept_id INTEGER, salary INTEGER, active INTEGER);\nINSERT INTO sde_employees VALUES\n(1, 20, 200000, 1),\n(2, 20, 150000, 1),\n(3, 30, 190000, 1);"
    },
    {
      "id": "SDE-007-TC3",
      "label": "Edge Cases",
      "description": "Inactive staff and NULL salaries excluded.",
      "inputData": {
        "sde_employees": [
          [
            1,
            10,
            300000,
            0
          ],
          [
            2,
            10,
            null,
            1
          ],
          [
            3,
            10,
            120000,
            1
          ]
        ]
      },
      "expectedColumns": [
        "dept_id",
        "emp_id",
        "salary"
      ],
      "expectedRowsOrValue": [
        [
          10,
          3,
          120000
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS sde_employees;\nCREATE TABLE sde_employees (emp_id INTEGER, dept_id INTEGER, salary INTEGER, active INTEGER);\nINSERT INTO sde_employees VALUES\n(1, 10, 300000, 0),\n(2, 10, NULL, 1),\n(3, 10, 120000, 1);"
    }
  ],
  "SDE-008": [
    {
      "id": "SDE-008-TC1",
      "label": "Happy Path",
      "description": "Pair within 3 minutes both flagged; payment 30 minutes later excluded.",
      "inputData": {
        "payments": [
          [
            1,
            100,
            5,
            2500,
            "succeeded",
            "2026-04-01 10:00:00"
          ],
          [
            2,
            100,
            5,
            2500,
            "succeeded",
            "2026-04-01 10:03:00"
          ],
          [
            3,
            100,
            5,
            2500,
            "succeeded",
            "2026-04-01 10:30:00"
          ]
        ]
      },
      "expectedColumns": [
        "payment_id"
      ],
      "expectedRowsOrValue": [
        [
          1
        ],
        [
          2
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS payments;\nCREATE TABLE payments (payment_id INTEGER, merchant_id INTEGER, customer_id INTEGER, amount_cents INTEGER, status TEXT, created_at TEXT);\nINSERT INTO payments VALUES\n(1, 100, 5, 2500, 'succeeded', '2026-04-01 10:00:00'),\n(2, 100, 5, 2500, 'succeeded', '2026-04-01 10:03:00'),\n(3, 100, 5, 2500, 'succeeded', '2026-04-01 10:30:00');"
    },
    {
      "id": "SDE-008-TC2",
      "label": "Scale/Tie",
      "description": "Exact 300-second boundary included; 301-second excluded.",
      "inputData": {
        "payments": [
          [
            10,
            1,
            1,
            999,
            "succeeded",
            "2026-04-01 12:00:00"
          ],
          [
            11,
            1,
            1,
            999,
            "succeeded",
            "2026-04-01 12:05:00"
          ],
          [
            12,
            1,
            1,
            999,
            "succeeded",
            "2026-04-01 12:10:01"
          ]
        ]
      },
      "expectedColumns": [
        "payment_id"
      ],
      "expectedRowsOrValue": [
        [
          10
        ],
        [
          11
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS payments;\nCREATE TABLE payments (payment_id INTEGER, merchant_id INTEGER, customer_id INTEGER, amount_cents INTEGER, status TEXT, created_at TEXT);\nINSERT INTO payments VALUES\n(10, 1, 1, 999, 'succeeded', '2026-04-01 12:00:00'),\n(11, 1, 1, 999, 'succeeded', '2026-04-01 12:05:00'),\n(12, 1, 1, 999, 'succeeded', '2026-04-01 12:10:01');"
    },
    {
      "id": "SDE-008-TC3",
      "label": "Edge Cases",
      "description": "Failed retries excluded before duplicate detection.",
      "inputData": {
        "payments": [
          [
            1,
            2,
            2,
            500,
            "failed",
            "2026-04-01 10:00:00"
          ],
          [
            2,
            2,
            2,
            500,
            "succeeded",
            "2026-04-01 10:01:00"
          ]
        ]
      },
      "expectedColumns": [
        "payment_id"
      ],
      "expectedRowsOrValue": [],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS payments;\nCREATE TABLE payments (payment_id INTEGER, merchant_id INTEGER, customer_id INTEGER, amount_cents INTEGER, status TEXT, created_at TEXT);\nINSERT INTO payments VALUES\n(1, 2, 2, 500, 'failed', '2026-04-01 10:00:00'),\n(2, 2, 2, 500, 'succeeded', '2026-04-01 10:01:00');"
    }
  ],
  "SDE-009": [
    {
      "id": "SDE-009-TC1",
      "label": "Happy Path",
      "description": "Clean 80 / 15 / 5 revenue split.",
      "inputData": {
        "sku_sales": [
          [
            "A",
            800
          ],
          [
            "B",
            150
          ],
          [
            "C",
            50
          ]
        ]
      },
      "expectedColumns": [
        "sku_id",
        "cum_share",
        "tier"
      ],
      "expectedRowsOrValue": [
        [
          "A",
          0.8,
          "A"
        ],
        [
          "B",
          0.95,
          "B"
        ],
        [
          "C",
          1,
          "C"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS sku_sales;\nCREATE TABLE sku_sales (sku_id TEXT, revenue REAL);\nINSERT INTO sku_sales VALUES\n('A', 800),\n('B', 150),\n('C', 50);"
    },
    {
      "id": "SDE-009-TC2",
      "label": "Scale/Tie",
      "description": "Tied SKUs ordered deterministically by sku_id using ROWS frame.",
      "inputData": {
        "sku_sales": [
          [
            "S1",
            500
          ],
          [
            "S2",
            500
          ]
        ]
      },
      "expectedColumns": [
        "sku_id",
        "cum_share",
        "tier"
      ],
      "expectedRowsOrValue": [
        [
          "S1",
          0.5,
          "A"
        ],
        [
          "S2",
          1,
          "A"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS sku_sales;\nCREATE TABLE sku_sales (sku_id TEXT, revenue REAL);\nINSERT INTO sku_sales VALUES\n('S1', 500),\n('S2', 500);"
    },
    {
      "id": "SDE-009-TC3",
      "label": "Edge Cases",
      "description": "Zero total revenue guarded with NULLIF.",
      "inputData": {
        "sku_sales": [
          [
            "Z",
            0
          ]
        ]
      },
      "expectedColumns": [
        "sku_id",
        "cum_share",
        "tier"
      ],
      "expectedRowsOrValue": [
        [
          "Z",
          null,
          "C"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS sku_sales;\nCREATE TABLE sku_sales (sku_id TEXT, revenue REAL);\nINSERT INTO sku_sales VALUES\n('Z', 0);"
    }
  ],
  "SDE-010": [
    {
      "id": "SDE-010-TC1",
      "label": "Happy Path",
      "description": "Detects Missing, Extra, and Amount Drift > $0.01.",
      "inputData": {
        "bronze_orders": [
          [
            1,
            100
          ],
          [
            2,
            50
          ],
          [
            3,
            75
          ]
        ],
        "gold_orders": [
          [
            1,
            100
          ],
          [
            2,
            55
          ],
          [
            4,
            20
          ]
        ]
      },
      "expectedColumns": [
        "order_id",
        "issue"
      ],
      "expectedRowsOrValue": [
        [
          2,
          "Amount Drift"
        ],
        [
          3,
          "Missing in Gold"
        ],
        [
          4,
          "Extra in Gold"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS bronze_orders;\nCREATE TABLE bronze_orders (order_id INTEGER, amount REAL);\nINSERT INTO bronze_orders VALUES\n(1, 100),\n(2, 50),\n(3, 75);\nDROP TABLE IF EXISTS gold_orders;\nCREATE TABLE gold_orders (order_id INTEGER, amount REAL);\nINSERT INTO gold_orders VALUES\n(1, 100),\n(2, 55),\n(4, 20);"
    },
    {
      "id": "SDE-010-TC2",
      "label": "Scale/Tie",
      "description": "Sub-cent float noise (<= 0.01) is ignored.",
      "inputData": {
        "bronze_orders": [
          [
            1,
            10.004
          ]
        ],
        "gold_orders": [
          [
            1,
            10.009
          ]
        ]
      },
      "expectedColumns": [
        "order_id",
        "issue"
      ],
      "expectedRowsOrValue": [],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS bronze_orders;\nCREATE TABLE bronze_orders (order_id INTEGER, amount REAL);\nINSERT INTO bronze_orders VALUES\n(1, 10.004);\nDROP TABLE IF EXISTS gold_orders;\nCREATE TABLE gold_orders (order_id INTEGER, amount REAL);\nINSERT INTO gold_orders VALUES\n(1, 10.009);"
    },
    {
      "id": "SDE-010-TC3",
      "label": "Edge Cases",
      "description": "Exact full parity returns 0 rows.",
      "inputData": {
        "bronze_orders": [
          [
            1,
            42
          ]
        ],
        "gold_orders": [
          [
            1,
            42
          ]
        ]
      },
      "expectedColumns": [
        "order_id",
        "issue"
      ],
      "expectedRowsOrValue": [],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS bronze_orders;\nCREATE TABLE bronze_orders (order_id INTEGER, amount REAL);\nINSERT INTO bronze_orders VALUES\n(1, 42);\nDROP TABLE IF EXISTS gold_orders;\nCREATE TABLE gold_orders (order_id INTEGER, amount REAL);\nINSERT INTO gold_orders VALUES\n(1, 42);"
    }
  ],
  "SDE-011": [
    {
      "id": "SDE-011-TC1",
      "label": "Happy Path",
      "description": "Handles A -> A -> B -> A state flip cleanly.",
      "inputData": {
        "cust_snapshots": [
          [
            1,
            "free",
            "2026-04-01"
          ],
          [
            1,
            "free",
            "2026-04-02"
          ],
          [
            1,
            "pro",
            "2026-04-03"
          ],
          [
            1,
            "free",
            "2026-04-04"
          ]
        ]
      },
      "expectedColumns": [
        "customer_id",
        "plan",
        "valid_from",
        "valid_to",
        "is_current"
      ],
      "expectedRowsOrValue": [
        [
          1,
          "free",
          "2026-04-01",
          "2026-04-03",
          0
        ],
        [
          1,
          "pro",
          "2026-04-03",
          "2026-04-04",
          0
        ],
        [
          1,
          "free",
          "2026-04-04",
          null,
          1
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS cust_snapshots;\nCREATE TABLE cust_snapshots (customer_id INTEGER, plan TEXT, snapshot_date TEXT);\nINSERT INTO cust_snapshots VALUES\n(1, 'free', '2026-04-01'),\n(1, 'free', '2026-04-02'),\n(1, 'pro', '2026-04-03'),\n(1, 'free', '2026-04-04');"
    },
    {
      "id": "SDE-011-TC2",
      "label": "Scale/Tie",
      "description": "Multi-customer unchanged history collapses to 1 current row each.",
      "inputData": {
        "cust_snapshots": [
          [
            1,
            "pro",
            "2026-04-01"
          ],
          [
            1,
            "pro",
            "2026-04-02"
          ],
          [
            2,
            "ent",
            "2026-04-01"
          ]
        ]
      },
      "expectedColumns": [
        "customer_id",
        "plan",
        "valid_from",
        "valid_to",
        "is_current"
      ],
      "expectedRowsOrValue": [
        [
          1,
          "pro",
          "2026-04-01",
          null,
          1
        ],
        [
          2,
          "ent",
          "2026-04-01",
          null,
          1
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS cust_snapshots;\nCREATE TABLE cust_snapshots (customer_id INTEGER, plan TEXT, snapshot_date TEXT);\nINSERT INTO cust_snapshots VALUES\n(1, 'pro', '2026-04-01'),\n(1, 'pro', '2026-04-02'),\n(2, 'ent', '2026-04-01');"
    },
    {
      "id": "SDE-011-TC3",
      "label": "Edge Cases",
      "description": "NULL plan values treated cleanly without breaking equality.",
      "inputData": {
        "cust_snapshots": [
          [
            7,
            null,
            "2026-04-01"
          ],
          [
            7,
            null,
            "2026-04-02"
          ],
          [
            7,
            "pro",
            "2026-04-03"
          ]
        ]
      },
      "expectedColumns": [
        "customer_id",
        "plan",
        "valid_from",
        "valid_to",
        "is_current"
      ],
      "expectedRowsOrValue": [
        [
          7,
          null,
          "2026-04-01",
          "2026-04-03",
          0
        ],
        [
          7,
          "pro",
          "2026-04-03",
          null,
          1
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS cust_snapshots;\nCREATE TABLE cust_snapshots (customer_id INTEGER, plan TEXT, snapshot_date TEXT);\nINSERT INTO cust_snapshots VALUES\n(7, NULL, '2026-04-01'),\n(7, NULL, '2026-04-02'),\n(7, 'pro', '2026-04-03');"
    }
  ],
  "SDE-012": [
    {
      "id": "SDE-012-TC1",
      "label": "Happy Path",
      "description": "Attributed and organic unattributed conversions.",
      "inputData": {
        "conversions": [
          [
            1,
            10,
            "2026-04-20 12:00:00"
          ],
          [
            2,
            20,
            "2026-04-20 12:00:00"
          ]
        ],
        "touchpoints": [
          [
            10,
            "seo",
            "2026-04-10 10:00:00"
          ],
          [
            10,
            "email",
            "2026-04-19 10:00:00"
          ]
        ]
      },
      "expectedColumns": [
        "conv_id",
        "first_touch",
        "last_touch"
      ],
      "expectedRowsOrValue": [
        [
          1,
          "seo",
          "email"
        ],
        [
          2,
          "Unattributed",
          "Unattributed"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS conversions;\nCREATE TABLE conversions (conv_id INTEGER, user_id INTEGER, conv_ts TEXT);\nINSERT INTO conversions VALUES\n(1, 10, '2026-04-20 12:00:00'),\n(2, 20, '2026-04-20 12:00:00');\nDROP TABLE IF EXISTS touchpoints;\nCREATE TABLE touchpoints (user_id INTEGER, channel TEXT, touch_ts TEXT);\nINSERT INTO touchpoints VALUES\n(10, 'seo', '2026-04-10 10:00:00'),\n(10, 'email', '2026-04-19 10:00:00');"
    },
    {
      "id": "SDE-012-TC2",
      "label": "Scale/Tie",
      "description": "Excludes post-conversion and >14-day old touchpoints.",
      "inputData": {
        "conversions": [
          [
            1,
            30,
            "2026-04-20 12:00:00"
          ]
        ],
        "touchpoints": [
          [
            30,
            "too_old",
            "2026-04-01 00:00:00"
          ],
          [
            30,
            "valid_ad",
            "2026-04-15 00:00:00"
          ],
          [
            30,
            "post_conv",
            "2026-04-21 00:00:00"
          ]
        ]
      },
      "expectedColumns": [
        "conv_id",
        "first_touch",
        "last_touch"
      ],
      "expectedRowsOrValue": [
        [
          1,
          "valid_ad",
          "valid_ad"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS conversions;\nCREATE TABLE conversions (conv_id INTEGER, user_id INTEGER, conv_ts TEXT);\nINSERT INTO conversions VALUES\n(1, 30, '2026-04-20 12:00:00');\nDROP TABLE IF EXISTS touchpoints;\nCREATE TABLE touchpoints (user_id INTEGER, channel TEXT, touch_ts TEXT);\nINSERT INTO touchpoints VALUES\n(30, 'too_old', '2026-04-01 00:00:00'),\n(30, 'valid_ad', '2026-04-15 00:00:00'),\n(30, 'post_conv', '2026-04-21 00:00:00');"
    },
    {
      "id": "SDE-012-TC3",
      "label": "Edge Cases",
      "description": "Exact 14-day boundary included.",
      "inputData": {
        "conversions": [
          [
            1,
            40,
            "2026-04-20 12:00:00"
          ]
        ],
        "touchpoints": [
          [
            40,
            "boundary_ad",
            "2026-04-06 12:00:00"
          ]
        ]
      },
      "expectedColumns": [
        "conv_id",
        "first_touch",
        "last_touch"
      ],
      "expectedRowsOrValue": [
        [
          1,
          "boundary_ad",
          "boundary_ad"
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS conversions;\nCREATE TABLE conversions (conv_id INTEGER, user_id INTEGER, conv_ts TEXT);\nINSERT INTO conversions VALUES\n(1, 40, '2026-04-20 12:00:00');\nDROP TABLE IF EXISTS touchpoints;\nCREATE TABLE touchpoints (user_id INTEGER, channel TEXT, touch_ts TEXT);\nINSERT INTO touchpoints VALUES\n(40, 'boundary_ad', '2026-04-06 12:00:00');"
    }
  ],
  "SDE-013": [
    {
      "id": "SDE-013-TC1",
      "label": "Happy Path",
      "description": "Multi-item order keeps shipping_fee exact once.",
      "inputData": {
        "fo_orders": [
          [
            1,
            10
          ],
          [
            2,
            5
          ]
        ],
        "fo_items": [
          [
            1,
            20
          ],
          [
            1,
            30
          ],
          [
            2,
            15
          ]
        ]
      },
      "expectedColumns": [
        "order_id",
        "shipping_fee",
        "items_total"
      ],
      "expectedRowsOrValue": [
        [
          1,
          10,
          50
        ],
        [
          2,
          5,
          15
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS fo_orders;\nCREATE TABLE fo_orders (order_id INTEGER, shipping_fee REAL);\nINSERT INTO fo_orders VALUES\n(1, 10),\n(2, 5);\nDROP TABLE IF EXISTS fo_items;\nCREATE TABLE fo_items (order_id INTEGER, item_amount REAL);\nINSERT INTO fo_items VALUES\n(1, 20),\n(1, 30),\n(2, 15);"
    },
    {
      "id": "SDE-013-TC2",
      "label": "Scale/Tie",
      "description": "Order with 4 line items does not quadruple shipping.",
      "inputData": {
        "fo_orders": [
          [
            10,
            12.5
          ]
        ],
        "fo_items": [
          [
            10,
            1
          ],
          [
            10,
            2
          ],
          [
            10,
            3
          ],
          [
            10,
            4
          ]
        ]
      },
      "expectedColumns": [
        "order_id",
        "shipping_fee",
        "items_total"
      ],
      "expectedRowsOrValue": [
        [
          10,
          12.5,
          10
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS fo_orders;\nCREATE TABLE fo_orders (order_id INTEGER, shipping_fee REAL);\nINSERT INTO fo_orders VALUES\n(10, 12.5);\nDROP TABLE IF EXISTS fo_items;\nCREATE TABLE fo_items (order_id INTEGER, item_amount REAL);\nINSERT INTO fo_items VALUES\n(10, 1),\n(10, 2),\n(10, 3),\n(10, 4);"
    },
    {
      "id": "SDE-013-TC3",
      "label": "Edge Cases",
      "description": "Order with zero line items returns items_total = 0.0.",
      "inputData": {
        "fo_orders": [
          [
            99,
            7
          ]
        ],
        "fo_items": []
      },
      "expectedColumns": [
        "order_id",
        "shipping_fee",
        "items_total"
      ],
      "expectedRowsOrValue": [
        [
          99,
          7,
          0
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS fo_orders;\nCREATE TABLE fo_orders (order_id INTEGER, shipping_fee REAL);\nINSERT INTO fo_orders VALUES\n(99, 7);\nDROP TABLE IF EXISTS fo_items;\nCREATE TABLE fo_items (order_id INTEGER, item_amount REAL);"
    }
  ],
  "SDE-014": [
    {
      "id": "SDE-014-TC1",
      "label": "Happy Path",
      "description": "Bike = 2 * 10 * $2 spokes + 1 * $100 frame = $140.",
      "inputData": {
        "bom": [
          [
            "bike",
            "wheel",
            2
          ],
          [
            "wheel",
            "spoke",
            10
          ],
          [
            "bike",
            "frame",
            1
          ]
        ],
        "part_costs": [
          [
            "spoke",
            2
          ],
          [
            "frame",
            100
          ]
        ]
      },
      "expectedColumns": [
        "root_product",
        "total_cost"
      ],
      "expectedRowsOrValue": [
        [
          "bike",
          140
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS bom;\nCREATE TABLE bom (parent_id TEXT, child_id TEXT, qty INTEGER);\nINSERT INTO bom VALUES\n('bike', 'wheel', 2),\n('wheel', 'spoke', 10),\n('bike', 'frame', 1);\nDROP TABLE IF EXISTS part_costs;\nCREATE TABLE part_costs (part_id TEXT, unit_cost REAL);\nINSERT INTO part_costs VALUES\n('spoke', 2),\n('frame', 100);"
    },
    {
      "id": "SDE-014-TC2",
      "label": "Scale/Tie",
      "description": "Two independent products rolled up simultaneously.",
      "inputData": {
        "bom": [
          [
            "p1",
            "sub",
            3
          ],
          [
            "sub",
            "bolt",
            4
          ],
          [
            "p2",
            "bolt",
            5
          ]
        ],
        "part_costs": [
          [
            "bolt",
            1.5
          ]
        ]
      },
      "expectedColumns": [
        "root_product",
        "total_cost"
      ],
      "expectedRowsOrValue": [
        [
          "p1",
          18
        ],
        [
          "p2",
          7.5
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS bom;\nCREATE TABLE bom (parent_id TEXT, child_id TEXT, qty INTEGER);\nINSERT INTO bom VALUES\n('p1', 'sub', 3),\n('sub', 'bolt', 4),\n('p2', 'bolt', 5);\nDROP TABLE IF EXISTS part_costs;\nCREATE TABLE part_costs (part_id TEXT, unit_cost REAL);\nINSERT INTO part_costs VALUES\n('bolt', 1.5);"
    },
    {
      "id": "SDE-014-TC3",
      "label": "Edge Cases",
      "description": "Cyclic sub-assembly edge stops cleanly without infinite recursion.",
      "inputData": {
        "bom": [
          [
            "root",
            "a",
            1
          ],
          [
            "a",
            "b",
            2
          ],
          [
            "b",
            "a",
            1
          ]
        ],
        "part_costs": [
          [
            "b",
            10
          ]
        ]
      },
      "expectedColumns": [
        "root_product",
        "total_cost"
      ],
      "expectedRowsOrValue": [
        [
          "root",
          20
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS bom;\nCREATE TABLE bom (parent_id TEXT, child_id TEXT, qty INTEGER);\nINSERT INTO bom VALUES\n('root', 'a', 1),\n('a', 'b', 2),\n('b', 'a', 1);\nDROP TABLE IF EXISTS part_costs;\nCREATE TABLE part_costs (part_id TEXT, unit_cost REAL);\nINSERT INTO part_costs VALUES\n('b', 10);"
    }
  ],
  "SDE-015": [
    {
      "id": "SDE-015-TC1",
      "label": "Happy Path",
      "description": "Filters strictly calendar year 2026 using sargable range bounds.",
      "inputData": {
        "wh_orders": [
          [
            1,
            10,
            "2026-01-15 10:00:00",
            100
          ],
          [
            2,
            10,
            "2026-06-20 12:00:00",
            250
          ],
          [
            3,
            20,
            "2025-12-31 23:59:59",
            999
          ]
        ]
      },
      "expectedColumns": [
        "customer_id",
        "total_2026_spend"
      ],
      "expectedRowsOrValue": [
        [
          10,
          350
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS wh_orders;\nCREATE TABLE wh_orders (order_id INTEGER, customer_id INTEGER, order_ts TEXT, net_amount REAL);\nINSERT INTO wh_orders VALUES\n(1, 10, '2026-01-15 10:00:00', 100),\n(2, 10, '2026-06-20 12:00:00', 250),\n(3, 20, '2025-12-31 23:59:59', 999);"
    },
    {
      "id": "SDE-015-TC2",
      "label": "Scale/Tie",
      "description": "Multi-customer ranking with exact boundary on 2026-01-01 and 2027-01-01.",
      "inputData": {
        "wh_orders": [
          [
            1,
            1,
            "2026-01-01 00:00:00",
            50
          ],
          [
            2,
            2,
            "2026-12-31 23:59:59",
            50
          ],
          [
            3,
            2,
            "2027-01-01 00:00:00",
            999
          ]
        ]
      },
      "expectedColumns": [
        "customer_id",
        "total_2026_spend"
      ],
      "expectedRowsOrValue": [
        [
          1,
          50
        ],
        [
          2,
          50
        ]
      ],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS wh_orders;\nCREATE TABLE wh_orders (order_id INTEGER, customer_id INTEGER, order_ts TEXT, net_amount REAL);\nINSERT INTO wh_orders VALUES\n(1, 1, '2026-01-01 00:00:00', 50),\n(2, 2, '2026-12-31 23:59:59', 50),\n(3, 2, '2027-01-01 00:00:00', 999);"
    },
    {
      "id": "SDE-015-TC3",
      "label": "Edge Cases",
      "description": "Zero rows inside 2026 returns empty result set.",
      "inputData": {
        "wh_orders": [
          [
            1,
            1,
            "2025-05-01 00:00:00",
            100
          ]
        ]
      },
      "expectedColumns": [
        "customer_id",
        "total_2026_spend"
      ],
      "expectedRowsOrValue": [],
      "orderSensitive": true,
      "sqlSetup": "DROP TABLE IF EXISTS wh_orders;\nCREATE TABLE wh_orders (order_id INTEGER, customer_id INTEGER, order_ts TEXT, net_amount REAL);\nINSERT INTO wh_orders VALUES\n(1, 1, '2025-05-01 00:00:00', 100);"
    }
  ]
};
