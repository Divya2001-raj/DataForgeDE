import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const GEOSPATIAL_SETS_1_2: McqSet[] = [
  buildMcqSet({
    id: 'mcq-geospatial-01',
    setNumber: 33,
    trackId: 'geospatial',
    trackSetIndex: 1,
    title: 'S2 Cell Hierarchy & H3 Hexagonal Spatial Indexing, Edge Cases & Salting',
    focusSummary: 'Google S2 64-bit Hilbert curve cells vs Uber H3 hexagons, k-ring boundary coverage, dense city hotspot skew salting, parent/child bit truncation, and point-in-polygon pre-filtering.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Breaks down discrete global grid systems (S2 and H3) used by Google Geo, Uber, and BigQuery to turn `$O(N \\cdot M)` spatial joins into fast `$O(N)` equi-joins.',
        explanation:
          'Naive spatial joins (`WHERE ST_INTERSECTS(a.point, b.polygon)`) or rounding `ROUND(lat, 2)` fail badly at planetary scale—either distorting near the poles (`1° lon` shrinks from `111 km` at Equator to `0 km` at poles!) or creating massive `$O(N \\cdot M)` geometry checks. **Google S2** maps the sphere onto a cube + **Hilbert space-filling curve** producing 64-bit hierarchical integer cell IDs (`S2_CELLIDFROMPOINT`), while **Uber H3** tessellates the Earth into equal-neighbor-distance **hexagons** ideal for mobility/heatmap k-rings.',
        keyTerms: [
          {
            term: 'Google S2 Geometry (64-bit Cell ID + Hilbert Curve)',
            definition: 'Projects the sphere onto 6 cube faces with a 2D Hilbert curve (levels 0–30, from ~85M km² down to <1 cm²). Child cells share prefixes with parents, preserving 1D locality inside BigQuery `CLUSTER BY s2_id`!',
          },
          {
            term: 'Uber H3 Hexagonal Hierarchical Index',
            definition: 'Divides the globe into hexagonal grid cells (resolutions 0–15) where **all 6 neighbors sit at identical center-to-center distance**—eliminating diagonal vs orthogonal adjacency bias in heatmaps & ETA smoothing.',
          },
          {
            term: 'Covering Cells (`S2_COVERINGCELLIDS` / `H3_POLYFILL`)',
            definition: 'Approximating an arbitrary city/parcel polygon with a compact set of coarse+fine S2/H3 cell IDs so you run a **cheap integer hash-join (`a.cell_id = b.cell_id`)** BEFORE running exact `ST_CONTAINS` geometry math!',
          },
          {
            term: 'Spatial Join Skew & Boundary Edge-Case',
            definition: 'Points in downtown Tokyo/Manhattan stack millions of rows into one `s2_cell` (`salting` needed!), AND points near a cell border require **1-ring neighbor probing** or polygon multi-cell expansion for radius queries.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Demonstrates why naively grouping by `ROUND(lat, 2)` breaks near the poles and how 1D S2 Hilbert clustering + integer equi-join replaces `$O(N \\cdot M)` spatial joins.',
        title: 'Replacing a 4-Hour Polygon Spatial Join With S2 Cell Equi-Join + Exact Verification',
        input: '500M vehicle GPS pings (`points`) joined against 100,000 uneven delivery zone polygons (`zones`) via `ST_CONTAINS(zone.geog, point.geog)`.',
        transformation:
          'Step 1: Compute level-13 S2 cell (`~1.2 km²`) `cell_id` for each GPS point (`CLUSTER BY cell_id`). Step 2: Expand each `zone.geog` via `S2_COVERINGCELLIDS(zone.geog, max_level => 13)` -> `zone_cells(zone_id, cell_id)`. Step 3: Integer equi-join `ON p.cell_id = zc.cell_id`, THEN run exact `ST_CONTAINS(z.geog, p.geog)` ONLY on candidate matches!',
        output: 'Runtime drops from **4+ hours** (`O(500M * 100k)` checks) to **14 seconds** with 100% exact polygon accuracy.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives actionable engineering checklists for S2 and H3 spatial pipelines at petabyte scale.',
        steps: [
          {
            stepTitle: 'Step 1: Choose S2 When Exact Hierarchical Containment & 1D B-Tree/BigQuery Clustering Matter',
            detail: 'S2 children nest **100% strictly** inside parent squares (`parent_id` via simple bitwise shift!), whereas H3 hexagons do **not** nest strictly (`7` child hexes protrude slightly outside parent borders!).',
          },
          {
            stepTitle: 'Step 2: Choose H3 When Uniform Neighbor Distance & Spatial ML Convolutions Matter',
            detail: 'Squares (S2) have 4 edge neighbors at distance `1` and 4 corner neighbors at `sqrt(2) = 1.414`; H3 hexagons have 6 equidistant neighbors—much cleaner for ride-share surge heatmaps, routing, and flood diffusion.',
          },
          {
            stepTitle: 'Step 3: Always Salt Dense Urban Hotspots Before Distributed S2/H3 Joins',
            detail: 'One Manhattan level-13 S2 cell holds 500x more GPS pings than rural Kansas! Replicate the small polygon side `K` times (`salt = 0..K-1`) and hash-salt the GPS points (`MOD(FARM_FINGERPRINT(ping_id), K)`) for skew-free joins.',
          },
          {
            stepTitle: 'Step 4: Include `gridDisk(k=1)` (9 S2 Neighbors / 7 H3 Neighbors) for Nearest-Neighbor & Radius Searches',
            detail: 'A car 10 meters from a cell border can sit inside Cell A while a driver 20 meters away sits in Cell B—never assume same-cell equality alone finds nearest neighbors!',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Prepares you to reason through S2 vs H3 trade-offs, antimeridian bugs, and spatial join salting on Google/Databricks whiteboards.',
        clarifyingChecks: [
          'Do we need **exact strict parent-child rollups** (S2 bitwise hierarchy!) or **smooth isotropic neighborhoods** (H3 hexagons)?',
          'Is the query a **point-in-polygon**, **K-nearest radius (`<= 500m`)**, or **dense raster tile rollup**?',
          'Can one mega-polygon (e.g., all of India/Russia) explode into millions of tiny cells if `max_level` isn’t capped or multi-resolution covering (`min_level..max_level`) is missing?',
        ],
        baselineToOptimal:
          'Baseline uses `ROUND(lat, 2), ROUND(lon, 2)` (distorted rectangular buckets failing at high latitudes and ±180° dateline!) or raw `O(N*M)` geometry joins. Optimal clusters by **64-bit S2 Hilbert ID** (or H3 integer), runs integer covering equi-joins with multi-resolution or k-ring probing, salts urban spikes, and finishes with exact `ST_CONTAINS`/`ST_DISTANCE`.',
        commonTraps: [
          'Assuming H3 child hexagons sum cleanly into a parent hexagon without double-counting/gap boundary sliver errors (hexagons cannot tile a bigger hexagon exactly!).',
          'Querying `WHERE a.h3_res9 = b.h3_res9` for "drivers within 500m" -> **misses drivers 5 meters away across a cell edge** unless you probe the `k=1` surrounding ring (`7` H3 cells)!',
          'Expanding a continent-sized polygon strictly at fine Level 16 S2 resolution (`10,000m²`) -> generates **billions of cells** and OOMs (`use hierarchical multi-level S2 coverings` + prefix matching instead!).',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'S2 Strict Hierarchical Nesting vs H3 Hexagon Protrusion',
        scenarioPrompt:
          'A team aggregates satellite land-cover stats at fine Resolution 10 (~15k m²), and wants exact **zero-overlap parent rollups** up to Resolution 6 simply by masking/truncating cell IDs without re-running polygon intersections. Why does **Google S2** guarantee exact containment under parent-child rollups while **Uber H3** has ~5–10% boundary mismatch?',
        options: [
          'H3 only covers North America.',
          '**S2 quads** subdivide each square into 4 exact non-overlapping sub-squares (`parent` bit-truncation equals exact geometric union!), whereas **a hexagon cannot be tiled cleanly by smaller hexagons**—7 child H3 hexagons stick outside their parent hexagon edges (aperture-7 approximate nesting)!',
          'S2 uses triangles on flat Mercator maps.',
          'H3 cell IDs are strings instead of integers.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Geometrically, squares partition into 4 exact smaller squares; hexagons CANNOT partition into smaller hexagons cleanly! S2’s strict hierarchy means `S2_CELL_PARENT(id, lvl)` partitions child metrics into parents with **zero double-counting or boundary gaps**, whereas H3 sacrifices exact nesting for uniform 6-neighbor distance.',
          whyOptionsFail: [
            'H3 is global.',
            'Verified: S2 = strict hierarchical containment via bit shifts; H3 = equidistant 6-neighbor smoothing (approximate nesting).',
            'S2 projects a sphere onto 6 cube faces (`quadtrees` + Hilbert curve), NOT flat Mercator.',
            'Both S2 and H3 are compact 64-bit integers.',
          ],
          interviewerFollowUp:
            'Conversely, why do Uber/DoorDash spatial ML pipelines still pick **H3** over **S2** for driver supply/demand heatmaps and surge smoothing?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Why `ROUND(lat, 2), ROUND(lon, 2)` Fails Globally',
        scenarioPrompt:
          'A developer buckets GPS telemetry using `GROUP BY ROUND(lat, 2), ROUND(lon, 2)` claiming *"0.01° is always a 1.1 km × 1.1 km square anywhere on Earth!"*. Give the TWO biggest physical/geometric failures of `ROUND(lat, lon)` at global scale.',
        options: [
          'At the Equator `0.01° lon` is `1.11 km`, but in Stockholm (`60°N`) it shrinks by **half (`0.55 km`)** and collapses to `0m` at the poles (`area distortion`!)—AND points at `+179.999°` and `-179.999°` near Fiji sit `200m` apart yet land in completely opposite `ROUND` buckets (`antimeridian discontinuity`)!',
          '`ROUND(lat, 2)` causes SQL syntax errors in BigQuery.',
          'GPS satellites only emit S2 IDs.',
          'Integers cannot represent `ROUND`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Degree grids distort wildly with `cos(latitude)`, blow up density comparisons between Singapore and Oslo by 4x+, and break completely across `±180°` longitude and poles! S2 and H3 tessellate the 3D sphere directly with near-uniform cell areas everywhere.',
          whyOptionsFail: [
            'Verified: `ROUND(lat, lon)` fails on `cos(lat)` East-West shrinkage and `±180°` antimeridian wraparound.',
            'Syntactically valid, geometrically broken.',
            'GPS emits `(lat, lon)` in WGS84.',
            'Unrelated.',
          ],
          interviewerFollowUp:
            'Even inside S2’s 6 cube projections, how does S2’s **quadratic/tangent projection warping correction** keep cell areas within ~2x globally instead of distorting corners 10x?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Cell-Border Misses in Nearest-Neighbor / Radius Joins (`k=1` Ring)',
        scenarioPrompt:
          'You index riders and drivers into H3 Resolution 9 (`~174m` edge) and query **"Find available drivers within 200m of rider"** using **`WHERE rider.h3_9 = driver.h3_9`**. Production riders standing on a street corner complain zero drivers appear even when 3 empty cabs sit literally 15 meters away across the intersection! Why?',
        options: [
          'H3 Resolution 9 is 50 km wide.',
          'Rider sits 5m inside Cell A while all 3 cabs sit 10m across the invisible Cell A/B border inside **neighboring Cell B**! Radius/proximity lookups MUST probe **`H3_KRING(rider.h3_9, 1)`** (center + all 6 adjacent hexagons -> 7 cells) and then filter exact `ST_DISTANCE <= 200m`!',
          'H3 forbids `=` equality in SQL.',
          'GPS coordinates drift by 1,000 km.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Grid boundaries cut straight through real streets! Exact cell equality ONLY checks the single polygon containing the rider. Expanding the query side to `UNNEST(H3_GRID_DISK(rider.h3, k))` (or covering a `ST_BUFFER(point, 200m)` circle in S2) guarantees 100% recall across boundaries before exact geodesic `ST_DISTANCE` filtering.',
          whyOptionsFail: [
            'H3 Res 9 has ~174m edge length (~0.1 km²).',
            'Verified: proximity queries ALWAYS require `k-ring` / buffered covering + final `ST_DISTANCE`, never bare single-cell equality!',
            'Integer equality works fine, just misses neighbors.',
            'Standard GPS error is ~3–10m.',
          ],
          interviewerFollowUp:
            'Wait: when `k=1` expands every rider row 7x (`UNNEST(k_ring)`), why should you expand ONLY the **smaller/sparser side** (or active riders) rather than exploding BOTH billions-of-rows tables by 7x?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Urban Hotspot Skew & Salted S2 Spatial Joins',
        scenarioPrompt:
          'Your PySpark/BigQuery S2 cell join (`points JOIN zones ON p.s2_13 = z.s2_13`) runs 199 tasks in 4 seconds, while **1 task sits stuck at 99% for 35 minutes**! Inspecting `s2_13` key distribution, 40 million GPS pings fell inside a single Manhattan Midtown cell. How do you fix this skew cleanly?',
        options: [
          'Keep `s2_13` unsalted and raise executor RAM to 512 GB.',
          '**Salt the spatial join key**: assign `salt = abs(hash(ping_id)) % K` (e.g., `K = 32`—or only on hot cells!) to `points`, explode `zones` across `0..K-1`, and join `ON p.s2_13 = z.s2_13 AND p.salt = z.salt`!',
          'Use `s2_level = 2` (continent-sized cells) instead.',
          'Drop Midtown Manhattan GPS points.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Urban density follows an extreme power law! Salting splits the 40M-ping Midtown cell evenly across `K = 32` parallel tasks (`1.25M` pings each) while adding tiny `32x` replication only to the small `zones` covering-cell list (or adaptive salting strictly for hot cells!).',
          whyOptionsFail: [
            'Throwing RAM doesn’t solve single-task CPU/shuffle bottlenecks.',
            'Verified: spatial key salting (especially skewed-cell salting) cures dense urban S2/H3 join skew.',
            'Coarser Level 2 makes 1 task hold an entire continent—far worse skew!',
            'Unacceptable data loss.',
          ],
          interviewerFollowUp:
            'Why is **Adaptive / Skew-Only Salting** (only salting the top 50 hottest city cells while leaving rural cells at `K=1`) even better than blindingly exploding the whole `zones` table 32x?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Hierarchical Multi-Resolution S2 Covering vs Single Fixed-Level Explosion',
        scenarioPrompt:
          'You join 1 billion points against polygons ranging from tiny **50m² storefronts** to **500,000 km² national parks**. If you index everything at a single fixed fine resolution (`S2 Level 17`, ~5,000m²), converting one national park generates **100 million S2 cells** and OOMs! How does **S2 Multi-Resolution Covering (`max_cells = 16`) + Ancestor Bit-Masking** solve mixed-size polygons?',
        options: [
          'Use `ST_DISTANCE` cross join without cells.',
          'Cover each polygon with up to ~8–16 **mixed-level S2 cells** (coarse Level 4 interiors + fine edges), then either store points at Level 17 and check if ANY ancestor (`level 4..17` via O(1) bit shift!) matches—OR index by the coarsest common ancestor cell!',
          'Skip polygons larger than 1 km².',
          'Convert national parks into single center points.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'A 64-bit S2 Cell ID encodes its level cleanly in the lowest set bit (`LSB`). Generating a compact **multi-level `S2RegionCoverer` set (e.g., max 8 cells per polygon)** keeps giant national parks to just ~8 rows! Joining a Level-17 point simply checks its `L` ancestor IDs (`4..17`, or uses BigQuery’s built-in `S2_CELLIDFROMPOINT` range intervals `[cell_min, cell_max]`!) in microseconds!',
          whyOptionsFail: [
            '`O(1B * |polygons|)` cross join dies completely.',
            'Verified: Multi-resolution S2 Coverings + Hilbert `[min, max]` range intervals / ancestor probes handle extreme polygon size variation cleanly.',
            'Business-breaking.',
            'Center-point loses park boundaries.',
          ],
          interviewerFollowUp:
            'Wait: because S2 uses a **Hilbert curve**, every child cell inside a coarse S2 cell `C` falls inside a **contiguous 1D 64-bit integer range `[C.range_min, C.range_max]`**! How does that turn polygon containment into a super fast `BETWEEN` / B-Tree range lookup?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: '1D Locality Preservation of Hilbert Curve (`CLUSTER BY s2_cell_id`)',
        scenarioPrompt:
          'Why does clustering a 500 TB global imagery/telemetry table by **64-bit S2 Hilbert Cell ID (`CLUSTER BY s2_id`)** accelerate regional bounding-box scans 50x better than clustering by `geohash` Z-order strings or separate `(lat, lon)` columns?',
        options: [
          'Hilbert space-filling curves preserve **superior 2D-to-1D spatial locality** (rare big jumps across cube quadrants compared to Z-order curves!), packing geographically nearby objects into the **exact same Parquet Row Groups / BigQuery blocks** for tight `[min, max]` range pruning!',
          'S2 IDs are always positive odd integers.',
          '`CLUSTER BY (lat, lon)` groups points in London and Sydney into the same block if `lat` matches? Wait—Sydney is `-33°`, Madrid `+40°`, Tokyo `+35°`... actually `CLUSTER BY (lat, lon)` sorts by ALL latitudes worldwide first (putting `Tokyo` next to `Los Angeles` both at `34°N`!) instead of keeping a 2D square neighborhood together!',
          'BigQuery cannot cluster `FLOAT64` columns.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Sorting by `(lat, lon)` lexicographically packs thin global latitude bands (`Tokyo` next to `Los Angeles` at `34°N`!) so zooming into Japan scans every longitude across 34°N! Hilbert curves (S2) walk smoothly through compact 2D patches so regional scans prune >98% of storage blocks cleanly.',
          whyOptionsFail: [
            'Verified: Hilbert-curve S2 IDs maximize 2D spatial clustering inside 1D sorted columnar storage.',
            'False.',
            'Wait—that actually explains WHY `(lat, lon)` sorting sucks for 2D regions too, while the Hilbert answer directly explains *why S2 beats both `(lat, lon)` AND Z-order Geohash*!',
            'BigQuery can cluster `FLOAT64`, it just lacks 2D locality when ordered `(lat, lon)`.',
          ],
          interviewerFollowUp:
            'Why does S2’s **Hilbert curve** avoid the sharp diagonal discontinuities of **Geohash (Z-order)** when crossing major quadrant boundaries?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Signed vs Unsigned 64-bit S2 Cell ID Trap in BigQuery / Spark / Postgres',
        scenarioPrompt:
          'An engineer exports 64-bit S2 Cell IDs from Python (`s2sphere` unsigned `uint64`) into a Java/Spark/Postgres **`INT64 / BIGINT` (signed)** column—and half the Southern Hemisphere cells suddenly turn **negative**, breaking range sorting (`BETWEEN min_id AND max_id`)! Why?',
        options: [
          'Cube faces 3, 4, and 5 set the **top 3 bits (`100`, `101`)**, so unsigned `uint64` S2 IDs with MSB=1 wrap to **negative signed 64-bit integers (`INT64`)**, flipping signed `<` comparisons unless stored cleanly as unsigned/unsigned-shifted or queried via native `S2` range functions!',
          'Southern Hemisphere latitudes corrupt 64-bit CPUs.',
          'Python `int` overflows at 32 bits.',
          'Parquet drops negative integers.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Classic systems bug! S2 Cell IDs use the top 3 bits (`0..5`) for the 6 cube faces (`faces 4 and 5` always have bit 63 = `1` -> negative in signed `INT64`!). If your engine lacks `UINT64` (like Spark/Postgres `BIGINT`), signed `<` puts faces `4, 5` BEFORE faces `0..3`—breaking naive `[range_min, range_max]` range predicates unless you handle unsigned comparison or store fixed-width hex/BigNumeric or offset `^ (1 << 63)`!',
          whyOptionsFail: [
            'Verified: S2 faces 4 & 5 have MSB=1, flipping signed `INT64` ordering unless handled intentionally.',
            'Purely a signed-vs-unsigned bit interpretation issue.',
            'Python ints have arbitrary precision.',
            'Parquet stores negative `INT64` cleanly.',
          ],
          interviewerFollowUp:
            'In Spark/BigQuery where `INT64` is signed, how does **BigQuery `GEOGRAPHY` clustering (`CLUSTER BY geog`)** handle S2 indexing natively under the hood without making you debug unsigned bit math?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Choosing Optimal S2 / H3 Resolution (Too Fine vs Too Coarse)',
        scenarioPrompt:
          'You build an urban food-delivery demand heatmap across 50 cities (`order_events = 10M/day`). Compare choosing **H3 Resolution 15 (`~0.9 m²`, tabletop size)** vs **H3 Resolution 8 (`~0.7 km²`, neighborhood block)**.',
        options: [
          'Resolution 15 causes **extreme sparsity** (`99.99%` of 1-meter hexes have 0 or 1 order -> useless heatmap + billions of tiny groups!), whereas **Resolution 7–8 (`0.7–5 km²`)** balances statistical density per cell with crisp neighborhood granularity.',
          'Resolution 15 makes queries 10x faster because hexes are smaller.',
          'Resolution 8 covers entire continents.',
          'Always pick Resolution 0 (only 122 cells globally).',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Too fine (`Res 15`, 569 trillion cells globally!) destroys statistical signal (`count = 1` everywhere) and explodes group-by cardinality; too coarse (`Res 3`, ~12,000 km²) hides neighborhood hotspots. Match cell area cleanly to spatial density and business decision scale (`Res 7–9` for cities).',
          whyOptionsFail: [
            'Verified: size resolution to domain density (~10–500 events/cell on average), never blindly pick finest resolution.',
            'Millions of sparse 1m² groups slow GROUP BY massively.',
            'Res 8 is ~0.7 km² (~neighborhood size), Res 0/1 is continental.',
            '122 global cells make city analysis impossible.',
          ],
          interviewerFollowUp:
            'What happens in **Sparse Rural Areas** vs **Dense Downtowns** at fixed Resolution 8—and how do adaptive quadtree/H3 compaction algorithms (`compactCells`) handle multi-density visualization?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'H3 `compactCells` vs `uncompactCells` Storage Optimization',
        scenarioPrompt:
          'You maintain a global geofence mask (`is_flood_zone = true`) across billions of Res 11 (~2,000 m²) H3 hexagons. Storing raw Res 11 IDs for giant uniform Amazon rainforest floodplains takes terabytes! What H3 API compresses contiguous filled child hexes into coarse parent hexes losslessly?',
        options: [
          'Gzip CSV compression only.',
          '**`h3.compact_cells()`**: whenever all 7 children of a parent hexagon are present, replaces them with 1 parent cell recursively (cutting storage 10–100x!), while `h3.uncompact_cells(res=11)` expands cleanly back to Res 11 when needed (or checks `cell_to_parent` upward during lookup!).',
          '`h3.grid_disk()`',
          'Converting hex IDs to latitude floats.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '`compact_cells` acts like RLE quadtree/hextree compression across resolution levels: large homogeneous interiors collapse to coarse Res 4/5 hexes while intricate coastlines stay crisp at Res 11—dramatically shrinking geofence storage and memory!',
          whyOptionsFail: [
            'Doesn’t reduce logical set cardinality for joins.',
            'Verified: `compact_cells` compresses homogeneous filled H3 regions hierarchically.',
            '`grid_disk` expands neighbors, increasing size.',
            'Loses cell area coverage.',
          ],
          interviewerFollowUp:
            'Given a compacted geofence set stored at mixed resolutions `r = 4..11`, how do you check in `$O(8)` hash lookups whether a user’s Res 11 `h3_id` falls inside the geofence WITHOUT uncompacting the whole Amazon?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Line / Trajectory Indexing (`S2Polyline` / H3 `grid_path_cells`)',
        scenarioPrompt:
          'Fleet trucks emit GPS pings every 60 seconds (~1 km apart). You want to detect every H3 Res 9 cell (~174m) a truck drove through along a highway, NOT just the isolated dots where pings fired. How do you fill the missing cells between consecutive pings?',
        options: [
          'Only index the raw ping points; gaps don’t matter.',
          'Connect consecutive pings `(p_t, p_{t+1})` with **`h3.grid_path_cells(h3_t, h3_{t+1})`** (Bresenham-style discrete cell line traversal—or road-snapped polyline `S2_COVERINGCELLIDS`) to enumerate every intermediate cell along the segment!',
          'Use `ST_CENTROID`.',
          'Increase ping frequency to 1,000 Hz in hardware.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Sparse 60-second pings jump right over small 174m tollgates and road segments! `grid_path_cells(a, b)` (or snapping to road graph / `ST_MAKELINE` covering) fills every intermediate cell deterministically between consecutive pings in microseconds.',
          whyOptionsFail: [
            'Skips ~80% of road cells between 1 km pings!',
            'Verified: `grid_path_cells` / polyline covering captures continuous trajectory traversal.',
            'Collapses line to 1 point.',
            '1,000 Hz GPS telemetry wastes massive cellular bandwidth and battery.',
          ],
          interviewerFollowUp:
            'What happens if two consecutive truck pings are separated by a **30-minute tunnel GPS outage** (10 km straight line cutting through a lake)—why must you cap gap duration or snap to a road network before calling `grid_path_cells`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Privacy / Differential Privacy Spatial Aggregation Using Minimum Cell Thresholds',
        scenarioPrompt:
          'You publish a public mobility heatmap of home-to-work trips aggregated by H3 Resolution 10 (~15k m²). Why does simply stripping `user_id` fail GDPR/location-privacy protection, and how do you fix it?',
        options: [
          'If an isolated rural Resolution 10 cell contains only `1`–`3` commuters, an attacker easily re-identifies the exact homeowner’s routine! Enforce **`k`-anonymity / cell suppression (`HAVING COUNT(DISTINCT user_id) >= 15`)** or automatically coarsen sparse cells up to parent H3/S2 levels until threshold `K` is met!',
          'H3 IDs automatically encrypt user identities.',
          'Converting H3 to S2 prevents re-identification.',
          'Filtering `WHERE lat > 0` fixes privacy.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Location telemetry is famously re-identifiable from just 2–4 spatiotemporal home/work points even with hashed IDs! Dynamic **adaptive quadtree/H3 roll-up** (merging sparse cells up to parents until `>= K` distinct users) + differential privacy noise protects individuals while keeping dense city insights sharp.',
          whyOptionsFail: [
            'Verified: enforce `k`-anonymity thresholds and adaptive spatial coarsening on location datasets.',
            'H3 IDs just encode coordinates publicly.',
            'S2 IDs also map reversibly to coordinates.',
            'Meaningless.',
          ],
          interviewerFollowUp:
            'Why is **Differential Privacy (Laplace/Gaussian noise)** *plus* **`k`-anonymity** needed if an attacker runs `today_count - yesterday_count` across consecutive heatmap releases?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Handling Polar & Cube-Edge Continuity Across S2 Faces',
        scenarioPrompt:
          'A naive developer writes `WHERE ABS(s2_id_a - s2_id_b) < 1000` assuming numerically close 64-bit S2 Cell IDs always capture all spatial neighbors. Why does that miss neighbors near cube-face seams or Hilbert U-turns?',
        options: [
          '1D space-filling curves preserve *most* locality, **not 100% of 2D boundaries**—points sitting 10 meters apart across two Hilbert sub-branches or across S2 cube faces `0..5` can have vastly different 64-bit integer IDs! Always use topological **`S2CellId.getEdgeNeighbors()`** or covering ranges!',
          'S2 IDs are random UUIDs with zero locality.',
          '64-bit subtraction overflows everywhere.',
          'S2 only works at the Equator.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'No 1D curve can map 2D/3D space continuously without occasional jumps! Neighboring cells across a Hilbert seam or cube-face boundary (`face 0` <-> `face 1`) differ by large numeric offsets—so ALWAYS compute true geometric neighbors (`getEdgeNeighbors` / `kRing` / `S2_COVERINGCELLIDS`), never numeric `ABS(id_a - id_b)` thresholds!',
          whyOptionsFail: [
            'Verified: use topological neighbor APIs (`getEdgeNeighbors` / `gridDisk`), never arithmetic `ABS(id1 - id2)` proximity.',
            'Hilbert preserves strong block clustering (`CLUSTER BY`), just not 100% boundary proximity via numeric subtraction.',
            'Not overflow—curve seam jumps.',
            'Works globally.',
          ],
          interviewerFollowUp:
            'Notice the difference: why DOES `CLUSTER BY s2_id` still give 98% pruning even with occasional Hilbert jumps, whereas `ABS(id1 - id2) < 1000` fails correctness?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery Native `S2_CELLIDFROMPOINT` + `S2_COVERINGCELLIDS` Workflow',
        scenarioPrompt:
          'Which SQL expression correctly implements a scalable BigQuery pre-filter before running exact `ST_CONTAINS(zone.geog, pt.geog)` on 1 billion GPS points?',
        options: [
          '`CROSS JOIN` with `ST_CONTAINS` only.',
          'Precompute `s2_13 = S2_CELLIDFROMPOINT(pt.geog, level => 13)` on points (`CLUSTER BY s2_13`), `UNNEST(S2_COVERINGCELLIDS(zone.geog, max_level => 13, min_level => 13)) AS z_cell` on zones, equi-join `ON pt.s2_13 = z_cell`, and assert `WHERE ST_CONTAINS(zone.geog, pt.geog)`!',
          'Compare `ST_ASTEXT(pt.geog) = ST_ASTEXT(zone.geog)`.',
          'Join on `ROUND(ST_X(pt.geog), 0)`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'BigQuery’s built-in `S2_CELLIDFROMPOINT` and `S2_COVERINGCELLIDS` functions let you turn expensive geometry-level joins into blazing distributed integer hash/merge joins followed by exact `ST_CONTAINS` boundary confirmation.',
          whyOptionsFail: [
            'Cross-join geography blows slots unless BigQuery’s internal spatial-join optimizer triggers cleanly (and pre-clustered explicit S2 cells outperform even more under extreme skew/custom salting!).',
            'Verified: BigQuery `S2_CELLIDFROMPOINT` + `S2_COVERINGCELLIDS` + exact `ST_CONTAINS` pattern.',
            'A point string `"POINT(...)"` never equals a polygon WKT `"POLYGON(...)"`.',
            'Coarse distorted degree grid.',
          ],
          interviewerFollowUp:
            'When BigQuery runs a native `JOIN ... ON ST_CONTAINS(zone.geog, pt.geog)` directly, did you know BigQuery’s internal engine actually uses **S2 spatial indexing** automatically—and when does explicit manual S2 clustering + salting STILL beat it?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'H3 Vertex/Centroid Distortion vs Exact Point Preservation',
        scenarioPrompt:
          'You snap 10M store addresses into H3 Res 9 cell IDs (`h3_res9`) and **discard the original `(lat, lon)` columns** to save bytes. Six months later, routing asks for exact walking distances to each storefront door (`±2 meters`). Why is this unrecoverable?',
        options: [
          'Mapping `(lat, lon) -> h3_res9` is a **lossy many-to-one spatial quantization** (~174m radius)—discarding raw `(lat, lon)` makes reconstructing exact door coordinates impossible!',
          'H3 centers shift randomly every day.',
          'Storing two `FLOAT64` columns costs more than 100 TB.',
          'H3 cells cannot convert back to a centroid.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Always treat S2/H3 cell IDs as **derived clustering/indexing columns** alongside the authoritative raw `GEOGRAPHY` / `(lat, lon)` point—never drop raw precision in Bronze/Silver!',
          whyOptionsFail: [
            'Verified: spatial cell IDs are lossy index keys; keep authoritative `(lat, lon)` / `GEOGRAPHY` alongside them.',
            'H3 centroids are deterministic.',
            'Two `FLOAT64`s = 16 bytes per row (tiny in columnar storage).',
            'You can extract the cell centroid, just not the original door coordinate inside that 350m-wide hexagon.',
          ],
          interviewerFollowUp:
            'Even if you keep `(lat, lon)`, why is **6 decimal places (`~0.11m` precision)** plenty for GPS analytics while 15 decimal places adds noisy incompressible bits?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dynamic S2 Prefix Bitwise Parent Lookup Without UDFs',
        scenarioPrompt:
          'You stored `s2_cell_20` (fine ~10m² level) for 2B geotagged photos in BigQuery/Spark and now want quick counts at **Level 12 (~4 km²)** without re-parsing `(lat, lon)`. How fast is deriving Level 12 from `s2_cell_20`?',
        options: [
          'Requires calling `ST_GEOGPOINT` + `S2_CELLIDFROMPOINT` again.',
          '**Pure `$O(1)` bitwise arithmetic (`S2_CELLID_PARENT` / shifting & setting level-12 sentinel bit)** directly on the 64-bit integer—zero geometry math or lat/lon re-projection needed!',
          'Requires joining against a 10 GB S2 lookup table.',
          'Impossible without rebuilding the table.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Because a 64-bit S2 Cell ID encodes `(3-bit face | 60-bit Hilbert pos | trailing sentinel 1-bit)`, computing ANY ancestor parent cell is literally a single bit-mask + `OR` (`O(1)` CPU instruction!), making multi-zoom map aggregation blazing fast.',
          whyOptionsFail: [
            'No trigonometry/projection needed when lifting from a fine S2 ID.',
            'Verified: S2 parent zoom rollups are exact `$O(1)` bit operations.',
            'Zero lookup table needed.',
            'Fast inline arithmetic.',
          ],
          interviewerFollowUp:
            'How do map tile servers (zoom `Z = 0..22`) use this property to power interactive pan-and-zoom heatmaps cleanly?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Polygon Orientation Winding Order & Self-Intersection Corrupting Coverings',
        scenarioPrompt:
          'When generating `S2_COVERINGCELLIDS` or `H3.polygon_to_cells` on raw client Shapefiles, one corrupted polygon covers **99% of the entire Earth** (billions of cells!) and OOMs your pipeline! What geometry bug causes an inside-out Earth-sized covering?',
        options: [
          '**Inverted polygon winding order (clockwise vs counter-clockwise)** on a sphere! On a 3D sphere without orientation validation, a reversed polygon ring defines *"everything OUTSIDE the city"* as the interior—covering the rest of the planet!',
          'Shapefiles cannot represent polygons with >3 vertices.',
          'Latitude was positive instead of negative.',
          'S2 ignores polygons inside Europe.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'On a finite flat plane, "inside" is bounded; on a **closed sphere**, a simple loop splits the Earth into TWO finite regions! If a Shapefile/GeoJSON ring has inverted winding order (or self-intersection), spherical engines interpret the city’s *complement* (all oceans + continents!) as the polygon interior (`oriented=True` / `ST_MAKEVALID` + area sanity cap!).',
          whyOptionsFail: [
            'Verified: spherical winding inversion (`complement of Earth`) is a classic geospatial OOM trap—always validate orientation (`oriented` / `make_valid`) and assert `ST_AREA < threshold` before covering!',
            'Shapefiles support millions of vertices.',
            'Not hemisphere sign.',
            'Global engine.',
          ],
          interviewerFollowUp:
            'In BigQuery `ST_GEOGFROMGEOJSON(str, make_valid => TRUE)`, how does BigQuery handle polygons wider than a hemisphere vs inverted rings?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'H3 `cell_area` Variation Across Faces vs S2 Area Uniformity',
        scenarioPrompt:
          'When computing vehicle density (`cars / km²`) inside H3 Res 8 cells across global cities, a subtle bias creeps in if you divide `car_count / 0.737 km²` (assuming every H3 Res 8 hexagon has the exact same area globally!). Why is dividing by a constant wrong?',
        options: [
          'Every H3 cell has identical mathematical area to 15 decimals.',
          'On a sphere (icosahedron projection), H3 Res 8 hexagon areas vary by roughly **±25–40% (~0.45 to ~0.95 km²)** depending on proximity to icosahedron face centers vs vertices (and pentagons!). Always normalize using **`h3.cell_area(cell, unit="km^2")`** or `ST_AREA`!',
          'H3 area varies by 1,000x between Equator and poles.',
          'Pentagons have zero area.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'No map projection can tile a sphere with identical-area flat polygons cleanly! H3 minimizes distortion well (~2x max ratio globally vs 100x+ for Mercator), yet dividing by the average `0.737 km²` still introduces ~30% density error across cities unless you call `cell_area(cell)` per cell ID.',
          whyOptionsFail: [
            'Spherical distortion makes uniform area mathematically impossible for regular grids.',
            'Verified: compute exact `cell_area(h3_id)` when normalizing spatial densities.',
            '1,000x is Mercator distortion; H3 stays within ~2x max.',
            'The 12 pentagons per resolution are ~5/6ths the size of neighboring hexagons, not zero.',
          ],
          interviewerFollowUp:
            'Where do those **12 unavoidable H3 pentagons** sit at every resolution—and why did Uber choose icosahedron vertices in the **oceans** rather than cities?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Pre-Partitioned Tile Caching / Vector Tiles (PMTiles / MVT) From S2/H3 Aggregates',
        scenarioPrompt:
          'Frontend map dashboards query BigQuery live on every pan/zoom by 5,000 users, running `$2,000/day` in redundant spatial `GROUP BY h3_id` scans. How do production Geo teams serve millions of smooth map tile pans at near-$0 marginal BigQuery cost?',
        options: [
          'Export nightly/hourly aggregated H3/S2 GeoJSONs into static **Cloud-Native Vector Tiles (`PMTiles` / `MVT` pyramid on GCS + Cloud CDN)**—letting browsers fetch cached compressed vector tiles over CDN in `<30ms` with zero BigQuery queries per pan!',
          'Disable browser caching and run `BigQuery BI Engine` for 5,000 raw polygons per user.',
          'Email Shapefiles to users.',
          'Switch S2 cells to PNG screenshots.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Serving interactive pan-and-zoom maps directly from warehouse SQL burns massive slots/credits. Compiling aggregated data into static **PMTiles** (single HTTP-range-readable archive on GCS + CDN!) decouples 99% of UI traffic from BigQuery completely.',
          whyOptionsFail: [
            'Verified: materialize `PMTiles` / `MVT` pyramids on GCS+CDN for high-QPS map UIs.',
            'Still saturates warehouse QPS needlessly for static/hourly metrics.',
            'Unusable.',
            'Raster PNGs lose client-side vector hover tooltips & dynamic styling.',
          ],
          interviewerFollowUp:
            'Why is **PMTiles** (single archive on GCS using HTTP Range Requests, just like COG for rasters!) vastly easier to deploy than storing 50 million individual `.pbf` tile files in GCS?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Choosing Between S2, H3, and PostGIS GiST / R-Tree by Workload',
        scenarioPrompt:
          'A team runs: (A) transactional single-building permit lookups (`<5ms` latency, 500 QPS, mutable CRUD), and (B) 100 TB batch planetary imagery/mobility analytics. Which index pairs cleanly with each workload?',
        options: [
          'S2 in SQLite for both.',
          '**Workload A (OLTP low-latency point/polygon queries):** PostgreSQL + **PostGIS R-Tree / GiST spatial index** (sub-5ms dynamic updates). **Workload B (100 TB columnar analytics):** **S2 / H3 64-bit integer clustering** in BigQuery / Spark / Delta (columnar min/max pruning + distributed equi-joins)!',
          'PostGIS single-node GiST index for 100 TB batch.',
          'Linear CSV scan for OLTP.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Columnar warehouses (BigQuery, Snowflake, Delta) do NOT maintain mutable balanced B-Trees/R-Trees—they prune sorted/clustered storage blocks via **1D S2/H3 integers**. Conversely, OLTP Postgres/AlloyDB PostGIS uses in-place **GiST R-Trees** for <5ms transactional spatial queries.',
          whyOptionsFail: [
            'SQLite doesn’t scale to 100 TB distributed analytics.',
            'Verified: PostGIS R-Tree/GiST for transactional OLTP geo; S2/H3 integer clustering for petabyte columnar analytics.',
            'Single-node Postgres GiST falls over at 100 TB analytical scale.',
            'Far too slow.',
          ],
          interviewerFollowUp:
            'On GCP specifically, how can **AlloyDB (`pgvector` + `PostGIS`)** serve operational low-latency geo lookups while **BigQuery GIS (`GEOGRAPHY` + S2)** handles 100 TB analytical pipelines?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Polygon S2/H3 Cell Covering vs Single-Centroid Indexing Trap',
        scenarioPrompt:
          'You index 50,000 wildlife reserve polygons (`up to 150 km wide`) in BigQuery using only **each polygon’s single center H3 cell (`h3_center`)** to speed up point-in-polygon joins. Queries checking which reserve contains a camper’s GPS ping **miss 80% of real boundary hits**! Why did single-centroid cell indexing fail, and what replaces it?',
        options: [
          'A `150 km` polygon spans **hundreds of H3/S2 cells**, so indexing only its center cell misses every GPS point landing inside its outer wings! Expand each polygon via **multi-cell polyfill / S2 region covering (`H3.polyfill` / `S2RegionCoverer` max ~20–50 mixed-resolution cells)** into a junction index `(cell_id, polygon_id)` (plus exact `ST_CONTAINS` geometry check on candidates)!',
          'Compute `ST_CENTROID` twice.',
          'Increase GPS latitude rounding to 0 decimals.',
          'H3 cells cannot cover land polygons.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Single-point centroid hashing only works for zero-area points, NEVER large polygons! **Polyfill / S2 Region Covering** explodes each large polygon into its covering set of S2/H3 cells so an exact equijoin `p.cell_id = poly.cell_id` pulls candidate polygons instantaneously in `$O(1)` hash join before running exact `ST_CONTAINS`!',
          whyOptionsFail: [
            'Verified: Multi-cell S2/H3 covering (`polyfill` + exact `ST_CONTAINS` refinement) eliminates centroid boundary misses cleanly.',
            'Re-computing centroid still returns only 1 point.',
            '0-decimal lat/lon rounding creates ~111 km grid errors.',
            'H3 and S2 polyfill cover arbitrary land/water polygons cleanly.',
          ],
          interviewerFollowUp:
            'When exploding a giant national park polygon via `polyfill` at **H3 Resolution 10** creates **12 million tiny cells** in the index, how does **Hierarchical / Compact Multi-Resolution S2 Covering** shrink 12M cells down to ~25 cells?',
        },
      },
    ],
  }),

  buildMcqSet({
    id: 'mcq-geospatial-02',
    setNumber: 34,
    trackId: 'geospatial',
    trackSetIndex: 2,
    title: 'BigQuery GIS `GEOGRAPHY`, Planar vs Geodesic Joins & Spatial Partitioning',
    focusSummary: 'BigQuery spherical GEOGRAPHY vs planar GEOMETRY projections, WGS84 geodesics, ST_CLUSTERDBSCAN / ST_DWITHIN joins, oriented vs non-oriented polygons, and BigQuery native spatial clustering.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Teaches Google Cloud BigQuery GIS (`GEOGRAPHY`) internals—including spherical geodesics, spatial clustering, and scale traps.',
        explanation:
          'Unlike flat planar engines (old Shapely/ArcGIS `GEOMETRY` defaulting to Cartesian Euclidean `(x, y)`), Google **BigQuery `GEOGRAPHY`** models the Earth natively as a **WGS84 sphere (geodesic edges along great circles)** and automatically indexes `GEOGRAPHY` columns using **S2 Cells**! Knowing when planar projections lie, how BigQuery accelerates `ST_DWITHIN` joins, and how `ST_SIMPLIFY` / `CLUSTER BY geog` cut slot burn by 95% is essential for Google Cloud Geo DE interviews.',
        keyTerms: [
          {
            term: 'Geodesic (Spherical) vs Planar (Cartesian) Geometry',
            definition: 'Planar geometry draws straight lines on a flat `(lon, lat)` sheet (wildly wrong near poles & dateline!); **Geodesic `GEOGRAPHY`** measures true great-circle paths on the 3D sphere in **meters** natively.',
          },
          {
            term: 'BigQuery `CLUSTER BY geog`',
            definition: 'BigQuery natively computes S2 Hilbert curve keys under the hood when you cluster a table directly by a **`GEOGRAPHY`** column—accelerating `ST_INTERSECTS`, `ST_CONTAINS`, and spatial joins automatically!',
          },
          {
            term: '`ST_DWITHIN(geog1, geog2, distance_meters)`',
            definition: 'BigQuery’s sargable proximity join predicate (`TRUE` if within `N` meters)—the optimizer recognizes `ST_DWITHIN` and applies internal **S2 spatial indexing**, whereas `ST_DISTANCE(a, b) < 500` can prevent index pushdown!',
          },
          {
            term: '`ST_SIMPLIFY(geog, tolerance_meters)`',
            definition: 'Reduces millions of unnecessary sub-meter polygon coastline vertices down to e.g. `10m` tolerance—shrinking geometry RAM and point-in-polygon CPU 50x while preserving visual fidelity.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows why rewriting `ST_DISTANCE < 500` to `ST_DWITHIN` + `ST_SIMPLIFY` cuts BigQuery slot usage 30x.',
        title: 'Fixing a BigQuery Spatial Join That Timed Out at 6 Hours (`Slot Exhaustion`)',
        input: 'Joining 100M delivery drops against 5,000 ultra-detailed coastal parcel polygons (averaging 25,000 vertices each!) via `WHERE ST_DISTANCE(d.geog, p.geog) <= 100`.',
        transformation:
          'Two bottlenecks: (1) BigQuery’s spatial-join S2 hash optimizer triggers far more reliably on **`ST_DWITHIN(d.geog, p.geog, 100)`** than general `<` expressions (especially combined with `CLUSTER BY geog`), and (2) 25,000 vertices per parcel makes every candidate edge check slow—pre-simplifying coarse screening bounds via `ST_SIMPLIFY(p.geog, 5)` (or checking bounding boxes / S2 cells) cuts vertex CPU 50x!',
        output: 'Query executes cleanly using S2 spatial join optimization in **42 seconds** instead of 6-hour timeout.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives BigQuery GIS production patterns you can quote verbatim in interviews.',
        steps: [
          {
            stepTitle: 'Step 1: Always Use `ST_DWITHIN(a, b, meters)` Over `ST_DISTANCE(a, b) <= meters`',
            detail: 'BigQuery’s query optimizer explicitly detects `ST_DWITHIN`, `ST_INTERSECTS`, and `ST_CONTAINS` to engage its **distributed S2 Spatial Join** physical operator instead of falling back to nested-loop broadcast cross-joins!',
          },
          {
            stepTitle: 'Step 2: Never Pass Raw `ST_GEOGFROMTEXT` Without `oriented` / `make_valid` Awareness',
            detail: 'BigQuery expects **counter-clockwise exterior rings** (`planar` vs `spherical` orientation!): `SAFE.ST_GEOGFROMGEOJSON(..., make_valid => TRUE)` avoids crashing entire batch `INSERT`s on a single bow-tie self-intersecting polygon!',
          },
          {
            stepTitle: 'Step 3: Cluster Fact/Imagery Footprint Tables by `(capture_date, footprint_geog)` or `(footprint_geog)`',
            detail: 'Putting `PARTITION BY DATE(capture_ts) CLUSTER BY footprint_geog` combines temporal partition pruning with 2D S2 spatial block pruning automatically!',
          },
          {
            stepTitle: 'Step 4: Know When You Actually Need Local Planar UTM (`EPSG:326xx` / `pyproj`)',
            detail: 'While BigQuery `GEOGRAPHY` handles global meters accurately on a sphere, sub-centimeter engineering CAD/parcel surveys or GeoTIFF **pixel grids** require projected **UTM / StatePlane CRSs** (executed in Python/Dataflow/GDAL before indexing footprints into BigQuery `WGS84`).',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Highlights subtle `GEOGRAPHY` bugs (`antimeridian`, `oriented`, `SAFE.` ingestion, `ST_DWITHIN` vs `ST_DISTANCE`, vertex bloat) tested by Google Geo teams.',
        clarifyingChecks: [
          'Are distances/areas needed globally in meters (BigQuery `GEOGRAPHY` WGS84 sphere) or pixel-aligned orthogonal meters in a local drone orthomosaic (UTM CRS)?',
          'Do input polygons have messy topology (self-intersections, unclosed rings, reversed winding)?',
          'Is one polygon giant with 1,000,000 vertices (needs `ST_SIMPLIFY` or `ST_SUBDIVIDE`-style tiling / S2 decomposition)?',
        ],
        baselineToOptimal:
          'Baseline uses `ST_DISTANCE < 500` (risking broadcast cross-join), unclustered tables, and raw unvalidated `ST_GEOGFROMTEXT`. Optimal partitions by `DATE`, `CLUSTER BY geog`, uses `ST_DWITHIN`/`ST_INTERSECTS`, simplifies bloated polygons (`ST_SIMPLIFY`), and validates inputs with `SAFE.` + `make_valid => TRUE`.',
        commonTraps: [
          'Assuming `ST_AREA(polygon)` in BigQuery returns square degrees—BigQuery `GEOGRAPHY` returns **square meters (`m²`)** natively!',
          'Joining 100M points against ONE **ultra-detailed 2M-vertex coastline polygon** (e.g., all of Indonesia as 1 row!) -> S2 bounding cell covers the whole country, so 1 worker gets ALL 100M points against 2M vertices! Fix by **subdividing/tiling mega-polygons** into smaller grid pieces or S2 coverings!',
          'Drawing a bounding box across the Pacific Ocean (`170°E` to `-170°W`) with `ST_GEOGFROMTEXT(\'POLYGON((170 0, -170 0, ...))\')` without checking BigQuery’s shortest-geodesic arc direction across `±180°`!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery `ST_DWITHIN` vs `ST_DISTANCE < X` Spatial Join Optimizer',
        scenarioPrompt:
          'You join 50M mobile user locations with 2M store locations in BigQuery to find every store within 1 km (`1000m`). Query A uses `WHERE ST_DISTANCE(u.geog, s.geog) <= 1000` and burns **12 TB of shuffle / times out**; Query B uses `WHERE ST_DWITHIN(u.geog, s.geog, 1000)` and finishes in **18 seconds**! Why?',
        options: [
          '`ST_DISTANCE` returns miles while `ST_DWITHIN` returns meters.',
          'BigQuery’s optimizer specifically recognizes **`ST_DWITHIN`, `ST_INTERSECTS`, and `ST_CONTAINS`** to activate its **distributed S2 Spatial Join** algorithm—whereas wrapping `ST_DISTANCE(...) <= 1000` can bypass spatial join indexing and degrade into a massive cross-join!',
          '`ST_DWITHIN` approximates everything as a flat box.',
          '`ST_DISTANCE` turns off partitioning.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'BigQuery’s query planner matches exact spatial join patterns (`ST_DWITHIN`, `ST_INTERSECTS`, `ST_CONTAINS`, `ST_COVERS`). Switching `ST_DISTANCE(a, b) <= R` to **`ST_DWITHIN(a, b, R)`** triggers internal S2 spatial hashing/clustering automatically—slashing slot-hours by orders of magnitude.',
          whyOptionsFail: [
            'Both use WGS84 meters natively in BigQuery `GEOGRAPHY`.',
            'Verified: always write `ST_DWITHIN(a, b, meters)` in spatial `JOIN ... ON` / `WHERE` clauses.',
            '`ST_DWITHIN` evaluates exact geodesic spherical distance after S2 pruning.',
            'Spatial joins fail via cross-join shuffle, not partition disabling.',
          ],
          interviewerFollowUp:
            'Wait: if the query asks for the **SINGLE nearest store** (`ORDER BY ST_DISTANCE LIMIT 1` per user—K-Nearest Neighbor), why shouldn’t you set `ST_DWITHIN(..., 10000000)` (10,000 km!), and how do escalating radius rings (`5km` -> `25km` -> `100km`) or `ROW_NUMBER()` handle global KNN cheaply?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Subdividing Mega-Polygons (e.g., 2M-Vertex Country Border Bottleneck)',
        scenarioPrompt:
          'You join 500M global flight pings against 200 country polygons using `ST_CONTAINS(country.geog, ping.geog)`. Canada and Russia each sit in **1 single row with 1.8 million vertices** and span huge bounding boxes! Even with `CLUSTER BY geog`, 1 BigQuery worker hangs forever! Why, and how do you fix it?',
        options: [
          'Convert `GEOGRAPHY` to `STRING`.',
          'Because Canada sits in ONE giant row spanning thousands of S2 cells with 1.8M vertices, **100M+ candidate pings hit that single huge polygon object**, forcing millions of `$O(\\text{vertices})` ray-casting point-in-polygon checks! Fix by **subdividing/tiling mega-polygons** into smaller grid/S2 chunks (`sub_poly_id` carrying `country_code`) AND pre-simplifying coarse vertices (`ST_SIMPLIFY`)!',
          'Add `LIMIT 1000`.',
          'Increase `slot_ms` manually.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'A "pixel-perfect" 1.8M-vertex country multipolygon as a single database row defeats spatial pruning (every ping in half the Northern Hemisphere overlaps its coarse S2 box!) AND costs `1.8M` vertex checks per ping! Intersecting giant polygons with a grid (e.g., `S2`/`H3`/lat-lon tiles) breaks them into tiny 50-vertex sub-polygons (where 99% interior tiles don’t even need boundary math—just pure S2 interior cell equality!).',
          whyOptionsFail: [
            'Breaks spatial operators.',
            'Verified: subdivide mega-polygons + identify pure-interior S2 cells vs thin boundary polygons!',
            'Drops real data.',
            'Doesn’t cure the algorithmic vertex explosion.',
          ],
          interviewerFollowUp:
            'Wait—that interior-vs-boundary insight is huge! If an S2 Level 10 cell lies **100% strictly inside** Canada’s polygon (zero intersection with any border edge!), do pings inside that interior cell even need `ST_CONTAINS` at all?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery `CLUSTER BY geog` Native S2 Block Pruning',
        scenarioPrompt:
          'An analyst queries `SELECT * FROM imagery_footprints WHERE ST_INTERSECTS(footprint_geog, ST_GEOGPOINT(-122.4, 37.7))` over a 10 TB table (`PARTITION BY DATE(capture_ts)`). It scans all 10 TB inside a 30-day partition! What 1-clause table DDL change enables automatic 2D S2 block pruning in BigQuery?',
        options: [
          'Add **`CLUSTER BY footprint_geog`** directly on the BigQuery table (`PARTITION BY DATE(capture_ts) CLUSTER BY footprint_geog`)—BigQuery sorts storage blocks along an internal **S2 Hilbert curve** so spatial filters prune >95% of blocks automatically!',
          'Create a B-Tree index with `CREATE INDEX idx ON imagery(footprint_geog)`.',
          'Store `footprint_geog` as GeoJSON `STRING` and cluster by that string.',
          'Partition directly by `footprint_geog`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery natively supports **`CLUSTER BY`** directly on `GEOGRAPHY` columns using internal S2 cell ordering! Partitioning by `DATE(capture_ts)` + Clustering by `footprint_geog` prunes both time AND 2D space automatically with zero manual S2 column boilerplate.',
          whyOptionsFail: [
            'Verified: `CLUSTER BY <geography_col>` activates automatic S2 Hilbert clustering in BigQuery.',
            'BigQuery does not support traditional B-Tree `CREATE INDEX` (only Search Indexes on text/JSON, not `GEOGRAPHY`).',
            'Clustering on raw GeoJSON strings (`"{\"type\":\"Poly..."`) sorts all polygons by `"{\"type\""`—zero spatial pruning!',
            'BigQuery `PARTITION BY` only supports `DATE`/`TIMESTAMP`/`DATETIME` or `RANGE_BUCKET` integers, never `GEOGRAPHY`.',
          ],
          interviewerFollowUp:
            'Look closely at `WHERE ST_DWITHIN(footprint_geog, ..., 5000)` vs `WHERE ST_INTERSECTS(...)`: why does `CLUSTER BY footprint_geog` prune **point** tables dramatically, yet prune slightly less if every `footprint_geog` is a huge 500 km wide satellite swath?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Geodesic Great-Circle Arcs vs Flat Planar Straight Edges',
        scenarioPrompt:
          'A flat Web Mercator GeoJSON draws a straight-line flight-corridor box from `(London: 51.5°N, 0°)` to `(Seattle: 47.6°N, -122.3°)` across latitude `50°N`. When ingested into BigQuery `GEOGRAPHY`, why does the edge curve **northward over Greenland** instead of following the `50°N` parallel?',
        options: [
          'BigQuery `GEOGRAPHY` treats polygon/line edges as **geodesic great-circle arcs** on the 3D sphere (the true shortest path on Earth passes over Greenland!), whereas flat Mercator draws constant-latitude rhumb lines! To preserve flat-map shape edges in BigQuery, pass **`planar => TRUE`** (densifying vertices along parallels) on import.',
          'BigQuery corrupted the coordinates.',
          'Greenland pulls GPS satellites magnetically.',
          'BigQuery uses a flat-Earth Cartesian projection.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Every pair of vertices in a BigQuery `GEOGRAPHY` polygon connects via the **shortest geodesic (great-circle) path** on the sphere! A 2-vertex horizontal line across 120° of longitude curves steeply toward the pole unless densified or imported with `planar => TRUE` (which inserts intermediate vertices along flat planar lines!).',
          whyOptionsFail: [
            'Verified: understand geodesic vs planar edges (`planar => TRUE` when importing flat-projection GeoJSON/WKT boxes!).',
            'Geodesic math is physically accurate on a globe.',
            'Pure geometry, not magnetism.',
            'BigQuery `GEOGRAPHY` is strictly spherical/geodesic.',
          ],
          interviewerFollowUp:
            'Why does this exact same geodesic edge issue bite you if you import a simple **4-corner latitude/longitude bounding box `[lat_min, lat_max, lon_min, lon_max]`** spanning Russia or Canada?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Safe Geometry Ingestion (`SAFE.` + `make_valid => TRUE`) Against Dirty Shapefiles',
        scenarioPrompt:
          'Your Dataflow -> BigQuery pipeline ingests 10M third-party real-estate parcel GeoJSONs daily. Once a week, ONE single parcel polygon has a microscopic self-intersecting "bow-tie" loop (`edge crossing`), throwing `ST_GEOGFROMGEOJSON` error and **failing the entire 10M-row BigQuery batch load**! What fixes this cleanly?',
        options: [
          'Wrap conversion with **`SAFE.ST_GEOGFROMGEOJSON(raw_json, make_valid => TRUE)`**—auto-repairing minor topological bow-ties/duplicate vertices via `make_valid`, returning `NULL` cleanly via `SAFE.` on irreparably broken strings so healthy rows succeed and invalid rows route to a quarantine alert!',
          'Strip the last vertex from every polygon.',
          'Store all polygons as unparsed `STRING` forever.',
          'Disable `LOAD` errors by skipping GeoJSON.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Real-world GIS dumps from municipalities routinely contain self-touching rings, duplicate vertices, or reversed orientations. `make_valid => TRUE` repairs recoverable topology automatically, while `SAFE.` turns catastrophic batch failures into inspectable `NULL`s (`WHERE geog IS NULL AND raw_json IS NOT NULL`) for quarantine!',
          whyOptionsFail: [
            'Verified: combine `make_valid => TRUE` + `SAFE.` + quarantine checks on messy external GIS feeds.',
            'Corrupts valid geometry.',
            'Disables BigQuery spatial joins and clustering.',
            'Unhelpful.',
          ],
          interviewerFollowUp:
            'What happens to `SAFE.ST_GEOGFROMGEOJSON` if a polygon’s **winding order was accidentally reversed** in a legacy planar file—does `make_valid` fix orientation or do you also check `oriented` / `ST_AREA`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery `ST_CLUSTERDBSCAN` for Spatial Hotspot Discovery',
        scenarioPrompt:
          'You want to automatically group 5M ride-pickup GPS points in SQL into organic pickup hotspot clusters (`>= 50` pickups within `150 meters` of each other, ignoring scattered outlier noise)—WITHOUT pre-imposing arbitrary square grids! Which built-in BigQuery GIS window function runs DBSCAN natively in SQL?',
        options: [
          '`ST_BOUNDINGBOX()`',
          '**`ST_CLUSTERDBSCAN(geog, 150, 50) OVER (...)`**—returns a `cluster_num` (`0, 1, 2...`) for dense clusters and `NULL` for outlier noise points natively inside BigQuery!',
          '`ST_CENTROID()`',
          '`NTILE(50)`',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'BigQuery natively includes `ST_CLUSTERDBSCAN(geog, epsilon_meters, min_points) OVER (...)`, letting analysts run density-based spatial clustering directly in SQL without exporting millions of points to Python `scikit-learn`!',
          whyOptionsFail: [
            'Computes bounding boxes only.',
            'Verified: `ST_CLUSTERDBSCAN` discovers arbitrary density clusters cleanly in BigQuery SQL.',
            'Returns average center of one geometry.',
            'Splits arbitrarily by count, ignoring spatial density.',
          ],
          interviewerFollowUp:
            'Why is putting **`PARTITION BY city_id`** (or coarse S2 region) inside `ST_CLUSTERDBSCAN(...) OVER (PARTITION BY city_id)` critical when clustering 50 million points across 500 global cities?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery `ST_SIMPLIFY` Slashing Spatial Join CPU Without Losing Accuracy',
        scenarioPrompt:
          'Satellite coastline vector files arrive with vertices spaced every 5 centimeters (`400 MB` GeoJSON for a single island!). Joining GPS coordinates in BigQuery burns huge slot-seconds checking sub-centimeter polygon edges when GPS hardware itself only has ±5 meter accuracy. What BigQuery function fixes vertex bloat cleanly?',
        options: [
          '`ST_SIMPLIFY(geog, 5.0)` (Visvalingam-Whyatt / Douglas-Peucker simplification removing vertices deviating <5 meters, shrinking geometry bytes & point-in-polygon CPU 20–50x!).',
          '`ST_UNION_AGG()`',
          '`ST_BUFFER(geog, 5000)`',
          '`ST_ASTEXT()`',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'GPS phones have ±3–10m error anyway—checking 5 cm coastline wiggles burns 50x CPU for imaginary accuracy! Running `ST_SIMPLIFY(geog, 5.0)` keeps shape accurate within 5m while cutting vertex memory & CPU dramatically.',
          whyOptionsFail: [
            'Verified: `ST_SIMPLIFY` removes unnecessary micro-vertices matching domain GPS tolerance.',
            'Merges multiple rows into one larger geometry, worsening vertex bloat.',
            'Buffering adds *more* circular arc vertices!',
            'Converts geometry to text.',
          ],
          interviewerFollowUp:
            'Wait: if two neighboring parcel polygons share a border and you run `ST_SIMPLIFY` on each row independently, what tiny **sliver gap/overlap** can appear along the shared boundary?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'BigQuery `GEOGRAPHY` Default Unit (Meters & Square Meters)',
        scenarioPrompt:
          'When migrating a legacy PostGIS query (written in `EPSG:4326 GEOMETRY`, which returned area in **square degrees**!) into BigQuery `GEOGRAPHY`, an engineer divides `ST_AREA(parcel)` by `10000` thinking it’s `cm²`—or multiplies by `111,000` thinking it’s degrees. What units do BigQuery `ST_LENGTH`, `ST_DISTANCE`, and `ST_AREA` ALWAYS return?',
        options: [
          'Decimal degrees and square degrees.',
          'Always **meters** (`ST_DISTANCE`, `ST_LENGTH`, `ST_PERIMETER`) and **square meters** (`ST_AREA`) on the WGS84 sphere!',
          'Kilometers and square kilometers.',
          'Miles and acres.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'In PostGIS, raw `GEOMETRY(4326)` misleadingly computes Euclidean degrees (`0.0001 sq deg`!), whereas BigQuery `GEOGRAPHY` always operates cleanly in **SI meters** and **square meters** on the WGS84 sphere.',
          whyOptionsFail: [
            'That’s planar `GEOMETRY(4326)` in legacy systems, never BigQuery `GEOGRAPHY`.',
            'Verified: BigQuery `GEOGRAPHY` measures length/distance in meters and area in m².',
            'Divide meters by `1000` (area by `1e6`) for km / km².',
            'Not imperial units.',
          ],
          interviewerFollowUp:
            'How does BigQuery’s **`ST_AREA(geog, use_spheroid => TRUE)`** differ slightly from default spherical WGS84 Earth radius (`6,371,010 m`) for high-precision land surveying?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'BigQuery `ST_SNAPPING` / Point-to-Line Map-Matching Caveats (`ST_CLOSESTPOINT`)',
        scenarioPrompt:
          'You snap noisy GPS pings to the nearest road centerline segment (`ST_DWITHIN(ping, road, 50)`), keeping ONLY the closest road per ping (`QUALIFY ROW_NUMBER() OVER (PARTITION BY ping_id ORDER BY ST_DISTANCE(ping, road)) = 1`). When two highways cross at a **flyover overpass**, why does pure `ST_DISTANCE` occasionally jump a truck onto the perpendicular highway?',
        options: [
          '`ST_DISTANCE` is broken in BigQuery.',
          '2D distance has no awareness of **heading/bearing (`azimuth`), speed, or previous road connectivity**—at an overpass intersection (`dist = 0m` to BOTH highways!), purely stateless nearest-road snapping picks randomly unless you factor **heading alignment (`ST_AZIMUTH`) + Hidden Markov / road-network continuity**!',
          'BigQuery `GEOGRAPHY` lacks `Z` elevation? Wait—both `Z` ignorance AND missing heading/topology cause flyover snaps!',
          'Roads must be polygons, not linestrings.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Map matching isn’t just closest-2D-line! At every overpass or parallel frontage road (`0m` or `5m` distance to two roads), stateless `MIN(ST_DISTANCE)` teleports vehicles across unconnected lanes unless you score candidate roads using bearing difference (`ST_AZIMUTH` vs GPS heading) or HMM path transitions (Valhalla/OSRM).',
          whyOptionsFail: [
            '`ST_DISTANCE` is exact 2D geodesic math—domain context is what’s missing.',
            'Verified: overpass & parallel-street snapping requires heading/topology awareness, not blind `MIN(ST_DISTANCE)`.',
            'Even with elevation, GPS altitude has ±15–30m noise—heading + HMM topology is the reliable fix.',
            'Road centerlines are standard `LINESTRING`s.',
          ],
          interviewerFollowUp:
            'How can you pre-filter candidate road segments in BigQuery SQL quickly using `ST_DWITHIN` + **heading delta `< 30°`** (`ABS(heading - road_bearing)`) before running expensive downstream HMM map matching?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery `GEOGRAPHY` vs Legacy `(lat, lon)` Columns for Partitioning/Storage',
        scenarioPrompt:
          'Can you directly `PARTITION BY footprint_geog` on a BigQuery table? Why or why not, and what is the recommended DDL?',
        options: [
          'Yes—BigQuery partitions directly by `GEOGRAPHY`.',
          'No—BigQuery `PARTITION BY` only supports `DATE`/`TIMESTAMP`/`DATETIME` or `INT64 RANGE_BUCKET`! The idiomatic DDL is **`PARTITION BY DATE(capture_ts) CLUSTER BY footprint_geog`** (or `PARTITION BY RANGE_BUCKET(s2_coarse_bucket, ...)` if static time-agnostic spatial partitioning is required).',
          'You must partition by `STRING` WKT.',
          'BigQuery allows neither `PARTITION BY` nor `CLUSTER BY` on `GEOGRAPHY`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'BigQuery restricts `PARTITION BY` to 1D time or integer range buckets (`max 10,000 partitions`), while **`CLUSTER BY footprint_geog`** natively applies S2 Hilbert spatial ordering inside each time partition!',
          whyOptionsFail: [
            '`GEOGRAPHY` is invalid inside `PARTITION BY`.',
            'Verified: `PARTITION BY DATE(...) CLUSTER BY geog_col` is the canonical BigQuery GIS table layout.',
            'Strings aren’t partitionable in BigQuery.',
            '`CLUSTER BY` explicitly supports `GEOGRAPHY`.',
          ],
          interviewerFollowUp:
            'If a static global map table (like 50M worldwide building footprints with NO `capture_ts`!) is queried strictly by region (`California` vs `India`), how can you partition by an **integer `S2` face/region bucket** + `CLUSTER BY footprint_geog`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: '`ST_UNION_AGG` vs `ST_CONVEXHULL` vs `ST_BOUNDINGBOX` Memory Explosion',
        scenarioPrompt:
          'You group 5 million wildfire smoke sensor polygons by `day` to summarize total impacted boundary. Running `ST_UNION_AGG(sensor_poly)` on 5M overlapping polygons crashes with **`Resources exceeded during query execution`**, whereas `ST_EXTENT` / `ST_CONVEXHULL` finishes in 2 seconds! Why?',
        options: [
          '`ST_UNION_AGG` computes exact Boolean geometric polygon dissolving across millions of intersecting edges (`O((V+K) log V)` topology resolution inside ONE aggregate worker!), whereas `ST_EXTENT` / `ST_BOUNDINGBOX` only computes simple `[min_lat, max_lat, min_lon, max_lon]` scalars!',
          '`ST_UNION_AGG` only works on points.',
          '`ST_EXTENT` runs on GPUs.',
          'BigQuery caps polygons at 4 corners.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Exact polygon union (`ST_UNION_AGG`) must resolve every vertex-edge intersection across millions of shapes in memory—blowing single-slot limits when groups are huge! If you just need area coverage or fast visual bounds, dissolve hierarchically (e.g., per S2 grid tile first, or use H3/S2 rasterization + `ST_BOUNDINGBOX`!).',
          whyOptionsFail: [
            'Verified: avoid giant monolithic `ST_UNION_AGG` across millions of overlapping polygons; pre-simplify, bucket by S2 tile first, or rasterize to H3/S2 cells!',
            'It works on all geometries, just explodes on huge dense overlaps.',
            'CPU scalar min/max.',
            'Supports hundreds of thousands of vertices.',
          ],
          interviewerFollowUp:
            'Think about **computing exact union area (`total_acres_burned`) of 5 million overlapping circles**: how can **fine S2/H3 cell rasterization** approximate union area across 5M overlapping circles cleanly in distributed parallel `$O(N)`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Validating Point-in-Polygon Skew Across Global `SAFE.ST_GEOGPOINT(lon, lat)` Order',
        scenarioPrompt:
          'A junior engineer writes `ST_GEOGPOINT(lat, lon)` (passing **latitude FIRST, longitude SECOND!**) for deliveries in Bengaluru (`12.97°N, 77.59°E`). Why do points silently land in the **Somali Basin / Indian Ocean** instead of crashing—Wait: what if `lon = 120°E` is passed as `lat`?',
        options: [
          'Passing `(12.97, 77.59)` swaps `lon=12.97°E, lat=77.59°N` (**Arctic Ocean near Svalbard!**) silently with zero error because `77.59` happens to be `<= 90°`! Meanwhile Bengaluru (`lat=12.97, lon=77.59`) is **`ST_GEOGPOINT(77.59, 12.97)` — ALWAYS `(longitude, latitude)` `(X, Y)`!**',
          '`ST_GEOGPOINT` takes `(lat, lon)` just like Google Maps URLs.',
          'BigQuery automatically guesses which number is latitude.',
          'All swapped points throw a syntax error.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Every OGC/SQL/GeoJSON standard (`ST_GEOGPOINT(lon, lat)`, `WKT POINT(lon lat)`) uses **`(X, Y) = (longitude, latitude)`**, opposite of spoken `"lat, lon"`! When `lon` happens to fall inside `[-90, 90]` (like India `77.59°E` or US East Coast `-74°W`!), BigQuery accepts it **silently** and places all Bangalore deliveries in the Arctic Circle!',
          whyOptionsFail: [
            'Verified: `(lon, lat)` inversion inside `[-90, 90]` is the #1 silent spatial data-corruption bug—add `CHECK` / range tests!',
            'Google Maps UI displays `lat, lon`, while SQL/WKT/GeoJSON ALWAYS take `(lon, lat)`!',
            'Never guesses.',
            'Only points with `|lon| > 90` throw an out-of-range error; India/Europe/East-US fail silently!',
          ],
          interviewerFollowUp:
            'How can automated **dbt / SQL unit assertions** (`region_bbox` sanity check on `ST_X` / `ST_Y`) catch `(lat, lon)` swaps instantly on Day 1?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery `ST_BUFFER` Resolution (`num_segments`) Trade-Off',
        scenarioPrompt:
          'You create 5 km circular geofences around 10 million cell towers using `ST_BUFFER(tower_geog, 5000, use_spheroid => FALSE, 64)` (`64` segments per quadrant = **256 vertices per circle** = 2.56 billion vertices!) and subsequent joins stall! Why does lowering `num_segments` (e.g. `8`, default) or avoiding materializing buffered polygons help?',
        options: [
          '`ST_BUFFER` with `64` segments per quarter-circle multiplies every point into 256 vertices (2.56B vertices!)—whereas **`ST_DWITHIN(point, tower_geog, 5000)`** checks exact circular radius mathematically on a 1-vertex `POINT` with **zero polygon buffering overhead**!',
          '`ST_BUFFER` only creates squares.',
          '256 vertices make circles smaller.',
          '`ST_DWITHIN` requires `ST_BUFFER` first.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Never materialize circular buffers (`ST_BUFFER`) just to test point-in-circle distance! `ST_DWITHIN(p, center, 5000)` is **both exact** (true spherical circle, not a 32-gon approximation) AND **50x cheaper** (keeps 1 vertex instead of 256!).',
          whyOptionsFail: [
            'Verified: replace materialized circular `ST_BUFFER` tables with exact `ST_DWITHIN` on point centers!',
            'Creates `4 * num_segments`-sided polygons.',
            'Increases storage and vertex CPU massively.',
            '`ST_DWITHIN` operates directly on raw points.',
          ],
          interviewerFollowUp:
            'When DO you actually need `ST_BUFFER` (e.g., visualizing circles on a frontend map or computing dissolved union overlap area of multiple tower coverages)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery `GEOGRAPHY` Data Size & `BI Engine` Acceleration Constraints',
        scenarioPrompt:
          'A Looker Studio dashboard queries a BigQuery table containing complex 10,000-vertex polygons (`GEOGRAPHY` column), and BI Engine cache hit rate stays low despite reserving BI Engine RAM. What speeds up interactive Geo BI dashboards cleanly?',
        options: [
          'Precompute simplified lightweight display geometries (`ST_SIMPLIFY(geog, 20)` or `S2`/`H3` summary buckets) for the dashboard Gold view while keeping full-precision `geog` solely for backend spatial analytics.',
          'Disable `ST_SIMPLIFY` permanently.',
          'Store 10,000-vertex polygons inside `ARRAY<STRING>`.',
          'Query raw Bronze Shapefiles directly from Looker.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BI dashboards render maps at screen pixel resolution—sending 10,000 sub-meter vertices per polygon over Looker/BigQuery chokes serialization and memory! Creating a simplified Gold Geo view (`ST_SIMPLIFY` + pre-aggregated H3/PMTiles) makes dashboards instantaneous.',
          whyOptionsFail: [
            'Verified: separate full-precision backend `GEOGRAPHY` from display-simplified Gold Geo / PMTiles.',
            'Worsens serialization bloat.',
            'Breaks native Geo support.',
            'Terribly slow.',
          ],
          interviewerFollowUp:
            'What happens to **Looker Studio / GeoViz** when a single query returns >1 MB of raw GeoJSON polygons to the browser?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Validating Non-Empty Geometries (`ST_ISEMPTY` & `ST_GEOMETRYTYPE`)',
        scenarioPrompt:
          'After running `ST_INTERSECTION(zone_a, zone_b)` across pairs of polygons, non-overlapping pairs don’t return `NULL`—they return an **`EMPTY` `GEOGRAPHY` (`GEOMETRYCOLLECTION EMPTY`)**, which breaks downstream `JOIN` assumptions if filtered only with `IS NOT NULL`! How do you filter out empty intersections cleanly?',
        options: [
          'Filter with **`NOT ST_ISEMPTY(geom)`** (and check `ST_DIMENSION(geom) = 2` if you only want actual 2D overlap polygons, ignoring 1D boundary-touch lines or 0D corner points!).',
          'Check `geom != ""` in SQL.',
          'Check `geom IS NOT NULL` only.',
          '`ST_INTERSECTION` throws an exception on non-overlapping shapes.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`ST_INTERSECTION` returns a valid non-null `EMPTY` geometry when disjoint, or a 1D `LINESTRING` / 0D `POINT` when two neighboring parcels merely touch along an edge! Checking `NOT ST_ISEMPTY(geom) AND ST_DIMENSION(geom) = 2` (or `ST_AREA(geom) > 0`) eliminates empty & sliver-touch artifacts cleanly.',
          whyOptionsFail: [
            'Verified: check `NOT ST_ISEMPTY(g)` and `ST_AREA(g) > 0` / `ST_DIMENSION(g) = 2` after `ST_INTERSECTION`.',
            'Cannot compare `GEOGRAPHY` directly to empty string `""`.',
            '`EMPTY` geometry IS `NOT NULL`!',
            'Returns `GEOMETRYCOLLECTION EMPTY` cleanly.',
          ],
          interviewerFollowUp:
            'Why is checking `ST_INTERSECTS(a, b)` inside a `WHERE` filter *before* running `ST_INTERSECTION(a, b)` also a smart optimization?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'BigQuery `ST_SNAPTOGRID` Precision Quantization & Deduplication',
        scenarioPrompt:
          'Multiple mobile GPS SDKs report slightly noisy jittery coordinates (`±0.5m` apart) for the exact same parking meter (`51.500001` vs `51.500003`), preventing simple `GROUP BY geog`! Note: **`GEOGRAPHY` columns CANNOT be used directly in `GROUP BY` or `DISTINCT` in BigQuery** either! How do you snap and group cleanly?',
        options: [
          '`GROUP BY` works natively on raw `GEOGRAPHY` columns.',
          'Use **`ST_SNAPTOGRID(geog, 1e-5)`** (or quantize into an **S2/H3 integer cell ID**!) and group by **`ST_ASBINARY(snapped_geog)`** or **`S2_CELLIDFROMPOINT(...)`** (since `GEOGRAPHY` type isn’t hash-groupable directly without S2/WKB/GeoHash conversion!).',
          'Cast `GEOGRAPHY` to `INT64`.',
          'Compare `geog = geog` in `GROUP BY`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'BigQuery does NOT allow `GROUP BY` or `SELECT DISTINCT` directly on `GEOGRAPHY` values (only equality/comparison isn’t standard hashable)! Snapping via `ST_SNAPTOGRID` -> `ST_ASBINARY` / `ST_GEOHASH` or grouping by `S2_CELLIDFROMPOINT(geog, 24)` (`~1m²`) cleanly handles both noise jitter and BigQuery grouping semantics.',
          whyOptionsFail: [
            'BigQuery rejects `GROUP BY geog_col` with `Grouping by expressions of type GEOGRAPHY is not allowed`!',
            'Verified: group spatial entities via S2/H3 cell IDs or `ST_SNAPTOGRID` + `ST_GEOHASH`/`ST_ASBINARY`.',
            'Invalid cast.',
            'Still fails `GROUP BY` validation.',
          ],
          interviewerFollowUp:
            'Why does **grouping by `S2_CELLIDFROMPOINT(geog, 22)`** also avoid the subtle edge case where `ST_SNAPTOGRID` puts `1e-5` boundaries across high-latitude distortion?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigLake / GeoParquet External Tables vs Native BigQuery `GEOGRAPHY` Storage',
        scenarioPrompt:
          'Geo-science teams write **GeoParquet (`geometry` WKB binary + geo metadata)** files onto GCS from GeoPandas/Sedona, and BigQuery analysts want to query them without rewriting files into CSV/GeoJSON. How does modern BigQuery ingest/query GeoParquet?',
        options: [
          'BigQuery loads/queries GeoParquet WKB columns natively (`ST_GEOGFROMWKB`) and supports **GeoParquet metadata auto-mapping into `GEOGRAPHY`**, allowing fast columnar Parquet ingestion and BigLake external access!',
          'Convert GeoParquet back into Shapefiles first.',
          'GeoParquet cannot store polygons.',
          'BigQuery only reads KML files.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'GeoParquet standardizes columnar storage of WKB geometries + CRS/bbox metadata inside Apache Parquet. BigQuery natively reads GeoParquet WKB into `GEOGRAPHY` (plus BigLake external tables), enabling seamless interoperability with Apache Sedona, DuckDB Spatial, and GeoPandas.',
          whyOptionsFail: [
            'Verified: GeoParquet + WKB bridges Python/Spark/Sedona and BigQuery `GEOGRAPHY` cleanly.',
            'Shapefiles have 2 GB size caps, 10-char column name limits, and multi-file fragility—avoid them!',
            'GeoParquet stores points, lines, polygons, and multipolygons cleanly.',
            'BigQuery supports GeoParquet, GeoJSON, WKT, and WKB.',
          ],
          interviewerFollowUp:
            'Wait: why should you ALWAYS check the **GeoParquet `crs` metadata** (ensuring `WGS84 / EPSG:4326`) before calling `ST_GEOGFROMWKB` in BigQuery?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Apache Sedona / Spark Spatial Joins vs BigQuery GIS Scaling',
        scenarioPrompt:
          'When processing 100 TB of spatial joins inside **Dataproc Spark (Apache Sedona)** instead of BigQuery, Spark’s default Catalyst optimizer sees `ST_Contains(a.geom, b.geom)` and falls back to an `$O(N \\cdot M)` **`BroadcastNestedLoopJoin`** that OOMs the Driver! What enables distributed spatial joins in Spark/Sedona?',
        options: [
          'Register Sedona’s **`SedonaSpark` Catalyst Spatial Join Optimizer (`QuadTree` / `KDBTree` spatial range partitioning)** so Spark partitions BOTH datasets into balanced 2D spatial grid cells and executes local per-partition R-Tree spatial joins instead of Driver broadcast!',
          'Increase `spark.driver.memory = 512g`.',
          'Set `spark.sql.autoBroadcastJoinThreshold = -1` alone (still `CartesianProduct`!).',
          'Convert polygons to Python strings.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Vanilla Spark SQL knows zero geometry indexing—any non-equi `ST_Contains` join defaults to `BroadcastNestedLoopJoin` or `CartesianProduct`! **Apache Sedona** injects spatial partitioning (`KDBTree` balances dense cities automatically!) + local R-Tree/QuadTree index inside each partition.',
          whyOptionsFail: [
            'Verified: Sedona spatial partitioning (`KDBTree`/`QuadTree`) + in-partition R-Tree turns Spark spatial cross-joins into balanced distributed joins.',
            'Driver still OOMs on large polygons.',
            'Turning off broadcast just forces an even slower distributed `CartesianProduct` unless spatial partitioning is active!',
            'Breaks spatial predicates.',
          ],
          interviewerFollowUp:
            'Why does Sedona’s **`KDBTree` spatial partitioner** handle dense New York City + sparse ocean datasets much better than a uniform lat/lon grid?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Geofencing / Point-in-Polygon Stream Enrichment Architecture (Dataflow)',
        scenarioPrompt:
          'An IoT fleet sends **100,000 GPS pings/sec** into Pub/Sub -> Cloud Dataflow, and each ping must be enriched with `zone_id` against **5,000 geofence polygons** (`~20 MB` total) in `<200ms` p99 latency. Calling BigQuery per ping fails latency & QPS limits! What Dataflow pattern solves this in sub-millisecond per-event CPU?',
        options: [
          'Query BigQuery `ST_CONTAINS` synchronously once per GPS ping.',
          'Load/refresh the 20 MB geofence polygons as a **Dataflow `AsSingleton` / periodic `Side Input`** built into an in-memory **STRtree / S2 R-Tree spatial index** inside each worker (`DoFn`), answering 100k spatial lookups/sec in microseconds with zero RPC hop!',
          'Run a batch Airflow job once per night.',
          'Round coordinates to integers.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '20 MB fits effortlessly in worker RAM! Building a lightweight spatial index (`shapely.STRtree` or Java `S2ShapeIndex`) from a slowly changing Dataflow **Side Input** (refreshed every 15–60 min from GCS/BigQuery) evaluates 100k/sec streaming geofences inside worker RAM in microseconds—zero BigQuery per-event RPC bottleneck.',
          whyOptionsFail: [
            '100,000 BigQuery queries/sec will immediately hit BigQuery QPS quotas and blow costs.',
            'Verified: Dataflow periodic Side Input + in-worker STRtree / `S2ShapeIndex` handles ultra-high-throughput streaming geofencing.',
            'Misses `<200ms` streaming SLA completely.',
            'Massive geometric inaccuracy.',
          ],
          interviewerFollowUp:
            'What if there are **50 million geofence polygons** (`80 GB`—too huge for worker RAM Side Input)? How does **S2-keyed Redis / Memorystore / Bigtable** or **Dataflow co-partitioned S2 shuffle** replace in-memory Side Inputs?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'BigQuery `ST_BOUNDINGBOX` Pre-Filter Before Expensive Polygon Check',
        scenarioPrompt:
          'Why do custom spatial functions or external systems often compute a 4-float **Axis-Aligned Bounding Box (`xmin, ymin, xmax, ymax`)** first (`WHERE pt_x BETWEEN xmin AND xmax AND pt_y BETWEEN ymin AND ymax`) before evaluating exact `ST_CONTAINS`?',
        options: [
          'Comparing 4 numbers rejects **>99% of non-matching candidate polygons in 4 CPU cycles** (`O(1)`), saving expensive `O(vertices)` point-in-polygon ray-casting strictly for the tiny ~1% overlapping bounding boxes! (Check antimeridian split boxes carefully!).',
          'Bounding boxes ARE identical in shape to irregular polygons.',
          'Parquet only supports 4 columns.',
          'Bounding boxes automatically fix CRS projections.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Classic 2-phase "Filter-and-Refine" spatial architecture: Phase 1 (cheap `O(1)` MBR/BBox or S2 check) prunes 99% of candidates instantly; Phase 2 (`ST_CONTAINS`) runs exact vertex math only on the tiny surviving candidate set (just mind `±180°` antimeridian split boxes!).',
          whyOptionsFail: [
            'Verified: Filter (BBox/S2) -> Refine (`ST_CONTAINS`) is the foundational speedup of all spatial engines.',
            'Bounding boxes are coarse outer rectangles (`false positives` refined in Phase 2).',
            'False.',
            'CRS must still align beforehand.',
          ],
          interviewerFollowUp:
            'Look at an L-shaped or diagonal parcel (like Manhattan tilted `29°` or a diagonal state border): why does an **Axis-Aligned Bounding Box** waste 50–80% precision on diagonal shapes compared to an **S2 multi-cell covering**?',
        },
      },
    ],
  }),
];
