import { Question } from '../../types/platform';
import { BLIND_75_SEEDS_PART_1 } from './blind75Part1';
import { BLIND_75_SEEDS_PART_2 } from './blind75Part2';
import { buildCuratedDsaQuestions, CuratedDsaSeed } from './dsaCuratedHelpers';

// Canonical NeetCode 75 LC order (used purely to filter & order exact Blind 75 ∩ NeetCode 75 overlap)
const NEETCODE_75_LC_LIST: number[] = [
  // Arrays & Hashing
  217, 242, 1, 49, 347, 238, 36, 271, 128,
  // Two Pointers
  125, 167, 15, 11,
  // Sliding Window
  121, 3, 424, 76,
  // Stack
  20, 155, 150,
  // Binary Search
  704, 875, 153, 33,
  // Linked List
  206, 21, 143, 19, 141, 146,
  // Trees
  226, 104, 543, 110, 100, 572, 235, 102, 98, 230,
  // Tries
  208, 211,
  // Heap / Priority Queue
  703, 215, 621, 295,
  // Backtracking
  78, 39, 46, 79,
  // Graphs, Topological Sort & Shortest Path
  200, 695, 133, 994, 417, 207, 210, 743,
  // 1-D Dynamic Programming
  70, 746, 198, 213, 322, 300,
  // 2-D Dynamic Programming
  62, 1143, 309,
  // Greedy
  53, 55, 134,
  // Intervals
  57, 56, 435,
  // Bit Manipulation & Math
  191, 202,
];

