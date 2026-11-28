import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const GEOSPATIAL_3_MODELING_1_SETS: McqSet[] = [
  buildMcqSet({
    id: 'mcq-geospatial-03',
    setNumber: 35,
    trackId: 'geospatial',
    trackSetIndex: 3,
    title: 'Petabyte Overhead Imagery, Cloud Optimized GeoTIFF (COG) Range Reads & STAC',
    focusSummary: 'COG internal IFD/tiling + HTTP Range GETs, overview pyramids, Zarr/Kerchunk vs GeoTIFF, STAC JSON catalogs & BigQuery Object Tables, GDAL VSI caching, and CRS/reprojection traps.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Targets the exact Google Cloud / Overhead Imagery Data Engineer workflow: organizing, indexing, and streaming petabytes of satellite/aerial rasters.',
        explanation:
          'Aerial and satellite rasters (`RGB + NIR + SAR`, 10–50 cm GSD) regularly reach **500 MB–20 GB per scene**—petabytes per quarter. Downloading an entire 5 GB GeoTIFF just to inspect a `256 x 256` roof chip wastes 99.99% bandwidth. **Cloud Optimized GeoTIFF (COG)** places header IFDs upfront and arranges pixels into internal `512 x 512` tiled compressed chunks + **Overview Pyramids**, enabling **HTTP Range GETs** directly off GCS/S3—indexed via **STAC (SpatioTemporal Asset Catalog)** metadata inside BigQuery!',
        keyTerms: [
          {
            term: 'Cloud Optimized GeoTIFF (COG)',
            definition: 'A standard GeoTIFF organized with (1) header + **IFD (Image File Directory) tile byte offsets** at the front of the file, (2) internal square **Tiles (`256x256` or `512x512`)** instead of full-width scanlines, and (3) **Overviews** (2x/4x/8x downsampled pyramids) for fast zoomed-out previews.',
          },
          {
            term: 'HTTP Range Request (`/vsigs/` / `rasterio`)',
            definition: 'Fetching `Range: bytes=offset-end` over HTTPS from GCS/S3 so an ML training worker reads ONLY the 120 KB tile around a building instead of downloading the 4 GB scene.',
          },
          {
            term: 'STAC (SpatioTemporal Asset Catalog)',
            definition: 'Open JSON metadata standard storing `id`, `geometry` (footprint), `datetime`, `eo:cloud_cover`, `proj:epsg`, and `assets` (`gs://...cog.tif`)—indexed in BigQuery/GeoParquet to find scenes in ms without scanning pixel binaries.',
          },
          {
            term: 'BigQuery Object Tables + Remote Functions / Vertex AI',
            definition: 'Exposing GCS imagery URIs as BigQuery rows (`CREATE EXTERNAL TABLE ... WITH CONNECTION`) so SQL joins STAC footprints/cloud-cover filters cleanly and triggers Vertex Vision / Dataflow chip extraction.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows the dramatic byte savings of COG tiling + Overviews + STAC indexing on a 5 PB satellite pipeline.',
        title: 'Extracting 10,000 Building Roof Chips From 5 PB of GCS Overhead Imagery',
        input: '10,000 building centroids (`lat, lon`) needing `512 x 512` pixel patches (`~1 MB` each) from 5 PB of stored aerial `.tif` files.',
        transformation:
          'Step 1: Query **BigQuery STAC Index** (`PARTITION BY DATE(capture_ts) CLUSTER BY footprint_geog`) filtering `cloud_pct < 5` and `ST_INTERSECTS` -> returns 10,000 exact GCS COG URIs in 1.2 seconds! Step 2: Dataflow workers read the first ~16 KB COG IFD header, compute exact `(row_tile, col_tile)` byte offsets, and fetch ONLY ~1 MB per chip via **HTTP Range GET**!',
        output: 'Only **10 GB** transferred over GCS network instead of **50+ TB** of full scenes—saving 99.98% egress & worker I/O!',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Lists non-negotiable engineering rules for petabyte raster pipelines.',
        steps: [
          {
            stepTitle: 'Step 1: Never Store Strip/Scanline-Ordered GeoTIFFs in Cloud Buckets',
            detail: 'Default uncompressed scanline TIFFs force reading an entire image width (or file!) to slice a small bbox—convert to **Tiled (`512x512`) + Compressed (`DEFLATE`/`LZW`/`ZSTD`/`JPEG-YCbCr` for RGB) + Pyramids (`Overview`) COGs**!',
          },
          {
            stepTitle: 'Step 2: Validate COG Layout in CI (`rio cogeo validate` / `gdal_translate -of COG`)',
            detail: 'Sometimes `gdaladdo` appends overviews *after* conversion, moving IFDs to the end and breaking single-GET header reads—always run `-of COG` LAST or verify with `rio-cogeo`!',
          },
          {
            stepTitle: 'Step 3: Use `BigQuery STAC + GEOGRAPHY` for Search, NEVER GCS `LIST` or Pixel Scans',
            detail: 'Store metadata (footprint polygon, GSD, sun angle, cloud mask %, CRS, GCS URI) in BigQuery STAC tables; keep heavy pixel matrices strictly in GCS COGs / Zarr.',
          },
          {
            stepTitle: 'Step 4: Co-Locate Compute (Dataflow/GKE) in the Exact Same GCS Multi-Region/Region',
            detail: 'Reading 5 PB cross-region (e.g., `us-central1` workers reading `europe-west1` GCS buckets) incurs huge **cross-region GCS network egress fees** and latency!',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Equips you for Google Cloud Imagery Engineering deep-dives (COG internals, NoData/alpha masks, CRS pitfalls, Zarr vs COG).',
        clarifyingChecks: [
          'Is the workload **2D spatial RGB/multispectral scenes** (**COG** + STAC) or **4D/5D climate/weather datacubes** (`time x depth x lat x lon x var` -> **Zarr / Icechunk**)?',
          'Are pixel reads **full-resolution ML chips** (`512x512` native tiles) or **zoomed-out web map tiles** (Overview pyramids)?',
          'Do scenes share the same **UTM zone / CRS**, or cross UTM boundaries requiring `WarpedVRT` / on-the-fly reprojection?',
        ],
        baselineToOptimal:
          'Baseline dumps raw zipped scanline TIFFs in GCS, crawls GCS directories with Python `glob`, and downloads entire 4 GB files to `/tmp`. Optimal writes validated tiled COGs with overviews, indexes STAC catalogs in BigQuery (`PARTITION BY DATE CLUSTER BY geog`), and streams tiles via Dataflow `/vsigs/` HTTP Range GETs in the same GCS region.',
        commonTraps: [
          'Using lossy **JPEG compression** inside COGs for **elevation DEM (`Float32`) or NDVI/Mask integer labels** -> JPEG ringing artifacts corrupt numeric pixel values and bleed class `1` into `2`! (Use lossless `DEFLATE`/`ZSTD`/`LERC` for scientific/label bands; JPEG-YCbCr only for RGB visual tiles!)',
          'Forgetting **`NODATA` / Alpha Mask** when reprojecting tilted satellite swaths -> rotated black corners `(0, 0, 0)` average into boundary pixels or look like valid dark pixels!',
          'Loading 500 MB pixel arrays directly as `BYTES` columns inside BigQuery tables -> blows BigQuery row limits (100 MB) and destroys columnar analytical scan speed!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'COG Internal Tiling & IFD Header Front-Loading vs Scanline TIFFs',
        scenarioPrompt:
          'A team stores 1 million 4 GB aerial `.tif` scenes in GCS, and their ML Dataflow pipeline reads small `512 x 512` roof patches via `/vsigs/` Range Requests. Yet Cloud Monitoring shows workers downloading **1.8 GB per patch** instead of ~1 MB! Inspecting `gdalinfo`, the `.tif` files use **`Block=40000x1`** (strip layout) with no overviews. Why did Range Requests download gigabytes?',
        options: [
          'GCS disables HTTP Range GETs on `.tif` extensions.',
          'Because the GeoTIFF used **scanline strips (`40000x1`)** instead of square **`512x512` internal COG tiles** (plus front-loaded IFD headers & pyramids), reading rows `y..y+512` spans **every 40,000-pixel wide scanline across the entire scene**—forcing gigabytes of reads just to crop a tiny square!',
          'Dataflow cannot use `/vsigs/`.',
          'Python `rasterio` always downloads entire files regardless of TIFF layout.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'In strip-ordered TIFFs, pixels `(x=100..612, y)` sit interleaved across giant full-width rows spanning gigabytes! **COGs (`TILED=YES`, `512x512` blocks, front-loaded IFD + overviews)** pack nearby 2D pixels contiguously into small compressed ~200 KB blocks fetchable in 1–4 tiny HTTP Range GETs.',
          whyOptionsFail: [
            'GCS supports HTTP Range GETs natively on all objects.',
            'Verified: internal `512x512` COG tiling + front-loaded IFD headers unlock true sub-megabyte cloud crop reads.',
            'GDAL/Dataflow stream `/vsigs/` cleanly.',
            '`rasterio`/`GDAL` issue exact HTTP Range GETs automatically on valid COGs.',
          ],
          interviewerFollowUp:
            'Why does **IFD placement at the FRONT of the file** (instead of the end, where standard `tiff` writers append it) cut tiny roof-chip latency by an extra HTTP round-trip?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Lossy JPEG Compression Corrupting Scientific / Mask Raster Bands',
        scenarioPrompt:
          'To shrink a 10 PB imagery archive, an engineer sets `-co COMPRESS=JPEG` across ALL datasets—both **RGB visual orthophotos** AND **integer semantic building-mask labels (`0=ground, 1=roof, 2=road`)** + **Float32 LiDAR elevation DEMs**. Afterward, ML IoU accuracy crashes and DEMs corrupt! Why?',
        options: [
          'JPEG only supports 1x1 images.',
          '**JPEG is lossy (8-bit RGB chroma subsampling + DCT ringing)**—on discrete class masks it turns sharp `0 -> 2` edges into blurry intermediate `"1"` pixels (inventing phantom roof labels!), and JPEG doesn’t even cleanly preserve `Float32` elevation precision! Use **lossless `ZSTD`/`DEFLATE`/`LERC`** for labels & scientific/multispectral bands, reserving JPEG-YCbCr strictly for visual RGB.',
          'ZSTD corrupts `Float32` values.',
          'BigQuery STAC rejects `DEFLATE` COGs.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Never apply lossy JPEG compression to categorical masks (`0, 1, 2`), multispectral infrared indices (NDVI), or Float32 elevation models! Lossy DCT quantization smears sharp class boundaries (`0` and `2` average to `1`!), silently poisoning ML training labels. Use lossless `DEFLATE`/`ZSTD` (`PREDICTOR=2` for ints, `PREDICTOR=3` for floats!) or `LERC` bounded-error compression.',
          whyOptionsFail: [
            'JPEG works for large RGB visual photos, not discrete masks or scientific floats.',
            'Verified: lossless `DEFLATE`/`ZSTD` (+ `PREDICTOR`) for labels/multispectral/DEMs; `JPEG-YCbCr` only for visual RGB.',
            'ZSTD is 100% lossless.',
            'STAC is format-agnostic JSON metadata.',
          ],
          interviewerFollowUp:
            'How does setting **`PREDICTOR=2` (horizontal differencing)** for 16-bit multispectral bands or **`PREDICTOR=3` (floating-point byte shuffling)** for `Float32` elevation DEMs boost lossless `DEFLATE`/`ZSTD` compression by 2x–3x?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'STAC Catalog in BigQuery vs Scanning GCS Pixel Files Directly',
        scenarioPrompt:
          'An analyst needs all **summer 2025 cloudless (`cloud_cover < 10%`) Sentinel/aerial scenes intersecting Bengaluru** across a 6 PB GCS imagery archive. Crawling GCS prefixes and opening 8 million GeoTIFF headers with `rasterio` takes 9 hours! What architecture makes this search run in **<1 second**?',
        options: [
          'Add 10,000 workers running `rasterio.open()` on every GCS file per search.',
          'Maintain a **STAC (SpatioTemporal Asset Catalog) index table in BigQuery** (`PARTITION BY DATE(datetime) CLUSTER BY footprint_geog`), storing footprint `GEOGRAPHY`, `cloud_cover_pct`, `gsd_m`, `epsg`, and `cog_gcs_uri`—answering complex space-time-cloud queries in <1s before touching a single pixel byte!',
          'Rename every `.tif` filename to include its polygon coordinates.',
          'Store all 6 PB of raw GeoTIFF pixel blobs inside BigQuery `BYTES` columns.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Decoupling **lightweight BigQuery STAC metadata (`KB/scene`)** from **heavy GCS COG pixel binaries (`GB/scene`)** gives millisecond SQL+GIS discovery (`WHERE DATE(capture_ts) BETWEEN ... AND cloud_pct < 10 AND ST_INTERSECTS(footprint_geog, @bengaluru)`), feeding ONLY matching GCS URIs to Dataflow/Vertex workers.',
          whyOptionsFail: [
            'Opening 8M remote headers per ad-hoc query is slow and wastes GCS Class A/B ops.',
            'Verified: BigQuery STAC Catalog + GCS COGs is the blueprint for petabyte imagery discovery.',
            'Filenames can’t index 2D polygons or cloud percentages cleanly.',
            'BigQuery forbids 100 MB+ rows and isn’t a binary raster blob store.',
          ],
          interviewerFollowUp:
            'When **new satellite scenes land continuously** in GCS via Pub/Sub, how do you populate BigQuery STAC rows atomically (and check `valid_cog`, cloud cover, and footprint) inside a streaming Dataflow ingestion DAG?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'COG Overview Pyramids Speeding Up Zoomed-Out Previews & Multi-Scale ML',
        scenarioPrompt:
          'A web reviewer loads a 10,000-foot zoomed-out preview of a 50 cm-GSD (`80,000 x 80,000` pixel) aerial mosaic over a city. Without **Overview Pyramids** inside the COG, why does rendering a single 1024px browser viewport require reading **all 6.4 billion full-res pixels**?',
        options: [
          'Without precomputed `2x, 4x, 8x, 16x, 32x` **Overview IFDs** inside the COG, downsampling the full city view has to read and average every native 50 cm tile—whereas with Overviews, `GDAL`/`TiTiler` selects the matching `16x` overview pyramid and fetches just ~3 MB cleanly!',
          'Overviews store metadata JSON strings.',
          'Browser `<canvas>` scales 6.4B pixels automatically over HTTP.',
          'Overviews delete full-resolution pixels.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'COG Overview pyramids precompute crisp downsampled versions (`2x, 4x, 8x, 16x...`) inside the same file (~+33% total size, geometric series `1/4 + 1/16 + ... = 1/3`), letting dynamic tile servers (`TiTiler`, Earth Engine, QGIS) fetch the exact matching pyramid level in milliseconds at any zoom.',
          whyOptionsFail: [
            'Verified: Overview pyramids cut zoomed-out raster I/O by 100x–1,000x.',
            'Overviews are full compressed image bands inside TIFF IFDs.',
            'Downloading 6.4B pixels crashes the browser.',
            'Base full-res Level 0 stays completely intact.',
          ],
          interviewerFollowUp:
            'Wait: when generating overviews for **discrete class masks (`0=water, 1=forest, 2=building`)**, why MUST you pass **`RESAMPLING=NEAREST` (or `MODE`)** instead of default `BILINEAR`/`CUBIC`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: '`NODATA` / Internal Alpha Mask Bleeding & Rotation Collar Corruption',
        scenarioPrompt:
          'Oblique/orthorectified satellite strips sit tilted diagonally inside axis-aligned raster rectangles—leaving triangular collars around the scene filled with `(0, 0, 0)` black pixels (`NODATA = 0`). Two production bugs appear: (1) dark asphalt roofs (`RGB = (0, 0, 0)`) get masked out as transparent holes, AND (2) JPEG compression blurs `(0,0,0)` collar pixels into `(1, 2, 0)` near edges, failing `pixel == 0` checks! What fixes both?',
        options: [
          'Never compress rasters.',
          'Use an **explicit 1-bit internal lossless `DEFLATE` transparency/validity Mask Band (`GDAL_TIFF_INTERNAL_MASK=YES`)** (or `Alpha` band) separate from RGB color values—so true `(0,0,0)` black roofs stay valid while oblique collars stay razor-sharp masked even under JPEG-YCbCr!',
          'Set `NODATA = 255` (Wait—snow/white roofs!).',
          'Crop every scene into circles.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Using magic color `0` or `255` as `NODATA` collides with real dark shadows/bright clouds AND breaks under lossy JPEG edge ringing (`0` becomes `2`!). An **internal lossless 1-bit validity mask IFD** tracks exact valid-vs-nodata footprint per pixel cleanly without reserving any RGB value!',
          whyOptionsFail: [
            'Uncompressed 5 PB imagery costs 5x more storage.',
            'Verified: internal lossless `1-bit` validity mask band solves both black-roof collision and JPEG collar bleed!',
            '`255` collides with bright clouds, snow, and white concrete roofs!',
            'Rasters are rectangular grids.',
          ],
          interviewerFollowUp:
            'How does generating the **STAC `geometry` footprint** using the actual valid-pixel boundary polygon (NOT the outer bounding box containing triangular nodata collars!) prevent STAC searches from returning empty scenes over border areas?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'COG vs Cloud-Native Zarr / Icechunk for Multi-Dimensional Datacubes',
        scenarioPrompt:
          'Compare two planetary raster workloads: (A) **2D high-res RGB aerial orthophotos** cropped spatially by city (`COG`), vs (B) **4D weather/climate reanalysis (`temperature[time=50000, pressure=37, lat=721, lon=1440]`)** where scientists slice **50-year time-series curves at 1 single `(lat, lon)` coordinate**. Why does **Zarr** (or TileDB) crush COG on Workload B?',
        options: [
          'A 2D COG only chunks `(y, x)` per single file-timestamp—slicing a 50-year time series at 1 pixel forces opening **50,000 separate files**! **Zarr** chunks cleanly in 3D/4D `(time=365, pressure=5, lat=32, lon=32)` hyper-bricks, reading 50 years of 1 pixel in just ~100 GCS chunk GETs!',
          'Zarr only supports RGB PNGs.',
          'COG natively chunks across 50,000 timestamps in 1 file.',
          'Zarr runs only inside Postgres.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'COGs optimize 2D spatial `(X, Y)` crops per single snapshot (`1 time, N bands`). Whenever temporal/vertical depth slicing `(time-series at a point)` is common across N-dimensional arrays, **Zarr** (with balanced `(T, Y, X)` chunks!) aligns physical chunks directly with analytical slice axes.',
          whyOptionsFail: [
            'Verified: COG for 2D high-res scene spatial access; Zarr for N-dimensional spatiotemporal array cubes.',
            'Zarr handles arbitrary typed N-D scientific arrays (`float32`, `int16`).',
            'TIFF isn’t designed as a chunked 4D hypercube across 50,000 timestamps.',
            'Zarr sits natively on GCS/S3 object storage.',
          ],
          interviewerFollowUp:
            'When designing Zarr chunks on GCS (`1–10 MB` per chunk), why is optimizing chunk dimensions `(time=100, lat=64, lon=64)` vs `(time=1, lat=2048, lon=2048)` a classic **spatial-map vs time-series read trade-off**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Cross-Region GCS Egress & GDAL `CPL_VSIL_CURL_CACHE` Tuning on Dataflow',
        scenarioPrompt:
          'Your GCS COG bucket sits in `US` (multi-region) or `us-central1`, while a contractor deploys Dataflow workers in `europe-west1` fetching 100 TB of imagery tiles/day. Cloud billing spikes massively on **GCS Network Data Transfer (egress)** and GDAL HTTP retries! What two fixes eliminate this?',
        options: [
          'Keep Dataflow workers in the **exact same single/colocated GCS region** (`0` inter-region egress!), AND configure GDAL VSI env tuning (`GDAL_DISABLE_READDIR_ON_OPEN=EMPTY_DIR`, `CPL_VSIL_CURL_ALLOWED_EXTENSIONS=.tif`, `VSI_CACHE=TRUE`) so workers don’t spam `LIST` sidecar `.aux.xml`/`.ovr` probes on every file open!',
          'Switch from HTTP to FTP.',
          'Disable `VSI_CACHE`.',
          'Download full scenes into `/dev/null`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Two massive real-world Dataflow+GDAL production gotchas! (1) Compute MUST match bucket region (`us-central1 -> us-central1` = free intra-region network!) or petabyte egress bankrupts you. (2) By default, GDAL issues multiple probing `LIST`/`GET` requests looking for external `.ovr`, `.msk`, `.aux.xml`, `.hdr` sidecars on EVERY `rasterio.open()`—setting `GDAL_DISABLE_READDIR_ON_OPEN=EMPTY_DIR` eliminates 4–8 wasted GCS calls per scene!',
          whyOptionsFail: [
            'Verified: region co-location + `GDAL_DISABLE_READDIR_ON_OPEN=EMPTY_DIR` cuts egress & GCS API latency massively.',
            'FTP is unencrypted/slow.',
            'Keeping `VSI_CACHE` on prevents re-fetching the same tile across overlapping ML chips!',
            'Nonsense.',
          ],
          interviewerFollowUp:
            'Why does setting **`GDAL_HTTP_MERGE_CONSECUTIVE_RANGES=YES`** also speed up Dataflow/rasterio reads when fetching adjacent `512x512` COG tiles?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'UTM Zone Boundary & `WarpedVRT` Reprojection Mismatch in ML Chips',
        scenarioPrompt:
          'An ML building-detector expects square `10m/pixel` patches aligned cleanly to local North. Scenes in Texas fall in `UTM Zone 14N (EPSG:32614)` while neighboring scenes sit in `UTM Zone 15N (EPSG:32615)`, and global scenes span `EPSG:4326`! A pipeline feeds raw pixels without checking CRS—causing rotated/stretched roofs across zone seams! How do you read uniform `10m` chips cleanly without duplicating TB of reprojected COGs?',
        options: [
          'Ignore `src.crs` and resize arrays with `np.resize`.',
          'Use GDAL/Rasterio **`WarpedVRT`** (Virtual Reprojection on-the-fly) streaming ONLY the tiny source COG tiles covering the target chip window into a unified target grid/CRS (`dst_crs` + `resampling=Resampling.bilinear`), keeping 1 canonical lossless COG on GCS!',
          'Store 60 full copies of the Earth in every UTM zone.',
          'Force all global cities into UTM Zone 1.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Reprojecting petabytes eagerly onto disk doubles storage and degrades pixels with double resampling! **`WarpedVRT`** computes the inverse bounding-box transform on the fly, pulls ONLY the needed COG tiles via HTTP Range GETs, and warps cleanly into the exact target resolution/grid for the ML tensor.',
          whyOptionsFail: [
            'Mixing degree pixels (`EPSG:4326`) and meter pixels (`UTM`) warps building aspect ratios completely!',
            'Verified: `WarpedVRT` performs lazy windowed on-the-fly reprojection directly over COGs.',
            '60x storage explosion.',
            'Extreme distortion away from `177°W`.',
          ],
          interviewerFollowUp:
            'When building a **Dataflow `DoFn`** that calls `rasterio` + `WarpedVRT`, why is it much faster to open/group chips **by source COG scene (`GroupByKey` on `cog_uri`)** instead of opening a fresh HTTP client and reading the COG IFD header 500 times for 500 chips inside the same scene?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Overlapping Chip Grouping (`GroupByKey` on `cog_uri`) Eliminating Redundant Range Reads',
        scenarioPrompt:
          'You extract 500,000 roof patches across 5,000 COGs in Dataflow (~100 chips per COG). Originally you `ParDo` directly over the 500k chip coordinates—opening each COG 100 separate times across random workers! Why does grouping chips by `cog_uri` (or sorting by `(cog_uri, tile_y, tile_x)`) cut GCS Range GETs by 5–10x?',
        options: [
          'Grouping chips per `cog_uri` opens the COG header **ONCE** per worker batch, keeps GDAL’s **`VSI_CACHE` tile cache hot** so adjacent roof patches sharing a `512x512` COG tile reuse cached RAM with zero duplicate GCS HTTP GETs!',
          'Dataflow forbids reading GCS inside `ParDo` without `GroupByKey`.',
          'Sorting coordinates changes pixel colors.',
          '`GroupByKey` shrinks PNG size.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Two adjacent houses 40 meters apart almost always share the same `512x512` COG internal tile! Random per-chip scattering forces 100 workers to re-fetch the exact same IFD header and overlapping tiles independently; batching/grouping by `(cog_uri, tile_block)` turns 100 fetches into 1 warm in-memory pass.',
          whyOptionsFail: [
            'Verified: batching chip extractions per `cog_uri` maximizes GDAL VSI tile reuse and cuts GCS Class-B ops drastically.',
            '`ParDo` reads GCS fine; it’s about HTTP & tile-cache locality.',
            'Unrelated.',
            'Unrelated.',
          ],
          interviewerFollowUp:
            'Wait: if ONE dense downtown COG has **50,000 roof chips** while rural COGs have **5 chips**, what Dataflow skew bug hits if you do naive `GroupByKey(cog_uri)`—and how does **sub-batching `(cog_uri, batch_bucket)`** fix it?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'BigQuery Object Tables Linking Unstructured GCS Imagery With SQL',
        scenarioPrompt:
          'You want BigQuery SQL users to inspect GCS raster object metadata (`uri`, `size`, `updated`, `md5_hash`) alongside STAC tables AND invoke Vertex AI Vision / Cloud Run remote functions directly from SQL without building custom bucket crawlers. Which BigQuery table feature wraps GCS files?',
        options: [
          '**BigQuery Object Table (`CREATE EXTERNAL TABLE ... OPTIONS(object_metadata="SIMPLE", uris=["gs://imagery/*"])`)** synced with Cloud Storage metadata cache!',
          'BigQuery `TEMP TABLE`.',
          'BigQuery `MATERIALIZED VIEW` over CSV.',
          'Cloud SQL Postgres `BLOB` table.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery **Object Tables** expose structured SQL rows for unstructured GCS objects (`uri`, `content_type`, `size`, `updated`), allowing governance via IAM/row-level access and invoking **`ML.PREDICT` / Remote Functions** on imagery URIs straight from BigQuery SQL.',
          whyOptionsFail: [
            'Verified: BigQuery Object Tables bridge GCS unstructured imagery & Vertex AI Remote Functions in SQL.',
            'Temporary tables don’t link GCS object buckets.',
            'MVs don’t index raw GCS TIFF blobs directly.',
            'Doesn’t scale to petabyte GCS object lakes.',
          ],
          interviewerFollowUp:
            'When querying a BigQuery Object Table holding 20M files, why should you set **`metadata_cache_mode = AUTOMATIC`** (backed by Cloud Pub/Sub event triggers) rather than `LIVE` synchronous GCS listing?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'ML Training Shards: TFRecord / WebDataset vs 10M Tiny Chip Files on GCS',
        scenarioPrompt:
          'Instead of streaming on the fly, a team pre-crops 10 million `256 x 256` roof patches and writes **10,000,000 individual `.png` files** to GCS (`50 KB` each) for PyTorch multi-GPU training. During training, GPUs sit idle at **8% utilization** waiting on GCS HTTP open latency! What fixes GPU starvation?',
        options: [
          'Pack patches sequentially into **100–500 MB `TFRecord` / `WebDataset (.tar)` / `ArrayRecord` shards** in GCS so DataLoaders stream sequential megabyte blocks (`prefetch` + `interleave`) saturating 95%+ GPU utilization with 2,000x fewer GCS API calls!',
          'Convert PNGs to BMP (larger files).',
          'Keep 10M tiny files and buy faster GPUs.',
          'Store PNGs inside Git LFS.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Every individual GCS object fetch incurs ~15–40ms HTTP TTFB overhead! Streaming 10M tiny 50 KB files kills GPU throughput. Packing chips into sequential 100–500 MB **WebDataset `.tar` / TFRecord / ArrayRecord** shards (shuffled via buffer!) saturates multi-Gbps GCS throughput effortlessly.',
          whyOptionsFail: [
            'Verified: pack millions of tiny ML chips into sequential 100–500 MB WebDataset/TFRecord/ArrayRecord shards.',
            'Still 10M separate HTTP GET round-trips.',
            'Faster GPUs just sit even more idle waiting on GCS I/O!',
            'Never put millions of binary images in Git.',
          ],
          interviewerFollowUp:
            'Wait: if you pack chips sequentially by region into 500 MB shards, why must PyTorch/tf.data use a **cross-shard `interleave` + shuffle buffer** so batches aren’t 100% single-city correlated?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Deterministic Geo-Hashing / Spatiotemporal Train-Val-Test Splitting (Preventing Spatial Leakage)',
        scenarioPrompt:
          'A geospatial ML engineer splits 100,000 overlapping building chips **randomly (`random_split([0.8, 0.2])`)** into Train vs Test, achieving 98% validation accuracy—yet in deployment on a new city, accuracy crashes to 61%! Why did random row splitting fail catastrophically?',
        options: [
          '**Spatial Autocorrelation / Spatial Data Leakage**: nearby or overlapping roof chips (same neighborhood, same illumination/cloud angle/roof style) ended up in BOTH Train and Test—letting the CNN memorize local textures! Split deterministically by **disjoint S2/H3 spatial blocks (`MOD(ABS(FARM_FINGERPRINT(CAST(s2_level_10 AS STRING))), 10)`)** or separate holdout cities!',
          'Random splits only use 50% of GPUs.',
          'PNG compression leaked the labels.',
          'BigQuery `RAND()` is always constant.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Because adjacent patches share visual context, lighting, and overlapping edges, random pixel/chip splitting leaks test distribution right into training! Grouping/hashing by coarse **S2/H3 spatial blocks** (e.g., 5 km x 5 km regions) or holding out entire regions enforces honest generalization.',
          whyOptionsFail: [
            'Verified: always perform block-spatial splitting (`S2`/`H3` parent hash) to eliminate spatial leakage.',
            'Unrelated.',
            'False.',
            'Not the cause.',
          ],
          interviewerFollowUp:
            'Why is deterministic **city/S2-block hash partitioning** ALSO superior for reproducible experiments compared to non-deterministic `ORDER BY RAND()`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dynamic Map Tile Server (`TiTiler`) Caching & Over-Zoom Prevention',
        scenarioPrompt:
          'Users view your 5 PB COG archive interactively in a browser using a Cloud Run `TiTiler` dynamic tiler backed by Cloud CDN. One user zooms to `Z=24` or pans across 50 scenes simultaneously, causing `TiTiler` Cloud Run memory spikes. What two protections keep dynamic COG tiling snappy & bounded?',
        options: [
          'Enforce **Cloud CDN caching** (`Cache-Control` immutable on historical COGs) + **zoom bounds (`minzoom`/`maxzoom` matching native GSD)** + **mosaic/tile concurrency caps** so zoomed-out views hit static pyramids/PMTiles instead of opening 1,000 COGs for 1 viewport tile!',
          'Disable Cloud CDN so every pan hits Cloud Run fresh.',
          'Let users composite 5,000 full-res COGs into one `Z=2` world tile dynamically.',
          'Serve raw 4 GB TIFFs to the browser `<img src>`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Dynamic tilers (`TiTiler`) excel at zoomed-in inspection (`Z=14..20`) where each tile touches 1–4 COGs cleanly—paired with Cloud CDN caching and clamping `minzoom` so continent-wide `Z=0..8` overviews come from pre-rendered pyramids rather than opening thousands of scene headers dynamically!',
          whyOptionsFail: [
            'Verified: CDN caching + zoom-level guards protect dynamic COG tile servers from overview fan-out bombs.',
            'Forces massive duplicate GCS COG reads.',
            'Opening 5,000 COGs to render 1 256x256 world tile immediately OOMs Cloud Run!',
            'Browsers cannot stream 4 GB uncompressed TIFFs inside `<img>`.',
          ],
          interviewerFollowUp:
            'For **100+ band hyperspectral or 16-bit SAR** imagery, why does dynamic server-side rendering (`band math -> colormap PNG` in TiTiler) beat pre-rendering static RGB pyramids for every possible band combo?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Sub-Byte / `1-Bit` & `UInt8` Packing vs `Float64` Raster Bloat',
        scenarioPrompt:
          'A team writes a global binary water/land mask (`0` or `1`) as `Float64` GeoTIFFs (`64 bits per pixel`!) across 10 trillion pixels, costing **80 TB** instead of ~1.25 TB (before compression)! What two storage optimizations cut size and I/O dramatically?',
        options: [
          'Use **`UInt8` (or `NBITS=1` / `1-bit` packed GeoTIFF!)** + lossless **`DEFLATE`/`ZSTD`** compression—shrinking uncompressed size 8x–64x and achieving >100x compression on sparse masks!',
          'Use `Float64` for exact precision of `0` and `1`.',
          'Store binary masks as GeoJSON text polygons for every pixel.',
          'Add 3 extra dummy bands to make RGBA.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Binary masks (`0/1`) or percentage masks (`0..100`) never need 64-bit `Float64` (`8 bytes/pixel`!)! Using `UInt8` (or `NBITS=1` bit-packed TIFF) + `ZSTD`/`DEFLATE` cuts memory footprint in GDAL/PyTorch AND shrinks GCS storage by orders of magnitude.',
          whyOptionsFail: [
            'Verified: always down-cast raster bands to minimum exact dtype (`UInt8` / `NBITS=1` / `UInt16` / `Float32`, rarely `Float64`).',
            '`0` and `1` are exact in 1 bit, never needing 64-bit IEEE floats!',
            '10 trillion individual square JSON polygons would be petabytes of text.',
            'Multiplies storage 4x.',
          ],
          interviewerFollowUp:
            'Wait: if you save continuous values like NDVI `[-1.0, +1.0]` as scaled **`Int16` (`scale_factor = 0.0001`)** instead of `Float32`, how much smaller do compressed COGs get (`PREDICTOR=2`)?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Checking Raster Alignment (`pixel grid / origin / resolution`) Before Pixelwise Math',
        scenarioPrompt:
          'You subtract `2026_scene - 2020_scene` NumPy arrays directly after opening two overlapping GeoTIFFs of the same city to detect new buildings, yet every building shows up as a double-vision edge shadow! Why?',
        options: [
          'The two scenes had slightly shifted **affine `transform` pixel origins (sub-pixel offset), different GSD resolutions (`0.30m` vs `0.50m`), or different CRS projections**—raw array subtraction ignores spatial geotransforms unless both are aligned/warped onto a **common reference grid** first!',
          'NumPy subtracts arrays backwards.',
          'Buildings moved slightly.',
          'GeoTIFFs lack coordinate transforms.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Two overlapping satellite captures rarely share identical pixel grid origins or ground sample distances (`0.3m` vs `0.5m`)! Always inspect `src.transform`, `src.res`, and `src.crs` and align both scenes onto a single canonical target grid (`WarpedVRT` / `rioxarray.reproject_match`) before pixel-by-pixel math.',
          whyOptionsFail: [
            'Verified: never run raw `arr1 - arr2` without verifying identical `CRS + resolution + affine origin` (or aligning via `reproject_match`).',
            'NumPy arithmetic is exact element-by-element.',
            'Pixel misalignment, not moving buildings.',
            'GeoTIFFs embed affine `GeoTransform` + CRS tags specifically so software can align them.',
          ],
          interviewerFollowUp:
            'When aligning `2020_scene` onto `2026_scene`’s pixel grid via `WarpedVRT`, why do **orthorectification terrain errors** (tall skyscraper roofs leaning differently from different satellite off-nadir angles!) STILL cause false change alerts unless true **DSM-orthorectified** or **footprint-level** comparison is used?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Idempotent Tile-Pyramid / Raster Pipeline Reprocessing (Watermarks + Versioned Assets)',
        scenarioPrompt:
          'When an updated cloud-free aerial mosaic arrives over Bengaluru (`2026_v2.tif`) replacing a hazy earlier capture (`2026_v1.tif`), how should your STAC + COG pipeline handle the replacement without crashing live Dataflow/TiTiler readers?',
        options: [
          'Overwrite `gs://imagery/bengaluru_2026.tif` in place (`DELETE` + upload same URI) while users read it.',
          'Write the new COG to an **immutable versioned GCS URI (`..._v2.tif`)**, validate `rio cogeo`, and **atomically update/append the STAC record (`is_latest = TRUE`, `version = 2`) in BigQuery** (cleaning old expired versions only after cache/TTL windows)!',
          'Force all users to clear browser cache manually.',
          'Keep appending new bands into the old file.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Overwriting a COG URI in place corrupts in-flight HTTP Range GETs (`ETag / byte-offset mismatch` between cached IFD header of `v1` and pixel bytes of `v2`!). Immutable versioned GCS URIs + atomic STAC pointer updates guarantee zero broken Range reads and instant rollback.',
          whyOptionsFail: [
            'In-place overwrites break cached IFD byte offsets mid-read (`MismatchError` / garbled pixels!).',
            'Verified: immutable versioned COG URIs + atomic STAC catalog updates prevent mid-read Range corruption.',
            'Cloud CDN & GDAL VSI caches still collide on mutated objects.',
            'Rewriting TIFF headers in-place isn’t atomic on GCS.',
          ],
          interviewerFollowUp:
            'Why is that **cached-IFD vs overwritten-pixel byte mismatch** uniquely catastrophic for COGs and Parquet files on GCS?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Cloud-Native Mosaic (`MosaicJSON` / Virtual VRT) Over 10,000 Scenes Without Giant Merging',
        scenarioPrompt:
          'Management asks for a seamless view across 10,000 nationwide COGs (`5 TB`). Should you physically merge all 10,000 COGs into ONE giant **5 TB `country_mosaic.tif`** file, or keep 10,000 individual COGs?',
        options: [
          'Keep **10,000 individual tiled COGs** indexed by a **STAC / `MosaicJSON` / BigQuery footprint table**—virtual mosaicking lets updates swap a single city scene in seconds without rewriting 5 TB, distributes writes across 10,000 GCS paths, and renders seamlessly!',
          'Physically merge into ONE 5 TB single file (`BigTIFF`).',
          'Convert all 5 TB into one giant JPEG.',
          'Load all 10,000 scenes into browser `localStorage`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Rewriting a monolithic 5 TB BigTIFF every time 1 county updates is a maintenance nightmare! Keeping crisp `~100 MB–2 GB` scene COGs linked via STAC/`MosaicJSON` virtual catalogs enables incremental updates, parallel writes, and dynamic viewport stitching.',
          whyOptionsFail: [
            'Verified: Virtual Mosaic (STAC / MosaicJSON over scene-sized COGs) beats monolithic multi-TB BigTIFFs.',
            'Makes single-region updates painfully slow and locks pipelines.',
            'Standard JPEG maxes out at 65,535 x 65,535 pixels.',
            'Impossible.',
          ],
          interviewerFollowUp:
            'When DO you actually merge tiny neighboring chips/drones into larger `~500 MB–2 GB` COGs (preventing the reverse "50 million tiny 50 KB GeoTIFFs" small-file problem)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'GCS Object Lifecycle Tiers (`Standard -> Nearline/Coldline/Archive`) on Raw vs COG Tiers',
        scenarioPrompt:
          'You retain 5 PB of historical satellite telemetry: (A) raw L0/L1 telemetry dumps accessed < once per year strictly for disaster/re-calibration, and (B) active L2 COGs queried daily by ML & web maps. How do GCS Storage Classes optimize cost cleanly?',
        options: [
          'Keep active COGs in **GCS Standard** (`$0` retrieval fee, instant low-latency Range GETs!), and lifecycle-transition raw archival L0 dumps >90 days old to **GCS Coldline / Archive** (slashing storage $/TB ~80% while avoiding Archive retrieval fees on frequently accessed active COGs!).',
          'Put active daily-queried COGs into **GCS Archive**.',
          'Put everything in `Standard` forever.',
          'Delete raw L0 telemetry on Day 1.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'GCS Nearline/Coldline/Archive charge low monthly GB rates BUT charge **per-GB retrieval fees + 30/90/365-day minimum storage duration**! Putting active ML/TiTiler COGs into Archive triggers massive retrieval bills on every HTTP Range GET—keep active COGs in `Standard` (or `Autoclass`) and archive cold raw L0 dumps cleanly.',
          whyOptionsFail: [
            'Verified: match GCS storage classes strictly to access frequency (`Standard` for active Range-read COGs; `Coldline/Archive` for cold raw L0 backups).',
            'Archive retrieval fees + 365-day early-delete fees destroy active workloads!',
            'Overspends 5x on untouched multi-year raw L0 archives.',
            'Loses raw scientific recalibration lineage.',
          ],
          interviewerFollowUp:
            'When access patterns across thousands of seasonal scenes are unpredictable, how does **GCS `Autoclass`** automate tier transitions safely with zero retrieval/early-deletion fee surprises?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Cloud Cover & Quality Band Bitmask Filtering Inside STAC / COG Processing',
        scenarioPrompt:
          'Sentinel-2 / Landsat COGs include a **Quality Assurance (`QA60` / `SCL`) bitmask band** where Bit 10 = Opaque Clouds, Bit 11 = Cirrus, and Value 3 = Cloud Shadow. Why must pixel masking use **bitwise `AND` (`(qa & (1 << 10)) != 0`)** rather than `qa == 1024`?',
        options: [
          'Bitmask bands pack **multiple independent flags simultaneously** into single integers (e.g., Cloud + Shadow + Snow sets multiple bits -> `1024 + 8 = 1032`)! Checking `qa == 1024` misses every multi-flag cloud pixel—only bitwise masking `(qa & mask) != 0` isolates exact quality flags cleanly!',
          '`==` causes syntax errors in NumPy.',
          'Bit 10 equals integer `10`.',
          'Bitmasks are always stored as strings.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Earth-observation QA bands encode multiple orthogonal boolean quality indicators as individual bits inside `uint8`/`uint16` integers. Using exact equality (`qa == 1024`) fails whenever another quality bit (cirrus/terrain/saturated) is also toggled—always isolate bits with bitwise `&`!',
          whyOptionsFail: [
            'Verified: always unpack EO satellite QA bitmasks with bitwise `&` (`(qa & ((1 << 10) | (1 << 11))) == 0`).',
            '`==` works syntactically, just logically wrong on composite bitfields.',
            'Bit 10 is `2^10 = 1024`.',
            'Stored compactly as unsigned integers.',
          ],
          interviewerFollowUp:
            'Why is computing **per-scene `valid_clear_pct`** cleanly at Bronze->Silver STAC ingestion time so valuable for downstream BigQuery SQL filtering?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery `ST_CENTROID` / Footprint Indexing vs Full Raster Storage Separation',
        scenarioPrompt:
          'During an architecture interview for Google Cloud Consulting’s Imagery Data Platform, a client asks: *"Can we just load all our GeoTIFF pixels directly into BigQuery as `ARRAY<STRUCT<x INT, y INT, r UINT8, g UINT8, b UINT8>>` so analysts write SQL over every pixel?"* How do you push back diplomatically with math?',
        options: [
          'Agree—storing 5 PB of raw pixels as SQL `STRUCT` rows is BigQuery best practice.',
          'Show the math & engine fit: turning 5 PB of compressed `512x512` tiled COGs into per-pixel BigQuery rows creates **hundreds of trillions of rows** (exploding storage 10x–20x and burning massive slots on 2D neighborhood convolutions!)—instead, store **STAC footprints + vectorized derived features/detections** in BigQuery while keeping pixels in **GCS COGs** streamed by Dataflow/Vertex/Earth Engine!',
          'Say BigQuery cannot store integers.',
          'Suggest storing GeoTIFFs in PostgreSQL `TEXT` columns.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Classic consulting judgment test! A single `100,000 x 100,000` GeoTIFF is 10 billion pixels (`~2 GB` compressed as COG)—turning 1 million scenes into `10^16` tabular rows explodes metadata, shuffles, and cost while losing 2D spatial neighborhood tiling! Store **vector footprints, STAC metadata, and ML-extracted zonal stats/polygons** in BigQuery; keep **2D rasters** in COGs/Zarr on GCS.',
          whyOptionsFail: [
            'Catastrophically unscalable!',
            'Verified: separate raster binary pixels (GCS COGs) from vector geometries & STAC/ML outputs (BigQuery).',
            'BigQuery handles integers fine—just not 10 quadrillion raw raster pixel rows.',
            'Even worse.',
          ],
          interviewerFollowUp:
            'Now if that same client DOES want SQL-like zonal aggregations (**"average NDVI inside each farm parcel polygon"**), what hybrid pipeline computes zonal stats efficiently (Earth Engine / Dataflow COG crop -> BigQuery `farm_ndvi_daily` table)?',
        },
      },
    ],
  }),

  buildMcqSet({
    id: 'mcq-modeling-01',
    setNumber: 36,
    trackId: 'modeling',
    trackSetIndex: 1,
    title: 'Fact Table Grain Discipline, Fan-Out Traps, Degenerate & Junk Dimensions',
    focusSummary: 'Single-grain enforcement, header-vs-line-item fan-out double counting, Transaction vs Periodic Snapshot vs Accumulating Snapshot facts, Degenerate Dimensions, Junk Dimensions, and Role-Playing Dimensions.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Establishes Kimball dimensional modeling discipline—the single highest-leverage skill for preventing double-counted revenue metrics.',
        explanation:
          'Most warehouse metric bugs ("Finance says $10M revenue, Marketing says $14M!") aren’t SQL syntax errors—they stem from **mixed-grain fact tables** or **joining header facts directly to line-item facts (fan-out)**. Every Fact table MUST declare one crisp **atomic grain** (what 1 row represents!), use the right **Fact Type** (Transaction, Periodic Snapshot, or Accumulating Snapshot), and place orphan flags cleanly into **Degenerate** or **Junk** dimensions.',
        keyTerms: [
          {
            term: 'Fact Table Grain',
            definition: 'The exact physical meaning of ONE row in a fact table (e.g., *"1 row per checkout order line item"*). Every foreign key and additive measure MUST align strictly to that single grain.',
          },
          {
            term: 'Fan-Out / Chasm Trap (Header-to-Detail Join)',
            definition: 'Joining `fact_order_headers` (`shipping_fee = $10`) 1:N to `fact_order_items` (3 items) duplicates `$10` across all 3 rows, inflating `SUM(shipping_fee)` to `$30` (3x overcount!).',
          },
          {
            term: 'Degenerate Dimension (DD)',
            definition: 'An operational control number (`order_number`, `invoice_id`, `ticket_no`) kept directly on the Fact table with **no separate Dimension table** because all descriptive attributes already live elsewhere.',
          },
          {
            term: 'Junk Dimension',
            definition: 'Consolidating 5–15 unrelated low-cardinality booleans/flags (`is_gift`, `payment_method`, `promo_applied`, `delivery_speed`) into ONE compact `dim_order_flags` table instead of cluttering the Fact table with 15 sparse columns or 15 tiny 2-row dims.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Demonstrates the Header-to-Line-Item fan-out bug and shows the two clean Kimball fixes.',
        title: 'Fixing a 3x Inflated `SUM(shipping_fee)` Bug in `orders` Modeling',
        input: 'Order `#101` has `shipping_fee = $12.00` (header-level) and 3 items (`$20, $30, $50` line-item totals). An analyst writes `fact_order_lines` carrying `order_shipping_fee = 12.00` on every item row and runs `SELECT SUM(order_shipping_fee)`.',
        transformation:
          '`SUM(order_shipping_fee)` returns **`$36.00`** instead of **`$12.00`** (triple-counted!). Fix Option A (Pure Atomic Grain): keep `fact_orders` (header grain, owns `shipping_fee`) separate from `fact_order_lines` (line-item grain, owns `item_price`). Fix Option B (Allocated Measure): deterministically allocate `shipping_fee` proportionally across items (`$2.40, $3.60, $6.00`, summing to `$12.00`!) only if business defines an allocation rule.',
        output: 'Zero mixed-grain double-counting; `SUM(shipping_fee)` stays strictly `$12.00`.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives a step-by-step Kimball modeling checklist you can walk through in any interview.',
        steps: [
          {
            stepTitle: 'Step 1: State the Grain Out Loud BEFORE Drawing Any Columns',
            detail: 'Say *"One row in `fact_rides` represents one completed/cancelled ride trip"*—never mix daily aggregates and atomic events in one fact table!',
          },
          {
            stepTitle: 'Step 2: Pick the Right Fact Pattern (Transaction vs Periodic Snapshot vs Accumulating Snapshot)',
            detail: '**Transaction** = 1 row per immutable event (`clicks`, `payments`); **Periodic Snapshot** = 1 row per entity per regular interval (`daily_bank_balance`—semi-additive across time!); **Accumulating Snapshot** = 1 row per lifecycle updated at milestones (`order_placed_dt -> packed_dt -> shipped_dt -> delivered_dt`).',
          },
          {
            stepTitle: 'Step 3: Classify Measures as Additive, Semi-Additive, or Non-Additive',
            detail: 'Dollars sold = **Additive** (sum across any dim); Inventory / Account Balance = **Semi-Additive** (`SUM` across stores/accounts, **`AVG` or `LAST_VALUE` across time**, NEVER `SUM` across 30 days!); Gross Margin % / Unit Price = **Non-Additive** (store raw `numerator` & `denominator` in the fact!).',
          },
          {
            stepTitle: 'Step 4: Handle Multiple Dates on One Fact via Role-Playing Views',
            detail: 'An order has `order_date_sk`, `ship_date_sk`, and `delivery_date_sk`: store ONE shared `dim_date` table and expose 3 logical Views (`dim_order_date`, `dim_ship_date`, `dim_delivery_date`)—never duplicate `dim_date` physically 3 times!',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Helps you spot mixed-grain bugs, semi-additive disasters, and dimension modeling pitfalls instantly.',
        clarifyingChecks: [
          'Do all measures in this fact belong strictly to the exact same grain, or is a header-level discount/tax hiding inside line-item rows?',
          'Are we measuring a flow (**Transaction**), a level at a point in time (**Periodic Snapshot**), or funnel milestone durations (**Accumulating Snapshot**)?',
          'Is a metric **Semi-Additive** (account balance, headcount, cloud disk used) so `SUM()` across dates produces nonsensical numbers?',
        ],
        baselineToOptimal:
          'Baseline mixes order-header and line-item amounts in one table (fan-out double counting), stores pre-calculated `margin_pct` without numerators, and clones `dim_date` 5 times. Optimal declares strict atomic grain, keeps separate header/line facts (or documented allocations), classifies semi-additive/non-additive measures cleanly, and uses Junk/Degenerate/Role-Playing dimensions.',
        commonTraps: [
          'Storing `SUM(account_balance)` over a 30-day month -> telling the CFO the bank holds 30x its actual cash (`Semi-Additive` violation!).',
          'Storing `average_unit_price` or `discount_pct` in a fact table and letting BI tools run `AVG(discount_pct)` (wrong **unweighted** average of averages!) instead of storing `gross_amt` and `discount_amt` (`SUM(discount_amt) / SUM(gross_amt)`).',
          'Building a multi-million-row **`dim_order_id`** dimension table carrying just `order_id` -> bloat with zero attributes (keep `order_id` right on the fact as a **Degenerate Dimension**!).',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Fan-Out Double Counting (Header Measure on Line-Item Grain)',
        scenarioPrompt:
          'Finance sees `$4.2M` in total `shipping_revenue` on the executive dashboard, while Billing shows only `$1.9M`! Inspecting `fact_order_items` (grain: 1 row per item purchased), someone joined `order_headers` upstream and copied `shipping_fee` onto every item row of that order! Why did this happen and what are the two valid fixes?',
        options: [
          'Add `SELECT DISTINCT` everywhere.',
          '**Mixed-Grain / Fan-Out Violation**: copying an order-header measure (`shipping_fee`) onto a line-item fact duplicates it `K` times for a `K`-item order! Fix by either **(1) keeping `shipping_fee` strictly on a header-grain `fact_orders` table** (conformed via `order_id`), OR **(2) allocating `shipping_fee` proportionally across items** so line sums equal the order header!',
          'Convert `shipping_fee` to `STRING`.',
          'Divide `SUM(shipping_fee)` by `COUNT(*)`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Every column on a fact table MUST obey the declared grain. Header-only fees (shipping, coupon flat amount, tip) repeated on line-items corrupt `SUM()` immediately unless isolated into `fact_orders` OR explicitly allocated by weight/price.',
          whyOptionsFail: [
            '`DISTINCT` drops legitimate identical items or fails if item SKUs differ (`$10` shipping on SKU A and SKU B still gets summed twice if grouped by SKU!).',
            'Verified: enforce strict grain separation (`fact_orders` vs `fact_order_items`) or explicit proportional allocation.',
            'Breaks numeric sums.',
            'Dividing by total row count destroys true shipping per order.',
          ],
          interviewerFollowUp:
            'Why do **semantic layers (LookML / dbt MetricFlow / Cube)** also enforce symmetric aggregates / measure-to-grain binding when analysts join `fact_orders` and `fact_order_items`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Semi-Additive Account Balance Fact Disaster',
        scenarioPrompt:
          'A fintech warehouse builds `fact_daily_balances (date_sk, account_sk, ending_balance_usd)` as a **Periodic Snapshot**. An analyst builds a quarterly Looker chart using `SUM(ending_balance_usd)` across all 90 days of Q1—reporting `$900 Billion` in customer deposits instead of `$10 Billion`! Why?',
        options: [
          'BigQuery `SUM()` overflows integers.',
          '`ending_balance_usd` is **Semi-Additive**: it CAN be summed across `accounts` or `regions` on ONE day, **but NEVER summed across time (`date_sk`)**! Over multi-day periods, BI/SQL MUST take **last snapshot (`LAST_VALUE` / `WHERE date = MAX(date)`)** or **`AVG(daily_sum)`**!',
          'Periodic Snapshots only work for clicks, never balances.',
          'Should have used `COUNT(ending_balance_usd)`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Stock/level metrics (bank balances, warehouse inventory on hand, daily active subscriptions, RAM allocated) are **Semi-Additive**: summing across time counts the exact same dollar 90 times! Always constrain time-rollups to `LAST_PERIOD` (`snapshot_date = quarter_end`) or `AVG_DAILY_TOTAL`.',
          whyOptionsFail: [
            'Not an overflow bug.',
            'Verified: balances/inventory/headcount are Semi-Additive—never `SUM()` across dates!',
            'Periodic Snapshots are literally designed for balances and inventory!',
            'Counts rows, not balances.',
          ],
          interviewerFollowUp:
            'Notice a subtle SQL trap when computing **"Average Daily Total Balance over Q1"** across multiple accounts: why is `AVG(ending_balance_usd)` WRONG vs `SUM(ending_balance_usd) / COUNT(DISTINCT date_sk)`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Accumulating Snapshot Fact vs Multiple Transaction Rows for Order Funnel SLAs',
        scenarioPrompt:
          'Product wants to track e-commerce fulfillment cycle times (`order_placed -> payment_cleared -> warehouse_packed -> shipped -> delivered`) across 20M orders—asking instant questions like *"What is median hours from `packed` to `shipped` this week?"*. Why does a Kimball **Accumulating Snapshot Fact** crush querying raw event logs here?',
        options: [
          'Event logs cannot store timestamps.',
          'In a raw transaction event log (`5` separate rows per order), comparing `packed_ts` vs `shipped_ts` requires expensive **self-joins or `PIVOT` across millions of rows** on every query—whereas an **Accumulating Snapshot** keeps **1 row per `order_id` with nullable milestone date/ts FKs (`placed_ts, packed_ts, shipped_ts, delivered_ts`) and lag columns updated in place as milestones complete**!',
          'Accumulating Snapshots never require `UPDATE`/`MERGE`.',
          'They duplicate every event 5 times.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Whenever an entity moves through a well-defined bounded workflow/funnel (orders, loan applications, insurance claims, support tickets), an **Accumulating Snapshot** puts all milestone timestamps + lag durations side-by-side on ONE row (`MERGE` updated as stages finish)—making funnel conversion and stage-to-stage latency queries instant single-row scans!',
          whyOptionsFail: [
            'They store timestamps, just split across 5 separate rows per order.',
            'Verified: Accumulating Snapshots turn multi-row self-joins into fast single-row funnel lag calculations.',
            'Unlike Transaction facts (append-only), Accumulating Snapshots ARE updated in place via `MERGE` as milestones arrive.',
            'They maintain 1 consolidated row per lifecycle, NOT 5 duplicates.',
          ],
          interviewerFollowUp:
            'What happens in an **Accumulating Snapshot** if a workflow can **loop backward** (e.g., an order gets `"RETURNED"` -> `"RE-SHIPPED"` 4 times)—why do repeating cycles belong back in a **Transaction Fact** (`order_status_events`) alongside the snapshot?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Non-Additive Ratios (`margin_pct`, `unit_price`) Stored Pre-Aggregated',
        scenarioPrompt:
          'Someone stores `discount_pct` and `gross_margin_pct` directly on `fact_sales` and lets Tableau apply `AVG(gross_margin_pct)` across regions. A small $5 sale at 90% margin and a huge $100,000 wholesale sale at 10% margin average to **50% (`(90+10)/2`)** instead of the true weighted **10.004%**! How do you fix this in the data model?',
        options: [
          'Store **additive numerator and denominator base amounts (`net_revenue`, `cogs_cost`, `gross_profit`)** in `fact_sales` and ALWAYS compute ratios dynamically as **`SUM(gross_profit) / NULLIF(SUM(net_revenue), 0)`** in Gold/BI—never average pre-computed percentages!',
          'Use `MEDIAN(gross_margin_pct)`.',
          'Round `gross_margin_pct` to integers.',
          'Exclude orders under $1,000.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Ratios, percentages, and averages are **Non-Additive**—averaging an average gives equal weight to $5 and $100,000 transactions (**Simpson’s / unweighted ratio fallacy**)! Always store raw additive component amounts in the fact and divide `SUM(num) / NULLIF(SUM(denom), 0)` at query/semantic-layer aggregation time.',
          whyOptionsFail: [
            'Verified: store additive component numerators/denominators on the fact; compute ratios at aggregate time.',
            'Median still ignores dollar volume weighting.',
            'Rounding loses precision and remains unweighted.',
            'Corrupts total company revenue.',
          ],
          interviewerFollowUp:
            'What other common metric is strictly **Non-Additive across dimensions** even when stored at daily grain (`distinct_active_users_daily` summed across 7 days vs 7-day `WAU`)—and how do **HyperLogLog (`HLL++`) sketches** make `COUNT(DISTINCT user_id)` mergeable across Gold rollups?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Degenerate Dimension (`order_number` / `invoice_id`) Without Bloat',
        scenarioPrompt:
          'Every attribute of an order (customer, date, store, payment flags) already moved into conformed dimensions, leaving ONLY the operational `invoice_number` string (`"INV-99812"`). Should you create a 500M-row `dim_invoice (invoice_sk, invoice_number)` table just to follow "pure Star Schema"?',
        options: [
          'Yes—every ID column MUST have its own dimension table.',
          'No! Keep `invoice_number` directly on `fact_sales` as a **Degenerate Dimension (DD)**—avoiding a useless 500M-row 1:1 dimension join table that holds zero descriptive attributes!',
          'Delete `invoice_number` from the warehouse.',
          'Put `invoice_number` inside `dim_date`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'In Kimball modeling, a dimension key with no leftover descriptive attributes becomes a **Degenerate Dimension** sitting directly on the fact table (`order_id`, `transaction_id`, `invoice_number`)—preserving exact lineage/grouping keys without a pointless 500M-row 1:1 join!',
          whyOptionsFail: [
            '1:1 500M-row lookup tables with 1 column add huge join/storage waste for zero benefit.',
            'Verified: keep orphan operational IDs on the fact as Degenerate Dimensions.',
            'Analysts and support need `invoice_number` for drill-through.',
            '`dim_date` is calendar grain only.',
          ],
          interviewerFollowUp:
            'When DOES an `order_id` graduate out of being a Degenerate Dimension into a real `dim_order`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Junk Dimension Consolidating Sparse Low-Cardinality Flags',
        scenarioPrompt:
          'Your `fact_rides` table (10B rows) has 8 low-cardinality operational boolean/enum flags (`is_surge`, `is_airport_pickup`, `payment_type`, `promo_used`, `is_scheduled`, `vehicle_tier`, `cancel_reason`, `receipt_sent`). Putting 8 separate tiny `dim_*` tables clutters the Star Schema with 8 pointless joins! What Kimball pattern cleans this up?',
        options: [
          'Combine those low-cardinality flags into ONE compact **Junk Dimension (`dim_ride_attributes`)** containing the valid combinations (`~500–2,000` rows total) linked via a single compact `ride_attr_sk` FK on `fact_rides`!',
          'Concatenate all 8 flags into a 100-char JSON string on `fact_rides`.',
          'Keep 8 separate 2-row dimension tables.',
          'Drop all 8 flags.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'A **Junk Dimension** bundles miscellaneous low-cardinality flags/indicators into one clean surrogate-keyed dimension—shrinking fact width from 8 columns to 1 integer FK (`ride_attr_sk`) and giving BI users clean browsable attributes without 8 micro-joins!',
          whyOptionsFail: [
            'Verified: Junk Dimensions cleanly consolidate low-cardinality transaction flags.',
            'JSON strings prevent crisp columnar pruning & BI slicing.',
            'Clutters schema and adds join steps.',
            'Analysts rely on surge/airport/payment breakdowns.',
          ],
          interviewerFollowUp:
            'When building a Junk Dimension across 12 flags, should you pre-generate the full **Cartesian product** upfront or insert **only combinations actually observed** in the source stream (`INSERT WHERE NOT EXISTS`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Role-Playing Dimensions (`dim_date` Views vs Physical Clones)',
        scenarioPrompt:
          '`fact_shipments` needs `order_date_sk`, `ship_date_sk`, `estimated_delivery_sk`, and `actual_delivery_sk`. How should you model these 4 date foreign keys cleanly in SQL/dbt?',
        options: [
          'Build and maintain 4 separate physical copies (`dim_order_date`, `dim_ship_date`, ...).',
          'Maintain **ONE physical `dim_date` table** and expose logical **Role-Playing Views** (`dim_order_date`, `dim_ship_date`, etc.)—or join `dim_date` multiple times with distinct aliases (`d_order`, `d_ship`) so fiscal calendar rules stay single-source-of-truth!',
          'Only keep `order_date_sk` and drop shipping/delivery dates.',
          'Store dates as `VARCHAR` everywhere without `dim_date`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Role-Playing Dimensions reuse ONE physical conformed `dim_date` (containing fiscal quarters, holidays, weekend flags) via lightweight SQL views or semantic-layer aliases—avoiding syncing 4 physical copies while preventing BI column-name collisions.',
          whyOptionsFail: [
            'Physical clones waste maintenance and risk holiday/fiscal drift.',
            'Verified: 1 physical `dim_date` + logical Role-Playing Views.',
            'Loses shipping SLA visibility.',
            'Forfeits fiscal calendars, holiday flags, and date gap fills.',
          ],
          interviewerFollowUp:
            'Notice in BigQuery/Snowflake: when `fact_shipments` is **date-partitioned** (`PARTITION BY DATE(order_ts)`), why should `order_date` ALSO exist as a true `DATE` (or `YYYY-MM-DD`) column/smart-key on the fact instead of an opaque random surrogate integer `948271`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Factless Fact Tables (Tracking Events & Negative / Eligibility Coverage)',
        scenarioPrompt:
          'A university tracks **student class attendance** (`student_sk, course_sk, date_sk`), and a retail chain tracks **which products were ON PROMOTION in which stores today** (`promo_sk, product_sk, store_sk, date_sk`)—neither table has a dollar `amount` or `quantity`! What valid Kimball structure is this, and what question can ONLY it answer?',
        options: [
          'Invalid model—every fact table MUST contain a numeric dollar column.',
          'A **Factless Fact Table**: records **event occurrences or state eligibility** with zero numeric measures (often adding a dummy `1` count helper), answering critical negative questions like **"Which promoted products had ZERO sales today?"** (`fact_promo_eligibility LEFT ANTI JOIN fact_sales`)!',
          'A Degenerate Fact.',
          'A Junk Fact.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Sales facts ONLY record items that *sold*! Without a **Factless Coverage Fact (`fact_promo_eligibility`)**, you cannot tell whether an item had 0 sales because it wasn’t on display or because nobody bought it! Comparing `fact_promo_eligibility` vs `fact_sales` reveals zero-sale promotion failures and stockouts.',
          whyOptionsFail: [
            'Factless facts are a foundational Kimball pattern when relationships/events themselves are the measurement.',
            'Verified: Factless Fact Tables capture events & coverage/eligibility to unlock zero-activity ("what DIDN’T happen") analytics.',
            'Not standard terminology.',
            'Not standard terminology.',
          ],
          interviewerFollowUp:
            'Notice how a Factless Coverage Fact can ALSO track **store shelf stockouts** or **ML feature availability snapshots**—what happens if `fact_promo_eligibility` has 50,000 stores x 100,000 SKUs/day if not modeled at `(date_range)` or active-promo grain?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Smart Date Surrogate Keys (`YYYYMMDD`) vs Opaque Random Hash Surrogate Keys',
        scenarioPrompt:
          'In Snowflake/BigQuery, an engineer uses `MD5(date)` as `date_sk` on a 50 TB `fact_events` table (`PARTITION BY ...`), forcing EVERY dashboard query filtering `WHERE year = 2026` to join `dim_date` FIRST before discovering which dates match! Why do modern cloud warehouses use **`DATE` (`2026-03-15`) or `INT YYYYMMDD` (`20260315`)** as the date key instead of opaque hashes?',
        options: [
          'Opaque `MD5(date)` destroys **partition pruning and clustering min/max order**, whereas natural `DATE` (or sortable `INT YYYYMMDD`) preserves chronological partition pruning directly inside the fact table while STILL allowing joins to `dim_date` for fiscal/holiday flags!',
          '`MD5(date)` isn’t deterministic.',
          'BigQuery cannot store integers.',
          'Snowflake forbids joins on `DATE`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Classic Kimball adapted for Cloud Columnar Warehouses! Using `DATE` directly (or `YYYYMMDD` `INT` range-bucketed) lets `fact_events` partition & sort natively by time (`PARTITION BY event_date`) without breaking range pruning, while keeping `dim_date` for rich fiscal/holiday attributes.',
          whyOptionsFail: [
            'Verified: use natural `DATE` (or `INT YYYYMMDD`) for date FKs—NEVER random/hashed surrogate keys that kill time-range pruning!',
            '`MD5` is deterministic, just randomly scattered across values (`no sort order`!).',
            'False.',
            'False.',
          ],
          interviewerFollowUp:
            'Now contrast that with **`customer_sk`** (an SCD Type 2 entity whose attributes mutate over time): why does `customer_sk` STILL need a distinct surrogate key rather than natural `customer_id`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Conformed Dimensions & Drill-Across (`BUS Matrix`) Preventing Metric Silos',
        scenarioPrompt:
          'Sales builds `fact_orders` using its own `dim_sales_product` (categories `"Tech"`, `"Office"`), while Inventory builds `fact_warehouse_stock` using `dim_ops_sku` (categories `"Electronics"`, `"Supplies"`). When the CEO asks *"Compare Q1 Stockouts vs Lost Sales by Product Category"*, reports don’t match! What Kimball discipline prevents this?',
        options: [
          'Merge `fact_orders` and `fact_warehouse_stock` into a single mixed-grain fact table.',
          '**Conformed Dimensions (`dim_product` + Enterprise Bus Matrix)**: both `fact_orders` and `fact_warehouse_stock` MUST share the exact same conformed `dim_product` (identical keys, hierarchy labels, and definitions), enabling clean **"Drill-Across"** full-outer joins at the shared category grain!',
          'Use fuzzy string matching in Tableau on every dashboard.',
          'Put all columns inside `fact_orders`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Never join two large fact tables directly together (`fact_orders JOIN fact_stock` creates Cartesian chaos)! Instead, aggregate each fact independently against **Conformed Dimensions (`dim_product`, `dim_date`)**, then **Drill-Across** (`COALESCE` full outer join on aggregated `product_category, month`)!',
          whyOptionsFail: [
            'Mixing two different grains (`orders` vs `inventory snapshot`) creates fan-out explosions.',
            'Verified: Conformed Dimensions + Drill-Across is the backbone of enterprise multi-fact BI.',
            'Fragile, slow, and inconsistent.',
            'Impossible across unrelated grains.',
          ],
          interviewerFollowUp:
            'Walk through the exact SQL **Drill-Across pattern**: why must you compute `CTE_orders (GROUP BY category)` and `CTE_stock (GROUP BY category)` FIRST and `FULL OUTER JOIN` the aggregated CTEs—never joining `fact_orders` directly to `fact_stock`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Snowflake Schema Over-Normalization vs Star Schema Join Overhead',
        scenarioPrompt:
          'A purist normalizes `dim_store` into 6 nested snowflake tables (`dim_store -> dim_city -> dim_state -> dim_country -> dim_region -> dim_currency`), forcing every BI query to perform 7 joins just to sum revenue by country! Why does Kimball Star Schema **denormalize dimension hierarchies cleanly inside `dim_store`**?',
        options: [
          'Star Schema accepts tiny harmless redundancy inside small dimension tables (`dim_store` is only ~10,000 rows anyway!) so analysts get **1 crisp 1-hop join** instead of 7 cascading snowflake joins, AND columnar Parquet/BigQuery compresses repeated strings like `"USA"` down to ~1 bit via RLE/Dictionary encoding!',
          'Columnar databases throw errors on 7 joins.',
          'Star Schemas normalize fact tables into 3NF.',
          'Snowflake schemas always save 90% disk space in warehouses.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Normalization in OLTP avoids update anomalies; in OLAP dimensions (`10k–1M` rows vs billions of fact rows!), **RLE + Dictionary Encoding** compresses repeated dimension attributes (`country="USA"`) to near-zero bytes while flattening `dim_store` eliminates 5 extra shuffle/broadcast joins and makes BI semantic models vastly simpler!',
          whyOptionsFail: [
            'Verified: denormalize clean hierarchies into flat Star Schema dimensions (saving multi-hop joins at ~zero storage cost thanks to dictionary/RLE compression).',
            'Supported, just unnecessary join tax & semantic complexity.',
            'Facts are already narrow FK+metric tables; dimensions denormalize hierarchies.',
            'On tiny dimensions, flattening adds negligible storage (<0.1% of fact size).',
          ],
          interviewerFollowUp:
            'When IS a **Snowflake Outrigger** (e.g., `dim_customer -> dim_geography` or a shared giant 200M-row `dim_household`) actually justified instead of stuffing everything flat?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Handling `NULL` Foreign Keys on Fact Tables (`-1` Unknown Surrogate Key)',
        scenarioPrompt:
          'Roughly 8% of web checkout events arrive without a `promo_code` (`promo_id IS NULL`). Analysts write `SELECT p.promo_name, SUM(f.rev) FROM fact_orders f INNER JOIN dim_promo p ON f.promo_sk = p.promo_sk`—and **8% of company revenue silently vanishes from the report!** How does Kimball prevent `INNER JOIN` revenue drops?',
        options: [
          'Tell every analyst to remember `LEFT JOIN` always.',
          'Never allow `NULL` FKs on fact tables! Seed every Dimension table with an explicit **Sentinel / Default Unknown row (`promo_sk = -1` -> `"Not Applicable" / "Unknown"`)** and map missing FKs cleanly via `COALESCE(promo_sk, -1)` so even `INNER JOIN`s preserve **100% of company revenue**!',
          'Drop orders that don’t use a promo code.',
          'Turn off `INNER JOIN` in BigQuery.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'In SQL, `NULL = NULL` evaluates to `UNKNOWN`, so every standard `INNER JOIN` silently drops rows with `NULL` foreign keys! Seeding `-1 ("Not Applicable")` and `-2 ("Unknown / Missing")` sentinel rows inside every Dimension ensures referential completeness and prevents silent revenue disappearances in BI tools (which often generate `INNER JOIN`s!).',
          whyOptionsFail: [
            'Self-service BI tools and analysts routinely generate `INNER JOIN`s—relying on human memory guarantees silent drops.',
            'Verified: sentinel `-1 / "Not Applicable"` dimension keys protect against `INNER JOIN` revenue loss.',
            'Horrible data loss.',
            'Impossible.',
          ],
          interviewerFollowUp:
            'Why is distinguishing **`-1` ("Not Applicable", e.g., no promo entered)** from **`-2` ("Late-Arriving / Unmapped ID", e.g., `promo_id=999` hasn’t replicated yet)** valuable for data quality monitoring?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Parent-Child Ragged Hierarchies (Org Charts / Multi-Level Categories)',
        scenarioPrompt:
          'You model an enterprise sales org chart (`employee_id -> manager_id`) of variable depth (`3` levels in SMB, `9` levels in Enterprise). A VP asks for total revenue under *any* manager’s entire reporting tree without writing fragile 9-way recursive CTEs in every BI dashboard! Which modeling pattern flattens variable-depth trees into fast `SUM`s?',
        options: [
          'Store only `manager_id` on `dim_employee` and force Looker/Tableau to run `WITH RECURSIVE`.',
          'Build a **Hierarchy Bridge Table (`bridge_org_hierarchy`: `ancestor_emp_sk, descendant_emp_sk, depth, is_leaf`)** (or fixed-depth flattened levels)—turning arbitrary subtree rollups into a single fast non-recursive equi-join `WHERE b.ancestor_emp_sk = @vp_sk`!',
          'Force every team in the company to have exactly 4 management layers.',
          'Duplicate `fact_sales` 9 times.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Most BI tools (Tableau/Looker/PowerBI) cannot generate `WITH RECURSIVE` SQL cleanly! Pre-computing the transitive closure into a **`Hierarchy Bridge Table (ancestor -> descendant, depth)`** inside ETL makes *"total sales under VP X at any depth"* a trivial fast equi-join!',
          whyOptionsFail: [
            'BI tools choke on recursive SQL and runtime recursion slows dashboards.',
            'Verified: Transitive-Closure Hierarchy Bridge Tables solve ragged variable-depth trees cleanly for BI.',
            'Data models shouldn’t dictate company HR org structure.',
            'Massive fact bloat.',
          ],
          interviewerFollowUp:
            'Wait: when joining `fact_sales -> bridge_org_hierarchy`, why MUST you warn analysts **never to `GROUP BY` without filtering to `ancestor`** (`SELECT SUM(sales)` across ALL rows of `bridge_org` counts each sale `depth` times—once per ancestor!)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Currency Normalization in Global Multi-Currency Facts',
        scenarioPrompt:
          'An e-commerce warehouse collects orders in `JPY`, `INR`, `EUR`, and `USD`. Analysts need accurate **historical reporting in transaction currency** AND **standardized `USD` executive rollups** (plus ability to re-state in `EUR` at month-end rates). What should `fact_orders` store?',
        options: [
          'Store ONLY converted `USD` and discard `local_amount` and `currency_code`.',
          'Store **both** `local_amount` + `currency_code` (transaction truth!) AND `amount_usd` (converted at `order_date` FX rate—and/or join `fact_fx_rates(date, from_ccy, to_ccy)` for arbitrary reporting currency conversions)!',
          'Sum `INR + USD + JPY` together into one `amount` column.',
          'Store currency symbols inside `amount` string `"₹500"`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Discarding `local_amount` prevents reconciling against local payment processors (Stripe/Razorpay) or applying updated month-end accounting FX rules; storing ONLY `local_amount` forces every BI query to join FX tables carefully (risking cross-currency accidental sums!). Storing both `local_amount + currency_sk` AND `amount_usd` satisfies both exact accounting and fast BI.',
          whyOptionsFail: [
            'Prevents local audit reconciliation and constant-currency restatements.',
            'Verified: store local atomic truth (`local_amount`, `currency`) + pre-converted corporate `usd_amount` (with FX fact table for multi-currency conversion).',
            'Adding `100 USD + 100 INR = 200` is catastrophic nonsense!',
            'Strings cannot be aggregated numerically.',
          ],
          interviewerFollowUp:
            'Why does adding a **`WHERE currency_code = ...` or separating `SUM(local_amount)` only within `GROUP BY currency_code`** save analysts from accidentally summing `INR + USD`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Handling `Void` / `Refund` / `Cancellation` Accounting in Immutable Facts',
        scenarioPrompt:
          'An order for `$200` happens on March 31 (`Q1`), then gets **refunded** on April 2 (`Q2`). Compare **overwriting March 31’s row to `$0`** vs **inserting an offsetting `-$200` reversing transaction on April 2**. Which does Finance require?',
        options: [
          'Delete the March 31 row silently.',
          'Insert an **immutable offsetting reversing/refund row (`-$200`, `tx_type = "REFUND"`, `event_date = Apr 2`, referencing `original_order_id`)**—keeping **Q1 closed financial books immutable** while capturing the Q2 refund accurately (and optionally maintaining an Accumulating Snapshot for "net cohort value")!',
          'Update March 31 to `$0`—auditors prefer mutating closed quarters.',
          'Ignore refunds in the warehouse.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Accounting ledgers and immutable transaction facts MUST NEVER rewrite closed historical periods (`Q1` revenue reported to investors on Apr 1 cannot silently vanish on Apr 2!). Posting an immutable negative reversing row (`-$200` on Apr 2) preserves auditability—and keeping `original_order_id` lets Cohort/Product views compute net lifetime value too!',
          whyOptionsFail: [
            'Destroys financial audit trail and changes closed Q1 numbers retroactively.',
            'Verified: immutable reversing accounting entries preserve closed-period audit integrity.',
            'Illegal/broken for audited financial reporting.',
            'Inflates gross vs net revenue permanently.',
          ],
          interviewerFollowUp:
            'If Product ALSO wants *"March Cohort Net Revenue after refunds"* (`$0`), how does keeping `original_order_id` on the April 2 refund row let Product compute Cohort Net while Finance computes Accounting Period Net cleanly from the **exact same table**?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Surrogate Keys vs Natural Keys in Slowly Changing Entities',
        scenarioPrompt:
          'A customer merges two accounts or their upstream CRM changes primary key format from `INT 1042` to `UUID` during a migration, OR their tier changes (`Free -> Enterprise`) over time. Why do Kimball dimensions map source natural keys to warehouse **Surrogate Keys (`customer_sk`)**?',
        options: [
          'Surrogate keys decouple the warehouse from **upstream source-system key format changes/collisions** across multi-CRM merges AND enable tracking **multiple historical SCD Type 2 versions** of the same `customer_id`!',
          'Warehouses forbid string primary keys.',
          'Surrogate keys double query speed only if they are 128-character strings.',
          'Natural keys cannot be indexed.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Source systems change ID formats, reuse deleted IDs (`ID 101` in legacy CRM collides with `ID 101` in acquired company’s CRM!), and lack historical version identity (`SCD2` needs unique PKs for v1 vs v2 of `customer_id=42`). Warehouse surrogate keys insulate every downstream fact cleanly.',
          whyOptionsFail: [
            'Verified: surrogate keys protect against multi-source collisions, format migrations, and SCD2 versioning.',
            'Strings work fine (often deterministic `HASH(source_system, natural_id, valid_from)` in modern ELT).',
            'Compact `INT64` or deterministic 64/128-bit hashes are much faster than 128-char text.',
            'False.',
          ],
          interviewerFollowUp:
            'In modern dbt/SQL warehouses, why do teams often use **deterministic hashes (`FARM_FINGERPRINT` / `SHA256(src_system || id || valid_from)`)** instead of stateful auto-increment `SEQUENCE` counters for surrogate keys?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Multi-Unit-of-Measure Fact Normalization (`kg`, `lbs`, `cases`, `eaches`)',
        scenarioPrompt:
          'A global supply chain ingests inventory movements recorded in mixed units (`boxes`, `pallets`, `kg`, `lbs`). Writing `SUM(quantity)` mixes `1 pallet + 5 kg = 6`! What is the cleanest Gold fact design?',
        options: [
          'Keep `quantity` in mixed units and tell analysts to check `unit_col` before summing.',
          'Store raw **`native_quantity` + `native_uom`** (auditability!) **AND** pre-convert into standardized canonical additive measures (**`base_eaches_qty`**, **`weight_kg`**) via a unit-conversion factor table during Silver->Gold ETL!',
          'Drop `native_quantity` and guess conversions in Looker.',
          'Store `quantity` as `"5 boxes"`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Mixed-unit columns are silent traps (`SUM()` runs happily and produces garbage!). Standardizing into explicit canonical columns (`qty_base_units`, `weight_kg`) alongside raw `native_qty` + `native_uom` guarantees every `SUM()` across warehouses/countries is physically meaningful.',
          whyOptionsFail: [
            'Guarantees mixed-unit sum bugs in BI tools.',
            'Verified: store both native audit units and standardized canonical additive quantities (`weight_kg`, `base_units`).',
            'Loses raw audit traceability.',
            'Unsummable text.',
          ],
          interviewerFollowUp:
            'What happens when conversion depends on the **specific SKU** (`1 case of Coke = 24 cans`, `1 case of Water = 12 bottles`)—why must the conversion table join on `(sku_id, from_uom)` rather than a global `uom` table?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Periodic Snapshot Sparsity Trap (`300M Users x 365 Days`)',
        scenarioPrompt:
          'A bank wants daily balance history for 50 million mostly dormant savings accounts (`98%` of accounts have zero activity on any given day!). Storing a dense **Daily Periodic Snapshot** writes `50M * 365 = 18.25 Billion` identical rows/year! What hybrid model gives exact daily balances for any historical date at **2% of the storage**?',
        options: [
          '**Interval / Effective-Dated Balance Snapshot (`account_id, valid_from_date, valid_to_date, ending_balance`)** (essentially SCD Type 2 on balances—writing a new row **only on days the balance actually changes!**) plus optional monthly/yearly dense checkpoints if query latency needs bounding!',
          'Drop historical balances completely.',
          'Store 18.25B rows in CSV.',
          'Run `SELECT DISTINCT` on balances.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'When snapshot state changes rarely (<2% per day across huge entity counts), dense daily snapshots multiply unchanged rows 50x! Converting unchanged streaks into **`[valid_from, valid_to)` SCD2-style intervals** (queried via `WHERE @target_date BETWEEN valid_from AND valid_to`) cuts storage ~95%, while optional monthly snapshot checkpoints bound scan windows cleanly!',
          whyOptionsFail: [
            'Verified: effective-dated `[valid_from, valid_to)` intervals (with periodic checkpoints) eliminate dense sparse-snapshot bloat.',
            'Loses required historical balance reporting.',
            'Massive wasted storage and scan I/O.',
            'Destroys date association.',
          ],
          interviewerFollowUp:
            'Wait: how do you write the SQL query against `[valid_from, valid_to)` intervals to answer *"Total Bank Deposits on Every Single Day of Q1"* cleanly (`JOIN dim_date ON d.date >= s.valid_from AND d.date < s.valid_to`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Mini-Dimension Splitting Rapidly Changing Demographics From Large `dim_customer`',
        scenarioPrompt:
          'Your `dim_customer` has 50 million users, and 4 attributes (`credit_score_band`, `churn_risk_tier`, `income_bracket`, `loyalty_points_bucket`) change every week—causing an **SCD Type 2** `dim_customer` to balloon to **1.5 Billion rows/year**! What Kimball pattern stops rapid churn from exploding `dim_customer`?',
        options: [
          'Overwrite everything with SCD Type 1 and lose all history.',
          'Break those fast-changing banded attributes out into a compact **Mini-Dimension (`dim_customer_profile`: unique banded combos, ~5,000 rows)** and place `customer_profile_sk` **directly onto the Fact table** alongside stable `customer_sk`!',
          'Move `dim_customer` to Redis.',
          'Drop `credit_score_band`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Kimball’s **Type 4 Mini-Dimension**: never keep rapidly changing attributes inside a 50M-row SCD Type 2 customer table! Discretize volatile metrics into clean bands inside a tiny shared Mini-Dimension (`dim_customer_profile`), linking it directly on each Fact row (snapshot-at-transaction-time) while `dim_customer` stays compact and slow-changing!',
          whyOptionsFail: [
            'Loses historical point-in-time risk tier at transaction date.',
            'Verified: Type 4 Mini-Dimension isolates high-velocity attribute churn from giant `dim_customer` tables.',
            'Doesn’t solve analytical warehouse joins.',
            'Business needs historical risk segmentation.',
          ],
          interviewerFollowUp:
            'If analysts ALSO want the customer’s *current* `credit_score_band` without joining a fact table, how does keeping `current_profile_sk` on `dim_customer` (**Kimball Type 4 + Outrigger**) solve both?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Late-Arriving Facts & Retroactive Fact Lookups Against SCD Type 2',
        scenarioPrompt:
          'A batch of delayed IoT payment transactions from `2026-01-15` arrives 20 days late on `2026-02-04`. Meanwhile, the merchant upgraded from `"Standard"` to `"Enterprise"` tier on `2026-01-25` inside `dim_merchant` (SCD Type 2). If the ETL simply joins `ON src.merchant_id = dim.merchant_id AND dim.is_current = TRUE`, what subtle historical bug corrupts January’s report?',
        options: [
          'Joining blindly on `is_current = TRUE` attaches **February’s `"Enterprise"` `merchant_sk` to a January 15 payment** when the merchant was still `"Standard"`! Fact ETL MUST match **`src.tx_ts >= dim.valid_from AND src.tx_ts < dim.valid_to`** (as-of lookup) so late-arriving facts resolve to the exact historical SCD2 version!',
          'SCD Type 2 automatically forbids late-arriving facts.',
          'BigQuery joins `is_current = TRUE` back in time automatically.',
          'Late-arriving facts should be dropped.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'The whole point of building SCD Type 2 dimensions is accurate point-in-time historical slicing! Any fact loader (especially for backfills and late arrivals!) MUST perform a **temporal range lookup (`tx_ts >= valid_from AND tx_ts < valid_to`)** against `dim_merchant`—NEVER join `is_current = TRUE`!',
          whyOptionsFail: [
            'Verified: late-arriving facts and backfills MUST join SCD Type 2 dimensions via `tx_ts BETWEEN valid_from AND valid_to`, never `is_current = TRUE`.',
            'SCD2 explicitly supports historical lookups cleanly.',
            'SQL only matches what you write in `ON`!',
            'Dropping real payments breaks financial reconciliation.',
          ],
          interviewerFollowUp:
            'Now invert it (**Late-Arriving Dimension**!): what happens when a `2026-02-04` order arrives for a brand-new `merchant_id = 9999` whose CRM record won’t arrive until tomorrow morning?',
        },
      },
    ],
  }),
];
