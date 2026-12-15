import React, { useMemo } from 'react';
import { CanvasBackdropId, ThemeId } from '../types/platform';
import { resolveEffectiveBackdropPattern } from '../utils/storage';

interface CanvasBackdropLayerProps {
  backdrop: CanvasBackdropId;
  themeId: ThemeId;
  isDark: boolean;
}

export const CanvasBackdropLayer: React.FC<CanvasBackdropLayerProps> = ({
  backdrop,
  themeId,
  isDark,
}) => {
  const effectivePattern = useMemo(
    () => resolveEffectiveBackdropPattern(backdrop, themeId),
    [backdrop, themeId]
  );

  if (effectivePattern === 'pure-flat') {
    return null;
  }

  if (effectivePattern === 'micro-dot-grid') {
    return (
      <div
        aria-hidden="true"
        data-backdrop-pattern="micro-dot-grid"
        className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
        style={{
          backgroundImage: `radial-gradient(circle, var(--dot-grid-color, rgba(var(--accent-rgb), ${
            isDark ? '0.09' : '0.14'
          })) 1px, transparent 1px)`,
          backgroundSize: '20px 20px',
        }}
      />
    );
  }

  if (effectivePattern === 'misty-contours') {
    return (
      <div
        aria-hidden="true"
        data-backdrop-pattern="misty-contours"
        className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
        style={{
          color: 'var(--accent-primary)',
          opacity: isDark ? 0.045 : 0.04,
        }}
      >
        <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern
              id="df-misty-contours"
              width="640"
              height="480"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M-40 120 C 120 60, 260 190, 440 130 C 560 90, 620 140, 680 110"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
              />
              <path
                d="M-40 165 C 140 105, 290 235, 470 175 C 580 135, 625 185, 680 155"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              />
              <path
                d="M-40 285 C 110 340, 240 220, 410 295 C 530 345, 600 265, 680 300"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
              />
              <path
                d="M-40 335 C 130 390, 260 270, 430 345 C 550 395, 610 315, 680 350"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              />
              <ellipse
                cx="210"
                cy="240"
                rx="115"
                ry="54"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.9"
                strokeDasharray="6 6"
              />
              <ellipse
                cx="505"
                cy="95"
                rx="90"
                ry="42"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.9"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#df-misty-contours)" />
        </svg>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      data-backdrop-pattern="code-dag-blueprint"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
    >
      {/* 20px Architectural Micro-Dot Grid */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `radial-gradient(circle, var(--dot-grid-color, rgba(var(--accent-rgb), ${
            isDark ? '0.08' : '0.14'
          })) 1px, transparent 1px)`,
          backgroundSize: '20px 20px',
        }}
      />

      {/* Whisper-Faint (4%) SQL, PySpark & Pipeline DAG Blueprint Overlay */}
      <svg
        className="absolute inset-0 w-full h-full"
        xmlns="http://www.w3.org/2000/svg"
        style={{
          color: 'var(--accent-primary)',
          opacity: isDark ? 0.042 : 0.04,
        }}
      >
        <defs>
          <pattern
            id="df-code-dag-blueprint"
            width="560"
            height="440"
            patternUnits="userSpaceOnUse"
          >
            {/* Subtle SQL Window Snippet (Top-Left) */}
            <g
              fontFamily="JetBrains Mono, ui-monospace, monospace"
              fontSize="11"
              fontWeight="600"
              fill="currentColor"
            >
              <text x="28" y="46">
                ROW_NUMBER() OVER (PARTITION BY tenant_id ORDER BY event_ts DESC)
              </text>
              <text x="28" y="66">
                QUALIFY rn = 1
              </text>
            </g>

            {/* 4-Node Data Pipeline DAG Outline (Upper-Right -> Middle) */}
            <g fill="none" stroke="currentColor" strokeWidth="1.2">
              <rect x="44" y="132" width="84" height="32" rx="9" />
              <rect x="176" y="132" width="84" height="32" rx="9" />
              <rect x="308" y="132" width="96" height="32" rx="9" />
              <rect x="448" y="132" width="82" height="32" rx="9" />

              <line x1="128" y1="148" x2="174" y2="148" />
              <polyline points="169,144 175,148 169,152" />

              <line x1="260" y1="148" x2="306" y2="148" />
              <polyline points="301,144 307,148 301,152" />

              <line x1="404" y1="148" x2="446" y2="148" />
              <polyline points="441,144 447,148 441,152" />

              {/* Secondary Parallel Branch */}
              <path d="M 218 164 L 218 206 L 356 206 L 356 166" strokeDasharray="4 4" />
            </g>

            <g
              fontFamily="JetBrains Mono, ui-monospace, monospace"
              fontSize="9.5"
              fontWeight="600"
              fill="currentColor"
            >
              <text x="64" y="151">INGEST</text>
              <text x="198" y="151">DEDUP</text>
              <text x="323" y="151">PARTITION</text>
              <text x="472" y="151">MART</text>
            </g>

            {/* Subtle PySpark & MERGE INTO Blueprint Watermarks (Lower Zone) */}
            <g
              fontFamily="JetBrains Mono, ui-monospace, monospace"
              fontSize="11"
              fontWeight="600"
              fill="currentColor"
            >
              <text x="292" y="286">
                MERGE INTO gold.fact_trips USING stg_trips
              </text>
              <text x="292" y="306">
                ON tgt.trip_id = src.trip_id WHEN MATCHED
              </text>
              <text x="48" y="366">
                df.repartition(64, "event_dt").writeStream
              </text>
              <text x="48" y="386">
                .withWatermark("event_ts", "15 minutes")
              </text>
            </g>

            {/* Corner Architectural Registration Marks */}
            <g stroke="currentColor" strokeWidth="1" fill="none">
              <path d="M 20 12 V 28 M 12 20 H 28" />
              <path d="M 520 242 V 258 M 512 250 H 528" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#df-code-dag-blueprint)" />
      </svg>
    </div>
  );
};