const LEETNEET_ALIASES: Record<number, { titles: string[]; wordings: string[] }> = {
  217: {
    titles: [
      'LC #217: Contains Duplicate',
      'Blind 75 / NeetCode 75: Contains Duplicate',
      'Check Array for Duplicate Elements',
      'Detect Any Repeated Integer',
    ],
    wordings: [
      '"Given a list of IDs or integers, return True immediately if any value appears more than once."',
      '"Verify whether all elements in an unsorted array are strictly distinct in linear time."',
      '"Find out if a batch of incoming keys contains at least one collision without sorting first."',
    ],
  },
  242: {
    titles: [
      'LC #242: Valid Anagram',
      'Blind 75 / NeetCode 75: Valid Anagram',
      'String Permutation Check',
      'Equal Character Frequency Multiset',
    ],
    wordings: [
      '"Determine whether string t can be formed by rearranging every character of string s exactly once."',
      '"Check if two strings share identical character counts regardless of character ordering."',
      '"Verify whether two text tokens are character-level permutations of one another."',
    ],
  },
  1: {
    titles: [
      'LC #1: Two Sum',
      'Blind 75 / NeetCode 75: Two Sum',
      'Pair Adding to Target (2Sum)',
      'Find Two Indices Summing to Target',
    ],
    wordings: [
      '"Return the two distinct indices whose values sum to target without reusing the same element twice."',
      '"Given an unsorted array of integers and a target sum, locate the matching complement pair in one pass."',
      '"Find i != j such that nums[i] + nums[j] == target in O(N) expected time."',
    ],
  },
  49: {
    titles: [
      'LC #49: Group Anagrams',
      'Blind 75 / NeetCode 75: Group Anagrams',
      'Bucket Strings by Anagram Equivalence',
      'Cluster Word Permutations Together',
    ],
    wordings: [
      '"Partition an array of words into sublists where each sublist contains words formed from the exact same letters."',
      '"Group strings sharing identical character frequency signatures without O(K log K) per-word sorting."',
      '"Aggregate anagram variants together into canonical buckets."',
    ],
  },
  347: {
    titles: [
      'LC #347: Top K Frequent Elements',
      'Blind 75 / NeetCode 75: Top K Frequent Elements',
      'K Most Frequent Integers',
      'Heavy Hitters / Top-K Frequency Ranking',
    ],
    wordings: [
      '"Return the k elements that appear most often in nums in better than O(N log N) time."',
      '"Given a stream or array of event keys, output the top-k highest-frequency keys."',
      '"Find the k most common numbers using frequency bucket sort or a bounded min-heap."',
    ],
  },
  238: {
    titles: [
      'LC #238: Product of Array Except Self',
      'Blind 75 / NeetCode 75: Product of Array Except Self',
      'Array Product Excluding Self (No Division)',
      'Prefix-Suffix Product Array',
    ],
    wordings: [
      '"For every index i, compute the product of all other array elements in O(N) time without using division."',
      '"Build an output array where out[i] = product(nums[:i]) * product(nums[i+1:]) using O(1) extra space."',
      '"Multiply all neighbors except index i while cleanly handling one or multiple zeros."',
    ],
  },
  271: {
    titles: [
      'LC #271: Encode and Decode Strings',
      'Blind 75 / NeetCode 75: Encode and Decode Strings',
      'Serialize and Deserialize List of Strings',
      'Length-Prefixed String Wire Framing',
    ],
    wordings: [
      '"Design encode(strs) -> str and decode(s) -> list[str] that safely round-trip strings containing any character."',
      '"Pack an arbitrary string array into a single payload without delimiter collisions on # or commas."',
      '"Implement lossless length-prefixed framing for a list of strings including empty strings."',
    ],
  },
  128: {
    titles: [
      'LC #128: Longest Consecutive Sequence',
      'Blind 75 / NeetCode 75: Longest Consecutive Sequence',
      'Longest Contiguous Integer Run',
      'Max Consecutive Elements Streak (O(N))',
    ],
    wordings: [
      '"Find the length of the longest run of consecutive integers (x, x+1, x+2, ...) in an unsorted array in O(N) time."',
      '"Given unsorted IDs with duplicates, determine the longest unbroken integer sequence without sorting."',
      '"Identify the longest consecutive number chain by only expanding from true sequence starts."',
    ],
  },
  125: {
    titles: [
      'LC #125: Valid Palindrome',
      'Blind 75 / NeetCode 75: Valid Palindrome',
      'Alphanumeric Case-Insensitive Palindrome',
      'Phrase Palindrome Ignoring Punctuation',
    ],
    wordings: [
      '"Ignore spaces, punctuation, and letter casing—return True if the remaining alphanumeric characters read the same forward and backward."',
      '"Check whether a noisy text string is a palindrome in O(1) extra memory using inward two pointers."',
      '"Verify palindrome symmetry while skipping non-alphanumeric delimiters on the fly."',
    ],
  },
  15: {
    titles: [
      'LC #15: 3Sum',
      'Blind 75 / NeetCode 75: 3Sum',
      'Three Numbers Summing to Zero',
      'Unique Zero-Sum Triplets',
    ],
    wordings: [
      '"Find all unique value triplets [a, b, c] from nums such that a + b + c == 0 without duplicate combinations."',
      '"Return every distinct three-element combination summing to zero in O(N^2) time."',
      '"Reduce a 3-element target sum into sorted anchor + converging Two Pointers while skipping duplicate anchors."',
    ],
  },
  11: {
    titles: [
      'LC #11: Container With Most Water',
      'Blind 75 / NeetCode 75: Container With Most Water',
      'Max Area Between Two Vertical Lines',
      'Two-Wall Water Trap Capacity',
    ],
    wordings: [
      '"Pick two vertical lines i and j maximizing (j - i) * min(height[i], height[j])."',
      '"Find the widest and tallest pair of barriers that encloses the maximum rectangular area."',
      '"Use shrinking Two Pointers from both ends, always advancing the shorter wall inward."',
    ],
  },
  121: {
    titles: [
      'LC #121: Best Time to Buy and Sell Stock',
      'Blind 75 / NeetCode 75: Best Time to Buy and Sell Stock',
      'Single-Transaction Max Stock Profit',
      'Maximum Forward Price Gain (Buy Before Sell)',
    ],
    wordings: [
      '"Choose one buy day and a strictly later sell day to maximize prices[sell] - prices[buy]."',
      '"Find the largest positive difference between a later element and an earlier element in one linear pass."',
      '"Track the lowest price seen so far and maximize today’s profit against that running floor."',
    ],
  },
  3: {
    titles: [
      'LC #3: Longest Substring Without Repeating Characters',
      'Blind 75 / NeetCode 75: Longest Substring Without Repeating Characters',
      'Longest Unique-Character Substring',
      'Max Non-Repeating Character Window',
    ],
    wordings: [
      '"Find the maximum length of a contiguous substring in which every character appears at most once."',
      '"Return the length of the longest slice of string s with zero duplicate characters."',
      '"Maintain a sliding window jumping the left bound past the last seen position of any repeated character."',
    ],
  },
  424: {
    titles: [
      'LC #424: Longest Repeating Character Replacement',
      'Blind 75 / NeetCode 75: Longest Repeating Character Replacement',
      'Longest Uniform Substring With K Replacements',
      'Max Same-Letter Window After K Flips',
    ],
    wordings: [
      '"You may replace at most k characters in s; return the longest substring that can be turned into a single repeating character."',
      '"Find the longest window where (window_length - max_char_frequency) <= k."',
      '"Compute the longest near-uniform character run allowing up to k mismatched characters."',
    ],
  },
  76: {
    titles: [
      'LC #76: Minimum Window Substring',
      'Blind 75 / NeetCode 75: Minimum Window Substring',
      'Shortest Covering Substring',
      'Smallest Substring Containing All Target Characters',
    ],
    wordings: [
      '"Return the shortest contiguous substring of s containing every character (with multiplicities) of string t."',
      '"Find the smallest window in s that covers the full character frequency multiset of t."',
      '"Expand right until all required counts are satisfied, then contract left as tightly as possible."',
    ],
  },
  20: {
    titles: [
      'LC #20: Valid Parentheses',
      'Blind 75 / NeetCode 75: Valid Parentheses',
      'Balanced Brackets Validator',
      'Matching Delimiters Stack Check',
    ],
    wordings: [
      '"Verify that every opening bracket (, [, { is closed by the matching type in proper LIFO nesting order."',
      '"Check whether an expression of parentheses, square brackets, and curly braces is syntactically balanced."',
      '"Validate bracket pairing in one linear pass using a stack."',
    ],
  },
  153: {
    titles: [
      'LC #153: Find Minimum in Rotated Sorted Array',
      'Blind 75 / NeetCode 75: Find Minimum in Rotated Sorted Array',
      'Pivot Drop in Shifted Sorted Array',
      'Minimum Element in Cyclically Rotated Array',
    ],
    wordings: [
      '"A strictly ascending array was rotated k times; locate its minimum element in O(log N) time."',
      '"Find the inflection/pivot element of a rotated sorted unique array using binary search."',
      '"Compare nums[mid] against nums[right] to discard the half without the rotation drop."',
    ],
  },
  33: {
    titles: [
      'LC #33: Search in Rotated Sorted Array',
      'Blind 75 / NeetCode 75: Search in Rotated Sorted Array',
      'Binary Search in Pivoted Sorted Array',
      'Find Target in Shifted Ascending Array',
    ],
    wordings: [
      '"Locate the index of target inside a rotated sorted array of unique integers in O(log N) time, or return -1."',
      '"Determine which half around mid is cleanly sorted and check whether target falls inside its bounds."',
      '"Search a cyclically shifted sorted array without un-rotating it."',
    ],
  },
  206: {
    titles: [
      'LC #206: Reverse Linked List',
      'Blind 75 / NeetCode 75: Reverse Linked List',
      'Invert Singly Linked List',
      'In-Place Linked List Reversal',
    ],
    wordings: [
      '"Reverse the next pointers of a singly linked list and return the new head node."',
      '"Flip a linked chain end-to-end iteratively in O(1) auxiliary space."',
      '"Transform 1 -> 2 -> 3 -> None into 3 -> 2 -> 1 -> None."',
    ],
  },
  21: {
    titles: [
      'LC #21: Merge Two Sorted Lists',
      'Blind 75 / NeetCode 75: Merge Two Sorted Lists',
      'Splice Two Sorted Linked Lists',
      'Combine Ascending Linked Chains',
    ],
    wordings: [
      '"Splice two ascending singly linked lists together into one sorted linked list."',
      '"Merge two sorted node chains in-place using a dummy sentinel head."',
      '"Return a single sorted linked list preserving all nodes from list1 and list2."',
    ],
  },
  143: {
    titles: [
      'LC #143: Reorder List',
      'Blind 75 / NeetCode 75: Reorder List',
      'Fold Linked List (L0 -> Ln -> L1 -> Ln-1)',
      'Interleave First Half With Reversed Second Half',
    ],
    wordings: [
      '"Reorder L0 -> L1 -> ... -> Ln in-place to L0 -> Ln -> L1 -> Ln-1 -> L2 -> Ln-2 without modifying node values."',
      '"Find the linked list midpoint, reverse the back half, and zip-merge both halves alternately."',
      '"Fold the tail nodes of a linked list back into the front half in O(1) space."',
    ],
  },
  19: {
    titles: [
      'LC #19: Remove Nth Node From End of List',
      'Blind 75 / NeetCode 75: Remove Nth Node From End of List',
      'Delete Kth-to-Last Node in One Pass',
      'Two-Pointer Offset Linked List Removal',
    ],
    wordings: [
      '"Remove the node located n steps from the tail of a singly linked list in a single traversal."',
      '"Advance a fast pointer n steps ahead of slow (anchored at dummy) to unlink the nth-from-last node."',
      '"Delete the target node from the end cleanly even when the head node itself is removed."',
    ],
  },
  141: {
    titles: [
      'LC #141: Linked List Cycle',
      'Blind 75 / NeetCode 75: Linked List Cycle',
      'Detect Loop in Linked List',
      "Floyd's Tortoise and Hare Cycle Detection",
    ],
    wordings: [
      '"Return True if traversing next pointers in a linked list ever revisits an earlier node."',
      '"Detect whether a singly linked list contains a cycle using O(1) extra memory."',
      '"Run slow (1 step) and fast (2 steps) pointers and verify if they collide."',
    ],
  },
  226: {
    titles: [
      'LC #226: Invert Binary Tree',
      'Blind 75 / NeetCode 75: Invert Binary Tree',
      'Mirror Binary Tree Left-to-Right',
      'Flip Binary Tree Subtrees',
    ],
    wordings: [
      '"Swap the left and right children of every node in a binary tree and return the root."',
      '"Produce the horizontal mirror image of a binary tree recursively or via BFS queue."',
      '"Invert every subtree symmetrically down to the leaves."',
    ],
  },
  104: {
    titles: [
      'LC #104: Maximum Depth of Binary Tree',
      'Blind 75 / NeetCode 75: Maximum Depth of Binary Tree',
      'Binary Tree Height',
      'Longest Root-to-Leaf Node Path',
    ],
    wordings: [
      '"Return the number of nodes along the longest path from root down to any leaf node."',
      '"Compute the height/depth of a binary tree using DFS recursion or level-order BFS."',
      '"Find max(depth(left), depth(right)) + 1 across the tree."',
    ],
  },
  100: {
    titles: [
      'LC #100: Same Tree',
      'Blind 75 / NeetCode 75: Same Tree',
      'Identical Binary Trees Check',
      'Structural & Value Tree Equality',
    ],
    wordings: [
      '"Return True iff binary trees p and q have identical topology and equal node values at every position."',
      '"Verify structural and value equivalence between two binary tree roots."',
      '"Recursively check p.val == q.val along with both left and right subtrees."',
    ],
  },
  572: {
    titles: [
      'LC #572: Subtree of Another Tree',
      'Blind 75 / NeetCode 75: Subtree of Another Tree',
      'Binary Tree Substructure Match',
      'Check If SubRoot Exists Inside Root',
    ],
    wordings: [
      '"Return True if there exists a node in root whose subtree is structurally and value-wise identical to subRoot."',
      '"Determine whether one binary tree appears intact inside a larger binary tree."',
      '"Combine tree traversal with Same Tree equality or serialized subtree hashing."',
    ],
  },
  235: {
    titles: [
      'LC #235: Lowest Common Ancestor of a Binary Search Tree',
      'Blind 75 / NeetCode 75: Lowest Common Ancestor of a BST',
      'LCA in Binary Search Tree',
      'First Split Node Between Two BST Values',
    ],
    wordings: [
      '"Given a BST and two nodes p and q, find the deepest ancestor node that splits or equals p and q."',
      '"Walk down a Binary Search Tree until p.val and q.val no longer lie strictly on the same side."',
      '"Exploit BST ordering invariants to locate the Lowest Common Ancestor in O(H) time and O(1) space."',
    ],
  },
  102: {
    titles: [
      'LC #102: Binary Tree Level Order Traversal',
      'Blind 75 / NeetCode 75: Binary Tree Level Order Traversal',
      'BFS Tree Traversal by Depth',
      'Group Tree Nodes Level by Level',
    ],
    wordings: [
      '"Return node values grouped left-to-right at each tree depth level from root downward."',
      '"Perform breadth-first search with a deque, snapshotting len(queue) per depth wave."',
      '"Serialize a binary tree into a list of level lists."',
    ],
  },
  98: {
    titles: [
      'LC #98: Validate Binary Search Tree',
      'Blind 75 / NeetCode 75: Validate Binary Search Tree',
      'Verify Valid BST Bounds Invariant',
      'Check Strict Binary Search Tree Ordering',
    ],
    wordings: [
      '"Verify that every node in the left subtree is strictly < node.val and every node in the right subtree is strictly > node.val."',
      '"Check whether a binary tree satisfies global BST min/max range bounds (not just immediate children)."',
      '"Validate strict ascending in-order traversal or propagate (-inf, +inf) intervals top-down."',
    ],
  },
  230: {
    titles: [
      'LC #230: Kth Smallest Element in a BST',
      'Blind 75 / NeetCode 75: Kth Smallest Element in a BST',
      'In-Order Kth Rank Query in BST',
      'Order-Statistic Node in Binary Search Tree',
    ],
    wordings: [
      '"Return the kth smallest (1-indexed) node value stored inside a Binary Search Tree."',
      '"Use iterative in-order stack traversal to stop immediately at the kth visited BST node."',
      '"Find rank k element in a BST without scanning past index k."',
    ],
  },
  208: {
    titles: [
      'LC #208: Implement Trie (Prefix Tree)',
      'Blind 75 / NeetCode 75: Implement Trie (Prefix Tree)',
      'Prefix Tree Dictionary Structure',
      'Autocomplete Trie (insert / search / startsWith)',
    ],
    wordings: [
      '"Build a Trie class supporting insert(word), search(word), and startsWith(prefix) in O(L) time."',
      '"Implement a character-indexed prefix tree distinguishing complete stored words from prefixes."',
      '"Design an efficient prefix lookup dictionary for lowercase strings."',
    ],
  },
  211: {
    titles: [
      'LC #211: Design Add and Search Words Data Structure',
      'Blind 75 / NeetCode 75: WordDictionary With Wildcards',
      'Trie With Dot (.) Wildcard Search',
      'Wildcard Prefix Dictionary',
    ],
    wordings: [
      '"Implement WordDictionary with addWord(word) and search(pattern) where `.` matches any single letter."',
      '"Extend a Trie with DFS branching whenever the search pattern encounters a wildcard `.` character."',
      '"Support exact and dot-wildcard string queries over a dynamic vocabulary."',
    ],
  },
  295: {
    titles: [
      'LC #295: Find Median from Data Stream',
      'Blind 75 / NeetCode 75: Find Median from Data Stream',
      'Streaming Running Median (Two Heaps)',
      'Online MedianFinder Structure',
    ],
    wordings: [
      '"Design MedianFinder supporting addNum(num) in O(log N) and findMedian() in O(1) over an unbounded stream."',
      '"Maintain a max-heap for the lower half and a min-heap for the upper half balanced within size +/- 1."',
      '"Compute exact running medians incrementally without re-sorting on each arrival."',
    ],
  },
  39: {
    titles: [
      'LC #39: Combination Sum',
      'Blind 75 / NeetCode 75: Combination Sum',
      'Unbounded Target Sum Combinations',
      'Unique Multisets Summing to Target',
    ],
    wordings: [
      '"Find all unique combinations of distinct candidates that sum to target, where each number may be reused unlimited times."',
      '"Use backtracking with a non-decreasing start index to emit unique target sums without duplicate permutations."',
      '"Return every distinct multiset from candidates adding up to target."',
    ],
  },
  79: {
    titles: [
      'LC #79: Word Search',
      'Blind 75 / NeetCode 75: Word Search',
      '2D Grid Character Path Backtracking',
      'Matrix Word Existence DFS',
    ],
    wordings: [
      '"Determine whether word can be traced along horizontally or vertically adjacent cells in a 2D board without reusing a cell."',
      '"Run 4-directional backtracking over a character grid using an in-place visited sentinel."',
      '"Search a character matrix for a target word path."',
    ],
  },
  200: {
    titles: [
      'LC #200: Number of Islands',
      'Blind 75 / NeetCode 75: Number of Islands',
      'Count Connected Components in 2D Grid',
      'Grid Flood-Fill Island Counter',
    ],
    wordings: [
      '"Count how many 4-directionally connected regions of `"1"` (land) exist in a 2D binary matrix."',
      '"Perform BFS or DFS flood-fill whenever discovering unvisited land to count distinct islands."',
      '"Find the total number of connected land clusters surrounded by water `"0"`."',
    ],
  },
  133: {
    titles: [
      'LC #133: Clone Graph',
      'Blind 75 / NeetCode 75: Clone Graph',
      'Deep Copy Undirected Cyclic Graph',
      'Graph Reference Mapping Deep Clone',
    ],
    wordings: [
      '"Return a full deep copy of a connected undirected graph that may contain cycles."',
      '"Map old Node -> cloned Node before traversing neighbor edges so cycles resolve cleanly."',
      '"Duplicate an arbitrary graph topology without sharing node references."',
    ],
  },
  417: {
    titles: [
      'LC #417: Pacific Atlantic Water Flow',
      'Blind 75 / NeetCode 75: Pacific Atlantic Water Flow',
      'Dual-Border Drainage Cells in Height Matrix',
      'Multi-Source Uphill Reachability Intersection',
    ],
    wordings: [
      '"Return all [r, c] coordinates in an elevation matrix from which water can flow downhill to both the top/left and bottom/right borders."',
      '"Invert flow direction: launch multi-source DFS/BFS uphill from both ocean borders and intersect reachable cells."',
      '"Find matrix cells draining into both Pacific and Atlantic edges."',
    ],
  },
  207: {
    titles: [
      'LC #207: Course Schedule',
      'Blind 75 / NeetCode 75: Course Schedule',
      'Directed Graph Cycle Detection (Prerequisites DAG)',
      'Topological Feasibility Check',
    ],
    wordings: [
      '"Given n tasks and directed prerequisite edges [a, b], determine whether all tasks can be completed without a dependency cycle."',
      '"Verify whether a directed prerequisite graph is a valid DAG using Kahn’s BFS or 3-color DFS."',
      '"Detect circular dependencies in a task scheduling graph."',
    ],
  },
  70: {
    titles: [
      'LC #70: Climbing Stairs',
      'Blind 75 / NeetCode 75: Climbing Stairs',
      'Distinct 1-or-2 Step Ways',
      'Fibonacci Rolling 1-D DP',
    ],
    wordings: [
      '"Taking 1 or 2 steps at a time, return how many distinct ways reach step n."',
      '"Compute ways(n) = ways(n-1) + ways(n-2) in O(N) time and O(1) space."',
      '"Count ordered 1/2 step combinations summing to n."',
    ],
  },
  198: {
    titles: [
      'LC #198: House Robber',
      'Blind 75 / NeetCode 75: House Robber',
      'Maximum Non-Adjacent Subsequence Sum',
      'Non-Consecutive Array Max Sum',
    ],
    wordings: [
      '"Return the maximum sum of elements from nums such that no two chosen elements are adjacent."',
      '"Evaluate dp[i] = max(dp[i-1], dp[i-2] + nums[i]) using two rolling scalars."',
      '"Maximize total reward across an array while respecting a 1-step cooldown gap."',
    ],
  },
  213: {
    titles: [
      'LC #213: House Robber II',
      'Blind 75 / NeetCode 75: House Robber II',
      'Circular Array Non-Adjacent Max Sum',
      'Ring-Topology Max Non-Adjacent Sum',
    ],
    wordings: [
      '"Same as House Robber, except index 0 and index n-1 are neighbors in a circle—return the maximum non-adjacent sum."',
      '"Split the circular problem into max(linear_rob(nums[:-1]), linear_rob(nums[1:])) while guarding len == 1."',
      '"Compute max non-adjacent subsequence sum on a cyclic array."',
    ],
  },
  322: {
    titles: [
      'LC #322: Coin Change',
      'Blind 75 / NeetCode 75: Coin Change',
      'Minimum Coins for Exact Amount',
      'Unbounded Knapsack Min-Coin Target',
    ],
    wordings: [
      '"Return the minimum number of coins from denominations needed to sum to exact amount, or -1 if impossible."',
      '"Solve bottom-up DP over 0..amount because greedy largest-coin selection fails on arbitrary denominations."',
      '"Find shortest combination size summing to target with unlimited coin reuse."',
    ],
  },
  300: {
    titles: [
      'LC #300: Longest Increasing Subsequence',
      'Blind 75 / NeetCode 75: Longest Increasing Subsequence',
      'Strict LIS Length',
      'Patience Sorting Increasing Subsequence',
    ],
    wordings: [
      '"Return the length of the longest strictly increasing (not necessarily contiguous) subsequence in nums."',
      '"Maintain patience-sorting tail thresholds with binary search (bisect_left) for O(N log N) runtime."',
      '"Find the maximum length chain i1 < i2 < ... < ik where nums[i1] < nums[i2] < ... < nums[ik]."',
    ],
  },
  62: {
    titles: [
      'LC #62: Unique Paths',
      'Blind 75 / NeetCode 75: Unique Paths',
      'Top-Left to Bottom-Right Grid Paths',
      'Robot Grid Combinatorial Paths',
    ],
    wordings: [
      '"Moving only Right or Down on an m x n grid, count distinct paths from (0, 0) to (m - 1, n - 1)."',
      '"Compute 2D grid path counts using a rolling 1D DP row of width n in O(N) space."',
      '"Evaluate C(m + n - 2, m - 1) or grid DP without overflowing."',
    ],
  },
  1143: {
    titles: [
      'LC #1143: Longest Common Subsequence',
      'Blind 75 / NeetCode 75: Longest Common Subsequence',
      'LCS Length of Two Strings',
      '2-D Sequence Alignment Subsequence',
    ],
    wordings: [
      '"Return the length of the longest subsequence shared in relative order by text1 and text2."',
      '"Use 2D DP matching characters: 1 + dp[i+1][j+1] on match, else max(dp[i+1][j], dp[i][j+1])."',
      '"Compute longest non-contiguous common character subsequence between two strings."',
    ],
  },
  53: {
    titles: [
      'LC #53: Maximum Subarray',
      'Blind 75 / NeetCode 75: Maximum Subarray',
      "Kadane's Algorithm",
      'Largest Contiguous Subarray Sum',
    ],
    wordings: [
      '"Find a contiguous non-empty subarray in nums with the largest possible sum and return that sum."',
      '"Apply Kadane’s running prefix reset rule: cur = max(x, cur + x) in O(N) time, O(1) space."',
      '"Locate the max-sum slice handling arrays containing negative numbers or all negatives."',
    ],
  },
  55: {
    titles: [
      'LC #55: Jump Game',
      'Blind 75 / NeetCode 75: Jump Game',
      'Reach Last Array Index?',
      'Greedy Farthest Reachable Index',
    ],
    wordings: [
      '"Starting at index 0 where nums[i] is max jump length, return True if you can reach the last index."',
      '"Sweep backward shifting goal = i whenever i + nums[i] >= goal, or sweep forward tracking max_reach."',
      '"Verify index reachability across max-step jumps in O(N) time and O(1) space."',
    ],
  },
  57: {
    titles: [
      'LC #57: Insert Interval',
      'Blind 75 / NeetCode 75: Insert Interval',
      'Insert & Merge Into Sorted Intervals',
      'Sorted Interval Insertion & Coalescing',
    ],
    wordings: [
      '"Insert newInterval into a sorted list of non-overlapping intervals and merge any overlapping windows in O(N) time."',
      '"Emit strictly-before intervals, coalesce intersecting intervals with min/max bounds, then append remaining intervals."',
      '"Merge a new [start, end] range into an existing disjoint sorted schedule."',
    ],
  },
  56: {
    titles: [
      'LC #56: Merge Intervals',
      'Blind 75 / NeetCode 75: Merge Intervals',
      'Coalesce Overlapping Time Windows',
      'Union of Overlapping Range Intervals',
    ],
    wordings: [
      '"Given an unsorted array of [start, end] intervals, merge all overlapping intervals and return non-overlapping ranges."',
      '"Sort intervals by start time, then extend merged[-1][1] whenever the next interval overlaps."',
      '"Collapse intersecting time windows into minimal disjoint spans."',
    ],
  },
  435: {
    titles: [
      'LC #435: Non-overlapping Intervals',
      'Blind 75 / NeetCode 75: Non-overlapping Intervals',
      'Min Interval Removals to Eliminate Overlaps',
      'Greedy Activity Selection Complement',
    ],
    wordings: [
      '"Return the minimum number of intervals to remove so the remaining intervals do not overlap."',
      '"Sort by start (or end) time and greedily retain the interval with the earlier end boundary on conflict."',
      '"Find the fewest interval deletions required to make a schedule conflict-free."',
    ],
  },
  191: {
    titles: [
      'LC #191: Number of 1 Bits',
      'Blind 75 / NeetCode 75: Number of 1 Bits',
      'Hamming Weight / Popcount',
      "Count Set Bits (Brian Kernighan's Trick)",
    ],
    wordings: [
      '"Return the Hamming weight (count of 1 bits) in the binary representation of an unsigned 32-bit integer."',
      '"Count set bits iteratively by clearing the lowest set bit via n &= (n - 1) in O(set bits) steps."',
      '"Compute binary population count without converting to a string."',
    ],
  },
};

const BLIND_SEED_BY_LC = new Map<number, CuratedDsaSeed>(
  [...BLIND_75_SEEDS_PART_1, ...BLIND_75_SEEDS_PART_2].map((s) => [s.leetcodeNumber, s])
);

// Exact intersection: ONLY problems present in BOTH Blind 75 AND NeetCode 75
const LEETNEET_SHARED_SEEDS: CuratedDsaSeed[] = NEETCODE_75_LC_LIST.flatMap((lc) => {
  const blindSeed = BLIND_SEED_BY_LC.get(lc);
  return blindSeed ? [blindSeed] : [];
});

export const LEETNEET_QUESTIONS: Question[] = buildCuratedDsaQuestions(
  'leetneet',
  LEETNEET_SHARED_SEEDS,
  LEETNEET_ALIASES
);
