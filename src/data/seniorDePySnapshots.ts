import { ProblemTestCase } from './types';

export const SDE_PY_SNAPSHOTS: Record<string, ProblemTestCase[]> = {
  "SDE-031": [
    {
      "id": "SDE-031-TC1",
      "label": "Happy Path",
      "description": "Standard stream top-2",
      "inputData": "top_k_keys(['a','b','a','c','a','b'], 2)",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[\"a\", \"b\"]",
      "orderSensitive": true,
      "pythonExpression": "top_k_keys(['a','b','a','c','a','b'], 2)",
      "expectedJson": "[\"a\", \"b\"]"
    },
    {
      "id": "SDE-031-TC2",
      "label": "Scale/Tie",
      "description": "Alphabetical tie-breaker",
      "inputData": "top_k_keys(['z','a','z','a','b'], 2)",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[\"a\", \"z\"]",
      "orderSensitive": true,
      "pythonExpression": "top_k_keys(['z','a','z','a','b'], 2)",
      "expectedJson": "[\"a\", \"z\"]"
    },
    {
      "id": "SDE-031-TC3",
      "label": "Edge Cases",
      "description": "Empty stream returns empty list",
      "inputData": "top_k_keys([], 3)",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[]",
      "orderSensitive": true,
      "pythonExpression": "top_k_keys([], 3)",
      "expectedJson": "[]"
    }
  ],
  "SDE-032": [
    {
      "id": "SDE-032-TC1",
      "label": "Happy Path",
      "description": "Linear DAG layers",
      "inputData": "topo_layers(['a','b','c'], [('a','b'),('b','c')])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[[\"a\"], [\"b\"], [\"c\"]]",
      "orderSensitive": true,
      "pythonExpression": "topo_layers(['a','b','c'], [('a','b'),('b','c')])",
      "expectedJson": "[[\"a\"], [\"b\"], [\"c\"]]"
    },
    {
      "id": "SDE-032-TC2",
      "label": "Scale/Tie",
      "description": "Diamond parallel wave",
      "inputData": "topo_layers(['a','b','c','d'], [('a','c'),('b','c'),('c','d')])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[[\"a\", \"b\"], [\"c\"], [\"d\"]]",
      "orderSensitive": true,
      "pythonExpression": "topo_layers(['a','b','c','d'], [('a','c'),('b','c'),('c','d')])",
      "expectedJson": "[[\"a\", \"b\"], [\"c\"], [\"d\"]]"
    },
    {
      "id": "SDE-032-TC3",
      "label": "Edge Cases",
      "description": "Cycle returns None",
      "inputData": "topo_layers(['a','b'], [('a','b'),('b','a')])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "null",
      "orderSensitive": true,
      "pythonExpression": "topo_layers(['a','b'], [('a','b'),('b','a')])",
      "expectedJson": "null"
    }
  ],
  "SDE-033": [
    {
      "id": "SDE-033-TC1",
      "label": "Happy Path",
      "description": "Counts valid JSONL lines",
      "inputData": "count_valid_events(['{\"event_type\":\"click\"}','{\"event_type\":\"view\"}','{\"event_type\":\"click\"}'])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "{\"click\": 2, \"view\": 1}",
      "orderSensitive": true,
      "pythonExpression": "count_valid_events(['{\"event_type\":\"click\"}','{\"event_type\":\"view\"}','{\"event_type\":\"click\"}'])",
      "expectedJson": "{\"click\": 2, \"view\": 1}"
    },
    {
      "id": "SDE-033-TC2",
      "label": "Scale/Tie",
      "description": "Skips malformed and missing keys",
      "inputData": "count_valid_events(['bad json','{\"event_type\":\"buy\"}','{\"other\":1}'])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "{\"buy\": 1}",
      "orderSensitive": true,
      "pythonExpression": "count_valid_events(['bad json','{\"event_type\":\"buy\"}','{\"other\":1}'])",
      "expectedJson": "{\"buy\": 1}"
    },
    {
      "id": "SDE-033-TC3",
      "label": "Edge Cases",
      "description": "Empty input returns empty dict",
      "inputData": "count_valid_events([])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "{}",
      "orderSensitive": true,
      "pythonExpression": "count_valid_events([])",
      "expectedJson": "{}"
    }
  ],
  "SDE-034": [
    {
      "id": "SDE-034-TC1",
      "label": "Happy Path",
      "description": "LRU eviction after get",
      "inputData": "run_lru_ttl(2, [('put','a',1,10),('put','b',2,10),('get','a',5),('put','c',3,10),('get','b',6)])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[1, null]",
      "orderSensitive": true,
      "pythonExpression": "run_lru_ttl(2, [('put','a',1,10),('put','b',2,10),('get','a',5),('put','c',3,10),('get','b',6)])",
      "expectedJson": "[1, null]"
    },
    {
      "id": "SDE-034-TC2",
      "label": "Scale/Tie",
      "description": "Exact TTL expiry boundary",
      "inputData": "run_lru_ttl(1, [('put','x',9,5),('get','x',5)])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[null]",
      "orderSensitive": true,
      "pythonExpression": "run_lru_ttl(1, [('put','x',9,5),('get','x',5)])",
      "expectedJson": "[null]"
    },
    {
      "id": "SDE-034-TC3",
      "label": "Edge Cases",
      "description": "Missing key returns None",
      "inputData": "run_lru_ttl(2, [('get','missing',0)])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[null]",
      "orderSensitive": true,
      "pythonExpression": "run_lru_ttl(2, [('get','missing',0)])",
      "expectedJson": "[null]"
    }
  ],
  "SDE-035": [
    {
      "id": "SDE-035-TC1",
      "label": "Happy Path",
      "description": "Merges 3 sorted shards",
      "inputData": "k_way_merge([[1,4,7],[2,5,8],[3,6]])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[1, 2, 3, 4, 5, 6, 7, 8]",
      "orderSensitive": true,
      "pythonExpression": "k_way_merge([[1,4,7],[2,5,8],[3,6]])",
      "expectedJson": "[1, 2, 3, 4, 5, 6, 7, 8]"
    },
    {
      "id": "SDE-035-TC2",
      "label": "Scale/Tie",
      "description": "Preserves duplicate values",
      "inputData": "k_way_merge([[1,2],[1,2],[1]])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[1, 1, 1, 2, 2]",
      "orderSensitive": true,
      "pythonExpression": "k_way_merge([[1,2],[1,2],[1]])",
      "expectedJson": "[1, 1, 1, 2, 2]"
    },
    {
      "id": "SDE-035-TC3",
      "label": "Edge Cases",
      "description": "Empty shards return empty list",
      "inputData": "k_way_merge([[],[]])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[]",
      "orderSensitive": true,
      "pythonExpression": "k_way_merge([[],[]])",
      "expectedJson": "[]"
    }
  ],
  "SDE-036": [
    {
      "id": "SDE-036-TC1",
      "label": "Happy Path",
      "description": "Blocks 3rd/4th requests in 5s window",
      "inputData": "allow_requests([0, 1, 2, 3], 2, 5)",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[true, true, false, false]",
      "orderSensitive": true,
      "pythonExpression": "allow_requests([0, 1, 2, 3], 2, 5)",
      "expectedJson": "[true, true, false, false]"
    },
    {
      "id": "SDE-036-TC2",
      "label": "Scale/Tie",
      "description": "Window slides cleanly at exact boundary",
      "inputData": "allow_requests([0, 1, 5, 6], 2, 5)",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[true, true, true, true]",
      "orderSensitive": true,
      "pythonExpression": "allow_requests([0, 1, 5, 6], 2, 5)",
      "expectedJson": "[true, true, true, true]"
    },
    {
      "id": "SDE-036-TC3",
      "label": "Edge Cases",
      "description": "Empty timestamp stream",
      "inputData": "allow_requests([], 2, 5)",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[]",
      "orderSensitive": true,
      "pythonExpression": "allow_requests([], 2, 5)",
      "expectedJson": "[]"
    }
  ],
  "SDE-037": [
    {
      "id": "SDE-037-TC1",
      "label": "Happy Path",
      "description": "Merged windows and SLA gaps",
      "inputData": "merge_and_gaps([[2,5],[4,7],[10,12]], 0, 15)",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[[[2, 7], [10, 12]], [[0, 2], [7, 10], [12, 15]]]",
      "orderSensitive": true,
      "pythonExpression": "merge_and_gaps([[2,5],[4,7],[10,12]], 0, 15)",
      "expectedJson": "[[[2, 7], [10, 12]], [[0, 2], [7, 10], [12, 15]]]"
    },
    {
      "id": "SDE-037-TC2",
      "label": "Scale/Tie",
      "description": "Touching windows leave zero gaps",
      "inputData": "merge_and_gaps([[0,5],[5,10]], 0, 10)",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[[[0, 10]], []]",
      "orderSensitive": true,
      "pythonExpression": "merge_and_gaps([[0,5],[5,10]], 0, 10)",
      "expectedJson": "[[[0, 10]], []]"
    },
    {
      "id": "SDE-037-TC3",
      "label": "Edge Cases",
      "description": "Empty intervals return full day gap",
      "inputData": "merge_and_gaps([], 0, 10)",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[[], [[0, 10]]]",
      "orderSensitive": true,
      "pythonExpression": "merge_and_gaps([], 0, 10)",
      "expectedJson": "[[], [[0, 10]]]"
    }
  ],
  "SDE-038": [
    {
      "id": "SDE-038-TC1",
      "label": "Happy Path",
      "description": "Flattens nested dict",
      "inputData": "flatten_json({'user': {'id': 1, 'name': 'Ada'}})",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "{\"user.id\": 1, \"user.name\": \"Ada\"}",
      "orderSensitive": true,
      "pythonExpression": "flatten_json({'user': {'id': 1, 'name': 'Ada'}})",
      "expectedJson": "{\"user.id\": 1, \"user.name\": \"Ada\"}"
    },
    {
      "id": "SDE-038-TC2",
      "label": "Scale/Tie",
      "description": "Preserves None and lists",
      "inputData": "flatten_json({'a': {'b': {'c': None}}, 'd': [1, 2]})",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "{\"a.b.c\": null, \"d\": [1, 2]}",
      "orderSensitive": true,
      "pythonExpression": "flatten_json({'a': {'b': {'c': None}}, 'd': [1, 2]})",
      "expectedJson": "{\"a.b.c\": null, \"d\": [1, 2]}"
    },
    {
      "id": "SDE-038-TC3",
      "label": "Edge Cases",
      "description": "Empty dict returns empty dict",
      "inputData": "flatten_json({})",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "{\"\": {}}",
      "orderSensitive": true,
      "pythonExpression": "flatten_json({})",
      "expectedJson": "{\"\": {}}"
    }
  ],
  "SDE-039": [
    {
      "id": "SDE-039-TC1",
      "label": "Happy Path",
      "description": "Stitches transitive identity graph",
      "inputData": "resolve_clusters([('e1','d1'),('d1','p1'),('e2','p2')])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[[\"d1\", \"e1\", \"p1\"], [\"e2\", \"p2\"]]",
      "orderSensitive": true,
      "pythonExpression": "resolve_clusters([('e1','d1'),('d1','p1'),('e2','p2')])",
      "expectedJson": "[[\"d1\", \"e1\", \"p1\"], [\"e2\", \"p2\"]]"
    },
    {
      "id": "SDE-039-TC2",
      "label": "Scale/Tie",
      "description": "Skips poisoned null placeholder",
      "inputData": "resolve_clusters([('a','null'),('b','c')])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[[\"b\", \"c\"]]",
      "orderSensitive": true,
      "pythonExpression": "resolve_clusters([('a','null'),('b','c')])",
      "expectedJson": "[[\"b\", \"c\"]]"
    },
    {
      "id": "SDE-039-TC3",
      "label": "Edge Cases",
      "description": "Empty pairs list",
      "inputData": "resolve_clusters([])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[]",
      "orderSensitive": true,
      "pythonExpression": "resolve_clusters([])",
      "expectedJson": "[]"
    }
  ],
  "SDE-040": [
    {
      "id": "SDE-040-TC1",
      "label": "Happy Path",
      "description": "1k items at 1% FP rate",
      "inputData": "bloom_sizing(1000, 0.01)",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[9586, 7]",
      "orderSensitive": true,
      "pythonExpression": "bloom_sizing(1000, 0.01)",
      "expectedJson": "[9586, 7]"
    },
    {
      "id": "SDE-040-TC2",
      "label": "Scale/Tie",
      "description": "100k items at 0.1% FP rate",
      "inputData": "bloom_sizing(100000, 0.001)",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[1437759, 10]",
      "orderSensitive": true,
      "pythonExpression": "bloom_sizing(100000, 0.001)",
      "expectedJson": "[1437759, 10]"
    },
    {
      "id": "SDE-040-TC3",
      "label": "Edge Cases",
      "description": "Zero items returns [0, 0]",
      "inputData": "bloom_sizing(0, 0.01)",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[0, 0]",
      "orderSensitive": true,
      "pythonExpression": "bloom_sizing(0, 0.01)",
      "expectedJson": "[0, 0]"
    }
  ],
  "SDE-041": [
    {
      "id": "SDE-041-TC1",
      "label": "Happy Path",
      "description": "Skips checkpointed pages",
      "inputData": "remaining_pages(['p1','p2','p3','p4'], ['p1','p3'])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[\"p2\", \"p4\"]",
      "orderSensitive": true,
      "pythonExpression": "remaining_pages(['p1','p2','p3','p4'], ['p1','p3'])",
      "expectedJson": "[\"p2\", \"p4\"]"
    },
    {
      "id": "SDE-041-TC2",
      "label": "Scale/Tie",
      "description": "All completed returns empty",
      "inputData": "remaining_pages(['p1','p2'], ['p1','p2'])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[]",
      "orderSensitive": true,
      "pythonExpression": "remaining_pages(['p1','p2'], ['p1','p2'])",
      "expectedJson": "[]"
    },
    {
      "id": "SDE-041-TC3",
      "label": "Edge Cases",
      "description": "Empty source list",
      "inputData": "remaining_pages([], ['p1'])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[]",
      "orderSensitive": true,
      "pythonExpression": "remaining_pages([], ['p1'])",
      "expectedJson": "[]"
    }
  ],
  "SDE-042": [
    {
      "id": "SDE-042-TC1",
      "label": "Happy Path",
      "description": "Detects added/deleted/changed PKs",
      "inputData": "diff_datasets([[1,'a'],[2,'b'],[3,'c']], [[1,'a'],[2,'x'],[4,'d']])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "{\"added\": [3], \"deleted\": [4], \"changed\": [2]}",
      "orderSensitive": true,
      "pythonExpression": "diff_datasets([[1,'a'],[2,'b'],[3,'c']], [[1,'a'],[2,'x'],[4,'d']])",
      "expectedJson": "{\"added\": [3], \"deleted\": [4], \"changed\": [2]}"
    },
    {
      "id": "SDE-042-TC2",
      "label": "Scale/Tie",
      "description": "Exact parity yields empty lists",
      "inputData": "diff_datasets([[1,'same']], [[1,'same']])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "{\"added\": [], \"deleted\": [], \"changed\": []}",
      "orderSensitive": true,
      "pythonExpression": "diff_datasets([[1,'same']], [[1,'same']])",
      "expectedJson": "{\"added\": [], \"deleted\": [], \"changed\": []}"
    },
    {
      "id": "SDE-042-TC3",
      "label": "Edge Cases",
      "description": "Empty snapshots",
      "inputData": "diff_datasets([], [])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "{\"added\": [], \"deleted\": [], \"changed\": []}",
      "orderSensitive": true,
      "pythonExpression": "diff_datasets([], [])",
      "expectedJson": "{\"added\": [], \"deleted\": [], \"changed\": []}"
    }
  ],
  "SDE-043": [
    {
      "id": "SDE-043-TC1",
      "label": "Happy Path",
      "description": "Deterministic ring assignment",
      "inputData": "route_keys(['n1','n2','n3'], ['k1','k2'])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "{\"k1\": \"n3\", \"k2\": \"n1\"}",
      "orderSensitive": true,
      "pythonExpression": "route_keys(['n1','n2','n3'], ['k1','k2'])",
      "expectedJson": "{\"k1\": \"n3\", \"k2\": \"n1\"}"
    },
    {
      "id": "SDE-043-TC2",
      "label": "Scale/Tie",
      "description": "Single node takes all keys",
      "inputData": "route_keys(['solo'], ['a','b','c'])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "{\"a\": \"solo\", \"b\": \"solo\", \"c\": \"solo\"}",
      "orderSensitive": true,
      "pythonExpression": "route_keys(['solo'], ['a','b','c'])",
      "expectedJson": "{\"a\": \"solo\", \"b\": \"solo\", \"c\": \"solo\"}"
    },
    {
      "id": "SDE-043-TC3",
      "label": "Edge Cases",
      "description": "Empty ring returns empty dict",
      "inputData": "route_keys([], ['k1'])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "{}",
      "orderSensitive": true,
      "pythonExpression": "route_keys([], ['k1'])",
      "expectedJson": "{}"
    }
  ],
  "SDE-044": [
    {
      "id": "SDE-044-TC1",
      "label": "Happy Path",
      "description": "Clusters reordered titles",
      "inputData": "group_canonical_skus(['Nike Air 90', 'air-90 nike!', 'Adidas Ultra'])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[[\"Adidas Ultra\"], [\"Nike Air 90\", \"air-90 nike!\"]]",
      "orderSensitive": true,
      "pythonExpression": "group_canonical_skus(['Nike Air 90', 'air-90 nike!', 'Adidas Ultra'])",
      "expectedJson": "[[\"Adidas Ultra\"], [\"Nike Air 90\", \"air-90 nike!\"]]"
    },
    {
      "id": "SDE-044-TC2",
      "label": "Scale/Tie",
      "description": "Normalizes whitespace & case",
      "inputData": "group_canonical_skus(['A B', 'b   a'])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[[\"A B\", \"b   a\"]]",
      "orderSensitive": true,
      "pythonExpression": "group_canonical_skus(['A B', 'b   a'])",
      "expectedJson": "[[\"A B\", \"b   a\"]]"
    },
    {
      "id": "SDE-044-TC3",
      "label": "Edge Cases",
      "description": "Empty title list",
      "inputData": "group_canonical_skus([])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "[]",
      "orderSensitive": true,
      "pythonExpression": "group_canonical_skus([])",
      "expectedJson": "[]"
    }
  ],
  "SDE-045": [
    {
      "id": "SDE-045-TC1",
      "label": "Happy Path",
      "description": "Steady >50% monotonic leak detected",
      "inputData": "detect_leak_slope([100, 130, 170, 220])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "true",
      "orderSensitive": true,
      "pythonExpression": "detect_leak_slope([100, 130, 170, 220])",
      "expectedJson": "true"
    },
    {
      "id": "SDE-045-TC2",
      "label": "Scale/Tie",
      "description": "Oscillating plateau is NOT a leak",
      "inputData": "detect_leak_slope([100, 140, 120, 145])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "false",
      "orderSensitive": true,
      "pythonExpression": "detect_leak_slope([100, 140, 120, 145])",
      "expectedJson": "false"
    },
    {
      "id": "SDE-045-TC3",
      "label": "Edge Cases",
      "description": "Too few samples returns False",
      "inputData": "detect_leak_slope([100, 120])",
      "expectedColumns": [
        "expression",
        "expected"
      ],
      "expectedRowsOrValue": "false",
      "orderSensitive": true,
      "pythonExpression": "detect_leak_slope([100, 120])",
      "expectedJson": "false"
    }
  ]
};
